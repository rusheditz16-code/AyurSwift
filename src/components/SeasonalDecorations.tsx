'use client';

import React from 'react';
import {
  SEASONAL_THEMES,
  type SeasonalThemeId,
} from '@/lib/seasonalThemeEngine';
import {
  AmbientSnowfall,
  HeroHolidayArt,
  PineGarlandPair,
} from '@/components/ChristmasDecorations';

/**
 * Automated Seasonal Header Accent (13 Indian / Gujarat Seasons)
 * - Christmas: photorealistic frosted spruce garlands
 * - Festivals & Weather Seasons: sleek 3px silk gradient ribbon strip (0px overflow)
 * - Classic: clean header
 */
export function SeasonalHeaderOverlay({ season }: { season: SeasonalThemeId }) {
  if (season === 'christmas') {
    return <PineGarlandPair />;
  }
  const ribbon = SEASONAL_THEMES[season]?.headerRibbonGradient;
  if (!ribbon) return null;
  return (
    <div
      aria-hidden="true"
      style={{ background: ribbon }}
      className="pointer-events-none h-[3px] w-full opacity-90"
    />
  );
}

/**
 * Automated Seasonal Hero Backdrop Overlay (13 Indian / Gujarat Seasons)
 * Cleanly confined inside the hero card (`overflow-hidden`), preserving strong white text contrast.
 */
