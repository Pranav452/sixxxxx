import type { BuildCakeOptions, CakeAttachment, CakeModel, CakePart } from '../types';
import { buildCandles } from './candles';
import { DIM, QUALITY } from './config';
import { buildDecorations } from './decorations';
import { buildFixtures } from './fixtures';
import { makeDripField } from './ganache';
import { buildTierGeometry } from './geometry/tier';
import { makeTierMaterials, tierLayers } from './materials';
import { checkClosed } from './validate';

/**
 * The real cake: two tiers (scraped pink buttercream, glossy ganache drip on top), piping,
 * berries, macarons, chocolate, gold, six candles, on a gold board + glossy black pedestal stand.
 * Every part is closed/watertight with position+normal only (CSG-safe).
 */
export function buildCake(opts: BuildCakeOptions = {}): CakeModel {
  const quality = opts.quality ?? 'high';
  const Q = QUALITY[quality];
  const parts: CakePart[] = [];
  const disposables: { dispose(): void }[] = [];

  // ── tiers ─────────────────────────────────────────────────────────────
  const bot = DIM.bottom;
  const top = DIM.top;
  const botGeo = buildTierGeometry({ R: bot.R, y0: bot.y0, y1: bot.y1, fillet: DIM.fillet, seg: Math.round(Q.tierSeg * 0.7), dripStep: Q.dripStep, seed: 11 });
  const botMats = makeTierMaterials({ R: bot.R, y0: bot.y0, y1: bot.y1, seed: 1.3, layerY: tierLayers(bot.y0, bot.y1, DIM.crust) });
  parts.push({ name: 'tier-bottom', role: 'tier', geometry: botGeo, exterior: botMats.exterior, interior: botMats.interior });

  const drips = makeDripField(top.R, 23, 2026);
  const topGeo = buildTierGeometry({ R: top.R, y0: top.y0, y1: top.y1, fillet: DIM.fillet, seg: Q.tierSeg, dripStep: Q.dripStep, drips, seed: 23 });
  const topMats = makeTierMaterials({ R: top.R, y0: top.y0, y1: top.y1, seed: 4.7, drips, layerY: tierLayers(top.y0, top.y1, DIM.crust) });
  parts.push({ name: 'tier-top', role: 'tier', geometry: topGeo, exterior: topMats.exterior, interior: topMats.interior });
  disposables.push(botGeo, topGeo, botMats.exterior, botMats.interior, topMats.exterior, topMats.interior);

  const topSurfaceY = top.y1 + DIM.ganache.pool;

  // ── decorations ───────────────────────────────────────────────────────
  const deco = buildDecorations({ quality, topSurfaceY, ledgeY: bot.y1 });
  parts.push(...deco.parts);
  disposables.push(deco);

  // ── candles (attachments) ─────────────────────────────────────────────
  const candles = buildCandles({ quality, surfaceY: topSurfaceY });
  const attachments: CakeAttachment[] = candles.attachments;
  disposables.push(candles);

  // ── fixtures ──────────────────────────────────────────────────────────
  const fixtures = buildFixtures();
  fixtures.group.add(candles.lightRig);
  disposables.push(fixtures);

  // ── dims ──────────────────────────────────────────────────────────────
  let height = 0;
  for (const p of parts) {
    p.geometry.computeBoundingBox();
    height = Math.max(height, p.geometry.boundingBox!.max.y);
  }
  topGeo.computeBoundingBox();

  if (process.env.NODE_ENV !== 'production') {
    const bad = parts.map((p) => checkClosed(p.name, p.geometry)).filter((c) => !c.ok);
    if (bad.length) console.warn('[cake] non-watertight parts', bad);
  }

  let elapsedLast = 0;
  return {
    parts,
    attachments,
    fixtures: fixtures.group,
    dims: {
      tiers: [
        { radius: bot.R, y0: bot.y0, y1: bot.y1 },
        { radius: top.R, y0: top.y0, y1: topGeo.boundingBox!.max.y },
      ],
      height,
      standRadius: DIM.standRadius,
      tableY: DIM.tableY,
    },
    candles: candles.api,
    update(dt: number, elapsed: number) {
      elapsedLast = elapsed;
      candles.update(dt, elapsed);
      deco.update?.(dt, elapsedLast);
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
    },
  };
}
