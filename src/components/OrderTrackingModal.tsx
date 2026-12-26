'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { X, Package, Search, Loader2, RefreshCw, ShieldCheck, Lock, Fingerprint } from 'lucide-react';
import {
  isBiometricLockEnabled,
  touchVaultActivityAndPruneStale,
  verifyBiometricUnlock,
} from '@/lib/secureClientVault';
import { useSeasonalTheme } from '@/lib/useSeasonalTheme';
import { Order, MerchantSettings } from '@/types';
import { InvoiceModal } from '@/components/InvoiceModal';
import { CustomerOrderCard } from '@/components/CustomerOrderCard';
import { OrderPushBanner } from '@/components/OrderPushBanner';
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

interface OrderTrackingModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: MerchantSettings;
  onReorder: (items: { productId: string; quantity: number }[]) => void;
  initialTrackQuery?: string;
}

export function OrderTrackingModal({
  isOpen,
  onClose,
  settings,
  onReorder,
  initialTrackQuery = '',
}: OrderTrackingModalProps) {
  const activeSeason = useSeasonalTheme();
  const [searchId, setSearchId] = useState('');
  const [orders, setOrders] = useState<Order[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastSyncedLabel, setLastSyncedLabel] = useState('just now');
  const [searchStatus, setSearchStatus] = useState<string | null>(null);
  const [viewingBillOrder, setViewingBillOrder] = useState<Order | null>(null);
  const [hasConsent, setHasConsent] = useState<boolean>(true);
  const [isAcceptingConsent, setIsAcceptingConsent] = useState(false);
  const [bioEnabled, setBioEnabled] = useState(false);
  const [bioUnlocked, setBioUnlocked] = useState(true);
  const [bioMessage, setBioMessage] = useState<string | null>(null);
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
    checkPrivacyConsentStatus().then((ok) => {
      if (active) setHasConsent(ok);
    });

    const onConsentAccepted = () => setHasConsent(true);
    window.addEventListener(CONSENT_EVENT_NAME, onConsentAccepted);

    // Visibility-aware 15s live auto-refresh while open
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && !document.hidden) {
        void handleManualRefresh();
      }
    }, 15000);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !viewingBillOrder) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      active = false;
      clearInterval(interval);
      if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener(CONSENT_EVENT_NAME, onConsentAccepted);
    };
  }, [isOpen, viewingBillOrder, onClose, handleManualRefresh]);

  const handlePerformLookup = useCallback(
    async (queryText: string) => {
      const clean = queryText.trim();
      if (!clean) {
        setSearchStatus(null);
        setOrders(getStoredOrders());
        return;
      }

      if (!hasConsent) {
        setSearchStatus(
          'Please accept our Privacy Policy & Essential Security Cookies below to search live orders.'
        );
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
    },
    [hasConsent]
  );

  useEffect(() => {
    if (!isOpen || !initialTrackQuery) return;
    let active = true;
    const clean = initialTrackQuery.trim();
    Promise.resolve().then(() => {
      if (!active) return;
      if (!clean || clean.toLowerCase() === 'orders') {
        setSearchId('');
        setSearchStatus(null);
        return;
      }
      setSearchId(clean);
      const existsLocally = getStoredOrders().some(
        (o) => o.id.toLowerCase() === clean.toLowerCase()
      );
      if (!existsLocally) {
        void handlePerformLookup(clean);
      }
    });
    return () => {
      active = false;
    };
  }, [isOpen, initialTrackQuery, handlePerformLookup]);

  const handleSearchChange = (val: string) => {
    setSearchId(val);
    setSearchStatus(null);
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    if (val.trim().length >= 4) {
      searchTimeoutRef.current = setTimeout(() => handlePerformLookup(val), 450);
    }
  };

  const handleCancelOrder = async (orderId: string) => {
    const target = orders.find((o) => o.id === orderId);
    if (!window.confirm(`Cancel Order ${orderId}?`)) return;

    let phoneToVerify = (target?.customerPhone || '').replace(/\D/g, '');
    if (phoneToVerify.length !== 10) {
      const entered = window.prompt(
        'For your security, enter the 10-digit mobile number used for this order:'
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

  const handleUnlockBiometric = async () => {
    setBioMessage(null);
    const ok = await verifyBiometricUnlock();
    if (ok) {
      setBioUnlocked(true);
    } else {
      setBioMessage('Biometric unlock cancelled or failed. Try again.');
    }
  };

  if (!isOpen) return null;

  const filteredOrders = searchId.trim()
    ? orders.filter(
        (o) =>
          o.id.toLowerCase().includes(searchId.toLowerCase().trim()) ||
          o.customerPhone.includes(searchId.replace(/\D/g, ''))
      )
    : orders;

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
        aria-labelledby="order-tracking-title"
        onClick={(e) => e.stopPropagation()}
        className="bg-[#FCFAF3] rounded-t-3xl sm:rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl border border-[#DFD3A7] animate-sheet-up sm:animate-modal-pop flex flex-col max-h-[90vh]"
      >
        {/* Festive Header */}
        <div className="relative p-4 sm:p-5 bg-gradient-to-b from-[#FCFAF0] to-[#F6F1DE] border-b border-[#DFD3A7] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="relative w-10 h-10 rounded-xl bg-gradient-to-br from-[#E7F3EC] to-[#D3EBDD] border border-[#C3E2D0] text-[#0F442A] flex items-center justify-center">
              <Package className="w-5 h-5" />
              {activeSeason.isChristmas && (
                <span aria-hidden="true" className="absolute -top-2 -right-1.5 text-sm leading-none">🎅</span>
              )}
            </div>
            <div>
              <h3 id="order-tracking-title" className="font-extrabold text-[#0F442A] text-base flex items-center gap-1">
                <span>Live Order Tracking</span>
                <span aria-hidden="true" className="text-xs">✨</span>
              </h3>
              <p className="text-[11px] text-[#526158] font-medium flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <span>Live • Updated {lastSyncedLabel}</span>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleManualRefresh}
              disabled={isRefreshing}
              className="px-2.5 py-1.5 rounded-full bg-[#ECFDF3] hover:bg-[#DCFCE7] text-[#0C831F] text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
              title="Refresh live status"
            >
              <RefreshCw className={`w-3 h-3 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-600 flex items-center justify-center cursor-pointer"
              aria-label="Close tracking"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto overscroll-contain thin-scrollbar flex-1 bg-[#F8F6F1]">
          {bioEnabled && !bioUnlocked ? (
            <div className="bg-white rounded-2xl border border-[#DFD3A7] p-7 text-center space-y-3 shadow-xs my-4">
              <div className="w-14 h-14 rounded-2xl bg-[#ECF4F1] border border-[#CBE4D2] text-[#0F5132] flex items-center justify-center mx-auto">
                <Fingerprint className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <h4 className="font-extrabold text-[#111813] text-sm">
                  Orders Protected by Biometric Lock
                </h4>
                <p className="text-xs text-[#5C635E] max-w-xs mx-auto leading-relaxed">
                  Verify with your Fingerprint or Face ID to view your private medicine orders on this device.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleUnlockBiometric()}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#0B2E1E] hover:bg-[#134E3A] text-[#FAF8F4] border border-[#C9A25B]/60 text-xs font-extrabold cursor-pointer transition-colors"
              >
                <Lock className="w-3.5 h-3.5 text-[#F5DFA8]" />
                <span>Unlock with Biometrics</span>
              </button>
              {bioMessage && (
                <p className="text-[11px] font-semibold text-amber-700">{bioMessage}</p>
              )}
            </div>
          ) : (
            <>
          {!hasConsent && (
            <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
              <div className="flex items-start gap-2 min-w-0">
                <ShieldCheck className="w-4 h-4 text-[#0C831F] shrink-0 mt-0.5" />
                <span className="text-gray-800 leading-snug">
                  Accept our{' '}
                  <Link href="/privacy" prefetch={false} className="text-[#0C831F] font-bold underline">
                    Privacy Policy
                  </Link>{' '}
                  &amp; essential security cookies to search or update orders.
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

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
              handlePerformLookup(searchId);
            }}
            className="space-y-1.5"
          >
            <label htmlFor="order-tracking-lookup" className="sr-only">
              Search by Order ID or 10-digit mobile number
            </label>
            <div className="relative flex items-center">
              <Search className="w-4 h-4 text-gray-400 absolute left-3.5 pointer-events-none" aria-hidden="true" />
              <input
                id="order-tracking-lookup"
                type="search"
                aria-label="Search orders by Order ID or 10-digit mobile number"
                value={searchId}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder="Order ID (#AS-7K4M9X2P) or 10-digit mobile..."
                className="w-full pl-10 pr-24 py-2.5 text-xs bg-white border border-gray-200 rounded-xl focus:border-[#0C831F] focus:ring-2 focus:ring-[#0C831F]/15 font-medium"
              />
              <button
                type="submit"
                disabled={isSearching}
                className="absolute right-1.5 px-3.5 py-1.5 bg-[#0C831F] hover:bg-[#096B19] text-white font-bold rounded-lg text-[11px] cursor-pointer disabled:opacity-50"
              >
                {isSearching ? <Loader2 className="w-3 h-3 animate-spin" /> : 'Track'}
              </button>
            </div>
            {searchStatus && (
              <div className="text-[11px] text-[#0C831F] font-semibold px-1">{searchStatus}</div>
            )}
          </form>

          {orders.length > 0 && (
            <OrderPushBanner
              orderIds={orders.map((o) => o.id)}
              compact
            />
          )}

          {filteredOrders.length === 0 ? (
            <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-[#ECFDF3] text-[#0C831F] flex items-center justify-center mx-auto">
                <Package className="w-6 h-6" />
              </div>
              <h4 className="font-extrabold text-sm text-gray-950">No Orders Yet</h4>
              <p className="text-xs text-gray-500 max-w-xs mx-auto">
                Place an order or search with your full Order ID or 10-digit phone number to view live dispatch progress.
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
                  onViewBill={(ord) => setViewingBillOrder(ord)}
                  onReorder={(items) => {
                    onReorder(items);
                    onClose();
                  }}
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
            </>
          )}
        </div>
      </div>
      </div>

      <InvoiceModal
        order={viewingBillOrder}
        isOpen={Boolean(viewingBillOrder)}
        onClose={() => setViewingBillOrder(null)}
        settings={settings}
        initialFormat="A4"
      />
    </>
  );
}
