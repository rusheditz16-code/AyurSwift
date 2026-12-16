/**
 * Safe, zero-dependency haptic micro-feedback for mobile Android/PWA browsers.
 * Silently no-ops on desktop or unsupported browsers (e.g. Safari/iOS).
 */
export function triggerHaptic(pattern: 'light' | 'medium' | 'success' = 'light'): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    if (pattern === 'light') {
      navigator.vibrate(10);
    } else if (pattern === 'medium') {
      navigator.vibrate(18);
    } else {
      navigator.vibrate([12, 40, 18]);
    }
  } catch {
    // Ignore vibration errors in restricted contexts
  }
}
