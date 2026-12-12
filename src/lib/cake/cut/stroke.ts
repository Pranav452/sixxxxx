import { CUT, type Vec2 } from './config';

/* Stroke path processing in XZ: resample → simplify → split at sharp turns / self-intersections. */

export function pathLength(p: Vec2[]): number {
  let l = 0;
  for (let i = 1; i < p.length; i++) l += Math.hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z);
  return l;
}

/** Evenly resample a polyline by arc length (keeps both endpoints). */
export function resample(p: Vec2[], step: number = CUT.resample): Vec2[] {
  if (p.length < 2) return p.slice();
  const out: Vec2[] = [{ ...p[0] }];
  let carry = 0;
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1];
    const b = p[i];
    const seg = Math.hypot(b.x - a.x, b.z - a.z);
    if (seg < 1e-9) continue;
    let d = step - carry;
    while (d <= seg) {
      const t = d / seg;
      out.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
      d += step;
    }
    carry = seg - (d - step);
  }
  const last = p[p.length - 1];
  const tail = out[out.length - 1];
  if (Math.hypot(last.x - tail.x, last.z - tail.z) > step * 0.25) out.push({ ...last });
  else out[out.length - 1] = { ...last };
  return out;
}

function perpDist(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const l2 = dx * dx + dz * dz;
  if (l2 < 1e-14) return Math.hypot(p.x - a.x, p.z - a.z);
  let t = ((p.x - a.x) * dx + (p.z - a.z) * dz) / l2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p.x - (a.x + dx * t), p.z - (a.z + dz * t));
}

/** Iterative Ramer–Douglas–Peucker. */
export function rdp(p: Vec2[], eps: number): Vec2[] {
  if (p.length < 3) return p.slice();
  const keep = new Uint8Array(p.length);
  keep[0] = keep[p.length - 1] = 1;
  const stack: [number, number][] = [[0, p.length - 1]];
  while (stack.length) {
    const [s, e] = stack.pop()!;
    let best = -1;
    let bestD = eps;
    for (let i = s + 1; i < e; i++) {
      const d = perpDist(p[i], p[s], p[e]);
      if (d > bestD) {
        bestD = d;
        best = i;
      }
    }
    if (best >= 0) {
      keep[best] = 1;
      stack.push([s, best], [best, e]);
    }
  }
  return p.filter((_, i) => keep[i]);
}

/** Resample + simplify to at most `maxPoints`. */
export function simplifyStroke(p: Vec2[]): Vec2[] {
  const r = resample(p);
  let eps = CUT.rdpEps;
  let s = rdp(r, eps);
  while (s.length > CUT.maxPoints && eps < 0.5) {
    eps *= 1.4;
    s = rdp(r, eps);
  }
  // drop near-duplicate points (degenerate segments break mitres)
  const out: Vec2[] = [s[0]];
  for (let i = 1; i < s.length; i++) {
    const q = out[out.length - 1];
    if (Math.hypot(s[i].x - q.x, s[i].z - q.z) > 1e-4) out.push(s[i]);
  }
  return out;
}

function turnDeg(a: Vec2, b: Vec2, c: Vec2): number {
  const ux = b.x - a.x, uz = b.z - a.z;
  const vx = c.x - b.x, vz = c.z - b.z;
  const lu = Math.hypot(ux, uz), lv = Math.hypot(vx, vz);
  if (lu < 1e-9 || lv < 1e-9) return 0;
  const cos = Math.max(-1, Math.min(1, (ux * vx + uz * vz) / (lu * lv)));
  return (Math.acos(cos) * 180) / Math.PI;
}

function segIntersect(a: Vec2, b: Vec2, c: Vec2, d: Vec2): { t: number; u: number } | null {
  const rX = b.x - a.x, rZ = b.z - a.z;
  const sX = d.x - c.x, sZ = d.z - c.z;
  const den = rX * sZ - rZ * sX;
  if (Math.abs(den) < 1e-12) return null;
  const qx = c.x - a.x, qz = c.z - a.z;
  const t = (qx * sZ - qz * sX) / den;
  const u = (qx * rZ - qz * rX) / den;
  if (t > 1e-6 && t < 1 - 1e-6 && u > 1e-6 && u < 1 - 1e-6) return { t, u };
  return null;
}

