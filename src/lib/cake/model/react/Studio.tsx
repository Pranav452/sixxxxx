'use client';

import { Environment, Lightformer } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { Bloom, EffectComposer, N8AO, Noise, SMAA, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { type ReactNode, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';

import type { CakeQuality } from '../../types';
import { QUALITY } from '../config';
import { makeBackdrop, makeBokeh } from '../stage';

// a type alias (not an interface) so it stays castable to Record<string, unknown>
export type CakeCameraSpec = {
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
};

/** default framing at 16:9 */
export const CAKE_CAMERA: { position: [number, number, number]; target: [number, number, number]; fov: number; portrait: CakeCameraSpec } = {
  position: [0, 2.5, 6.15],
  target: [0, 0.72, 0],
  fov: 33,
  portrait: { position: [0, 3.25, 7.1], target: [0, 0.8, 0], fov: 38 },
};

/** framing for any aspect ratio (w / h): interpolates between landscape and portrait */
export function cakeCameraFor(aspect: number): CakeCameraSpec {
  const t = THREE.MathUtils.smoothstep(aspect, 0.62, 1.45); // 0 = portrait, 1 = landscape
  const L = CAKE_CAMERA;
  const P = CAKE_CAMERA.portrait;
  const mix = (a: number[], b: number[]) => a.map((v, i) => THREE.MathUtils.lerp(b[i], v, t)) as [number, number, number];
  return { position: mix(L.position, P.position), target: mix(L.target, P.target), fov: THREE.MathUtils.lerp(P.fov, L.fov, t) };
}

/** keeps cast/receive shadow flags on every mesh that uses a cake material (pieces are created by the cutter) */
function ShadowFlags() {
  const scene = useThree((s) => s.scene);
  const frame = useRef(0);
  useFrame(() => {
    if (frame.current++ % 15 !== 0) return;
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || m.userData.noCakeShadow) return;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      if (mats.some((x) => x?.userData?.cakeShadow)) {
        m.castShadow = true;
        m.receiveShadow = true;
      }
    });
  });
  return null;
}

function Backdrop({ quality }: { quality: CakeQuality }) {
  const set = useMemo(() => {
    const backdrop = makeBackdrop();
    const bokeh = makeBokeh(quality === 'low' ? 34 : quality === 'medium' ? 52 : 72);
    return { backdrop, bokeh };
  }, [quality]);
  useEffect(
    () => () => {
      set.backdrop.dispose();
      set.bokeh.dispose();
    },
    [set],
  );
  useFrame((s) => set.bokeh.update(s.clock.elapsedTime));
  return (
    <>
      <primitive object={set.backdrop.mesh} />
      <primitive object={set.bokeh.mesh} />
    </>
  );
}

function KeyLight({ quality }: { quality: CakeQuality }) {
  const ref = useRef<THREE.DirectionalLight>(null);
  const size = QUALITY[quality].shadowMap;
  useEffect(() => {
    const l = ref.current;
    if (!l) return;
    l.target.position.set(0, 0.6, 0);
    l.target.updateMatrixWorld();
    const cam = l.shadow.camera as THREE.OrthographicCamera;
    cam.left = -2.1;
    cam.right = 2.1;
    cam.top = 2.1;
    cam.bottom = -2.1;
    cam.near = 1;
    cam.far = 16;
    cam.updateProjectionMatrix();
    l.shadow.mapSize.set(size, size);
    l.shadow.radius = 5;
    l.shadow.bias = -0.0003;
    l.shadow.normalBias = 0.012;
    l.shadow.map?.dispose();
    l.shadow.map = null;
  }, [size]);
  return (
    <directionalLight ref={ref} position={[-3.2, 6.4, 4.2]} intensity={2.1} color="#fff0e6" castShadow />
  );
}

function Post({ quality }: { quality: CakeQuality }) {
  const ao = useRef<{ configuration: { gammaCorrection: boolean } } | null>(null);
  useEffect(() => {
    if (ao.current) ao.current.configuration.gammaCorrection = false;
  });
  if (quality === 'low') {
    return (
      <EffectComposer multisampling={0}>
        <Bloom mipmapBlur luminanceThreshold={1.4} luminanceSmoothing={0.35} intensity={0.55} radius={0.7} levels={6} />
        <ToneMapping mode={ToneMappingMode.NEUTRAL} />
        <SMAA />
        <Vignette offset={0.3} darkness={0.6} />
      </EffectComposer>
    );
  }
  return (
    <EffectComposer multisampling={0}>
      <N8AO
        ref={ao as never}
        aoRadius={0.22}
        distanceFalloff={0.6}
        intensity={2.2}
        aoSamples={quality === 'high' ? 16 : 10}
        denoiseSamples={quality === 'high' ? 8 : 4}
        denoiseRadius={10}
        halfRes={quality !== 'high'}
        quality={quality === 'high' ? 'high' : 'medium'}
      />
      <Bloom mipmapBlur luminanceThreshold={1.4} luminanceSmoothing={0.35} intensity={0.65} radius={0.72} levels={quality === 'high' ? 8 : 7} />
      <ToneMapping mode={ToneMappingMode.NEUTRAL} />
      <SMAA />
      <Vignette offset={0.28} darkness={0.62} />
      <Noise premultiply opacity={0.32} />
    </EffectComposer>
  );
}

/**
 * The photographic studio: black seamless set + pink glow + bokeh, Lightformer environment,
 * soft key light with shadows, pink & white rims, warm fill, post (AO, bloom, SMAA, vignette, grain, Neutral tone mapping).
 * Goes INSIDE a <Canvas>. Children are rendered inside the lit scene.
 */
export function StudioStage({ children, quality = 'high' }: { children?: ReactNode; quality?: CakeQuality }) {
  return (
    <>
      <Backdrop quality={quality} />
      <ShadowFlags />
      <Environment resolution={256} frames={1} environmentIntensity={0.9}>
        <Lightformer form="rect" intensity={1.7} position={[0, 5.5, 0.6]} scale={[5.5, 4.2, 1]} />
        <Lightformer form="rect" intensity={0.9} position={[-3.4, 2.6, 4.6]} scale={[3.2, 2.2, 1]} color="#fff2ea" />
        <Lightformer form="rect" intensity={2.2} position={[-5.2, 0.9, -2.2]} scale={[1.3, 3.6, 1]} color="#ff3f93" />
        <Lightformer form="rect" intensity={0.42} position={[0, 0.4, -6]} scale={[9, 2.2, 1]} color="#ffe3c8" />
        <Lightformer form="rect" intensity={2.6} position={[4.4, 2.2, -3.2]} scale={[0.45, 6, 1]} color="#ffffff" />
        <Lightformer form="rect" intensity={0.55} position={[4.6, 0.9, 3.8]} scale={[3.5, 2.6, 1]} color="#ffd6ad" />
        <Lightformer form="circle" intensity={1.3} position={[1.8, 4.2, 2.4]} scale={[0.9, 0.9, 1]} color="#fff4ec" />
      </Environment>
      <KeyLight quality={quality} />
      <directionalLight position={[-4.5, 2.2, -4.6]} intensity={2.6} color="#ff4f9a" />
      <directionalLight position={[4.6, 3.2, -3.8]} intensity={1.15} color="#fff6f2" />
      <directionalLight position={[3.8, 1.6, 4.8]} intensity={0.35} color="#ffd8b8" />
      {children}
      <Post quality={quality} />
    </>
  );
}
