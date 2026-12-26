'use client';

import React from 'react';

/**
 * AyurSwift Christmas Edition — Photorealistic Luxury Holiday Decorations
 * Uses studio-rendered transparent WebP assets in /public/christmas/ +
 * multi-layered 3D snow pillows, fractal crystalline snowflakes, and 60fps
 * physics animations (wind-sway snow, breathing tungsten bokeh, subtle shimmer).
 */

export function AyurSwiftXmasLogo({
  isChristmas = true,
  tone = 'dark',
}: {
  isChristmas?: boolean;
  tone?: 'dark' | 'light' | 'gold';
}) {
  const ayurColor =
    tone === 'gold'
      ? 'text-[#F5D68E]'
      : tone === 'light'
      ? 'text-white'
      : 'text-[#1B2A21]';
  const swiftColor =
    tone === 'gold'
      ? 'text-[#F8E2A8]'
      : tone === 'light'
      ? 'text-[#7DD3C6]'
      : 'text-[#0D7377]';
  const taglineColor =
    tone === 'gold'
      ? 'text-[#F5D68E]/80'
      : tone === 'light'
      ? 'text-white/75'
      : 'text-[#4C5C52]';

  return (
    <div className="flex items-center gap-1.5 shrink-0 select-none">
      {isChristmas ? (
        <img
          src="/christmas/ayurswift-xmas-emblem.webp"
          alt="AyurSwift Festive Emblem"
          width={38}
          height={34}
          loading="eager"
          decoding="async"
          className={`w-[38px] h-[34px] object-contain shrink-0 ${
            tone === 'dark'
              ? 'drop-shadow-[0_2px_4px_rgba(27,42,33,0.16)]'
              : 'drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)]'
          }`}
        />
      ) : (
        <img
          src="/ayurswift-emblem-clean.webp"
          alt="AyurSwift Emblem"
          width={38}
          height={31}
          loading="eager"
          decoding="async"
          className={`w-[36px] h-[30px] object-contain shrink-0 ${
            tone === 'dark'
              ? 'drop-shadow-[0_1px_2px_rgba(27,42,33,0.14)]'
              : 'drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)]'
          }`}
        />
      )}
      <div className="leading-none">
        <div className="text-[15.5px] font-extrabold tracking-tight">
          <span className={ayurColor}>Ayur</span>
          <span className={`italic ${swiftColor}`}>Swift</span>
        </div>
        <div className={`text-[5.5px] font-bold tracking-[0.14em] uppercase mt-[2px] ${taglineColor}`}>
          Tradition Meets Speed
        </div>
      </div>
    </div>
  );
}

/** Photorealistic frosted spruce garland swags with glowing tungsten bokeh lights */
export function PineGarlandPair() {
  return (
    <div
      className="pointer-events-none relative h-0 overflow-x-clip overflow-y-visible z-10"
      aria-hidden="true"
    >
      {/* Left Garland Swag */}
      <div className="absolute left-0 -top-[2px] w-[128px] sm:w-[188px] h-[28px] sm:h-[38px] overflow-visible">
        <img
          src="/christmas/pine-garland.webp?v=2"
          alt=""
          width={320}
          height={96}
          loading="eager"
          decoding="async"
          className="w-full h-full object-contain object-left-top drop-shadow-[0_2px_4px_rgba(16,42,26,0.2)]"
        />
        {/* Live warm breathing bokeh lights aligned over garland bulbs */}
        <span className="anim-bokeh absolute top-[7px] left-[28px] w-2.5 h-2.5 rounded-full bg-[#FEF08A]/85 blur-[2.5px]" />
        <span className="anim-bokeh anim-bokeh-d1 absolute top-[12px] left-[64px] w-3 h-3 rounded-full bg-[#FDE047]/85 blur-[3px]" />
        <span className="anim-bokeh anim-bokeh-d2 absolute top-[8px] left-[98px] w-2.5 h-2.5 rounded-full bg-[#FEF08A]/80 blur-[2.5px]" />
      </div>

      {/* Right Mirrored Garland Swag */}
      <div className="absolute right-0 -top-[2px] w-[128px] sm:w-[188px] h-[28px] sm:h-[38px] overflow-visible">
        <img
          src="/christmas/pine-garland.webp?v=2"
          alt=""
          width={320}
          height={96}
          loading="eager"
          decoding="async"
          className="w-full h-full object-contain object-left-top scale-x-[-1] drop-shadow-[0_2px_4px_rgba(16,42,26,0.2)]"
        />
        <span className="anim-bokeh anim-bokeh-d1 absolute top-[7px] right-[28px] w-2.5 h-2.5 rounded-full bg-[#FEF08A]/85 blur-[2.5px]" />
        <span className="anim-bokeh anim-bokeh-d2 absolute top-[12px] right-[64px] w-3 h-3 rounded-full bg-[#FDE047]/85 blur-[3px]" />
        <span className="anim-bokeh anim-bokeh-d3 absolute top-[8px] right-[98px] w-2.5 h-2.5 rounded-full bg-[#FEF08A]/80 blur-[2.5px]" />
      </div>
    </div>
  );
}

