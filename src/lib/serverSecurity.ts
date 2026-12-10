import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { NextRequest, NextResponse } from 'next/server';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

export const ADMIN_COOKIE_NAME = 'ayurswift_admin_session';
export const ADMIN_STEPUP_COOKIE_NAME = 'ayurswift_admin_stepup';
export const SESSION_TTL_SECONDS = 8 * 60 * 60; // 8 hours
export const STEPUP_TTL_SECONDS = 5 * 60; // 5 minutes elevated privilege window

const ALLOWED_ORIGINS = new Set<string>([
  'https://ayurswift.vercel.app',
  'https://ayurswift.in',
  'https://www.ayurswift.in',
]);

if (process.env.NODE_ENV !== 'production') {
  ALLOWED_ORIGINS.add('http://localhost:3000');
  ALLOWED_ORIGINS.add('http://127.0.0.1:3000');
}

// Bounded in-memory rate limit fallback (shared DB table is preferred when configured)
interface RateLimitRecord {
  count: number;
  resetAt: number;
}
const memoryRateLimits = new Map<string, RateLimitRecord>();
const MAX_RATE_LIMIT_KEYS = 10_000;

// In-memory revoked session JTIs (prevents replay after logout within instance lifetime)
const revokedJtis = new Map<string, number>();

let cachedSupabaseAdmin: SupabaseClient | null | undefined;

/**
 * Server-only Supabase client.
 * Uses SUPABASE_SERVICE_ROLE_KEY when set, or authenticates server requests via
 * a 256-bit HMAC token derived from the server-only ADMIN_SESSION_SECRET verified
 * by public.is_ayurswift_server() in Postgres RLS.
 */
export function getSupabaseAdminClient(): SupabaseClient | null {
  if (cachedSupabaseAdmin !== undefined) return cachedSupabaseAdmin;

  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const anonKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '').trim();
  const sessionSecret = (process.env.ADMIN_SESSION_SECRET || '').trim();

  if (url && url.startsWith('https://') && url !== 'https://your-project.supabase.co') {
    if (serviceKey) {
      cachedSupabaseAdmin = createClient(url, serviceKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      return cachedSupabaseAdmin;
    }

    if (anonKey && sessionSecret.length >= 32) {
      const serverHmacToken = crypto
        .createHmac('sha256', sessionSecret)
        .update('ayurswift-supabase-server-v1')
        .digest('hex');

      cachedSupabaseAdmin = createClient(url, anonKey, {
        auth: { persistSession: false, autoRefreshToken: false },
        global: {
          headers: {
            'x-ayurswift-server-key': serverHmacToken,
          },
        },
      });
      return cachedSupabaseAdmin;
    }
  }

  cachedSupabaseAdmin = null;
  return cachedSupabaseAdmin;
}

/**
 * Extracts client IP from trusted reverse proxy headers.
 * Never trusts the client-controlled first entry of x-forwarded-for.
 */
export function getTrustedClientIp(request: NextRequest): string {
  const vercelForwarded = request.headers.get('x-vercel-forwarded-for');
  if (vercelForwarded) {
    const parts = vercelForwarded.split(',').map((s) => s.trim()).filter(Boolean);
    if (parts.length > 0) return parts[parts.length - 1];
  }

  const realIp = request.headers.get('x-real-ip');
  if (realIp && realIp.trim()) {
    return realIp.trim();
  }

  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    // Use rightmost entry appended by the platform proxy, not the client-spoofable first entry
    const parts = forwarded.split(',').map((s) => s.trim()).filter(Boolean);
    if (parts.length > 0) return parts[parts.length - 1];
  }

  return '127.0.0.1';
}

export function maskIpForLog(ip: string): string {
  if (!ip) return 'unknown';
  if (ip.includes('.')) {
    const segs = ip.split('.');
    return segs.length === 4 ? `${segs[0]}.${segs[1]}.x.x` : 'masked-ipv4';
  }
  return `${ip.slice(0, 8)}::masked`;
}

/**
 * Ultra-fast bounded in-memory sliding-window rate limiter (0ms DB overhead).
 * Ideal for already-HMAC-authenticated admin endpoints where low latency matters.
 */
export function checkMemoryRateLimit(
  bucketKey: string,
  limit: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  if (memoryRateLimits.size >= MAX_RATE_LIMIT_KEYS) {
    for (const [k, v] of memoryRateLimits.entries()) {
      if (v.resetAt <= now) memoryRateLimits.delete(k);
    }
    if (memoryRateLimits.size >= MAX_RATE_LIMIT_KEYS) {
      memoryRateLimits.clear();
    }
  }

  const record = memoryRateLimits.get(bucketKey);
  if (!record || now > record.resetAt) {
    memoryRateLimits.set(bucketKey, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }

  if (record.count >= limit) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((record.resetAt - now) / 1000)),
    };
  }

  record.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

const SECURITY_CLEANUP_INTERVAL_MS = 15 * 60 * 1000;
let lastSecurityCleanupAt = 0;

/**
 * Deletes expired rows from rate_limits and expired/used rows from admin_otps.
 */
export async function purgeExpiredSecurityRows(
  supabase: SupabaseClient
): Promise<{ rateLimitsDeleted: number; otpsDeleted: number }> {
  const nowIso = new Date().toISOString();
  let rateLimitsDeleted = 0;
  let otpsDeleted = 0;

  try {
    const { data: rlData } = await supabase
      .from('rate_limits')
      .delete()
      .lt('reset_at', nowIso)
      .select('key');
    rateLimitsDeleted = Array.isArray(rlData) ? rlData.length : 0;
  } catch {
    // Non-fatal rate_limits cleanup error
  }

  try {
    const { data: otpData } = await supabase
      .from('admin_otps')
      .delete()
      .or(`expires_at.lt.${nowIso},used.eq.true`)
      .select('id');
    otpsDeleted = Array.isArray(otpData) ? otpData.length : 0;
  } catch {
    // Non-fatal admin_otps cleanup error
  }

  return { rateLimitsDeleted, otpsDeleted };
}

function triggerThrottledSecurityCleanup(supabase: SupabaseClient): void {
  const now = Date.now();
  if (now - lastSecurityCleanupAt < SECURITY_CLEANUP_INTERVAL_MS) return;
  lastSecurityCleanupAt = now;
  void purgeExpiredSecurityRows(supabase).catch(() => {});
}

/**
 * Shared rate limiter (uses Supabase rate_limits table when service_role is configured,
 * with a bounded in-memory sliding-window fallback).
 */
