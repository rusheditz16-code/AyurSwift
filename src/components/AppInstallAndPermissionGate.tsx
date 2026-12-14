'use client';

import React, { useEffect, useState } from 'react';
import { Download, MapPin, Bell, CheckCircle2, ShieldAlert, RefreshCw } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const PERMISSIONS_DONE_KEY = 'ayurswift_permissions_onboarded_v1';

export function AppInstallAndPermissionGate() {
  const [mounted, setMounted] = useState(false);
  const [isStandalone, setIsStandalone] = useState(true);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalling, setIsInstalling] = useState(false);
  const [pendingAutoInstall, setPendingAutoInstall] = useState(false);
  const [showPermissionModal, setShowPermissionModal] = useState(false);
  const [locStatus, setLocStatus] = useState<'prompt' | 'granted' | 'denied'>('prompt');
  const [notifStatus, setNotifStatus] = useState<'default' | 'granted' | 'denied'>('default');
  const [permissionHint, setPermissionHint] = useState('');

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const handleAppInstalled = () => {
      setIsInstalling(false);
      setPendingAutoInstall(false);
      setIsStandalone(true);
      setDeferredPrompt(null);
      setShowPermissionModal(true);
      try {
        window.location.replace(`${window.location.origin}/?source=pwa`);
      } catch {
        // ignore
      }
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);

    Promise.resolve().then(() => {
      setMounted(true);
      setIsStandalone(standalone);

      if (typeof Notification !== 'undefined') {
        setNotifStatus(Notification.permission);
      }
      if (navigator.permissions?.query) {
        navigator.permissions
          .query({ name: 'geolocation' })
          .then((res) => setLocStatus(res.state as 'prompt' | 'granted' | 'denied'))
          .catch(() => {});
      }

      if (standalone) {
        try {
          const done = window.localStorage.getItem(PERMISSIONS_DONE_KEY);
          if (!done) {
            setShowPermissionModal(true);
          }
        } catch {
          // ignore
        }
      }
    });

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  useEffect(() => {
    if (!pendingAutoInstall || !deferredPrompt) return;
    let active = true;
    Promise.resolve().then(async () => {
      if (!active) return;
      setPendingAutoInstall(false);
      setIsInstalling(true);
      try {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice.outcome === 'accepted') {
          setIsStandalone(true);
          setShowPermissionModal(true);
        }
      } finally {
        if (active) {
          setIsInstalling(false);
          setDeferredPrompt(null);
        }
      }
    });
    return () => {
      active = false;
    };
  }, [pendingAutoInstall, deferredPrompt]);

  if (!mounted) return null;

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      setIsInstalling(true);
      try {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice.outcome === 'accepted') {
          setIsStandalone(true);
          setShowPermissionModal(true);
        }
      } finally {
        setIsInstalling(false);
        setDeferredPrompt(null);
      }
    } else {
      setIsInstalling(true);
      setPendingAutoInstall(true);
      window.setTimeout(() => {
        setIsInstalling(false);
        setPendingAutoInstall(false);
      }, 3000);
    }
  };

  const requestLocationPermission = () => {
    setPermissionHint('');
    if (!navigator.geolocation) {
      setPermissionHint('Geolocation is not supported on this device.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      () => {
        setLocStatus('granted');
        setPermissionHint('Location permission granted!');
      },
      (err) => {
        if (err.code === 1) {
          setLocStatus('denied');
          setPermissionHint('Location was blocked. Tap the lock icon in Chrome → Permissions → Location → Allow, then tap Retry.');
        } else {
          // Fallback to network-based location
          navigator.geolocation.getCurrentPosition(
            () => {
              setLocStatus('granted');
              setPermissionHint('Location permission granted!');
            },
            () => {
              setPermissionHint('Could not lock GPS. Please turn on device Location / GPS and tap Retry.');
            },
            { enableHighAccuracy: false, timeout: 10000 }
          );
        }
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const requestNotificationPermission = async () => {
    setPermissionHint('');
    if (typeof Notification === 'undefined') {
      setPermissionHint('Notifications are not supported on this browser.');
      return;
    }
    try {
      const result = await Notification.requestPermission();
      setNotifStatus(result);
      if (result === 'denied') {
        setPermissionHint('Notifications blocked. Enable them in Chrome Site Settings → Notifications → Allow.');
      }
    } catch {
      setPermissionHint('Could not request notification permission.');
    }
  };

  const finishPermissionOnboarding = () => {
    try {
      window.localStorage.setItem(PERMISSIONS_DONE_KEY, '1');
    } catch {
      // ignore
    }
    setShowPermissionModal(false);
  };

  // 1. Install-First Gate for first-time Chrome / mobile browser visitors
  if (!isStandalone) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Install AyurSwift App"
        className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      >
        <div className="w-full max-w-sm bg-white rounded-3xl p-5 shadow-2xl border border-emerald-100 space-y-4 text-center">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#ECFDF5] border border-[#BBF7D0] flex items-center justify-center text-[#0C831F]">
            <Download className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-extrabold text-gray-950">Install AyurSwift App First</h2>
            <p className="text-xs text-gray-600 leading-relaxed">
              Install the lightweight AyurSwift app on your phone for instant 1-tap GPS delivery, live order alerts, and faster checkout.
            </p>
          </div>

          <button
            type="button"
            disabled={isInstalling}
            onClick={handleInstallClick}
            className="w-full py-3 px-4 rounded-2xl bg-[#0C831F] hover:bg-[#096B18] disabled:opacity-75 text-white font-extrabold text-sm shadow-lg shadow-[#0C831F]/25 flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98]"
          >
            <Download className={`w-4 h-4 ${isInstalling ? 'animate-bounce' : ''}`} />
            <span>{isInstalling ? 'Installing AyurSwift...' : 'Install AyurSwift App'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setIsStandalone(true);
              setShowPermissionModal(true);
            }}
            className="text-[11px] font-bold text-gray-500 hover:text-gray-800 underline cursor-pointer"
          >
            Continue in Browser
          </button>
        </div>
      </div>
    );
  }

  // 2. Post-Install Permission Onboarding Modal (Location + Notifications)
  if (showPermissionModal) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Enable App Permissions"
        className="fixed inset-0 z-[100] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      >
        <div className="w-full max-w-sm bg-white rounded-3xl p-5 shadow-2xl border border-emerald-100 space-y-4">
          <div className="space-y-1 text-center">
            <h2 className="text-base font-extrabold text-gray-950">Allow Permissions for Fast Delivery</h2>
            <p className="text-xs text-gray-600">
              Enable Location and Notifications so your address pins accurately and you get live delivery updates.
            </p>
          </div>

          <div className="space-y-2.5">
            {/* Location Permission Row */}
            <div className="p-3 rounded-2xl bg-gray-50 border border-gray-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#ECFDF5] text-[#0C831F] flex items-center justify-center shrink-0">
                  <MapPin className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-gray-900">GPS Location</div>
                  <div className="text-[10.5px] text-gray-500">Auto-pin exact drop address</div>
                </div>
              </div>
              {locStatus === 'granted' ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#0C831F]">
                  <CheckCircle2 className="w-4 h-4" /> Allowed
                </span>
              ) : (
                <button
                  type="button"
                  onClick={requestLocationPermission}
                  className="px-3 py-1.5 rounded-xl bg-[#0C831F] text-white text-[11px] font-extrabold hover:bg-[#096B18] cursor-pointer shrink-0 flex items-center gap-1"
                >
                  {locStatus === 'denied' && <RefreshCw className="w-3 h-3" />}
                  <span>{locStatus === 'denied' ? 'Retry' : 'Allow'}</span>
                </button>
              )}
            </div>

            {/* Notification Permission Row */}
            <div className="p-3 rounded-2xl bg-gray-50 border border-gray-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                  <Bell className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-gray-900">Order Notifications</div>
                  <div className="text-[10.5px] text-gray-500">Live rider &amp; dispatch alerts</div>
                </div>
              </div>
              {notifStatus === 'granted' ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#0C831F]">
                  <CheckCircle2 className="w-4 h-4" /> Allowed
                </span>
              ) : (
                <button
                  type="button"
                  onClick={requestNotificationPermission}
                  className="px-3 py-1.5 rounded-xl bg-[#0C831F] text-white text-[11px] font-extrabold hover:bg-[#096B18] cursor-pointer shrink-0 flex items-center gap-1"
                >
                  {notifStatus === 'denied' && <RefreshCw className="w-3 h-3" />}
                  <span>{notifStatus === 'denied' ? 'Retry' : 'Allow'}</span>
                </button>
              )}
            </div>
          </div>

          {permissionHint && (
            <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 font-semibold flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>{permissionHint}</span>
            </div>
          )}

          <button
            type="button"
            onClick={finishPermissionOnboarding}
            className="w-full py-2.5 rounded-2xl bg-gray-900 hover:bg-gray-800 text-white font-extrabold text-xs cursor-pointer"
          >
            {locStatus === 'granted' && notifStatus === 'granted' ? 'Start Shopping →' : 'Continue to App'}
          </button>
        </div>
      </div>
    );
  }

  return null;
}
