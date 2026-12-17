import * as THREE from 'three';

/**
 * Canvas-drawn textures (all procedural, generated once at load):
 *  - the white paper lace doily (R = paper mask, G = emboss height, B = soft shadow mask)
 *  - the "6 months" piped lettering (R = tube height, G = coverage, B = contact-shadow halo)
 *  - matchbook cover, polaroid, wax-seal emboss
 */

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  return { c, ctx };
}

function dataTexture(data: Uint8ClampedArray, w: number, h: number, mip = true) {
  const t = new THREE.DataTexture(new Uint8Array(data.buffer.slice(0)), w, h, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.colorSpace = THREE.NoColorSpace;
  t.flipY = false;
  t.generateMipmaps = mip;
  t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

/* ───────────────────────────── doily ───────────────────────────── */

export function makeDoilyTexture(size = 2048): THREE.Texture {
  const S = size;
  const c0 = S / 2;
  const U = (S / 2) * 0.995;
  const N = 48;
  const P = (r: number, a: number): [number, number] => [c0 + Math.cos(a) * r * U, c0 + Math.sin(a) * r * U];

  // ---- mask
  const m = canvas(S, S);
  const g = m.ctx;
  g.fillStyle = '#000';
  g.fillRect(0, 0, S, S);
  g.fillStyle = '#fff';
  // scalloped outline with tiny picots
  g.beginPath();
  const steps = N * 24;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const loc = ((a / (Math.PI * 2)) * N) % 1;
    const scal = Math.sqrt(Math.max(0, 1 - Math.pow((loc - 0.5) * 2, 2)));
    const pic = Math.pow(Math.abs(Math.sin(loc * Math.PI * 3)), 6) * 0.006;
    const r = 0.952 + 0.042 * scal + pic;
    const [x, y] = P(r, a);
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.closePath();
  g.fill();

  g.globalCompositeOperation = 'destination-out';
  const ellipse = (r: number, a: number, rr: number, rt: number) => {
    const [x, y] = P(r, a);
    g.beginPath();
    g.ellipse(x, y, rr * U, rt * U, a, 0, Math.PI * 2);
    g.fill();
  };
  const drop = (r: number, a: number, len: number, wid: number) => {
    // teardrop pointing outward
    const [x0, y0] = P(r - len * 0.5, a);
    const [x1, y1] = P(r + len * 0.5, a);
    const nx = -Math.sin(a) * wid * U;
    const ny = Math.cos(a) * wid * U;
    g.beginPath();
    g.moveTo(x1, y1);
    g.quadraticCurveTo(x0 + nx * 1.6, y0 + ny * 1.6, x0, y0);
    g.quadraticCurveTo(x0 - nx * 1.6, y0 - ny * 1.6, x1, y1);
    g.fill();
  };
  const dA = (Math.PI * 2) / N;
  for (let k = 0; k < N; k++) {
    const a = k * dA + dA / 2;
    // band A: teardrop + two pin holes in each scallop
    drop(0.928, a, 0.04, 0.0105);
    ellipse(0.958, a, 0.0062, 0.0062);
    ellipse(0.94, a - dA * 0.3, 0.0045, 0.0045);
    ellipse(0.94, a + dA * 0.3, 0.0045, 0.0045);
    ellipse(0.905, a - dA * 0.5, 0.006, 0.006);
    // band B: two radial ovals + a diamond
    ellipse(0.862, a - dA * 0.25, 0.017, 0.0062);
    ellipse(0.862, a + dA * 0.25, 0.017, 0.0062);
    {
      const [x, y] = P(0.862, a - dA * 0.5 + dA);
      g.save();
      g.translate(x, y);
      g.rotate(a + dA * 0.5);
      g.beginPath();
      g.moveTo(-0.011 * U, 0);
      g.lineTo(0, 0.0055 * U);
      g.lineTo(0.011 * U, 0);
      g.lineTo(0, -0.0055 * U);
      g.closePath();
      g.fill();
      g.restore();
    }
    // band D: petals pointing outward with dots between
    drop(0.758, a, 0.042, 0.0085);
    ellipse(0.772, a + dA * 0.5, 0.0048, 0.0048);
    ellipse(0.742, a + dA * 0.5, 0.0038, 0.0038);
  }
  // band C: ring of round holes
  for (let k = 0; k < N * 2; k++) ellipse(0.81, (k + 0.5) * (dA / 2), 0.0068, 0.0068);
  // band E: fine pin holes
  for (let k = 0; k < N * 4; k++) ellipse(0.712, k * (dA / 4), 0.0028, 0.0028);
  g.globalCompositeOperation = 'source-over';

  // ---- emboss height
  const e = canvas(S, S);
  const eg = e.ctx;
  eg.fillStyle = '#000';
  eg.fillRect(0, 0, S, S);
  eg.strokeStyle = '#fff';
  const ring = (r: number, w: number, alpha: number) => {
    eg.globalAlpha = alpha;
    eg.lineWidth = w * U;
    eg.beginPath();
    eg.arc(c0, c0, r * U, 0, Math.PI * 2);
    eg.stroke();
  };
  ring(0.895, 0.004, 1);
  ring(0.835, 0.0035, 1);
  ring(0.79, 0.003, 1);
  ring(0.728, 0.003, 1);
  ring(0.69, 0.004, 0.8);
  ring(0.6, 0.003, 0.6);
  ring(0.45, 0.003, 0.5);
  eg.globalAlpha = 0.85;
  eg.lineWidth = 0.0022 * U;
  for (let k = 0; k < N * 2; k++) {
    const a = k * (dA / 2);
    const [x0, y0] = P(0.84, a);
    const [x1, y1] = P(0.888, a);
    eg.beginPath();
    eg.moveTo(x0, y0);
    eg.lineTo(x1, y1);
    eg.stroke();
  }
  // raised rims around every hole: dilate the holes a little
  eg.globalAlpha = 0.7;
  eg.filter = `blur(${Math.max(1, S / 900)}px)`;
  eg.globalCompositeOperation = 'lighter';
  eg.drawImage(m.c, 0, 0);
  eg.filter = 'none';
  eg.globalCompositeOperation = 'source-over';
  eg.globalAlpha = 1;

  // ---- soft shadow mask (blurred lace)
  const s = canvas(S / 2, S / 2);
  s.ctx.filter = `blur(${S / 700}px)`;
  s.ctx.drawImage(m.c, 0, 0, S / 2, S / 2);
  s.ctx.filter = 'none';

  const md = m.ctx.getImageData(0, 0, S, S).data;
  const ed = eg.getImageData(0, 0, S, S).data;
  // upscale the shadow lookups by sampling the half-res canvas
  const sd = s.ctx.getImageData(0, 0, S / 2, S / 2).data;
  const out = new Uint8ClampedArray(S * S * 4);
  const hs = S / 2;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const i = (y * S + x) * 4;
      const j = ((y >> 1) * hs + (x >> 1)) * 4;
      const mask = md[i];
      out[i] = mask;
      // height: paper is raised where the emboss is bright, sinks a touch into the holes' rims
      out[i + 1] = mask > 127 ? Math.min(255, ed[i] * 0.9 + 20) : 0;
      out[i + 2] = sd[j];
      out[i + 3] = 255;
    }
  }
  return dataTexture(out, S, S);
}