export async function checkRateLimit(
  bucketKey: string,
  limit: number,
  windowMs: number
): Promise<{ allowed: boolean; retryAfterSec: number }> {
  const now = Date.now();
  const supabase = getSupabaseAdminClient();

  if (supabase) {
    triggerThrottledSecurityCleanup(supabase);
    try {
      const { data: existing, error: selErr } = await supabase
        .from('rate_limits')
        .select('count, reset_at')
        .eq('key', bucketKey)
        .maybeSingle();

      if (!selErr) {
        if (!existing || new Date(existing.reset_at).getTime() <= now) {
          const resetAtIso = new Date(now + windowMs).toISOString();
          await supabase
            .from('rate_limits')
            .upsert({ key: bucketKey, count: 1, reset_at: resetAtIso });
          return { allowed: true, retryAfterSec: 0 };
        }

        const currentCount = Number(existing.count) || 0;
        const resetMs = new Date(existing.reset_at).getTime();
        if (currentCount >= limit) {
          return {
            allowed: false,
            retryAfterSec: Math.max(1, Math.ceil((resetMs - now) / 1000)),
          };
        }

        await supabase
          .from('rate_limits')
          .update({ count: currentCount + 1 })
          .eq('key', bucketKey);
        return { allowed: true, retryAfterSec: 0 };
      }
    } catch {
      // Fall through cleanly to bounded memory limiter if rate_limits table is not created yet
    }
  }

  if (memoryRateLimits.size >= MAX_RATE_LIMIT_KEYS) {
    for (const [k, v] of memoryRateLimits.entries()) {
      if (v.resetAt <= now) memoryRateLimits.delete(k);
    }
    if (memoryRateLimits.size >= MAX_RATE_LIMIT_KEYS) {
      memoryRateLimits.clear();
    }
  }

  const record = memoryRateLimits.get(bucketKey);
  if (!record || now > record.resetAt) {
    memoryRateLimits.set(bucketKey, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }

  if (record.count >= limit) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((record.resetAt - now) / 1000)),
    };
  }

  record.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

/**
 * Resets one or more rate-limit buckets (e.g. immediately upon successful login / passkey / OTP).
 */
export async function resetRateLimitBuckets(bucketKeys: string[]): Promise<void> {
  const cleanKeys = bucketKeys.map((k) => k.trim()).filter(Boolean);
  if (cleanKeys.length === 0) return;

  for (const key of cleanKeys) {
    memoryRateLimits.delete(key);
  }

  const supabase = getSupabaseAdminClient();
  if (supabase) {
    try {
      await supabase.from('rate_limits').delete().in('key', cleanKeys);
    } catch {}
  }
}

/**
 * CSRF protection for cookie-authenticated state-changing requests.
 * Verifies Origin (or Referer) matches an exact allowlist of our own domains.
 */
export function verifySameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get('origin');
  const referer = request.headers.get('referer');
  const selfOrigin = request.nextUrl.origin;

  const host = request.headers.get('x-forwarded-host') || request.headers.get('host');
  const proto =
    request.headers.get('x-forwarded-proto') ||
    request.nextUrl.protocol.replace(':', '') ||
    'https';
  const hostOrigin = host ? `${proto}://${host}` : null;

  const candidate = origin || (referer ? safeParseOrigin(referer) : null);
  if (!candidate) return false;

  if (
    ALLOWED_ORIGINS.has(candidate) ||
    candidate === selfOrigin ||
    (hostOrigin && candidate === hostOrigin)
  ) {
    return true;
  }

  return false;
}

function safeParseOrigin(urlStr: string): string | null {
  try {
    return new URL(urlStr).origin;
  } catch {
    return null;
  }
}

// Strictly locked 2-account allowlist (never admits a 3rd email anywhere)
export const LOCKED_ADMIN_EMAILS = ['rushirajdabhi16@gmail.com', 'ayurswift.care@gmail.com'] as const;
const LOCKED_ADMIN_EMAIL_SET = new Set<string>(LOCKED_ADMIN_EMAILS);
const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_OTP_ATTEMPTS = 5;

export function isAuthorizedAdminEmail(email: string): boolean {
  return LOCKED_ADMIN_EMAIL_SET.has(email.trim().toLowerCase());
}

export interface EffectiveAdminCredentials {
  adminEmails: string[];
  pinHash: string;
  tokenVersion: number;
}

interface StoredOtpRecord {
  id: string;
  purpose: 'PIN' | 'EMAIL' | 'BOTH';
  otpHash: string;
  expiresAt: string;
  attempts: number;
  used: boolean;
  createdAt: string;
}

interface LocalAdminStateFile {
  credentials?: EffectiveAdminCredentials;
  latestOtp?: StoredOtpRecord;
}

function getLocalAdminStatePath(): string {
  return path.join(os.tmpdir(), 'ayurswift_admin_security_state.json');
}

