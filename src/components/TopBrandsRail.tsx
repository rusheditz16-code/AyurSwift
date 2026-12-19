'use client';

import React, { useMemo } from 'react';
import { Product } from '@/types';
import { isBrandFilterable } from '@/lib/productUtils';
import { isVerifiedProductImageUrl } from '@/lib/storeConfig';
import { SeasonalDividerAccent } from '@/components/SeasonalDecorations';
import { useSeasonalTheme } from '@/lib/useSeasonalTheme';

interface TopBrandsRailProps {
  products: Product[];
  selectedBrand: string;
  onSelectBrand: (brand: string) => void;
  accentClass?: string;
}

export function TopBrandsRail({
  products,
  selectedBrand,
  onSelectBrand,
  accentClass = 'border-[#0C831F] ring-2 ring-[#0C831F]/25',
}: TopBrandsRailProps) {
  const activeSeason = useSeasonalTheme();
  const IS_CHRISTMAS = activeSeason.isChristmas;
  const brandItems = useMemo(() => {
    const map = new Map<string, { brand: string; count: number; photo: string }>();
    for (const p of products) {
      if (!p.isLive || p.stockQuantity <= 0 || !isBrandFilterable(p.brand)) continue;
      const key = p.brand.trim().toLowerCase();
      const existing = map.get(key);
      const photo =
        (isVerifiedProductImageUrl(p.imageUrl) && p.imageUrl) ||
        (p.images || []).find((u) => isVerifiedProductImageUrl(u)) ||
        '';
      if (!existing) {
        map.set(key, { brand: p.brand.trim(), count: 1, photo });
      } else {
        existing.count += 1;
        if (!existing.photo && photo) existing.photo = photo;
      }
    }
    return Array.from(map.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 12);
  }, [products]);

  if (brandItems.length < 3) return null;

  return (
    <section aria-labelledby="top-brands-heading" className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2
            id="top-brands-heading"
            className={`${IS_CHRISTMAS ? 'font-serif font-bold text-[19px]' : 'font-black text-base sm:text-lg'} text-[#181B18] tracking-tight`}
          >
            Top Brands
          </h2>
          {activeSeason.id !== 'classic' && (
            <>
              <span aria-hidden="true" className="w-7 h-[1px] bg-gradient-to-r from-[#C99738] to-transparent" />
              <SeasonalDividerAccent season={activeSeason.id} />
            </>
          )}
        </div>
        {selectedBrand !== 'ALL' && (
          <button
            type="button"
            onClick={() => onSelectBrand('ALL')}
            className="text-xs font-bold text-[#0C831F] hover:underline cursor-pointer"
          >
            Clear brand
          </button>
        )}
      </div>

      <div className="flex items-start gap-3 overflow-x-auto no-scrollbar pb-1">
        {brandItems.map((item) => {
          const isSelected = selectedBrand.toLowerCase() === item.brand.toLowerCase();
          return (
            <button
              key={item.brand}
              type="button"
              onClick={() => onSelectBrand(isSelected ? 'ALL' : item.brand)}
              className="tap-spring group flex flex-col items-center gap-1.5 shrink-0 w-[68px] sm:w-[76px] cursor-pointer"
              aria-pressed={isSelected}
            >
              <div
                className={`w-15 h-15 sm:w-17 sm:h-17 rounded-full bg-white border overflow-hidden flex items-center justify-center shadow-2xs transition-all duration-200 ${
                  isSelected
                    ? accentClass
                    : 'border-[#E5DAC6] group-hover:border-[#0C831F]/60 group-hover:shadow-sm'
                }`}
              >
                {item.photo ? (
                  <img
                    src={item.photo}
                    alt={item.brand}
                    width={68}
                    height={68}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <span className="text-sm font-black text-[#1B2A21]">
                    {item.brand.slice(0, 2).toUpperCase()}
                  </span>
                )}
              </div>
              <span
                className={`text-[10.5px] sm:text-[11px] font-bold text-center leading-tight line-clamp-1 w-full ${
                  isSelected ? 'text-[#0C831F]' : 'text-[#3A3732]'
                }`}
              >
                {item.brand}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
