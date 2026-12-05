'use client';

export type WebPushSupportStatus =
  | 'unsupported'
  | 'ios_install_required'
  | 'denied'
  | 'granted'
  | 'default';

export interface WebPushClientState {
  status: WebPushSupportStatus;
  isSubscribed: boolean;
}

const VAPID_PUBLIC_KEY = (process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || '').trim();

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputBuffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(outputBuffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function isIosSafariWithoutPwa(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIos = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!isIos) return false;
  const isStandalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true;
  return !isStandalone;
}

export async function registerAyurSwiftServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return null;
  try {
    const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    return reg;
  } catch {
    return null;
  }
}

export async function getWebPushClientState(): Promise<WebPushClientState> {
  if (typeof window === 'undefined') {
    return { status: 'unsupported', isSubscribed: false };
  }
  if (isIosSafariWithoutPwa()) {
    return { status: 'ios_install_required', isSubscribed: false };
  }
  if (
    !VAPID_PUBLIC_KEY ||
    !('serviceWorker' in navigator) ||
    !('PushManager' in window) ||
    !('Notification' in window)
  ) {
    return { status: 'unsupported', isSubscribed: false };
  }

  const perm = Notification.permission;
  if (perm === 'denied') {
    return { status: 'denied', isSubscribed: false };
  }

  try {
    const reg = await registerAyurSwiftServiceWorker();
    if (!reg) return { status: perm, isSubscribed: false };
    const existing = await reg.pushManager.getSubscription();
    return {
      status: perm,
      isSubscribed: Boolean(existing) && perm === 'granted',
    };
  } catch {
    return { status: perm, isSubscribed: false };
  }
}

export async function subscribeOrderPushAlerts(
  orderIds: string[],
  alertMode: 'WELCOME' | 'PLACED' | 'NONE' = 'WELCOME'
): Promise<{ ok: boolean; status: WebPushSupportStatus; error?: string }> {
  if (isIosSafariWithoutPwa()) {
    return {
      ok: false,
      status: 'ios_install_required',
      error: 'On iPhone, tap Share -> Add to Home Screen first to enable lock-screen alerts.',
    };
  }
  if (
    !VAPID_PUBLIC_KEY ||
    !('serviceWorker' in navigator) ||
    !('PushManager' in window) ||
    !('Notification' in window)
  ) {
    return {
      ok: false,
      status: 'unsupported',
      error: 'Browser push notifications are not supported on this browser.',
    };
  }

  try {
    const permission =
      Notification.permission === 'granted'
        ? 'granted'
        : await Notification.requestPermission();

    if (permission !== 'granted') {
      return {
        ok: false,
        status: permission === 'denied' ? 'denied' : 'default',
        error:
          permission === 'denied'
            ? 'Notifications are blocked in your browser site settings.'
            : 'Notification permission was dismissed.',
      };
    }

    const reg = (await registerAyurSwiftServiceWorker()) || (await navigator.serviceWorker.ready);
    if (!reg) {
      return { ok: false, status: 'unsupported', error: 'Service Worker unavailable.' };
    }

    let subscription = await reg.pushManager.getSubscription();
    if (!subscription) {
      subscription = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
      });
    }

    const res = await fetch('/api/push/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        subscription: subscription.toJSON(),
        orderIds,
        alertMode,
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      return {
        ok: false,
        status: 'granted',
        error: data.error || 'Could not link alerts right now.',
      };
    }

    return { ok: true, status: 'granted' };
  } catch {
    return {
      ok: false,
      status: Notification.permission === 'denied' ? 'denied' : 'default',
      error: 'Unable to activate push alerts right now.',
    };
  }
}

/**
 * Silently links newly placed or local Order IDs if the user already granted notification permission.
 */
export async function syncExistingPushForOrders(
  orderIds: string[],
  alertMode: 'PLACED' | 'NONE' = 'NONE'
): Promise<boolean> {
  if (
    typeof window === 'undefined' ||
    orderIds.length === 0 ||
    !VAPID_PUBLIC_KEY ||
    !('serviceWorker' in navigator) ||
    !('PushManager' in window) ||
    !('Notification' in window) ||
    Notification.permission !== 'granted'
  ) {
    return false;
  }

  try {
    const reg = await registerAyurSwiftServiceWorker();
    if (!reg) return false;
    const subscription = await reg.pushManager.getSubscription();
    if (!subscription) return false;

    const res = await fetch('/api/push/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        subscription: subscription.toJSON(),
        orderIds,
        alertMode,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function unsubscribeOrderPushAlerts(): Promise<boolean> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return false;
  try {
    const reg = await navigator.serviceWorker.getRegistration('/');
    const subscription = await reg?.pushManager.getSubscription();
    if (!subscription) return true;

    const endpoint = subscription.endpoint;
    await subscription.unsubscribe();
    await fetch('/api/push/subscribe', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ endpoint }),
    });
    return true;
  } catch {
    return false;
  }
}