function readLocalAdminState(): LocalAdminStateFile {
  try {
    const filePath = getLocalAdminStatePath();
    if (fs.existsSync(filePath)) {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8')) as LocalAdminStateFile;
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {}
  return {};
}

function writeLocalAdminState(state: LocalAdminStateFile): void {
  try {
    fs.writeFileSync(getLocalAdminStatePath(), JSON.stringify(state, null, 2), 'utf-8');
  } catch {}
}

export function hashSecretWithScrypt(plain: string): string {
  const saltHex = crypto.randomBytes(16).toString('hex');
  const hashHex = crypto.scryptSync(plain, saltHex, 64).toString('hex');
  return `scrypt:${saltHex}:${hashHex}`;
}

export function verifyScryptHash(candidate: string, storedHash: string): boolean {
  const parts = storedHash.trim().split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;

  const [, saltHex, hashHex] = parts;
  if (!saltHex || !hashHex) return false;

  try {
    const expectedBuf = Buffer.from(hashHex, 'hex');
    const derivedBuf = crypto.scryptSync(candidate, saltHex, expectedBuf.length);
    if (derivedBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(derivedBuf, expectedBuf);
  } catch {
    return false;
  }
}

/**
 * Returns the strictly locked 2-account admin/recovery Gmail allowlist.
 */
export function getAllowedRecoveryEmails(): string[] {
  return [...LOCKED_ADMIN_EMAILS];
}

export function isAuthorizedRecoveryEmail(email: string): boolean {
  return isAuthorizedAdminEmail(email);
}

/**
 * Loads active admin credentials from Supabase admin_credentials (if updated via OTP reset),
 * falling back to server-only env vars ADMIN_EMAILS & ADMIN_PIN_HASH.
 * Always locks access exclusively to the 2 authorized Gmail accounts.
 */
export async function loadEffectiveAdminCredentials(): Promise<EffectiveAdminCredentials | null> {
  const supabase = getSupabaseAdminClient();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('admin_credentials')
        .select('admin_emails, pin_hash, token_version')
        .eq('id', 'primary')
        .maybeSingle();

      if (
        !error &&
        data &&
        typeof data.pin_hash === 'string' &&
        data.pin_hash.startsWith('scrypt:')
      ) {
        return {
          adminEmails: [...LOCKED_ADMIN_EMAILS],
          pinHash: data.pin_hash.trim(),
          tokenVersion: Number(data.token_version) || 1,
        };
      }
    } catch {}
  }

  // Local fallback file (for local dev or when Supabase service_role isn't configured yet)
  const local = readLocalAdminState().credentials;
  if (
    local &&
    typeof local.pinHash === 'string' &&
    local.pinHash.startsWith('scrypt:')
  ) {
    return {
      adminEmails: [...LOCKED_ADMIN_EMAILS],
      pinHash: local.pinHash,
      tokenVersion: local.tokenVersion || 1,
    };
  }

  // Fallback to server-only env vars
  const envHash = (process.env.ADMIN_PIN_HASH || '').trim();
  if (envHash.startsWith('scrypt:')) {
    return {
      adminEmails: [...LOCKED_ADMIN_EMAILS],
      pinHash: envHash,
      tokenVersion: 1,
    };
  }

  return null;
}

export async function saveUpdatedAdminCredentials(update: {
  adminEmails: string[];
  pinHash: string;
}): Promise<EffectiveAdminCredentials> {
  const current = await loadEffectiveAdminCredentials();
  const nextVersion = (current?.tokenVersion || 1) + 1;
  const filtered = Array.from(
    new Set(
      update.adminEmails
        .map((e) => e.trim().toLowerCase())
        .filter((e) => LOCKED_ADMIN_EMAIL_SET.has(e))
    )
  );
  const nextCreds: EffectiveAdminCredentials = {
    adminEmails: filtered.length > 0 ? [...LOCKED_ADMIN_EMAILS] : [...LOCKED_ADMIN_EMAILS],
    pinHash: update.pinHash,
    tokenVersion: nextVersion,
  };

  const supabase = getSupabaseAdminClient();
  if (supabase) {
    const { error } = await supabase.from('admin_credentials').upsert({
      id: 'primary',
      admin_emails: nextCreds.adminEmails,
      pin_hash: nextCreds.pinHash,
      token_version: nextCreds.tokenVersion,
      updated_at: new Date().toISOString(),
    });
    if (error) {
      console.warn('Supabase admin_credentials upsert error');
    }
  }

  const localState = readLocalAdminState();
  localState.credentials = nextCreds;
  writeLocalAdminState(localState);

  return nextCreds;
}

/**
 * Generates a cryptographically random 6-digit single-use OTP, hashes it with scrypt,
 * invalidates prior unused OTPs, and stores only the hash.
 */
export async function createAndStoreAdminOtp(
  purpose: 'PIN' | 'EMAIL' | 'BOTH'
): Promise<{ otp: string; expiresAt: string }> {
  const otp = String(crypto.randomInt(100000, 1000000));
  const id = crypto.randomBytes(12).toString('hex');
  const otpHash = hashSecretWithScrypt(otp);
  const expiresAt = new Date(Date.now() + OTP_TTL_MS).toISOString();
  const createdAt = new Date().toISOString();

  const record: StoredOtpRecord = {
    id,
    purpose,
    otpHash,
    expiresAt,
    attempts: 0,
    used: false,
    createdAt,
  };

  const supabase = getSupabaseAdminClient();
  if (supabase) {
    try {
      // Invalidate any previously active unused OTPs
      await supabase.from('admin_otps').update({ used: true }).eq('used', false);
      await supabase.from('admin_otps').insert({
        id: record.id,
        purpose: record.purpose,
        otp_hash: record.otpHash,
        expires_at: record.expiresAt,
        attempts: 0,
        used: false,
        created_at: record.createdAt,
      });
    } catch {
      console.warn('Supabase admin_otps insert fallback');
    }
  }

  const localState = readLocalAdminState();
  localState.latestOtp = record;
  writeLocalAdminState(localState);

  return { otp, expiresAt };
}

/**
 * Verifies a 6-digit OTP against the latest unused, non-expired OTP hash.
 * Enforces single-use and locks out after MAX_OTP_ATTEMPTS failed guesses.
 */
export async function verifyAndConsumeAdminOtp(
  candidateOtp: string
): Promise<{ valid: boolean; reason?: string }> {
  const cleanOtp = candidateOtp.replace(/\D/g, '');
  if (cleanOtp.length !== 6) {
    return { valid: false, reason: 'Please enter a valid 6-digit OTP.' };
  }

  const now = Date.now();
  const supabase = getSupabaseAdminClient();

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('admin_otps')
        .select('*')
        .eq('used', false)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!error && data) {
        const expMs = new Date(String(data.expires_at)).getTime();
        const attempts = Number(data.attempts) || 0;

        if (expMs <= now) {
          await supabase.from('admin_otps').update({ used: true }).eq('id', data.id);
          return { valid: false, reason: 'OTP has expired. Please request a new OTP.' };
        }
        if (attempts >= MAX_OTP_ATTEMPTS) {
          await supabase.from('admin_otps').update({ used: true }).eq('id', data.id);
          return {
            valid: false,
            reason: 'Too many invalid OTP attempts. Please request a new OTP.',
          };
        }

        const matched = verifyScryptHash(cleanOtp, String(data.otp_hash || ''));
        if (!matched) {
          const nextAttempts = attempts + 1;
          await supabase
            .from('admin_otps')
            .update({
              attempts: nextAttempts,
              used: nextAttempts >= MAX_OTP_ATTEMPTS,
            })
            .eq('id', data.id);
          return { valid: false, reason: 'Invalid OTP code. Please check your email and try again.' };
        }

        // Single-use: consume OTP immediately
        await supabase.from('admin_otps').update({ used: true }).eq('id', data.id);
        const localState = readLocalAdminState();
        if (localState.latestOtp) {
          localState.latestOtp.used = true;
          writeLocalAdminState(localState);
        }
        return { valid: true };
      }
    } catch {}
  }

  // Fallback to local state file
  const localState = readLocalAdminState();
  const rec = localState.latestOtp;
  if (!rec || rec.used) {
    return { valid: false, reason: 'No active OTP found. Please request a new OTP first.' };
  }

  if (new Date(rec.expiresAt).getTime() <= now) {
    rec.used = true;
    writeLocalAdminState(localState);
    return { valid: false, reason: 'OTP has expired. Please request a new OTP.' };
  }

  if (rec.attempts >= MAX_OTP_ATTEMPTS) {
    rec.used = true;
    writeLocalAdminState(localState);
    return { valid: false, reason: 'Too many invalid OTP attempts. Please request a new OTP.' };
  }

  const matched = verifyScryptHash(cleanOtp, rec.otpHash);
  if (!matched) {
    rec.attempts += 1;
    if (rec.attempts >= MAX_OTP_ATTEMPTS) rec.used = true;
    writeLocalAdminState(localState);
    return { valid: false, reason: 'Invalid OTP code. Please check your email and try again.' };
  }

  rec.used = true;
  writeLocalAdminState(localState);
  return { valid: true };
}

