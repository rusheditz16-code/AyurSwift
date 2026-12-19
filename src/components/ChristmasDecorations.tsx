'use client';

import React from 'react';

/**
 * AyurSwift Christmas Edition — Vector Decoration Primitives
 * Zero external image dependencies; crisp at 2x/3x Retina.
 * Import into AyurSwiftChristmasHome.tsx (gated by isChristmas).
 */

export function AyurSwiftXmasLogo({ isChristmas = true }: { isChristmas?: boolean }) {
  return (
    <div className="flex items-center gap-1.5 shrink-0 select-none">
      <svg className="w-[38px] h-[36px] shrink-0 overflow-visible" viewBox="0 0 64 58" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="asLeafGrad" x1="10" y1="16" x2="31" y2="48" gradientUnits="userSpaceOnUse">
            <stop stopColor="#84C241" />
            <stop offset="1" stopColor="#276E2E" />
          </linearGradient>
          <linearGradient id="asOrangeGrad" x1="28" y1="38" x2="54" y2="14" gradientUnits="userSpaceOnUse">
            <stop stopColor="#F59E0B" />
            <stop offset="1" stopColor="#E65100" />
          </linearGradient>
          <linearGradient id="asTealGrad" x1="29" y1="50" x2="58" y2="18" gradientUnits="userSpaceOnUse">
            <stop stopColor="#0E4A5C" />
            <stop offset="1" stopColor="#14919B" />
          </linearGradient>
          <linearGradient id="asSantaHatGrad" x1="4" y1="2" x2="22" y2="18" gradientUnits="userSpaceOnUse">
            <stop stopColor="#EF4444" />
            <stop offset="1" stopColor="#991B1B" />
          </linearGradient>
        </defs>
        <path d="M12 18 C22 19 30 28 29 44 C22 45 10 38 11 23 C11 20 11.4 18.8 12 18Z" fill="url(#asLeafGrad)" />
        <path d="M16 24 C21 30 25 36 27 46" stroke="#F8F6F1" strokeWidth="2.1" strokeLinecap="round" />
        <path d="M29 42 C32 31 40 22 49 18 C43 16 36 17 31 20 C39 14 52 13 56 18 C49 27 38 35 29 46Z" fill="url(#asOrangeGrad)" />
        <path d="M31 50 C39 38 50 28 57 19 C60 25 57 34 50 40 C50 38 49 36 47 36 C42 42 36 47 31 50Z" fill="url(#asTealGrad)" />
        {isChristmas && (
          <g>
            <path d="M8 18 C5 12 11 5 18 7 C21 8 23 11 22 14 C16 14 11 16 8 18Z" fill="url(#asSantaHatGrad)" />
            <path d="M8 16 C4 18 3 21 4 23 L7 22 C7 19 8.5 18 10 17Z" fill="#B91C1C" />
            <rect x="6" y="13" width="16.5" height="5" rx="2.5" transform="rotate(-14 6 13)" fill="#FFFFFF" stroke="#DFEBF2" strokeWidth="0.6" />
            <circle cx="4.5" cy="23.5" r="2.8" fill="#FFFFFF" stroke="#DFEBF2" strokeWidth="0.6" />
          </g>
        )}
      </svg>
      <div className="leading-none">
        <div className="text-[15.5px] font-extrabold tracking-tight">
          <span className="text-[#1B2A21]">Ayur</span>
          <span className="italic text-[#0D7377]">Swift</span>
        </div>
        <div className="text-[5.5px] font-bold tracking-[0.14em] text-[#4C5C52] uppercase mt-[2px]">
          Tradition Meets Speed
        </div>
      </div>
    </div>
  );
}

