import confetti from 'canvas-confetti';

const BRAND_COLORS = ['#58CC02', '#FFC800', '#CE82FF', '#FF4B4B', '#1CB0F6'];

export function fireCelebrationConfetti(): void {
  if (typeof window === 'undefined') return;
  const prefersReduced =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReduced) return;

  confetti({
    particleCount: 70,
    spread: 68,
    origin: { y: 0.62 },
    colors: BRAND_COLORS,
    disableForReducedMotion: true,
  });
}

export function fireChestUnlockConfetti(): void {
  if (typeof window === 'undefined') return;
  const prefersReduced =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReduced) return;

  confetti({
    particleCount: 45,
    angle: 60,
    spread: 55,
    origin: { x: 0.15, y: 0.65 },
    colors: BRAND_COLORS,
    disableForReducedMotion: true,
  });
  confetti({
    particleCount: 45,
    angle: 120,
    spread: 55,
    origin: { x: 0.85, y: 0.65 },
    colors: BRAND_COLORS,
    disableForReducedMotion: true,
  });
}