export async function isAdminAuthConfigured(): Promise<boolean> {
  const secret = (process.env.ADMIN_SESSION_SECRET || '').trim();
  if (secret.length < 32) return false;
  const creds = await loadEffectiveAdminCredentials();
  return Boolean(creds && creds.adminEmails.length > 0 && creds.pinHash.startsWith('scrypt:'));
}

export interface AdminSessionPayload {
  email: string;
  role: 'admin';
  tv?: number;
  uaHash?: string;
  mfa?: boolean;
  iat: number;
  exp: number;
  jti: string;
}

export function computeUserAgentHash(requestOrUa: NextRequest | string | null | undefined): string {
  const raw =
    typeof requestOrUa === 'string'
      ? requestOrUa
      : requestOrUa
        ? requestOrUa.headers.get('user-agent') || ''
        : '';
  const normalized = raw.trim().toLowerCase().slice(0, 300);
  if (!normalized) return 'unknown';
  return crypto.createHash('sha256').update(normalized).digest('hex').slice(0, 16);
}

export function describeDeviceFromUa(ua: string | null | undefined): string {
  const s = (ua || '').trim();
  if (!s) return 'Unknown Client';
  let browser = 'Browser';
  if (/Edg\//i.test(s)) browser = 'Edge';
  else if (/Chrome\//i.test(s) && !/Chromium/i.test(s)) browser = 'Chrome';
  else if (/Firefox\//i.test(s)) browser = 'Firefox';
  else if (/Safari\//i.test(s) && !/Chrome/i.test(s)) browser = 'Safari';
  else if (/curl/i.test(s)) browser = 'cURL';

  let osName = 'Desktop';
  if (/iPhone/i.test(s)) osName = 'iPhone';
  else if (/iPad/i.test(s)) osName = 'iPad';
  else if (/Android/i.test(s)) osName = 'Android';
  else if (/Windows/i.test(s)) osName = 'Windows';
  else if (/Mac OS X/i.test(s)) osName = 'macOS';
  else if (/Linux/i.test(s)) osName = 'Linux';

  return `${browser} • ${osName}`;
}

function getSessionSecret(): string | null {
  const secret = (process.env.ADMIN_SESSION_SECRET || '').trim();
  return secret.length >= 32 ? secret : null;
}

export function createAdminSessionToken(
  email: string,
  tokenVersion = 1,
  options?: { uaHash?: string; mfa?: boolean }
): string | null {
  const secret = getSessionSecret();
  if (!secret) return null;

  const nowSec = Math.floor(Date.now() / 1000);
  const payload: AdminSessionPayload = {
    email: email.trim().toLowerCase(),
    role: 'admin',
    tv: tokenVersion,
    uaHash: options?.uaHash,
    mfa: Boolean(options?.mfa),
    iat: nowSec,
    exp: nowSec + SESSION_TTL_SECONDS,
    jti: crypto.randomBytes(16).toString('hex'),
  };

  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sigB64 = crypto
    .createHmac('sha256', secret)
    .update(payloadB64)
    .digest('base64url');

  return `${payloadB64}.${sigB64}`;
}

export function verifyAdminTokenString(
  token: string | undefined,
  expectedUaHash?: string
): AdminSessionPayload | null {
  if (!token) return null;
  const secret = getSessionSecret();
  if (!secret) return null;

  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;

  const expectedSigB64 = crypto
    .createHmac('sha256', secret)
    .update(payloadB64)
    .digest('base64url');

  const sigBuf = Buffer.from(sigB64, 'utf8');
  const expBuf = Buffer.from(expectedSigB64, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8')
    ) as AdminSessionPayload;
    const nowSec = Math.floor(Date.now() / 1000);

    if (
      !parsed ||
      parsed.role !== 'admin' ||
      typeof parsed.email !== 'string' ||
      typeof parsed.exp !== 'number' ||
      typeof parsed.jti !== 'string' ||
      parsed.exp <= nowSec
    ) {
      return null;
    }

    // Bind session to User-Agent fingerprint when present
    if (
      expectedUaHash &&
      parsed.uaHash &&
      parsed.uaHash !== 'unknown' &&
      expectedUaHash !== 'unknown' &&
      parsed.uaHash !== expectedUaHash
    ) {
      return null;
    }

    // Purge expired entries from revocation map lazily
    const revokedExp = revokedJtis.get(parsed.jti);
    if (revokedExp !== undefined) {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}

export function verifyAdminSession(request: NextRequest): AdminSessionPayload | null {
  const cookieVal = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
  const uaHash = computeUserAgentHash(request);
  return verifyAdminTokenString(cookieVal, uaHash);
}

export function revokeAdminSession(request: NextRequest): void {
  const cookieVal = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
  const session = verifyAdminTokenString(cookieVal);
  if (session) {
    revokedJtis.set(session.jti, session.exp);
    const nowSec = Math.floor(Date.now() / 1000);
    for (const [jti, exp] of revokedJtis.entries()) {
      if (exp <= nowSec) revokedJtis.delete(jti);
    }
  }
}

export function setAdminSessionCookie(response: NextResponse, token: string): void {
  response.cookies.set({
    name: ADMIN_COOKIE_NAME,
    value: token,
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  });
}

export function clearAdminSessionCookie(response: NextResponse): void {
  response.cookies.set({
    name: ADMIN_COOKIE_NAME,
    value: '',
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: 0,
  });
}

/**
 * Cryptographically random, human-readable Order ID (e.g. #AS-7K4M9X2P).
 * Eliminates sequential enumeration.
 */
export function generateSecureOrderId(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(8);
  let suffix = '';
  for (let i = 0; i < 8; i++) {
    suffix += alphabet[bytes[i] % alphabet.length];
  }
  const ym = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
  })
    .format(new Date())
    .replace('-', '');
  return `#AS-${ym}-${suffix}`;
}

/**
 * Strips HTML brackets and control characters to mitigate XSS / injection.
 */
export function sanitizeText(val: unknown, maxLen = 200): string {
  if (typeof val !== 'string') return '';
  return val
    .replace(/\r?\n+/g, ' ')
    .replace(/[<>]/g, '')
    .replace(/[\u0000-\u001F\u007F-\u009F]/g, '')
    .trim()
    .slice(0, maxLen);
}

/**
 * Normalizes a 10-digit Indian mobile number; returns null if invalid.
 */
export function normalizeIndianPhone(val: unknown): string | null {
  if (typeof val !== 'string') return null;
  let digits = val.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }
  return /^[6-9]\d{9}$/.test(digits) ? digits : null;
}

/**
 * Validates product image URLs (blocks javascript:, data:text/html, SVG data URLs, plain http).
 */
export function isSafeImageUrl(url: unknown): boolean {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 4_000_000) return false;
  if (trimmed.startsWith('/ayurswift-')) return true;
  if (/^\/api\/product-image\/[a-zA-Z0-9._-]{8,140}$/.test(trimmed)) return true;
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Optional Cloudflare Turnstile verification (active automatically when TURNSTILE_SECRET_KEY is set).
 */
export async function verifyTurnstileIfConfigured(
  token: unknown,
  ip: string
): Promise<boolean> {
  const secret = (process.env.TURNSTILE_SECRET_KEY || '').trim();
  if (!secret) return true;
  if (typeof token !== 'string' || !token.trim()) return false;

  try {
    const formData = new URLSearchParams();
    formData.set('secret', secret);
    formData.set('response', token.trim());
    formData.set('remoteip', ip);

    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: formData,
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { success?: boolean };
    return Boolean(data.success);
  } catch {
    return false;
  }
}

/**
 * Structured audit logging for important security events (never logs secrets or full PII).
 */
export function logSecurityEvent(
  event: string,
  meta: Record<string, string | number | boolean | undefined>
): void {
  const entry = {
    tag: 'SECURITY_AUDIT',
    timestamp: new Date().toISOString(),
    event,
    ...meta,
  };
  console.info(JSON.stringify(entry));
}

// ---------------------------------------------------------------------------
// Signed Privacy Policy & Essential Cookie Consent (India DPDP Act + Bot Gate)
// ---------------------------------------------------------------------------

export const CONSENT_COOKIE_NAME = 'ayurswift_consent';
export const CONSENT_VERSION = '2026-11-v1';
export const CONSENT_TTL_SECONDS = 180 * 24 * 60 * 60; // 180 days

function deriveScopedSecret(scope: string): string | null {
  const base = getSessionSecret();
  if (base) {
    return crypto.createHmac('sha256', base).update(scope).digest('hex');
  }
  if (process.env.NODE_ENV !== 'production') {
    return crypto.createHash('sha256').update(`dev-only:${scope}`).digest('hex');
  }
  return null;
}

export function createSignedConsentToken(): string | null {
  const secret = deriveScopedSecret('ayurswift-consent-v1');
  if (!secret) return null;

  const nowSec = Math.floor(Date.now() / 1000);
  const payload = {
    v: CONSENT_VERSION,
    iat: nowSec,
    exp: nowSec + CONSENT_TTL_SECONDS,
    jti: crypto.randomBytes(12).toString('hex'),
  };

  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sigB64 = crypto
    .createHmac('sha256', secret)
    .update(payloadB64)
    .digest('base64url');

  return `${payloadB64}.${sigB64}`;
}

export function verifyConsentCookie(request: NextRequest): boolean {
  const token = request.cookies.get(CONSENT_COOKIE_NAME)?.value;
  if (!token) return false;
  const secret = deriveScopedSecret('ayurswift-consent-v1');
  if (!secret) return false;

  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return false;

  const expectedSigB64 = crypto
    .createHmac('sha256', secret)
    .update(payloadB64)
    .digest('base64url');

  const sigBuf = Buffer.from(sigB64, 'utf8');
  const expBuf = Buffer.from(expectedSigB64, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return false;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8')
    ) as { v?: string; exp?: number };
    const nowSec = Math.floor(Date.now() / 1000);
    return parsed?.v === CONSENT_VERSION && typeof parsed.exp === 'number' && parsed.exp > nowSec;
  } catch {
    return false;
  }
}

export function setConsentCookie(response: NextResponse, token: string): void {
  response.cookies.set({
    name: CONSENT_COOKIE_NAME,
    value: token,
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: CONSENT_TTL_SECONDS,
  });
}

// ---------------------------------------------------------------------------
// Invisible Anti-Bot Checkout Handshake (Signed Nonce + Micro-PoW + Min Timing)
// ---------------------------------------------------------------------------

export const CHECKOUT_GUARD_DIFFICULTY_HEX_ZEROS = 3; // 12 bits (~4,096 hashes = ~25ms on phone, kills script floods)
const CHECKOUT_GUARD_TTL_MS = 10 * 60 * 1000; // 10 minutes
const CHECKOUT_GUARD_MIN_AGE_MS = 1200; // 1.2s minimum human interaction time

const spentGuardJtis = new Map<string, number>();
const MAX_SPENT_GUARD_JTIS = 10_000;

export interface CheckoutGuardChallenge {
  guardToken: string;
  nonce: string;
  difficultyHexZeros: number;
  expiresAt: number;
}

export function createCheckoutGuardChallenge(): CheckoutGuardChallenge | null {
  const secret = deriveScopedSecret('ayurswift-checkout-guard-v1');
  if (!secret) return null;

  const nowMs = Date.now();
  const nonce = crypto.randomBytes(16).toString('hex');
  const jti = crypto.randomBytes(12).toString('hex');
  const exp = nowMs + CHECKOUT_GUARD_TTL_MS;

  const payload = {
    n: nonce,
    j: jti,
    iat: nowMs,
    exp,
    d: CHECKOUT_GUARD_DIFFICULTY_HEX_ZEROS,
  };

  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sigB64 = crypto
    .createHmac('sha256', secret)
    .update(payloadB64)
    .digest('base64url');

  return {
    guardToken: `${payloadB64}.${sigB64}`,
    nonce,
    difficultyHexZeros: CHECKOUT_GUARD_DIFFICULTY_HEX_ZEROS,
    expiresAt: exp,
  };
}

export function verifyAndConsumeCheckoutGuard(
  guardToken: unknown,
  solution: unknown
): { ok: boolean; reason?: string } {
  if (typeof guardToken !== 'string' || typeof solution !== 'string') {
    return { ok: false, reason: 'Security verification missing. Please refresh your cart and try again.' };
  }

  const cleanSol = solution.trim();
  if (!cleanSol || cleanSol.length > 64) {
    return { ok: false, reason: 'Invalid checkout security proof.' };
  }

  const secret = deriveScopedSecret('ayurswift-checkout-guard-v1');
  if (!secret) {
    return { ok: false, reason: 'Security verification temporarily unavailable.' };
  }

  const parts = guardToken.trim().split('.');
  if (parts.length !== 2) {
    return { ok: false, reason: 'Invalid checkout verification token.' };
  }
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) {
    return { ok: false, reason: 'Invalid checkout verification token.' };
  }

  const expectedSigB64 = crypto
    .createHmac('sha256', secret)
    .update(payloadB64)
    .digest('base64url');

  const sigBuf = Buffer.from(sigB64, 'utf8');
  const expBuf = Buffer.from(expectedSigB64, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return { ok: false, reason: 'Checkout verification signature mismatch.' };
  }

  let parsed: { n?: string; j?: string; iat?: number; exp?: number; d?: number };
  try {
    parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
  } catch {
    return { ok: false, reason: 'Malformed checkout verification token.' };
  }

  const nowMs = Date.now();
  if (
    !parsed ||
    typeof parsed.n !== 'string' ||
    typeof parsed.j !== 'string' ||
    typeof parsed.iat !== 'number' ||
    typeof parsed.exp !== 'number' ||
    typeof parsed.d !== 'number'
  ) {
    return { ok: false, reason: 'Invalid checkout verification payload.' };
  }

  if (parsed.exp <= nowMs) {
    return { ok: false, reason: 'Checkout session timed out. Please tap Place Order again.' };
  }

  if (nowMs - parsed.iat < CHECKOUT_GUARD_MIN_AGE_MS) {
    return { ok: false, reason: 'Please wait a moment and tap Place Order again.' };
  }

  // Single-use replay protection
  if (spentGuardJtis.has(parsed.j)) {
    return { ok: false, reason: 'This checkout verification was already used. Please retry.' };
  }

  const requiredPrefix = '0'.repeat(Math.max(1, Math.min(6, parsed.d)));
  const digestHex = crypto
    .createHash('sha256')
    .update(`${parsed.n}:${cleanSol}`)
    .digest('hex');

  if (!digestHex.startsWith(requiredPrefix)) {
    return { ok: false, reason: 'Automated checkout verification failed. Please retry.' };
  }

  // Prune & mark single-use JTI as spent
  if (spentGuardJtis.size >= MAX_SPENT_GUARD_JTIS) {
    for (const [k, exp] of spentGuardJtis.entries()) {
      if (exp <= nowMs) spentGuardJtis.delete(k);
    }
    if (spentGuardJtis.size >= MAX_SPENT_GUARD_JTIS) {
      spentGuardJtis.clear();
    }
  }
  spentGuardJtis.set(parsed.j, parsed.exp);

  return { ok: true };
}

