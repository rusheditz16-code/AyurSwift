import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  clearAdminStepUpCookie,
  computeUserAgentHash,
  createAdminSessionToken,
  describeDeviceFromUa,
  getAllowedRecoveryEmails,
  getTrustedClientIp,
  isAuthorizedAdminEmail,
  LOCKED_ADMIN_EMAILS,
  loadAdminSecurityVault,
  loadEffectiveAdminCredentials,
  maskIpForLog,
  recordAdminAuditEvent,
  resetRateLimitBuckets,
  sanitizeText,
  saveAdminSecurityVault,
  setAdminSessionCookie,
  verifyAdminSessionStrict,
  verifySameOrigin,
} from '@/lib/serverSecurity';
import { sendAdminSecurityAlert } from '@/lib/serverEmail';
import {
  createWebAuthnChallengeToken,
  getWebAuthnRpConfig,
  setWebAuthnCookie,
  clearWebAuthnCookie,
  verifyWebAuthnAuthentication,
  verifyWebAuthnChallengeToken,
  verifyWebAuthnRegistration,
  WEBAUTHN_AUTH_COOKIE_NAME,
  WEBAUTHN_REG_COOKIE_NAME,
} from '@/lib/webauthn';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
  Pragma: 'no-cache',
  Expires: '0',
};

/**
 * GET /api/admin/passkey
 * Lists enrolled biometric fingerprint/passkey credentials for the 2 authorized Gmail accounts.
 */