export function SeasonalHeroOverlay({ season }: { season: SeasonalThemeId }) {
  if (season === 'christmas') {
    return <HeroHolidayArt />;
  }

  if (season === 'diwali') {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <span className="anim-bokeh absolute top-[22%] right-[16%] w-16 h-16 rounded-full bg-[#F59E0B]/28 blur-[14px]" />
        <span className="anim-bokeh anim-bokeh-d1 absolute bottom-[22%] right-[28%] w-12 h-12 rounded-full bg-[#FDE047]/24 blur-[10px]" />
        <svg className="absolute right-4 bottom-3 w-28 h-20 opacity-85" viewBox="0 0 120 84" fill="none">
          <path d="M46 56 C46 66, 74 66, 74 56 Z" fill="#C2410C" stroke="#FACC15" strokeWidth="1.2" />
          <path d="M42 55 C52 50, 68 50, 78 55 C72 60, 48 60, 42 55 Z" fill="#EA580C" />
          <path className="anim-bokeh" d="M60 28 C66 38, 65 48, 60 52 C55 48, 54 38, 60 28 Z" fill="#FACC15" />
          <path d="M60 35 C63 41, 62.5 47, 60 50 C57.5 47, 57 41, 60 35 Z" fill="#FFFBEB" />
          <path className="anim-sparkle" d="M24 20 L25.5 24.5 L30 26 L25.5 27.5 L24 32 L22.5 27.5 L18 26 L22.5 24.5 Z" fill="#FDE047" />
          <path className="anim-sparkle anim-sparkle-delay" d="M96 14 L97.5 18.5 L102 20 L97.5 21.5 L96 26 L94.5 21.5 L90 20 L94.5 18.5 Z" fill="#FACC15" />
        </svg>
      </div>
    );
  }

  if (season === 'uttarayan') {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <span className="anim-bokeh absolute top-[18%] right-[16%] w-16 h-16 rounded-full bg-[#F59E0B]/24 blur-[14px]" />
        <svg className="absolute right-3 top-2 w-32 h-28 opacity-80" viewBox="0 0 130 110" fill="none">
          <path d="M88 12 L106 28 L88 48 L70 28 Z" fill="#F59E0B" fillOpacity="0.88" stroke="#FEF08A" strokeWidth="1.1" />
          <path d="M88 12 V48 M70 28 Q88 22 106 28" stroke="#FFFBEB" strokeWidth="0.8" opacity="0.8" />
          <path d="M88 48 L84 56 L92 56 Z" fill="#EF4444" />
          <path d="M44 38 L56 49 L44 62 L32 49 Z" fill="#EC4899" fillOpacity="0.8" stroke="#FDE68A" strokeWidth="1" />
          <path d="M44 38 V62 M32 49 Q44 45 56 49" stroke="#FFFBEB" strokeWidth="0.75" opacity="0.75" />
        </svg>
      </div>
    );
  }

  if (season === 'republic' || season === 'independence') {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <span className="anim-bokeh absolute top-[14%] right-[12%] w-20 h-20 rounded-full bg-[#FF9933]/22 blur-[15px]" />
        <span className="anim-bokeh anim-bokeh-d1 absolute bottom-[12%] right-[18%] w-20 h-20 rounded-full bg-[#138808]/26 blur-[15px]" />
        <svg className="absolute right-4 top-3 w-24 h-24 opacity-45" viewBox="0 0 80 80" fill="none">
          {/* Subtle Ashoka Chakra inspired geometric emblem */}
          <circle cx="40" cy="40" r="24" stroke="#E2E8F0" strokeWidth="1.2" />
          <circle cx="40" cy="40" r="4" fill="#FDE68A" />
          {Array.from({ length: 12 }).map((_, i) => (
            <line
              key={i}
              x1="40"
              y1="40"
              x2="40"
              y2="16"
              stroke="#E2E8F0"
              strokeWidth="0.9"
              transform={`rotate(${i * 30} 40 40)`}
            />
          ))}
        </svg>
      </div>
    );
  }

  if (season === 'shivratri') {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <span className="anim-bokeh absolute top-[16%] right-[14%] w-20 h-20 rounded-full bg-[#CBD5E1]/18 blur-[16px]" />
        <svg className="absolute right-5 top-3 w-20 h-20 opacity-70" viewBox="0 0 64 64" fill="none">
          {/* Sacred Silver Crescent Moon & Gold Starlight */}
          <path d="M38 14 C27 17, 23 30, 30 40 C36 47, 47 47, 52 42 C43 44, 34 39, 32 31 C30 23, 33 17, 38 14 Z" fill="#F8FAFC" opacity="0.88" />
          <path className="anim-sparkle" d="M18 18 L19.5 22 L23.5 23.5 L19.5 25 L18 29 L16.5 25 L12.5 23.5 L16.5 22 Z" fill="#FDE68A" />
        </svg>
      </div>
    );
  }

  if (season === 'janmashtami') {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <span className="anim-bokeh absolute top-[18%] right-[12%] w-20 h-20 rounded-full bg-[#14B8A6]/26 blur-[14px]" />
        <span className="anim-bokeh anim-bokeh-d1 absolute bottom-[16%] right-[24%] w-16 h-16 rounded-full bg-[#FACC15]/22 blur-[12px]" />
        <svg className="absolute right-4 top-2 w-24 h-24 opacity-80" viewBox="0 0 80 80" fill="none">
          {/* Royal Peacock Feather (Mor Pankh) Accent */}
          <ellipse cx="46" cy="34" rx="16" ry="22" transform="rotate(24 46 34)" fill="#0D9488" fillOpacity="0.45" stroke="#5EEAD4" strokeWidth="1" />
          <ellipse cx="46" cy="34" rx="10" ry="14" transform="rotate(24 46 34)" fill="#FACC15" fillOpacity="0.72" />
          <ellipse cx="47" cy="34" rx="5.5" ry="8" transform="rotate(24 47 34)" fill="#1D4ED8" />
          <path d="M46 34 C38 50, 28 62, 18 72" stroke="#D4AF37" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      </div>
    );
  }

  if (season === 'ganesh') {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <span className="anim-bokeh absolute top-[16%] right-[14%] w-20 h-20 rounded-full bg-[#F97316]/26 blur-[15px]" />
        <span className="anim-bokeh anim-bokeh-d2 absolute bottom-[16%] right-[24%] w-16 h-16 rounded-full bg-[#FACC15]/24 blur-[12px]" />
        <svg className="absolute right-4 top-3 w-24 h-24 opacity-75" viewBox="0 0 80 80" fill="none">
          <path className="anim-sparkle" d="M40 12 L43 22 L53 25 L43 28 L40 38 L37 28 L27 25 L37 22 Z" fill="#FDE047" />
          <circle cx="56" cy="48" r="14" stroke="#F59E0B" strokeWidth="1.1" strokeDasharray="3 3" opacity="0.65" />
          <circle cx="56" cy="48" r="6" fill="#FACC15" opacity="0.45" />
        </svg>
      </div>
    );
  }

  if (season === 'holi') {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <span className="anim-bokeh absolute top-[18%] right-[12%] w-20 h-20 rounded-full bg-[#EC4899]/24 blur-[16px]" />
        <span className="anim-bokeh anim-bokeh-d1 absolute bottom-[14%] right-[24%] w-16 h-16 rounded-full bg-[#FACC15]/22 blur-[14px]" />
        <span className="anim-bokeh anim-bokeh-d2 absolute top-[35%] right-[30%] w-14 h-14 rounded-full bg-[#06B6D4]/22 blur-[12px]" />
      </div>
    );
  }

  if (season === 'navratri') {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <span className="anim-bokeh absolute top-[20%] right-[14%] w-20 h-20 rounded-full bg-[#F59E0B]/26 blur-[16px]" />
        <span className="anim-bokeh anim-bokeh-d2 absolute bottom-[18%] right-[26%] w-16 h-16 rounded-full bg-[#EC4899]/22 blur-[14px]" />
        <svg className="absolute right-5 top-3 w-20 h-20 opacity-80" viewBox="0 0 64 64" fill="none">
          {/* Festive Garba Dandiya Sparkle */}
          <line x1="16" y1="48" x2="48" y2="16" stroke="#FACC15" strokeWidth="2.4" strokeLinecap="round" />
          <line x1="20" y1="16" x2="48" y2="48" stroke="#FB7185" strokeWidth="2.4" strokeLinecap="round" />
          <path className="anim-sparkle" d="M34 10 L35.5 14 L39.5 15.5 L35.5 17 L34 21 L32.5 17 L28.5 15.5 L32.5 14 Z" fill="#FEF08A" />
        </svg>
      </div>
    );
  }

  if (season === 'monsoon') {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <span className="anim-bokeh absolute top-[20%] right-[16%] w-20 h-20 rounded-full bg-[#38BDF8]/20 blur-[16px]" />
        <span className="anim-bokeh anim-bokeh-d1 absolute bottom-[18%] right-[28%] w-14 h-14 rounded-full bg-[#34D399]/20 blur-[12px]" />
      </div>
    );
  }

  if (season === 'summer') {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <span className="anim-bokeh absolute -top-4 right-[10%] w-24 h-24 rounded-full bg-[#FDE68A]/22 blur-[18px]" />
        <span className="anim-bokeh anim-bokeh-d2 absolute bottom-2 right-[22%] w-16 h-16 rounded-full bg-[#2DD4BF]/20 blur-[14px]" />
      </div>
    );
  }

  if (season === 'winter_wellness') {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <span className="anim-bokeh absolute top-[18%] right-[14%] w-20 h-20 rounded-full bg-[#D4AF37]/20 blur-[16px]" />
        <span className="anim-bokeh anim-bokeh-d2 absolute bottom-[18%] right-[28%] w-14 h-14 rounded-full bg-[#A7F3D0]/16 blur-[12px]" />
      </div>
    );
  }

  return null;
}

/** Automated Ambient Effect (Snowfall in Christmas/Winter, zero clutter otherwise) */
export function SeasonalAmbientOverlay({ season }: { season: SeasonalThemeId }) {
  if (season === 'christmas') {
    return <AmbientSnowfall enabled />;
  }
  return null;
}