/**
 * Rejects oversized JSON payloads before parsing to shield against body-flood DoS attacks.
 */
export function isRequestBodyTooLarge(request: NextRequest, maxBytes: number): boolean {
  const lenHeader = request.headers.get('content-length');
  if (!lenHeader) return false;
  const parsed = Number(lenHeader);
  return Number.isFinite(parsed) && parsed > maxBytes;
}

// ---------------------------------------------------------------------------
// Zero-Fee FamApp / Android Notification Webhook Authentication
// ---------------------------------------------------------------------------

export function getUpiWebhookSecret(): string | null {
  const explicit = (process.env.UPI_WEBHOOK_SECRET || '').trim();
  if (explicit.length >= 16) return explicit;
  const derived = deriveScopedSecret('ayurswift-famapp-webhook-v1');
  return derived ? derived.slice(0, 32) : null;
}

export function verifyUpiWebhookSecret(candidate: unknown): boolean {
  if (typeof candidate !== 'string') return false;
  const clean = candidate.trim();
  const expected = getUpiWebhookSecret();
  if (!clean || !expected || clean.length !== expected.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(clean, 'utf8'), Buffer.from(expected, 'utf8'));
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Enterprise Quick-Commerce Security: AES-256-GCM Vault, Distributed Session
// Revocation, Step-Up Re-Authentication & Persistent Admin Audit Trail
// ---------------------------------------------------------------------------

export interface StoredPasskeyCredential {
  id: string;
  email: string;
  label: string;
  publicKeyJwk: string;
  alg: number;
  signCount: number;
  transports?: string[];
  createdAt: string;
  lastUsedAt?: string;
}

export interface AdminSecurityVault {
  mfaEnabled: boolean;
  pendingTotpSecretEnc?: string;
  totpSecretEnc?: string;
  backupCodeHashes: string[];
  passkeys: StoredPasskeyCredential[];
  minTokenVersion: number;
  revokedJtis: Record<string, number>;
  knownDeviceHashes: string[];
  updatedAt: string;
}

export interface AdminAuditLogEntry {
  id: string;
  ts: string;
  category: 'AUTH' | 'SECURITY' | 'SETTINGS' | 'CATALOG' | 'ORDERS';
  severity: 'info' | 'warn' | 'critical';
  action: string;
  actorEmail: string;
  ip: string;
  device: string;
  summary: string;
}

const DEFAULT_VAULT: AdminSecurityVault = {
  mfaEnabled: false,
  backupCodeHashes: [],
  passkeys: [],
  minTokenVersion: 1,
  revokedJtis: {},
  knownDeviceHashes: [],
  updatedAt: '',
};

const VAULT_ROW_ID = 'admin_security_vault';
const AUDIT_ROW_ID = 'admin_audit_trail';
const MAX_AUDIT_ENTRIES = 150;

let cachedVault: { data: AdminSecurityVault; expiresAt: number } | null = null;
const VAULT_CACHE_TTL_MS = 3_000;

function getVaultFilePath(): string {
  return path.join(os.tmpdir(), 'ayurswift_admin_vault_v1.json');
}

function getAuditFilePath(): string {
  return path.join(os.tmpdir(), 'ayurswift_admin_audit_v1.json');
}

function deriveAesVaultKey(): Buffer | null {
  const base = getSessionSecret();
  if (base) {
    return crypto.createHmac('sha256', base).update('ayurswift-vault-aes256-v1').digest();
  }
  if (process.env.NODE_ENV !== 'production') {
    return crypto.createHash('sha256').update('dev-only-aes-vault-key').digest();
  }
  return null;
}

export function encryptVaultSecret(plainText: string): string | null {
  const key = deriveAesVaultKey();
  if (!key || !plainText) return null;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const enc = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `aes256gcm:${iv.toString('hex')}:${tag.toString('hex')}:${enc.toString('hex')}`;
}

export function decryptVaultSecret(encrypted: string | undefined): string | null {
  if (!encrypted) return null;
  const key = deriveAesVaultKey();
  if (!key) return null;
  const parts = encrypted.split(':');
  if (parts.length !== 4 || parts[0] !== 'aes256gcm') return null;
  try {
    const [, ivHex, tagHex, dataHex] = parts;
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      key,
      Buffer.from(ivHex, 'hex')
    );
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const dec = Buffer.concat([
      decipher.update(Buffer.from(dataHex, 'hex')),
      decipher.final(),
    ]);
    return dec.toString('utf8');
  } catch {
    return null;
  }
}

