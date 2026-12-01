import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';

export const WEBAUTHN_REG_COOKIE_NAME = 'ayurswift_webauthn_reg';
export const WEBAUTHN_AUTH_COOKIE_NAME = 'ayurswift_webauthn_auth';
const CHALLENGE_TTL_SECONDS = 5 * 60; // 5 minutes

const ALLOWED_ORIGINS = new Set<string>([
  'https://www.ayurswift.in',
  'https://ayurswift.in',
  'https://ayurswift.vercel.app',
]);

if (process.env.NODE_ENV !== 'production') {
  ALLOWED_ORIGINS.add('http://localhost:3000');
  ALLOWED_ORIGINS.add('http://127.0.0.1:3000');
}

function getChallengeHmacSecret(): string | null {
  const base = (process.env.ADMIN_SESSION_SECRET || '').trim();
  if (base.length >= 32) {
    return crypto.createHmac('sha256', base).update('ayurswift-webauthn-v1').digest('hex');
  }
  if (process.env.NODE_ENV !== 'production') {
    return crypto.createHash('sha256').update('dev-only-webauthn-v1').digest('hex');
  }
  return null;
}

export function getWebAuthnRpConfig(request: NextRequest): { rpId: string; rpName: string; origin: string } {
  const rawHost = (
    request.headers.get('x-forwarded-host') ||
    request.headers.get('host') ||
    request.nextUrl.host ||
    ''
  )
    .split(':')[0]
    .trim()
    .toLowerCase();

  let rpId = 'ayurswift.in';
  if (rawHost === 'ayurswift.in' || rawHost === 'www.ayurswift.in') {
    rpId = 'ayurswift.in';
  } else if (rawHost === 'ayurswift.vercel.app') {
    rpId = 'ayurswift.vercel.app';
  } else if (process.env.NODE_ENV !== 'production' && (rawHost === 'localhost' || rawHost === '127.0.0.1')) {
    rpId = rawHost;
  }

  return {
    rpId,
    rpName: 'AyurSwift Admin Hub',
    origin: request.nextUrl.origin,
  };
}

export interface WebAuthnChallengePayload {
  challenge: string;
  rpId: string;
  uaHash: string;
  email?: string;
  mode: 'reg' | 'auth';
  exp: number;
}

export function createWebAuthnChallengeToken(params: {
  challenge: string;
  rpId: string;
  uaHash: string;
  email?: string;
  mode: 'reg' | 'auth';
}): string | null {
  const secret = getChallengeHmacSecret();
  if (!secret) return null;

  const payload: WebAuthnChallengePayload = {
    challenge: params.challenge,
    rpId: params.rpId,
    uaHash: params.uaHash,
    email: params.email,
    mode: params.mode,
    exp: Math.floor(Date.now() / 1000) + CHALLENGE_TTL_SECONDS,
  };

  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sigB64 = crypto.createHmac('sha256', secret).update(payloadB64).digest('base64url');
  return `${payloadB64}.${sigB64}`;
}

