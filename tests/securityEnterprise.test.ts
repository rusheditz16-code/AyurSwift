import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';

process.env.ADMIN_SESSION_SECRET = 'test-secret-minimum-32-chars-long-0123456789';

import {
  generateTotpSecret,
  decodeBase32,
  computeTotpCode,
  verifyTotpCode,
  buildOtpAuthUri,
  generateBackupCodes,
  normalizeBackupCode,
} from '@/lib/totp';
import { generateQrMatrix, generateQrDataUrl } from '@/lib/qrSvg';
import {
  encryptVaultSecret,
  decryptVaultSecret,
  createAdminSessionToken,
  verifyAdminTokenString,
  computeUserAgentHash,
  describeDeviceFromUa,
  isAuthorizedAdminEmail,
  LOCKED_ADMIN_EMAILS,
} from '@/lib/serverSecurity';
import {
  createWebAuthnChallengeToken,
  verifyWebAuthnChallengeToken,
  verifyWebAuthnRegistration,
  verifyWebAuthnAuthentication,
} from '@/lib/webauthn';

test('RFC 6238 SHA-1 TOTP produces exact test vector 287082 at 59s', () => {
  // ASCII "12345678901234567890" -> Base32 GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ
  const rfcSecret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
  assert.equal(decodeBase32(rfcSecret).toString('ascii'), '12345678901234567890');
  assert.equal(computeTotpCode(rfcSecret, 59_000, 30, 6), '287082');
});

test('verifyTotpCode accepts current/adjacent step within skew and rejects wrong code', () => {
  const secret = generateTotpSecret();
  const baseTime = 1_750_000_000_000;
  const currentCode = computeTotpCode(secret, baseTime);
  const prevCode = computeTotpCode(secret, baseTime - 30_000);
  const farOldCode = computeTotpCode(secret, baseTime - 120_000);

  assert.equal(verifyTotpCode(currentCode, secret, baseTime, 1).valid, true);
  assert.equal(verifyTotpCode(prevCode, secret, baseTime, 1).valid, true);
  assert.equal(verifyTotpCode(farOldCode, secret, baseTime, 1).valid, false);
  assert.equal(verifyTotpCode('000000', secret, baseTime, 1).valid || currentCode === '000000', currentCode === '000000');

  const uri = buildOtpAuthUri({
    secretBase32: secret,
    accountEmail: 'owner@ayurswift.in',
    issuer: 'AyurSwift Admin',
  });
  assert.ok(uri.startsWith('otpauth://totp/'));
  assert.ok(uri.includes(`secret=${secret}`));
  assert.ok(uri.includes('owner%40ayurswift.in'));
});

