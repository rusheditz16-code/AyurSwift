'use client';

import React from 'react';
import type { SeasonalThemeId } from '@/lib/seasonalThemeEngine';
import {
  AmbientSnowfall,
  HeroHolidayArt,
  PineGarlandPair,
} from '@/components/ChristmasDecorations';

/**
 * Automated Seasonal Header Accent
 * - Christmas: photorealistic frosted spruce garlands
 * - Diwali / Navratri: subtle golden marigold festoon shimmer strip
 * - Others: clean zero-clutter header
 */
export function SeasonalHeaderOverlay({ season }: { season: SeasonalThemeId }) {
  if (season === 'christmas') {
    return <PineGarlandPair />;
  }
  if (season === 'diwali' || season === 'navratri') {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none h-[3px] w-full bg-gradient-to-r from-[#B45309] via-[#FACC15] to-[#B45309] opacity-90"
      />
    );
  }
  if (season === 'uttarayan') {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none h-[3px] w-full bg-gradient-to-r from-[#F59E0B] via-[#38BDF8] to-[#F59E0B] opacity-80"
      />
    );
  }
  if (season === 'holi') {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none h-[3px] w-full bg-gradient-to-r from-[#EC4899] via-[#FACC15] via-50% to-[#06B6D4] opacity-85"
      />
    );
  }
  return null;
}

/**
 * Automated Seasonal Hero Backdrop Overlay
 * - Christmas: photorealistic royal-emerald velvet + baubles WebP backdrop
 * - Uttarayan / Diwali / Navratri / Holi / Monsoon / Summer: refined luxury ambient art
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
          {/* Glowing Golden Earthen Diya */}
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
        <svg className="absolute right-3 top-2 w-32 h-28 opacity-75" viewBox="0 0 130 110" fill="none">
          {/* Festive Golden & Saffron Kites (Patang) */}
          <path d="M88 12 L106 28 L88 48 L70 28 Z" fill="#F59E0B" fillOpacity="0.85" stroke="#FEF08A" strokeWidth="1.1" />
          <path d="M88 12 V48 M70 28 Q88 22 106 28" stroke="#FFFBEB" strokeWidth="0.8" opacity="0.8" />
          <path d="M88 48 L84 56 L92 56 Z" fill="#EF4444" />
          <path d="M44 38 L56 49 L44 62 L32 49 Z" fill="#EC4899" fillOpacity="0.78" stroke="#FDE68A" strokeWidth="1" />
          <path d="M44 38 V62 M32 49 Q44 45 56 49" stroke="#FFFBEB" strokeWidth="0.75" opacity="0.75" />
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
        <span className="anim-bokeh absolute top-[20%] right-[14%] w-20 h-20 rounded-full bg-[#F59E0B]/24 blur-[16px]" />
        <span className="anim-bokeh anim-bokeh-d2 absolute bottom-[18%] right-[26%] w-16 h-16 rounded-full bg-[#EC4899]/20 blur-[14px]" />
      </div>
    );
  }

  if (season === 'monsoon') {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <span className="anim-bokeh absolute top-[20%] right-[16%] w-20 h-20 rounded-full bg-[#38BDF8]/18 blur-[16px]" />
        <span className="anim-bokeh anim-bokeh-d1 absolute bottom-[18%] right-[28%] w-14 h-14 rounded-full bg-[#34D399]/18 blur-[12px]" />
      </div>
    );
  }

  if (season === 'summer') {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <span className="anim-bokeh absolute -top-4 right-[10%] w-24 h-24 rounded-full bg-[#FDE68A]/20 blur-[18px]" />
        <span className="anim-bokeh anim-bokeh-d2 absolute bottom-2 right-[22%] w-16 h-16 rounded-full bg-[#2DD4BF]/18 blur-[14px]" />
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
