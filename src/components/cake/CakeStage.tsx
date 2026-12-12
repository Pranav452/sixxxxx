'use client';

/**
 * The cake's studio set: black + magenta glow backdrop with bokeh fairy lights, local-only
 * Lightformer environment, soft-shadow key light, rims, and post (N8AO, bloom, tone mapping,
 * SMAA, vignette, grain). Render inside the <Canvas> that owns the camera.
 *
 * `CAKE_CAMERA` = { position, target, fov } for 16:9 (extra `portrait` variant attached);
 * `cakeCameraFor(aspect)` blends between them for any viewport.
 */
export { StudioStage as default, CAKE_CAMERA, cakeCameraFor } from '@/lib/cake/model/react/Studio';
export type { CakeCameraSpec } from '@/lib/cake/model/react/Studio';