/** Photorealistic waxy emerald holly leaves with glossy specular ruby berries */
export function HollySprig({ className = 'w-6 h-5' }: { className?: string }) {
  return (
    <img
      src="/christmas/holly-sprig.webp"
      alt=""
      width={64}
      height={52}
      loading="lazy"
      decoding="async"
      aria-hidden="true"
      className={`pointer-events-none select-none object-contain drop-shadow-[0_1.5px_2.5px_rgba(20,40,25,0.28)] ${className}`}
    />
  );
}

/** Realistic 3D shaded fluffy snow pillow drift with soft ice-blue underbelly */
export function SnowCap({
  className = 'w-[76px] h-[12px]',
  stretch = false,
}: {
  className?: string;
  stretch?: boolean;
}) {
  return (
    <svg
      className={`pointer-events-none drop-shadow-[0_2px_3px_rgba(118,154,178,0.32)] ${className}`}
      viewBox="0 0 140 20"
      preserveAspectRatio={stretch ? 'none' : 'xMidYMid meet'}
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="xmasSnowVol" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="62%" stopColor="#F5FAFE" />
          <stop offset="100%" stopColor="#D8E8F3" />
        </linearGradient>
      </defs>
      {/* Main puffy snow mound */}
      <path
        d="M2 12.5 C12 4.5, 28 3, 42 7.5 C54 1.5, 76 1, 92 6.5 C106 2, 124 4, 138 11.5 C139 14, 132 16.5, 118 15.8 C102 15, 92 18, 74 16.2 C56 14.5, 42 18.2, 24 16 C12 14.8, 2 15.5, 2 12.5 Z"
        fill="url(#xmasSnowVol)"
      />
      {/* Crisp top specular frost ridge */}
      <path
        d="M12 9 C22 5.2, 34 5.5, 43 8.2 C57 3.2, 74 3, 89 7.2 C104 4, 118 5.2, 128 9.2"
        stroke="#FFFFFF"
        strokeWidth="1.6"
        strokeLinecap="round"
        opacity="0.95"
      />
    </svg>
  );
}

/** Photorealistic luxury silk satin ribbon bow draped diagonally on top-right corner */
export function CornerRibbonBow({ variant }: { variant: 'red' | 'gold' }) {
  const src = variant === 'red' ? '/christmas/bow-red.webp' : '/christmas/bow-gold.webp';
  return (
    <img
      src={src}
      alt=""
      width={84}
      height={84}
      loading="lazy"
      decoding="async"
      aria-hidden="true"
      className="pointer-events-none select-none absolute -top-3.5 -right-3.5 w-[50px] h-[50px] object-contain drop-shadow-[0_4px_7px_rgba(24,18,12,0.34)] transition-transform duration-300 group-hover:scale-105 group-hover:rotate-2"
    />
  );
}