export async function GET(request: NextRequest) {
  const session = await verifyAdminSessionStrict(request);
  if (!session) {
    return NextResponse.json(
      { success: false, error: 'Unauthorized: Admin sign-in required.' },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  const vault = await loadAdminSecurityVault(true);
  return NextResponse.json(
    {
      success: true,
      allowedEmails: [...LOCKED_ADMIN_EMAILS],
      passkeys: vault.passkeys.map((p) => ({
        id: p.id,
        email: p.email,
        label: p.label,
        alg: p.alg,
        transports: p.transports || [],
        createdAt: p.createdAt,
        lastUsedAt: p.lastUsedAt || null,
      })),
    },
    { headers: NO_STORE_HEADERS }
  );
}

/**
 * POST /api/admin/passkey
 * Supports WebAuthn biometric fingerprint/passkey enrollment & sign-in for ONLY
 * rushirajdabhi16@gmail.com and ayurswift.care@gmail.com.
 */
export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { success: false, error: 'Invalid request origin.' },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { success: false, error: 'Malformed request body.' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const action = typeof body?.action === 'string' ? body.action.trim() : '';
  const uaHash = computeUserAgentHash(request);
  const { rpId, rpName } = getWebAuthnRpConfig(request);
  const ip = getTrustedClientIp(request);

  // -------------------------------------------------------------------------
  // UNAUTHENTICATED: Start Biometric Fingerprint Sign-In
  // -------------------------------------------------------------------------
  if (action === 'auth_options') {
    const rawEmail = sanitizeText(body?.email, 120).toLowerCase();
    const vault = await loadAdminSecurityVault(true);

    const matchingPasskeys =
      rawEmail && isAuthorizedAdminEmail(rawEmail)
        ? vault.passkeys.filter((p) => p.email === rawEmail)
        : [];

    const challenge = crypto.randomBytes(32).toString('base64url');
    const challengeToken = createWebAuthnChallengeToken({
      challenge,
      rpId,
      uaHash,
      email: rawEmail && isAuthorizedAdminEmail(rawEmail) ? rawEmail : undefined,
      mode: 'auth',
    });
    if (!challengeToken) {
      return NextResponse.json(
        { success: false, error: 'Biometric authentication signing is unavailable.' },
        { status: 503, headers: NO_STORE_HEADERS }
      );
    }

    const res = NextResponse.json(
      {
        success: true,
        options: {
          challenge,
          rpId,
          timeout: 60_000,
          userVerification: 'required',
          // When email isn't provided, empty allowCredentials prompts discoverable passkeys on this device
          // without leaking registered Gmail addresses to unauthenticated strangers.
          allowCredentials: matchingPasskeys.map((p) => ({
            id: p.id,
            type: 'public-key' as const,
            transports: p.transports,
          })),
        },
      },
      { headers: NO_STORE_HEADERS }
    );
    setWebAuthnCookie(res, WEBAUTHN_AUTH_COOKIE_NAME, challengeToken);
    return res;
  }

  // -------------------------------------------------------------------------
  // UNAUTHENTICATED: Complete Biometric Fingerprint Sign-In
  // -------------------------------------------------------------------------
  if (action === 'auth_verify') {
    const challengeCookie = request.cookies.get(WEBAUTHN_AUTH_COOKIE_NAME)?.value;
    const challengeData = verifyWebAuthnChallengeToken(challengeCookie, 'auth', uaHash);
    if (!challengeData) {
      const expiredRes = NextResponse.json(
        { success: false, error: 'Fingerprint challenge expired. Tap Sign in with Fingerprint again.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
      clearWebAuthnCookie(expiredRes, WEBAUTHN_AUTH_COOKIE_NAME);
      return expiredRes;
    }

    const credentialId = typeof body?.id === 'string' ? body.id.trim() : '';
    const clientDataJSON = typeof body?.clientDataJSON === 'string' ? body.clientDataJSON : '';
    const authenticatorData =
      typeof body?.authenticatorData === 'string' ? body.authenticatorData : '';
    const signature = typeof body?.signature === 'string' ? body.signature : '';

    if (!credentialId || !clientDataJSON || !authenticatorData || !signature) {
      return NextResponse.json(
        { success: false, error: 'Incomplete biometric passkey payload.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const [vault, creds] = await Promise.all([
      loadAdminSecurityVault(true),
      loadEffectiveAdminCredentials(),
    ]);

    const storedPasskey = vault.passkeys.find((p) => p.id === credentialId);
    if (!storedPasskey || !isAuthorizedAdminEmail(storedPasskey.email)) {
      await recordAdminAuditEvent({
        request,
        actorEmail: challengeData.email || 'unknown',
        category: 'AUTH',
        severity: 'warn',
        action: 'LOGIN_PASSKEY_UNKNOWN',
        summary: 'Unrecognized passkey credential attempted sign-in',
      });
      const failRes = NextResponse.json(
        {
          success: false,
          error:
            'This device fingerprint is not enrolled for AyurSwift yet. Sign in with Gmail + PIN once and add it in Security Center.',
        },
        { status: 401, headers: NO_STORE_HEADERS }
      );
      clearWebAuthnCookie(failRes, WEBAUTHN_AUTH_COOKIE_NAME);
      return failRes;
    }

    if (challengeData.email && storedPasskey.email !== challengeData.email) {
      return NextResponse.json(
        {
          success: false,
          error: `This fingerprint belongs to ${storedPasskey.email}, not ${challengeData.email}.`,
        },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }

    const verifyRes = verifyWebAuthnAuthentication({
      clientDataJSONB64: clientDataJSON,
      authenticatorDataB64: authenticatorData,
      signatureB64: signature,
      expectedChallenge: challengeData.challenge,
      expectedRpId: challengeData.rpId,
      storedPublicKeyJwk: storedPasskey.publicKeyJwk,
      storedAlg: storedPasskey.alg,
      storedSignCount: storedPasskey.signCount,
    });

    if (!verifyRes.ok) {
      await recordAdminAuditEvent({
        request,
        actorEmail: storedPasskey.email,
        category: 'AUTH',
        severity: 'warn',
        action: 'LOGIN_PASSKEY_FAILED',
        summary: verifyRes.error,
      });
      const errRes = NextResponse.json(
        { success: false, error: verifyRes.error },
        { status: 401, headers: NO_STORE_HEADERS }
      );
      clearWebAuthnCookie(errRes, WEBAUTHN_AUTH_COOKIE_NAME);
      return errRes;
    }

    storedPasskey.signCount = verifyRes.nextSignCount;
    storedPasskey.lastUsedAt = new Date().toISOString();

    const maskedIp = maskIpForLog(ip);
    const deviceLabel = describeDeviceFromUa(request.headers.get('user-agent'));
    const deviceFp = crypto
      .createHash('sha256')
      .update(`${maskedIp}|${uaHash}`)
      .digest('hex')
      .slice(0, 16);
    const isNewDevice = !vault.knownDeviceHashes.includes(deviceFp);
    if (isNewDevice) {
      vault.knownDeviceHashes = Array.from(new Set([...vault.knownDeviceHashes, deviceFp])).slice(-30);
    }

    await saveAdminSecurityVault(vault);
    await resetRateLimitBuckets([
      `admin_login_ip:${ip}`,
      `admin_login_acct:${storedPasskey.email}`,
    ]);

    const effectiveTv = Math.max(creds?.tokenVersion || 1, vault.minTokenVersion || 1);
    const token = createAdminSessionToken(storedPasskey.email, effectiveTv, {
      uaHash,
      mfa: true,
    });
    if (!token) {
      return NextResponse.json(
        { success: false, error: 'Session signing unavailable.' },
        { status: 503, headers: NO_STORE_HEADERS }
      );
    }

    await recordAdminAuditEvent({
      request,
      actorEmail: storedPasskey.email,
      category: 'AUTH',
      severity: isNewDevice ? 'warn' : 'info',
      action: 'LOGIN_PASSKEY_SUCCESS',
      summary: `Biometric Fingerprint login succeeded (${storedPasskey.label})`,
    });

    if (isNewDevice) {
      void sendAdminSecurityAlert({
        recipients: getAllowedRecoveryEmails(),
        title: 'Biometric Admin Login on New Network/Device',
        summary: `${storedPasskey.email} signed in using Fingerprint Passkey (${storedPasskey.label}).`,
        maskedIp,
        device: deviceLabel,
        severity: 'info',
      });
    }

    const res = NextResponse.json(
      {
        success: true,
        authenticated: true,
        email: storedPasskey.email,
        mfaVerified: true,
      },
      { headers: NO_STORE_HEADERS }
    );
    clearWebAuthnCookie(res, WEBAUTHN_AUTH_COOKIE_NAME);
    setAdminSessionCookie(res, token);
    return res;
  }

  // -------------------------------------------------------------------------
  // AUTHENTICATED ONLY BELOW: Enroll / Manage Passkeys for Locked 2 Emails
  // -------------------------------------------------------------------------
  const session = await verifyAdminSessionStrict(request);
  if (!session) {
    return NextResponse.json(
      { success: false, error: 'Unauthorized: Admin sign-in required.' },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  if (action === 'register_options') {
    const targetEmail = sanitizeText(body?.email, 120).toLowerCase();
    if (!isAuthorizedAdminEmail(targetEmail)) {
      return NextResponse.json(
        {
          success: false,
          error: `Only ${LOCKED_ADMIN_EMAILS.join(' and ')} are authorized for admin access.`,
        },
        { status: 403, headers: NO_STORE_HEADERS }
      );
    }

    const vault = await loadAdminSecurityVault(true);
    const challenge = crypto.randomBytes(32).toString('base64url');
    const challengeToken = createWebAuthnChallengeToken({
      challenge,
      rpId,
      uaHash,
      email: targetEmail,
      mode: 'reg',
    });
    if (!challengeToken) {
      return NextResponse.json(
        { success: false, error: 'Cannot start fingerprint enrollment right now.' },
        { status: 503, headers: NO_STORE_HEADERS }
      );
    }

    const userId = crypto.createHash('sha256').update(`ayurswift-admin:${targetEmail}`).digest('base64url');
    const excludeCredentials = vault.passkeys
      .filter((p) => p.email === targetEmail)
      .map((p) => ({ id: p.id, type: 'public-key' as const }));

    const res = NextResponse.json(
      {
        success: true,
        options: {
          challenge,
          rp: { id: rpId, name: rpName },
          user: {
            id: userId,
            name: targetEmail,
            displayName: `AyurSwift (${targetEmail})`,
          },
          pubKeyCredParams: [
            { type: 'public-key', alg: -7 },
            { type: 'public-key', alg: -257 },
            { type: 'public-key', alg: -8 },
          ],
          timeout: 60_000,
          excludeCredentials,
          authenticatorSelection: {
            residentKey: 'required',
            requireResidentKey: true,
            userVerification: 'required',
          },
          attestation: 'none',
        },
      },
      { headers: NO_STORE_HEADERS }
    );
    setWebAuthnCookie(res, WEBAUTHN_REG_COOKIE_NAME, challengeToken);
    return res;
  }

  if (action === 'register_verify') {
    const regCookie = request.cookies.get(WEBAUTHN_REG_COOKIE_NAME)?.value;
    const challengeData = verifyWebAuthnChallengeToken(regCookie, 'reg', uaHash);
    if (!challengeData || !challengeData.email || !isAuthorizedAdminEmail(challengeData.email)) {
      const errRes = NextResponse.json(
        { success: false, error: 'Enrollment challenge expired. Click Add Fingerprint again.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
      clearWebAuthnCookie(errRes, WEBAUTHN_REG_COOKIE_NAME);
      return errRes;
    }

    const clientDataJSON = typeof body?.clientDataJSON === 'string' ? body.clientDataJSON : '';
    const attestationObject =
      typeof body?.attestationObject === 'string' ? body.attestationObject : '';
    const transports = Array.isArray(body?.transports)
      ? body.transports.filter((t): t is string => typeof t === 'string').slice(0, 6)
      : ['internal'];
    const rawLabel = sanitizeText(body?.label, 60);
    const label = rawLabel || describeDeviceFromUa(request.headers.get('user-agent'));

    if (!clientDataJSON || !attestationObject) {
      return NextResponse.json(
        { success: false, error: 'Missing biometric attestation payload.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const verified = verifyWebAuthnRegistration({
      clientDataJSONB64: clientDataJSON,
      attestationObjectB64: attestationObject,
      expectedChallenge: challengeData.challenge,
      expectedRpId: challengeData.rpId,
    });

    if (!verified.ok) {
      const errRes = NextResponse.json(
        { success: false, error: verified.error },
        { status: 400, headers: NO_STORE_HEADERS }
      );
      clearWebAuthnCookie(errRes, WEBAUTHN_REG_COOKIE_NAME);
      return errRes;
    }

    const vault = await loadAdminSecurityVault(true);
    const deduped = vault.passkeys.filter((p) => p.id !== verified.credentialId);
    deduped.push({
      id: verified.credentialId,
      email: challengeData.email,
      label,
      publicKeyJwk: verified.publicKeyJwk,
      alg: verified.alg,
      signCount: verified.signCount,
      transports,
      createdAt: new Date().toISOString(),
    });
    vault.passkeys = deduped.slice(-20);
    await saveAdminSecurityVault(vault);

    await recordAdminAuditEvent({
      request,
      actorEmail: session.email,
      category: 'SECURITY',
      severity: 'info',
      action: 'PASSKEY_ENROLLED',
      summary: `Fingerprint passkey "${label}" enrolled for ${challengeData.email}`,
    });

    void sendAdminSecurityAlert({
      recipients: getAllowedRecoveryEmails(),
      title: 'Fingerprint Passkey Added to Admin Account',
      summary: `${session.email} enrolled a new biometric passkey ("${label}") for ${challengeData.email}.`,
      maskedIp: maskIpForLog(ip),
      device: describeDeviceFromUa(request.headers.get('user-agent')),
      severity: 'info',
    });

    const res = NextResponse.json(
      {
        success: true,
        message: `Fingerprint / Passkey enabled for ${challengeData.email}!`,
      },
      { headers: NO_STORE_HEADERS }
    );
    clearWebAuthnCookie(res, WEBAUTHN_REG_COOKIE_NAME);
    return res;
  }

  if (action === 'delete') {
    const credentialId = typeof body?.credentialId === 'string' ? body.credentialId.trim() : '';
    if (!credentialId) {
      return NextResponse.json(
        { success: false, error: 'Credential ID is required.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const vault = await loadAdminSecurityVault(true);
    const target = vault.passkeys.find((p) => p.id === credentialId);
    if (!target) {
      return NextResponse.json(
        { success: false, error: 'Passkey not found.' },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }

    vault.passkeys = vault.passkeys.filter((p) => p.id !== credentialId);
    await saveAdminSecurityVault(vault);

    await recordAdminAuditEvent({
      request,
      actorEmail: session.email,
      category: 'SECURITY',
      severity: 'warn',
      action: 'PASSKEY_REMOVED',
      summary: `Removed fingerprint passkey "${target.label}" (${target.email})`,
    });

    void sendAdminSecurityAlert({
      recipients: getAllowedRecoveryEmails(),
      title: 'Fingerprint Passkey Removed',
      summary: `${session.email} removed passkey "${target.label}" from ${target.email}.`,
      maskedIp: maskIpForLog(ip),
      device: describeDeviceFromUa(request.headers.get('user-agent')),
      severity: 'warn',
    });

    const res = NextResponse.json(
      { success: true, message: 'Passkey removed successfully.' },
      { headers: NO_STORE_HEADERS }
    );
    clearAdminStepUpCookie(res);
    return res;
  }

  return NextResponse.json(
    { success: false, error: 'Unsupported passkey action.' },
    { status: 400, headers: NO_STORE_HEADERS }
  );
}
