'use client';

import dynamic from 'next/dynamic';

/** the lab reads its mode from the URL, so it renders on the client only */
const CakeLab = dynamic(() => import('./CakeLab'), { ssr: false });

export default function LabClient() {
  return <CakeLab />;
}