function normalizeVault(raw?: Partial<AdminSecurityVault> | null): AdminSecurityVault {
  const nowSec = Math.floor(Date.now() / 1000);
  const revoked: Record<string, number> = {};
  if (raw?.revokedJtis && typeof raw.revokedJtis === 'object') {
    for (const [k, exp] of Object.entries(raw.revokedJtis)) {
      if (typeof exp === 'number' && exp > nowSec) revoked[k] = exp;
    }
  }
  const passkeys: StoredPasskeyCredential[] = [];
  const seenPasskeyIds = new Set<string>();
  if (Array.isArray(raw?.passkeys)) {
    for (const p of raw.passkeys) {
      if (
        p &&
        typeof p.id === 'string' &&
        p.id.length >= 12 &&
        !seenPasskeyIds.has(p.id) &&
        typeof p.email === 'string' &&
        LOCKED_ADMIN_EMAIL_SET.has(p.email.trim().toLowerCase()) &&
        typeof p.publicKeyJwk === 'string' &&
        typeof p.alg === 'number'
      ) {
        seenPasskeyIds.add(p.id);
        passkeys.push({
          id: p.id,
          email: p.email.trim().toLowerCase(),
          label: sanitizeText(p.label || 'Biometric Passkey', 60) || 'Biometric Passkey',
          publicKeyJwk: p.publicKeyJwk,
          alg: p.alg,
          signCount: Math.max(0, Number(p.signCount) || 0),
          transports: Array.isArray(p.transports)
            ? p.transports.filter((t): t is string => typeof t === 'string').slice(0, 6)
            : undefined,
          createdAt: typeof p.createdAt === 'string' ? p.createdAt : new Date().toISOString(),
          lastUsedAt: typeof p.lastUsedAt === 'string' ? p.lastUsedAt : undefined,
        });
      }
      if (passkeys.length >= 20) break;
    }
  }
  return {
    mfaEnabled: Boolean(raw?.mfaEnabled && raw?.totpSecretEnc),
    pendingTotpSecretEnc:
      typeof raw?.pendingTotpSecretEnc === 'string' ? raw.pendingTotpSecretEnc : undefined,
    totpSecretEnc: typeof raw?.totpSecretEnc === 'string' ? raw.totpSecretEnc : undefined,
    backupCodeHashes: Array.isArray(raw?.backupCodeHashes)
      ? raw.backupCodeHashes.filter((h): h is string => typeof h === 'string')
      : [],
    passkeys,
    minTokenVersion: Math.max(1, Number(raw?.minTokenVersion) || 1),
    revokedJtis: revoked,
    knownDeviceHashes: Array.isArray(raw?.knownDeviceHashes)
      ? raw.knownDeviceHashes.filter((d): d is string => typeof d === 'string').slice(-30)
      : [],
    updatedAt: typeof raw?.updatedAt === 'string' ? raw.updatedAt : '',
  };
}

