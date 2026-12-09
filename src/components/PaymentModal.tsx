'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  CheckCircle2,
  Copy,
  Check,
  QrCode,
  MessageCircle,
  X,
  Receipt,
  Banknote,
  ShieldCheck,
  Loader2,
  Package,
} from 'lucide-react';
import { Order, MerchantSettings } from '@/types';
import {
  generateUpiUri,
  generateWhatsAppOrderUrl,
  getStoredOrders,
  saveStoredOrders,
  submitOrderUtr,
} from '@/lib/storefrontStore';
import { generateQrDataUrl } from '@/lib/qrSvg';
import {
  formatDeliverySlotForDisplay,
  getSlotPaymentDeadlineText,
} from '@/lib/deliverySlots';
import { InvoiceModal } from '@/components/InvoiceModal';
import { OrderPushBanner } from '@/components/OrderPushBanner';

interface PaymentModalProps {
  order: Order | null;
  onClose: () => void;
  settings: MerchantSettings;
  onTrackOrder?: () => void;
  onOrderUpdated?: (order: Order) => void;
}

export function PaymentModal({
  order,
  onClose,
  settings,
  onTrackOrder,
  onOrderUpdated,
}: PaymentModalProps) {
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [copiedAmount, setCopiedAmount] = useState(false);
  const [copiedOrderId, setCopiedOrderId] = useState(false);
  const [showInvoice, setShowInvoice] = useState(false);

  const activeOrderKey = `${order?.id || ''}|${order?.paymentStatus || ''}|${order?.utrNumber || ''}|${order?.deliverySlot || ''}`;
  const [modalOverrides, setModalOverrides] = useState<{
    orderId: string;
    syncKey: string;
    utrNumber?: string;
    savedUtr?: string | null;
    displaySlot?: string;
    slotShiftedNotice?: boolean;
    utrError?: string | null;
    livePaymentStatus?: Order['paymentStatus'];
  }>({ orderId: '', syncKey: '' });

  const isSameOrder = modalOverrides.orderId === (order?.id || '');
  const isSameSync = modalOverrides.syncKey === activeOrderKey;

  const utrNumber =
    isSameOrder && modalOverrides.utrNumber !== undefined
      ? modalOverrides.utrNumber
      : order?.utrNumber || '';
  const savedUtr =
    isSameOrder && modalOverrides.savedUtr !== undefined
      ? modalOverrides.savedUtr
      : order?.utrNumber || null;
  const displaySlot =
    isSameOrder && modalOverrides.displaySlot !== undefined
      ? modalOverrides.displaySlot
      : order?.deliverySlot;
  const slotShiftedNotice = isSameOrder ? Boolean(modalOverrides.slotShiftedNotice) : false;
  const [isSavingUtr, setIsSavingUtr] = useState(false);
  const utrError = isSameSync ? modalOverrides.utrError ?? null : null;
  const livePaymentStatus: Order['paymentStatus'] =
    isSameOrder && modalOverrides.livePaymentStatus !== undefined
      ? modalOverrides.livePaymentStatus
      : order?.paymentStatus || 'PENDING';

  const patchModal = (patch: Partial<typeof modalOverrides>) => {
    setModalOverrides((prev) => ({
      ...(prev.orderId === (order?.id || '') ? prev : { orderId: order?.id || '', syncKey: activeOrderKey }),
      orderId: order?.id || '',
      syncKey: activeOrderKey,
      ...patch,
    }));
  };
  const setUtrNumber = (val: string) => patchModal({ utrNumber: val });
  const setSavedUtr = (val: string | null) => patchModal({ savedUtr: val });
  const setDisplaySlot = (val: string | undefined) => patchModal({ displaySlot: val });
  const setSlotShiftedNotice = (val: boolean) => patchModal({ slotShiftedNotice: val });
  const setUtrError = (val: string | null) => patchModal({ utrError: val });
  const setLivePaymentStatus = (val: Order['paymentStatus']) => patchModal({ livePaymentStatus: val });

  // Live 4-second auto-detection for FamApp notification webhook verification
  useEffect(() => {
    if (!order || order.paymentMethod !== 'UPI' || livePaymentStatus === 'VERIFIED') return;
    let active = true;

    const checkWebhookStatus = async () => {
      try {
        const res = await fetch(
          `/api/orders?ids=${encodeURIComponent(order.id)}&_t=${Date.now()}`,
          { cache: 'no-store' }
        );
        if (!res.ok || !active) return;
        const data = (await res.json()) as { success?: boolean; orders?: Order[] };
        const srv = data?.orders?.[0];
        if (!srv || !active) return;

        if (srv.paymentStatus === 'VERIFIED') {
          setModalOverrides((prev) => ({
            ...(prev.orderId === order.id ? prev : { orderId: order.id, syncKey: activeOrderKey }),
            orderId: order.id,
            syncKey: activeOrderKey,
            livePaymentStatus: 'VERIFIED',
            ...(srv.utrNumber && !savedUtr
              ? { savedUtr: srv.utrNumber, utrNumber: srv.utrNumber }
              : {}),
          }));
          const stored = getStoredOrders();
          const next = stored.map((o) =>
            o.id === order.id
              ? {
                  ...o,
                  paymentStatus: 'VERIFIED' as const,
                  utrNumber: o.utrNumber || srv.utrNumber,
                }
              : o
          );
          saveStoredOrders(next);
          if (onOrderUpdated) {
            onOrderUpdated({
              ...order,
              paymentStatus: 'VERIFIED',
              utrNumber: order.utrNumber || srv.utrNumber,
            });
          }
        }
      } catch {}
    };

    const timer = setInterval(checkWebhookStatus, 4_000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [order, activeOrderKey, livePaymentStatus, savedUtr, onOrderUpdated]);

  const upiQrUri = generateUpiUri({
    upiId: settings.merchantUpiId,
    payeeName: settings.merchantUpiName,
    amount: order?.totalAmount ?? 0,
    orderId: order?.id ?? '',
    includeAmount: false,
  });

  const isOfficialFamAppUpi =
    settings.merchantUpiId.trim().toLowerCase() === '9624766242@fam';

  const qrImageUrl = useMemo(() => {
    if (isOfficialFamAppUpi) return '/famapp-qr.jpg';
    if (!upiQrUri) return '';
    try {
      return generateQrDataUrl(upiQrUri);
    } catch {
      return '';
    }
  }, [isOfficialFamAppUpi, upiQrUri]);

  useEffect(() => {
    if (!order) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !showInvoice) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [order, showInvoice, onClose]);

  const [upiAppLaunched, setUpiAppLaunched] = useState<string | null>(null);

  const upiIntentParams = useMemo(() => {
    const cleanId = settings.merchantUpiId.trim();
    const cleanName = (settings.merchantUpiName || 'AyurSwift Pharmacy').trim();
    const cleanAmt = Number(order?.totalAmount || 0).toFixed(2);
    const cleanNote = `AyurSwift Order ${order?.id || ''}`.trim();
    if (!cleanId || !order) return '';
    return `pa=${encodeURIComponent(cleanId)}&pn=${encodeURIComponent(cleanName)}&am=${encodeURIComponent(cleanAmt)}&cu=INR&tn=${encodeURIComponent(cleanNote)}`;
  }, [settings.merchantUpiId, settings.merchantUpiName, order]);

  if (!order) return null;

  const baseWhatsAppUrl = generateWhatsAppOrderUrl(order, settings.merchantWhatsApp);

  const handleOpenUpiApp = (appName: string) => {
    try {
      navigator.clipboard?.writeText(settings.merchantUpiId);
    } catch {}
    setUpiAppLaunched(appName);
    setTimeout(() => setUpiAppLaunched(null), 5000);
  };

  const handleCopyUpi = () => {
    navigator.clipboard.writeText(settings.merchantUpiId);
    setCopiedUpi(true);
    setTimeout(() => setCopiedUpi(false), 2000);
  };

  const handleCopyAmount = () => {
    navigator.clipboard.writeText(String(order.totalAmount));
    setCopiedAmount(true);
    setTimeout(() => setCopiedAmount(false), 2000);
  };

  const handleCopyOrderId = () => {
    navigator.clipboard.writeText(order.id);
    setCopiedOrderId(true);
    setTimeout(() => setCopiedOrderId(false), 2000);
  };

  const handleSaveUtr = async (): Promise<boolean> => {
    const clean = utrNumber.replace(/[^a-zA-Z0-9]/g, '').trim();
    if (clean.length < 6) {
      setUtrError('Enter at least 6 characters from your UPI Transaction / UTR ID.');
      return false;
    }
    setIsSavingUtr(true);
    setUtrError(null);
    try {
      const updated = await submitOrderUtr(order.id, order.customerPhone, clean);
      setSavedUtr(clean);
      setUtrNumber(clean);
      if (updated?.paymentStatus === 'VERIFIED') {
        setLivePaymentStatus('VERIFIED');
      }
      if (updated?.deliverySlot && updated.deliverySlot !== displaySlot) {
        setDisplaySlot(updated.deliverySlot);
        setSlotShiftedNotice(true);
      }
      if (updated && onOrderUpdated) onOrderUpdated(updated);
      return true;
    } catch (err) {
      setUtrError(err instanceof Error ? err.message : 'Unable to save UTR right now.');
      return false;
    } finally {
      setIsSavingUtr(false);
    }
  };

  const handleWhatsAppConfirmClick = async () => {
    const clean = utrNumber.replace(/[^a-zA-Z0-9]/g, '').trim();
    const popup = window.open('about:blank', '_blank');
    let finalUrl = baseWhatsAppUrl;

    if (order.paymentMethod === 'UPI' && clean.length >= 6) {
      if (clean === savedUtr) {
        finalUrl = `${baseWhatsAppUrl}${encodeURIComponent(`\n\n✅ UPI Paid — UTR / Ref: ${clean}`)}`;
      } else {
        const savedOk = await handleSaveUtr();
        if (savedOk) {
          finalUrl = `${baseWhatsAppUrl}${encodeURIComponent(`\n\n✅ UPI Paid — UTR / Ref: ${clean}`)}`;
        }
      }
    }

    if (popup && !popup.closed) {
      popup.location.href = finalUrl;
    } else {
      window.open(finalUrl, '_blank');
    }
  };

  return (
    <div className="fixed inset-0 z-70 overflow-y-auto overscroll-contain bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-fade-in">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="payment-modal-title"
        className="w-full max-w-md bg-white text-gray-900 rounded-3xl shadow-2xl border border-gray-200 overflow-hidden animate-modal-pop my-auto"
      >
        {/* Success Header */}
        <div className="bg-gradient-to-br from-[#0A6B19] to-[#0C831F] text-white p-6 text-center relative">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close confirmation"
            className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="w-12 h-12 bg-white text-[#0C831F] rounded-2xl flex items-center justify-center mx-auto mb-3 shadow-lg animate-badge-pop">
            <CheckCircle2 className="w-7 h-7 stroke-[2.5]" />
          </div>

          <button
            type="button"
            onClick={handleCopyOrderId}
            title="Copy Order ID"
            className="inline-flex items-center gap-1.5 bg-white/15 hover:bg-white/25 text-emerald-50 font-mono font-bold text-xs px-3 py-0.5 rounded-full border border-white/20 mb-1.5 cursor-pointer transition-colors"
          >
            <span>Order {order.id}</span>
            {copiedOrderId ? (
              <Check className="w-3 h-3 text-amber-300" />
            ) : (
              <Copy className="w-3 h-3" />
            )}
          </button>
          <h2 id="payment-modal-title" className="text-xl sm:text-2xl font-extrabold tracking-tight">
            Order Received!
          </h2>
          <p className="text-xs text-emerald-100 mt-1 max-w-xs mx-auto leading-relaxed">
            Stock is checked before store confirmation and packing begins.
          </p>
        </div>

        <div className="p-5 space-y-4 bg-[#F8F6F1]">
          {/* Order Summary */}
          <div className="bg-white rounded-2xl p-3.5 text-xs space-y-2 border border-gray-200/80 shadow-2xs">
            <div className="flex justify-between items-center">
              <span className="text-gray-500 font-medium">Status</span>
              {livePaymentStatus === 'VERIFIED' ? (
                <span className="bg-emerald-50 text-[#0A5C16] px-2.5 py-0.5 rounded-full text-[10.5px] font-extrabold border border-emerald-200 flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3 text-[#0C831F]" />
                  <span>UPI Payment Verified Automatically ✓</span>
                </span>
              ) : (
                <span className="bg-amber-50 text-amber-800 px-2.5 py-0.5 rounded-full text-[10.5px] font-extrabold border border-amber-200">
                  Awaiting Store Confirmation
                </span>
              )}
            </div>
            <div className="flex justify-between text-gray-600">
              <span>Customer</span>
              <span className="font-bold text-gray-900">{order.customerName}</span>
            </div>
            <div className="flex justify-between text-gray-600 gap-4">
              <span className="shrink-0">Deliver to</span>
              <span className="font-semibold text-gray-900 text-right truncate">
                {order.deliveryAddress}, {order.city}
              </span>
            </div>
            {displaySlot && (
              <div className="flex justify-between items-center text-gray-600 gap-3">
                <span className="shrink-0">Delivery Slot</span>
                <span className="font-extrabold text-[#0A5C16] bg-[#ECFDF3] border border-[#BBF7D0] px-2 py-0.5 rounded-lg text-[11px] text-right">
                  {formatDeliverySlotForDisplay(displaySlot)}
                </span>
              </div>
            )}
            {order.paymentMethod === 'UPI' && displaySlot && !savedUtr && (
              <div className="bg-amber-50 border border-amber-200/90 rounded-xl px-2.5 py-1.5 text-[10.5px] text-amber-900 font-semibold leading-snug">
                Pay &amp; save UTR before{' '}
                <strong className="font-extrabold">
                  {getSlotPaymentDeadlineText(displaySlot)}
                </strong>{' '}
                to lock this slot. Unpaid orders automatically move to the next available slot.
              </div>
            )}
            <div className="flex justify-between items-center border-t border-gray-100 pt-2">
              <span className="font-bold text-gray-700">Total Payable</span>
              <span className="font-extrabold text-lg text-[#0C831F] tabular-nums">
                ₹{order.totalAmount}
              </span>
            </div>
          </div>

          {/* Payment Box */}
          {order.paymentMethod === 'UPI' ? (
            <div className="bg-white border border-gray-200/80 rounded-2xl p-4 text-center space-y-3 shadow-2xs">
              <div className="flex items-center justify-center gap-1.5 text-xs font-extrabold text-gray-900">
                <QrCode className="w-4 h-4 text-[#0C831F]" />
                <span>Pay Exact ₹{order.totalAmount} via Any UPI App (₹0 Fee)</span>
              </div>

              {/* Direct 1-Tap UPI App Intent Buttons (Mobile Instant Pay + Auto-Copy Fallback) */}
              {upiIntentParams && (
                <div className="space-y-1.5">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {[
                      {
                        name: 'GPay',
                        href: `tez://upi/pay?${upiIntentParams}`,
                        cls: 'bg-[#F0F7FF] hover:bg-[#E0EFFF] text-[#1A56DB] border-[#BFDBFE]',
                      },
                      {
                        name: 'PhonePe',
                        href: `phonepe://pay?${upiIntentParams}`,
                        cls: 'bg-[#F5F3FF] hover:bg-[#EDE9FE] text-[#5B21B6] border-[#DDD6FE]',
                      },
                      {
                        name: 'Paytm',
                        href: `paytmmp://pay?${upiIntentParams}`,
                        cls: 'bg-[#ECFEFF] hover:bg-[#CFFAFE] text-[#0E7490] border-[#A5F3FC]',
                      },
                      {
                        name: 'Any UPI App',
                        href: `upi://pay?${upiIntentParams}`,
                        cls: 'bg-[#ECFDF3] hover:bg-[#DCFCE7] text-[#0A5C16] border-[#BBF7D0]',
                      },
                    ].map((app) => (
                      <a
                        key={app.name}
                        href={app.href}
                        onClick={() => handleOpenUpiApp(app.name)}
                        className={`px-2.5 py-2 rounded-xl border text-[11px] font-extrabold transition-all active:scale-95 cursor-pointer flex items-center justify-center gap-1 ${app.cls}`}
                      >
                        <span>{app.name}</span>
                      </a>
                    ))}
                  </div>
                  {upiAppLaunched && (
                    <div className="text-[10.5px] font-bold text-[#0A5C16] bg-[#ECFDF3] border border-[#BBF7D0] rounded-lg px-2.5 py-1">
                      Opening {upiAppLaunched} for ₹{order.totalAmount} (UPI ID also copied to clipboard).
                    </div>
                  )}
                </div>
              )}

              {/* Copy-First Flow (works on GPay, PhonePe, Paytm, FamPay & BHIM without deep-link limits) */}
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2 text-left">
                <div className="flex items-center justify-between gap-2 bg-gray-50 px-3 py-2 rounded-xl border border-gray-200 min-w-0">
                  <div className="min-w-0">
                    <span className="text-[9.5px] text-gray-500 block font-bold uppercase">
                      UPI ID
                    </span>
                    <span className="text-xs font-mono font-bold text-gray-900 block truncate">
                      {settings.merchantUpiId}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyUpi}
                    className="text-xs bg-gray-900 hover:bg-gray-800 text-white font-bold px-3 py-2 rounded-xl transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer active:scale-95"
                  >
                    {copiedUpi ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedUpi ? 'Copied' : 'Copy UPI'}</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleCopyAmount}
                  className="flex items-center justify-between sm:justify-center gap-2 bg-[#ECFDF3] hover:bg-[#DCFCE7] border border-[#BBF7D0] text-[#0A5C16] font-extrabold px-3 py-2 rounded-xl text-xs transition-colors shrink-0 cursor-pointer active:scale-95"
                >
                  <span className="tabular-nums">₹{order.totalAmount}</span>
                  {copiedAmount ? (
                    <Check className="w-3.5 h-3.5 text-[#0C831F]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-[#0C831F]" />
                  )}
                  <span className="text-[11px]">{copiedAmount ? 'Copied' : 'Copy'}</span>
                </button>
              </div>

              <div className="text-left bg-[#ECFDF3]/75 border border-[#BBF7D0] rounded-xl px-3 py-2 text-[11px] text-[#0A5C16] leading-relaxed space-y-0.5">
                <div>
                  <strong>1.</strong> Tap <strong>Copy UPI</strong> above (or scan QR below from another phone).
                </div>
                <div>
                  <strong>2.</strong> Open <strong>GPay, PhonePe, Paytm or FamPay</strong> → tap <strong>Pay UPI ID</strong> → paste &amp; send exact <strong>₹{order.totalAmount}</strong>.
                </div>
                <div>
                  <strong>3.</strong> Return here — payment verifies automatically, or paste your <strong>UTR</strong> below.
                </div>
              </div>

              {qrImageUrl && (
                <div className="inline-block p-2 bg-white rounded-2xl border-2 border-[#0C831F]/20 shadow-xs">
                  <img
                    src={qrImageUrl}
                    alt={`UPI QR code for ${settings.merchantUpiId}`}
                    width={176}
                    height={isOfficialFamAppUpi ? 312 : 176}
                    className={
                      isOfficialFamAppUpi
                        ? 'w-44 h-auto max-h-64 mx-auto rounded-xl object-contain'
                        : 'w-40 h-40 mx-auto rounded-lg object-contain'
                    }
                  />
                  <div className="mt-1.5 text-[10px] text-gray-500 font-bold leading-tight">
                    Scan from another phone • Enter exact ₹{order.totalAmount}
                  </div>
                </div>
              )}

              {/* Auto-Verified Banner OR Manual UTR Fallback */}
              {livePaymentStatus === 'VERIFIED' ? (
                <div className="p-3 rounded-2xl bg-[#ECFDF3] border border-[#BBF7D0] text-left flex items-start gap-2.5 animate-fade-in">
                  <CheckCircle2 className="w-5 h-5 text-[#0C831F] shrink-0 mt-0.5" />
                  <div className="text-xs">
                    <div className="font-extrabold text-[#0A5C16]">
                      Payment of ₹{order.totalAmount} Verified Automatically!
                    </div>
                    <p className="text-[11px] text-emerald-800 mt-0.5 leading-snug">
                      Our store received your UPI transfer notification
                      {savedUtr ? ` (Ref: ${savedUtr})` : ''} and locked your delivery slot.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="pt-1 text-left space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="payment-utr-input" className="text-[10.5px] font-bold text-gray-700 block">
                      Auto-detecting payment... or paste UPI Ref / UTR
                    </label>
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#0C831F]">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      <span>Live listening</span>
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      id="payment-utr-input"
                      type="text"
                      value={utrNumber}
                      onChange={(e) => {
                        setUtrNumber(e.target.value);
                        setUtrError(null);
                      }}
                      placeholder="e.g. 432512345678 or FMPIB..."
                      className="flex-1 px-3 py-2 text-xs bg-gray-50 border border-gray-200 rounded-xl font-mono text-gray-900 placeholder:text-gray-500 focus:bg-white focus:border-[#0C831F] focus:ring-2 focus:ring-[#0C831F]/15"
                    />
                    <button
                      type="button"
                      onClick={handleSaveUtr}
                      disabled={isSavingUtr}
                      className={`px-3 py-2 rounded-xl text-[11px] font-extrabold shrink-0 transition-all cursor-pointer flex items-center gap-1 ${
                        savedUtr && savedUtr === utrNumber.replace(/[^a-zA-Z0-9]/g, '').trim()
                          ? 'bg-emerald-600 text-white'
                          : 'bg-[#0C831F] hover:bg-[#096B19] text-white'
                      }`}
                    >
                      {isSavingUtr ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : savedUtr && savedUtr === utrNumber.replace(/[^a-zA-Z0-9]/g, '').trim() ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>UTR Saved</span>
                        </>
                      ) : (
                        <span>Save UTR</span>
                      )}
                    </button>
                  </div>
                  {utrError && (
                    <p className="text-[10.5px] font-semibold text-rose-600">{utrError}</p>
                  )}
                  {savedUtr && !utrError && (
                    <p className="text-[10.5px] font-semibold text-[#0C831F]">
                      {slotShiftedNotice && displaySlot
                        ? `✓ UTR saved! Because the earlier slot had started, your delivery is now scheduled for ${formatDeliverySlotForDisplay(displaySlot)}.`
                        : '✓ Sent to dark store! Merchant can verify your UTR immediately.'}
                    </p>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-center space-y-1.5">
              <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
                <Banknote className="w-5 h-5" />
              </div>
              <h3 className="font-extrabold text-amber-950 text-sm">
                Cash on Delivery Selected
              </h3>
              <p className="text-xs text-amber-800">
                Please keep exact cash of <strong className="tabular-nums">₹{order.totalAmount}</strong> ready for the Rapido rider.
              </p>
            </div>
          )}

          {/* Action Buttons */}
          <div className="space-y-2">
            <button
              type="button"
              onClick={handleWhatsAppConfirmClick}
              className="w-full bg-[#0C831F] hover:bg-[#096B19] text-white font-extrabold py-3 px-4 rounded-xl text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md shadow-[#0C831F]/25 transition-all active:scale-98 cursor-pointer"
            >
              <MessageCircle className="w-4 h-4" />
              <span>
                {order.paymentMethod === 'UPI'
                  ? "I've Paid — Confirm on WhatsApp"
                  : 'Confirm & Send on WhatsApp'}
              </span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              {onTrackOrder && (
                <button
                  type="button"
                  onClick={onTrackOrder}
                  className="bg-[#ECFDF3] hover:bg-[#DCFCE7] text-[#0C831F] font-bold py-2.5 px-3 rounded-xl text-xs flex items-center justify-center gap-1.5 border border-[#BBF7D0] transition-colors cursor-pointer"
                >
                  <Package className="w-4 h-4" />
                  <span>Track Live Status</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowInvoice(true)}
                className={`bg-white hover:bg-gray-50 text-gray-800 font-bold py-2.5 px-3 rounded-xl text-xs flex items-center justify-center gap-1.5 border border-gray-200 transition-colors cursor-pointer ${
                  onTrackOrder ? '' : 'col-span-2'
                }`}
              >
                <Receipt className="w-4 h-4 text-[#0C831F]" />
                <span>Print Official Bill</span>
              </button>
            </div>
          </div>

          <OrderPushBanner orderIds={[order.id]} compact />

          <div className="flex items-start gap-2 p-2.5 bg-white rounded-xl border border-gray-200/80 text-[10.5px] text-gray-500 leading-relaxed">
            <ShieldCheck className="w-4 h-4 text-[#0C831F] shrink-0 mt-0.5" />
            <span>
              You can track or cancel this order anytime from <strong>Orders</strong> before dark-store packing starts.
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-full py-1.5 text-xs font-bold text-gray-500 hover:text-gray-900 transition-colors cursor-pointer"
          >
            Done &amp; Return to Store
          </button>
        </div>
      </div>

      <InvoiceModal
        order={
          order
            ? {
                ...order,
                paymentStatus: livePaymentStatus,
                utrNumber: savedUtr || order.utrNumber,
                deliverySlot: displaySlot || order.deliverySlot,
              }
            : null
        }
        isOpen={showInvoice}
        onClose={() => setShowInvoice(false)}
        settings={settings}
        initialFormat="A4"
      />
    </div>
  );
}
