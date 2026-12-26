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
  uttarayan: '/uttarayan/hero-uttarayan.webp?v=2',
  republic: '/seasons/republic-hero.webp',
  holi: '/seasons/holi-hero.webp',
  independence: '/seasons/republic-hero.webp',
  navratri: '/seasons/navratri-hero.webp',
  diwali: '/seasons/diwali-hero.webp',
  janmashtami: '/seasons/janmashtami-hero.webp',
};

export function hasSeasonalTopGarland(season: SeasonalThemeId): boolean {
  return (
    season === 'christmas' ||
    season === 'uttarayan' ||
    season === 'diwali' ||
    season === 'navratri' ||
    season === 'ganesh'
  );
}

/** Photorealistic Uttarayan Marigold Toran + Mini Paper Kites Corner Swags (Dec 26 – Jan 14) */
function UttarayanToranKitesPair() {
  return (
    <div
      className="pointer-events-none relative h-0 overflow-x-clip overflow-y-visible z-10"
      aria-hidden="true"
    >
      {/* Left Marigold & Kites Corner Swag (neatly frames outer corner without touching logo) */}
      <div className="absolute -left-[12px] -top-[10px] w-[96px] sm:w-[138px] h-[92px] sm:h-[132px] overflow-visible">
        <img
          src="/uttarayan/toran-kites-corner.webp?v=2"
          alt=""
          width={260}
          height={250}
          loading="eager"
          decoding="async"
          className="w-full h-full object-contain object-left-top drop-shadow-[0_2px_4px_rgba(48,24,4,0.22)]"
        />
      </div>
      {/* Right Mirrored Marigold & Kites Corner Swag (behind z-20 Quick button, zero overlap) */}
      <div className="absolute -right-[12px] -top-[10px] w-[96px] sm:w-[138px] h-[92px] sm:h-[132px] overflow-visible">
        <img
          src="/uttarayan/toran-kites-corner.webp?v=2"
          alt=""
          width={260}
          height={250}
          loading="eager"
          decoding="async"
          className="w-full h-full object-contain object-left-top scale-x-[-1] drop-shadow-[0_2px_4px_rgba(48,24,4,0.22)]"
        />
      </div>
    </div>
  );
}