export function PineGarlandPair() {
  const garlandPaths = (
    <>
      <path d="M-2 3 C30 9 75 11 138 2" stroke="#183F26" strokeWidth="5" strokeLinecap="round" />
      <g stroke="#1E4D2F" strokeWidth="2" strokeLinecap="round">
        <path d="M8 5 L4 18" /><path d="M16 7 L10 21" /><path d="M24 8 L19 23" />
        <path d="M33 9 L29 22" /><path d="M42 10 L38 23" /><path d="M51 10 L48 22" />
        <path d="M60 10 L57 21" /><path d="M69 9 L68 20" /><path d="M79 8 L78 19" />
        <path d="M89 7 L89 18" /><path d="M100 6 L101 16" /><path d="M111 4 L114 13" />
      </g>
      <g stroke="#4E8B55" strokeWidth="1.4" strokeLinecap="round">
        <path d="M12 6 L18 19" /><path d="M28 8 L35 20" /><path d="M46 10 L53 20" />
        <path d="M65 9 L72 18" /><path d="M85 7 L92 16" /><path d="M104 5 L110 13" />
      </g>
      <circle cx="24" cy="11" r="2.7" fill="#DC2626" />
      <circle cx="23.2" cy="10.2" r="0.8" fill="#FFFFFF" opacity="0.8" />
      <circle cx="28" cy="13.5" r="2.3" fill="#B91C1C" />
      <circle cx="62" cy="10.5" r="2.6" fill="#DC2626" />
      <circle cx="101" cy="7.5" r="2.2" fill="#DC2626" />
      <circle className="anim-fairy" cx="40" cy="15" r="4.6" fill="#FACC15" opacity="0.3" />
      <circle cx="40" cy="15" r="2.1" fill="#FEF08A" />
      <circle className="anim-fairy anim-fairy-delay-1" cx="78" cy="12" r="4.6" fill="#FACC15" opacity="0.32" />
      <circle cx="78" cy="12" r="2" fill="#FEF08A" />
      <circle className="anim-fairy anim-fairy-delay-2" cx="118" cy="7" r="4" fill="#FACC15" opacity="0.28" />
      <circle cx="118" cy="7" r="1.8" fill="#FEF08A" />
    </>
  );

  return (
    <div className="pointer-events-none relative h-0 overflow-x-clip overflow-y-visible" aria-hidden="true">
      <svg className="absolute left-0 -top-[2px] w-[142px] h-[32px] z-10" viewBox="0 0 150 36" fill="none">
        {garlandPaths}
      </svg>
      <svg className="absolute right-0 -top-[2px] w-[142px] h-[32px] z-10 scale-x-[-1]" viewBox="0 0 150 36" fill="none">
        {garlandPaths}
      </svg>
    </div>
  );
}

export function HollySprig({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 12 C8 5 3 6 2 8 C4 10 5 12 3 15 C7 15 10 14 12 12Z" fill="#1B5E20" />
      <path d="M12 12 C16 5 21 7 22 9 C19 10 18 13 20 15 C16 15 13 14 12 12Z" fill="#0C831F" />
      <circle cx="11.5" cy="11.2" r="2.2" fill="#DC2626" />
      <circle cx="14.3" cy="13" r="1.9" fill="#B91C1C" />
      <circle cx="10.7" cy="10.4" r="0.6" fill="#FFFFFF" opacity="0.85" />
    </svg>
  );
}

export function SnowCap({
  className = 'w-[68px] h-[10px]',
  stretch = false,
}: {
  className?: string;
  stretch?: boolean;
}) {
  return (
    <svg
      className={`pointer-events-none ${className}`}
      viewBox="0 0 110 12"
      preserveAspectRatio={stretch ? 'none' : 'xMidYMid meet'}
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M1 8 C14 1 30 1 44 6 C60 0 78 1 92 6 C100 3 106 5 109 8 C84 11 26 11 1 8Z"
        fill="#FFFFFF"
        stroke="#DFEBF2"
        strokeWidth="0.5"
      />
    </svg>
  );
}

export function CornerRibbonBow({ variant }: { variant: 'red' | 'gold' }) {
  const c =
    variant === 'red'
      ? { loopL: '#DC2626', loopR: '#B91C1C', tailL: '#991B1B', tailR: '#DC2626', knot: '#EF4444', stroke: '#7F1D1D' }
      : { loopL: '#E6C260', loopR: '#C99738', tailL: '#9E7322', tailR: '#E6C260', knot: '#FACC15', stroke: '#8C6419' };

  return (
    <svg className="pointer-events-none absolute -top-2.5 -right-2.5 w-[38px] h-[38px] drop-shadow" viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <path d="M18 14 C10 6 3 10 8 17 C12 20 17 16 18 14Z" fill={c.loopL} />
      <path d="M22 14 C30 6 37 10 32 17 C28 20 23 16 22 14Z" fill={c.loopR} />
      <path d="M18 16 L12 31 L16 28 L18 32 L20 17Z" fill={c.tailL} />
      <path d="M22 16 L28 31 L24 28 L22 32 L20 17Z" fill={c.tailR} />
      <circle cx="20" cy="14.5" r="3.4" fill={c.knot} stroke={c.stroke} strokeWidth="0.6" />
    </svg>
  );
}