export async function getAdminPushClientStatus(): Promise<{
  status: WebPushSupportStatus;
  isSubscribedOnServer: boolean;
  subscriberCount: number;
}> {
  const clientState = await getWebPushClientState();
  let endpoint = '';
  try {
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      const reg = await registerAyurSwiftServiceWorker();
      const sub = await reg?.pushManager.getSubscription();
      endpoint = sub?.endpoint || '';
    }
  } catch {}

  try {
    const url = endpoint
      ? `/api/admin/push?endpoint=${encodeURIComponent(endpoint)}`
      : '/api/admin/push';
    const res = await fetch(url, { cache: 'no-store' });
    const data = (await res.json().catch(() => ({}))) as {
      success?: boolean;
      subscriberCount?: number;
      isThisDeviceSubscribed?: boolean;
    };
    return {
      status: clientState.status,
      isSubscribedOnServer: Boolean(data.isThisDeviceSubscribed) && clientState.status === 'granted',
      subscriberCount: Number(data.subscriberCount || 0),
    };
  } catch {
    return {
      status: clientState.status,
      isSubscribedOnServer: false,
      subscriberCount: 0,
    };
  }
}

export async function subscribeAdminOrderPushAlerts(): Promise<{
  ok: boolean;
  status: WebPushSupportStatus;
  subscriberCount?: number;
  error?: string;
}> {
  if (isIosSafariWithoutPwa()) {
    return {
      ok: false,
      status: 'ios_install_required',
      error: 'On iPhone, tap Share → Add to Home Screen first, then open AyurSwift from your Home Screen to enable alerts.',
    };
  }
  if (
    !VAPID_PUBLIC_KEY ||
    !('serviceWorker' in navigator) ||
    !('PushManager' in window) ||
    !('Notification' in window)
  ) {
    return {
      ok: false,
      status: 'unsupported',
      error: 'Push notifications are not supported on this browser.',
    };
  }

  try {
    const permission =
      Notification.permission === 'granted'
        ? 'granted'
        : await Notification.requestPermission();

    if (permission !== 'granted') {
      return {
        ok: false,
        status: permission === 'denied' ? 'denied' : 'default',
        error:
          permission === 'denied'
            ? 'Notifications are blocked in browser site settings. Tap the lock icon in the address bar → Permissions → Allow Notifications.'
            : 'Notification permission was dismissed.',
      };
    }

    const reg = (await registerAyurSwiftServiceWorker()) || (await navigator.serviceWorker.ready);
    if (!reg) {
      return { ok: false, status: 'unsupported', error: 'Service Worker unavailable.' };
    }

    let subscription = await reg.pushManager.getSubscription();
    if (!subscription) {
      subscription = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
      });
    }

    const res = await fetch('/api/admin/push', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'subscribe',
        subscription: subscription.toJSON(),
      }),
    });

    const data = (await res.json().catch(() => ({}))) as {
      success?: boolean;
      subscriberCount?: number;
      error?: string;
    };

    if (!res.ok || !data.success) {
      return {
        ok: false,
        status: 'granted',
        error: data.error || 'Could not enable admin alerts right now.',
      };
    }

    return {
      ok: true,
      status: 'granted',
      subscriberCount: Number(data.subscriberCount || 1),
    };
  } catch {
    return {
      ok: false,
      status: Notification.permission === 'denied' ? 'denied' : 'default',
      error: 'Unable to activate admin push alerts right now.',
    };
  }
}

export async function sendAdminTestPushAlert(): Promise<{ ok: boolean; error?: string }> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return { ok: false, error: 'Service Worker unavailable.' };
  }
  try {
    const reg = await registerAyurSwiftServiceWorker();
    const subscription = await reg?.pushManager.getSubscription();
    if (!subscription) {
      return { ok: false, error: 'Enable mobile alerts first.' };
    }

    const res = await fetch('/api/admin/push', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'test',
        subscription: subscription.toJSON(),
      }),
    });
    const data = (await res.json().catch(() => ({}))) as { success?: boolean; error?: string };
    return { ok: Boolean(res.ok && data.success), error: data.error };
  } catch {
    return { ok: false, error: 'Network error sending test alert.' };
  }
}

export async function unsubscribeAdminOrderPushAlerts(): Promise<{
  ok: boolean;
  subscriberCount?: number;
}> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return { ok: false };
  try {
    const reg = await navigator.serviceWorker.getRegistration('/');
    const subscription = await reg?.pushManager.getSubscription();
    if (!subscription) return { ok: true, subscriberCount: 0 };

    const res = await fetch('/api/admin/push', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ endpoint: subscription.endpoint }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      success?: boolean;
      subscriberCount?: number;
    };
    return { ok: Boolean(res.ok && data.success), subscriberCount: Number(data.subscriberCount || 0) };
  } catch {
    return { ok: false };
  }
}
