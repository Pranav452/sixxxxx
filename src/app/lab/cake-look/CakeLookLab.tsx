'use client';

import { OrbitControls } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { Brush, Evaluator, SUBTRACTION } from 'three-bvh-csg';

import { buildCake } from '@/lib/cake/model/build';
import { cakeCameraFor, StudioStage } from '@/lib/cake/model/react/Studio';
import { checkClosed } from '@/lib/cake/model/validate';
import type { CakeModel, CakeQuality } from '@/lib/cake/types';

interface LabParams {
  view: 'hero' | 'wedge';
  quality: CakeQuality;
  az: number | null;
  el: number | null;
  dist: number | null;
  tx: number | null;
  ty: number | null;
  fov: number | null;
  blow: number;
  wedgeAt: number;
  stats: boolean;
}

function readParams(): LabParams {
  const q = new URLSearchParams(window.location.search);
  const num = (k: string) => (q.has(k) ? Number(q.get(k)) : null);
  return {
    view: q.get('view') === 'wedge' ? 'wedge' : 'hero',
    quality: (['high', 'medium', 'low'].includes(q.get('quality') ?? '') ? q.get('quality') : 'high') as CakeQuality,
    az: num('az'),
    el: num('el'),
    dist: num('dist'),
    tx: num('tx'),
    ty: num('ty'),
    fov: num('fov'),
    blow: num('blow') ?? -1,
    wedgeAt: num('wedge') ?? 58,
    stats: q.get('stats') === '1',
  };
}

/** closed triangular prism wedge (flat normals): apex slightly off-axis to avoid degenerate coincidences */
function makeWedge(centerDeg: number, spanDeg: number) {
  const a0 = THREE.MathUtils.degToRad(centerDeg - spanDeg / 2);
  const a1 = THREE.MathUtils.degToRad(centerDeg + spanDeg / 2);
  const ax = 0.0131;
  const az = -0.0087;
  const L = 4;
  const xz: [number, number][] = [
    [ax, az],
    [ax + Math.cos(a0) * L, az + Math.sin(a0) * L],
    [ax + Math.cos(a1) * L, az + Math.sin(a1) * L],
  ];
  const y0 = -0.25;
  const y1 = 3.2;
  const v = (i: number, y: number) => new THREE.Vector3(xz[i][0], y, xz[i][1]);
  const tris: THREE.Vector3[][] = [
    [v(0, y0), v(1, y0), v(2, y0)],
    [v(0, y1), v(2, y1), v(1, y1)],
  ];
  for (let i = 0; i < 3; i++) {
    const j = (i + 1) % 3;
    tris.push([v(i, y0), v(i, y1), v(j, y1)]);
    tris.push([v(i, y0), v(j, y1), v(j, y0)]);
  }
  const pos: number[] = [];
  for (const t of tris) for (const p of t) pos.push(p.x, p.y, p.z);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  // make sure the faces point outward (positive signed volume)
  let vol = 0;
  for (const t of tris) vol += t[0].dot(new THREE.Vector3().crossVectors(t[1], t[2]));
  if (vol < 0) {
    const arr = g.attributes.position.array as Float32Array;
    for (let i = 0; i < arr.length; i += 9) {
      for (let k = 0; k < 3; k++) {
        const tmp = arr[i + 3 + k];
        arr[i + 3 + k] = arr[i + 6 + k];
        arr[i + 6 + k] = tmp;
      }
    }
    g.computeVertexNormals();
  }
  return g;
}

interface CutStats {
  part: string;
  tris: number;
  ms: number;
}

function cutWedge(model: CakeModel, centerDeg: number): { meshes: THREE.Mesh[]; stats: CutStats[] } {
  const ev = new Evaluator();
  ev.attributes = ['position', 'normal'];
  ev.useGroups = true;
  const wedge = makeWedge(centerDeg, 90);
  const meshes: THREE.Mesh[] = [];
  const stats: CutStats[] = [];
  for (const part of model.parts) {
    const t0 = performance.now();
    const a = new Brush(part.geometry, part.exterior);
    a.updateMatrixWorld();
    const b = new Brush(wedge, part.interior);
    b.updateMatrixWorld();
    const res = ev.evaluate(a, b, SUBTRACTION);
    const ms = performance.now() - t0;
    res.castShadow = true;
    res.receiveShadow = true;
    meshes.push(res);
    stats.push({ part: part.name, tris: res.geometry.index ? res.geometry.index.count / 3 : res.geometry.attributes.position.count / 3, ms: Math.round(ms * 10) / 10 });
  }
  wedge.dispose();
  return { meshes, stats };
}

