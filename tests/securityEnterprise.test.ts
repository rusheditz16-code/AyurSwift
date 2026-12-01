import assert from 'node:assert/strict';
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
} from '@/lib/serverSecurity';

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
