'use client';

import React, { useEffect, useState } from 'react';
import { Download, MapPin, Bell, CheckCircle2, Share, MoreVertical } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const PERMISSIONS_DONE_KEY = 'ayurswift_permissions_onboarded_v1';
const PWA_INSTALLED_KEY = 'ayurswift_pwa_installed_v1';

export function AppInstallAndPermissionGate() {
  const [mounted, setMounted] = useState(false);
  const [isStandalone, setIsStandalone] = useState(true);
  const [isAlreadyInstalled, setIsAlreadyInstalled] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [showManualGuide, setShowManualGuide] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalling, setIsInstalling] = useState(false);
  const [installedToast, setInstalledToast] = useState(false);
  const [showPermissionModal, setShowPermissionModal] = useState(false);
  const [locStatus, setLocStatus] = useState<'prompt' | 'granted' | 'denied'>('prompt');
  const [notifStatus, setNotifStatus] = useState<'default' | 'granted' | 'denied'>('default');
  const [permissionHint, setPermissionHint] = useState('');

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;

    const ua = navigator.userAgent || '';
    const iosDevice =
      /iphone|ipad|ipod/i.test(ua) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalling(false);
      setIsStandalone(true);
      setIsAlreadyInstalled(true);
      setDeferredPrompt(null);
      setShowManualGuide(false);
      try {
        window.localStorage.setItem(PWA_INSTALLED_KEY, '1');
      } catch {
        // ignore
      }
      setInstalledToast(true);
      window.setTimeout(() => setInstalledToast(false), 5000);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);

    Promise.resolve().then(() => {
      setMounted(true);
      setIsStandalone(standalone);
      setIsIos(iosDevice);

      if (standalone) {
        setIsAlreadyInstalled(true);
        try {
          window.localStorage.setItem(PWA_INSTALLED_KEY, '1');
        } catch {
          // ignore
        }
      } else {
        try {
          if (window.localStorage.getItem(PWA_INSTALLED_KEY) === '1') {
            setIsAlreadyInstalled(true);
          }
        } catch {
          // ignore
        }

        const navWithApps = navigator as Navigator & {
          getInstalledRelatedApps?: () => Promise<Array<{ id?: string; platform?: string; url?: string }>>;
        };
        if (typeof navWithApps.getInstalledRelatedApps === 'function') {
          navWithApps
            .getInstalledRelatedApps()
            .then((apps) => {
              if (Array.isArray(apps) && apps.length > 0) {
                setIsAlreadyInstalled(true);
              }
            })
            .catch(() => {});
        }
      }

      if (typeof Notification !== 'undefined') {
        setNotifStatus(Notification.permission);
      }
      if (navigator.permissions?.query) {
        navigator.permissions
          .query({ name: 'geolocation' })
          .then((res) => setLocStatus(res.state as 'prompt' | 'granted' | 'denied'))
          .catch(() => {});
      }

      // Only show permission onboarding inside the installed PWA once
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

  if (!mounted) return null;

  const handleInstallClick = async () => {
    if (isInstalling) return;
    if (deferredPrompt) {
      setIsInstalling(true);
      try {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice.outcome === 'accepted') {
          setDeferredPrompt(null);
          setIsAlreadyInstalled(true);
          setShowManualGuide(false);
          try {
            window.localStorage.setItem(PWA_INSTALLED_KEY, '1');
          } catch {
            // ignore
          }
          setInstalledToast(true);
          window.setTimeout(() => setInstalledToast(false), 5000);
        }
      } finally {
        setIsInstalling(false);
      }
      return;
    }
    setShowManualGuide((v) => !v);
  };

  const requestLocationPermission = () => {
    setPermissionHint('');
    if (!navigator.geolocation) return;
    const savePos = (pos: GeolocationPosition) => {
      setLocStatus('granted');
      const coords = {
        lat: Number(pos.coords.latitude.toFixed(6)),
        lng: Number(pos.coords.longitude.toFixed(6)),
      };
      try {
        window.localStorage.setItem('ayurswift_pinned_gps_v1', JSON.stringify(coords));
        window.localStorage.setItem('ayurswift_last_gps_v1', JSON.stringify(coords));
      } catch {
        // ignore
      }
    };
    navigator.geolocation.getCurrentPosition(
      savePos,
      () => {
        navigator.geolocation.getCurrentPosition(
          savePos,
          () => setLocStatus('denied'),
          { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
        );
      },
      { enableHighAccuracy: false, timeout: 5000, maximumAge: 300000 }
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
        setPermissionHint('Enable notifications in browser Site Settings → Notifications → Allow.');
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

  return (
    <>
      {/* 1. Installed Confirmation Toast */}
      {installedToast && (
        <div
          role="status"
          className="fixed top-4 left-1/2 -translate-x-1/2 z-[110] w-[92vw] max-w-sm rounded-2xl bg-[#0B3B24] text-[#FAF8F4] border border-[#D4AF37]/70 px-4 py-3 shadow-2xl flex items-center gap-2.5 text-xs font-bold"
        >
          <CheckCircle2 className="w-4 h-4 text-[#F3E5AB] shrink-0" />
          <span>AyurSwift App installed! Open it anytime from your Home Screen.</span>
        </div>
      )}

      {/* 2. Sticky Top Install Bar (All browsers — hidden automatically once app is installed) */}
      {!isStandalone && !isAlreadyInstalled && (
        <div className="sticky top-0 z-[60] bg-gradient-to-r from-[#093220] via-[#0F452D] to-[#0A3824] text-[#FAF8F4] border-b border-[#D4AF37]/50 px-3 py-2 shadow-[0_6px_20px_rgba(9,36,24,0.32)]">
          <div className="max-w-7xl mx-auto flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <img
                  src="/ayurswift-icon-96.png?v=festive2026"
                  alt="AyurSwift"
                  width={28}
                  height={28}
                  decoding="async"
                  className="w-7 h-7 rounded-lg bg-[#FAF8F4] p-0.5 shrink-0 border border-[#D4AF37]/60 shadow-xs"
                />
                <div className="min-w-0 leading-tight">
                  <div className="text-[11.5px] font-extrabold text-white truncate">
                    Install AyurSwift App
                  </div>
                  <div className="text-[10px] text-emerald-100/85 truncate">
                    Fast 1-tap ordering & live Bhavnagar delivery alerts
                  </div>
                </div>
              </div>
              <button
                type="button"
                disabled={isInstalling}
                onClick={handleInstallClick}
                className="px-3.5 py-1.5 rounded-xl bg-gradient-to-b from-[#F5E2A6] to-[#D4AF37] text-[#09291B] text-[11px] font-black shadow-xs active:scale-95 cursor-pointer whitespace-nowrap inline-flex items-center gap-1 shrink-0"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isInstalling ? 'Installing...' : 'Install App'}</span>
              </button>
            </div>

            {showManualGuide && (
              <div className="text-[10.5px] bg-white/10 border border-[#D4AF37]/30 rounded-xl px-2.5 py-1.5 text-[#FAF8F4] flex items-center gap-1.5">
                {isIos ? (
                  <>
                    <Share className="w-3.5 h-3.5 text-[#F5DFA8] shrink-0" aria-hidden="true" />
                    <span>
                      Tap <strong>Share</strong> at the bottom of Safari → <strong>Add to Home Screen</strong> → <strong>Add</strong>
                    </span>
                  </>
                ) : (
                  <>
                    <MoreVertical className="w-3.5 h-3.5 text-[#F5DFA8] shrink-0" aria-hidden="true" />
                    <span>
                      Tap browser menu <strong>⋮</strong> (top right) → <strong>Install app</strong> / <strong>Add to Home screen</strong>
                    </span>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. Post-Install Permission Onboarding Modal (Inside Installed PWA Only) */}
      {showPermissionModal && (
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
              <div className="p-3 rounded-2xl border border-gray-200 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <MapPin className="w-4 h-4 text-[#0C831F] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-gray-900">GPS Location</div>
                    <div className="text-[10.5px] text-gray-500">Auto-pin address for Bhavnagar delivery</div>
                  </div>
                </div>
                {locStatus === 'granted' ? (
                  <span className="text-[11px] font-extrabold text-[#0C831F] inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Allowed
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={requestLocationPermission}
                    className="px-2.5 py-1.5 rounded-xl bg-[#0C831F] text-white text-[11px] font-extrabold cursor-pointer shrink-0"
                  >
                    Allow
                  </button>
                )}
              </div>

              <div className="p-3 rounded-2xl border border-gray-200 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Bell className="w-4 h-4 text-[#0C831F] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-gray-900">Order Alerts</div>
                    <div className="text-[10.5px] text-gray-500">Live packed & dispatched updates</div>
                  </div>
                </div>
                {notifStatus === 'granted' ? (
                  <span className="text-[11px] font-extrabold text-[#0C831F] inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Allowed
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={requestNotificationPermission}
                    className="px-2.5 py-1.5 rounded-xl bg-[#0C831F] text-white text-[11px] font-extrabold cursor-pointer shrink-0"
                  >
                    Allow
                  </button>
                )}
              </div>
            </div>

            {permissionHint && (
              <div className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                {permissionHint}
              </div>
            )}

            <button
              type="button"
              onClick={finishPermissionOnboarding}
              className="w-full py-2.5 rounded-2xl bg-[#0F5132] hover:bg-[#0A3A23] text-white text-xs font-extrabold cursor-pointer"
            >
              Start Shopping →
            </button>
          </div>
        </div>
      )}
    </>
  );
}
