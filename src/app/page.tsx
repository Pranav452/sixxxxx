import AppScreen from '@/book/AppScreen';
import Backdrop from '@/book/Backdrop';
import CakeView from '@/cake/CakeView';
import FxCanvas from '@/components/fx/FxCanvas';
import Intro from '@/components/intro/Intro';

/**
 * The whole gift is one app screen (z-order bottom → top):
 *   navy backdrop · effects canvas (behind the book) · the scrapbook app (chrome + book) ·
 *   the envelope intro (until `introDone`) · the live cake (when `cakeOpen`).
 * QA: `?skipintro=1` skips the envelope, `?spread=N` opens the book at spread N (0 cover … 11 back).
 */
export default function Home() {
  return (
    <main className="fixed inset-0 overflow-hidden">
      <Backdrop />
      <FxCanvas />
      <AppScreen />
      <Intro />
      <CakeView />
    </main>
  );
}
