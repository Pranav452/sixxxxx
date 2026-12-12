'use client';

import * as THREE from 'three';

/* ────────────────────────────────────────────────────────────────────────────
   Procedural cake knife: long stainless slicer (flat-ground bevel, brushed finish,
   laser-etched monogram), polished bolster, black resin handle with pink accents.

   Local frame: the TIP of the cutting edge is the origin; the blade runs along −X
   (tip → heel → handle), the edge is at y = 0, the spine at +y, thickness along Z.
   ──────────────────────────────────────────────────────────────────────────── */

export const KNIFE = {
  bladeLength: 2.05,
  heelHeight: 0.3,
  tipHeight: 0.245,
  thickness: 0.018,
  handleLength: 1.1,
};

export interface KnifeModel {
  object: THREE.Group;
  /** fade in/out (0…1) */
  setOpacity(o: number): void;
  /** private studio reflections so the steel always reads as steel */
  setEnvMap(tex: THREE.Texture | null, intensity?: number): void;
  dispose(): void;
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function bladeOutline(u: number): { edge: number; spine: number } {
  // u: 0 heel → 1 tip
  const H0 = KNIFE.heelHeight;
  const H1 = KNIFE.tipHeight;
  const uT = 0.84;
  const spineB = (x: number) => H0 + (H1 - H0) * x - 0.012 * Math.sin(Math.PI * x);
  const edgeB = (x: number) => 0.006 * x;
  if (u <= uT) return { edge: edgeB(u), spine: spineB(u) };
  const s = (u - uT) / (1 - uT);
  const e0 = edgeB(uT);
  const s0 = spineB(uT);
  // asymmetric rounded tip: the edge sweeps up into the point, the spine drops gently
  const k = Math.sqrt(Math.max(0, 1 - s * s));
  const tipY = e0 + (s0 - e0) * 0.42;
  const spine = tipY + (s0 - tipY) * Math.pow(k, 0.85);
  const edge = tipY - (tipY - e0) * Math.pow(k, 1.6);
  return { edge, spine };
}

function makeBladeGeometry(): THREE.BufferGeometry {
  const NU = 96;
  const NV = 14;
  const L = KNIFE.bladeLength;
  const T = KNIFE.thickness;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const thick = (u: number, v: number) => {
    // flat-ground: full thickness in the upper 60%, tapering to a fine edge
    const across = 0.06 + 0.94 * smooth(0, 0.42, v);
    const along = 1 - 0.55 * smooth(0.55, 1, u);
    return T * across * along;
  };
  const vid = (side: number, i: number, j: number) => side * (NU + 1) * (NV + 1) + i * (NV + 1) + j;
  for (let side = 0; side < 2; side++) {
    const sz = side === 0 ? 1 : -1;
    for (let i = 0; i <= NU; i++) {
      const u = i / NU;
      const { edge, spine } = bladeOutline(u);
      for (let j = 0; j <= NV; j++) {
        const v = j / NV;
        // concentrate rows near the edge for a crisp bevel line
        const vv = Math.pow(v, 0.8);
        const y = edge + (spine - edge) * vv;
        pos.push(-L + u * L, y, (sz * thick(u, vv)) / 2);
        // front face uses the left half of the texture (with the etched mark), back face the right half
        uv.push(side === 0 ? u * 0.5 : 0.5 + u * 0.5, vv);
      }
    }
  }
  for (let side = 0; side < 2; side++) {
    for (let i = 0; i < NU; i++) {
      for (let j = 0; j < NV; j++) {
        const a = vid(side, i, j);
        const b = vid(side, i + 1, j);
        const c = vid(side, i + 1, j + 1);
        const d = vid(side, i, j + 1);
        if (side === 0) idx.push(a, b, c, a, c, d);
        else idx.push(a, c, b, a, d, c);
      }
    }
  }
  // spine and edge strips (separate vertices → crisp)
  const base = pos.length / 3;
  for (const j of [NV, 0]) {
    for (let i = 0; i <= NU; i++) {
      for (let side = 0; side < 2; side++) {
        const k = vid(side, i, j);
        pos.push(pos[3 * k], pos[3 * k + 1], pos[3 * k + 2]);
        uv.push(uv[2 * k], uv[2 * k + 1]);
      }
    }
  }
  for (let s = 0; s < 2; s++) {
    const off = base + s * (NU + 1) * 2;
    for (let i = 0; i < NU; i++) {
      const a = off + i * 2;
      const b = off + (i + 1) * 2;
      if (s === 0) idx.push(a, a + 1, b + 1, a, b + 1, b);
      else idx.push(a, b + 1, a + 1, a, b, b + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** swept superellipse along −X (handle / bolster), with domed end */
function makeSweep(
  x0: number,
  x1: number,
  rings: number,
  radial: number,
  profile: (s: number) => { w: number; h: number; y: number },
  exp: number,
  domeEnd: boolean,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  const ringPts = (s: number) => {
    const { w, h, y } = profile(s);
    const pts: [number, number][] = [];
    for (let k = 0; k < radial; k++) {
      const a = (k / radial) * Math.PI * 2;
      const c = Math.cos(a);
      const sn = Math.sin(a);
      const pz = Math.sign(c) * Math.pow(Math.abs(c), 2 / exp) * w;
      const py = Math.sign(sn) * Math.pow(Math.abs(sn), 2 / exp) * h + y;
      pts.push([py, pz]);
    }
    return pts;
  };
  const N = rings;
  for (let r = 0; r <= N; r++) {
    const s = r / N;
    let x = x0 + (x1 - x0) * s;
    let scale = 1;
    if (domeEnd && s > 0.9) {
      const d = (s - 0.9) / 0.1;
      scale = Math.sqrt(Math.max(0.0001, 1 - d * d));
      x = x0 + (x1 - x0) * (0.9 + 0.1 * Math.sin((d * Math.PI) / 2) * 0.6 + 0.04 * d);
    }
    const pts = ringPts(Math.min(1, s));
    const { y } = profile(Math.min(1, s));
    for (const [py, pz] of pts) pos.push(x, y + (py - y) * scale, pz * scale);
  }
  for (let r = 0; r < N; r++) {
    for (let k = 0; k < radial; k++) {
      const a = r * radial + k;
      const b = r * radial + ((k + 1) % radial);
      const c = (r + 1) * radial + ((k + 1) % radial);
      const d = (r + 1) * radial + k;
      idx.push(a, d, c, a, c, b);
    }
  }
  // caps
  const capStart = pos.length / 3;
  const p0 = profile(0);
  pos.push(x0, p0.y, 0);
  for (let k = 0; k < radial; k++) idx.push(capStart, (k + 1) % radial, k);
  if (!domeEnd) {
    const capEnd = pos.length / 3;
    const p1 = profile(1);
    pos.push(x1, p1.y, 0);
    for (let k = 0; k < radial; k++) idx.push(capEnd, N * radial + k, N * radial + ((k + 1) % radial));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function brushedTextures(): { color: THREE.CanvasTexture; rough: THREE.CanvasTexture } {
  const W = 2048;
  const H = 128;
  const c1 = document.createElement('canvas');
  c1.width = W;
  c1.height = H;
  const c2 = document.createElement('canvas');
  c2.width = W;
  c2.height = H;
  const cx = c1.getContext('2d')!;
  const rx = c2.getContext('2d')!;
  // colour: near-white with faint long streaks
  cx.fillStyle = '#f2f3f5';
  cx.fillRect(0, 0, W, H);
  rx.fillStyle = 'rgb(0,46,0)';
  rx.fillRect(0, 0, W, H);
  for (let i = 0; i < 900; i++) {
    const y = Math.random() * H;
    const x = Math.random() * W;
    const len = 60 + Math.random() * 420;
    const a = 0.025 + Math.random() * 0.05;
    cx.strokeStyle = `rgba(120,124,132,${a})`;
    cx.lineWidth = 0.6;
    cx.beginPath();
    cx.moveTo(x, y);
    cx.lineTo(x + len, y + (Math.random() - 0.5) * 0.6);
    cx.stroke();
    const g = Math.floor(30 + Math.random() * 40);
    rx.strokeStyle = `rgba(0,${g},0,0.5)`;
    rx.lineWidth = 0.8;
    rx.beginPath();
    rx.moveTo(x, y);
    rx.lineTo(x + len, y);
    rx.stroke();
  }
  // bevel line: the ground edge is a touch brighter / smoother
  const grad = cx.createLinearGradient(0, H, 0, 0);
  grad.addColorStop(0, 'rgba(255,255,255,0.35)');
  grad.addColorStop(0.3, 'rgba(255,255,255,0.0)');
  cx.fillStyle = grad;
  cx.fillRect(0, 0, W, H);

  // laser-etched monogram near the heel (u≈0.08–0.3), mid-height (v≈0.55)
  let family = 'serif';
  try {
    const v = getComputedStyle(document.documentElement).getPropertyValue('--ff-script').trim();
    if (v) family = `${v}, cursive`;
  } catch {
    /* default */
  }
  const drawMark = (ctx: CanvasRenderingContext2D, fill: string) => {
    ctx.save();
    // canvas y=0 is the top row → v=1 (spine). Text sits at v≈0.56.
    ctx.translate(W * 0.5 * 0.2, H * (1 - 0.56));
    ctx.fillStyle = fill;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `${Math.round(H * 0.42)}px ${family}`;
    ctx.fillText('Mimus', 0, 0);
    ctx.font = `${Math.round(H * 0.13)}px Georgia, serif`;
    ctx.fillText('12 · XII · 2026', W * 0.065, H * 0.04);
    ctx.restore();
  };
  drawMark(cx, 'rgba(70,72,78,0.55)');
  drawMark(rx, 'rgb(0,150,0)');

  const color = new THREE.CanvasTexture(c1);
  color.colorSpace = THREE.SRGBColorSpace;
  color.anisotropy = 8;
  const rough = new THREE.CanvasTexture(c2);
  rough.anisotropy = 8;
  // uv.y = 0 at the edge; CanvasTexture flipY maps canvas top to v=1 → matches
  return { color, rough };
}

export function createKnife(): KnifeModel {
  const group = new THREE.Group();
  group.name = 'cake-knife';
  const L = KNIFE.bladeLength;

  const { color, rough } = brushedTextures();
  const steel = new THREE.MeshPhysicalMaterial({
    color: '#d4d7dc',
    metalness: 1,
    roughness: 0.2,
    map: color,
    roughnessMap: rough,
    envMapIntensity: 1.35,
    transparent: false,
  });
  const polished = new THREE.MeshPhysicalMaterial({
    color: '#e3e5e9',
    metalness: 1,
    roughness: 0.1,
    envMapIntensity: 1.5,
  });
  const resin = new THREE.MeshPhysicalMaterial({
    color: '#0c0a0c',
    metalness: 0,
    roughness: 0.34,
    clearcoat: 1,
    clearcoatRoughness: 0.16,
    envMapIntensity: 1.2,
  });
  const pink = new THREE.MeshPhysicalMaterial({
    color: '#ff4f9a',
    metalness: 0.35,
    roughness: 0.22,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    emissive: new THREE.Color('#ff2e88'),
    emissiveIntensity: 0.06,
    envMapIntensity: 1.3,
  });
  const mats = [steel, polished, resin, pink];

  const blade = new THREE.Mesh(makeBladeGeometry(), steel);
  blade.castShadow = true;
  group.add(blade);

  // bolster (polished collar), pink spacer, handle, pink end ring, butt cap
  const bolsterLen = 0.075;
  const hx0 = -L - bolsterLen;
  const bolster = new THREE.Mesh(
    makeSweep(-L + 0.012, hx0, 6, 40, (s) => ({ w: 0.05 + 0.012 * s, h: 0.125 + 0.01 * s, y: 0.19 + 0.0 * s }), 3.2, false),
    polished,
  );
  bolster.castShadow = true;
  group.add(bolster);

  const spacer = new THREE.Mesh(
    makeSweep(hx0, hx0 - 0.018, 2, 40, () => ({ w: 0.066, h: 0.139, y: 0.19 }), 3.0, false),
    pink,
  );
  group.add(spacer);

  const HL = KNIFE.handleLength;
  const handleProfile = (s: number) => {
    const swell = Math.sin(Math.PI * Math.min(1, s * 1.05)) * 0.016;
    return { w: 0.066 + swell * 0.7 - 0.004 * s, h: 0.139 + swell - 0.012 * s, y: 0.19 + 0.022 * s * s };
  };
  const handle = new THREE.Mesh(makeSweep(hx0 - 0.018, hx0 - 0.018 - HL, 48, 48, handleProfile, 2.7, false), resin);
  handle.castShadow = true;
  group.add(handle);

  const ringX = hx0 - 0.018 - HL;
  const endRing = new THREE.Mesh(
    makeSweep(ringX, ringX - 0.022, 2, 48, () => ({ ...handleProfile(1), w: handleProfile(1).w + 0.002, h: handleProfile(1).h + 0.002 }), 2.7, false),
    pink,
  );
  group.add(endRing);
  const butt = new THREE.Mesh(
    makeSweep(ringX - 0.022, ringX - 0.085, 14, 48, (s) => {
      const p = handleProfile(1);
      const k = Math.cos((s * Math.PI) / 2);
      return { w: p.w * (0.35 + 0.65 * k), h: p.h * (0.35 + 0.65 * k), y: p.y };
    }, 2.7, true),
    resin,
  );
  butt.castShadow = true;
  group.add(butt);

  // rivets (both sides)
  const rivetGeo = new THREE.CylinderGeometry(0.019, 0.019, 1, 24);
  rivetGeo.rotateX(Math.PI / 2);
  for (const s of [0.2, 0.52, 0.84]) {
    const x = hx0 - 0.018 - HL * s;
    const p = handleProfile(s);
    const r = new THREE.Mesh(rivetGeo, polished);
    r.position.set(x, p.y, 0);
    r.scale.set(1, 1, p.w * 2 + 0.003);
    group.add(r);
  }

  return {
    object: group,
    setEnvMap(tex: THREE.Texture | null, intensity = 1) {
      const k = [1.15, 1.3, 1.0, 1.1];
      mats.forEach((m, i) => {
        m.envMap = tex;
        m.envMapIntensity = k[i] * intensity;
        m.needsUpdate = true;
      });
    },
    setOpacity(o: number) {
      const vis = o > 0.002;
      group.visible = vis;
      for (const m of mats) {
        const needs = o < 0.999;
        if (m.transparent !== needs) {
          m.transparent = needs;
          m.needsUpdate = true;
        }
        m.opacity = o;
      }
    },
    dispose() {
      group.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).geometry.dispose();
      });
      for (const m of mats) m.dispose();
      color.dispose();
      rough.dispose();
    },
  };
}
