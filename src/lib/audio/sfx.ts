/**
 * Sound effects — pure WebAudio synthesis, no audio files.
 * Stable API used across the site: sfx.unlock() · sfx.play(name, opts) · sfx.setMuted(m)
 *
 * Everything is created lazily (never at import on the server), the context is resumed on the
 * first user gesture, a master compressor keeps stacked booms civil, and voices are capped.
 */
import { useSite } from '@/lib/store';

export type SfxName =
  | 'pop'
  | 'boom'
  | 'crackle'
  | 'whoosh'
  | 'slice'
  | 'paper'
  | 'seal'
  | 'chime'
  | 'sparkle'
  | 'blow'
  | 'page';

export interface SfxOptions {
  volume?: number;
  /** -1 (left) … 1 (right) */
  pan?: number;
  /** seconds */
  delay?: number;
  /** cents */
  detune?: number;
  /** 0 = right here … 1 = far away (darker, softer, more reverb). Used by fireworks. */
  distance?: number;
}

interface Engine {
  ctx: AudioContext;
  master: GainNode;
  dry: GainNode;
  wet: GainNode;
  noise: AudioBuffer;
  pink: AudioBuffer;
  crackles: AudioBuffer[];
}

const MAX_VOICES = 30;
const MASTER_LEVEL = 0.85;

let engine: Engine | null = null;
let muted = false;
let voices = 0;
let storeHooked = false;
let gestureHooked = false;

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

/* ───────────────────────────── buffers ───────────────────────────── */

function makeNoise(ctx: AudioContext, seconds: number): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

/** Paul Kellet's pink-noise filter — warmer than white for rustles and breaths */
function makePink(ctx: AudioContext, seconds: number): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + w * 0.0555179;
    b1 = 0.99332 * b1 + w * 0.0750759;
    b2 = 0.969 * b2 + w * 0.153852;
    b3 = 0.8665 * b3 + w * 0.3104856;
    b4 = 0.55 * b4 + w * 0.5329522;
    b5 = -0.7616 * b5 - w * 0.016898;
    d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
    b6 = w * 0.115926;
  }
  return buf;
}

/** Crackling microstars: a dense spray of tiny decaying clicks, thinning out over time. */
function makeCrackle(ctx: AudioContext, seconds: number, events: number): AudioBuffer {
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * seconds);
  const buf = ctx.createBuffer(2, len, sr);
  const L = buf.getChannelData(0);
  const R = buf.getChannelData(1);
  for (let e = 0; e < events; e++) {
    // more events early, a few stragglers late
    const t = Math.pow(Math.random(), 1.7) * (seconds - 0.05);
    const start = Math.floor(t * sr);
    const n = Math.floor(rnd(30, 160));
    const amp = rnd(0.25, 1) * (1 - (t / seconds) * 0.55);
    const pan = Math.random();
    let lp = 0;
    for (let i = 0; i < n && start + i < len; i++) {
      const env = Math.exp(-i / (n * 0.22));
      // slightly low-passed noise burst → a "tick" rather than a pure click
      lp += ((Math.random() * 2 - 1) - lp) * 0.55;
      const s = lp * env * amp;
      L[start + i] += s * (1 - pan * 0.7);
      R[start + i] += s * (0.3 + pan * 0.7);
    }
  }
  return buf;
}

/** Synthetic stereo hall: decaying noise with a darkening tail. */
function makeImpulse(ctx: AudioContext, seconds: number, decay: number): AudioBuffer {
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * seconds);
  const pre = Math.floor(sr * 0.012);
  const buf = ctx.createBuffer(2, len, sr);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    let lp = 0;
    for (let i = pre; i < len; i++) {
      const x = (i - pre) / (len - pre);
      const k = 0.85 - x * 0.7; // tail gets darker
      lp += ((Math.random() * 2 - 1) - lp) * k;
      d[i] = lp * Math.pow(1 - x, decay);
    }
  }
  return buf;
}

/* ───────────────────────────── engine ───────────────────────────── */

function hookStore() {
  if (storeHooked) return;
  storeHooked = true;
  try {
    muted = useSite.getState().muted;
    useSite.subscribe((s) => {
      if (s.muted !== muted) sfx.setMuted(s.muted);
    });
  } catch {
    /* store unavailable — fine */
  }
}