/** Photorealistic royal-emerald holiday hero backdrop + live golden stardust shimmer */
export function HeroHolidayArt() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {/* Studio-rendered royal emerald velvet + frosted spruce + filigree crimson/gold baubles */}
      <img
        src="/christmas/hero-xmas-backdrop.webp"
        alt=""
        width={960}
        height={540}
        loading="eager"
        decoding="async"
        className="w-full h-full object-cover object-right opacity-95"
      />
      {/* Smooth emerald readability veil on left 58% so white headline & buttons stay razor-sharp */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(95deg, rgba(10,46,29,0.84) 0%, rgba(11,53,33,0.62) 48%, rgba(11,53,33,0.12) 78%, rgba(11,53,33,0.04) 100%)',
        }}
      />
      {/* Live breathing warm gold stardust motes */}
      <span className="anim-bokeh absolute top-[22%] right-[34%] w-2 h-2 rounded-full bg-[#FEF08A]/85 blur-[2px]" />
      <span className="anim-bokeh anim-bokeh-d1 absolute top-[48%] right-[24%] w-2.5 h-2.5 rounded-full bg-[#FACC15]/75 blur-[3px]" />
      <span className="anim-bokeh anim-bokeh-d2 absolute bottom-[26%] right-[31%] w-1.5 h-1.5 rounded-full bg-[#FFF7CD]/90 blur-[1.5px]" />
      <span className="anim-bokeh anim-bokeh-d3 absolute top-[32%] right-[12%] w-2 h-2 rounded-full bg-[#FDE68A]/70 blur-[2.5px]" />
    </div>
  );
}

/** Photorealistic warm tungsten bokeh fairy lights draped across Luxury Grooming card */
export function GroomingFairyLights() {
  const bulbs = [
    { left: '48%', top: '12%', size: 18, core: 4, delay: '' },
    { left: '58%', top: '26%', size: 24, core: 5, delay: 'anim-bokeh-d1' },
    { left: '69%', top: '31%', size: 20, core: 4.5, delay: 'anim-bokeh-d2' },
    { left: '80%', top: '26%', size: 26, core: 5, delay: 'anim-bokeh-d3' },
    { left: '91%', top: '14%', size: 22, core: 4.5, delay: 'anim-bokeh-d1' },
  ];

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {/* Soft warm atmospheric bokeh depth circles */}
      <span className="anim-bokeh absolute -top-4 right-[22%] w-16 h-16 rounded-full bg-[#F59E0B]/18 blur-[12px]" />
      <span className="anim-bokeh anim-bokeh-d2 absolute top-3 right-[6%] w-14 h-14 rounded-full bg-[#FDE047]/16 blur-[10px]" />
      <span className="anim-bokeh anim-bokeh-d3 absolute bottom-1 right-[32%] w-12 h-12 rounded-full bg-[#FACC15]/14 blur-[9px]" />

      {/* Fine metallic gold fairy-light wire */}
      <svg
        className="absolute inset-x-0 top-0 w-full h-[64px]"
        viewBox="0 0 380 64"
        fill="none"
        preserveAspectRatio="none"
      >
        <path
          d="M150 -4 C210 34, 292 38, 386 4"
          stroke="#E5C158"
          strokeWidth="0.85"
          opacity="0.58"
        />
      </svg>

      {/* Realistic multi-layered glowing tungsten bulbs */}
      {bulbs.map((b, i) => (
        <span
          key={i}
          className={`anim-bokeh ${b.delay} absolute -translate-x-1/2 -translate-y-1/2 flex items-center justify-center`}
          style={{ left: b.left, top: b.top, width: b.size, height: b.size }}
        >
          <span
            className="absolute inset-0 rounded-full"
            style={{
              background:
                'radial-gradient(circle, rgba(254,240,138,0.85) 0%, rgba(250,204,21,0.35) 45%, rgba(250,204,21,0) 75%)',
            }}
          />
          <span
            className="rounded-full bg-[#FFFDF0] shadow-[0_0_6px_#FEF08A]"
            style={{ width: b.core, height: b.core }}
          />
        </span>
      ))}
    </div>
  );
}

