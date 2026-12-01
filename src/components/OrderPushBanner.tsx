'use client';

import React, { useEffect, useState } from 'react';
import { Bell, BellOff, BellRing, Loader2, Share, Smartphone } from 'lucide-react';
import {
  getWebPushClientState,
  subscribeOrderPushAlerts,
  syncExistingPushForOrders,
  unsubscribeOrderPushAlerts,
  WebPushSupportStatus,
} from '@/lib/webPushClient';

interface OrderPushBannerProps {
  orderIds: string[];
  compact?: boolean;
  autoLinkIfGranted?: boolean;
}

export function OrderPushBanner({
  orderIds,
  compact = false,
  autoLinkIfGranted = true,
}: OrderPushBannerProps) {
  const [status, setStatus] = useState<WebPushSupportStatus | 'loading'>('loading');
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [isWorking, setIsWorking] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const orderIdsKey = orderIds.join(',');

  useEffect(() => {
    let active = true;
    getWebPushClientState().then(async (state) => {
      if (!active) return;
      setStatus(state.status);
      setIsSubscribed(state.isSubscribed);
      if (state.isSubscribed && autoLinkIfGranted && orderIds.length > 0) {
        await syncExistingPushForOrders(orderIds, 'NONE');
      }
    });
    return () => {
      active = false;
    };
  }, [orderIdsKey, autoLinkIfGranted, orderIds]);

  if (status === 'loading' || status === 'unsupported') {
    return null;
  }

  const handleEnable = async () => {
    if (isWorking) return;
    setIsWorking(true);
    setFeedback(null);
    const res = await subscribeOrderPushAlerts(orderIds, 'WELCOME');
    setStatus(res.status);
    setIsSubscribed(res.ok);
    if (!res.ok && res.error) {
      setFeedback(res.error);
    }
    setIsWorking(false);
  };

  const handleDisable = async () => {
    if (isWorking) return;
    setIsWorking(true);
    setFeedback(null);
    await unsubscribeOrderPushAlerts();
    setIsSubscribed(false);
    setIsWorking(false);
  };

  if (status === 'ios_install_required') {
    return (
      <div
        className={`rounded-2xl border border-[#D8CCB7] bg-[#FAF8F4] flex items-start gap-2.5 text-left ${
          compact ? 'p-2.5 text-[11px]' : 'p-3 text-xs'
        }`}
      >
        <Smartphone className="w-4 h-4 text-[#0C831F] shrink-0 mt-0.5" />
        <div className="text-[#4A463E] leading-snug">
          <strong className="text-[#181B18]">Want lock-screen order alerts on iPhone?</strong>{' '}
          Tap <Share className="w-3 h-3 inline text-[#0C831F] mx-0.5" /> <strong>Share</strong> →{' '}
          <strong>Add to Home Screen</strong>, then open AyurSwift.
        </div>
      </div>
    );
  }

  if (status === 'denied') {
    return (
      <div
        className={`rounded-2xl border border-amber-200 bg-amber-50/70 flex items-center gap-2.5 text-left ${
          compact ? 'p-2.5 text-[11px]' : 'p-3 text-xs'
        }`}
      >
        <BellOff className="w-4 h-4 text-amber-700 shrink-0" />
        <span className="text-amber-900 leading-snug">
          Notifications are blocked in browser settings. Allow notifications for <strong>ayurswift.in</strong> to get Packed &amp; Delivery alerts.
        </span>
      </div>
    );
  }

  if (isSubscribed) {
    return (
      <div
        className={`rounded-2xl border border-[#BBF7D0] bg-[#ECFDF3] flex items-center justify-between gap-2.5 text-left ${
          compact ? 'p-2.5' : 'p-3'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-xl bg-[#0C831F] text-white flex items-center justify-center shrink-0">
            <BellRing className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11.5px] font-extrabold text-[#0A5C16] truncate">
              Live Order Alerts Active
            </div>
            <div className="text-[10.5px] text-emerald-800 leading-tight">
              You&apos;ll get notified when Packed, On the way &amp; Delivered.
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={handleDisable}
          disabled={isWorking}
          className="px-2.5 py-1 rounded-lg bg-white/80 hover:bg-white border border-emerald-200 text-[10.5px] font-bold text-[#0A5C16] shrink-0 cursor-pointer disabled:opacity-60"
        >
          {isWorking ? '...' : 'Mute'}
        </button>
      </div>
    );
  }

  return (
    <div
      className={`rounded-2xl border border-[#BBF7D0] bg-gradient-to-r from-[#ECFDF3] to-white flex items-center justify-between gap-2.5 text-left ${
        compact ? 'p-2.5' : 'p-3'
      }`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-8 h-8 rounded-xl bg-white border border-[#BBF7D0] text-[#0C831F] flex items-center justify-center shrink-0 shadow-2xs">
          <Bell className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <div className="text-[11.5px] font-extrabold text-[#181B18] leading-tight">
            Get Packed &amp; Delivery Alerts
          </div>
          <div className="text-[10.5px] text-[#4A463E] leading-tight mt-0.5">
            {feedback || 'Instant notification on this phone when status updates.'}
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={handleEnable}
        disabled={isWorking || orderIds.length === 0}
        className="px-3 py-1.5 rounded-xl bg-[#0C831F] hover:bg-[#096B19] text-white font-extrabold text-[11px] shrink-0 cursor-pointer transition-all active:scale-95 disabled:opacity-50 flex items-center gap-1 shadow-xs"
      >
        {isWorking ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : (
          <Bell className="w-3 h-3" />
        )}
        <span>{isWorking ? 'Enabling' : 'Allow'}</span>
      </button>
    </div>
  );
}