export function verifyWebAuthnChallengeToken(
  token: string | undefined,
  expectedMode: 'reg' | 'auth',
  expectedUaHash: string
): WebAuthnChallengePayload | null {
  if (!token) return null;
  const secret = getChallengeHmacSecret();
  if (!secret) return null;

  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;

  const expectedSigB64 = crypto.createHmac('sha256', secret).update(payloadB64).digest('base64url');
  const sigBuf = Buffer.from(sigB64, 'utf8');
  const expBuf = Buffer.from(expectedSigB64, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8')
    ) as WebAuthnChallengePayload;
    const nowSec = Math.floor(Date.now() / 1000);
    if (
      !parsed ||
      parsed.mode !== expectedMode ||
      typeof parsed.challenge !== 'string' ||
      typeof parsed.rpId !== 'string' ||
      typeof parsed.exp !== 'number' ||
      parsed.exp <= nowSec
    ) {
      return null;
    }
    if (parsed.uaHash && parsed.uaHash !== 'unknown' && parsed.uaHash !== expectedUaHash) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function setWebAuthnCookie(
  response: NextResponse,
  name: string,
  token: string
): void {
  response.cookies.set({
    name,
    value: token,
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: CHALLENGE_TTL_SECONDS,
  });
}

export function clearWebAuthnCookie(response: NextResponse, name: string): void {
  response.cookies.set({
    name,
    value: '',
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: 0,
  });
}

// ---------------------------------------------------------------------------
// Minimal Strict RFC 8949 CBOR Decoder (for WebAuthn attestationObject & COSE keys)
// ---------------------------------------------------------------------------

function readCborLength(buf: Buffer, info: number, offset: number): { length: number; nextOffset: number } {
  if (info < 24) return { length: info, nextOffset: offset };
  if (info === 24) {
    if (offset + 1 > buf.length) throw new Error('CBOR truncated uint8');
    return { length: buf[offset], nextOffset: offset + 1 };
  }
  if (info === 25) {
    if (offset + 2 > buf.length) throw new Error('CBOR truncated uint16');
    return { length: buf.readUInt16BE(offset), nextOffset: offset + 2 };
  }
  if (info === 26) {
    if (offset + 4 > buf.length) throw new Error('CBOR truncated uint32');
    return { length: buf.readUInt32BE(offset), nextOffset: offset + 4 };
  }
  if (info === 27) {
    if (offset + 8 > buf.length) throw new Error('CBOR truncated uint64');
    const val = buf.readBigUInt64BE(offset);
    if (val > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error('CBOR integer exceeds safe range');
    return { length: Number(val), nextOffset: offset + 8 };
  }
  throw new Error(`Unsupported CBOR additional info ${info}`);
}

export function decodeCborValue(buf: Buffer, offset = 0): { value: unknown; nextOffset: number } {
  if (offset >= buf.length) throw new Error('CBOR unexpected end of input');
  const initial = buf[offset];
  const major = initial >> 5;
  const info = initial & 0x1f;
  let pos = offset + 1;

  if (major === 0) {
    const { length, nextOffset } = readCborLength(buf, info, pos);
    return { value: length, nextOffset };
  }
  if (major === 1) {
    const { length, nextOffset } = readCborLength(buf, info, pos);
    return { value: -1 - length, nextOffset };
  }
  if (major === 2) {
    const { length, nextOffset } = readCborLength(buf, info, pos);
    pos = nextOffset;
    if (pos + length > buf.length) throw new Error('CBOR byte string out of bounds');
    return { value: buf.subarray(pos, pos + length), nextOffset: pos + length };
  }
  if (major === 3) {
    const { length, nextOffset } = readCborLength(buf, info, pos);
    pos = nextOffset;
    if (pos + length > buf.length) throw new Error('CBOR text string out of bounds');
    return { value: buf.subarray(pos, pos + length).toString('utf8'), nextOffset: pos + length };
  }
  if (major === 4) {
    const { length, nextOffset } = readCborLength(buf, info, pos);
    pos = nextOffset;
    const arr: unknown[] = [];
    for (let i = 0; i < length; i++) {
      const item = decodeCborValue(buf, pos);
      arr.push(item.value);
      pos = item.nextOffset;
    }
    return { value: arr, nextOffset: pos };
  }
  if (major === 5) {
    const { length, nextOffset } = readCborLength(buf, info, pos);
    pos = nextOffset;
    const map = new Map<unknown, unknown>();
    for (let i = 0; i < length; i++) {
      const keyRes = decodeCborValue(buf, pos);
      const valRes = decodeCborValue(buf, keyRes.nextOffset);
      map.set(keyRes.value, valRes.value);
      pos = valRes.nextOffset;
    }
    return { value: map, nextOffset: pos };
  }
  if (major === 6) {
    const tag = readCborLength(buf, info, pos);
    return decodeCborValue(buf, tag.nextOffset);
  }
  if (major === 7) {
    if (info === 20) return { value: false, nextOffset: pos };
    if (info === 21) return { value: true, nextOffset: pos };
    if (info === 22) return { value: null, nextOffset: pos };
    if (info === 23) return { value: undefined, nextOffset: pos };
  }
  throw new Error(`Unsupported CBOR major type ${major}`);
}

export interface ParsedAuthenticatorData {
  rpIdHash: Buffer;
  flags: number;
  userPresent: boolean;
  userVerified: boolean;
  attestedDataIncluded: boolean;
  signCount: number;
  credentialId?: Buffer;
  cosePublicKey?: Map<unknown, unknown>;
}

export function parseAuthenticatorData(authData: Buffer): ParsedAuthenticatorData {
  if (authData.length < 37) {
    throw new Error('Authenticator data shorter than 37 bytes');
  }
  const rpIdHash = authData.subarray(0, 32);
  const flags = authData[32];
  const userPresent = (flags & 0x01) !== 0;
  const userVerified = (flags & 0x04) !== 0;
  const attestedDataIncluded = (flags & 0x40) !== 0;
  const signCount = authData.readUInt32BE(33);

  let credentialId: Buffer | undefined;
  let cosePublicKey: Map<unknown, unknown> | undefined;

  if (attestedDataIncluded) {
    if (authData.length < 55) {
      throw new Error('Attested credential header truncated');
    }
    const credIdLen = authData.readUInt16BE(53);
    const credStart = 55;
    const credEnd = credStart + credIdLen;
    if (credEnd > authData.length) {
      throw new Error('Attested credential ID out of bounds');
    }
    credentialId = authData.subarray(credStart, credEnd);
    const { value } = decodeCborValue(authData, credEnd);
    if (!(value instanceof Map)) {
      throw new Error('COSE public key is not a valid CBOR map');
    }
    cosePublicKey = value;
  }

  return {
    rpIdHash,
    flags,
    userPresent,
    userVerified,
    attestedDataIncluded,
    signCount,
    credentialId,
    cosePublicKey,
  };
}

export function coseMapToJwk(coseMap: Map<unknown, unknown>): {
  alg: number;
  jwk: Record<string, string>;
} {
  const kty = Number(coseMap.get(1));
  const rawAlg = coseMap.get(3);
  const alg = typeof rawAlg === 'number' ? rawAlg : kty === 3 ? -257 : kty === 1 ? -8 : -7;

  // EC2 P-256 (ES256, alg = -7)
  if (kty === 2) {
    const crv = Number(coseMap.get(-1));
    const x = coseMap.get(-2);
    const y = coseMap.get(-3);
    if (crv !== 1 || !Buffer.isBuffer(x) || !Buffer.isBuffer(y)) {
      throw new Error('Unsupported EC2 curve or missing coordinates');
    }
    return {
      alg: alg === -7 ? -7 : alg,
      jwk: {
        kty: 'EC',
        crv: 'P-256',
        x: x.toString('base64url'),
        y: y.toString('base64url'),
      },
    };
  }

  // RSA (RS256, alg = -257)
  if (kty === 3) {
    const n = coseMap.get(-1);
    const e = coseMap.get(-2);
    if (!Buffer.isBuffer(n) || !Buffer.isBuffer(e)) {
      throw new Error('Missing RSA modulus or exponent in COSE key');
    }
    return {
      alg: -257,
      jwk: {
        kty: 'RSA',
        n: n.toString('base64url'),
        e: e.toString('base64url'),
      },
    };
  }

  // OKP Ed25519 (EdDSA, alg = -8)
  if (kty === 1) {
    const crv = Number(coseMap.get(-1));
    const x = coseMap.get(-2);
    if (crv !== 6 || !Buffer.isBuffer(x)) {
      throw new Error('Unsupported OKP curve in COSE key');
    }
    return {
      alg: -8,
      jwk: {
        kty: 'OKP',
        crv: 'Ed25519',
        x: x.toString('base64url'),
      },
    };
  }

  throw new Error(`Unsupported COSE key type kty=${kty}`);
}

function timingSafeBase64UrlEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function isOriginAllowed(origin: string): boolean {
  if (ALLOWED_ORIGINS.has(origin)) return true;
  if (process.env.NODE_ENV !== 'production') {
    return /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);
  }
  return false;
}

export function verifyWebAuthnRegistration(params: {
  clientDataJSONB64: string;
  attestationObjectB64: string;
  expectedChallenge: string;
  expectedRpId: string;
}): {
  ok: true;
  credentialId: string;
  publicKeyJwk: string;
  alg: number;
  signCount: number;
} | { ok: false; error: string } {
  try {
    const clientDataRaw = Buffer.from(params.clientDataJSONB64, 'base64url');
    const clientData = JSON.parse(clientDataRaw.toString('utf8')) as {
      type?: string;
      challenge?: string;
      origin?: string;
    };

    if (clientData.type !== 'webauthn.create') {
      return { ok: false, error: 'Invalid WebAuthn registration ceremony type.' };
    }
    if (
      typeof clientData.challenge !== 'string' ||
      !timingSafeBase64UrlEqual(clientData.challenge, params.expectedChallenge)
    ) {
      return { ok: false, error: 'Passkey challenge mismatch or expired. Please retry.' };
    }
    if (typeof clientData.origin !== 'string' || !isOriginAllowed(clientData.origin)) {
      return { ok: false, error: 'Unrecognized passkey origin.' };
    }

    const attBuf = Buffer.from(params.attestationObjectB64, 'base64url');
    const { value: attDecoded } = decodeCborValue(attBuf, 0);
    if (!(attDecoded instanceof Map)) {
      return { ok: false, error: 'Malformed WebAuthn attestation object.' };
    }
    const authDataRaw = attDecoded.get('authData');
    if (!Buffer.isBuffer(authDataRaw)) {
      return { ok: false, error: 'Missing authenticator data in attestation.' };
    }

    const authData = parseAuthenticatorData(authDataRaw);
    const expectedRpHash = crypto.createHash('sha256').update(params.expectedRpId).digest();
    if (!crypto.timingSafeEqual(authData.rpIdHash, expectedRpHash)) {
      return { ok: false, error: 'Passkey Relying Party domain hash mismatch.' };
    }
    if (!authData.userPresent) {
      return { ok: false, error: 'Biometric / device presence check did not complete.' };
    }
    if (!authData.userVerified) {
      return {
        ok: false,
        error: 'Device fingerprint / lock screen verification (UV) is required to enroll this passkey.',
      };
    }
    if (!authData.attestedDataIncluded || !authData.credentialId || !authData.cosePublicKey) {
      return { ok: false, error: 'Authenticator did not include a public key credential.' };
    }

    const { alg, jwk } = coseMapToJwk(authData.cosePublicKey);
    // Validate that Node crypto can construct this public key cleanly
    crypto.createPublicKey({ key: jwk, format: 'jwk' });

    return {
      ok: true,
      credentialId: authData.credentialId.toString('base64url'),
      publicKeyJwk: JSON.stringify(jwk),
      alg,
      signCount: authData.signCount,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to verify fingerprint registration.',
    };
  }
}

export function verifyWebAuthnAuthentication(params: {
  clientDataJSONB64: string;
  authenticatorDataB64: string;
  signatureB64: string;
  expectedChallenge: string;
  expectedRpId: string;
  storedPublicKeyJwk: string;
  storedAlg: number;
  storedSignCount: number;
}): { ok: true; nextSignCount: number } | { ok: false; error: string } {
  try {
    const clientDataRaw = Buffer.from(params.clientDataJSONB64, 'base64url');
    const clientData = JSON.parse(clientDataRaw.toString('utf8')) as {
      type?: string;
      challenge?: string;
      origin?: string;
    };

    if (clientData.type !== 'webauthn.get') {
      return { ok: false, error: 'Invalid WebAuthn authentication ceremony type.' };
    }
    if (
      typeof clientData.challenge !== 'string' ||
      !timingSafeBase64UrlEqual(clientData.challenge, params.expectedChallenge)
    ) {
      return { ok: false, error: 'Biometric session challenge expired. Tap Fingerprint login again.' };
    }
    if (typeof clientData.origin !== 'string' || !isOriginAllowed(clientData.origin)) {
      return { ok: false, error: 'Unrecognized authentication origin.' };
    }

    const authDataRaw = Buffer.from(params.authenticatorDataB64, 'base64url');
    const authData = parseAuthenticatorData(authDataRaw);
    const expectedRpHash = crypto.createHash('sha256').update(params.expectedRpId).digest();
    if (!crypto.timingSafeEqual(authData.rpIdHash, expectedRpHash)) {
      return { ok: false, error: 'Passkey domain binding mismatch.' };
    }
    if (!authData.userPresent || !authData.userVerified) {
      return { ok: false, error: 'Device fingerprint / biometric verification failed.' };
    }

    // Monotonic signCount clone detection (if hardware uses counters > 0)
    if (
      (params.storedSignCount > 0 || authData.signCount > 0) &&
      authData.signCount <= params.storedSignCount
    ) {
      return {
        ok: false,
        error: 'Security check rejected potential cloned authenticator counter.',
      };
    }

    const jwk = JSON.parse(params.storedPublicKeyJwk) as Record<string, string>;
    const publicKey = crypto.createPublicKey({ key: jwk, format: 'jwk' });
    const clientDataHash = crypto.createHash('sha256').update(clientDataRaw).digest();
    const signedData = Buffer.concat([authDataRaw, clientDataHash]);
    const signature = Buffer.from(params.signatureB64, 'base64url');

    const verified =
      params.storedAlg === -8
        ? crypto.verify(null, signedData, publicKey, signature)
        : crypto.verify('sha256', signedData, publicKey, signature);

    if (!verified) {
      return { ok: false, error: 'Biometric cryptographic signature could not be verified.' };
    }

    return { ok: true, nextSignCount: authData.signCount };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Fingerprint verification failed.',
    };
  }
}
