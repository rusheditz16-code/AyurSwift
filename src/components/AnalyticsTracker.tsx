'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

function getOrCreateDeviceId(): string {
  try {
    const existing = localStorage.getItem('ayurswift_device_id');
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) return existing;
    const rand =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID().replace(/-/g, '')
        : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
    localStorage.setItem('ayurswift_device_id', rand);
    return rand;
  } catch {
    return `anon_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  }
}

function detectPlatform(): 'android' | 'ios' | 'desktop' | 'unknown' {
  if (typeof navigator === 'undefined') return 'unknown';
  const ua = navigator.userAgent || '';
  if (/android/i.test(ua)) return 'android';
  if (/iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) {
    return 'ios';
  }
  if (/windows|macintosh|linux/i.test(ua)) return 'desktop';
  return 'unknown';
}

function isRunningStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia?.('(display-mode: standalone)').matches === true ||
    nav.standalone === true
  );
}

export function AnalyticsTracker() {
  const pathname = usePathname();

  useEffect(() => {
    if (pathname?.startsWith('/admin')) return;

    const deviceId = getOrCreateDeviceId();
    const platform = detectPlatform();

    const sendPing = (event: 'heartbeat' | 'install', onOk?: () => void) => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden' && event === 'heartbeat') {
        return;
      }
      const isStandalone = isRunningStandalone();
      fetch('/api/analytics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deviceId, event, isStandalone, platform }),
        keepalive: true,
      })
        .then((res) => {
          if (res.ok && onOk) onOk();
        })
        .catch(() => {});
    };

    let cancelled = false;
    let idleId: number | null = null;
    let fallbackTimer: ReturnType<typeof setTimeout> | null = null;
    let interval: ReturnType<typeof setInterval> | null = null;

    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    const onAppInstalled = () => {
      sendPing('install', () => {
        try {
          localStorage.setItem('ayurswift_install_reported', '1');
        } catch {}
      });
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        sendPing('heartbeat');
      }
    };

    const startTracking = () => {
      if (cancelled) return;
      const standalone = isRunningStandalone();
      try {
        if (standalone && localStorage.getItem('ayurswift_install_reported') !== '1') {
          sendPing('install', () => {
            try {
              localStorage.setItem('ayurswift_install_reported', '1');
            } catch {}
          });
        } else {
          sendPing('heartbeat');
        }
      } catch {
        sendPing('heartbeat');
      }

      document.addEventListener('visibilitychange', onVisibilityChange);
      interval = setInterval(() => sendPing('heartbeat'), 45_000);
    };

    const scheduleTracking = () => {
      if (cancelled) return;
      if (typeof win.requestIdleCallback === 'function') {
        idleId = win.requestIdleCallback(startTracking, { timeout: 3000 });
      } else {
        fallbackTimer = setTimeout(startTracking, 2000);
      }
    };

    window.addEventListener('appinstalled', onAppInstalled);
    if (document.readyState === 'complete') {
      scheduleTracking();
    } else {
      window.addEventListener('load', scheduleTracking, { once: true });
    }

    return () => {
      cancelled = true;
      window.removeEventListener('load', scheduleTracking);
      window.removeEventListener('appinstalled', onAppInstalled);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (idleId !== null) win.cancelIdleCallback?.(idleId);
      if (fallbackTimer !== null) clearTimeout(fallbackTimer);
      if (interval !== null) clearInterval(interval);
    };
  }, [pathname]);

  return null;
}
