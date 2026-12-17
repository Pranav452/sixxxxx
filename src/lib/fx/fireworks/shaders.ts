/**
 * GPU fireworks: every particle is analytic. Spawn writes (p0, v0, birth, life, drag, gravity…)
 * once; the vertex shader evaluates the closed-form linear-drag ballistic each frame:
 *   p(t) = p0 + v0·(1−e^{−kt})/k + g·(t − (1−e^{−kt})/k)/k
 *   v(t) = v0·e^{−kt} + g·(1−e^{−kt})/k
 * Quads are stretched along the projected velocity (motion streaks) with a hot core + halo.
 */

const MOTION = /* glsl */ `
  uniform float uTime;
  uniform float uGravity;
  attribute vec4 aP0T;   // p0.xyz, birth time
  attribute vec4 aV0L;   // v0.xyz, life
  attribute vec4 aPhys;  // drag k, gravity scale, size, mode
  attribute vec4 aCol;   // rgb, seed
  attribute vec4 aFx;    // strobe Hz, twinkle, streak, ember
  void motion(float age, out vec3 pos, out vec3 vel) {
    float k = max(aPhys.x, 0.01);
    float e = exp(-k * age);
    float f = (1.0 - e) / k;
    vec3 g = vec3(0.0, -uGravity * aPhys.y, 0.0);
    pos = aP0T.xyz + aV0L.xyz * f + g * ((age - f) / k);
    vel = aV0L.xyz * e + g * f;
  }
`;

export const sparkVertex = /* glsl */ `
  ${MOTION}
  uniform float uStreak;
  uniform float uPxView;
  uniform float uSizeScale;
  varying vec2 vQ;
  varying vec3 vColor;
  varying float vLenR;
  varying float vMode;

  void main() {
    float age = uTime - aP0T.w;
    float life = aV0L.w;
    if (age < 0.0 || age > life) {
      gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
      vQ = vec2(0.0); vColor = vec3(0.0); vLenR = 2.0; vMode = 0.0;
      return;
    }
    vec3 pos; vec3 vel;
    motion(age, pos, vel);
    float lt = age / life;
    float mode = aPhys.w;
    float seed = aCol.w;
    float size = aPhys.z;
    vec3 col = aCol.rgb;
    vec3 hot = vec3(1.0, 0.97, 0.93);
    vec3 ember = vec3(1.0, 0.36, 0.12);
    float b = 1.0;

    if (mode < 0.5) {                 // star
      b = smoothstep(0.0, 0.025, age) * (1.0 - smoothstep(0.6, 1.0, lt));
      col = mix(hot, col, smoothstep(0.02, 0.2, lt));
      col = mix(col, ember * 0.85, smoothstep(0.5, 1.0, lt) * aFx.w);
      size *= mix(1.3, 0.62, lt);
    } else if (mode < 1.5) {          // spark / trail glitter
      b = pow(1.0 - lt, 1.5);
      col = mix(hot, col, smoothstep(0.0, 0.3, lt));
      col = mix(col, ember, smoothstep(0.25, 1.0, lt) * aFx.w);
      size *= mix(1.0, 0.45, lt);
    } else if (mode < 2.5) {          // sky glow
      b = exp(-age * 3.4) * 0.8 + 0.2 * (1.0 - lt) * (1.0 - lt);
      size *= 0.7 + 0.45 * sqrt(lt);
    } else if (mode < 3.5) {          // flash / crackle pop
      b = (1.0 - lt);
      b *= b;
      size *= 0.55 + 0.9 * lt;
    } else {                          // rocket head
      b = 0.8 + 0.2 * sin(age * 73.0 + seed * 20.0);
      col = mix(hot, col, 0.4);
    }

    float tw = aFx.y;
    if (tw > 0.0) {
      float s = sin(age * (24.0 + seed * 30.0) + seed * 97.0) * 0.5 + 0.5;
      b *= (1.0 - tw) + tw * s * s * 1.8;
    }
    if (aFx.x > 0.0 && lt > 0.16) {
      b *= step(0.5, fract(age * aFx.x + seed * 3.17));
    }

    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    size *= length(modelMatrix[0].xyz) * uSizeScale;
    float minS = uPxView * max(-mv.z, 0.01) * 1.4;
    if (size < minS) {
      float r = size / minS;
      b *= r * r;
      size = minS;
    }

    vec2 d = (modelViewMatrix * vec4(vel, 0.0)).xy;
    float sp = length(d);
    vec2 dir = sp > 1e-5 ? d / sp : vec2(0.0, 1.0);
    vec2 perp = vec2(dir.y, -dir.x); // keep the quad's winding (det +1)
    float stretch = (mode > 1.5 && mode < 3.5) ? 0.0 : sp * uStreak * aFx.z;
    stretch = min(stretch, size * 40.0);
    vec2 q = position.xy;
    float along = q.y > 0.0 ? size : -(size + stretch);
    mv.xy += perp * (q.x * size) + dir * along;
    gl_Position = projectionMatrix * mv;
    vQ = q;
    vLenR = 2.0 + stretch / size;
    vColor = col * b;
    vMode = mode;
  }
`;

