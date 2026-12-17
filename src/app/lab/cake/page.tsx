import LabClient from './LabClient';

/**
 * QA lab for the cake.
 *   /lab/cake            → the full-screen CakeView, open (as after tapping the cake on the last page)
 *   /lab/cake?raw=1      → just the 3D stage on the navy background (no UI)
 *   /lab/cake?preview=1  → the cake alone on a transparent background (render source for public/cake/*.png)
 * Drive it with window.__cake (cut, cutScreen, serve, undo, reset, blow, relight, stats, view, toScreen, rect).
 */
export default function Page() {
  return <LabClient />;
}