test('generateBackupCodes and normalizeBackupCode produce formatted unique recovery codes', () => {
  const codes = generateBackupCodes(8);
  assert.equal(codes.length, 8);
  assert.equal(new Set(codes).size, 8);
  for (const c of codes) {
    assert.match(c, /^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    assert.equal(normalizeBackupCode(c.toLowerCase().replace('-', ' ')), c.replace('-', ''));
  }
});

test('local QR generator outputs valid square finder matrix and inline SVG data URL', () => {
  const sampleUri =
    'otpauth://totp/AyurSwift:owner%40ayurswift.in?secret=JBSWY3DPEHPK3PXP&issuer=AyurSwift';
  const matrix = generateQrMatrix(sampleUri);
  const size = matrix.length;
  assert.ok(size >= 21 && (size - 17) % 4 === 0, `unexpected QR dimension ${size}`);
  for (const row of matrix) {
    assert.equal(row.length, size);
  }
  // Top-left, top-right, bottom-left 7x7 finder corners must be dark modules (1)
  assert.equal(matrix[0][0], 1);
  assert.equal(matrix[6][6], 1);
  assert.equal(matrix[0][size - 1], 1);
  assert.equal(matrix[size - 1][0], 1);

  const dataUrl = generateQrDataUrl(sampleUri);
  assert.ok(dataUrl.startsWith('data:image/svg+xml;utf8,'));
  assert.ok(dataUrl.includes('viewBox'));
});

test('AES-256-GCM vault encryption roundtrips secrets and rejects tampering', () => {
  const secret = generateTotpSecret();
  const encrypted = encryptVaultSecret(secret);
  assert.ok(encrypted, 'expected encrypted ciphertext');
  assert.notEqual(encrypted, secret);
  assert.equal(decryptVaultSecret(encrypted!), secret);

  const tampered = encrypted!.slice(0, -4) + 'AAAA';
  assert.equal(decryptVaultSecret(tampered), null);
});

test('admin session tokens enforce User-Agent binding and reject mismatched browsers', () => {
  const chromeUa = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0';
  const safariUa = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) Safari/604.1';
  const chromeHash = computeUserAgentHash(chromeUa);
  const safariHash = computeUserAgentHash(safariUa);

  const token = createAdminSessionToken('owner@ayurswift.in', 3, {
    uaHash: chromeHash,
    mfa: true,
  });
  assert.ok(token, 'expected signed session token');

  const verifiedSameUa = verifyAdminTokenString(token!, chromeHash);
  assert.ok(verifiedSameUa);
  assert.equal(verifiedSameUa.email, 'owner@ayurswift.in');
  assert.equal(verifiedSameUa.tv, 3);
  assert.equal(verifiedSameUa.mfa, true);

  const rejectedOtherUa = verifyAdminTokenString(token!, safariHash);
  assert.equal(rejectedOtherUa, null);

  assert.match(describeDeviceFromUa(chromeUa), /Chrome/i);
  assert.match(describeDeviceFromUa(safariUa), /iPhone/i);
});

test('admin login allowlist is strictly locked to the 2 authorized Gmail accounts', () => {
  assert.deepEqual([...LOCKED_ADMIN_EMAILS], ['rushirajdabhi16@gmail.com', 'ayurswift.care@gmail.com']);
  assert.equal(isAuthorizedAdminEmail('RushirajDabhi16@gmail.com'), true);
  assert.equal(isAuthorizedAdminEmail('ayurswift.care@gmail.com'), true);
  assert.equal(isAuthorizedAdminEmail('ayurswift.car@gmail.com'), false);
  assert.equal(isAuthorizedAdminEmail('attacker@gmail.com'), false);
});

function cborEncodeUint(major: number, n: number): Buffer {
  if (n < 24) return Buffer.from([(major << 5) | n]);
  if (n < 256) return Buffer.from([(major << 5) | 24, n]);
  const b = Buffer.alloc(3);
  b[0] = (major << 5) | 25;
  b.writeUInt16BE(n, 1);
  return b;
}

function cborEncodeInt(n: number): Buffer {
  return n >= 0 ? cborEncodeUint(0, n) : cborEncodeUint(1, -1 - n);
}

function cborEncodeBytes(buf: Buffer): Buffer {
  return Buffer.concat([cborEncodeUint(2, buf.length), buf]);
}

function cborEncodeText(str: string): Buffer {
  const b = Buffer.from(str, 'utf8');
  return Buffer.concat([cborEncodeUint(3, b.length), b]);
}