/* ───────────────────────────── piped lettering ───────────────────────────── */

/** exact Euclidean distance transform (Felzenszwalb) — distance (px) from inside pixels to the nearest outside pixel */
function edt(inside: Uint8Array, w: number, h: number): Float32Array {
  const INF = 1e20;
  const f = new Float32Array(Math.max(w, h));
  const d = new Float32Array(Math.max(w, h));
  const v = new Int32Array(Math.max(w, h));
  const z = new Float32Array(Math.max(w, h) + 1);
  const grid = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) grid[i] = inside[i] ? INF : 0;
  const pass = (n: number) => {
    let k = 0;
    v[0] = 0;
    z[0] = -INF;
    z[1] = INF;
    for (let q = 1; q < n; q++) {
      let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      while (s <= z[k]) {
        k--;
        s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      }
      k++;
      v[k] = q;
      z[k] = s;
      z[k + 1] = INF;
    }
    k = 0;
    for (let q = 0; q < n; q++) {
      while (z[k + 1] < q) k++;
      d[q] = (q - v[k]) * (q - v[k]) + f[v[k]];
    }
  };
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) f[y] = grid[y * w + x];
    pass(h);
    for (let y = 0; y < h; y++) grid[y * w + x] = d[y];
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) f[x] = grid[y * w + x];
    pass(w);
    for (let x = 0; x < w; x++) grid[y * w + x] = Math.sqrt(d[x]);
  }
  return grid;
}