/**
 * Split a simplified stroke into brush-safe pieces: no turn sharper than `CUT.splitTurnDeg`
 * inside a piece and no self-intersections (each piece becomes one watertight ribbon).
 * Pieces overlap by their shared endpoint so the cut stays continuous.
 */
export function splitStroke(p: Vec2[]): Vec2[][] {
  if (p.length < 2) return [];
  // 1. sharp turns
  const parts: Vec2[][] = [];
  let cur: Vec2[] = [p[0]];
  for (let i = 1; i < p.length; i++) {
    cur.push(p[i]);
    if (i < p.length - 1 && turnDeg(p[i - 1], p[i], p[i + 1]) > CUT.splitTurnDeg) {
      parts.push(cur);
      cur = [p[i]];
    }
  }
  if (cur.length >= 2) parts.push(cur);

  // 2. self-intersections inside a part (and against earlier parts — earlier parts are
  //    applied first, so only same-part crossings break a ribbon)
  const out: Vec2[][] = [];
  for (const part of parts) {
    let rest = part;
    for (let guard = 0; guard < 16 && rest.length >= 2; guard++) {
      let cutAt: { i: number; t: number } | null = null;
      for (let j = 2; j < rest.length - 1 && !cutAt; j++) {
        for (let i = 0; i < j - 1; i++) {
          const hit = segIntersect(rest[i], rest[i + 1], rest[j], rest[j + 1]);
          if (hit && (!cutAt || hit.u < cutAt.t)) cutAt = { i: j, t: hit.u };
        }
      }
      if (!cutAt) break;
      // split segment j just BEFORE the crossing, so the head ribbon never touches itself
      const a = rest[cutAt.i];
      const b = rest[cutAt.i + 1];
      const segLen = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      const back = Math.min(cutAt.t, (CUT.kerf * 2) / segLen);
      const t = cutAt.t - back;
      const x = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
      const head = rest.slice(0, cutAt.i + 1);
      if (t * segLen > 1e-3) head.push(x);
      out.push(head);
      rest = [t * segLen > 1e-3 ? x : a, ...rest.slice(cutAt.i + 1)];
    }
    if (rest.length >= 2) out.push(rest);
  }
  return out.filter((s) => pathLength(s) > 1e-3);
}

/** Extend the start (dir = -1) or end (dir = +1) of a polyline by `len` along its tangent. */
export function extendEnd(p: Vec2[], atStart: boolean, len: number): void {
  if (p.length < 2) return;
  if (atStart) {
    const a = p[0];
    let k = 1;
    while (k < p.length - 1 && Math.hypot(p[k].x - a.x, p[k].z - a.z) < 0.03) k++;
    const b = p[k];
    const l = Math.hypot(a.x - b.x, a.z - b.z) || 1;
    p.unshift({ x: a.x + ((a.x - b.x) / l) * len, z: a.z + ((a.z - b.z) / l) * len });
  } else {
    const a = p[p.length - 1];
    let k = p.length - 2;
    while (k > 0 && Math.hypot(p[k].x - a.x, p[k].z - a.z) < 0.03) k--;
    const b = p[k];
    const l = Math.hypot(a.x - b.x, a.z - b.z) || 1;
    p.push({ x: a.x + ((a.x - b.x) / l) * len, z: a.z + ((a.z - b.z) / l) * len });
  }
}

/** Closest point on a polyline (XZ) to q. */
export function closestOnPath(p: Vec2[], q: Vec2): Vec2 {
  let best = p[0];
  let bestD = Infinity;
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i];
    const b = p[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const l2 = dx * dx + dz * dz;
    let t = l2 > 0 ? ((q.x - a.x) * dx + (q.z - a.z) * dz) / l2 : 0;
    t = Math.max(0, Math.min(1, t));
    const c = { x: a.x + dx * t, z: a.z + dz * t };
    const d = Math.hypot(q.x - c.x, q.z - c.z);
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  return best;
}
