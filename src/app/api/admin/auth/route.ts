import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { normalizeBackupCode, verifyTotpCode } from '@/lib/totp';
import {
  checkRateLimit,
  clearAdminSessionCookie,
  clearAdminStepUpCookie,
  computeUserAgentHash,
  createAdminSessionToken,
  decryptVaultSecret,
  describeDeviceFromUa,
  getAllowedRecoveryEmails,
  getTrustedClientIp,
  isAdminAuthConfigured,
  isAuthorizedAdminEmail,
  loadAdminSecurityVault,
  loadEffectiveAdminCredentials,
  logSecurityEvent,
  maskIpForLog,
  recordAdminAuditEvent,
  resetRateLimitBuckets,
  revokeAdminSessionDistributed,
  sanitizeText,
  saveAdminSecurityVault,
  setAdminSessionCookie,
  verifyAdminSessionStrict,
  verifyAdminStepUpCookie,
  verifySameOrigin,
  verifyScryptHash,
} from '@/lib/serverSecurity';
import { sendAdminSecurityAlert } from '@/lib/serverEmail';

const LOGIN_WINDOW_MS = 5 * 60 * 1000; // 5-minute rolling brute-force shield

/**
 * GET /api/admin/auth
 * Returns strict server-verified admin session status (distributed tokenVersion + revocation + UA binding).
 */
export async function GET(request: NextRequest) {
  const [session, vault] = await Promise.all([
    verifyAdminSessionStrict(request),
    loadAdminSecurityVault(),
  ]);

  if (!session) {
    const res = NextResponse.json({
      authenticated: false,
      configured: await isAdminAuthConfigured(),
      mfaEnabled: vault.mfaEnabled,
    });
    if (request.cookies.has('ayurswift_admin_session')) {
      clearAdminSessionCookie(res);
      clearAdminStepUpCookie(res);
    }
    return res;
  }

  return NextResponse.json({
    authenticated: true,
    email: session.email,
    expiresAt: session.exp * 1000,
    mfaEnabled: vault.mfaEnabled,
    mfaVerified: Boolean(session.mfa),
    stepUpActive: verifyAdminStepUpCookie(request, session),
  });
}

/**
 * POST /api/admin/auth
 * Verifies admin Gmail + PIN/password AND optional RFC 6238 2FA Authenticator / Backup Code,
 * binds the session cookie to the device User-Agent, logs audit events, and alerts on new devices.
 */
