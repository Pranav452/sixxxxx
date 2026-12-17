import FxCanvas from '@/components/fx/FxCanvas';

import LabIntro from './LabIntro';

export const metadata = { title: 'Intro lab' };

/** The envelope intro over a stand-in app screen (navy + a closed book that appears on hand-off). */
export default function IntroLab() {
  return (
    <main className="relative h-svh overflow-hidden bg-[linear-gradient(180deg,#474d6f_0%,#394065_100%)]">
      <FxCanvas />
      <LabIntro />
    </main>
  );
}