export const sparkFragment = /* glsl */ `
  varying vec2 vQ;
  varying vec3 vColor;
  varying float vLenR;
  varying float vMode;
  void main() {
    float x = vQ.x;
    float s = (vQ.y * 0.5 + 0.5) * vLenR;
    float sc = vLenR - 1.0;
    float d;
    float tail = 1.0;
    if (s > sc) {
      d = length(vec2(x, s - sc));
    } else {
      float tt = s / max(sc, 1e-3);
      d = abs(x) / mix(0.22, 1.0, tt);
      tail = tt * tt;
    }
    float I;
    if (vMode > 1.5 && vMode < 2.5) {
      I = exp(-d * d * 2.6);
    } else if (vMode > 2.5 && vMode < 3.5) {
      I = exp(-d * d * 5.0) * 0.9 + 0.25 * exp(-d * d * 1.6);
    } else {
      I = exp(-d * d * 14.0) * 1.25 + 0.32 * exp(-d * d * 2.8);
    }
    I *= tail;
    if (I < 0.004) discard;
    // valid premultiplied output (alpha ≥ rgb) so every compositor treats it as light
    vec3 c = vColor * I;
    gl_FragColor = vec4(c, max(c.r, max(c.g, c.b)));
  }
`;

export const smokeVertex = /* glsl */ `
  ${MOTION}
  uniform float uSizeScale;
  varying vec2 vQ;
  varying vec3 vColor;
  varying float vA;
  varying float vSeed;
  void main() {
    float age = uTime - aP0T.w;
    float life = aV0L.w;
    if (age < 0.0 || age > life) {
      gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
      vQ = vec2(0.0); vColor = vec3(0.0); vA = 0.0; vSeed = 0.0;
      return;
    }
    vec3 pos; vec3 vel;
    motion(age, pos, vel);
    float lt = age / life;
    float size = aPhys.z * (0.5 + 0.9 * sqrt(lt)) * length(modelMatrix[0].xyz) * uSizeScale;
    vA = smoothstep(0.0, 0.06, lt) * (1.0 - lt) * (1.0 - lt) * aFx.x;
    // lit by the burst for a moment, then cools to a pale haze a touch lighter than the navy sky
    // (written straight to the sRGB canvas, so these are display values)
    float lit = exp(-age * aFx.y);
    vColor = mix(vec3(0.4, 0.42, 0.54), aCol.rgb, lit);
    vA *= 0.55 + 0.45 * lit;
    float a = aCol.w * 6.2831 + age * 0.15 * (fract(aCol.w * 7.0) - 0.5);
    mat2 R = mat2(cos(a), -sin(a), sin(a), cos(a));
    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    vec2 q = position.xy;
    mv.xy += (R * q) * size;
    gl_Position = projectionMatrix * mv;
    vQ = q;
    vSeed = aCol.w;
  }
`;

export const smokeFragment = /* glsl */ `
  varying vec2 vQ;
  varying vec3 vColor;
  varying float vA;
  varying float vSeed;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vnoise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  void main() {
    float r = length(vQ);
    float n = vnoise(vQ * 2.1 + vSeed * 17.0) * 0.6 + vnoise(vQ * 4.3 - vSeed * 9.0) * 0.4;
    float m = smoothstep(1.0, 0.1, r) * (0.45 + 0.75 * n);
    float a = vA * m;
    if (a < 0.002) discard;
    gl_FragColor = vec4(vColor, a);
  }
`;
