import type { Metadata } from 'next';

import FxLab from './FxLab';

export const metadata: Metadata = { title: 'FX lab' };

export default async function Page({ searchParams }: PageProps<'/lab/fx'>) {
  const sp = await searchParams;
  return <FxLab book={!('nobook' in sp)} />;
}