function hookGesture() {
  if (gestureHooked || typeof window === 'undefined') return;
  gestureHooked = true;
  const once = () => {
    sfx.unlock();
    window.removeEventListener('pointerdown', once, true);
    window.removeEventListener('keydown', once, true);
    window.removeEventListener('touchend', once, true);
  };
  window.addEventListener('pointerdown', once, true);
  window.addEventListener('keydown', once, true);
  window.addEventListener('touchend', once, true);
}

function getEngine(create: boolean): Engine | null {
  if (engine || !create || typeof window === 'undefined') return engine;
  const AC =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  try {
    const ctx = new AC({ latencyHint: 'interactive' });
    const master = ctx.createGain();
    master.gain.value = muted ? 0 : MASTER_LEVEL;

    // gentle glue + safety limiter
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 14;
    comp.ratio.value = 3.5;
    comp.attack.value = 0.004;
    comp.release.value = 0.28;
    const warmth = ctx.createBiquadFilter();
    warmth.type = 'highshelf';
    warmth.frequency.value = 9000;
    warmth.gain.value = -3;
    master.connect(warmth).connect(comp).connect(ctx.destination);

    const dry = ctx.createGain();
    dry.connect(master);

    const verb = ctx.createConvolver();
    verb.buffer = makeImpulse(ctx, 2.8, 2.6);
    const wet = ctx.createGain();
    const wetOut = ctx.createGain();
    wetOut.gain.value = 0.36;
    wet.connect(verb).connect(wetOut).connect(master);

    engine = {
      ctx,
      master,
      dry,
      wet,
      noise: makeNoise(ctx, 2.5),
      pink: makePink(ctx, 2.5),
      crackles: [makeCrackle(ctx, 1.6, 90), makeCrackle(ctx, 1.3, 70), makeCrackle(ctx, 1.9, 120)],
    };
  } catch {
    engine = null;
  }
  return engine;
}

interface Voice {
  e: Engine;
  ctx: AudioContext;
  out: GainNode;
  t: number;
  o: SfxOptions;
  ratio: number;
}

/** Allocate one voice: gain → pan → dry (+ reverb send). Auto-released after `dur`. */
function voice(e: Engine, o: SfxOptions, wetAmt: number, dur: number): Voice | null {
  if (voices >= MAX_VOICES) return null;
  const ctx = e.ctx;
  voices++;
  const t = ctx.currentTime + 0.012 + Math.max(0, o.delay ?? 0);
  const out = ctx.createGain();
  out.gain.value = clamp(o.volume ?? 1, 0, 2);
  const pan = ctx.createStereoPanner();
  pan.pan.value = clamp(o.pan ?? 0, -1, 1);
  out.connect(pan);
  pan.connect(e.dry);
  let send: GainNode | null = null;
  if (wetAmt > 0) {
    send = ctx.createGain();
    send.gain.value = wetAmt;
    pan.connect(send);
    send.connect(e.wet);
  }
  const ms = (t - ctx.currentTime + dur + 0.25) * 1000;
  window.setTimeout(() => {
    voices = Math.max(0, voices - 1);
    try {
      out.disconnect();
      pan.disconnect();
      send?.disconnect();
    } catch {
      /* already gone */
    }
  }, ms);
  return { e, ctx, out, t, o, ratio: Math.pow(2, (o.detune ?? 0) / 1200) };
}

function noise(v: Voice, t: number, dur: number, buf: AudioBuffer = v.e.noise, rate = 1): AudioBufferSourceNode {
  const s = v.ctx.createBufferSource();
  s.buffer = buf;
  s.loop = true;
  s.playbackRate.value = rate * v.ratio;
  s.start(t, Math.random() * (buf.duration - 0.1));
  s.stop(t + dur + 0.05);
  return s;
}

function filter(v: Voice, type: BiquadFilterType, freq: number, q = 0.7): BiquadFilterNode {
  const f = v.ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  return f;
}

/** percussive envelope (exponential), on a fresh gain node */
function env(v: Voice, t: number, attack: number, peak: number, decay: number): GainNode {
  const g = v.ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  return g;
}

function osc(v: Voice, type: OscillatorType, f0: number, t: number, dur: number, f1?: number, glide = dur): OscillatorNode {
  const o = v.ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0 * v.ratio, t);
  if (f1 !== undefined) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1 * v.ratio), t + glide);
  o.start(t);
  o.stop(t + dur + 0.05);
  return o;
}

/* ───────────────────────────── recipes ───────────────────────────── */

