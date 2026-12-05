'use client';

import React, { useEffect, useState } from 'react';
import { Download, Share, Smartphone } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function AdminInstallButton({ dark }: { dark: boolean }) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIos, setIsIos] = useState(false);
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [isStandalone, setIsStandalone] = useState(true);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const manifestLink = document.querySelector('link[rel="manifest"]');
    if (manifestLink && manifestLink.getAttribute('href') !== '/admin/manifest.webmanifest') {
      manifestLink.setAttribute('href', '/admin/manifest.webmanifest');
    }
    const nav = navigator as Navigator & { standalone?: boolean };
    const standalone =
      window.matchMedia?.('(display-mode: standalone)').matches === true ||
      nav.standalone === true;

    const ua = navigator.userAgent || '';
    const iosDevice =
      (/iphone|ipad|ipod/i.test(ua) ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) &&
      !/crios|fxios/i.test(ua);

    Promise.resolve().then(() => {
      setIsStandalone(standalone);
      setIsIos(iosDevice);
    });

    if (standalone) return;

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => {
      setIsStandalone(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  if (isStandalone) return null;

  const handleInstall = async () => {
    if (deferredPrompt) {
      try {
        await deferredPrompt.prompt();
        await deferredPrompt.userChoice;
        setDeferredPrompt(null);
        return;
      } catch {
        setDeferredPrompt(null);
      }
    }
    setShowIosGuide((v) => !v);
  };

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => void handleInstall()}
        className={`w-full py-2.5 px-3 rounded-xl text-xs font-extrabold border flex items-center justify-center gap-2 transition-colors cursor-pointer ${
          dark
            ? 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
            : 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-slate-100'
        }`}
      >
        {isIos ? <Smartphone className="w-4 h-4 text-[#0C831F]" /> : <Download className="w-4 h-4 text-[#0C831F]" />}
        <span>Install AyurSwift Admin App</span>
      </button>
      {showIosGuide && (
        <div
          className={`text-[11px] rounded-xl p-2.5 border space-y-1 ${
            dark ? 'bg-slate-900 border-slate-800 text-slate-300' : 'bg-slate-50 border-slate-200 text-slate-600'
          }`}
        >
          {isIos ? (
            <span className="inline-flex items-center gap-1 font-bold">
              <Share className="w-3.5 h-3.5 text-[#0C831F]" />
              Tap Share (□↑) → Add to Home Screen → Add
            </span>
          ) : (
            <span className="block font-bold">
              In Chrome: tap ⋮ Menu (top-right) → Add to Home screen → Install
            </span>
          )}
        </div>
      )}
    </div>
  );
}