test('WebAuthn ES256 biometric registration and authentication verify signatures and reject clones', () => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const jwk = publicKey.export({ format: 'jwk' }) as { x: string; y: string };
  const xBuf = Buffer.from(jwk.x, 'base64url');
  const yBuf = Buffer.from(jwk.y, 'base64url');

  // Build CBOR COSE P-256 map: {1: 2, 3: -7, -1: 1, -2: x, -3: y}
  const coseKey = Buffer.concat([
    Buffer.from([0xa5]),
    cborEncodeInt(1), cborEncodeInt(2),
    cborEncodeInt(3), cborEncodeInt(-7),
    cborEncodeInt(-1), cborEncodeInt(1),
    cborEncodeInt(-2), cborEncodeBytes(xBuf),
    cborEncodeInt(-3), cborEncodeBytes(yBuf),
  ]);

  const rpId = 'ayurswift.in';
  const rpHash = crypto.createHash('sha256').update(rpId).digest();
  const credId = crypto.randomBytes(32);
  const aaguid = Buffer.alloc(16, 0);
  const credLen = Buffer.alloc(2);
  credLen.writeUInt16BE(credId.length, 0);

  // Flags: UP(0x01) | UV(0x04) | AT(0x40) = 0x45
  const signCountReg = Buffer.alloc(4);
  signCountReg.writeUInt32BE(1, 0);
  const authDataReg = Buffer.concat([rpHash, Buffer.from([0x45]), signCountReg, aaguid, credLen, credId, coseKey]);

  // CBOR attestationObject: {"fmt": "none", "authData": authDataReg}
  const attObj = Buffer.concat([
    Buffer.from([0xa2]),
    cborEncodeText('fmt'), cborEncodeText('none'),
    cborEncodeText('authData'), cborEncodeBytes(authDataReg),
  ]);

  const regChallenge = crypto.randomBytes(32).toString('base64url');
  const regToken = createWebAuthnChallengeToken({
    challenge: regChallenge,
    rpId,
    uaHash: 'test-ua',
    email: 'rushirajdabhi16@gmail.com',
    mode: 'reg',
  });
  assert.ok(regToken);
  const regParsed = verifyWebAuthnChallengeToken(regToken, 'reg', 'test-ua');
  assert.equal(regParsed?.challenge, regChallenge);

  const clientDataReg = Buffer.from(
    JSON.stringify({ type: 'webauthn.create', challenge: regChallenge, origin: 'https://www.ayurswift.in' }),
    'utf8'
  ).toString('base64url');

  const regResult = verifyWebAuthnRegistration({
    clientDataJSONB64: clientDataReg,
    attestationObjectB64: attObj.toString('base64url'),
    expectedChallenge: regChallenge,
    expectedRpId: rpId,
  });
  assert.equal(regResult.ok, true);
  if (!regResult.ok) return;
  assert.equal(regResult.credentialId, credId.toString('base64url'));

  // Now perform WebAuthn authentication with higher signCount (2 > 1)
  const authChallenge = crypto.randomBytes(32).toString('base64url');
  const clientDataAuthRaw = Buffer.from(
    JSON.stringify({ type: 'webauthn.get', challenge: authChallenge, origin: 'https://www.ayurswift.in' }),
    'utf8'
  );
  const signCountAuth = Buffer.alloc(4);
  signCountAuth.writeUInt32BE(2, 0);
  const authDataAuth = Buffer.concat([rpHash, Buffer.from([0x05]), signCountAuth]);
  const clientDataHash = crypto.createHash('sha256').update(clientDataAuthRaw).digest();
  const signature = crypto.sign('sha256', Buffer.concat([authDataAuth, clientDataHash]), privateKey);

  const authResult = verifyWebAuthnAuthentication({
    clientDataJSONB64: clientDataAuthRaw.toString('base64url'),
    authenticatorDataB64: authDataAuth.toString('base64url'),
    signatureB64: signature.toString('base64url'),
    expectedChallenge: authChallenge,
    expectedRpId: rpId,
    storedPublicKeyJwk: regResult.publicKeyJwk,
    storedAlg: regResult.alg,
    storedSignCount: regResult.signCount,
  });
  assert.equal(authResult.ok, true);

  // Clone detection: replaying same signCount=2 against stored=2 must fail
  const cloneCheck = verifyWebAuthnAuthentication({
    clientDataJSONB64: clientDataAuthRaw.toString('base64url'),
    authenticatorDataB64: authDataAuth.toString('base64url'),
    signatureB64: signature.toString('base64url'),
    expectedChallenge: authChallenge,
    expectedRpId: rpId,
    storedPublicKeyJwk: regResult.publicKeyJwk,
    storedAlg: regResult.alg,
    storedSignCount: 2,
  });
  assert.equal(cloneCheck.ok, false);
});
