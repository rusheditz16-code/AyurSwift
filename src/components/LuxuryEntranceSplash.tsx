'use client';

import React, { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

const SNOWFLAKES = [
  { left: '8%', delay: '0ms', duration: '2.4s', size: 10, opacity: 0.55 },
  { left: '16%', delay: '180ms', duration: '2.8s', size: 14, opacity: 0.45 },
  { left: '25%', delay: '90ms', duration: '2.2s', size: 9, opacity: 0.6 },
  { left: '34%', delay: '260ms', duration: '2.9s', size: 12, opacity: 0.4 },
  { left: '44%', delay: '120ms', duration: '2.5s', size: 8, opacity: 0.55 },
  { left: '54%', delay: '40ms', duration: '2.7s', size: 13, opacity: 0.5 },
  { left: '63%', delay: '210ms', duration: '2.3s', size: 10, opacity: 0.55 },
  { left: '72%', delay: '140ms', duration: '2.6s', size: 15, opacity: 0.42 },
  { left: '81%', delay: '60ms', duration: '2.4s', size: 9, opacity: 0.6 },
  { left: '90%', delay: '240ms', duration: '2.8s', size: 12, opacity: 0.48 },
];

export function LuxuryEntranceSplash() {
  const pathname = usePathname();
  const [phase, setPhase] = useState<'hidden' | 'show' | 'exit'>('hidden');

  useEffect(() => {
    if (!pathname || pathname.startsWith('/admin')) return;
    if (typeof window === 'undefined') return;

    const prefersReduced =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    let alreadySeen = false;
    try {
      alreadySeen = window.sessionStorage.getItem('ayurswift_entrance_seen_v1') === '1';
      if (!alreadySeen) {
        window.sessionStorage.setItem('ayurswift_entrance_seen_v1', '1');
      }
    } catch {
      // Ignore storage errors in private browsing
    }
    if (alreadySeen) return;

    const startTimer = setTimeout(() => setPhase('show'), 0);
    const exitTimer = setTimeout(() => setPhase('exit'), 1050);
    const hideTimer = setTimeout(() => setPhase('hidden'), 1480);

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
      onClick={() => setPhase('hidden')}
      className={`fixed inset-0 z-[9990] flex flex-col items-center justify-center overflow-hidden select-none cursor-pointer transition-all duration-450 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        phase === 'exit'
          ? 'opacity-0 -translate-y-4 scale-[1.02] pointer-events-none'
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
          20% { opacity: 0.8; }
          100% { transform: translateY(105vh) rotate(160deg); opacity: 0; }
        }
        @keyframes ayurSplashLogoIn {
          0% { opacity: 0; transform: scale(0.84) translateY(10px); }
          100% { opacity: 1; transform: scale(1) translateY(0); }
        }
        @keyframes ayurSplashShimmer {
          0% { transform: translateX(-140%) skewX(-22deg); }
          100% { transform: translateX(220%) skewX(-22deg); }
        }
        @keyframes ayurSplashTextIn {
          0% { opacity: 0; transform: translateY(8px); }
          100% { opacity: 1; transform: translateY(0); }
        }
      `}</style>

      {/* Delicate Falling Snowflakes */}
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

      {/* Subtle Antique-Gold Corner Frame */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-4 sm:inset-7 rounded-3xl border border-[#C9A25B]/35"
      />

      {/* Centerpiece Emblem + Silk Shimmer */}
      <div
        className="relative flex flex-col items-center text-center px-6"
        style={{ animation: 'ayurSplashLogoIn 520ms cubic-bezier(0.22,1,0.36,1) both' }}
      >
        {/* Festive Christmas Edition Pill */}
        <div className="mb-4 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#6B1324] text-[#F9E7B5] border border-[#D4AF37]/70 text-[10px] font-extrabold uppercase tracking-[0.18em] shadow-sm">
          <span>✦</span>
          <span>Christmas Edition</span>
          <span>✦</span>
        </div>

        {/* Double Gold Halo + Emblem */}
        <div className="relative p-2 rounded-[28px] bg-gradient-to-br from-[#E6C577] via-[#C9A25B] to-[#8C6829] shadow-[0_18px_44px_rgba(11,46,30,0.18)]">
          <div className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-[22px] bg-[#FAF8F4] overflow-hidden flex items-center justify-center">
            <img
              src="/ayurswift-icon-192.png?v=festive2026"
              alt="AyurSwift"
              width={112}
              height={112}
              className="w-full h-full object-cover"
            />
            {/* Diagonal Silk Gold Shimmer Sweep */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 w-10 bg-gradient-to-r from-transparent via-white/70 to-transparent"
              style={{ animation: 'ayurSplashShimmer 950ms ease-out 180ms both' }}
            />
          </div>
        </div>

        {/* Brand Title & Tagline */}
        <div
          className="mt-4 space-y-1"
          style={{ animation: 'ayurSplashTextIn 520ms cubic-bezier(0.22,1,0.36,1) 180ms both' }}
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
      </div>
    </div>
  );
}
