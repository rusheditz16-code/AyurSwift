'use client';

export type HapticPattern = 'light' | 'medium' | 'success';

/**
 * Triggers a subtle native-app haptic vibration on supported Android / PWA devices.
 * Gracefully no-ops on desktop, iOS Safari, or when prefers-reduced-motion is enabled.
 */
export function triggerHaptic(pattern: HapticPattern = 'light'): void {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return;
  if (typeof navigator.vibrate !== 'function') return;

  try {
    if (
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    if (pattern === 'light') {
      navigator.vibrate(10);
    } else if (pattern === 'medium') {
      navigator.vibrate(18);
    } else if (pattern === 'success') {
      navigator.vibrate([12, 45, 22]);
    }
  } catch {
    // Ignore browser vibration restrictions
  }
}
