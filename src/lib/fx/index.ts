/**
 * Reusable, framework-agnostic celebration systems (vanilla three.js).
 * Each system: `{ object3d, update(dt, t), …triggers, dispose() }` — add `object3d` to any scene
 * (e.g. behind the cake inside an R3F <Canvas> via useFrame) and tick it every frame.
 *
 *   const fw = new FireworksSystem({ quality: 'high', sampleSite: () => ({ x, yLaunch, yBurst, z, radius }) });
 *   scene.add(fw.object3d); fw.setViewport(heightPx, camera.fov);
 *   useFrame((_, dt) => fw.update(dt)); fw.show({ durationMs: 9000, intensity: 1 });
 */
export { FxDirector, createFxDirector, detectQuality } from './FxDirector';
export type { FxDirectorOptions } from './FxDirector';
export { FireworksSystem } from './fireworks/FireworksSystem';
export type { FireworksOptions, LaunchSite, ShellType } from './fireworks/FireworksSystem';
export { BalloonSystem } from './balloons/BalloonSystem';
export type { BalloonOptions, PopInfo } from './balloons/BalloonSystem';
export { ConfettiSystem } from './confetti/ConfettiSystem';
export { FlowerSystem, FLOWER_COLORS } from './flowers/FlowerSystem';
export { buildPressedAtlas, drawPetal, drawFlower, petalSprite, flowerSprite, PRESSED_INKS } from './flowers/pressed';
export { buildRose, buildPeony, buildBlossom, buildLoosePetal, DETAIL } from './flowers/geometry';
export { buildLatexBalloon, buildFoilSix } from './balloons/geometry';
export { FlutterPool } from './core/flutter';
export type { FlutterParams } from './core/flutter';
export { createFxEnvironment } from './core/environment';
export { fxOccluder } from './occluder';
export type { FxOccluder } from './occluder';
export type { FxSystem, FxQuality, FxCommonOptions } from './core/types';
