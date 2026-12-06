'use client';

import React, { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Download, Share, X, Smartphone } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISS_KEY = 'ayurswift_install_dismissed_at';
const DISMISS_TTL_MS = 3 * 24 * 60 * 60 * 1000; // 3 days

export function PwaInstallPrompt() {
  const pathname = usePathname();
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIos, setIsIos] = useState(false);
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [visible, setVisible] = useState(false);
  const [isInstalling, setIsInstalling] = useState(false);

  useEffect(() => {
    if (pathname?.startsWith('/admin')) return;
    if (typeof window === 'undefined') return;

    const nav = navigator as Navigator & { standalone?: boolean };
    const isStandalone =
      window.matchMedia?.('(display-mode: standalone)').matches === true ||
      nav.standalone === true;
    if (isStandalone) return;

    try {
      const dismissedAt = Number(localStorage.getItem(DISMISS_KEY) || 0);
      if (dismissedAt && Date.now() - dismissedAt < DISMISS_TTL_MS) {
        return;
      }
    } catch {}

    const ua = navigator.userAgent || '';
    const iosDevice =
      (/iphone|ipad|ipod/i.test(ua) ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) &&
      !/crios|fxios/i.test(ua);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setVisible(true);
    };

    const onAppInstalled = () => {
      setVisible(false);
      setDeferredPrompt(null);
      setShowIosGuide(false);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);

    if (iosDevice) {
      Promise.resolve().then(() => {
        setIsIos(true);
        setVisible(true);
      });
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, [pathname]);

  if (pathname?.startsWith('/admin') || !visible) return null;

  const handleDismiss = () => {
    setVisible(false);
    setShowIosGuide(false);
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {}
  };

  const handleInstallClick = async () => {
    if (isIos) {
      setShowIosGuide((v) => !v);
      return;
    }
    if (!deferredPrompt || isInstalling) return;
    setIsInstalling(true);
    try {
      await deferredPrompt.prompt();
      await deferredPrompt.userChoice;
      // BeforeInstallPromptEvent can only be used once per browser spec
      setVisible(false);
      setDeferredPrompt(null);
    } catch {
      setVisible(false);
      setDeferredPrompt(null);
    } finally {
      setIsInstalling(false);
    }
  };

  return (
    <div className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] left-3 right-3 sm:left-auto sm:right-5 sm:bottom-5 z-45 sm:max-w-sm pointer-events-none">
      <div className="pointer-events-auto bg-[#0F291E] text-white rounded-2xl shadow-2xl border border-emerald-700/60 p-3 flex flex-col gap-2.5">
        <div className="flex items-center gap-3">
          <img
            src="/ayurswift-icon-96.png"
            alt="AyurSwift"
            width={40}
            height={40}
            decoding="async"
            className="w-10 h-10 rounded-xl bg-white p-0.5 shrink-0 shadow-xs"
          />
          <div className="min-w-0 flex-1">
            <div className="text-xs font-extrabold tracking-tight flex items-center gap-1.5">
              <span>Install AyurSwift App</span>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300">
                FAST
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={handleDismiss}
            className="p-1.5 rounded-lg text-emerald-200/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
            aria-label="Dismiss install prompt"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => void handleInstallClick()}
          disabled={isInstalling}
          className="w-full py-2.5 px-3 rounded-xl bg-[#0C831F] hover:bg-[#0ea127] active:scale-[0.98] text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer"
        >
          {isIos ? (
            <>
              <Smartphone className="w-4 h-4" />
              <span>Tap to Install on iPhone</span>
            </>
          ) : (
            <>
              <Download className="w-4 h-4" />
              <span>{isInstalling ? 'Installing App...' : 'Tap to Install App'}</span>
            </>
          )}
        </button>

        {showIosGuide && (
          <div className="text-[11px] bg-white/10 rounded-xl p-2.5 space-y-1 text-emerald-50">
            <div className="font-bold flex items-center gap-1.5">
              <Share className="w-3.5 h-3.5 text-emerald-300" />
              <span>1. Tap Share at the bottom of Safari</span>
            </div>
            <div className="font-bold">2. Tap &ldquo;Add to Home Screen&rdquo; → &ldquo;Add&rdquo;</div>
          </div>
        )}
      </div>
    </div>
  );
}
