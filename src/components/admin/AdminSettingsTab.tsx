'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  QrCode,
  Mail,
  Check,
  Copy,
  ShieldCheck,
  Smartphone,
  Zap,
  Loader2,
  RefreshCw,
  FileText,
  Receipt,
  Building2,
  Printer,
  Database,
  Sparkles,
  ExternalLink,
} from 'lucide-react';
import { MerchantSettings } from '@/types';
import { isValidIndianGstin } from '@/lib/billing';
import { printThermalTestSlip } from '@/lib/thermalPrint';
import {
  getActiveSeasonalTheme,
  SEASONAL_THEMES,
} from '@/lib/seasonalThemeEngine';

interface WebhookCreditRecord {
  txn_id: string;
  amount: number;
  sender_name: string;
  matched_order_id: string | null;
  raw_summary: string;
  received_at: string;
}

interface StorageStats {
  configured: boolean;
  hasServiceRoleKey: boolean;
  dbImagesCount: number;
  bucketImagesCount: number;
  dbImageBytes: number;
  dbBase64Bytes: number;
  expiredRateLimits: number;
  expiredOtps: number;
}

interface AdminSettingsTabProps {
  settings: MerchantSettings;
  onChangeSettings: (s: MerchantSettings) => void;
  onSaveSettings: (e: React.FormEvent) => void;
  onOpenCredentialReset?: () => void;
  savedToast: boolean;
  isSavingSettings?: boolean;
  dark: boolean;
}

