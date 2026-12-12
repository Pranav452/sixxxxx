import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

import { mulberry32 } from '../core/random';

/** Latex balloon: lathe body (egg with a tapered neck) + tied knot. Body centre at y = 0, radius ≈ 0.5. */
export function buildLatexBalloon(segments = 48): { geometry: THREE.BufferGeometry; knotY: number; radius: number } {
  const prof: [number, number][] = [
    [0.0, -0.655],
    [0.03, -0.652],
    [0.045, -0.63],
    [0.07, -0.595],
    [0.14, -0.53],
    [0.255, -0.415],
    [0.37, -0.255],
    [0.455, -0.07],
    [0.497, 0.1],
    [0.49, 0.255],
    [0.44, 0.39],
    [0.345, 0.495],
    [0.205, 0.563],
    [0.07, 0.59],
    [0.0, 0.593],
  ];
  const curve = new THREE.SplineCurve(prof.map(([r, y]) => new THREE.Vector2(r, y)));
  const pts = curve.getPoints(56).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y));
  pts[0].x = 0;
  pts[pts.length - 1].x = 0;
  const body = new THREE.LatheGeometry(pts, segments);
  body.deleteAttribute('uv');

  // knot: a fat little torus + a crimped lip below it
  const knot = new THREE.TorusGeometry(0.036, 0.02, 10, 18);
  knot.rotateX(Math.PI / 2);
  knot.translate(0, -0.668, 0);
  knot.deleteAttribute('uv');
  const lipPts = [
    new THREE.Vector2(0.0, -0.69),
    new THREE.Vector2(0.028, -0.688),
    new THREE.Vector2(0.042, -0.7),
    new THREE.Vector2(0.034, -0.715),
    new THREE.Vector2(0.0, -0.718),
  ];
  const lip = new THREE.LatheGeometry(lipPts, 16);
  lip.deleteAttribute('uv');
  const g = mergeGeometries([body, knot, lip]);
  body.dispose();
  knot.dispose();
  lip.dispose();
  g.computeBoundingSphere();
  return { geometry: g, knotY: -0.715, radius: 0.5 };
}

/** Puffy foil number "6" (flattened tube along the glyph's stroke). ~1 unit tall, centred. */
export function buildFoilSix(): { geometry: THREE.BufferGeometry; knotY: number; knotX: number; radius: number } {
  const raw: [number, number][] = [
    [0.21, 0.405],
    [0.07, 0.468],
    [-0.09, 0.445],
    [-0.22, 0.33],
    [-0.29, 0.13],
    [-0.305, -0.08],
    [-0.255, -0.3],
    [-0.12, -0.44],
    [0.06, -0.47],
    [0.21, -0.385],
    [0.285, -0.2],
    [0.255, -0.02],
    [0.13, 0.075],
    [-0.04, 0.085],
    [-0.19, 0.01],
    [-0.27, -0.09],
  ];
  const curve = new THREE.CatmullRomCurve3(
    raw.map(([x, y]) => new THREE.Vector3(x, y, 0)),
    false,
    'centripetal',
  );
  const R = 0.112;
  const tube = new THREE.TubeGeometry(curve, 220, R, 28, false);
  const cap = new THREE.SphereGeometry(R, 28, 16);
  const p0 = curve.getPoint(0);
  cap.translate(p0.x, p0.y, 0);
  // keep uvs for the crinkle normal map (sphere uvs are fine)
  const g = mergeGeometries([tube, cap]);
  tube.dispose();
  cap.dispose();
  const pos = g.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i);
    // flatten into a pillow, with a slightly pinched seam at the rim
    const k = Math.abs(z) / R;
    pos.setZ(i, z * 0.6 * (1 - 0.12 * Math.pow(1 - k, 6)));
  }
  g.computeVertexNormals();
  g.computeBoundingBox();
  const bb = g.boundingBox!;
  const cx = (bb.min.x + bb.max.x) / 2;
  const cy = (bb.min.y + bb.max.y) / 2;
  g.translate(-cx, -cy, 0);
  const h = bb.max.y - bb.min.y;
  const s = 1 / h;
  g.scale(s, s, s);
  g.computeBoundingSphere();
  // the ribbon is tied at the bottom of the bowl
  const bottom = curve.getPoint(0.47);
  return { geometry: g, knotY: (-0.47 - R * 0.8 - cy) * s, knotX: (bottom.x - cx) * s, radius: 0.5 };
}

/** crinkled-foil normal map (procedural, tiling) */
export function makeCrinkleNormalMap(size = 256, seed = 7): THREE.DataTexture {
  const rnd = mulberry32(seed);
  const h = new Float32Array(size * size);
  // creases: random soft ridges along random directions
  for (let c = 0; c < 70; c++) {
    const ang = rnd() * Math.PI;
    const nx = Math.cos(ang), ny = Math.sin(ang);
    const off = rnd() * size;
    const w = 1.2 + rnd() * 3.5;
    const amp = (rnd() - 0.5) * 2;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        // tiling distance to the line
        let d = (x * nx + y * ny - off) % size;
        if (d < 0) d += size;
        if (d > size / 2) d -= size;
        h[y * size + x] += amp * Math.exp(-(d * d) / (w * w));
      }
    }
  }
  const data = new Uint8Array(size * size * 4);
  const s = 0.9;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const xl = h[y * size + ((x - 1 + size) % size)], xr = h[y * size + ((x + 1) % size)];
      const yd = h[((y - 1 + size) % size) * size + x], yu = h[((y + 1) % size) * size + x];
      let nx = (xl - xr) * s, ny = (yd - yu) * s, nz = 1;
      const l = Math.hypot(nx, ny, nz);
      nx /= l; ny /= l; nz /= l;
      const i = (y * size + x) * 4;
      data[i] = (nx * 0.5 + 0.5) * 255;
      data[i + 1] = (ny * 0.5 + 0.5) * 255;
      data[i + 2] = (nz * 0.5 + 0.5) * 255;
      data[i + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

/** a ragged, curled scrap of latex */
export function buildShred(seed: number): THREE.BufferGeometry {
  const rnd = mulberry32(seed);
  const g = new THREE.PlaneGeometry(1, 0.55, 4, 2);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    p.setXYZ(i, x + (rnd() - 0.5) * 0.18, y * (0.6 + rnd() * 0.6) + (rnd() - 0.5) * 0.1, 0.35 * x * x + (rnd() - 0.5) * 0.08);
  }
  g.deleteAttribute('uv');
  g.computeVertexNormals();
  return g;
}

/** soft radial sprite for pop flashes */
export function makeGlowTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  const gr = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.18, 'rgba(255,235,242,0.85)');
  gr.addColorStop(0.45, 'rgba(255,170,205,0.25)');
  gr.addColorStop(1, 'rgba(255,120,180,0)');
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