const recipes: Record<SfxName, (e: Engine, o: SfxOptions) => void> = {
  /** balloon pop: bright latex snap + air burst + tiny low thump */
  pop(e, o) {
    const v = voice(e, o, 0.18, 0.4);
    if (!v) return;
    const { t } = v;
    const n = noise(v, t, 0.16);
    const bp = filter(v, 'bandpass', rnd(1400, 2200), 0.6);
    n.connect(bp).connect(env(v, t, 0.0015, 0.9, 0.09)).connect(v.out);
    const n2 = noise(v, t, 0.05, e.noise, 1.4);
    const hp = filter(v, 'highpass', 3200, 0.5);
    n2.connect(hp).connect(env(v, t, 0.0008, 0.55, 0.028)).connect(v.out);
    const th = osc(v, 'sine', 190, t, 0.14, 55, 0.09);
    th.connect(env(v, t, 0.002, 0.55, 0.11)).connect(v.out);
  },

  /** firework burst: sub thump + rolling low rumble, darker & later with distance */
  boom(e, o) {
    const d = clamp(o.distance ?? 0.45, 0, 1);
    const v = voice(e, { ...o, volume: (o.volume ?? 1) * (1 - d * 0.45) }, 0.55 + d * 0.35, 3.2);
    if (!v) return;
    const { t } = v;
    const n = noise(v, t, 2.6);
    const lp = filter(v, 'lowpass', 260 + 2400 * Math.pow(1 - d, 1.6), 0.5);
    lp.frequency.setValueAtTime(lp.frequency.value, t);
    lp.frequency.exponentialRampToValueAtTime(140 + 500 * (1 - d), t + 1.6);
    n.connect(lp).connect(env(v, t, 0.006, 0.95, rnd(1.6, 2.4))).connect(v.out);
    const sub = osc(v, 'sine', rnd(64, 78), t, 1.2, 34, 0.7);
    sub.connect(env(v, t, 0.004, 0.9, 0.95)).connect(v.out);
    if (d < 0.75) {
      const c = noise(v, t, 0.08, e.noise, 1.2);
      const hp = filter(v, 'bandpass', 1600, 0.8);
      c.connect(hp).connect(env(v, t, 0.001, 0.5 * (1 - d), 0.06)).connect(v.out);
    }
  },

  /** crackling microstars */
  crackle(e, o) {
    const buf = e.crackles[Math.floor(Math.random() * e.crackles.length)];
    const v = voice(e, o, 0.35, buf.duration + 0.4);
    if (!v) return;
    const s = v.ctx.createBufferSource();
    s.buffer = buf;
    s.playbackRate.value = rnd(0.9, 1.12) * v.ratio;
    const hp = filter(v, 'highpass', 900, 0.6);
    const g = v.ctx.createGain();
    g.gain.value = 0.9;
    s.connect(hp).connect(g).connect(v.out);
    s.start(v.t);
  },

  /** rocket launch: rising filtered air + faint whistle */
  whoosh(e, o) {
    const dur = rnd(0.85, 1.25);
    const v = voice(e, o, 0.3, dur + 0.3);
    if (!v) return;
    const { t } = v;
    const n = noise(v, t, dur);
    const bp = filter(v, 'bandpass', 380, 1.3);
    bp.frequency.setValueAtTime(380, t);
    bp.frequency.exponentialRampToValueAtTime(rnd(2200, 3200), t + dur);
    const g = v.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.32, t + 0.12);
    g.gain.exponentialRampToValueAtTime(0.5, t + dur * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(bp).connect(g).connect(v.out);
    const w = osc(v, 'sine', rnd(700, 900), t, dur, rnd(1500, 1900), dur);
    const wg = v.ctx.createGain();
    wg.gain.setValueAtTime(0.0001, t);
    wg.gain.exponentialRampToValueAtTime(0.025, t + dur * 0.5);
    wg.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    w.connect(wg).connect(v.out);
  },

  /** knife through cake: soft steel swish, then a creamy squish and a faint board tap */
  slice(e, o) {
    const v = voice(e, o, 0.12, 0.7);
    if (!v) return;
    const { t } = v;
    const n = noise(v, t, 0.3);
    const bp = filter(v, 'bandpass', 4200, 1.1);
    bp.frequency.setValueAtTime(4200, t);
    bp.frequency.exponentialRampToValueAtTime(1700, t + 0.26);
    n.connect(bp).connect(env(v, t, 0.05, 0.28, 0.22)).connect(v.out);
    const sq = noise(v, t + 0.07, 0.3, e.pink);
    const lp = filter(v, 'lowpass', 650, 2.2);
    lp.frequency.setValueAtTime(900, t + 0.07);
    lp.frequency.exponentialRampToValueAtTime(380, t + 0.3);
    sq.connect(lp).connect(env(v, t + 0.07, 0.03, 0.55, 0.22)).connect(v.out);
    const tap = osc(v, 'sine', 160, t + 0.26, 0.12, 95, 0.08);
    tap.connect(env(v, t + 0.26, 0.002, 0.12, 0.09)).connect(v.out);
  },

  /** paper rustle (envelope flap, card sliding) */
  paper(e, o) {
    const dur = rnd(0.55, 0.8);
    const v = voice(e, o, 0.15, dur + 0.2);
    if (!v) return;
    const { t } = v;
    const n = noise(v, t, dur);
    const bp = filter(v, 'bandpass', 3000, 0.55);
    const hs = filter(v, 'highshelf', 6000);
    hs.gain.value = 4;
    const g = v.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    // irregular crinkles
    let tt = t;
    while (tt < t + dur) {
      const k = 1 - (tt - t) / dur;
      g.gain.setTargetAtTime(rnd(0.05, 0.42) * (0.35 + 0.65 * k), tt, rnd(0.004, 0.02));
      tt += rnd(0.018, 0.06);
    }
    g.gain.setTargetAtTime(0.0001, t + dur, 0.03);
    n.connect(bp).connect(hs).connect(g).connect(v.out);
    const body = noise(v, t, dur, e.pink);
    const lp = filter(v, 'lowpass', 900, 0.5);
    body.connect(lp).connect(env(v, t, 0.06, 0.12, dur)).connect(v.out);
  },

  /** wax seal cracking: two or three brittle snaps with a small waxy body */
  seal(e, o) {
    const v = voice(e, o, 0.2, 0.6);
    if (!v) return;
    const snaps = [0, rnd(0.03, 0.05), rnd(0.07, 0.11)];
    snaps.forEach((dt, i) => {
      const t = v.t + dt;
      const n = noise(v, t, 0.05, e.noise, 1.1);
      const bp = filter(v, 'bandpass', rnd(1800, 3200), 1.4);
      n.connect(bp).connect(env(v, t, 0.0008, i === 0 ? 0.85 : 0.5, rnd(0.02, 0.04))).connect(v.out);
      const b = osc(v, 'triangle', rnd(320, 460), t, 0.08, rnd(180, 240), 0.06);
      b.connect(env(v, t, 0.001, 0.12, 0.06)).connect(v.out);
    });
    const thud = osc(v, 'sine', 120, v.t, 0.15, 70, 0.1);
    thud.connect(env(v, v.t, 0.002, 0.25, 0.12)).connect(v.out);
  },

  /** soft bell arpeggio — Cmaj9-ish, glassy partials, long tails into the hall */
  chime(e, o) {
    const v = voice(e, o, 0.7, 4.2);
    if (!v) return;
    const notes = [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98];
    notes.forEach((f, i) => {
      const t = v.t + i * 0.085 + rnd(0, 0.012);
      const partials: [number, number, number][] = [
        [1, 1, 2.6],
        [2.01, 0.28, 1.3],
        [2.76, 0.16, 0.9],
        [5.4, 0.05, 0.35],
      ];
      partials.forEach(([r, a, d]) => {
        const s = osc(v, 'sine', f * r, t, d + 0.1);
        s.connect(env(v, t, 0.004, 0.09 * a * (1 - i * 0.06), d)).connect(v.out);
      });
    });
  },

  /** glistening high pings */
  sparkle(e, o) {
    const v = voice(e, o, 0.6, 1.6);
    if (!v) return;
    const scale = [2093, 2349.3, 2637, 3136, 3520, 4186, 4698.6, 5274];
    const n = 9;
    for (let i = 0; i < n; i++) {
      const t = v.t + Math.pow(i / n, 1.2) * 0.7 + rnd(0, 0.03);
      const f = scale[Math.floor(Math.random() * scale.length)];
      const p = v.ctx.createStereoPanner();
      p.pan.value = rnd(-0.7, 0.7);
      p.connect(v.out);
      const s = osc(v, 'sine', f, t, 0.5);
      s.connect(env(v, t, 0.002, 0.05 + Math.random() * 0.04, rnd(0.18, 0.42))).connect(p);
      const s2 = osc(v, 'sine', f * 2.01, t, 0.25);
      s2.connect(env(v, t, 0.002, 0.015, 0.15)).connect(p);
    }
  },

  /**
   * a page turning: a smooth swish of a stiff scrapbook page through the air (band-passed noise
   * sweeping up, a little paper flex in the middle) and a soft landing on the stack
   */
  page(e, o) {
    const dur = rnd(0.3, 0.38);
    const v = voice(e, { ...o, volume: (o.volume ?? 1) * 0.7 }, 0.1, dur + 0.25);
    if (!v) return;
    const { t } = v;
    const air = noise(v, t, dur + 0.05, e.pink);
    const bp = filter(v, 'bandpass', 900, 0.7);
    bp.frequency.setValueAtTime(rnd(700, 900), t);
    bp.frequency.exponentialRampToValueAtTime(rnd(2600, 3400), t + dur * 0.75);
    const g = v.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.32, t + dur * 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    air.connect(bp).connect(g).connect(v.out);
    // the page flexing: a few soft ticks of brighter noise mid-swing
    const flex = noise(v, t + dur * 0.25, dur * 0.5);
    const hp = filter(v, 'bandpass', 4200, 1.2);
    const fg = v.ctx.createGain();
    fg.gain.setValueAtTime(0.0001, t);
    let tt = t + dur * 0.25;
    while (tt < t + dur * 0.7) {
      fg.gain.setTargetAtTime(rnd(0.02, 0.07), tt, 0.008);
      tt += rnd(0.03, 0.07);
    }
    fg.gain.setTargetAtTime(0.0001, t + dur * 0.72, 0.02);
    flex.connect(hp).connect(fg).connect(v.out);
    // landing on the stack
    const land = noise(v, t + dur * 0.82, 0.12, e.pink);
    const lp = filter(v, 'lowpass', 420, 0.6);
    land.connect(lp).connect(env(v, t + dur * 0.82, 0.004, 0.22, 0.09)).connect(v.out);
  },

  /** blowing out candles: a breath that swells and fades, with a soft flame flutter */
  blow(e, o) {
    const dur = 0.85;
    const v = voice(e, o, 0.12, dur + 0.3);
    if (!v) return;
    const { t } = v;
    const n = noise(v, t, dur, e.pink);
    const lp = filter(v, 'lowpass', 1300, 0.4);
    lp.frequency.setValueAtTime(700, t);
    lp.frequency.exponentialRampToValueAtTime(1500, t + 0.18);
    lp.frequency.exponentialRampToValueAtTime(500, t + dur);
    const g = v.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.75, t + 0.14);
    g.gain.exponentialRampToValueAtTime(0.3, t + 0.45);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    // flutter
    const lfo = osc(v, 'sine', 11, t, dur);
    const lg = v.ctx.createGain();
    lg.gain.value = 0.12;
    lfo.connect(lg).connect(g.gain);
    n.connect(lp).connect(g).connect(v.out);
    const hiss = noise(v, t, 0.4);
    const hp = filter(v, 'bandpass', 2600, 0.7);
    hiss.connect(hp).connect(env(v, t + 0.02, 0.06, 0.08, 0.3)).connect(v.out);
  },
};