export function invalidateVaultCache(): void {
  cachedVault = null;
}

export async function loadAdminSecurityVault(bypassCache = false): Promise<AdminSecurityVault> {
  const now = Date.now();
  if (!bypassCache && cachedVault && cachedVault.expiresAt > now) {
    return cachedVault.data;
  }

  const supabase = getSupabaseAdminClient();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('store_settings')
        .select('config')
        .eq('id', VAULT_ROW_ID)
        .maybeSingle();

      if (!error && data?.config && typeof data.config === 'object') {
        const normalized = normalizeVault(data.config as Partial<AdminSecurityVault>);
        cachedVault = { data: normalized, expiresAt: now + VAULT_CACHE_TTL_MS };
        return normalized;
      }
    } catch {}
  }

  try {
    const filePath = getVaultFilePath();
    if (fs.existsSync(filePath)) {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8')) as Partial<AdminSecurityVault>;
      const normalized = normalizeVault(parsed);
      cachedVault = { data: normalized, expiresAt: now + VAULT_CACHE_TTL_MS };
      return normalized;
    }
  } catch {}

  return { ...DEFAULT_VAULT };
}

export async function saveAdminSecurityVault(vault: AdminSecurityVault): Promise<AdminSecurityVault> {
  const clean = normalizeVault({
    ...vault,
    updatedAt: new Date().toISOString(),
  });
  cachedVault = { data: clean, expiresAt: Date.now() + VAULT_CACHE_TTL_MS };

  const supabase = getSupabaseAdminClient();
  if (supabase) {
    try {
      await supabase.from('store_settings').upsert({
        id: VAULT_ROW_ID,
        config: clean,
        updated_at: clean.updatedAt,
      });
    } catch {}
  }

  try {
    fs.writeFileSync(getVaultFilePath(), JSON.stringify(clean, null, 2), 'utf-8');
  } catch {}

  return clean;
}

/**
 * Enterprise distributed session check:
 * 1) Verifies signed HMAC cookie + User-Agent binding
 * 2) Checks distributed `revokedJtis` & `minTokenVersion` in Supabase vault
 * 3) Checks active `tokenVersion` on credentials (immediately kills tokens after PIN/email reset)
 */
