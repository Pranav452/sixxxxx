'use client';

import { useLayoutEffect, useSyncExternalStore } from 'react';

import AppScreen from '@/book/AppScreen';
import Backdrop from '@/book/Backdrop';
import CakeView from '@/cake/CakeView';
import { useSite } from '@/lib/store';

import { DEMO_PAGES } from './demoPages';

const noop = () => () => {};
const readDemo = () => new URLSearchParams(window.location.search).has('demo');
const no = () => false;

export default function LabBook() {
  const demo = useSyncExternalStore(noop, readDemo, no);
  useLayoutEffect(() => {
    const s = useSite.getState();
    s.setOpened(true);
    s.setIntroDone(true);
  }, []);
  return (
    <main className="fixed inset-0 overflow-hidden">
      <Backdrop />
      <AppScreen key={demo ? 'demo' : 'real'} pages={demo ? DEMO_PAGES : undefined} />
      <CakeView />
    </main>
  );
}
