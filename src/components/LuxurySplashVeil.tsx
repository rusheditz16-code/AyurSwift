'use client';

import React, { useEffect, useState } from 'react';

const SPLASH_SESSION_KEY = 'ayurswift_luxury_splash_v1';

/**
 * Ultra-fast (380ms) non-blocking deep-emerald & antique-gold brand veil.
 * Plays at most once per browser session and respects prefers-reduced-motion.
 */
export function LuxurySplashVeil() {
  const [phase, setPhase] = useState<'hidden' | 'show' | 'fade'>('hidden');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    try {
      if (window.sessionStorage.getItem(SPLASH_SESSION_KEY)) return;
      window.sessionStorage.setItem(SPLASH_SESSION_KEY, '1');
    } catch {
      return;
    }

    const startTimer = window.setTimeout(() => setPhase('show'), 0);
    const fadeTimer = window.setTimeout(() => setPhase('fade'), 260);
    const doneTimer = window.setTimeout(() => setPhase('hidden'), 640);
    return () => {
      window.clearTimeout(startTimer);
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, []);

  if (phase === 'hidden') return null;

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-[9990] pointer-events-none flex items-center justify-center bg-gradient-to-br from-[#093220] via-[#0F452D] to-[#08291A] transition-opacity duration-350 ease-out ${
        phase === 'fade' ? 'opacity-0' : 'opacity-100'
      }`}
    >
      <div className="flex flex-col items-center gap-2 text-center">
        <div className="w-12 h-12 rounded-full border border-[#D4AF37]/75 bg-[#0A301F] flex items-center justify-center shadow-[0_0_24px_rgba(212,175,55,0.28)]">
          <svg className="w-6 h-6 text-[#F3E5AB]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
            <path d="M12 3C7.5 6.5 6 11 6 14.5C6 17.8 8.7 20.5 12 20.5C15.3 20.5 18 17.8 18 14.5C18 11 16.5 6.5 12 3Z" />
            <path d="M12 20.5V9.5" strokeLinecap="round" />
            <path d="M12 14.5L15 11.5" strokeLinecap="round" />
          </svg>
        </div>
        <div className="font-serif text-2xl font-bold tracking-wide text-[#FAF8F4]">
          AyurSwift
        </div>
        <div className="h-[1.5px] w-16 bg-gradient-to-r from-transparent via-[#D4AF37] to-transparent" />
      </div>
    </div>
  );
}
