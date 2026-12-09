'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { Plus, Check, Sparkles } from 'lucide-react';
import { Product } from '@/types';
import { isVerifiedProductImageUrl } from '@/lib/storeConfig';
import { LazyMedicinePackVisual } from '@/components/LazyMedicinePackVisual';

interface HeroAnimatedShowcaseProps {
  products: Product[];
  onAddToCart: (product: Product) => void;
  onSelectProduct: (product: Product) => void;
}

export function HeroAnimatedShowcase({
  products,
  onAddToCart,
  onSelectProduct,
}: HeroAnimatedShowcaseProps) {
  const liveProducts = useMemo(
    () => products.filter((p) => p.isLive && p.stockQuantity > 0),
    [products]
  );

  // Cycle top verified-discount products across distinct wellness categories
  const spotlightPool = useMemo(() => {
    const sorted = [...liveProducts].sort((a, b) => {
      const discA = a.mrp > 0 ? (a.mrp - a.sellingPrice) / a.mrp : 0;
      const discB = b.mrp > 0 ? (b.mrp - b.sellingPrice) / b.mrp : 0;
      return discB - discA;
    });
    const seen = new Set<string>();
    const diverse: Product[] = [];
    for (const p of sorted) {
      if (!seen.has(p.category)) {
        seen.add(p.category);
        diverse.push(p);
      }
      if (diverse.length >= 5) break;
    }
    return diverse.length > 0 ? diverse : sorted.slice(0, 5);
  }, [liveProducts]);

  const [activeIdx, setActiveIdx] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [justAddedId, setJustAddedId] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (spotlightPool.length <= 1 || isPaused) return;
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      setActiveIdx((prev) => (prev + 1) % spotlightPool.length);
    }, 3600);
    return () => clearInterval(timer);
  }, [spotlightPool.length, isPaused]);

  if (spotlightPool.length === 0) return null;

  const safeIdx = activeIdx % spotlightPool.length;
  const currentDeal = spotlightPool[safeIdx];
  const discountPct =
    currentDeal.mrp > currentDeal.sellingPrice
      ? Math.round(((currentDeal.mrp - currentDeal.sellingPrice) / currentDeal.mrp) * 100)
      : 0;
  const showCurrentPhoto =
    isVerifiedProductImageUrl(currentDeal.imageUrl) && !failedImages[currentDeal.id];

  const handleQuickAdd = (prod: Product) => {
    onAddToCart(prod);
    setJustAddedId(prod.id);
    setTimeout(() => setJustAddedId(null), 1100);
  };

  return (
    <article
      className="relative z-10 w-full rounded-2xl bg-white/96 backdrop-blur-md border border-white/40 p-2.5 sm:p-4 flex flex-col justify-between gap-2 sm:gap-2.5 shadow-[0_14px_34px_-14px_rgba(0,0,0,0.4)] overflow-hidden"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={() => setIsPaused(false)}
      aria-label={`Spotlight Deal: ${currentDeal.name}, ₹${currentDeal.sellingPrice}`}
    >
      {/* Live Auto-Cycle Progress Hairline */}
      {spotlightPool.length > 1 && !isPaused && (
        <div className="absolute top-0 inset-x-0 h-[3px] bg-emerald-100/80 overflow-hidden">
          <div
            key={`timer-${currentDeal.id}-${safeIdx}`}
            className="h-full w-full bg-gradient-to-r from-[#0C831F] via-[#10B981] to-[#F59E0B] animate-deal-timer"
          />
        </div>
      )}

      {/* Top Deal Header */}
      <div className="flex items-center justify-between gap-2 pt-0.5">
        <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-[0.11em] text-[#0C831F] min-w-0 truncate">
          <Sparkles className="w-3 h-3 text-amber-500 shrink-0" />
          <span className="truncate">Spotlight • {currentDeal.category}</span>
        </span>
        {discountPct > 0 && (
          <span className="animate-shimmer-sweep text-[10px] font-black bg-gradient-to-r from-[#0C831F] to-[#15803D] text-white px-2.5 py-0.5 rounded-full tracking-wide tabular-nums shrink-0 shadow-2xs">
            SAVE {discountPct}%
          </span>
        )}
      </div>

      {/* Main Full-Bleed 1:1 Studio Packshot + Price CTA */}
      <div key={currentDeal.id} className="animate-deal-swap flex items-center gap-2.5 sm:gap-3.5">
        <button
          type="button"
          onClick={() => onSelectProduct(currentDeal)}
          aria-label={`Inspect ${currentDeal.name} (${currentDeal.packSize})`}
          className="tap-spring relative w-16 h-16 sm:w-24 sm:h-24 aspect-square rounded-xl bg-[#F8F6F2] ring-1 ring-black/[0.06] flex items-center justify-center shrink-0 overflow-hidden cursor-pointer group"
        >
          {showCurrentPhoto ? (
            <img
              src={currentDeal.imageUrl}
              alt={`${currentDeal.name} (${currentDeal.packSize})`}
              width={112}
              height={112}
              loading="eager"
              fetchPriority="high"
              decoding="async"
              onError={() =>
                setFailedImages((prev) => ({ ...prev, [currentDeal.id]: true }))
              }
              className="w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="w-full h-full p-2.5 bg-white flex items-center justify-center">
              <LazyMedicinePackVisual product={currentDeal} className="w-full h-full" />
            </div>
          )}
        </button>

        <div className="min-w-0 flex-1 space-y-1">
          <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#0F766E] truncate">
            {currentDeal.brand} • {currentDeal.packSize}
          </div>

          <h3 className="text-[13.5px] sm:text-[15px] font-extrabold text-[#181B18] leading-snug">
            <button
              type="button"
              onClick={() => onSelectProduct(currentDeal)}
              className="block w-full text-left hover:text-[#0C831F] transition-colors cursor-pointer rounded"
            >
              <span className="line-clamp-2">{currentDeal.name}</span>
            </button>
          </h3>

          <p className="hidden sm:block text-[11px] text-[#5C574F] line-clamp-1">
            {currentDeal.indications}
          </p>

          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="flex items-baseline gap-1.5 tabular-nums min-w-0 leading-none">
              <span className="text-lg sm:text-xl font-black text-[#181B18] whitespace-nowrap">
                ₹{currentDeal.sellingPrice}
              </span>
              {currentDeal.mrp > currentDeal.sellingPrice && (
                <span className="text-[11px] font-semibold text-[#8A8277] line-through whitespace-nowrap">
                  ₹{currentDeal.mrp}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => handleQuickAdd(currentDeal)}
              className={`tap-spring h-8.5 px-3.5 rounded-xl font-extrabold text-xs flex items-center gap-1 shrink-0 cursor-pointer shadow-xs ${
                justAddedId === currentDeal.id
                  ? 'bg-[#181B18] text-white'
                  : 'bg-[#0C831F] hover:bg-[#096B19] text-white'
              }`}
              aria-label={`Add ${currentDeal.name} to cart`}
            >
              {justAddedId === currentDeal.id ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Added</span>
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>ADD</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Interactive Mini Thumbnail Switcher Dock */}
      {spotlightPool.length > 1 && (
        <div className="flex items-center justify-between gap-1.5 pt-1.5 sm:pt-2 border-t border-[#EFEAE0]">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {spotlightPool.map((item, idx) => {
              const active = idx === safeIdx;
              const thumbOk = isVerifiedProductImageUrl(item.imageUrl) && !failedImages[item.id];
              return (
                <button
                  key={`thumb-${item.id}`}
                  type="button"
                  onClick={() => setActiveIdx(idx)}
                  aria-label={`Show deal ${idx + 1}: ${item.name}`}
                  className={`tap-spring relative w-7 h-7 sm:w-9 sm:h-9 rounded-lg overflow-hidden shrink-0 border transition-all cursor-pointer ${
                    active
                      ? 'border-[#0C831F] ring-2 ring-[#0C831F]/25 scale-105'
                      : 'border-[#E5DAC6] opacity-70 hover:opacity-100'
                  }`}
                >
                  {thumbOk ? (
                    <img
                      src={item.imageUrl}
                      alt=""
                      width={36}
                      height={36}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full p-1 bg-white">
                      <LazyMedicinePackVisual product={item} compact className="w-full h-full" />
                    </div>
                  )}
                </button>
              );
            })}
          </div>
          <span className="text-[10px] font-bold text-[#6B6256] tabular-nums shrink-0">
            {safeIdx + 1}/{spotlightPool.length} Top Picks
          </span>
        </div>
      )}
    </article>
  );
}
