import { NextRequest, NextResponse } from 'next/server';
import {
  buildOtpAuthUri,
  generateBackupCodes,
  generateTotpSecret,
  normalizeBackupCode,
  verifyTotpCode,
} from '@/lib/totp';
import { generateQrDataUrl } from '@/lib/qrSvg';
import {
  checkRateLimit,
  clearAdminSessionCookie,
  clearAdminStepUpCookie,
  computeUserAgentHash,
  createAdminStepUpToken,
  decryptVaultSecret,
  describeDeviceFromUa,
  encryptVaultSecret,
  getAllowedRecoveryEmails,
  getAdminAuditLogs,
  getTrustedClientIp,
  hashSecretWithScrypt,
  loadAdminSecurityVault,
  loadEffectiveAdminCredentials,
  maskIpForLog,
  recordAdminAuditEvent,
  revokeAllAdminSessions,
  saveAdminSecurityVault,
  setAdminStepUpCookie,
  verifyAdminSessionStrict,
  verifyAdminStepUpCookie,
  verifySameOrigin,
  verifyScryptHash,
} from '@/lib/serverSecurity';
import { isOtpEmailProviderConfigured, sendAdminSecurityAlert } from '@/lib/serverEmail';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
  Pragma: 'no-cache',
  Expires: '0',
};

/**
 * GET /api/admin/security
 * Returns live security posture, 2FA status, step-up state, and recent persistent audit logs.
 */
