'use client';

function base64UrlToUint8Array(b64u: string): Uint8Array<ArrayBuffer> {
  const padded = b64u.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (b64u.length % 4)) % 4);
  const raw = atob(padded);
  const buffer = new ArrayBuffer(raw.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < raw.length; i++) {
    bytes[i] = raw.charCodeAt(i);
  }
  return bytes;
}

function arrayBufferToBase64Url(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function isWebAuthnSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.PublicKeyCredential !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    Boolean(navigator.credentials?.create) &&
    Boolean(navigator.credentials?.get)
  );
}

export interface ServerRegistrationOptions {
  challenge: string;
  rp: { id: string; name: string };
  user: { id: string; name: string; displayName: string };
  pubKeyCredParams: Array<{ type: 'public-key'; alg: number }>;
  timeout: number;
  excludeCredentials?: Array<{ id: string; type: 'public-key' }>;
  authenticatorSelection?: AuthenticatorSelectionCriteria;
  attestation?: AttestationConveyancePreference;
}

export async function runPasskeyRegistration(
  options: ServerRegistrationOptions
): Promise<{
  id: string;
  clientDataJSON: string;
  attestationObject: string;
  transports: string[];
}> {
  if (!isWebAuthnSupported()) {
    throw new Error('This browser/device does not support Fingerprint or Passkey authentication.');
  }

  const cred = (await navigator.credentials.create({
    publicKey: {
      challenge: base64UrlToUint8Array(options.challenge),
      rp: options.rp,
      user: {
        id: base64UrlToUint8Array(options.user.id),
        name: options.user.name,
        displayName: options.user.displayName,
      },
      pubKeyCredParams: options.pubKeyCredParams,
      timeout: options.timeout,
      excludeCredentials: (options.excludeCredentials || []).map((c) => ({
        id: base64UrlToUint8Array(c.id),
        type: 'public-key',
      })),
      authenticatorSelection: options.authenticatorSelection || {
        authenticatorAttachment: 'platform',
        residentKey: 'required',
        requireResidentKey: true,
        userVerification: 'required',
      },
      attestation: options.attestation || 'none',
    },
  })) as PublicKeyCredential | null;

  if (!cred) {
    throw new Error('Fingerprint enrollment was cancelled.');
  }

  const response = cred.response as AuthenticatorAttestationResponse;
  const transports =
    typeof response.getTransports === 'function' ? response.getTransports() : ['internal'];

  return {
    id: arrayBufferToBase64Url(cred.rawId),
    clientDataJSON: arrayBufferToBase64Url(response.clientDataJSON),
    attestationObject: arrayBufferToBase64Url(response.attestationObject),
    transports,
  };
}

export interface ServerAuthenticationOptions {
  challenge: string;
  rpId: string;
  timeout: number;
  userVerification: UserVerificationRequirement;
  allowCredentials?: Array<{ id: string; type: 'public-key'; transports?: string[] }>;
}

export async function runPasskeyAuthentication(
  options: ServerAuthenticationOptions
): Promise<{
  id: string;
  clientDataJSON: string;
  authenticatorData: string;
  signature: string;
}> {
  if (!isWebAuthnSupported()) {
    throw new Error('This browser/device does not support Fingerprint or Passkey sign-in.');
  }

  const cred = (await navigator.credentials.get({
    publicKey: {
      challenge: base64UrlToUint8Array(options.challenge),
      rpId: options.rpId,
      timeout: options.timeout,
      userVerification: options.userVerification || 'required',
      allowCredentials: (options.allowCredentials || []).map((c) => ({
        id: base64UrlToUint8Array(c.id),
        type: 'public-key',
        transports: c.transports as AuthenticatorTransport[] | undefined,
      })),
    },
  })) as PublicKeyCredential | null;

  if (!cred) {
    throw new Error('Fingerprint sign-in was cancelled.');
  }

  const response = cred.response as AuthenticatorAssertionResponse;

  return {
    id: arrayBufferToBase64Url(cred.rawId),
    clientDataJSON: arrayBufferToBase64Url(response.clientDataJSON),
    authenticatorData: arrayBufferToBase64Url(response.authenticatorData),
    signature: arrayBufferToBase64Url(response.signature),
  };
}