export function AdminSettingsTab({
  settings,
  onChangeSettings,
  onSaveSettings,
  onOpenCredentialReset,
  savedToast,
  isSavingSettings = false,
  dark,
}: AdminSettingsTabProps) {
  const [copiedVpa, setCopiedVpa] = useState(false);
  const [webhookUrl, setWebhookUrl] = useState('');
  const [copiedWebhook, setCopiedWebhook] = useState(false);
  const [copiedJsonBody, setCopiedJsonBody] = useState(false);
  const [recentCredits, setRecentCredits] = useState<WebhookCreditRecord[]>([]);
  const [testNotificationText, setTestNotificationText] = useState(
    'You received Rs.50.0 from DABHI MITALI .. with txn ID FMPIB7008115932. Your FamX a/c balance is Rs.12066.99 on FamApp by Trio'
  );
  const [isTestingWebhook, setIsTestingWebhook] = useState(false);
  const [testWebhookResult, setTestWebhookResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [storageStats, setStorageStats] = useState<StorageStats | null>(null);
  const [isOptimizingStorage, setIsOptimizingStorage] = useState(false);
  const [storageFeedback, setStorageFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const loadStorageStats = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/storage-optimize', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as { success?: boolean; stats?: StorageStats };
      if (data?.success && data.stats) {
        setStorageStats(data.stats);
      }
    } catch {}
  }, []);

  const loadWebhookConfig = useCallback(async () => {
    try {
      const res = await fetch('/api/webhooks/upi-notify', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as {
        success?: boolean;
        webhookUrl?: string;
        recentCredits?: WebhookCreditRecord[];
      };
      if (data?.success) {
        if (data.webhookUrl) setWebhookUrl(data.webhookUrl);
        if (Array.isArray(data.recentCredits)) setRecentCredits(data.recentCredits);
      }
    } catch {}
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) {
        void loadWebhookConfig();
        void loadStorageStats();
      }
    });
    return () => {
      active = false;
    };
  }, [loadWebhookConfig, loadStorageStats]);

  const handleOptimizeStorage = async () => {
    if (isOptimizingStorage) return;
    setIsOptimizingStorage(true);
    setStorageFeedback(null);
    try {
      const res = await fetch('/api/admin/storage-optimize', { method: 'POST' });
      const data = (await res.json()) as {
        success?: boolean;
        error?: string;
        purged?: { rateLimitsDeleted: number; otpsDeleted: number };
        migratedCount?: number;
        migrationBlockedReason?: string | null;
        stats?: StorageStats;
      };
      if (data.stats) setStorageStats(data.stats);
      if (!res.ok || !data.success) {
        setStorageFeedback({
          ok: false,
          message: data.error || 'Unable to run storage optimization.',
        });
      } else {
        const parts: string[] = [];
        const purgedTotal =
          (data.purged?.rateLimitsDeleted || 0) + (data.purged?.otpsDeleted || 0);
        parts.push(`Purged ${purgedTotal} expired security rows`);
        if ((data.migratedCount || 0) > 0) {
          parts.push(`moved ${data.migratedCount} images to Storage bucket`);
        } else if (data.migrationBlockedReason) {
          parts.push(`Bucket offload note: ${data.migrationBlockedReason}`);
        }
        setStorageFeedback({
          ok: !data.migrationBlockedReason || (data.migratedCount || 0) > 0,
          message: parts.join(' • '),
        });
      }
    } catch {
      setStorageFeedback({ ok: false, message: 'Network error while optimizing storage.' });
    } finally {
      setIsOptimizingStorage(false);
    }
  };

  const cardBg = dark
    ? 'bg-[#111827] border-slate-800 text-slate-100'
    : 'bg-white border-slate-200/90 text-slate-900 shadow-2xs';
  const muted = dark ? 'text-slate-400' : 'text-slate-500';
  const inputClass = `w-full px-3 py-2.5 rounded-xl text-xs font-semibold border focus:outline-none focus:border-[#0C831F] focus:ring-2 focus:ring-[#0C831F]/15 ${
    dark
      ? 'bg-slate-900 border-slate-700 text-white'
      : 'bg-slate-50 border-slate-200 text-slate-900 focus:bg-white'
  }`;

  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&margin=6&data=${encodeURIComponent(
    `upi://pay?pa=${settings.merchantUpiId.trim()}&pn=${encodeURIComponent(
      settings.merchantUpiName.trim() || 'AyurSwift'
    )}&cu=INR&tn=AyurSwift%20Payment`
  )}`;

  const handleCopyVpa = () => {
    navigator.clipboard.writeText(settings.merchantUpiId);
    setCopiedVpa(true);
    setTimeout(() => setCopiedVpa(false), 1800);
  };

  const handleCopyWebhookUrl = () => {
    if (!webhookUrl) return;
    navigator.clipboard.writeText(webhookUrl);
    setCopiedWebhook(true);
    setTimeout(() => setCopiedWebhook(false), 2000);
  };

  const macroDroidBodyTemplate = '{"text": "{not_text}"}';

  const handleCopyMacroDroidBody = () => {
    navigator.clipboard.writeText(macroDroidBodyTemplate);
    setCopiedJsonBody(true);
    setTimeout(() => setCopiedJsonBody(false), 2000);
  };

  const handleSimulateWebhook = async () => {
    if (!testNotificationText.trim() || isTestingWebhook) return;
    setIsTestingWebhook(true);
    setTestWebhookResult(null);
    try {
      const res = await fetch('/api/webhooks/upi-notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: testNotificationText }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        message?: string;
        error?: string;
        parsed?: { amount: number; txnId: string; senderName: string };
      };
      if (res.ok && data.success) {
        setTestWebhookResult({
          ok: true,
          message:
            data.message ||
            `Parsed ₹${data.parsed?.amount} (Txn: ${data.parsed?.txnId}) cleanly!`,
        });
        loadWebhookConfig();
      } else {
        setTestWebhookResult({
          ok: false,
          message: data.error || 'Notification did not match FamApp credit format.',
        });
      }
    } catch {
      setTestWebhookResult({
        ok: false,
        message: 'Network error testing webhook.',
      });
    } finally {
      setIsTestingWebhook(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5 items-start">
        {/* Left: Configuration Form */}
        <form
          onSubmit={onSaveSettings}
          className={`lg:col-span-3 rounded-2xl border p-5 space-y-4 ${cardBg}`}
        >
          <div className="pb-3 border-b border-slate-500/15">
            <h2 className="font-extrabold text-base">Storefront, Delivery &amp; UPI Config</h2>
            <p className={`text-xs mt-0.5 ${muted}`}>
              Controls live storefront checkout calculations, WhatsApp routing &amp; UPI QR destination
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">
              Merchant WhatsApp Number (with country code, no +)
            </label>
            <input
              type="text"
              value={settings.merchantWhatsApp}
              onChange={(e) =>
                onChangeSettings({ ...settings, merchantWhatsApp: e.target.value })
              }
              required
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold mb-1">Store UPI ID (VPA)</label>
              <input
                type="text"
                value={settings.merchantUpiId}
                onChange={(e) =>
                  onChangeSettings({ ...settings, merchantUpiId: e.target.value })
                }
                required
                className={`${inputClass} font-mono`}
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">UPI Payee Name</label>
              <input
                type="text"
                value={settings.merchantUpiName}
                onChange={(e) =>
                  onChangeSettings({ ...settings, merchantUpiName: e.target.value })
                }
                required
                className={inputClass}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-bold mb-1">Min Order (₹)</label>
              <input
                type="number"
                min={0}
                value={settings.minOrderValue ?? 149}
                onChange={(e) =>
                  onChangeSettings({ ...settings, minOrderValue: Number(e.target.value) })
                }
                required
                className={`${inputClass} tabular-nums`}
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">In-City Fee (₹)</label>
              <input
                type="number"
                value={settings.cityDeliveryFee}
                onChange={(e) =>
                  onChangeSettings({ ...settings, cityDeliveryFee: Number(e.target.value) })
                }
                required
                className={`${inputClass} tabular-nums`}
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Free Above (₹)</label>
              <input
                type="number"
                value={settings.cityFreeDeliveryAbove}
                onChange={(e) =>
                  onChangeSettings({
                    ...settings,
                    cityFreeDeliveryAbove: Number(e.target.value),
                  })
                }
                required
                className={`${inputClass} tabular-nums`}
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Courier Fee (₹)</label>
              <input
                type="number"
                value={settings.courierDeliveryFee}
                onChange={(e) =>
                  onChangeSettings({ ...settings, courierDeliveryFee: Number(e.target.value) })
                }
                required
                className={`${inputClass} tabular-nums`}
              />
            </div>
          </div>

          {/* Dual Legal Billing & Pan-India GST System */}
          <div className="pt-3 border-t border-slate-500/15 space-y-3.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-[#0C831F]" />
                <div>
                  <h3 className="font-extrabold text-sm">
                    Dual Legal Billing &amp; Pan-India GST System
                  </h3>
                  <p className={`text-[11px] ${muted}`}>
                    Switch anytime between Non-GST Retail Cash Memo and Full GST Tax Invoice (CGST+SGST for Gujarat • IGST outside Gujarat)
                  </p>
                </div>
              </div>
              <span
                className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full ${
                  settings.billingMode === 'GST'
                    ? 'bg-emerald-500/15 text-emerald-500'
                    : 'bg-amber-500/15 text-amber-500'
                }`}
              >
                {settings.billingMode === 'GST' ? 'GST Tax Invoice Active' : 'Non-GST Cash Memo'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onChangeSettings({ ...settings, billingMode: 'NON_GST' })}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  (settings.billingMode || 'NON_GST') === 'NON_GST'
                    ? 'border-[#0C831F] bg-emerald-500/10 ring-1 ring-[#0C831F]'
                    : dark
                      ? 'border-slate-800 bg-slate-900/60 hover:border-slate-700'
                      : 'border-slate-200 bg-slate-50/70 hover:bg-white'
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-extrabold">
                  <Receipt className="w-3.5 h-3.5 text-[#0C831F]" />
                  <span>Mode 1: Non-GST Cash Memo</span>
                </div>
                <p className={`text-[10.5px] mt-1 leading-snug ${muted}`}>
                  Default while unregistered (&lt; ₹40L intra-state Gujarat). Prints clean Retail Cash Memo without GST columns.
                </p>
              </button>

              <button
                type="button"
                onClick={() => onChangeSettings({ ...settings, billingMode: 'GST' })}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  settings.billingMode === 'GST'
                    ? 'border-[#0C831F] bg-emerald-500/10 ring-1 ring-[#0C831F]'
                    : dark
                      ? 'border-slate-800 bg-slate-900/60 hover:border-slate-700'
                      : 'border-slate-200 bg-slate-50/70 hover:bg-white'
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-extrabold">
                  <FileText className="w-3.5 h-3.5 text-[#0C831F]" />
                  <span>Mode 2: Full GST Tax Invoice</span>
                </div>
                <p className={`text-[10.5px] mt-1 leading-snug ${muted}`}>
                  For Pan-India e-commerce. Auto-prints CGST+SGST for Gujarat PINs &amp; IGST for outside-Gujarat PINs + HSN table.
                </p>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold mb-1">
                  Legal Business / Firm Name (on Bills)
                </label>
                <input
                  type="text"
                  value={settings.legalBusinessName || ''}
                  onChange={(e) =>
                    onChangeSettings({ ...settings, legalBusinessName: e.target.value })
                  }
                  placeholder="e.g. AyurSwift Wellness & Ayurvedic Store"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">
                  Sole Proprietor Name (Optional)
                </label>
                <input
                  type="text"
                  value={settings.proprietorName || ''}
                  onChange={(e) =>
                    onChangeSettings({ ...settings, proprietorName: e.target.value })
                  }
                  placeholder="e.g. Rushiraj Dabhi"
                  className={inputClass}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">
                Full Dispatch Store Address (Printed on Invoices)
              </label>
              <input
                type="text"
                value={settings.storeAddress || ''}
                onChange={(e) =>
                  onChangeSettings({ ...settings, storeAddress: e.target.value })
                }
                placeholder="Shop / House No., Area, Bhavnagar, Gujarat - 364001"
                className={inputClass}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold">
                    15-Digit GSTIN {settings.billingMode === 'GST' ? '*' : '(Optional until registered)'}
                  </label>
                  {settings.gstin ? (
                    <span
                      className={`text-[10px] font-bold ${
                        isValidIndianGstin(settings.gstin) ? 'text-emerald-500' : 'text-rose-500'
                      }`}
                    >
                      {isValidIndianGstin(settings.gstin) ? 'Valid GSTIN ✓' : 'Check 15-char format'}
                    </span>
                  ) : null}
                </div>
                <input
                  type="text"
                  maxLength={15}
                  value={settings.gstin || ''}
                  onChange={(e) =>
                    onChangeSettings({
                      ...settings,
                      gstin: e.target.value.toUpperCase().replace(/[^0-9A-Z]/g, ''),
                    })
                  }
                  placeholder="e.g. 24AAAAA0000A1Z5"
                  required={settings.billingMode === 'GST'}
                  className={`${inputClass} font-mono uppercase`}
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Default GST Slab</label>
                <select
                  value={settings.defaultGstRate ?? 12}
                  onChange={(e) =>
                    onChangeSettings({
                      ...settings,
                      defaultGstRate: Number(e.target.value),
                    })
                  }
                  className={inputClass}
                >
                  <option value={5}>5% (Essential / Honey)</option>
                  <option value={12}>12% (Ayurvedic Default)</option>
                  <option value={18}>18% (Personal Care / Soaps)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold mb-1">
                  MSME Udyam Reg. No. (Optional)
                </label>
                <input
                  type="text"
                  value={settings.udyamNumber || ''}
                  onChange={(e) =>
                    onChangeSettings({ ...settings, udyamNumber: e.target.value.toUpperCase() })
                  }
                  placeholder="e.g. UDYAM-GJ-04-0000000"
                  className={`${inputClass} font-mono`}
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">
                  FSSAI Lic. No. (Optional — for Juices/Edibles)
                </label>
                <input
                  type="text"
                  maxLength={20}
                  value={settings.fssaiNumber || ''}
                  onChange={(e) =>
                    onChangeSettings({ ...settings, fssaiNumber: e.target.value })
                  }
                  placeholder="14-digit FSSAI number"
                  className={`${inputClass} font-mono`}
                />
              </div>
            </div>

            <label
              className={`flex items-start gap-2.5 p-3 rounded-xl border text-xs cursor-pointer select-none ${
                dark ? 'bg-slate-900/70 border-slate-800' : 'bg-slate-50 border-slate-200'
              }`}
            >
              <input
                type="checkbox"
                checked={Boolean(settings.restrictCourierToGujarat)}
                onChange={(e) =>
                  onChangeSettings({
                    ...settings,
                    restrictCourierToGujarat: e.target.checked,
                  })
                }
                className="mt-0.5 w-4 h-4 rounded border-slate-400 text-[#0C831F] focus:ring-[#0C831F] cursor-pointer shrink-0"
              />
              <div>
                <div className="font-extrabold">
                  Pause Outside-Gujarat Courier Checkout (Gujarat PINs 36xxxx–39xxxx Only)
                </div>
                <div className={`text-[11px] mt-0.5 leading-snug ${muted}`}>
                  Leave unchecked to accept Pan-India courier orders everywhere. Tick temporarily if you want to restrict courier orders strictly within Gujarat while awaiting GST registration.
                </div>
              </div>
            </label>
          </div>

          {/* Epson TM-T88IV Thermal Printer & Roll Saver Settings */}
          <div className="pt-3 border-t border-slate-500/15 space-y-3.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <Printer className="w-4 h-4 text-[#0C831F]" />
                <div>
                  <h3 className="font-extrabold text-sm">
                    Epson TM-T88IV Thermal Printer &amp; Roll Saver
                  </h3>
                  <p className={`text-[11px] ${muted}`}>
                    Optimized 72mm printable width &amp; Eco Paper-Saver layout (~5.5–8 cm per bill)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => printThermalTestSlip(settings)}
                className="px-3 py-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 text-[11px] font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Test Slip (TM-T88IV)</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onChangeSettings({ ...settings, thermalPaperWidth: '80mm' })}
                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                  (settings.thermalPaperWidth || '80mm') === '80mm'
                    ? 'border-[#0C831F] bg-emerald-500/10 ring-1 ring-[#0C831F]'
                    : dark
                      ? 'border-slate-800 bg-slate-900/60 hover:border-slate-700'
                      : 'border-slate-200 bg-slate-50/70 hover:bg-white'
                }`}
              >
                <div className="text-xs font-extrabold">80mm (Epson TM-T88IV)</div>
                <div className={`text-[10.5px] mt-0.5 ${muted}`}>
                  72mm printable area • Standard 80mm roll
                </div>
              </button>

              <button
                type="button"
                onClick={() => onChangeSettings({ ...settings, thermalPaperWidth: '58mm' })}
                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                  settings.thermalPaperWidth === '58mm'
                    ? 'border-[#0C831F] bg-emerald-500/10 ring-1 ring-[#0C831F]'
                    : dark
                      ? 'border-slate-800 bg-slate-900/60 hover:border-slate-700'
                      : 'border-slate-200 bg-slate-50/70 hover:bg-white'
                }`}
              >
                <div className="text-xs font-extrabold">58mm (Mini Roll)</div>
                <div className={`text-[10.5px] mt-0.5 ${muted}`}>
                  50mm printable area • Compact 2-inch roll
                </div>
              </button>
            </div>

            <div className="space-y-2">
              <label
                className={`flex items-start gap-2.5 p-2.5 rounded-xl border text-xs cursor-pointer select-none ${
                  dark ? 'bg-slate-900/70 border-slate-800' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <input
                  type="checkbox"
                  checked={settings.thermalCompactMode !== false}
                  onChange={(e) =>
                    onChangeSettings({ ...settings, thermalCompactMode: e.target.checked })
                  }
                  className="mt-0.5 w-4 h-4 rounded border-slate-400 text-[#0C831F] focus:ring-[#0C831F] cursor-pointer shrink-0"
                />
                <div>
                  <div className="font-extrabold">
                    Eco Paper-Saver Layout (Smallest Possible Bill — Saves ~55% Roll)
                  </div>
                  <div className={`text-[10.5px] mt-0.5 leading-snug ${muted}`}>
                    Merges header &amp; customer info onto compact 2-column rows and hides redundant Subtotal/FREE lines.
                  </div>
                </div>
              </label>

              <label
                className={`flex items-start gap-2.5 p-2.5 rounded-xl border text-xs cursor-pointer select-none ${
                  dark ? 'bg-slate-900/70 border-slate-800' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <input
                  type="checkbox"
                  checked={settings.thermalShowAddress !== false}
                  onChange={(e) =>
                    onChangeSettings({ ...settings, thermalShowAddress: e.target.checked })
                  }
                  className="mt-0.5 w-4 h-4 rounded border-slate-400 text-[#0C831F] focus:ring-[#0C831F] cursor-pointer shrink-0"
                />
                <div>
                  <div className="font-extrabold">
                    Print Customer Delivery Address on Thermal Slip
                  </div>
                  <div className={`text-[10.5px] mt-0.5 leading-snug ${muted}`}>
                    Recommended ON for Bhavnagar / courier parcel labels. Turn OFF for walk-in counter bills to save 1–2 lines.
                  </div>
                </div>
              </label>

              <label
                className={`flex items-start gap-2.5 p-2.5 rounded-xl border text-xs cursor-pointer select-none ${
                  dark ? 'bg-slate-900/70 border-slate-800' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <input
                  type="checkbox"
                  checked={Boolean(settings.thermalShowLogo)}
                  onChange={(e) =>
                    onChangeSettings({ ...settings, thermalShowLogo: e.target.checked })
                  }
                  className="mt-0.5 w-4 h-4 rounded border-slate-400 text-[#0C831F] focus:ring-[#0C831F] cursor-pointer shrink-0"
                />
                <div>
                  <div className="font-extrabold">
                    Print Store Logo Graphic (OFF Recommended — Saves ~1.4 cm Roll)
                  </div>
                  <div className={`text-[10.5px] mt-0.5 leading-snug ${muted}`}>
                    Keeping logo OFF prints a crisp bold store title directly in monochrome thermal text and saves paper on every receipt.
                  </div>
                </div>
              </label>
            </div>

            <div
              className={`rounded-xl border p-3 text-[10.5px] space-y-1 leading-snug ${
                dark
                  ? 'border-slate-800 bg-slate-900/50 text-slate-300'
                  : 'border-stone-200 bg-stone-50 text-slate-700'
              }`}
            >
              <div className="font-extrabold text-xs">
                Epson TM-T88IV Windows / Chrome Zero-Waste Checklist
              </div>
              <div>• <strong>Paper Size:</strong> <code>Roll Paper 80 x 3276 mm</code> (or <code>80 x 297 mm</code>) in Epson APD driver</div>
              <div>• <strong>Chrome Print Settings:</strong> Margins → <code>None</code> • Headers &amp; footers → <code>OFF</code> • Scale → <code>100%</code></div>
              <div>• <strong>Auto-Cut:</strong> Printer Preferences → Document Settings → Paper Cut → <code>Cut after page</code></div>
              <div>• <strong>Dark Print (Density):</strong> Printer Preferences → Document Settings / Advanced → Print Density → <code>Dark (+20% / Level 4)</code> &amp; Halftoning → <code>None (Threshold)</code></div>
              <div>• <strong>Silent 1-Click Print:</strong> Add <code>--kiosk-printing</code> to Chrome shortcut with TM-T88IV as default printer</div>
            </div>
          </div>

          <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-3.5 text-xs space-y-2.5">
            <div className="font-extrabold text-emerald-700 dark:text-emerald-400">
              Server-Side Admin Credentials &amp; OTP Reset
            </div>
            <p className={`text-[11px] leading-relaxed ${muted}`}>
              Your Admin login email and hashed PIN are verified strictly on the server. To change
              your email or PIN anytime, request a 6-digit recovery OTP sent strictly to your 2
              authorized recovery Gmail accounts.
            </p>
            {onOpenCredentialReset && (
              <button
                type="button"
                onClick={onOpenCredentialReset}
                className="px-3.5 py-2 rounded-lg bg-[#0C831F] hover:bg-[#096B19] text-white font-bold text-[11px] transition-colors cursor-pointer"
              >
                Reset Admin Email or PIN via OTP →
              </button>
            )}
          </div>

          <div className="pt-2 flex items-center justify-between gap-3">
            <button
              type="submit"
              disabled={isSavingSettings}
              className="bg-[#0C831F] hover:bg-[#096B19] disabled:opacity-60 text-white font-extrabold text-xs px-5 py-2.5 rounded-xl shadow-sm transition-all active:scale-95 cursor-pointer inline-flex items-center gap-1.5"
            >
              {isSavingSettings && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{isSavingSettings ? 'Saving to Server...' : 'Save Store & Billing Config'}</span>
            </button>
            {savedToast && (
              <span className="text-xs font-extrabold text-emerald-500 flex items-center gap-1 animate-fade-in">
                <Check className="w-4 h-4" />
                <span>Synced live to server!</span>
              </span>
            )}
          </div>
        </form>

        {/* Right: Live UPI QR Preview & Admin Security Card */}
        <div className="lg:col-span-2 space-y-4">
          <div className={`rounded-2xl border p-5 space-y-4 ${cardBg}`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center">
                  <QrCode className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-extrabold text-sm">Live Bharat UPI QR</h3>
                  <p className={`text-[10.5px] ${muted}`}>Zero-fee direct settlement</p>
                </div>
              </div>
              <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500">
                Active
              </span>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200 flex flex-col items-center gap-2 text-center">
              <img
                src={qrUrl}
                alt={`UPI QR for ${settings.merchantUpiId}`}
                className="w-40 h-40 object-contain"
              />
              <div className="text-[11px] font-bold text-slate-600">
                {settings.merchantUpiName}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 text-xs">
              <code
                className={`px-2.5 py-1.5 rounded-xl font-mono font-bold truncate flex-1 border ${
                  dark
                    ? 'bg-slate-900 border-slate-800 text-emerald-400'
                    : 'bg-slate-50 border-slate-200 text-[#0C831F]'
                }`}
              >
                {settings.merchantUpiId}
              </code>
              <button
                type="button"
                onClick={handleCopyVpa}
                className="px-3 py-1.5 rounded-xl bg-[#0C831F] hover:bg-[#096B19] text-white font-bold text-xs flex items-center gap-1 cursor-pointer shrink-0"
              >
                {copiedVpa ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedVpa ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>

          <div className={`rounded-2xl border p-4 space-y-2 ${cardBg}`}>
            <div className="flex items-center gap-2 text-xs font-extrabold">
              <ShieldCheck className="w-4 h-4 text-emerald-500" />
              <span>Dual-Factor Protected Accounts</span>
            </div>
            <div className={`text-[11px] font-mono flex items-center gap-1.5 ${muted}`}>
              <Mail className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">ayurswift.care@gmail.com</span>
            </div>
            <div className={`text-[11px] font-mono flex items-center gap-1.5 ${muted}`}>
              <Mail className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">rushirajdabhi16@gmail.com</span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Full-Width Card: FamApp by Trio / FamPay Free Auto-Verification Webhook */}
      <div className={`rounded-2xl border p-5 space-y-4 ${cardBg}`}>
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-500/15">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-extrabold text-base">
                  FamApp by Trio / FamPay — Free Auto-Payment Webhook
                </h3>
                <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500">
                  ₹0 Gateway Fee
                </span>
              </div>
              <p className={`text-xs mt-0.5 ${muted}`}>
                Forwards your phone&apos;s FamApp credit notifications to AyurSwift and marks matching UPI orders{' '}
                <strong>VERIFIED ✓</strong> automatically in ~2 seconds (strips your FamX balance for privacy).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={loadWebhookConfig}
            className="px-3 py-1.5 rounded-xl border border-slate-500/25 hover:bg-slate-500/10 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh Logs</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Left: 2-Minute MacroDroid Android Setup */}
          <div className="space-y-3">
            <div className="text-xs font-extrabold flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-amber-500" />
              <span>2-Minute Android Setup (Free MacroDroid App)</span>
            </div>

            <div className="space-y-2 text-[11px] leading-relaxed">
              <div>
                <span className="font-bold">Step 1 (Trigger):</span> Install free{' '}
                <strong>MacroDroid</strong> on Android → Tap <strong>Add Macro</strong> →{' '}
                <strong>Triggers → Device Events → Notification → Notification Received</strong> →
                Select app <strong>FamApp by Trio</strong> → Text content: select{' '}
                <strong>Matches Regex</strong> and paste:{' '}
                <code className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-500 font-mono">
                  (You received Rs|was credited to your account)
                </code>
              </div>

              <div>
                <span className="font-bold">Step 2 (Action — Webhook URL):</span> Go to{' '}
                <strong>Actions → Web Interactions → HTTP Request</strong> → Method:{' '}
                <strong>POST</strong> → Paste your personal signed Webhook URL below:
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={webhookUrl || 'Loading signed webhook URL...'}
                  className={`${inputClass} font-mono text-[11px]`}
                />
                <button
                  type="button"
                  onClick={handleCopyWebhookUrl}
                  disabled={!webhookUrl}
                  className="px-3 py-2 rounded-xl bg-[#0C831F] hover:bg-[#096B19] text-white font-bold text-xs flex items-center gap-1 cursor-pointer shrink-0 disabled:opacity-50"
                >
                  {copiedWebhook ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedWebhook ? 'Copied' : 'Copy URL'}</span>
                </button>
              </div>

              <div>
                <span className="font-bold">Step 3 (Content Body):</span> In HTTP Request →{' '}
                <strong>Content Body</strong> → Content Type:{' '}
                <code className="font-mono">application/json</code> → Paste this body (uses MacroDroid&apos;s{' '}
                <code className="font-mono">{'{not_text}'}</code> notification text variable):
              </div>

              <div className="flex items-center gap-2">
                <code
                  className={`px-3 py-2 rounded-xl font-mono text-xs flex-1 border ${
                    dark
                      ? 'bg-slate-900 border-slate-800 text-emerald-400'
                      : 'bg-slate-50 border-slate-200 text-[#0C831F]'
                  }`}
                >
                  {macroDroidBodyTemplate}
                </code>
                <button
                  type="button"
                  onClick={handleCopyMacroDroidBody}
                  className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs flex items-center gap-1 cursor-pointer shrink-0"
                >
                  {copiedJsonBody ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedJsonBody ? 'Copied' : 'Copy Body'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Right: Live Simulator + Recent FamApp Credits */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold">
                Live FamApp Notification Simulator (Test Auto-Verify)
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    setTestNotificationText(
                      'You received Rs.50.0 from DABHI MITALI .. with txn ID FMPIB7008115932. Your FamX a/c balance is Rs.12066.99 on FamApp by Trio'
                    )
                  }
                  className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-500 cursor-pointer"
                >
                  Format 1 (Received)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setTestNotificationText(
                      'Rs 534.6 was credited to your account with transaction ID FMPIB6913513778. Currently, your account balance is Rs 6615.08 on FamPay.'
                    )
                  }
                  className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-500 cursor-pointer"
                >
                  Format 2 (Credited)
                </button>
              </div>
            </div>

            <textarea
              rows={3}
              value={testNotificationText}
              onChange={(e) => setTestNotificationText(e.target.value)}
              className={`${inputClass} font-mono text-[11px] resize-none`}
              placeholder="Paste a real FamApp notification here to test parsing & auto-verification..."
            />

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSimulateWebhook}
                disabled={isTestingWebhook}
                className="px-4 py-2 rounded-xl bg-[#0C831F] hover:bg-[#096B19] text-white font-extrabold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {isTestingWebhook ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Zap className="w-3.5 h-3.5" />
                )}
                <span>Test Notification Webhook</span>
              </button>
            </div>

            {testWebhookResult && (
              <div
                className={`p-2.5 rounded-xl border text-xs font-bold ${
                  testWebhookResult.ok
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-500'
                    : 'bg-rose-500/10 border-rose-500/30 text-rose-500'
                }`}
              >
                {testWebhookResult.message}
              </div>
            )}

            {recentCredits.length > 0 && (
              <div className="pt-1 space-y-1.5">
                <div className={`text-[11px] font-extrabold ${muted}`}>
                  Recent Received FamApp Webhook Credits ({recentCredits.length})
                </div>
                <div className="max-h-36 overflow-y-auto thin-scrollbar space-y-1.5">
                  {recentCredits.map((c) => (
                    <div
                      key={c.txn_id}
                      className={`px-3 py-2 rounded-xl border text-[11px] flex items-center justify-between gap-2 ${
                        dark
                          ? 'bg-slate-900/70 border-slate-800'
                          : 'bg-slate-50 border-slate-200/80'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-bold truncate">
                          ₹{c.amount} • <span className="font-mono">{c.txn_id}</span>
                        </div>
                        <div className={`text-[10px] truncate ${muted}`}>
                          {c.sender_name ? `From: ${c.sender_name}` : 'FamPay Credit'}
                        </div>
                      </div>
                      {c.matched_order_id ? (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 font-extrabold text-[10px] shrink-0">
                          Verified {c.matched_order_id} ✓
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-500 font-bold text-[10px] shrink-0">
                          Ready to Match
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Database Storage & Image Bucket Optimizer */}
      <div className={`rounded-2xl border p-5 space-y-4 ${cardBg}`}>
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-500/15">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center shrink-0">
              <Database className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-extrabold text-sm">
                Database Storage &amp; Image Bucket Optimizer
              </h3>
              <p className={`text-[11px] ${muted}`}>
                Images auto-compress to 720px WebP (max 3/product) • Expired security rows auto-purge every 15 min.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleOptimizeStorage}
            disabled={isOptimizingStorage}
            className="px-4 py-2 rounded-xl bg-[#0C831F] hover:bg-[#096B19] text-white font-extrabold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-60 shrink-0"
          >
            {isOptimizingStorage ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" />
            )}
            <span>Clean &amp; Offload to Bucket</span>
          </button>
        </div>

        {storageStats && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className={`p-3 rounded-xl border ${dark ? 'border-slate-800 bg-slate-900/60' : 'border-slate-200 bg-slate-50'}`}>
              <div className={`text-[10.5px] font-bold ${muted}`}>Images in Postgres</div>
              <div className="text-sm font-extrabold mt-0.5 tabular-nums">
                {storageStats.dbImagesCount} ({(storageStats.dbBase64Bytes / 1024 / 1024).toFixed(2)} MB)
              </div>
            </div>
            <div className={`p-3 rounded-xl border ${dark ? 'border-slate-800 bg-slate-900/60' : 'border-slate-200 bg-slate-50'}`}>
              <div className={`text-[10.5px] font-bold ${muted}`}>In Storage Bucket</div>
              <div className="text-sm font-extrabold mt-0.5 tabular-nums text-emerald-500">
                {storageStats.bucketImagesCount} files
              </div>
            </div>
            <div className={`p-3 rounded-xl border ${dark ? 'border-slate-800 bg-slate-900/60' : 'border-slate-200 bg-slate-50'}`}>
              <div className={`text-[10.5px] font-bold ${muted}`}>Expired Security Rows</div>
              <div className="text-sm font-extrabold mt-0.5 tabular-nums">
                {storageStats.expiredRateLimits + storageStats.expiredOtps}
              </div>
            </div>
            <div className={`p-3 rounded-xl border ${dark ? 'border-slate-800 bg-slate-900/60' : 'border-slate-200 bg-slate-50'}`}>
              <div className={`text-[10.5px] font-bold ${muted}`}>Bucket Service Key</div>
              <div className={`text-xs font-extrabold mt-1 ${storageStats.hasServiceRoleKey ? 'text-emerald-500' : 'text-amber-500'}`}>
                {storageStats.hasServiceRoleKey ? 'Connected ✓' : 'Add SUPABASE_SERVICE_ROLE_KEY'}
              </div>
            </div>
          </div>
        )}

        {storageFeedback && (
          <div
            className={`p-2.5 rounded-xl border text-xs font-bold ${
              storageFeedback.ok
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-500'
                : 'bg-amber-500/10 border-amber-500/30 text-amber-600'
            }`}
          >
            {storageFeedback.message}
          </div>
        )}
      </div>

      {/* Automated Seasonal & Festival Theme Manager (Full-Year IST Calendar + 1-Tap Live Preview) */}
      <div className={`rounded-2xl border p-5 space-y-4 ${cardBg}`}>
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-500/15">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-extrabold text-base">
                  Seasonal &amp; Festival Theme Manager
                </h3>
                <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500">
                  AUTO IST • 13 SEASONS
                </span>
              </div>
              <p className={`text-xs mt-0.5 ${muted}`}>
                Themes switch automatically at IST midnight all year. Tap <strong>Preview Live</strong> on any festival to inspect it immediately without affecting customers.
              </p>
            </div>
          </div>
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-1.5 rounded-xl bg-[#0C831F] hover:bg-[#096B19] text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
          >
            <span>Open Live Store</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {Object.values(SEASONAL_THEMES).map((theme) => {
            const isCurrent = getActiveSeasonalTheme().id === theme.id;
            return (
              <div
                key={theme.id}
                className={`rounded-2xl border overflow-hidden flex flex-col justify-between transition-all ${
                  isCurrent
                    ? 'border-emerald-500 ring-2 ring-emerald-500/20'
                    : dark
                    ? 'border-slate-800 bg-slate-900/50'
                    : 'border-slate-200 bg-slate-50/70'
                }`}
              >
                <div
                  className="h-3 w-full"
                  style={{
                    background:
                      theme.headerRibbonGradient || theme.heroGlowGradient,
                  }}
                />
                <div className="p-3.5 space-y-2.5 flex-1 flex flex-col justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold text-xs leading-tight">
                        {theme.label}
                      </span>
                      {isCurrent && (
                        <span className="text-[9.5px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-500 text-white shrink-0">
                          ACTIVE NOW
                        </span>
                      )}
                    </div>
                    <div className={`text-[11px] font-semibold ${muted}`}>
                      {theme.dateWindow}
                    </div>
                    <div className="flex items-center gap-1 pt-0.5">
                      {theme.cartLeafPalette.slice(0, 5).map((hex, i) => (
                        <span
                          key={i}
                          className="w-3 h-3 rounded-full border border-black/15"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  </div>

                  <a
                    href={`/?season=${theme.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`w-full py-1.5 px-3 rounded-xl text-[11px] font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors ${
                      dark
                        ? 'bg-slate-800 hover:bg-slate-700 text-white'
                        : 'bg-white hover:bg-emerald-50 text-[#0C831F] border border-slate-200'
                    }`}
                  >
                    <span>Preview Live</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