/** Intricate 6-point dendritic fractal crystalline snowflake SVG */
export function DetailedSnowflake({
  className = 'w-10 h-10',
  color = '#B91C1C',
}: {
  className?: string;
  color?: string;
}) {
  const arms = [0, 60, 120, 180, 240, 300];
  return (
    <svg
      className={`pointer-events-none ${className}`}
      viewBox="0 0 64 64"
      fill="none"
      stroke={color}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="32" cy="32" r="3" strokeWidth="1.2" opacity="0.85" />
      {arms.map((deg) => (
        <g key={deg} transform={`rotate(${deg} 32 32)`}>
          <line x1="32" y1="32" x2="32" y2="5" strokeWidth="1.35" />
          <path d="M27.5 13 L32 8.5 L36.5 13" strokeWidth="1.2" />
          <path d="M26 20 L32 14.5 L38 20" strokeWidth="1.15" />
          <path d="M28.5 25.5 L32 22.5 L35.5 25.5" strokeWidth="1" />
        </g>
      ))}
    </svg>
  );
}

export function PromoCardWatermark({ variant }: { variant: 'blush' | 'pine' | 'gold' }) {
  if (variant === 'blush') {
    return (
      <>
        <DetailedSnowflake
          color="#C24152"
          className="absolute right-[96px] top-1/2 -translate-y-1/2 w-[54px] h-[54px] opacity-25 anim-crystal-spin"
        />
        <DetailedSnowflake
          color="#C24152"
          className="absolute right-[72px] bottom-1.5 w-[26px] h-[26px] opacity-22"
        />
      </>
    );
  }
  if (variant === 'pine') {
    return (
      <>
        <DetailedSnowflake
          color="#E2F1F8"
          className="absolute right-[98px] top-1/2 -translate-y-1/2 w-[42px] h-[42px] opacity-30 anim-crystal-spin"
        />
        <DetailedSnowflake
          color="#E2F1F8"
          className="absolute right-[12px] bottom-1 w-[24px] h-[24px] opacity-25"
        />
      </>
    );
  }
  return (
    <>
      <DetailedSnowflake
        color="#B88224"
        className="absolute right-[96px] bottom-1.5 w-[34px] h-[34px] opacity-32 anim-crystal-spin"
      />
      <svg
        className="pointer-events-none absolute right-[94px] top-2 w-[54px] h-[54px] opacity-75"
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
      >
        <path
          className="anim-sparkle"
          d="M20 10 L22 17 L29 19 L22 21 L20 28 L18 21 L11 19 L18 17 Z"
          fill="#D4A33A"
        />
        <path
          className="anim-sparkle anim-sparkle-delay"
          d="M46 28 L47.6 33 L52.5 34.5 L47.6 36 L46 41 L44.4 36 L39.5 34.5 L44.4 33 Z"
          fill="#E5B94B"
        />
      </svg>
    </>
  );
}

/** Smooth 2-depth parallax ambient winter snowfall (soft bokeh orbs + crisp micro crystals) */
export function AmbientSnowfall({ enabled = true }: { enabled?: boolean }) {
  if (!enabled) return null;
  const flakes = [
    { left: 6, size: 5, dur: 14, delay: -2, blur: 1, opacity: 0.45 },
    { left: 15, size: 3.5, dur: 18, delay: -7, blur: 0, opacity: 0.38 },
    { left: 26, size: 6, dur: 13, delay: -4, blur: 1.5, opacity: 0.42 },
    { left: 38, size: 4, dur: 16, delay: -11, blur: 0.5, opacity: 0.36 },
    { left: 52, size: 5.5, dur: 15, delay: -3, blur: 1.2, opacity: 0.4 },
    { left: 64, size: 3.5, dur: 19, delay: -9, blur: 0, opacity: 0.35 },
    { left: 75, size: 6, dur: 13.5, delay: -6, blur: 1.5, opacity: 0.44 },
    { left: 84, size: 4, dur: 17, delay: -12, blur: 0.5, opacity: 0.38 },
    { left: 93, size: 5, dur: 14.5, delay: -5, blur: 1, opacity: 0.42 },
  ];
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
      {flakes.map((f, i) => (
        <span
          key={i}
          className="xmas-snow-orb"
          style={{
            left: `${f.left}vw`,
            width: `${f.size}px`,
            height: `${f.size}px`,
            opacity: f.opacity,
            filter: f.blur ? `blur(${f.blur}px)` : undefined,
            animationDuration: `${f.dur}s`,
            animationDelay: `${f.delay}s`,
          }}
        />
      ))}
    </div>
  );
}