export async function POST(request: NextRequest) {
  const ip = getTrustedClientIp(request);

  if (!verifySameOrigin(request)) {
    logSecurityEvent('admin_login_csrf_blocked', { ip: maskIpForLog(ip) });
    return NextResponse.json(
      { success: false, error: 'Invalid request origin.' },
      { status: 403 }
    );
  }

  const configured = await isAdminAuthConfigured();
  const creds = await loadEffectiveAdminCredentials();
  if (!configured || !creds) {
    return NextResponse.json(
      {
        success: false,
        error:
          'Admin login is not configured on the server yet. Set ADMIN_SESSION_SECRET (plus ADMIN_EMAILS & ADMIN_PIN_HASH or complete a Recovery OTP reset).',
      },
      { status: 503 }
    );
  }

  // Silent anti-brute-force shield (no countdown timer or UI lockout shown to legitimate owners)
  const ipLimit = await checkRateLimit(`admin_login_ip:${ip}`, 25, LOGIN_WINDOW_MS);
  if (!ipLimit.allowed) {
    logSecurityEvent('admin_login_rate_limited', {
      scope: 'ip',
      ip: maskIpForLog(ip),
    });
    return NextResponse.json(
      {
        success: false,
        error:
          'Unable to verify credentials right now. Try Fingerprint Passkey sign-in or Recovery OTP.',
      },
      { status: 429 }
    );
  }

  try {
    const body = (await request.json()) as {
      email?: unknown;
      pin?: unknown;
      totpCode?: unknown;
      backupCode?: unknown;
    };
    const cleanEmail = sanitizeText(body?.email, 120).toLowerCase();
    const cleanPin = typeof body?.pin === 'string' ? body.pin.trim() : '';

    if (!cleanEmail || !cleanPin || cleanPin.length > 64) {
      return NextResponse.json(
        { success: false, error: 'Email and security PIN/password are required.' },
        { status: 400 }
      );
    }

    // Generous per-account brute-force shield without exposing countdown timers
    const acctLimit = await checkRateLimit(`admin_login_acct:${cleanEmail}`, 20, LOGIN_WINDOW_MS);
    if (!acctLimit.allowed) {
      await recordAdminAuditEvent({
        request,
        actorEmail: cleanEmail,
        category: 'AUTH',
        severity: 'critical',
        action: 'LOGIN_SHIELD_TRIGGERED',
        summary: 'Repeated failed PIN attempts reached temporary shield threshold',
      });
      return NextResponse.json(
        {
          success: false,
          error:
            'Too many incorrect attempts. Use Fingerprint Passkey or Forgot PIN (OTP) to access immediately.',
        },
        { status: 429 }
      );
    }

    const emailOk = isAuthorizedAdminEmail(cleanEmail) && creds.adminEmails.includes(cleanEmail);
    const pinOk = verifyScryptHash(cleanPin, creds.pinHash);

    if (!emailOk || !pinOk) {
      await recordAdminAuditEvent({
        request,
        actorEmail: cleanEmail,
        category: 'AUTH',
        severity: 'warn',
        action: 'LOGIN_FAILED',
        summary: 'Failed login attempt (invalid email or security PIN)',
      });
      return NextResponse.json(
        { success: false, error: 'Invalid email address or security PIN. Access denied.' },
        { status: 401 }
      );
    }

    // Check 2FA requirement if Authenticator MFA is enabled
    const vault = await loadAdminSecurityVault(true);
    let mfaPassed = false;
    let usedBackupCode = false;

    if (vault.mfaEnabled) {
      const rawTotp = typeof body?.totpCode === 'string' ? body.totpCode.trim() : '';
      const rawBackup = typeof body?.backupCode === 'string' ? body.backupCode.trim() : '';

      if (!rawTotp && !rawBackup) {
        return NextResponse.json({
          success: true,
          authenticated: false,
          mfaRequired: true,
          message: 'Enter your 6-digit Authenticator code or single-use backup code.',
        });
      }

      const mfaLimit = await checkRateLimit(`admin_mfa_acct:${cleanEmail}`, 15, LOGIN_WINDOW_MS);
      if (!mfaLimit.allowed) {
        return NextResponse.json(
          {
            success: false,
            mfaRequired: true,
            error: 'Too many invalid 2FA codes. Use an 8-char backup code or Fingerprint login.',
          },
          { status: 429 }
        );
      }

      const totpSecret = decryptVaultSecret(vault.totpSecretEnc);
      const totpOk =
        Boolean(totpSecret && rawTotp) &&
        verifyTotpCode(rawTotp, totpSecret || '').valid;

      let backupIdx = -1;
      const backupCandidate = rawBackup || (rawTotp.includes('-') || /^[A-Z0-9]{8}$/i.test(rawTotp) ? rawTotp : '');
      if (!totpOk && backupCandidate) {
        const norm = normalizeBackupCode(backupCandidate);
        if (norm.length >= 8) {
          backupIdx = vault.backupCodeHashes.findIndex((h) => verifyScryptHash(norm, h));
        }
      }

      if (!totpOk && backupIdx === -1) {
        await recordAdminAuditEvent({
          request,
          actorEmail: cleanEmail,
          category: 'AUTH',
          severity: 'warn',
          action: 'LOGIN_MFA_FAILED',
          summary: 'PIN verified, but invalid 2FA Authenticator or backup code supplied',
        });
        return NextResponse.json(
          {
            success: false,
            mfaRequired: true,
            error: 'Invalid 2FA Authenticator or backup code.',
          },
          { status: 401 }
        );
      }

      mfaPassed = true;
      if (backupIdx >= 0) {
        usedBackupCode = true;
        vault.backupCodeHashes.splice(backupIdx, 1);
      }
    }

    const uaHash = computeUserAgentHash(request);
    const effectiveTv = Math.max(creds.tokenVersion || 1, vault.minTokenVersion || 1);
    const token = createAdminSessionToken(cleanEmail, effectiveTv, {
      uaHash,
      mfa: mfaPassed,
    });
    if (!token) {
      return NextResponse.json(
        { success: false, error: 'Session signing unavailable.' },
        { status: 503 }
      );
    }

    // Track device fingerprint & alert on unrecognized logins
    const maskedIp = maskIpForLog(ip);
    const deviceLabel = describeDeviceFromUa(request.headers.get('user-agent'));
    const deviceFp = crypto
      .createHash('sha256')
      .update(`${maskedIp}|${uaHash}`)
      .digest('hex')
      .slice(0, 16);
    const isNewDevice = !vault.knownDeviceHashes.includes(deviceFp);
    if (isNewDevice || usedBackupCode) {
      vault.knownDeviceHashes = Array.from(new Set([...vault.knownDeviceHashes, deviceFp])).slice(-30);
      await saveAdminSecurityVault(vault);
    }

    if (usedBackupCode) {
      await recordAdminAuditEvent({
        request,
        actorEmail: cleanEmail,
        category: 'SECURITY',
        severity: 'warn',
        action: 'BACKUP_CODE_USED',
        summary: `Signed in using a single-use backup recovery code (${vault.backupCodeHashes.length} left)`,
      });
    }

    await recordAdminAuditEvent({
      request,
      actorEmail: cleanEmail,
      category: 'AUTH',
      severity: isNewDevice ? 'warn' : 'info',
      action: 'LOGIN_SUCCESS',
      summary: isNewDevice
        ? `New device sign-in (${mfaPassed ? 'PIN + 2FA' : 'PIN only'})`
        : `Authenticated (${mfaPassed ? 'PIN + 2FA' : 'PIN only'})`,
    });

    await resetRateLimitBuckets([
      `admin_login_ip:${ip}`,
      `admin_login_acct:${cleanEmail}`,
      `admin_mfa_acct:${cleanEmail}`,
    ]);

    if (isNewDevice) {
      void sendAdminSecurityAlert({
        recipients: getAllowedRecoveryEmails(),
        title: 'New Admin Device Login Detected',
        summary: `A new device signed in to AyurSwift Merchant Hub as ${cleanEmail}${mfaPassed ? ' (with 2FA)' : ''}.`,
        maskedIp,
        device: deviceLabel,
        severity: 'warn',
      });
    }

    const response = NextResponse.json({
      success: true,
      authenticated: true,
      email: cleanEmail,
      mfaEnabled: vault.mfaEnabled,
      mfaVerified: mfaPassed,
    });
    setAdminSessionCookie(response, token);
    return response;
  } catch {
    return NextResponse.json(
      { success: false, error: 'Unable to process sign-in request.' },
      { status: 400 }
    );
  }
}

/**
 * DELETE /api/admin/auth
 * Distributed revocation of current admin session token across all server instances and clears cookies.
 */
export async function DELETE(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { success: false, error: 'Invalid request origin.' },
      { status: 403 }
    );
  }

  const session = await verifyAdminSessionStrict(request);
  await revokeAdminSessionDistributed(request);

  await recordAdminAuditEvent({
    request,
    actorEmail: session?.email || 'admin',
    category: 'AUTH',
    severity: 'info',
    action: 'LOGOUT',
    summary: 'Admin signed out and revoked session token globally',
  });

  const response = NextResponse.json({ success: true, authenticated: false });
  clearAdminSessionCookie(response);
  clearAdminStepUpCookie(response);
  return response;
}