/* ───────────────────────────── public API ───────────────────────────── */

export const sfx = {
  /** call inside the first user gesture (the envelope click) — also auto-hooked on first pointerdown */
  unlock(): void {
    hookStore();
    const e = getEngine(true);
    if (!e) return;
    if (e.ctx.state !== 'running') e.ctx.resume().catch(() => {});
    // iOS: a silent tick inside the gesture fully unlocks output
    try {
      const b = e.ctx.createBuffer(1, 1, e.ctx.sampleRate);
      const s = e.ctx.createBufferSource();
      s.buffer = b;
      s.connect(e.ctx.destination);
      s.start(0);
    } catch {
      /* ignore */
    }
  },

  play(name: SfxName, opts?: SfxOptions): void {
    if (typeof window === 'undefined') return;
    hookStore();
    hookGesture();
    if (muted) return;
    const e = getEngine(false);
    if (!e || e.ctx.state !== 'running') return;
    try {
      recipes[name]?.(e, opts ?? {});
    } catch (err) {
      if (process.env.NODE_ENV !== 'production') console.warn('[sfx]', name, err);
    }
  },

  setMuted(m: boolean): void {
    muted = m;
    const e = getEngine(false);
    if (!e) return;
    const g = e.master.gain;
    const now = e.ctx.currentTime;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.linearRampToValueAtTime(m ? 0 : MASTER_LEVEL, now + 0.25);
  },

  /** true once the AudioContext is running */
  get ready(): boolean {
    return !!engine && engine.ctx.state === 'running';
  },
};

if (typeof window !== 'undefined') hookGesture();
