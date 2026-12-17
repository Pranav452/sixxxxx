/**
 * The app screen's flat slate navy (the same gradient the envelope intro sits on), with the faintest
 * lift where the book stands. Nothing else: no glows, no grain, no particles at rest.
 */
export default function Backdrop() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 z-0"
      style={{
        background:
          'radial-gradient(120% 70% at 50% 62%, rgba(255,255,255,.018), rgba(255,255,255,0) 70%), linear-gradient(180deg, #474d6f 0%, #394065 100%)',
      }}
    />
  );
}
