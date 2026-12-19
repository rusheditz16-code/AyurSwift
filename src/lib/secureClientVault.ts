'use client';

const BIO_LOCK_ENABLED_KEY = 'ayurswift_bio_lock_v1';
const BIO_CRED_ID_KEY = 'ayurswift_bio_cred_id_v1';
const LAST_ACTIVITY_KEY = 'ayurswift_vault_last_active_v1';
const MAX_INACTIVITY_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

function toBase64Url(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function maskIndianPhone(phone: string): string {
  const digits = (phone || '').replace(/\D/g, '').slice(-10);
  if (digits.length < 4) return '+91 ••••••••••';
  return `+91 ••••• •${digits.slice(-4)}`;
}

export async function isBiometricLockSupported(): Promise<boolean> {
  if (typeof window === 'undefined' || !window.PublicKeyCredential) return false;
  try {
    return await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

export function isBiometricLockEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return (
      window.localStorage.getItem(BIO_LOCK_ENABLED_KEY) === '1' &&
      Boolean(window.localStorage.getItem(BIO_CRED_ID_KEY))
    );
  } catch {
    return false;
  }
}

export async function enableBiometricLock(): Promise<{ ok: boolean; error?: string }> {
  if (typeof window === 'undefined' || !navigator.credentials) {
    return { ok: false, error: 'Biometric lock is not supported on this browser.' };
  }
  try {
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    const userId = crypto.getRandomValues(new Uint8Array(16));
    const cred = (await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: {
          name: 'AyurSwift Health Privacy',
          id: window.location.hostname,
        },
        user: {
          id: userId,
          name: 'ayurswift-customer',
          displayName: 'AyurSwift Customer',
        },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },
          { type: 'public-key', alg: -257 },
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
        },
        timeout: 60000,
      },
    })) as PublicKeyCredential | null;

    if (!cred?.rawId) {
      return { ok: false, error: 'Biometric setup was cancelled.' };
    }

    window.localStorage.setItem(BIO_CRED_ID_KEY, toBase64Url(cred.rawId));
    window.localStorage.setItem(BIO_LOCK_ENABLED_KEY, '1');
    return { ok: true };
  } catch {
    return { ok: false, error: 'Could not verify Fingerprint / Face ID on this device.' };
  }
}

export async function verifyBiometricUnlock(): Promise<boolean> {
  if (typeof window === 'undefined' || !navigator.credentials) return false;
  try {
    const storedId = window.localStorage.getItem(BIO_CRED_ID_KEY);
    if (!storedId) return true;
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    const credIdBytes = fromBase64Url(storedId);
    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge,
        rpId: window.location.hostname,
        allowCredentials: [
          {
            type: 'public-key',
            id: credIdBytes.buffer as ArrayBuffer,
          },
        ],
        userVerification: 'required',
        timeout: 60000,
      },
    });
    return Boolean(assertion);
  } catch {
    return false;
  }
}

export function disableBiometricLock(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(BIO_LOCK_ENABLED_KEY);
    window.localStorage.removeItem(BIO_CRED_ID_KEY);
  } catch {
    // ignore
  }
}

export async function clearAllLocalCustomerData(): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const k = window.localStorage.key(i);
      if (k && (k.startsWith('ayurswift_') || k.startsWith('ayur_'))) {
        // Keep PWA install flag so installed users don't get nagged again
        if (k !== 'ayurswift_pwa_installed_v1') {
          keysToRemove.push(k);
        }
      }
    }
    keysToRemove.forEach((k) => window.localStorage.removeItem(k));
    window.sessionStorage.clear();
  } catch {
    // ignore
  }
  try {
    await fetch('/api/customer-session', { method: 'DELETE' });
  } catch {
    // ignore network failure
  }
}

export function touchVaultActivityAndPruneStale(): void {
  if (typeof window === 'undefined') return;
  try {
    const last = Number(window.localStorage.getItem(LAST_ACTIVITY_KEY) || 0);
    const now = Date.now();
    if (last && now - last > MAX_INACTIVITY_MS) {
      void clearAllLocalCustomerData();
    }
    window.localStorage.setItem(LAST_ACTIVITY_KEY, String(now));
  } catch {
    // ignore
  }
}
