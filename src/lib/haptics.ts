/**
 * Safe, zero-dependency haptic micro-feedback for mobile Android/PWA browsers.
 * Uses noticeable 25-50ms pulses so Android linear/ERM motors register clearly.
 * Silently no-ops on desktop or unsupported browsers (e.g. iOS Safari).
 */
export function triggerHaptic(pattern: 'light' | 'medium' | 'success' = 'light'): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    if (pattern === 'light') {
      navigator.vibrate(25);
    } else if (pattern === 'medium') {
      navigator.vibrate(40);
    } else {
      navigator.vibrate([30, 45, 50]);
    }
  } catch {
    // Ignore vibration errors in restricted contexts
  }
}