export async function makeLetteringTexture(text: string, aspect: number, fontVar = '--ff-hand'): Promise<THREE.Texture> {
  const W = 1024;
  const Hh = Math.round(W / aspect);
  let family = getComputedStyle(document.documentElement).getPropertyValue(fontVar).trim();
  if (!family) family = 'cursive';
  const px = Math.round(Hh * 0.52);
  const font = `${px}px ${family}`;
  try {
    await document.fonts.load(font, text);
  } catch {
    /* fall back to whatever is available */
  }
  const { c, ctx } = canvas(W, Hh);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, Hh);
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const m = ctx.measureText(text);
  const maxW = W * 0.9;
  const sc = Math.min(1, maxW / Math.max(1, m.width));
  ctx.save();
  ctx.translate(W / 2, Hh * 0.52);
  ctx.rotate(-0.045);
  ctx.scale(sc, sc);
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = '#fff';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.lineWidth = px * 0.06;
  ctx.fillText(text, 0, 0);
  ctx.strokeText(text, 0, 0);
  ctx.restore();

  const img = ctx.getImageData(0, 0, W, Hh);
  const inside = new Uint8Array(W * Hh);
  for (let i = 0; i < W * Hh; i++) inside[i] = img.data[i * 4] > 110 ? 1 : 0;
  const dist = edt(inside, W, Hh);
  // tube profile: round section with a plateau radius k (thick strokes flatten like real piping)
  const k = px * 0.042;
  const height = new Float32Array(W * Hh);
  for (let i = 0; i < W * Hh; i++) {
    const dd = Math.min(dist[i], k);
    height[i] = inside[i] ? Math.sqrt(Math.max(0, dd * (2 * k - dd))) / k : 0;
  }
  // soften (separable 5-tap binomial, twice) so the tube normals are smooth
  let soft: Float32Array = height;
  const tmp = new Float32Array(W * Hh);
  const kw = [1, 4, 6, 4, 1];
  for (let pass = 0; pass < 2; pass++) {
    const src = soft;
    for (let y = 0; y < Hh; y++)
      for (let x = 0; x < W; x++) {
        let acc = 0;
        for (let k2 = -2; k2 <= 2; k2++) acc += src[y * W + Math.min(W - 1, Math.max(0, x + k2))] * kw[k2 + 2];
        tmp[y * W + x] = acc / 16;
      }
    const dst = new Float32Array(W * Hh);
    for (let y = 0; y < Hh; y++)
      for (let x = 0; x < W; x++) {
        let acc = 0;
        for (let k2 = -2; k2 <= 2; k2++) acc += tmp[Math.min(Hh - 1, Math.max(0, y + k2)) * W + x] * kw[k2 + 2];
        dst[y * W + x] = acc / 16;
      }
    soft = dst;
  }
  // contact shadow / AO halo: blurred coverage, nudged away from the key light (toward +x and the back)
  const sh = canvas(W, Hh);
  sh.ctx.fillStyle = '#000';
  sh.ctx.fillRect(0, 0, W, Hh);
  sh.ctx.filter = `blur(${Math.round(px * 0.03)}px)`;
  sh.ctx.drawImage(c, px * 0.02, -px * 0.012);
  sh.ctx.filter = 'none';
  const sd = sh.ctx.getImageData(0, 0, W, Hh).data;
  const out = new Uint8ClampedArray(W * Hh * 4);
  for (let i = 0; i < W * Hh; i++) {
    out[i * 4] = Math.round(Math.min(1, soft[i]) * 255);
    out[i * 4 + 1] = inside[i] ? 255 : 0;
    out[i * 4 + 2] = sd[i * 4];
    out[i * 4 + 3] = 255;
  }
  const t = dataTexture(out, W, Hh, true);
  t.wrapS = THREE.ClampToEdgeWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

/* ───────────────────────────── props ───────────────────────────── */

