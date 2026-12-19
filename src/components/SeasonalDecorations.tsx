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

const HERO_BACKDROP_MAP: Partial<Record<SeasonalThemeId, string>> = {
  uttarayan: '/seasons/uttarayan-hero.webp',
  holi: '/seasons/holi-hero.webp',
  navratri: '/seasons/navratri-hero.webp',
  diwali: '/seasons/diwali-hero.webp',
  janmashtami: '/seasons/janmashtami-hero.webp',
};

export function hasSeasonalTopGarland(season: SeasonalThemeId): boolean {
  return (
    season === 'christmas' ||
    season === 'diwali' ||
    season === 'navratri' ||
    season === 'ganesh'
  );
}

/** Photorealistic Marigold & Mango-Leaf Toran Header Swag (Diwali, Navratri, Ganesh Chaturthi) */
function MarigoldToranPair() {
  return (
    <div
      className="pointer-events-none relative h-0 overflow-x-clip overflow-y-visible z-10"
      aria-hidden="true"
    >
      <div className="absolute left-0 -top-[2px] w-[132px] sm:w-[192px] h-[30px] sm:h-[40px] overflow-visible">
        <img
          src="/seasons/marigold-toran.webp"
          alt=""
          width={320}
          height={96}
          loading="eager"
          decoding="async"
          className="w-full h-full object-contain object-left-top drop-shadow-[0_2px_4px_rgba(68,32,6,0.22)]"
        />
        <span className="anim-bokeh absolute top-[8px] left-[32px] w-2.5 h-2.5 rounded-full bg-[#FEF08A]/85 blur-[2.5px]" />
        <span className="anim-bokeh anim-bokeh-d1 absolute top-[12px] left-[72px] w-3 h-3 rounded-full bg-[#FACC15]/85 blur-[3px]" />
      </div>
      <div className="absolute right-0 -top-[2px] w-[132px] sm:w-[192px] h-[30px] sm:h-[40px] overflow-visible">
        <img
          src="/seasons/marigold-toran.webp"
          alt=""
          width={320}
          height={96}
          loading="eager"
          decoding="async"
          className="w-full h-full object-contain object-left-top scale-x-[-1] drop-shadow-[0_2px_4px_rgba(68,32,6,0.22)]"
        />
        <span className="anim-bokeh anim-bokeh-d1 absolute top-[8px] right-[32px] w-2.5 h-2.5 rounded-full bg-[#FEF08A]/85 blur-[2.5px]" />
        <span className="anim-bokeh anim-bokeh-d2 absolute top-[12px] right-[72px] w-3 h-3 rounded-full bg-[#FACC15]/85 blur-[3px]" />
      </div>
    </div>
  );
}

