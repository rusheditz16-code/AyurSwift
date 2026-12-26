'use client';

import React, { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { getActiveSeasonalTheme } from '@/lib/seasonalThemeEngine';

const SNOWFLAKES = [
  { left: '6%', delay: '0ms', duration: '3.2s', size: 10, opacity: 0.55 },
  { left: '14%', delay: '220ms', duration: '3.6s', size: 14, opacity: 0.45 },
  { left: '23%', delay: '100ms', duration: '2.9s', size: 9, opacity: 0.6 },
  { left: '32%', delay: '340ms', duration: '3.8s', size: 12, opacity: 0.42 },
  { left: '41%', delay: '140ms', duration: '3.1s', size: 8, opacity: 0.55 },
  { left: '51%', delay: '40ms', duration: '3.5s', size: 13, opacity: 0.5 },
  { left: '60%', delay: '260ms', duration: '3.0s', size: 10, opacity: 0.55 },
  { left: '69%', delay: '160ms', duration: '3.4s', size: 15, opacity: 0.42 },
  { left: '78%', delay: '80ms', duration: '3.2s', size: 9, opacity: 0.6 },
  { left: '86%', delay: '300ms', duration: '3.7s', size: 12, opacity: 0.48 },
  { left: '93%', delay: '180ms', duration: '3.3s', size: 11, opacity: 0.5 },
];

const PRELOAD_IMAGES = [
  '/ayurswift-icon-192.png?v=festive2026',
  '/uttarayan/hero-uttarayan.webp?v=2',
  '/uttarayan/toran-kites-corner.webp?v=2',
  '/uttarayan/firki-bar.webp?v=2',
];

export function LuxuryEntranceSplash() {
  const pathname = usePathname();
  const [seasonId, setSeasonId] = useState<'christmas' | 'uttarayan' | 'other'>('other');
  const [phase, setPhase] = useState<'hidden' | 'show' | 'exit'>('hidden');
  const isChristmas = seasonId === 'christmas';
  const isUttarayan = seasonId === 'uttarayan';

  useEffect(() => {
    if (!pathname || pathname.startsWith('/admin')) return;
    if (typeof window === 'undefined') return;

    const prefersReduced =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    let alreadySeen = false;
    try {
      alreadySeen = window.sessionStorage.getItem('ayurswift_entrance_seen_v2') === '1';
      if (!alreadySeen) {
        window.sessionStorage.setItem('ayurswift_entrance_seen_v2', '1');
      }
    } catch {
      // Ignore storage errors in private browsing
    }
    if (alreadySeen) return;

    // Warm up critical visuals & catalog silently during the 3-second entrance
    // so the homepage is 100% painted, decoded, and butter-smooth when revealed.
    try {
      for (const src of PRELOAD_IMAGES) {
        const img = new window.Image();
        img.decoding = 'async';
        img.src = src;
        if (typeof img.decode === 'function') {
          img.decode().catch(() => {});
        }
      }
      fetch('/api/catalog', { priority: 'high' } as RequestInit).catch(() => {});
    } catch {
      // Non-blocking warm-up
    }

    const startTimer = setTimeout(() => {
      const s = getActiveSeasonalTheme();
      setSeasonId(s.isChristmas ? 'christmas' : s.id === 'uttarayan' ? 'uttarayan' : 'other');
      setPhase('show');
    }, 0);
    const exitTimer = setTimeout(() => setPhase('exit'), 2850);
    const hideTimer = setTimeout(() => setPhase('hidden'), 3400);

    return () => {
      clearTimeout(startTimer);
      clearTimeout(exitTimer);
      clearTimeout(hideTimer);
    };
  }, [pathname]);

  if (phase === 'hidden') return null;

  return (
    <div
      role="presentation"
      onClick={() => setPhase('exit')}
      className={`fixed inset-0 z-[9990] flex flex-col items-center justify-center overflow-hidden select-none cursor-pointer will-change-[transform,opacity] transition-all duration-550 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        phase === 'exit'
          ? 'opacity-0 -translate-y-5 scale-[1.03] pointer-events-none'
          : 'opacity-100 translate-y-0 scale-100'
      }`}
      style={{
        background:
          'radial-gradient(circle at 50% 42%, #FFFDF8 0%, #F8F3E6 56%, #EFE6D2 100%)',
      }}
    >
      <style>{`
        @keyframes ayurSplashSnow {
          0% { transform: translateY(-10vh) rotate(0deg); opacity: 0; }
          18% { opacity: 0.85; }
          100% { transform: translateY(105vh) rotate(180deg); opacity: 0; }
        }
        @keyframes ayurSplashLogoIn {
          0% { opacity: 0; transform: scale(0.82) translateY(14px); }
          100% { opacity: 1; transform: scale(1) translateY(0); }
        }
        @keyframes ayurSplashShimmer {
          0% { transform: translateX(-150%) skewX(-22deg); }
          100% { transform: translateX(240%) skewX(-22deg); }
        }
        @keyframes ayurSplashTextIn {
          0% { opacity: 0; transform: translateY(10px); }
          100% { opacity: 1; transform: translateY(0); }
        }
        @keyframes ayurSplashProgress {
          0% { transform: scaleX(0); }
          100% { transform: scaleX(1); }
        }
      `}</style>

      {/* Delicate Falling Snowflakes (Christmas only) */}
      {isChristmas && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          {SNOWFLAKES.map((flake, idx) => (
            <span
              key={idx}
              className="absolute -top-6 text-[#C9A25B]"
              style={{
                left: flake.left,
                fontSize: `${flake.size}px`,
                opacity: flake.opacity,
                animation: `ayurSplashSnow ${flake.duration} linear ${flake.delay} infinite`,
              }}
            >
              ❄
            </span>
          ))}
        </div>
      )}

      {/* Subtle Antique-Gold Corner Frame */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-4 sm:inset-7 rounded-3xl border border-[#C9A25B]/35"
      />

      {/* Centerpiece Emblem + Silk Shimmer */}
      <div
        className="relative flex flex-col items-center text-center px-6"
        style={{ animation: 'ayurSplashLogoIn 680ms cubic-bezier(0.22,1,0.36,1) both' }}
      >
        {/* Seasonal Edition Pill */}
        <div
          className={`mb-4 inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full border text-[10px] font-extrabold uppercase tracking-[0.18em] shadow-sm ${
            isChristmas
              ? 'bg-[#6B1324] text-[#F9E7B5] border-[#D4AF37]/70'
              : 'bg-[#0B2E1E] text-[#F9E7B5] border-[#D4AF37]/70'
          }`}
        >
          <span>✦</span>
          <span>
            {isChristmas
              ? 'Christmas Edition'
              : isUttarayan
              ? 'Kite Festival Edition'
              : 'Authentic Ayurveda'}
          </span>
          <span>✦</span>
        </div>

        {/* Double Gold Halo + Emblem */}
        <div className="relative p-2 rounded-[28px] bg-gradient-to-br from-[#E6C577] via-[#C9A25B] to-[#8C6829] shadow-[0_18px_44px_rgba(11,46,30,0.18)]">
          <div className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-[22px] bg-[#FAF8F4] overflow-hidden flex items-center justify-center">
            <img
              src={isChristmas ? '/ayurswift-icon-192.png?v=festive2026' : '/ayurswift-emblem-clean.webp'}
              alt="AyurSwift"
              width={112}
              height={112}
              className={isChristmas ? 'w-full h-full object-cover' : 'w-20 h-20 sm:w-22 sm:h-22 object-contain'}
            />
            {/* Diagonal Silk Gold Shimmer Sweep (repeats gently during 3s) */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 w-10 bg-gradient-to-r from-transparent via-white/75 to-transparent"
              style={{ animation: 'ayurSplashShimmer 1.35s ease-in-out 220ms 2 both' }}
            />
          </div>
        </div>

        {/* Brand Title & Tagline */}
        <div
          className="mt-4 space-y-1"
          style={{ animation: 'ayurSplashTextIn 620ms cubic-bezier(0.22,1,0.36,1) 240ms both' }}
        >
          <div
            className="text-3xl sm:text-4xl font-bold tracking-tight text-[#0B2E1E]"
            style={{ fontFamily: 'var(--font-cormorant), Georgia, serif' }}
          >
            AyurSwift
          </div>
          <p className="text-xs sm:text-sm font-semibold tracking-[0.06em] text-[#6B1324]">
            Pure Ayurveda, Delivered Swift.
          </p>
        </div>

        {/* Smooth 3-Second Antique-Gold Preparation Progress Bar */}
        <div
          className="mt-6 w-44 sm:w-52 space-y-1.5"
          style={{ animation: 'ayurSplashTextIn 500ms ease-out 350ms both' }}
        >
          <div className="h-1 w-full rounded-full bg-[#D8C9AA]/60 overflow-hidden">
            <div
              className="h-full w-full origin-left rounded-full bg-gradient-to-r from-[#0F5132] via-[#C9A25B] to-[#6B1324]"
              style={{ animation: 'ayurSplashProgress 2.75s cubic-bezier(0.22,1,0.36,1) 80ms both' }}
            />
          </div>
          <div className="text-[10px] font-bold tracking-[0.12em] uppercase text-[#7A6B54]">
            Preparing your store…
          </div>
        </div>
      </div>
    </div>
  );
}