function CameraRig({ p }: { p: LabParams }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const controls = useThree((s) => s.controls) as unknown as { target: THREE.Vector3; update(): void } | null;
  useEffect(() => {
    const spec = cakeCameraFor(size.width / size.height);
    const target = new THREE.Vector3(p.tx ?? spec.target[0], p.ty ?? spec.target[1], spec.target[2]);
    const def = new THREE.Vector3(...spec.position).sub(new THREE.Vector3(...spec.target));
    const sph = new THREE.Spherical().setFromVector3(def);
    if (p.dist !== null) sph.radius = p.dist;
    if (p.el !== null) sph.phi = THREE.MathUtils.degToRad(90 - p.el);
    if (p.az !== null) sph.theta = THREE.MathUtils.degToRad(p.az);
    camera.position.copy(new THREE.Vector3().setFromSpherical(sph).add(target));
    camera.fov = p.fov ?? spec.fov;
    camera.near = 0.05;
    camera.far = 60;
    camera.updateProjectionMatrix();
    camera.lookAt(target);
    if (controls) {
      controls.target.copy(target);
      controls.update();
    }
  }, [camera, size, controls, p]);
  return null;
}

function CakeScene({ p, onStats }: { p: LabParams; onStats: (s: unknown) => void }) {
  const model = useMemo(() => buildCake({ quality: p.quality }), [p.quality]);
  useEffect(() => () => model.dispose(), [model]);
  const built = useMemo(() => {
    if (p.view === 'wedge') return cutWedge(model, p.wedgeAt);
    return {
      meshes: model.parts.map((part) => {
        const m = new THREE.Mesh(part.geometry, part.exterior);
        m.castShadow = true;
        m.receiveShadow = true;
        return m;
      }),
      stats: [] as CutStats[],
    };
  }, [model, p.view, p.wedgeAt]);

  useEffect(() => {
    const checks = model.parts.map((part) => checkClosed(part.name, part.geometry));
    const tris = model.parts.reduce((s, part) => s + (part.geometry.index ? part.geometry.index.count / 3 : 0), 0);
    const info = { parts: model.parts.length, tris, checks: checks.filter((c) => !c.ok), cut: built.stats, dims: model.dims };
    onStats(info);
    (window as unknown as { __cakeLook: unknown }).__cakeLook = { model, info };
  }, [model, built, onStats]);

  useEffect(() => {
    if (p.blow < 0) return;
    const id = window.setTimeout(() => model.candles.blowOut(), p.blow * 1000);
    return () => window.clearTimeout(id);
  }, [model, p.blow]);

  useFrame((s, dt) => model.update(Math.min(dt, 0.1), s.clock.elapsedTime));

  return (
    <>
      <primitive object={model.fixtures} />
      {built.meshes.map((m) => (
        <primitive key={m.uuid} object={m} />
      ))}
      {model.attachments.map((a) => (
        <primitive key={a.name} object={a.object} />
      ))}
    </>
  );
}

export default function CakeLookLab() {
  const [p, setP] = useState<LabParams | null>(null);
  const [stats, setStats] = useState<unknown>(null);
  useEffect(() => setP(readParams()), []);
  if (!p) return null;
  return (
    <div className="fixed inset-0 bg-black">
      <Canvas
        shadows="percentage"
        dpr={[1, 2]}
        gl={{ antialias: false, powerPreference: 'high-performance' }}
        camera={{ position: [0, 2.3, 5.2], fov: 33 }}
      >
        <StudioStage quality={p.quality}>
          <CakeScene p={p} onStats={setStats} />
        </StudioStage>
        <OrbitControls makeDefault enableDamping enablePan={false} minDistance={1.2} maxDistance={14} />
        <CameraRig p={p} />
      </Canvas>
      {p.stats && (
        <pre className="pointer-events-none absolute left-3 top-3 max-w-[46vw] whitespace-pre-wrap font-mono text-[10px] leading-tight text-white/70">
          {JSON.stringify(stats, null, 1)}
        </pre>
      )}
    </div>
  );
}