/** Automated Seasonal Header Accent */
export function SeasonalHeaderOverlay({ season }: { season: SeasonalThemeId }) {
  if (season === 'christmas') {
    return <PineGarlandPair />;
  }
  if (season === 'diwali' || season === 'navratri' || season === 'ganesh') {
    return <MarigoldToranPair />;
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

/** Automated Photorealistic Seasonal Hero Backdrop Overlay */
export function SeasonalHeroOverlay({ season }: { season: SeasonalThemeId }) {
  if (season === 'christmas') {
    return <HeroHolidayArt />;
  }

  const studioBackdrop = HERO_BACKDROP_MAP[season];
  if (studioBackdrop) {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <img
          src={studioBackdrop}
          alt=""
          width={960}
          height={540}
          loading="eager"
          decoding="async"
          className="w-full h-full object-cover object-right opacity-95"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(95deg, rgba(10,46,29,0.86) 0%, rgba(11,53,33,0.64) 48%, rgba(11,53,33,0.12) 78%, rgba(11,53,33,0.04) 100%)',
          }}
        />
        <span className="anim-bokeh absolute top-[22%] right-[32%] w-2 h-2 rounded-full bg-[#FEF08A]/85 blur-[2px]" />
        <span className="anim-bokeh anim-bokeh-d1 absolute top-[48%] right-[22%] w-2.5 h-2.5 rounded-full bg-[#FACC15]/75 blur-[3px]" />
        <span className="anim-bokeh anim-bokeh-d2 absolute bottom-[24%] right-[30%] w-1.5 h-1.5 rounded-full bg-[#FFF7CD]/90 blur-[1.5px]" />
      </div>
    );
  }

  if (season === 'republic' || season === 'independence') {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <span className="anim-bokeh absolute top-[14%] right-[12%] w-20 h-20 rounded-full bg-[#FF9933]/24 blur-[15px]" />
        <span className="anim-bokeh anim-bokeh-d1 absolute bottom-[12%] right-[18%] w-20 h-20 rounded-full bg-[#138808]/28 blur-[15px]" />
        <svg className="absolute right-4 top-3 w-24 h-24 opacity-45" viewBox="0 0 80 80" fill="none">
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
        <span className="anim-bokeh absolute top-[16%] right-[14%] w-20 h-20 rounded-full bg-[#CBD5E1]/20 blur-[16px]" />
        <svg className="absolute right-5 top-3 w-20 h-20 opacity-75" viewBox="0 0 64 64" fill="none">
          <path d="M38 14 C27 17, 23 30, 30 40 C36 47, 47 47, 52 42 C43 44, 34 39, 32 31 C30 23, 33 17, 38 14 Z" fill="#F8FAFC" opacity="0.9" />
          <path className="anim-sparkle" d="M18 18 L19.5 22 L23.5 23.5 L19.5 25 L18 29 L16.5 25 L12.5 23.5 L16.5 22 Z" fill="#FDE68A" />
        </svg>
      </div>
    );
  }

  if (season === 'ganesh') {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <span className="anim-bokeh absolute top-[16%] right-[14%] w-20 h-20 rounded-full bg-[#F97316]/28 blur-[15px]" />
        <span className="anim-bokeh anim-bokeh-d2 absolute bottom-[16%] right-[24%] w-16 h-16 rounded-full bg-[#FACC15]/26 blur-[12px]" />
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
        <span className="anim-bokeh absolute top-[18%] right-[14%] w-20 h-20 rounded-full bg-[#D4AF37]/22 blur-[16px]" />
        <span className="anim-bokeh anim-bokeh-d2 absolute bottom-[18%] right-[28%] w-14 h-14 rounded-full bg-[#A7F3D0]/16 blur-[12px]" />
      </div>
    );
  }

  return null;
}

/** Automated Ambient Effect (Snowfall in Christmas, Gold Diya Stardust in Diwali/Navratri, Pastel Gulal in Holi) */
export function SeasonalAmbientOverlay({ season }: { season: SeasonalThemeId }) {
  if (season === 'christmas') {
    return <AmbientSnowfall enabled />;
  }
  if (season === 'diwali' || season === 'navratri' || season === 'holi') {
    const colors =
      season === 'holi'
        ? ['#EC4899', '#FACC15', '#06B6D4', '#A78BFA', '#34D399', '#FB923C']
        : ['#FEF08A', '#FACC15', '#F59E0B', '#FDE68A', '#FDBA74', '#FFFBEB'];
    return (
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
        {colors.map((c, i) => (
          <span
            key={i}
            className="xmas-snow-orb"
            style={{
              left: `${(i * 16 + 8) % 94}vw`,
              width: `${4 + (i % 3)}px`,
              height: `${4 + (i % 3)}px`,
              opacity: 0.42,
              background: `radial-gradient(circle, ${c} 0%, transparent 75%)`,
              boxShadow: `0 0 6px ${c}`,
              animationDuration: `${14 + (i % 4) * 2.5}s`,
              animationDelay: `${-(i * 2.3)}s`,
            }}
          />
        ))}
      </div>
    );
  }
  return null;
}
