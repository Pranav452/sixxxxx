import FxCanvas from '@/components/fx/FxCanvas';
import Intro from '@/components/intro/Intro';
import Experience from '@/components/sections/Experience';

/**
 * The whole gift on one page:
 *   global FX canvas (behind everything after the intro) · the scroll story · the envelope overlay.
 */
export default function Home() {
  return (
    <main className="relative">
      <FxCanvas />
      <Experience />
      <Intro />
    </main>
  );
}
