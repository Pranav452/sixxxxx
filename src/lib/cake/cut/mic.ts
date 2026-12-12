/**
 * "Blow into the mic" detector: sustained loud, low-frequency energy (≈0.4 s) = a blow.
 * Only ever started from a user tap; fails gracefully (denied / unsupported).
 */
export interface BlowDetector {
  stop(): void;
}

export async function startBlowDetector(opts: {
  onLevel: (level: number) => void;
  onBlow: () => void;
  holdMs?: number;
}): Promise<BlowDetector> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) throw new Error('unsupported');
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
  });
  const AC =
    window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  const ctx = new AC();
  if (ctx.state === 'suspended') await ctx.resume().catch(() => {});
  const src = ctx.createMediaStreamSource(stream);
  const an = ctx.createAnalyser();
  an.fftSize = 1024;
  an.smoothingTimeConstant = 0.2;
  src.connect(an);
  const bins = new Float32Array(an.frequencyBinCount);
  const hz = ctx.sampleRate / an.fftSize;
  const lo = Math.max(1, Math.floor(40 / hz));
  const hi = Math.floor(500 / hz);
  const hold = opts.holdMs ?? 400;
  let above = 0;
  let last = performance.now();
  let floor = -80;
  let raf = 0;
  let done = false;
  const t0 = performance.now();
  const tick = () => {
    if (done) return;
    const now = performance.now();
    const dt = now - last;
    last = now;
    an.getFloatFrequencyData(bins);
    let sum = 0;
    for (let i = lo; i <= hi; i++) sum += Math.pow(10, bins[i] / 10);
    const db = 10 * Math.log10(sum / (hi - lo + 1) + 1e-12);
    // adaptive noise floor (only learns from quiet frames)
    if (now - t0 < 600 || db < floor + 6) floor = floor * 0.97 + db * 0.03;
    const level = Math.max(0, Math.min(1, (db - floor - 12) / 22));
    opts.onLevel(level);
    if (db > Math.max(-42, floor + 22)) above += dt;
    else above = Math.max(0, above - dt * 1.5);
    if (above >= hold) {
      done = true;
      opts.onBlow();
      cleanup();
      return;
    }
    raf = requestAnimationFrame(tick);
  };
  const cleanup = () => {
    done = true;
    cancelAnimationFrame(raf);
    stream.getTracks().forEach((t) => t.stop());
    ctx.close().catch(() => {});
  };
  raf = requestAnimationFrame(tick);
  return { stop: cleanup };
}