export function makeMatchbookTexture(): THREE.Texture {
  const W = 512;
  const Hh = 768;
  const { c, ctx } = canvas(W, Hh);
  // cream card with a deep red printed panel, worn edges
  ctx.fillStyle = '#efe4cf';
  ctx.fillRect(0, 0, W, Hh);
  ctx.fillStyle = '#7d151b';
  ctx.fillRect(28, 28, W - 56, Hh * 0.66);
  ctx.strokeStyle = '#efe4cf';
  ctx.lineWidth = 6;
  ctx.strokeRect(46, 46, W - 92, Hh * 0.66 - 36);
  ctx.fillStyle = '#efe4cf';
  ctx.textAlign = 'center';
  ctx.font = '600 44px Georgia, serif';
  ctx.fillText('— 12 · 06 · 26 —', W / 2, 170);
  ctx.font = 'italic 70px Georgia, serif';
  ctx.fillText('us', W / 2, 300);
  // little heart
  ctx.beginPath();
  const hx = W / 2;
  const hy = 380;
  ctx.moveTo(hx, hy + 34);
  ctx.bezierCurveTo(hx - 60, hy - 4, hx - 26, hy - 44, hx, hy - 14);
  ctx.bezierCurveTo(hx + 26, hy - 44, hx + 60, hy - 4, hx, hy + 34);
  ctx.fill();
  ctx.font = '500 26px Georgia, serif';
  ctx.fillText('SAFETY MATCHES', W / 2, 470);
  // striker strip at the bottom
  ctx.fillStyle = '#3a2a22';
  ctx.fillRect(0, Hh * 0.8, W, Hh * 0.075);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  for (let i = 0; i < 900; i++) ctx.fillRect(Math.random() * W, Hh * 0.8 + Math.random() * Hh * 0.075, 2, 2);
  // print wear
  ctx.globalCompositeOperation = 'multiply';
  for (let i = 0; i < 260; i++) {
    ctx.fillStyle = `rgba(120,90,60,${Math.random() * 0.05})`;
    ctx.beginPath();
    ctx.arc(Math.random() * W, Math.random() * Hh, Math.random() * 18, 0, Math.PI * 2);
    ctx.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export async function makePolaroidTexture(src: string): Promise<THREE.Texture> {
  const W = 880;
  const Hh = 1070;
  const { c, ctx } = canvas(W, Hh);
  ctx.fillStyle = '#f6f3ec';
  ctx.fillRect(0, 0, W, Hh);
  const img = new Image();
  img.decoding = 'async';
  img.src = src;
  try {
    await img.decode();
  } catch {
    /* blank photo if decoding fails */
  }
  const x0 = 56;
  const y0 = 56;
  const pw = W - 112;
  const ph = pw; // square window
  if (img.naturalWidth) {
    const ar = img.naturalWidth / img.naturalHeight;
    let sw = img.naturalWidth;
    let sh = img.naturalHeight;
    let sx = 0;
    let sy = 0;
    if (ar > 1) {
      sw = img.naturalHeight;
      sx = (img.naturalWidth - sw) / 2;
    } else {
      sh = img.naturalWidth;
      sy = (img.naturalHeight - sh) * 0.3;
    }
    ctx.filter = 'sepia(0.22) saturate(0.9) contrast(0.94) brightness(1.03)';
    ctx.drawImage(img, sx, sy, sw, sh, x0, y0, pw, ph);
    ctx.filter = 'none';
  } else {
    ctx.fillStyle = '#6b5a4e';
    ctx.fillRect(x0, y0, pw, ph);
  }
  // inner shadow of the window
  const grd = ctx.createLinearGradient(0, y0, 0, y0 + 30);
  grd.addColorStop(0, 'rgba(0,0,0,0.18)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grd;
  ctx.fillRect(x0, y0, pw, 30);
  // handwritten caption
  let family = getComputedStyle(document.documentElement).getPropertyValue('--ff-hand').trim() || 'cursive';
  try {
    await document.fonts.load(`46px ${family}`, 'us, 12.06');
  } catch {
    family = 'cursive';
  }
  ctx.fillStyle = '#2b2522';
  ctx.font = `46px ${family}`;
  ctx.textAlign = 'center';
  ctx.fillText('us ♡', W / 2, y0 + ph + 120);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** wax seal relief: R = height (heart + ring + rough rim) */
export function makeSealTexture(): THREE.Texture {
  const S = 512;
  const { c, ctx } = canvas(S, S);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, S, S);
  ctx.filter = 'blur(3px)';
  ctx.fillStyle = '#888';
  ctx.beginPath();
  ctx.arc(S / 2, S / 2, S * 0.36, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#000';
  ctx.beginPath();
  ctx.arc(S / 2, S / 2, S * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  const hx = S / 2;
  const hy = S * 0.47;
  const k = S * 0.0021;
  ctx.beginPath();
  ctx.moveTo(hx, hy + 70 * k);
  ctx.bezierCurveTo(hx - 105 * k, hy + 5 * k, hx - 55 * k, hy - 75 * k, hx, hy - 25 * k);
  ctx.bezierCurveTo(hx + 55 * k, hy - 75 * k, hx + 105 * k, hy + 5 * k, hx, hy + 70 * k);
  ctx.fill();
  ctx.filter = 'none';
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  return t;
}
