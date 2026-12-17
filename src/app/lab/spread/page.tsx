import SpreadLab from './SpreadLab';

/** /lab/spread?s=3  → spread 3 (1-based) flat, fit to the window. ?s=0 → front cover, ?s=11 → back cover. ?scale=1 → 1:1 design px. */
export default function Page() {
  return <SpreadLab />;
}
