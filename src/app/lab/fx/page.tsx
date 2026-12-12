import type { Metadata } from 'next';

import FxLab from './FxLab';

export const metadata: Metadata = { title: 'FX lab' };

export default function Page() {
  return <FxLab />;
}