export function HeroHolidayArt() {
  return (
    <svg className="pointer-events-none absolute inset-0 w-full h-full" viewBox="0 0 380 220" preserveAspectRatio="xMaxYMin slice" fill="none" aria-hidden="true">
      <path d="M368 4 C338 22 308 44 282 88" stroke="#E5C158" strokeWidth="0.9" opacity="0.55" />
      <path d="M332 28 C318 22 312 10 322 6 C329 14 333 21 332 28Z" stroke="#E5C158" strokeWidth="0.9" opacity="0.55" />
      <path d="M312 46 C298 40 284 44 280 54 C293 58 306 54 312 46Z" stroke="#E5C158" strokeWidth="0.9" opacity="0.55" />
      <path d="M294 64 C284 54 272 52 266 60 C276 68 286 69 294 64Z" stroke="#E5C158" strokeWidth="0.9" opacity="0.55" />
      <path d="M286 78 C296 86 296 98 286 106 C281 94 280 86 286 78Z" stroke="#E5C158" strokeWidth="0.9" opacity="0.55" />
      <g stroke="#2F7A4D" strokeWidth="1.8" strokeLinecap="round" opacity="0.78">
        <path d="M380 18 L348 34" /><path d="M372 22 L356 12" /><path d="M364 26 L348 16" />
        <path d="M368 24 L364 38" /><path d="M358 29 L352 44" />
      </g>
      <g stroke="#3E8F5B" strokeWidth="1.8" strokeLinecap="round" opacity="0.65">
        <path d="M382 142 L344 128" /><path d="M372 138 L360 116" /><path d="M360 134 L344 114" />
        <path d="M364 136 L348 148" /><path d="M354 132 L338 144" />
      </g>
      <g stroke="#3A8957" strokeWidth="1.7" strokeLinecap="round" opacity="0.6">
        <path d="M0 186 L34 202" /><path d="M12 192 L22 174" /><path d="M22 196 L34 182" />
      </g>
      <line x1="346" y1="0" x2="346" y2="28" stroke="#E5C158" strokeWidth="0.9" />
      <rect x="342.5" y="27" width="7" height="4" rx="1" fill="#E5C158" />
      <circle cx="346" cy="42" r="10" fill="#B91C1C" />
      <path d="M336.5 42 C341.5 39 350.5 39 355.5 42" stroke="#FACC15" strokeWidth="1.1" />
      <path d="M337.5 46 C342.5 43 349.5 43 354.5 46" stroke="#FACC15" strokeWidth="0.8" opacity="0.85" />
      <circle cx="342.5" cy="38" r="2" fill="#FFFFFF" opacity="0.4" />
      <line x1="363" y1="0" x2="363" y2="46" stroke="#E5C158" strokeWidth="0.9" />
      <rect x="360" y="45" width="6" height="3.5" rx="1" fill="#E5C158" />
      <circle cx="363" cy="56" r="8" fill="#DC2626" />
      <path d="M355.3 56 C359.3 53.5 366.7 53.5 370.7 56" stroke="#FACC15" strokeWidth="1" />
      <circle cx="360" cy="53" r="1.6" fill="#FFFFFF" opacity="0.45" />
      <g transform="translate(262 24)" stroke="#FFFFFF" strokeWidth="1" opacity="0.42">
        <path d="M0 -8 V8 M-7 -4 L7 4 M-7 4 L7 -4" />
      </g>
      <path className="anim-sparkle" d="M250 56 L252 62 L258 64 L252 66 L250 72 L248 66 L242 64 L248 62 Z" fill="#FACC15" opacity="0.85" />
      <path className="anim-sparkle anim-sparkle-delay" d="M312 104 L313.5 108.5 L318 110 L313.5 111.5 L312 116 L310.5 111.5 L306 110 L310.5 108.5 Z" fill="#FDE68A" opacity="0.8" />
    </svg>
  );
}