export async function GET(request: NextRequest) {
  const session = await verifyAdminSessionStrict(request);
  if (!session) {
    return NextResponse.json(
      { success: false, error: 'Unauthorized: Admin sign-in required.' },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  const [vault, creds, auditLogs] = await Promise.all([
    loadAdminSecurityVault(),
    loadEffectiveAdminCredentials(),
    getAdminAuditLogs(60),
  ]);

  const effectiveMinTv = Math.max(vault.minTokenVersion || 1, creds?.tokenVersion || 1);

  return NextResponse.json(
    {
      success: true,
      posture: {
        mfaEnabled: vault.mfaEnabled,
        backupCodesRemaining: vault.backupCodeHashes.length,
        minTokenVersion: effectiveMinTv,
        sessionEmail: session.email,
        sessionExpiresAt: session.exp * 1000,
        sessionMfaVerified: Boolean(session.mfa),
        stepUpActive: verifyAdminStepUpCookie(request, session),
        currentDevice: describeDeviceFromUa(request.headers.get('user-agent')),
        currentIp: maskIpForLog(getTrustedClientIp(request)),
        emailAlertsConfigured: isOtpEmailProviderConfigured(),
        turnstileConfigured: Boolean((process.env.TURNSTILE_SECRET_KEY || '').trim()),
        recoveryEmailCount: getAllowedRecoveryEmails().length,
        allowedEmails: getAllowedRecoveryEmails(),
        passkeyCount: vault.passkeys.length,
      },
      auditLogs,
    },
    { headers: NO_STORE_HEADERS }
  );
}

/**
 * POST /api/admin/security
 * Handles Step-Up Verification, TOTP 2FA enrollment/disablement, Backup Code regeneration,
 * and Emergency "Revoke All Sessions" across all server instances.
 */
export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { success: false, error: 'Invalid request origin.' },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  const session = await verifyAdminSessionStrict(request);
  if (!session) {
    return NextResponse.json(
      { success: false, error: 'Admin session expired. Please sign in again.' },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  const ip = getTrustedClientIp(request);
  const rl = await checkRateLimit(`admin_sec_post:${ip}`, 20, 5 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      {
        success: false,
        error: `Too many security operations. Please wait ${rl.retryAfterSec}s.`,
      },
      { status: 429, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const body = (await request.json()) as {
      action?: string;
      pin?: string;
      totpCode?: string;
      backupCode?: string;
    };

    const action = typeof body?.action === 'string' ? body.action.trim() : '';
    const vault = await loadAdminSecurityVault(true);
    const creds = await loadEffectiveAdminCredentials();
    const device = describeDeviceFromUa(request.headers.get('user-agent'));
    const maskedIp = maskIpForLog(ip);

    const verifyPinOrStepUp = (): boolean => {
      if (verifyAdminStepUpCookie(request, session)) return true;
      const pin = typeof body?.pin === 'string' ? body.pin.trim() : '';
      if (!pin || !creds) return false;
      return verifyScryptHash(pin, creds.pinHash);
    };

    // 1. Step-Up Verification (elevates session for 5 minutes)
    if (action === 'step_up') {
      const pin = typeof body?.pin === 'string' ? body.pin.trim() : '';
      if (!pin || !creds || !verifyScryptHash(pin, creds.pinHash)) {
        await recordAdminAuditEvent({
          request,
          actorEmail: session.email,
          category: 'SECURITY',
          severity: 'warn',
          action: 'STEP_UP_FAILED',
          summary: 'Incorrect PIN supplied during step-up verification',
        });
        return NextResponse.json(
          { success: false, error: 'Incorrect security PIN.' },
          { status: 401, headers: NO_STORE_HEADERS }
        );
      }

      if (vault.mfaEnabled) {
        const totpSecret = decryptVaultSecret(vault.totpSecretEnc);
        const totpCandidate = typeof body?.totpCode === 'string' ? body.totpCode : '';
        const backupCandidate = typeof body?.backupCode === 'string' ? body.backupCode : '';

        const totpOk = totpSecret ? verifyTotpCode(totpCandidate, totpSecret).valid : false;
        let backupMatchedIdx = -1;
        if (!totpOk && backupCandidate) {
          const norm = normalizeBackupCode(backupCandidate);
          backupMatchedIdx = vault.backupCodeHashes.findIndex((h) => verifyScryptHash(norm, h));
        }

        if (!totpOk && backupMatchedIdx === -1) {
          return NextResponse.json(
            {
              success: false,
              mfaRequired: true,
              error: 'Enter your 6-digit Authenticator code to complete step-up verification.',
            },
            { status: 401, headers: NO_STORE_HEADERS }
          );
        }

        if (backupMatchedIdx >= 0) {
          vault.backupCodeHashes.splice(backupMatchedIdx, 1);
          await saveAdminSecurityVault(vault);
        }
      }

      const token = createAdminStepUpToken(session.jti, computeUserAgentHash(request));
      if (!token) {
        return NextResponse.json(
          { success: false, error: 'Step-up signing unavailable.' },
          { status: 503, headers: NO_STORE_HEADERS }
        );
      }

      await recordAdminAuditEvent({
        request,
        actorEmail: session.email,
        category: 'SECURITY',
        severity: 'info',
        action: 'STEP_UP_VERIFIED',
        summary: 'Elevated step-up confirmation verified for 5 minutes',
      });

      const res = NextResponse.json({ success: true, stepUpActive: true }, { headers: NO_STORE_HEADERS });
      setAdminStepUpCookie(res, token);
      return res;
    }

    // 2. Initialize TOTP 2FA Enrollment (keeps secret local, returns inline SVG QR)
    if (action === 'enroll_totp_init') {
      if (!verifyPinOrStepUp()) {
        return NextResponse.json(
          { success: false, requiresStepUp: true, error: 'Confirm your security PIN to set up 2FA.' },
          { status: 403, headers: NO_STORE_HEADERS }
        );
      }

      const secretBase32 = generateTotpSecret(20);
      const encrypted = encryptVaultSecret(secretBase32);
      if (!encrypted) {
        return NextResponse.json(
          { success: false, error: 'Encryption secret unavailable on server.' },
          { status: 503, headers: NO_STORE_HEADERS }
        );
      }

      vault.pendingTotpSecretEnc = encrypted;
      await saveAdminSecurityVault(vault);

      const otpauthUri = buildOtpAuthUri({
        secretBase32,
        accountEmail: session.email,
        issuer: 'AyurSwift',
      });
      const qrDataUrl = generateQrDataUrl(otpauthUri);

      return NextResponse.json(
        {
          success: true,
          qrDataUrl,
          manualKey: secretBase32,
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    // 3. Confirm TOTP 2FA Enrollment & Issue Single-Use Backup Recovery Codes
    if (action === 'enroll_totp_confirm') {
      const pendingSecret = decryptVaultSecret(vault.pendingTotpSecretEnc);
      if (!pendingSecret) {
        return NextResponse.json(
          { success: false, error: 'No pending 2FA setup found. Click Start Setup again.' },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }

      const code = typeof body?.totpCode === 'string' ? body.totpCode : '';
      const check = verifyTotpCode(code, pendingSecret);
      if (!check.valid) {
        return NextResponse.json(
          { success: false, error: 'Invalid 6-digit code. Check your phone clock and try again.' },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }

      const backupCodes = generateBackupCodes(8);
      vault.mfaEnabled = true;
      vault.totpSecretEnc = vault.pendingTotpSecretEnc;
      vault.pendingTotpSecretEnc = undefined;
      vault.backupCodeHashes = backupCodes.map((c) => hashSecretWithScrypt(normalizeBackupCode(c)));
      await saveAdminSecurityVault(vault);

      await recordAdminAuditEvent({
        request,
        actorEmail: session.email,
        category: 'SECURITY',
        severity: 'warn',
        action: 'MFA_ENABLED',
        summary: 'Authenticator App 2FA enabled with 8 single-use backup codes',
      });

      void sendAdminSecurityAlert({
        recipients: getAllowedRecoveryEmails(),
        title: 'Two-Factor Authentication (2FA) Enabled',
        summary: `Authenticator App 2FA was activated on AyurSwift Merchant Hub by ${session.email}.`,
        maskedIp,
        device,
        severity: 'warn',
      });

      return NextResponse.json(
        {
          success: true,
          mfaEnabled: true,
          backupCodes,
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    // 4. Disable TOTP 2FA (requires PIN/step-up + valid current TOTP or backup code)
    if (action === 'disable_totp') {
      if (!verifyPinOrStepUp()) {
        return NextResponse.json(
          { success: false, requiresStepUp: true, error: 'Confirm your security PIN first.' },
          { status: 403, headers: NO_STORE_HEADERS }
        );
      }

      const activeSecret = decryptVaultSecret(vault.totpSecretEnc);
      const code = typeof body?.totpCode === 'string' ? body.totpCode : '';
      const backup = typeof body?.backupCode === 'string' ? body.backupCode : '';

      const totpOk = activeSecret ? verifyTotpCode(code, activeSecret).valid : false;
      const backupOk = backup
        ? vault.backupCodeHashes.some((h) => verifyScryptHash(normalizeBackupCode(backup), h))
        : false;

      if (vault.mfaEnabled && !totpOk && !backupOk) {
        return NextResponse.json(
          { success: false, error: 'Enter your current 6-digit Authenticator code to disable 2FA.' },
          { status: 401, headers: NO_STORE_HEADERS }
        );
      }

      vault.mfaEnabled = false;
      vault.totpSecretEnc = undefined;
      vault.pendingTotpSecretEnc = undefined;
      vault.backupCodeHashes = [];
      await saveAdminSecurityVault(vault);

      await recordAdminAuditEvent({
        request,
        actorEmail: session.email,
        category: 'SECURITY',
        severity: 'critical',
        action: 'MFA_DISABLED',
        summary: 'Authenticator App 2FA was disabled from Security Center',
      });

      void sendAdminSecurityAlert({
        recipients: getAllowedRecoveryEmails(),
        title: 'Two-Factor Authentication (2FA) Disabled',
        summary: `Authenticator App 2FA was disabled on AyurSwift Merchant Hub by ${session.email}.`,
        maskedIp,
        device,
        severity: 'critical',
      });

      return NextResponse.json(
        { success: true, mfaEnabled: false },
        { headers: NO_STORE_HEADERS }
      );
    }

    // 5. Regenerate Backup Recovery Codes
    if (action === 'regenerate_backup_codes') {
      if (!vault.mfaEnabled) {
        return NextResponse.json(
          { success: false, error: 'Enable 2FA first before generating backup codes.' },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
      if (!verifyPinOrStepUp()) {
        return NextResponse.json(
          { success: false, requiresStepUp: true, error: 'Confirm your security PIN first.' },
          { status: 403, headers: NO_STORE_HEADERS }
        );
      }

      const activeSecret = decryptVaultSecret(vault.totpSecretEnc);
      const code = typeof body?.totpCode === 'string' ? body.totpCode : '';
      if (!activeSecret || !verifyTotpCode(code, activeSecret).valid) {
        return NextResponse.json(
          { success: false, error: 'Enter a valid 6-digit Authenticator code.' },
          { status: 401, headers: NO_STORE_HEADERS }
        );
      }

      const backupCodes = generateBackupCodes(8);
      vault.backupCodeHashes = backupCodes.map((c) => hashSecretWithScrypt(normalizeBackupCode(c)));
      await saveAdminSecurityVault(vault);

      await recordAdminAuditEvent({
        request,
        actorEmail: session.email,
        category: 'SECURITY',
        severity: 'warn',
        action: 'BACKUP_CODES_REGENERATED',
        summary: 'Generated 8 new single-use 2FA backup recovery codes (old codes invalidated)',
      });

      return NextResponse.json(
        { success: true, backupCodes },
        { headers: NO_STORE_HEADERS }
      );
    }

    // 6. Panic / Revoke All Sessions Globally
    if (action === 'revoke_all_sessions') {
      if (!verifyPinOrStepUp()) {
        return NextResponse.json(
          { success: false, requiresStepUp: true, error: 'Confirm your security PIN to revoke all sessions.' },
          { status: 403, headers: NO_STORE_HEADERS }
        );
      }

      const nextMinTv = await revokeAllAdminSessions();

      await recordAdminAuditEvent({
        request,
        actorEmail: session.email,
        category: 'SECURITY',
        severity: 'critical',
        action: 'REVOKE_ALL_SESSIONS',
        summary: `Emergency global session revocation triggered (tokenVersion -> v${nextMinTv})`,
      });

      void sendAdminSecurityAlert({
        recipients: getAllowedRecoveryEmails(),
        title: 'Emergency Kill Switch: All Admin Sessions Revoked',
        summary: `All active Merchant Hub sessions were signed out everywhere by ${session.email}.`,
        maskedIp,
        device,
        severity: 'critical',
      });

      const res = NextResponse.json(
        { success: true, revokedAll: true, minTokenVersion: nextMinTv },
        { headers: NO_STORE_HEADERS }
      );
      clearAdminSessionCookie(res);
      clearAdminStepUpCookie(res);
      return res;
    }

    return NextResponse.json(
      { success: false, error: 'Unsupported security action.' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { success: false, error: 'Unable to complete security operation.' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }
}
