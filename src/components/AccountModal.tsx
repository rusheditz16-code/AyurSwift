'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { getCustomerStreakBadge } from '@/lib/customerPrefs';
import {
  X,
  PhoneCall,
  MapPin,
  ShieldCheck,
  Package,
  Search,
  CheckCircle2,
  Trash2,
  Loader2,
  Mail,
  RefreshCw,
  Fingerprint,
  Lock,
} from 'lucide-react';
import {
  clearAllLocalCustomerData,
  disableBiometricLock,
  enableBiometricLock,
  isBiometricLockEnabled,
  isBiometricLockSupported,
  touchVaultActivityAndPruneStale,
  verifyBiometricUnlock,
} from '@/lib/secureClientVault';
import { MerchantSettings, Order } from '@/types';
import { LocationInfo } from '@/components/LocationModal';
import { InvoiceModal } from '@/components/InvoiceModal';
import { CustomerOrderCard } from '@/components/CustomerOrderCard';
import {
  getStoredOrders,
  saveStoredOrders,
  lookupOrdersCrossDevice,
  syncOrderStatuses,
} from '@/lib/storefrontStore';
import {
  acceptPrivacyConsent,
  checkPrivacyConsentStatus,
  CONSENT_EVENT_NAME,
} from '@/lib/checkoutGuardClient';

interface AccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: MerchantSettings;
  currentLocation: LocationInfo;
  onOpenLocationModal: () => void;
  onOpenOrderTracking?: () => void;
  onReorder?: (items: { productId: string; quantity: number }[]) => void;
}