export function GroomingFairyLights() {
  return (
    <svg className="pointer-events-none absolute inset-x-0 top-0 h-[64px] w-full" viewBox="0 0 380 64" fill="none" preserveAspectRatio="none" aria-hidden="true">
      <path d="M160 -2 C220 28 300 30 385 6" stroke="#D9B24C" strokeWidth="0.9" opacity="0.55" />
      <circle className="anim-fairy" cx="204" cy="14" r="10" fill="#FACC15" opacity="0.18" />
      <circle cx="204" cy="14" r="2.2" fill="#FEF08A" />
      <circle className="anim-fairy anim-fairy-delay-1" cx="246" cy="22" r="12" fill="#FACC15" opacity="0.22" />
      <circle cx="246" cy="22" r="2.4" fill="#FEF08A" />
      <circle className="anim-fairy anim-fairy-delay-2" cx="294" cy="22" r="9" fill="#FACC15" opacity="0.16" />
      <circle cx="294" cy="22" r="2" fill="#FEF08A" />
      <circle className="anim-fairy anim-fairy-delay-3" cx="342" cy="15" r="11" fill="#FACC15" opacity="0.2" />
      <circle cx="342" cy="15" r="2.2" fill="#FEF08A" />
    </svg>
  );
}

export function PromoCardWatermark({ variant }: { variant: 'blush' | 'pine' | 'gold' }) {
  if (variant === 'blush') {
    return (
      <>
        <svg className="pointer-events-none absolute right-[104px] top-1/2 -translate-y-1/2 w-[54px] h-[54px] opacity-35" viewBox="0 0 60 60" fill="none" stroke="#B91C1C" strokeWidth="1.3" aria-hidden="true">
          <path d="M30 4 V56 M7.5 17 L52.5 43 M7.5 43 L52.5 17" />
          <path d="M24 10 L30 16 L36 10 M24 50 L30 44 L36 50 M13 15 L15 22 L9 24 M47 15 L45 22 L51 24" />
        </svg>
        <svg className="pointer-events-none absolute right-[80px] bottom-2 w-[26px] h-[26px] opacity-30" viewBox="0 0 60 60" fill="none" stroke="#B91C1C" strokeWidth="1.6" aria-hidden="true">
          <path d="M30 4 V56 M7.5 17 L52.5 43 M7.5 43 L52.5 17" />
        </svg>
      </>
    );
  }
  if (variant === 'pine') {
    return (
      <svg className="pointer-events-none absolute right-[104px] top-1/2 -translate-y-1/2 w-[36px] h-[36px] opacity-35" viewBox="0 0 60 60" fill="none" stroke="#FFFFFF" strokeWidth="1.5" aria-hidden="true">
        <path d="M30 4 V56 M7.5 17 L52.5 43 M7.5 43 L52.5 17" />
      </svg>
    );
  }
  return (
    <svg className="pointer-events-none absolute right-[100px] inset-y-0 w-[64px] h-full opacity-55" viewBox="0 0 64 120" fill="none" aria-hidden="true">
      <path className="anim-sparkle" d="M22 22 L24 28 L30 30 L24 32 L22 38 L20 32 L14 30 L20 28 Z" fill="#C99738" />
      <path className="anim-sparkle anim-sparkle-delay" d="M46 48 L47.5 52 L51.5 53.5 L47.5 55 L46 59 L44.5 55 L40.5 53.5 L44.5 52 Z" fill="#C99738" />
      <g transform="translate(26 92)" stroke="#B88224" strokeWidth="1.4" opacity="0.55">
        <path d="M0 -12 V12 M-10 -6 L10 6 M-10 6 L10 -6" />
      </g>
    </svg>
  );
}

export function AmbientSnowfall({ enabled = true }: { enabled?: boolean }) {
  if (!enabled) return null;
  const flakes = ['❄', '❅', '•'];
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
      {Array.from({ length: 12 }).map((_, i) => (
        <span
          key={i}
          className="xmas-snow-flake"
          style={{
            left: `${(i * 8.4 + (i % 3) * 3) % 98}vw`,
            fontSize: `${i % 3 === 2 ? 10 : 9 + (i % 4) * 2}px`,
            animationDuration: `${11 + (i % 6) * 2.5}s`,
            animationDelay: `-${(i * 1.9) % 12}s`,
          }}
        >
          {flakes[i % flakes.length]}
        </span>
      ))}
    </div>
  );
}
