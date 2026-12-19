'use client';

import React from 'react';
import { ExternalLink, Sparkles, Calendar, Volume2 } from 'lucide-react';
import {
  getActiveSeasonalTheme,
  SEASONAL_THEMES,
  type SeasonalThemeId,
} from '@/lib/seasonalThemeEngine';
import { previewSeasonalChime } from '@/lib/silkBotanicalCartAnimation';

const STUDIO_PREVIEW_IMAGES: Partial<Record<SeasonalThemeId, string>> = {
  christmas: '/christmas/hero-xmas-backdrop.webp',
  uttarayan: '/seasons/uttarayan-hero.webp',
  republic: '/seasons/republic-hero.webp',
  holi: '/seasons/holi-hero.webp',
  independence: '/seasons/republic-hero.webp',
  navratri: '/seasons/navratri-hero.webp',
  diwali: '/seasons/diwali-hero.webp',
  janmashtami: '/seasons/janmashtami-hero.webp',
};

interface AdminThemesTabProps {
  dark: boolean;
}

export function AdminThemesTab({ dark }: AdminThemesTabProps) {
  const activeSeason = getActiveSeasonalTheme();
  const cardBg = dark
    ? 'bg-[#111827] border-slate-800 text-slate-100'
    : 'bg-white border-slate-200/90 text-slate-900';
  const muted = dark ? 'text-slate-400' : 'text-slate-500';

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className={`rounded-2xl border p-5 flex flex-wrap items-center justify-between gap-4 ${cardBg}`}>
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-amber-500/15 text-amber-500 flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-extrabold text-base">
                Automated Seasonal &amp; Festival Themes
              </h2>
              <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500">
                AUTO IST • ACTIVE: {activeSeason.label.toUpperCase()}
              </span>
            </div>
            <p className={`text-xs mt-0.5 ${muted}`}>
              Switches automatically at IST midnight all year (zero manual work). Tap{' '}
              <strong>Preview Live</strong> on any festival below to inspect it on your storefront immediately.
            </p>
          </div>
        </div>
        <a
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="px-4 py-2 rounded-xl bg-[#0C831F] hover:bg-[#096B19] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0"
        >
          <span>Open Live Store</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>

      {/* All 14 Seasonal & Festival Theme Preview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {Object.values(SEASONAL_THEMES).map((theme) => {
          const isCurrent = activeSeason.id === theme.id;
          const studioImg = STUDIO_PREVIEW_IMAGES[theme.id];

          return (
            <div
              key={theme.id}
              className={`rounded-2xl border overflow-hidden flex flex-col justify-between transition-all ${
                isCurrent
                  ? 'border-emerald-500 ring-2 ring-emerald-500/25'
                  : cardBg
              }`}
            >
              {/* Visual Preview Banner */}
              <div
                className="relative h-28 w-full overflow-hidden flex items-end p-3"
                style={{ background: theme.heroGlowGradient }}
              >
                {studioImg && (
                  <img
                    src={studioImg}
                    alt={theme.label}
                    loading="lazy"
                    decoding="async"
                    className="absolute inset-0 w-full h-full object-cover object-right opacity-95"
                  />
                )}
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(95deg, rgba(10,40,26,0.86) 0%, rgba(10,40,26,0.45) 55%, rgba(10,40,26,0.08) 100%)',
                  }}
                />
                {theme.headerRibbonGradient && (
                  <div
                    className="absolute top-0 inset-x-0 h-[3px]"
                    style={{ background: theme.headerRibbonGradient }}
                  />
                )}
                <div className="relative z-10 w-full flex items-end justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-amber-200/90 flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      <span>{theme.dateWindow}</span>
                    </div>
                    <div className="font-serif font-bold text-sm text-white leading-tight mt-0.5 drop-shadow-xs">
                      {theme.label}
                    </div>
                  </div>
                  {isCurrent && (
                    <span className="text-[9.5px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-500 text-white shadow-sm shrink-0">
                      ACTIVE NOW
                    </span>
                  )}
                </div>
              </div>

              {/* Details + Live Preview CTA */}
              <div className="p-3.5 space-y-3 flex-1 flex flex-col justify-between">
                <div className="space-y-2">
                  <p className={`text-[11px] leading-snug line-clamp-2 ${muted}`}>
                    {theme.welcomeTagline}
                  </p>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1">
                      {theme.cartLeafPalette.slice(0, 6).map((hex, i) => (
                        <span
                          key={i}
                          className="w-3.5 h-3.5 rounded-full border border-black/15"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                    {studioImg && (
                      <span className="text-[9.5px] font-extrabold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400">
                        Studio Pack
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <a
                    href={`/?season=${theme.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 py-2 px-3 rounded-xl bg-[#0C831F] hover:bg-[#096B19] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <span>Preview Live</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => previewSeasonalChime(theme.id)}
                    title={`Play ${theme.label} Add-to-Cart chime`}
                    className={`py-2 px-2.5 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors shrink-0 ${
                      dark
                        ? 'border-slate-700 bg-slate-800 hover:bg-slate-700 text-amber-300'
                        : 'border-slate-200 bg-slate-50 hover:bg-amber-50 text-amber-700'
                    }`}
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>Sound</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