/** Crisp Photorealistic Wooden Firki + Marigold inside the Search Bar (Uttarayan) */
export function UttarayanSearchFirki() {
  return (
    <img
      src="/uttarayan/firki-bar.webp?v=2"
      alt=""
      width={36}
      height={30}
      loading="eager"
      decoding="async"
      aria-hidden="true"
      className="pointer-events-none select-none h-7 w-auto object-contain shrink-0 mr-1 drop-shadow-[0_1px_2px_rgba(0,0,0,0.18)]"
    />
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
  if (season === 'uttarayan') {
    return <UttarayanToranKitesPair />;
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
              season === 'uttarayan'
                ? 'linear-gradient(95deg, rgba(10,50,42,0.88) 0%, rgba(12,56,48,0.58) 44%, rgba(12,56,48,0.08) 72%, rgba(12,56,48,0) 100%)'
                : 'linear-gradient(95deg, rgba(10,46,29,0.86) 0%, rgba(11,53,33,0.64) 48%, rgba(11,53,33,0.12) 78%, rgba(11,53,33,0.04) 100%)',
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

/** Automated Ambient Effect (Snowfall, Rising Diya Embers, Gliding Kites, Pastel Gulal, Monsoon Rain, etc.) */
export function SeasonalAmbientOverlay({ season }: { season: SeasonalThemeId }) {
  if (season === 'christmas') {
    return <AmbientSnowfall enabled />;
  }

  if (season === 'diwali' || season === 'ganesh') {
    const embers = [10, 22, 36, 51, 67, 81, 92];
    return (
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
        {embers.map((left, i) => (
          <span
            key={i}
            style={{
              position: 'fixed',
              left: `${left}vw`,
              top: 0,
              width: `${4 + (i % 3)}px`,
              height: `${4 + (i % 3)}px`,
              borderRadius: '9999px',
              background: 'radial-gradient(circle, #FFFBEB 0%, #FACC15 55%, rgba(245,158,11,0) 100%)',
              boxShadow: '0 0 8px rgba(250,204,21,0.75)',
              animation: `emberRise ${12 + (i % 4) * 2.5}s ease-in-out ${-(i * 2.1)}s infinite`,
            }}
          />
        ))}
      </div>
    );
  }

  if (season === 'uttarayan') {
    // Keep Uttarayan ultra-clean and photographic (zero cartoony floating SVG shapes)
    return null;
  }

  if (season === 'monsoon') {
    const drops = [8, 20, 34, 49, 63, 76, 89];
    return (
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
        {drops.map((left, i) => (
          <span
            key={i}
            style={{
              position: 'fixed',
              left: `${left}vw`,
              top: 0,
              width: '1.5px',
              height: `${14 + (i % 3) * 5}px`,
              borderRadius: '9999px',
              background: 'linear-gradient(180deg, rgba(56,189,248,0) 0%, rgba(125,211,252,0.55) 100%)',
              animation: `rainStreak ${4.5 + (i % 3) * 1.2}s linear ${-(i * 0.9)}s infinite`,
            }}
          />
        ))}
      </div>
    );
  }

  if (season === 'navratri' || season === 'holi' || season === 'janmashtami' || season === 'republic' || season === 'independence') {
    const colors =
      season === 'holi'
        ? ['#EC4899', '#FACC15', '#06B6D4', '#A78BFA', '#34D399', '#FB923C']
        : season === 'janmashtami'
        ? ['#14B8A6', '#FACC15', '#3B82F6', '#10B981', '#FDE047', '#38BDF8']
        : season === 'republic' || season === 'independence'
        ? ['#FF9933', '#FFFFFF', '#138808', '#FF9933', '#FFFFFF', '#138808']
        : ['#FEF08A', '#FACC15', '#EC4899', '#F59E0B', '#A855F7', '#FDE68A'];
    return (
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
        {colors.map((c, i) => (
          <span
            key={i}
            className="xmas-snow-orb"
            style={{
              left: `${(i * 16 + 8) % 94}vw`,
              width: `${4.5 + (i % 3)}px`,
              height: `${4.5 + (i % 3)}px`,
              opacity: 0.45,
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

/** Festival-Specific Section Divider Micro-Accent (next to Shop by Category & Top Brands) */
export function SeasonalDividerAccent({ season }: { season: SeasonalThemeId }) {
  if (season === 'christmas') {
    return (
      <img
        src="/christmas/holly-sprig.webp"
        alt=""
        width={22}
        height={18}
        loading="lazy"
        decoding="async"
        aria-hidden="true"
        className="w-5 h-5 -ml-1.5 object-contain pointer-events-none select-none"
      />
    );
  }
  if (season === 'uttarayan') {
    return (
      <img
        src="/uttarayan/firki-kite-trio.webp?v=2"
        alt=""
        width={48}
        height={34}
        loading="lazy"
        decoding="async"
        aria-hidden="true"
        className="h-6 w-auto -ml-1 object-contain pointer-events-none select-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.12)]"
      />
    );
  }
  if (season === 'classic') return null;

  const badge =
    season === 'diwali' || season === 'ganesh'
      ? '🪔'
      : season === 'holi'
      ? '🎨'
      : season === 'navratri'
      ? '✨'
      : season === 'janmashtami'
      ? '🦚'
      : season === 'monsoon'
      ? '🌧️'
      : season === 'summer'
      ? '☀️'
      : season === 'shivratri'
      ? '🌙'
      : '✦';

  return (
    <span aria-hidden="true" className="text-[13px] leading-none -ml-1 select-none">
      {badge}
    </span>
  );
}

/** Top Shimmer Trim for Floating Bottom Nav Pill on Non-Christmas Festivals */
export function SeasonalNavTrim({ season }: { season: SeasonalThemeId }) {
  if (season === 'christmas' || season === 'classic') return null;
  const ribbon = SEASONAL_THEMES[season]?.headerRibbonGradient;
  if (!ribbon) return null;
  return (
    <span
      aria-hidden="true"
      style={{ background: ribbon }}
      className="pointer-events-none absolute -top-[1px] left-7 right-7 h-[2px] rounded-full opacity-85 z-10"
    />
  );
}
