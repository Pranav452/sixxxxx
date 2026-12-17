/**
 * All KIT-B animations in one stylesheet. React 19 hoists <style href precedence> into <head> and de-duplicates
 * it, so every object can render <KbKeyframes/> freely.
 */
const CSS = `
@keyframes kbSpin { to { transform: rotate(360deg); } }
@keyframes kbSpinRev { to { transform: rotate(-360deg); } }
@keyframes kbFlicker {
  0%, 100% { transform: scale(1, 1) rotate(0deg); }
  18% { transform: scale(0.96, 1.05) rotate(-1.6deg); }
  37% { transform: scale(1.03, 0.97) rotate(1.2deg); }
  55% { transform: scale(0.98, 1.03) rotate(-0.6deg); }
  74% { transform: scale(1.02, 0.95) rotate(1.8deg); }
}
@keyframes kbGlow {
  0%, 100% { opacity: 0.92; }
  30% { opacity: 1; }
  60% { opacity: 0.84; }
  80% { opacity: 0.97; }
}
@keyframes kbBlink { 0%, 49% { opacity: 1; } 50%, 100% { opacity: 0; } }
@keyframes kbTear {
  0% { transform: translate(0, 0) rotate(0deg); opacity: 1; }
  100% { transform: translate(18%, 70%) rotate(16deg); opacity: 0; }
}
@keyframes kbBob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-2%); } }
@media (prefers-reduced-motion: reduce) {
  .kb-anim { animation: none !important; }
}
`;

export function KbKeyframes() {
  return (
    <style href="kit-b-keyframes" precedence="kit-b">
      {CSS}
    </style>
  );
}
