'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  ShieldCheck,
  Smartphone,
  KeyRound,
  Lock,
  LogOut,
  AlertTriangle,
  Copy,
  Check,
  RefreshCw,
  Loader2,
  Eye,
  Clock,
  CheckCircle2,
  ShieldAlert,
  Fingerprint,
  Trash2,
  Mail,
} from 'lucide-react';
import { isWebAuthnSupported, runPasskeyRegistration } from '@/lib/webauthnClient';

interface SecurityPosture {
  mfaEnabled: boolean;
  backupCodesRemaining: number;
  minTokenVersion: number;
  sessionEmail: string;
  sessionExpiresAt: number;
  sessionMfaVerified: boolean;
  stepUpActive: boolean;
  currentDevice: string;
  currentIp: string;
  emailAlertsConfigured: boolean;
  turnstileConfigured: boolean;
  recoveryEmailCount: number;
  allowedEmails?: string[];
  passkeyCount?: number;
}

interface PasskeyRecord {
  id: string;
  email: string;
  label: string;
  alg: number;
  createdAt: string;
  lastUsedAt: string | null;
}

interface AuditLogEntry {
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

interface AdminSecurityTabProps {
  idleTimeoutMinutes: number;
  onChangeIdleTimeoutMinutes: (mins: number) => void;
  onLockNow: () => void;
  onSessionsKilled: () => void;
  showToast: (type: 'success' | 'error', text: string) => void;
  dark: boolean;
}

export function AdminSecurityTab({
  idleTimeoutMinutes,
  onChangeIdleTimeoutMinutes,
  onLockNow,
  onSessionsKilled,
  showToast,
  dark,
}: AdminSecurityTabProps) {
  const [posture, setPosture] = useState<SecurityPosture | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [auditFilter, setAuditFilter] = useState<'ALL' | AuditLogEntry['category']>('ALL');

  // Step-Up / Action PIN state
  const [actionPin, setActionPin] = useState('');
  const [actionTotp, setActionTotp] = useState('');
  const [isBusy, setIsBusy] = useState(false);

  // 2FA Enrollment wizard state
  const [enrollQr, setEnrollQr] = useState<string | null>(null);
  const [enrollManualKey, setEnrollManualKey] = useState<string | null>(null);
  const [enrollConfirmCode, setEnrollConfirmCode] = useState('');
  const [freshBackupCodes, setFreshBackupCodes] = useState<string[] | null>(null);
  const [copiedManual, setCopiedManual] = useState(false);
  const [copiedCodes, setCopiedCodes] = useState(false);

  const [showDisableMfa, setShowDisableMfa] = useState(false);
  const [disablePin, setDisablePin] = useState('');
  const [disableTotp, setDisableTotp] = useState('');

  const [showKillConfirm, setShowKillConfirm] = useState(false);
  const [killPin, setKillPin] = useState('');

  // Fingerprint / WebAuthn Passkeys state
  const [passkeys, setPasskeys] = useState<PasskeyRecord[]>([]);
  const [allowedEmails, setAllowedEmails] = useState<string[]>([
    'rushirajdabhi16@gmail.com',
    'ayurswift.care@gmail.com',
  ]);
  const [passkeyLabel, setPasskeyLabel] = useState('');
  const [enrollingEmail, setEnrollingEmail] = useState<string | null>(null);
  const [deletingPasskeyId, setDeletingPasskeyId] = useState<string | null>(null);
  const [webAuthnReady, setWebAuthnReady] = useState(false);

  const loadSecurityData = useCallback(async () => {
    await Promise.resolve();
    setIsLoading(true);
    try {
      const [secRes, pkRes] = await Promise.all([
        fetch('/api/admin/security', { cache: 'no-store' }),
        fetch('/api/admin/passkey', { cache: 'no-store' }),
      ]);
      const data = await secRes.json().catch(() => ({}));
      if (secRes.ok && data?.success) {
        setPosture(data.posture || null);
        setAuditLogs(Array.isArray(data.auditLogs) ? data.auditLogs : []);
      }
      const pkData = await pkRes.json().catch(() => ({}));
      if (pkRes.ok && pkData?.success) {
        setPasskeys(Array.isArray(pkData.passkeys) ? pkData.passkeys : []);
        if (Array.isArray(pkData.allowedEmails) && pkData.allowedEmails.length > 0) {
          setAllowedEmails(pkData.allowedEmails);
        }
      }
    } catch {
      // Ignore transient network error
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) {
        setWebAuthnReady(isWebAuthnSupported());
        void loadSecurityData();
      }
    });
    return () => {
      active = false;
    };
  }, [loadSecurityData]);

  const handleEnrollPasskey = async (targetEmail: string) => {
    if (enrollingEmail) return;
    setEnrollingEmail(targetEmail);
    try {
      const optRes = await fetch('/api/admin/passkey', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'register_options',
          email: targetEmail,
        }),
      });
      const optData = await optRes.json().catch(() => ({}));
      if (!optRes.ok || !optData?.options) {
        showToast('error', optData?.error || 'Could not start fingerprint enrollment.');
        return;
      }

      const attestation = await runPasskeyRegistration(optData.options);

      const verRes = await fetch('/api/admin/passkey', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'register_verify',
          label: passkeyLabel.trim() || undefined,
          ...attestation,
        }),
      });
      const verData = await verRes.json().catch(() => ({}));
      if (!verRes.ok || !verData?.success) {
        showToast('error', verData?.error || 'Fingerprint verification failed.');
        return;
      }

      setPasskeyLabel('');
      showToast('success', verData.message || `Fingerprint registered for ${targetEmail}!`);
      void loadSecurityData();
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Fingerprint registration cancelled or failed.'
      );
    } finally {
      setEnrollingEmail(null);
    }
  };

  const handleDeletePasskey = async (credentialId: string) => {
    if (deletingPasskeyId) return;
    setDeletingPasskeyId(credentialId);
    try {
      const res = await fetch('/api/admin/passkey', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'delete',
          credentialId,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        showToast('error', data?.error || 'Could not remove passkey.');
        return;
      }
      showToast('success', 'Fingerprint passkey removed.');
      void loadSecurityData();
    } finally {
      setDeletingPasskeyId(null);
    }
  };

  const handleStartEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy) return;
    setIsBusy(true);
    try {
      const res = await fetch('/api/admin/security', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'enroll_totp_init',
          pin: actionPin.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        showToast('error', data?.error || 'Could not start 2FA setup.');
        return;
      }
      setEnrollQr(data.qrDataUrl);
      setEnrollManualKey(data.manualKey);
      setActionPin('');
    } finally {
      setIsBusy(false);
    }
  };

  const handleConfirmEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy) return;
    setIsBusy(true);
    try {
      const res = await fetch('/api/admin/security', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'enroll_totp_confirm',
          totpCode: enrollConfirmCode.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        showToast('error', data?.error || 'Invalid 6-digit Authenticator code.');
        return;
      }
      setEnrollQr(null);
      setEnrollManualKey(null);
      setEnrollConfirmCode('');
      setFreshBackupCodes(Array.isArray(data.backupCodes) ? data.backupCodes : null);
      showToast('success', 'Authenticator App 2FA activated!');
      void loadSecurityData();
    } finally {
      setIsBusy(false);
    }
  };

  const handleDisableMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy) return;
    setIsBusy(true);
    try {
      const res = await fetch('/api/admin/security', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'disable_totp',
          pin: disablePin.trim(),
          totpCode: disableTotp.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        showToast('error', data?.error || 'Could not disable 2FA.');
        return;
      }
      setShowDisableMfa(false);
      setDisablePin('');
      setDisableTotp('');
      setFreshBackupCodes(null);
      showToast('success', '2FA disabled.');
      void loadSecurityData();
    } finally {
      setIsBusy(false);
    }
  };

  const handleRegenerateCodes = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy) return;
    setIsBusy(true);
    try {
      const res = await fetch('/api/admin/security', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'regenerate_backup_codes',
          pin: actionPin.trim(),
          totpCode: actionTotp.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        showToast('error', data?.error || 'Verification failed.');
        return;
      }
      setActionPin('');
      setActionTotp('');
      setFreshBackupCodes(Array.isArray(data.backupCodes) ? data.backupCodes : null);
      showToast('success', '8 fresh single-use backup codes generated.');
      void loadSecurityData();
    } finally {
      setIsBusy(false);
    }
  };

  const handleRevokeAllSessions = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy) return;
    setIsBusy(true);
    try {
      const res = await fetch('/api/admin/security', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'revoke_all_sessions',
          pin: killPin.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        showToast('error', data?.error || 'Incorrect PIN.');
        return;
      }
      setShowKillConfirm(false);
      setKillPin('');
      onSessionsKilled();
    } finally {
      setIsBusy(false);
    }
  };

  const cardBg = dark
    ? 'bg-[#111827] border-slate-800 text-slate-100'
    : 'bg-white border-slate-200/90 text-slate-900 shadow-2xs';
  const muted = dark ? 'text-slate-400' : 'text-slate-500';
  const inputClass = `w-full px-3 py-2 rounded-xl text-xs font-semibold border focus:outline-none focus:border-[#0C831F] focus:ring-2 focus:ring-[#0C831F]/15 ${
    dark
      ? 'bg-slate-900 border-slate-700 text-white placeholder:text-slate-500'
      : 'bg-slate-50 border-slate-200 text-slate-900 focus:bg-white'
  }`;

  const filteredLogs =
    auditFilter === 'ALL'
      ? auditLogs
      : auditLogs.filter((l) => l.category === auditFilter);

  const securityChecks = posture
    ? [
        { label: 'Signed HttpOnly Strict Session + UA Binding', ok: true },
        { label: 'Fingerprint / Biometric Passkey Login', ok: passkeys.length > 0 },
        { label: 'Authenticator App 2FA (RFC 6238 TOTP)', ok: posture.mfaEnabled },
        { label: 'Idle Auto-Lock Timeout Enabled', ok: idleTimeoutMinutes > 0 },
        { label: 'Gmail Security & Login Alerts', ok: posture.emailAlertsConfigured },
        { label: 'Locked Strictly to 2 Owner Gmails Only', ok: true },
      ]
    : [];
  const passedChecks = securityChecks.filter((c) => c.ok).length;
  const securityScore = securityChecks.length > 0 ? Math.round((passedChecks / securityChecks.length) * 100) : 80;

  return (
    <div className="space-y-6 max-w-5xl">
      {/* 1. Enterprise Security Posture Banner */}
      <div
        className={`rounded-2xl border p-5 sm:p-6 ${
          posture?.mfaEnabled
            ? dark
              ? 'bg-emerald-950/25 border-emerald-800/60'
              : 'bg-gradient-to-r from-[#ECFDF3] via-white to-[#F0FDFA] border-[#BBF7D0]'
            : dark
            ? 'bg-amber-950/25 border-amber-800/60'
            : 'bg-gradient-to-r from-amber-50 via-white to-orange-50/40 border-amber-200'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div
              className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                posture?.mfaEnabled
                  ? 'bg-[#0C831F] text-white shadow-md shadow-[#0C831F]/25'
                  : 'bg-amber-500 text-white shadow-md shadow-amber-500/25'
              }`}
            >
              {posture?.mfaEnabled ? (
                <ShieldCheck className="w-6 h-6" />
              ) : (
                <ShieldAlert className="w-6 h-6" />
              )}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base sm:text-lg font-extrabold tracking-tight">
                  Quick-Commerce Enterprise Security Shield
                </h2>
                <span
                  className={`text-[10.5px] font-extrabold px-2.5 py-0.5 rounded-full ${
                    posture?.mfaEnabled
                      ? 'bg-[#0C831F] text-white'
                      : 'bg-amber-500 text-white'
                  }`}
                >
                  {securityScore}% Hardened
                </span>
              </div>
              <p className={`text-xs mt-1 leading-relaxed ${muted}`}>
                {posture?.mfaEnabled
                  ? `Active 2FA + AES-256-GCM encrypted TOTP vault + User-Agent session binding (${posture.currentDevice}, IP ${posture.currentIp}).`
                  : 'Enable Google Authenticator 2FA below to reach 100% enterprise merchant protection against leaked passwords.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void loadSecurityData()}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer shrink-0 ${
              dark
                ? 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        {/* Defense-in-depth Pill Matrix */}
        {posture && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 mt-4 pt-4 border-t border-slate-200/70 dark:border-slate-800/80">
            {securityChecks.map((chk) => (
              <div
                key={chk.label}
                className={`flex items-center gap-2 text-[11px] font-bold px-3 py-2 rounded-xl border ${
                  dark ? 'bg-slate-900/70 border-slate-800' : 'bg-white/90 border-slate-200/80'
                }`}
              >
                {chk.ok ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#0C831F] shrink-0" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                )}
                <span className="truncate">{chk.label}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 1b. Biometric Fingerprint & Passkey Logins (Locked 2-Gmail Allowlist) */}
      <section className={`rounded-2xl border p-5 space-y-4 ${cardBg}`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/12 text-[#0C831F] flex items-center justify-center shrink-0">
              <Fingerprint className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-sm sm:text-base">
                Fingerprint &amp; Biometric Login (2 Authorized Accounts Only)
              </h3>
              <p className={`text-[11px] ${muted}`}>
                Register your device fingerprint on each authorized Gmail for instant, passwordless sign-in.
              </p>
            </div>
          </div>
          <span
            className={`text-[10.5px] font-extrabold px-2.5 py-1 rounded-full self-start sm:self-center ${
              passkeys.length > 0
                ? 'bg-emerald-500/15 text-[#0C831F] border border-emerald-500/30'
                : 'bg-amber-500/15 text-amber-600 border border-amber-500/30'
            }`}
          >
            {passkeys.length} Enrolled
          </span>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
          <input
            type="text"
            maxLength={50}
            value={passkeyLabel}
            onChange={(e) => setPasskeyLabel(e.target.value)}
            placeholder="Optional device label (e.g. Rushiraj Phone / Store Laptop)"
            className={`${inputClass} sm:max-w-xs`}
          />
          {!webAuthnReady && (
            <span className="text-[11px] font-semibold text-amber-600">
              Open this page over HTTPS on Chrome/Safari/Edge with biometric hardware to enroll.
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {allowedEmails.map((gmail) => {
            const countForEmail = passkeys.filter((p) => p.email === gmail).length;
            const isWorking = enrollingEmail === gmail;
            return (
              <div
                key={gmail}
                className={`p-4 rounded-xl border flex flex-col justify-between gap-3 ${
                  dark ? 'bg-slate-900/70 border-slate-800' : 'bg-slate-50/80 border-slate-200'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <Mail className="w-3.5 h-3.5 text-[#0C831F] shrink-0" />
                      <span className="text-xs font-extrabold truncate">{gmail}</span>
                    </div>
                    <p className={`text-[11px] mt-1 ${muted}`}>
                      {countForEmail > 0
                        ? `${countForEmail} fingerprint ${countForEmail === 1 ? 'device' : 'devices'} linked`
                        : 'No fingerprint enrolled yet for this Gmail'}
                    </p>
                  </div>
                  <span
                    className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full shrink-0 ${
                      countForEmail > 0
                        ? 'bg-emerald-500/15 text-[#0C831F]'
                        : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                    }`}
                  >
                    {countForEmail > 0 ? 'READY' : 'NOT SET'}
                  </span>
                </div>

                <button
                  type="button"
                  disabled={!webAuthnReady || Boolean(enrollingEmail)}
                  onClick={() => void handleEnrollPasskey(gmail)}
                  className="w-full py-2.5 px-3 rounded-xl text-xs font-extrabold bg-[#0C831F] hover:bg-[#096B19] disabled:opacity-55 text-white flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  {isWorking ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Fingerprint className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {isWorking ? 'Touch Fingerprint Sensor...' : `Add Fingerprint for ${gmail.split('@')[0]}`}
                  </span>
                </button>
              </div>
            );
          })}
        </div>

        {passkeys.length > 0 && (
          <div className="space-y-2 pt-1">
            <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
              Active Fingerprint Passkeys
            </h4>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
              {passkeys.map((pk) => (
                <div
                  key={pk.id}
                  className={`px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs ${
                    dark ? 'bg-slate-900/40' : 'bg-white'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-extrabold truncate">{pk.label}</span>
                      <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-md bg-emerald-500/10 text-[#0C831F]">
                        {pk.email}
                      </span>
                    </div>
                    <p className={`text-[10.5px] mt-0.5 ${muted}`}>
                      Added {new Date(pk.createdAt).toLocaleDateString('en-IN')}
                      {pk.lastUsedAt
                        ? ` • Last used ${new Date(pk.lastUsedAt).toLocaleString('en-IN')}`
                        : ' • Never used yet'}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={deletingPasskeyId === pk.id}
                    onClick={() => void handleDeletePasskey(pk.id)}
                    className="p-2 rounded-lg text-rose-500 hover:bg-rose-500/10 disabled:opacity-50 transition-colors cursor-pointer shrink-0"
                    title="Remove this fingerprint passkey"
                    aria-label={`Remove ${pk.label}`}
                  >
                    {deletingPasskeyId === pk.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* 2. Two-Column Enterprise Controls: Authenticator 2FA + Session Kill-Switch */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Card A: Authenticator App 2FA */}
        <section className={`rounded-2xl border p-5 space-y-4 ${cardBg}`}>
          <div className="flex items-start justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-[#0C831F] flex items-center justify-center shrink-0">
                <Smartphone className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-extrabold text-sm">Authenticator App 2FA (TOTP)</h3>
                <p className={`text-[11px] ${muted}`}>
                  Google Authenticator / Authy • 100% offline &amp; ₹0 SMS cost
                </p>
              </div>
            </div>
            <span
              className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full ${
                posture?.mfaEnabled
                  ? 'bg-emerald-500/15 text-[#0C831F] border border-emerald-500/30'
                  : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {posture?.mfaEnabled ? 'ACTIVE' : 'OFF'}
            </span>
          </div>

          {!posture?.mfaEnabled && !enrollQr && (
            <form onSubmit={handleStartEnroll} className="space-y-3">
              <p className={`text-xs leading-relaxed ${muted}`}>
                Require a rotating 6-digit phone code every time someone signs in to `/admin` or modifies your Merchant UPI / GST settings.
              </p>
              {!posture?.stepUpActive && (
                <div>
                  <label className="block text-[11px] font-bold mb-1">
                    Confirm Current Admin PIN to Generate 2FA Key
                  </label>
                  <input
                    type="password"
                    value={actionPin}
                    onChange={(e) => setActionPin(e.target.value)}
                    placeholder="Enter current security PIN"
                    required
                    className={inputClass}
                  />
                </div>
              )}
              <button
                type="submit"
                disabled={isBusy}
                className="w-full py-2.5 px-4 rounded-xl bg-[#0C831F] hover:bg-[#096B19] text-white font-extrabold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60"
              >
                {isBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
                <span>Start 2FA Authenticator Setup</span>
              </button>
            </form>
          )}

          {enrollQr && enrollManualKey && (
            <form onSubmit={handleConfirmEnroll} className="space-y-3.5">
              <div className="flex flex-col sm:flex-row items-center gap-4 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <div className="bg-white p-2 rounded-xl border border-slate-200 shrink-0">
                  <img
                    src={enrollQr}
                    alt="Scan this 2FA QR code with Google Authenticator"
                    width={148}
                    height={148}
                    className="w-36 h-36 block"
                  />
                </div>
                <div className="space-y-2 text-xs min-w-0 flex-1">
                  <p className="font-bold">1. Scan QR in Google Authenticator</p>
                  <p className={`text-[11px] leading-relaxed ${muted}`}>
                    Generated locally on your server—your secret key is never sent to any external QR site.
                  </p>
                  <div className="flex items-center gap-1.5">
                    <code className="text-[10.5px] font-mono bg-white dark:bg-slate-950 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 truncate flex-1">
                      {enrollManualKey}
                    </code>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(enrollManualKey);
                        setCopiedManual(true);
                        setTimeout(() => setCopiedManual(false), 2000);
                      }}
                      className="p-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 cursor-pointer"
                      title="Copy secret key"
                    >
                      {copiedManual ? <Check className="w-3.5 h-3.5 text-[#0C831F]" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold mb-1">
                  2. Enter 6-Digit Verification Code from App
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={enrollConfirmCode}
                    onChange={(e) => setEnrollConfirmCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="000000"
                    required
                    className={`${inputClass} font-mono tracking-[0.25em] text-center text-sm`}
                  />
                  <button
                    type="submit"
                    disabled={isBusy}
                    className="px-4 py-2 rounded-xl bg-[#0C831F] hover:bg-[#096B19] text-white font-extrabold text-xs shrink-0 cursor-pointer"
                  >
                    Activate 2FA
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setEnrollQr(null);
                  setEnrollManualKey(null);
                  setEnrollConfirmCode('');
                }}
                className={`text-[11px] font-bold ${muted} hover:underline cursor-pointer`}
              >
                Cancel setup
              </button>
            </form>
          )}

          {freshBackupCodes && freshBackupCodes.length > 0 && (
            <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-amber-950 dark:text-amber-200 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                  Save These 8 Single-Use Backup Codes
                </span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(freshBackupCodes.join('\n'));
                    setCopiedCodes(true);
                    setTimeout(() => setCopiedCodes(false), 2000);
                  }}
                  className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-amber-300 flex items-center gap-1 cursor-pointer"
                >
                  {copiedCodes ? <Check className="w-3 h-3 text-[#0C831F]" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedCodes ? 'Copied' : 'Copy All'}</span>
                </button>
              </div>
              <p className="text-[11px] text-amber-900 dark:text-amber-300">
                Use these if you lose your phone. They are shown only once and stored scrypt-hashed.
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 font-mono text-xs font-extrabold text-center">
                {freshBackupCodes.map((c) => (
                  <div
                    key={c}
                    className="py-1.5 px-2 rounded-lg bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800 text-slate-900 dark:text-slate-100"
                  >
                    {c}
                  </div>
                ))}
              </div>
            </div>
          )}

          {posture?.mfaEnabled && !enrollQr && (
            <div className="space-y-3">
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs flex items-center justify-between">
                <span className="font-bold text-[#0C831F]">
                  Backup recovery codes remaining:
                </span>
                <span className="font-mono font-extrabold text-sm">
                  {posture.backupCodesRemaining} / 8
                </span>
              </div>

              <form onSubmit={handleRegenerateCodes} className="space-y-2 pt-1">
                <div className="text-[11px] font-bold">Regenerate Backup Recovery Codes</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {!posture.stepUpActive && (
                    <input
                      type="password"
                      value={actionPin}
                      onChange={(e) => setActionPin(e.target.value)}
                      placeholder="Current PIN"
                      required
                      className={inputClass}
                    />
                  )}
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={actionTotp}
                    onChange={(e) => setActionTotp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="6-digit App code"
                    required
                    className={`${inputClass} font-mono`}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="submit"
                    disabled={isBusy}
                    className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-black dark:bg-slate-800 text-white font-bold text-xs cursor-pointer"
                  >
                    Generate New Backup Codes
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowDisableMfa((v) => !v)}
                    className="text-xs font-bold text-rose-600 hover:underline cursor-pointer"
                  >
                    {showDisableMfa ? 'Cancel Disable' : 'Disable 2FA'}
                  </button>
                </div>
              </form>

              {showDisableMfa && (
                <form
                  onSubmit={handleDisableMfa}
                  className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 space-y-2.5"
                >
                  <div className="text-xs font-extrabold text-rose-600">
                    Confirm PIN &amp; Current Authenticator Code to Disable 2FA
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="password"
                      value={disablePin}
                      onChange={(e) => setDisablePin(e.target.value)}
                      placeholder="Admin PIN"
                      required
                      className={inputClass}
                    />
                    <input
                      type="text"
                      maxLength={10}
                      value={disableTotp}
                      onChange={(e) => setDisableTotp(e.target.value)}
                      placeholder="6-digit code / backup"
                      required
                      className={inputClass}
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isBusy}
                    className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs cursor-pointer"
                  >
                    Confirm Disable 2FA
                  </button>
                </form>
              )}
            </div>
          )}
        </section>

        {/* Card B: Idle Auto-Lock & Emergency Session Kill-Switch */}
        <section className={`rounded-2xl border p-5 space-y-4 ${cardBg}`}>
          <div className="flex items-center gap-2.5 border-b border-slate-100 dark:border-slate-800 pb-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center shrink-0">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-extrabold text-sm">Session Hygiene &amp; Kill Switch</h3>
              <p className={`text-[11px] ${muted}`}>
                Idle screen auto-lock &amp; instant global token invalidation
              </p>
            </div>
          </div>

          <div className="space-y-3 text-xs">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1.5">
              <div className="flex justify-between">
                <span className={muted}>Signed in as:</span>
                <span className="font-bold">{posture?.sessionEmail || '—'}</span>
              </div>
              <div className="flex justify-between">
                <span className={muted}>Device binding:</span>
                <span className="font-bold text-[#0C831F]">
                  {posture?.currentDevice || 'Verified'} (Strict Cookie)
                </span>
              </div>
              <div className="flex justify-between">
                <span className={muted}>Token version:</span>
                <span className="font-mono font-bold">v{posture?.minTokenVersion ?? 1}</span>
              </div>
            </div>

            {/* Idle Auto-Lock Selector */}
            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 font-bold text-xs">
                <Clock className="w-3.5 h-3.5 text-[#0C831F]" />
                <span>Idle Screen Auto-Lock Timer</span>
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {[
                  { mins: 15, label: '15 min' },
                  { mins: 30, label: '30 min' },
                  { mins: 60, label: '60 min' },
                  { mins: 0, label: 'Off' },
                ].map((opt) => (
                  <button
                    key={opt.mins}
                    type="button"
                    onClick={() => onChangeIdleTimeoutMinutes(opt.mins)}
                    className={`py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      idleTimeoutMinutes === opt.mins
                        ? 'bg-[#0C831F] text-white border-[#0C831F]'
                        : dark
                        ? 'bg-slate-900 border-slate-700 text-slate-300'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Lock & Emergency Kill-Switch Actions */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
              <button
                type="button"
                onClick={onLockNow}
                className={`py-2.5 px-3 rounded-xl border font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer ${
                  dark
                    ? 'bg-slate-900 border-slate-700 hover:bg-slate-800 text-slate-200'
                    : 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-800'
                }`}
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Lock Screen Now</span>
              </button>

              <button
                type="button"
                onClick={() => setShowKillConfirm((v) => !v)}
                className="py-2.5 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Kill All Sessions Everywhere</span>
              </button>
            </div>

            {showKillConfirm && (
              <form
                onSubmit={handleRevokeAllSessions}
                className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 space-y-2"
              >
                <p className="text-[11px] font-bold text-rose-600">
                  Lost a phone or shared a browser? Confirm PIN to instantly invalidate ALL active sessions across every device:
                </p>
                <div className="flex gap-2">
                  <input
                    type="password"
                    value={killPin}
                    onChange={(e) => setKillPin(e.target.value)}
                    placeholder="Enter admin PIN"
                    required
                    className={inputClass}
                  />
                  <button
                    type="submit"
                    disabled={isBusy}
                    className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs shrink-0 cursor-pointer"
                  >
                    Revoke All
                  </button>
                </div>
              </form>
            )}
          </div>
        </section>
      </div>

      {/* 3. Persistent Security Audit Trail */}
      <section className={`rounded-2xl border p-5 space-y-4 ${cardBg}`}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Eye className="w-4 h-4 text-[#0C831F]" />
            <div>
              <h3 className="font-extrabold text-sm">Immutable Security &amp; Operations Audit Trail</h3>
              <p className={`text-[11px] ${muted}`}>
                Tracks sign-ins, 2FA events, UPI/GST updates, price/stock edits &amp; order overrides
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
            {(['ALL', 'AUTH', 'SECURITY', 'SETTINGS', 'CATALOG', 'ORDERS'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setAuditFilter(cat)}
                className={`px-2.5 py-1 rounded-lg border transition-colors cursor-pointer ${
                  auditFilter === cat
                    ? 'bg-[#0C831F] text-white border-[#0C831F]'
                    : dark
                    ? 'bg-slate-900 border-slate-700 text-slate-300'
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {filteredLogs.length === 0 ? (
          <div className={`py-8 text-center text-xs ${muted}`}>
            No security audit entries match this filter yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead
                className={`text-[10px] uppercase tracking-wider font-extrabold border-b ${
                  dark ? 'text-slate-400 border-slate-800' : 'text-slate-500 border-slate-100'
                }`}
              >
                <tr>
                  <th className="py-2 pr-3">Time (IST)</th>
                  <th className="py-2 pr-3">Event</th>
                  <th className="py-2 pr-3">Actor &amp; Device</th>
                  <th className="py-2">Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filteredLogs.slice(0, 40).map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                    <td className={`py-2.5 pr-3 whitespace-nowrap font-mono text-[11px] ${muted}`}>
                      {new Date(log.ts).toLocaleString('en-IN', {
                        timeZone: 'Asia/Kolkata',
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="py-2.5 pr-3 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-extrabold ${
                          log.severity === 'critical'
                            ? 'bg-rose-500/15 text-rose-600 border border-rose-500/30'
                            : log.severity === 'warn'
                            ? 'bg-amber-500/15 text-amber-700 border border-amber-500/30'
                            : 'bg-emerald-500/10 text-[#0C831F] border border-emerald-500/20'
                        }`}
                      >
                        {log.action}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="font-bold text-[11px] truncate max-w-[160px]">{log.actorEmail}</div>
                      <div className={`text-[10px] ${muted}`}>
                        {log.device} • {log.ip}
                      </div>
                    </td>
                    <td className="py-2.5 text-[11.5px] leading-snug max-w-md">{log.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