export async function verifyAdminSessionStrict(
  request: NextRequest
): Promise<AdminSessionPayload | null> {
  const session = verifyAdminSession(request);
  if (!session) return null;

  const [vault, creds] = await Promise.all([
    loadAdminSecurityVault(),
    loadEffectiveAdminCredentials(),
  ]);

  if (vault.revokedJtis[session.jti] !== undefined) {
    return null;
  }

  const effectiveMinTv = Math.max(vault.minTokenVersion || 1, creds?.tokenVersion || 1);
  if ((session.tv || 1) < effectiveMinTv) {
    return null;
  }

  return session;
}

export async function revokeAdminSessionDistributed(request: NextRequest): Promise<void> {
  revokeAdminSession(request);
  const cookieVal = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
  const session = verifyAdminTokenString(cookieVal);
  if (!session) return;

  const vault = await loadAdminSecurityVault(true);
  vault.revokedJtis[session.jti] = session.exp;
  await saveAdminSecurityVault(vault);
}

export async function revokeAllAdminSessions(): Promise<number> {
  const [vault, creds] = await Promise.all([
    loadAdminSecurityVault(true),
    loadEffectiveAdminCredentials(),
  ]);
  const nextMinTv = Math.max(vault.minTokenVersion || 1, creds?.tokenVersion || 1) + 1;
  vault.minTokenVersion = nextMinTv;
  vault.revokedJtis = {};
  await saveAdminSecurityVault(vault);
  return nextMinTv;
}

export function createAdminStepUpToken(sessionJti: string, uaHash: string): string | null {
  const secret = deriveScopedSecret('ayurswift-admin-stepup-v1');
  if (!secret || !sessionJti) return null;
  const nowSec = Math.floor(Date.now() / 1000);
  const payload = {
    jti: sessionJti,
    uaHash,
    iat: nowSec,
    exp: nowSec + STEPUP_TTL_SECONDS,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sigB64 = crypto
    .createHmac('sha256', secret)
    .update(payloadB64)
    .digest('base64url');
  return `${payloadB64}.${sigB64}`;
}

export function verifyAdminStepUpCookie(
  request: NextRequest,
  session: AdminSessionPayload
): boolean {
  const token = request.cookies.get(ADMIN_STEPUP_COOKIE_NAME)?.value;
  const secret = deriveScopedSecret('ayurswift-admin-stepup-v1');
  if (!token || !secret) return false;

  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return false;

  const expectedSigB64 = crypto
    .createHmac('sha256', secret)
    .update(payloadB64)
    .digest('base64url');

  const sigBuf = Buffer.from(sigB64, 'utf8');
  const expBuf = Buffer.from(expectedSigB64, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return false;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8')
    ) as { jti?: string; uaHash?: string; exp?: number };
    const nowSec = Math.floor(Date.now() / 1000);
    const currentUa = computeUserAgentHash(request);

    return Boolean(
      parsed &&
        parsed.jti === session.jti &&
        typeof parsed.exp === 'number' &&
        parsed.exp > nowSec &&
        (!parsed.uaHash || parsed.uaHash === 'unknown' || parsed.uaHash === currentUa)
    );
  } catch {
    return false;
  }
}

export function setAdminStepUpCookie(response: NextResponse, token: string): void {
  response.cookies.set({
    name: ADMIN_STEPUP_COOKIE_NAME,
    value: token,
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: STEPUP_TTL_SECONDS,
  });
}

export function clearAdminStepUpCookie(response: NextResponse): void {
  response.cookies.set({
    name: ADMIN_STEPUP_COOKIE_NAME,
    value: '',
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: 0,
  });
}

export async function recordAdminAuditEvent(params: {
  request?: NextRequest;
  actorEmail?: string;
  category: AdminAuditLogEntry['category'];
  severity: AdminAuditLogEntry['severity'];
  action: string;
  summary: string;
}): Promise<void> {
  const ip = params.request ? maskIpForLog(getTrustedClientIp(params.request)) : 'server';
  const device = params.request
    ? describeDeviceFromUa(params.request.headers.get('user-agent'))
    : 'Server';

  const entry: AdminAuditLogEntry = {
    id: crypto.randomBytes(6).toString('hex'),
    ts: new Date().toISOString(),
    category: params.category,
    severity: params.severity,
    action: sanitizeText(params.action, 60),
    actorEmail: sanitizeText(params.actorEmail || 'system', 120).toLowerCase(),
    ip,
    device,
    summary: sanitizeText(params.summary, 240),
  };

  logSecurityEvent(`audit_${entry.action.toLowerCase()}`, {
    category: entry.category,
    severity: entry.severity,
    ip: entry.ip,
    device: entry.device,
  });

  const supabase = getSupabaseAdminClient();
  let existingLogs: AdminAuditLogEntry[] = [];

  if (supabase) {
    try {
      const { data } = await supabase
        .from('store_settings')
        .select('config')
        .eq('id', AUDIT_ROW_ID)
        .maybeSingle();
      if (data?.config && Array.isArray((data.config as { logs?: unknown }).logs)) {
        existingLogs = (data.config as { logs: AdminAuditLogEntry[] }).logs;
      }
      const nextLogs = [entry, ...existingLogs].slice(0, MAX_AUDIT_ENTRIES);
      await supabase.from('store_settings').upsert({
        id: AUDIT_ROW_ID,
        config: { logs: nextLogs },
        updated_at: entry.ts,
      });
      return;
    } catch {}
  }

  try {
    const filePath = getAuditFilePath();
    if (fs.existsSync(filePath)) {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8')) as { logs?: AdminAuditLogEntry[] };
      if (Array.isArray(parsed?.logs)) existingLogs = parsed.logs;
    }
    const nextLogs = [entry, ...existingLogs].slice(0, MAX_AUDIT_ENTRIES);
    fs.writeFileSync(filePath, JSON.stringify({ logs: nextLogs }, null, 2), 'utf-8');
  } catch {}
}

export async function getAdminAuditLogs(limit = 60): Promise<AdminAuditLogEntry[]> {
  const cap = Math.min(MAX_AUDIT_ENTRIES, Math.max(1, limit));
  const supabase = getSupabaseAdminClient();

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('store_settings')
        .select('config')
        .eq('id', AUDIT_ROW_ID)
        .maybeSingle();
      if (!error && data?.config && Array.isArray((data.config as { logs?: unknown }).logs)) {
        return ((data.config as { logs: AdminAuditLogEntry[] }).logs || []).slice(0, cap);
      }
    } catch {}
  }

  try {
    const filePath = getAuditFilePath();
    if (fs.existsSync(filePath)) {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8')) as { logs?: AdminAuditLogEntry[] };
      if (Array.isArray(parsed?.logs)) return parsed.logs.slice(0, cap);
    }
  } catch {}

  return [];
}
