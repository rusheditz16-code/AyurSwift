'use client';

import React, { useEffect, useState } from 'react';
import { Bell, BellRing, BellOff, Loader2, Send, Smartphone } from 'lucide-react';
import {
  getAdminPushClientStatus,
  sendAdminTestPushAlert,
  subscribeAdminOrderPushAlerts,
  unsubscribeAdminOrderPushAlerts,
  WebPushSupportStatus,
} from '@/lib/webPushClient';

interface AdminPushAlertBarProps {
  showToast: (type: 'success' | 'error', text: string) => void;
  dark: boolean;
}

export function AdminPushAlertBar({ showToast, dark }: AdminPushAlertBarProps) {
  const [loaded, setLoaded] = useState(false);
  const [status, setStatus] = useState<WebPushSupportStatus>('default');
  const [isEnabled, setIsEnabled] = useState(false);
  const [subscriberCount, setSubscriberCount] = useState(0);
  const [busy, setBusy] = useState<'enable' | 'test' | 'disable' | null>(null);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(async () => {
      const res = await getAdminPushClientStatus();
      if (!active) return;
      setStatus(res.status);
      // Always-on auto-sync: if permission was already granted on this phone, keep server subscription active
      if (res.status === 'granted' && !res.isSubscribedOnServer) {
        const autoSub = await subscribeAdminOrderPushAlerts();
        if (!active) return;
        setIsEnabled(autoSub.ok);
        if (typeof autoSub.subscriberCount === 'number') {
          setSubscriberCount(autoSub.subscriberCount);
        }
      } else {
        setIsEnabled(res.isSubscribedOnServer);
        setSubscriberCount(res.subscriberCount);
      }
      setLoaded(true);
    });
    return () => {
      active = false;
    };
  }, []);

  if (!loaded || status === 'unsupported') return null;

  const handleEnable = async () => {
    if (busy) return;
    setBusy('enable');
    try {
      const res = await subscribeAdminOrderPushAlerts();
      setStatus(res.status);
      if (res.ok) {
        setIsEnabled(true);
        if (typeof res.subscriberCount === 'number') {
          setSubscriberCount(res.subscriberCount);
        }
        showToast('success', 'Mobile new-order alerts enabled on this device!');
      } else {
        showToast('error', res.error || 'Could not enable alerts.');
      }
    } finally {
      setBusy(null);
    }
  };

  const handleTest = async () => {
    if (busy) return;
    setBusy('test');
    try {
      const res = await sendAdminTestPushAlert();
      if (res.ok) {
        showToast('success', 'Test alert sent — check your phone notification bar!');
      } else {
        showToast('error', res.error || 'Test alert failed.');
      }
    } finally {
      setBusy(null);
    }
  };

  const handleDisable = async () => {
    if (busy) return;
    setBusy('disable');
    try {
      const res = await unsubscribeAdminOrderPushAlerts();
      if (res.ok) {
        setIsEnabled(false);
        if (typeof res.subscriberCount === 'number') {
          setSubscriberCount(res.subscriberCount);
        }
        showToast('success', 'New-order alerts paused on this device.');
      } else {
        showToast('error', 'Could not disable alerts right now.');
      }
    } finally {
      setBusy(null);
    }
  };

  if (isEnabled) {
    return (
      <div
        className={`mb-4 rounded-2xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs ${
          dark
            ? 'bg-emerald-950/35 border-emerald-500/30 text-emerald-200'
            : 'bg-[#ECFDF3] border-[#BBF7D0] text-[#0A5C16]'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <BellRing className="w-4 h-4 text-[#0C831F] shrink-0" />
          <span className="font-extrabold">Mobile New-Order Alerts ON</span>
          <span className="text-[11px] opacity-80 hidden sm:inline">
            • {subscriberCount} {subscriberCount === 1 ? 'device' : 'devices'} connected (even when browser is closed)
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleTest()}
            disabled={busy !== null}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0C831F] hover:bg-[#096B19] text-white text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-60"
          >
            {busy === 'test' ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <Send className="w-3 h-3" />
            )}
            <span>Send Test Alert</span>
          </button>
          <button
            type="button"
            onClick={() => void handleDisable()}
            disabled={busy !== null}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-60 ${
              dark
                ? 'border-slate-700 bg-slate-900 text-slate-300 hover:text-white'
                : 'border-emerald-200 bg-white text-slate-600 hover:text-rose-600'
            }`}
          >
            {busy === 'disable' ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <BellOff className="w-3 h-3" />
            )}
            <span>Turn Off</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`mb-4 rounded-2xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
        dark
          ? 'bg-slate-900 border-emerald-500/35 text-slate-100'
          : 'bg-white border-[#BBF7D0] text-slate-900 shadow-2xs'
      }`}
    >
      <div className="flex items-start sm:items-center gap-3 min-w-0">
        <div className="w-9 h-9 rounded-xl bg-[#ECFDF3] border border-[#BBF7D0] text-[#0C831F] flex items-center justify-center shrink-0">
          <Smartphone className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <div className="text-xs sm:text-sm font-extrabold">
            Get Instant Mobile Alerts on Every New Order
          </div>
          <p className={`text-[11px] mt-0.5 leading-snug ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
            {status === 'ios_install_required'
              ? 'On iPhone: tap Share → Add to Home Screen first, then open AyurSwift from your Home Screen and tap Enable.'
              : status === 'denied'
                ? 'Notifications are blocked in browser settings. Allow notifications for ayurswift.in and refresh.'
                : 'Your phone will ring/vibrate with customer name, amount & slot the second an order is placed — even when locked.'}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={() => void handleEnable()}
        disabled={busy !== null || status === 'denied'}
        className="w-full sm:w-auto shrink-0 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0C831F] hover:bg-[#096B19] disabled:opacity-50 text-white text-xs font-extrabold shadow-sm transition-all active:scale-95 cursor-pointer"
      >
        {busy === 'enable' ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : (
          <Bell className="w-3.5 h-3.5" />
        )}
        <span>{busy === 'enable' ? 'Enabling...' : 'Enable Mobile Order Alerts'}</span>
      </button>
    </div>
  );
}