export function AccountModal({
  isOpen,
  onClose,
  settings,
  currentLocation,
  onOpenLocationModal,
  onReorder,
}: AccountModalProps) {
  const [activeTab, setActiveTab] = useState<'TRACKING' | 'SETTINGS'>('TRACKING');
  const [searchQuery, setSearchQuery] = useState('');
  const [orders, setOrders] = useState<Order[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastSyncedLabel, setLastSyncedLabel] = useState('just now');
  const [searchStatus, setSearchStatus] = useState<string | null>(null);
  const [accountBillOrder, setAccountBillOrder] = useState<Order | null>(null);
  const [hasConsent, setHasConsent] = useState<boolean>(true);
  const [isAcceptingConsent, setIsAcceptingConsent] = useState(false);
  const [bioSupported, setBioSupported] = useState(false);
  const [bioEnabled, setBioEnabled] = useState(false);
  const [bioUnlocked, setBioUnlocked] = useState(true);
  const [bioMessage, setBioMessage] = useState<string | null>(null);
  const [deviceSession, setDeviceSession] = useState<{
    verified: boolean;
    maskedPhone?: string;
  }>({ verified: false });
  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const handleManualRefresh = useCallback(async () => {
    await Promise.resolve();
    setIsRefreshing(true);
    try {
      const updated = await syncOrderStatuses();
      setOrders(updated);
      setLastSyncedLabel(
        new Date().toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          timeZone: 'Asia/Kolkata',
        })
      );
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      touchVaultActivityAndPruneStale();
      const locked = isBiometricLockEnabled();
      setBioEnabled(locked);
      setBioUnlocked(!locked);
      setBioMessage(null);
      setOrders(getStoredOrders());
      void handleManualRefresh();
    });
    isBiometricLockSupported().then((ok) => {
      if (active) setBioSupported(ok);
    });
    fetch('/api/customer-session', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { verified: false }))
      .then((data) => {
        if (active && data && typeof data.verified === 'boolean') {
          setDeviceSession({
            verified: data.verified,
            maskedPhone: data.maskedPhone,
          });
        }
      })
      .catch(() => {});
    checkPrivacyConsentStatus().then((ok) => {
      if (active) setHasConsent(ok);
    });

    const onConsentAccepted = () => setHasConsent(true);
    window.addEventListener(CONSENT_EVENT_NAME, onConsentAccepted);

    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && !document.hidden) {
        void handleManualRefresh();
      }
    }, 15000);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !accountBillOrder) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      active = false;
      clearInterval(interval);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener(CONSENT_EVENT_NAME, onConsentAccepted);
    };
  }, [isOpen, accountBillOrder, onClose, handleManualRefresh]);

  const handlePerformLookup = async (queryText: string) => {
    const clean = queryText.trim();
    if (!clean) {
      setSearchStatus(null);
      setOrders(getStoredOrders());
      return;
    }

    if (!hasConsent) {
      setSearchStatus('Please accept our Privacy Policy & Essential Security Cookies below to search live orders.');
      return;
    }

    setIsSearching(true);
    setSearchStatus('Searching live store dispatch database...');
    try {
      const results = await lookupOrdersCrossDevice(clean);
      if (results && results.length > 0) {
        setOrders((prev) => {
          const map = new Map<string, Order>();
          prev.forEach((o) => map.set(o.id, o));
          results.forEach((o: Order) => map.set(o.id, o));
          return Array.from(map.values()).sort(
            (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
        });
        setSearchStatus(`Found ${results.length} order(s) for "${clean}"`);
      } else {
        const localMatches = getStoredOrders().filter(
          (o) =>
            o.id.toLowerCase().includes(clean.toLowerCase()) ||
            o.customerPhone.includes(clean.replace(/\D/g, ''))
        );
        setSearchStatus(
          localMatches.length > 0
            ? `Found ${localMatches.length} order(s) on this device`
            : `No orders found matching "${clean}".`
        );
      }
    } catch {
      setSearchStatus('Lookup completed.');
    } finally {
      setIsSearching(false);
    }
  };

  const handleSearchChange = (val: string) => {
    setSearchQuery(val);
    setSearchStatus(null);
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    if (val.trim().length >= 4) {
      searchTimeoutRef.current = setTimeout(() => handlePerformLookup(val), 450);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    handlePerformLookup(searchQuery);
  };

  const handleClearSearch = () => {
    setSearchQuery('');
    setSearchStatus(null);
    setOrders(getStoredOrders());
  };

  if (!isOpen) return null;

  const filteredOrders = searchQuery.trim()
    ? orders.filter(
        (o) =>
          o.id.toLowerCase().includes(searchQuery.toLowerCase().trim()) ||
          o.customerPhone.includes(searchQuery.replace(/\D/g, ''))
      )
    : orders;

  const handleClearLocalData = async () => {
    if (
      window.confirm(
        'Clear saved orders, address, GPS pin, and device session from this phone? (Your placed orders remain safe on our server.)'
      )
    ) {
      await clearAllLocalCustomerData();
      setOrders([]);
      setBioEnabled(false);
      setBioUnlocked(true);
      setDeviceSession({ verified: false });
    }
  };

  const handleToggleBiometricLock = async () => {
    setBioMessage(null);
    if (bioEnabled) {
      const ok = await verifyBiometricUnlock();
      if (!ok) {
        setBioMessage('Biometric verification required to turn off lock.');
        return;
      }
      disableBiometricLock();
      setBioEnabled(false);
      setBioUnlocked(true);
      setBioMessage('Biometric order lock turned off.');
      return;
    }
    const res = await enableBiometricLock();
    if (res.ok) {
      setBioEnabled(true);
      setBioUnlocked(true);
      setBioMessage('Fingerprint / Face ID lock enabled for your health orders.');
    } else if (res.error) {
      setBioMessage(res.error);
    }
  };

  const handleUnlockBiometric = async () => {
    setBioMessage(null);
    const ok = await verifyBiometricUnlock();
    if (ok) {
      setBioUnlocked(true);
    } else {
      setBioMessage('Biometric unlock cancelled or failed. Try again.');
    }
  };

  const handleCancelOrder = async (orderId: string) => {
    const target = orders.find((o) => o.id === orderId);
    const confirmed = window.confirm(
      `Cancel Order ${orderId}?\n\nAs this order has not yet been packed by our Bhavnagar dark store, it will be cancelled immediately.`
    );
    if (!confirmed) return;

    let phoneToVerify = (target?.customerPhone || '').replace(/\D/g, '');
    if (phoneToVerify.length !== 10) {
      const entered = window.prompt(
        'For your security, please enter the 10-digit mobile number used for this order:'
      );
      if (!entered) return;
      phoneToVerify = entered.replace(/\D/g, '').slice(-10);
    }

    try {
      const res = await fetch('/api/orders', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId,
          orderStatus: 'CANCELLED',
          customerPhone: phoneToVerify,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        window.alert(data.error || 'Could not cancel order. Please verify your mobile number.');
        return;
      }

      const updated = orders.map((o) =>
        o.id === orderId ? { ...o, orderStatus: 'CANCELLED' as const } : o
      );
      setOrders(updated);
      saveStoredOrders(updated);
    } catch {
      window.alert('Network error while cancelling order. Please try again.');
    }
  };

  const handleRequestServerErasure = async () => {
    const orderId = window.prompt(
      'Enter the exact Order ID of your delivered/cancelled order to erase your personal details from our servers (e.g. #AS-7K4M9X2P):'
    );
    if (!orderId || !orderId.trim()) return;
    const phone = window.prompt(
      'Enter the 10-digit mobile number used for that order to verify ownership:'
    );
    if (!phone || !phone.trim()) return;

    try {
      const res = await fetch('/api/privacy/erase', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: orderId.trim(),
          customerPhone: phone.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        window.alert(data.error || 'Unable to erase data for that order.');
        return;
      }
      window.alert(data.message || 'Personal details erased from our servers.');
    } catch {
      window.alert('Network error while submitting erasure request.');
    }
  };

  const merchantPhoneClean = (settings.merchantWhatsApp || '919624766242').replace(/\D/g, '');

  return (
    <>
      <div
        className="fixed inset-0 z-70 flex items-end sm:items-center justify-center sm:p-4 bg-slate-950/55 backdrop-blur-xs overscroll-contain animate-fade-in"
        onClick={onClose}
      >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="bg-[#FCFAF2] rounded-t-3xl sm:rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl border border-[#DFD3A7] animate-sheet-up sm:animate-modal-pop flex flex-col max-h-[92vh]"
      >
        {/* Festive Champagne-Ivory Header */}
        <div className="relative p-4 sm:p-5 bg-gradient-to-b from-[#FCFAF0] to-[#F6F1DE] border-b border-[#DFD3A7] flex items-center justify-between shrink-0 overflow-hidden">
          <span aria-hidden="true" className="pointer-events-none absolute top-1.5 left-4 text-[#B7C8CE] text-xs opacity-60">❄</span>
          <span aria-hidden="true" className="pointer-events-none absolute top-2 right-14 text-[#D6B656] text-xs">✦</span>
          <div className="relative z-10 flex items-center gap-3">
            <img
              src="/ayurswift-logo.png"
              alt="AyurSwift"
              width={128}
              height={32}
              className="h-8 w-auto object-contain"
            />
            <div className="border-l border-[#DFD8BC] pl-3">
              <span className="text-[10px] font-extrabold tracking-widest text-[#1C6B35] uppercase block">
                My Account &amp; Orders
              </span>
              <h3 id="account-modal-title" className="text-base font-extrabold text-[#111813] leading-tight">
                Live Dispatch Tracker
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="relative z-10 w-9 h-9 rounded-full bg-[#F5F0DC] hover:bg-[#ECE4C8] border border-[#DFD3A7] text-[#2F3A32] flex items-center justify-center transition-colors cursor-pointer"
            aria-label="Close Account Menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Segmented Tabs */}
        <div className="px-4 py-2.5 bg-[#FCFAF2] border-b border-[#EEE7CC] shrink-0">
          <div className="grid grid-cols-2 bg-[#F1EDE0] border border-[#E1D7B7] p-1 rounded-xl text-xs font-bold">
            <button
              type="button"
              onClick={() => setActiveTab('TRACKING')}
              className={`py-2 rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'TRACKING'
                  ? 'bg-white text-[#111813] shadow-xs'
                  : 'text-[#3A443E] hover:text-[#111813]'
              }`}
            >
              <Package className="w-3.5 h-3.5 text-[#114B30]" />
              <span>My Orders ({orders.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('SETTINGS')}
              className={`py-2 rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'SETTINGS'
                  ? 'bg-white text-[#111813] shadow-xs'
                  : 'text-[#3A443E] hover:text-[#111813]'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#114B30]" />
              <span>Store &amp; Privacy</span>
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="p-4 sm:p-5 space-y-4 text-xs text-gray-700 overflow-y-auto overscroll-contain thin-scrollbar flex-1 bg-[#F8F6F1]">
          {activeTab === 'TRACKING' ? (
            <div className="space-y-3.5">
              {/* Milestone Streak Badge */}
              {(() => {
                const deliveredCount = orders.filter((o) => o.orderStatus !== 'CANCELLED').length;
                const streak = getCustomerStreakBadge(deliveredCount);
                return (
                  <div className="p-3 rounded-2xl bg-[#FAF7F0] border border-[#E6DFD3] flex items-center justify-between gap-2">
                    <span className={`px-2.5 py-0.5 rounded-full border text-[10.5px] font-extrabold ${streak.toneClass}`}>
                      {streak.title}
                    </span>
                    <span className="text-[11px] font-bold text-[#134E3A]">
                      {streak.multiplierText}
                    </span>
                  </div>
                );
              })()}
              {!hasConsent && (
                <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
                  <div className="flex items-start gap-2 min-w-0">
                    <ShieldCheck className="w-4 h-4 text-[#0C831F] shrink-0 mt-0.5" />
                    <span className="text-gray-800 leading-snug">
                      Accept our{' '}
                      <Link href="/privacy" prefetch={false} className="text-[#0C831F] font-bold underline">
                        Privacy Policy
                      </Link>{' '}
                      &amp; essential security cookies to search live orders.
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={isAcceptingConsent}
                    onClick={async () => {
                      setIsAcceptingConsent(true);
                      const ok = await acceptPrivacyConsent();
                      if (ok) {
                        setHasConsent(true);
                        setSearchStatus(null);
                      }
                      setIsAcceptingConsent(false);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-[#0C831F] hover:bg-[#096B19] text-white font-extrabold text-[11px] shrink-0 cursor-pointer disabled:opacity-60"
                  >
                    {isAcceptingConsent ? 'Securing...' : 'Accept & Unlock'}
                  </button>
                </div>
              )}
              <div className="flex items-center justify-between text-[11px] text-gray-500 font-medium px-0.5">
                <span className="flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  <span>Live • Updated {lastSyncedLabel}</span>
                </span>
                <button
                  type="button"
                  onClick={handleManualRefresh}
                  disabled={isRefreshing}
                  className="text-[#0C831F] font-bold flex items-center gap-1 hover:underline cursor-pointer"
                >
                  <RefreshCw className={`w-3 h-3 ${isRefreshing ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
              </div>

              {/* Lookup Form */}
              <form onSubmit={handleSearchSubmit} className="space-y-1.5">
                <label htmlFor="account-order-lookup" className="sr-only">
                  Search orders by Order ID or 10-digit mobile number
                </label>
                <div className="relative flex items-center">
                  <Search className="w-4 h-4 text-gray-400 absolute left-3.5 pointer-events-none" aria-hidden="true" />
                  <input
                    id="account-order-lookup"
                    type="search"
                    aria-label="Search orders by Order ID or 10-digit mobile number"
                    value={searchQuery}
                    onChange={(e) => handleSearchChange(e.target.value)}
                    placeholder="Order ID (#AS-7K4M9X2P) or 10-digit mobile..."
                    className="w-full pl-10 pr-24 py-2.5 text-xs bg-white border border-gray-200 rounded-xl text-gray-900 focus:border-[#0C831F] focus:ring-2 focus:ring-[#0C831F]/15 font-medium"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={handleClearSearch}
                      className="absolute right-18 p-1 text-gray-400 hover:text-gray-700 cursor-pointer"
                      aria-label="Clear search"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={isSearching}
                    className="absolute right-1.5 px-3.5 py-1.5 bg-[#0C831F] hover:bg-[#096B19] text-white font-bold rounded-lg text-[11px] flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    {isSearching ? <Loader2 className="w-3 h-3 animate-spin" /> : 'Track'}
                  </button>
                </div>
                {searchStatus && (
                  <div className="text-[11px] text-[#0C831F] font-semibold px-1 flex items-center gap-1.5">
                    {isSearching && <Loader2 className="w-3 h-3 animate-spin shrink-0" />}
                    <span>{searchStatus}</span>
                  </div>
                )}
              </form>

              {bioEnabled && !bioUnlocked ? (
                <div className="bg-white rounded-2xl border border-[#D4AF37]/55 p-7 text-center space-y-3 shadow-xs">
                  <div className="w-12 h-12 rounded-2xl bg-[#0B2E1E] text-[#F5DFA8] flex items-center justify-center mx-auto border border-[#D4AF37]/60">
                    <Fingerprint className="w-6 h-6" />
                  </div>
                  <h4 className="font-extrabold text-gray-950 text-sm">
                    Health Orders Protected
                  </h4>
                  <p className="text-xs text-gray-600 max-w-xs mx-auto leading-relaxed">
                    Verify with Fingerprint or Face ID to view your private medicine orders and invoices.
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleUnlockBiometric()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B2E1E] hover:bg-[#134E3A] text-[#FAF8F4] text-xs font-extrabold cursor-pointer"
                  >
                    <Lock className="w-3.5 h-3.5 text-[#F5DFA8]" />
                    <span>Unlock with Biometrics</span>
                  </button>
                  {bioMessage && (
                    <p className="text-[11px] font-semibold text-amber-700">{bioMessage}</p>
                  )}
                </div>
              ) : filteredOrders.length === 0 ? (
                <div className="py-10 text-center space-y-2.5 bg-white rounded-2xl border border-gray-200 p-6">
                  <div className="w-12 h-12 bg-[#ECFDF3] text-[#0C831F] rounded-2xl flex items-center justify-center mx-auto">
                    <Package className="w-6 h-6" />
                  </div>
                  <h4 className="font-extrabold text-gray-950 text-sm">No Orders Found</h4>
                  <p className="text-xs text-gray-500 max-w-xs mx-auto leading-relaxed">
                    Orders you place appear here with live dispatch tracking. You can also search by your full Order ID or 10-digit phone number from any device.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredOrders.map((order) => (
                    <CustomerOrderCard
                      key={order.id}
                      order={order}
                      settings={settings}
                      merchantPhoneClean={merchantPhoneClean}
                      onViewBill={(ord) => setAccountBillOrder(ord)}
                      onReorder={
                        onReorder
                          ? (items) => {
                              onReorder(items);
                              onClose();
                            }
                          : undefined
                      }
                      onCancelOrder={handleCancelOrder}
                      onOrderUpdated={(updatedOrder) => {
                        setOrders((prev) =>
                          prev.map((o) => (o.id === updatedOrder.id ? updatedOrder : o))
                        );
                      }}
                    />
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {/* Active Delivery Location */}
              <div className="bg-white rounded-2xl border border-gray-200/90 p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-[#ECFDF3] text-[#0C831F] flex items-center justify-center shrink-0">
                    <MapPin className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="font-extrabold text-gray-950">{currentLocation.area}</div>
                    <div className="text-[11px] text-gray-500">{currentLocation.estimate}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenLocationModal();
                  }}
                  className="text-xs font-extrabold text-[#0C831F] hover:underline cursor-pointer"
                >
                  Change
                </button>
              </div>

              {/* Direct Support */}
              <div className="bg-white rounded-2xl border border-gray-200/90 p-4 space-y-2.5">
                <div className="font-extrabold text-gray-950">Bhavnagar Store Support Desk</div>
                <div className="space-y-1.5 text-xs text-gray-600">
                  <div className="flex items-center gap-2">
                    <PhoneCall className="w-3.5 h-3.5 text-[#0C831F]" />
                    <span>+{merchantPhoneClean} (WhatsApp &amp; Helpline)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Mail className="w-3.5 h-3.5 text-[#0C831F]" />
                    <span>{settings.adminEmail || 'ayurswift.care@gmail.com'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#0C831F]" />
                    <span>Direct UPI (₹0 gateway fee): {settings.merchantUpiId}</span>
                  </div>
                </div>
              </div>

              {/* Privacy, Biometrics & DPDP Control Center */}
              <div className="bg-white rounded-2xl border border-gray-200/90 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-gray-100">
                  <div className="flex items-center gap-2 min-w-0">
                    <ShieldCheck className="w-4 h-4 text-[#0C831F] shrink-0" />
                    <div className="min-w-0">
                      <div className="font-extrabold text-gray-950 text-xs">
                        DPDP Act 2023 &amp; Privacy Shield
                      </div>
                      <div className="text-[10.5px] text-gray-500 truncate">
                        {deviceSession.verified
                          ? `Verified Device • ${deviceSession.maskedPhone || 'Protected'}`
                          : 'Encrypted Transit • Auto-Masked Cross-Device Lookup'}
                      </div>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-extrabold text-[#0C831F] shrink-0">
                    SECURE
                  </span>
                </div>

                {bioSupported && (
                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-gray-100">
                    <div>
                      <div className="font-extrabold text-gray-950 flex items-center gap-1.5">
                        <Fingerprint className="w-3.5 h-3.5 text-[#0C831F]" />
                        <span>Fingerprint / Face ID Order Lock</span>
                      </div>
                      <div className="text-[11px] text-gray-500">
                        Protect private medicine history on shared phones
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleToggleBiometricLock()}
                      className={`px-3 py-1.5 rounded-xl font-bold text-[11px] shrink-0 cursor-pointer ${
                        bioEnabled
                          ? 'bg-emerald-50 text-[#0C831F] border border-emerald-200'
                          : 'bg-[#0B2E1E] text-[#FAF8F4]'
                      }`}
                    >
                      {bioEnabled ? 'Enabled' : 'Enable'}
                    </button>
                  </div>
                )}

                {bioMessage && (
                  <div className="text-[11px] font-semibold text-[#0F5132] bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-1.5">
                    {bioMessage}
                  </div>
                )}

                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-extrabold text-gray-950">Clear This Device</div>
                    <div className="text-[11px] text-gray-500">
                      Wipe local orders, address, GPS pin &amp; device session
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleClearLocalData()}
                    className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Clear</span>
                  </button>
                </div>

                <div className="pt-2.5 border-t border-gray-100 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-extrabold text-gray-950">Server Data Erasure (DPDP)</div>
                    <div className="text-[11px] text-gray-500">
                      Erase your name, phone &amp; address from a completed order
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleRequestServerErasure}
                    className="px-3 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-800 font-bold text-[11px] shrink-0 cursor-pointer"
                  >
                    Erase Data
                  </button>
                </div>

                <div className="pt-2.5 border-t border-gray-100 flex items-center justify-between text-[11px]">
                  <div className="flex flex-wrap items-center gap-3 font-semibold">
                    <Link href="/privacy" prefetch={false} onClick={onClose} className="text-[#0C831F] hover:underline">
                      Privacy Policy
                    </Link>
                    <Link href="/terms" prefetch={false} onClick={onClose} className="text-[#0C831F] hover:underline">
                      Terms &amp; Refunds
                    </Link>
                    <Link href="/grievance" prefetch={false} onClick={onClose} className="text-[#0C831F] hover:underline">
                      Grievance Officer
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
      </div>

      <InvoiceModal
        order={accountBillOrder}
        isOpen={Boolean(accountBillOrder)}
        onClose={() => setAccountBillOrder(null)}
        settings={settings}
        initialFormat="A4"
      />
    </>
  );
}
