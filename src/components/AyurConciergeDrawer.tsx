'use client';

import React, { useMemo, useRef, useState } from 'react';
import { Sparkles, X, Send, Plus, Check, ArrowRight } from 'lucide-react';
import { Product } from '@/types';
import { smartSearchProducts } from '@/lib/searchUtils';
import { isVerifiedProductImageUrl } from '@/lib/storeConfig';

interface AyurConciergeDrawerProps {
  products: Product[];
  cartQuantityById: Map<string, number>;
  hasFloatingCartBar: boolean;
  onAddProducts: (items: Product[]) => void;
  onViewDetails: (product: Product) => void;
}

const CONCIERGE_PROMPTS = [
  'Khansi aur gala kharab hai',
  'Acidity & gas relief',
  'Joint & back pain',
  'Glowing skin & face wash',
  'Daily energy & immunity',
];

export function AyurConciergeDrawer({
  products,
  cartQuantityById,
  hasFloatingCartBar,
  onAddProducts,
  onViewDetails,
}: AyurConciergeDrawerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activePrompt, setActivePrompt] = useState('Khansi aur gala kharab hai');
  const [dragY, setDragY] = useState(0);
  const dragStartRef = useRef<number | null>(null);

  const liveProducts = useMemo(
    () => products.filter((p) => p.isLive && p.stockQuantity > 0),
    [products]
  );

  const curatedRoutine = useMemo(() => {
    const q = (query.trim() || activePrompt).trim();
    if (!q) return liveProducts.slice(0, 3);
    const matched = smartSearchProducts(liveProducts, q);
    return (matched.length > 0 ? matched : liveProducts).slice(0, 3);
  }, [liveProducts, query, activePrompt]);

  const routineTotal = curatedRoutine.reduce((s, p) => s + p.sellingPrice, 0);
  const routineMrp = curatedRoutine.reduce((s, p) => s + Math.max(p.mrp, p.sellingPrice), 0);
  const allInCart =
    curatedRoutine.length > 0 &&
    curatedRoutine.every((p) => (cartQuantityById.get(p.id) ?? 0) > 0);

  const handleSheetTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1) return;
    dragStartRef.current = e.touches[0].clientY;
  };
  const handleSheetTouchMove = (e: React.TouchEvent) => {
    if (dragStartRef.current === null) return;
    const delta = e.touches[0].clientY - dragStartRef.current;
    if (delta > 0) setDragY(Math.min(220, delta));
  };
  const handleSheetTouchEnd = () => {
    if (dragY > 85) {
      setIsOpen(false);
    }
    dragStartRef.current = null;
    setDragY(0);
  };

  return (
    <>
      {/* Sleek Floating Luxury Concierge Pill */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="Open AyurSwift AI Wellness Concierge"
          className={`fixed right-3 sm:right-5 z-40 inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full bg-gradient-to-r from-[#0B2E1E] via-[#134E3A] to-[#0F5132] text-[#FAF8F4] border border-[#C9A25B]/60 shadow-[0_10px_28px_rgba(11,46,30,0.32)] hover:scale-[1.03] active:scale-95 transition-all cursor-pointer ${
            hasFloatingCartBar ? 'bottom-[138px] md:bottom-6' : 'bottom-[74px] md:bottom-6'
          }`}
        >
          <Sparkles className="w-4 h-4 text-[#F5DFA8] shrink-0" />
          <span className="text-xs font-extrabold tracking-tight">Ask Ayur AI</span>
        </button>
      )}

      {/* Thumb-Swipeable Luxury Bottom Sheet */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[2px]">
          <button
            type="button"
            aria-label="Close concierge backdrop"
            onClick={() => setIsOpen(false)}
            className="absolute inset-0 cursor-default"
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-label="AyurSwift AI Wellness Concierge"
            style={{ transform: dragY > 0 ? `translateY(${dragY}px)` : undefined }}
            className="relative z-10 w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-[#FAF8F4] border border-[#E2D6C3] shadow-2xl overflow-hidden transition-transform duration-150"
          >
            {/* Mobile Drag Handle */}
            <div
              onTouchStart={handleSheetTouchStart}
              onTouchMove={handleSheetTouchMove}
              onTouchEnd={handleSheetTouchEnd}
              className="pt-2.5 pb-1.5 flex justify-center cursor-grab active:cursor-grabbing bg-gradient-to-r from-[#0B2E1E] via-[#134E3A] to-[#1C6B4F]"
            >
              <span className="w-10 h-1 rounded-full bg-white/35" />
            </div>

            {/* Header */}
            <div className="px-4 pb-3.5 pt-1 bg-gradient-to-r from-[#0B2E1E] via-[#134E3A] to-[#1C6B4F] text-white flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#F5DFA8]">
                  <Sparkles className="w-3 h-3" />
                  <span>AyurSwift AI Concierge</span>
                </div>
                <h2 className="text-base sm:text-lg font-black tracking-tight leading-tight">
                  Tell us your symptom or goal
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-4 space-y-3.5 max-h-[72vh] overflow-y-auto">
              {/* Input */}
              <div className="relative flex items-center">
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder='Try "khansi", "acidity", "hair fall", "joint pain"...'
                  className="w-full pl-3.5 pr-10 py-2.5 rounded-2xl bg-white border border-[#DDD1BE] text-sm font-semibold text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#0F5132]/30"
                />
                <Send className="w-4 h-4 text-[#0F5132] absolute right-3.5 pointer-events-none" />
              </div>

              {/* Quick Prompts */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {CONCIERGE_PROMPTS.map((p) => {
                  const selected = !query.trim() && activePrompt === p;
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => {
                        setQuery('');
                        setActivePrompt(p);
                      }}
                      className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all cursor-pointer ${
                        selected
                          ? 'bg-[#0F5132] text-white border-[#0F5132]'
                          : 'bg-white border-[#E2D6C3] text-gray-700 hover:border-[#0F5132]/40'
                      }`}
                    >
                      {p}
                    </button>
                  );
                })}
              </div>

              {/* Curated Routine Cards */}
              <div className="space-y-2">
                <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-gray-500">
                  Recommended Authentic Routine ({curatedRoutine.length} items)
                </div>
                {curatedRoutine.map((product) => (
                  <div
                    key={product.id}
                    className="flex items-center justify-between gap-2.5 p-2.5 rounded-2xl bg-white border border-[#E6DFD3] shadow-2xs"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setIsOpen(false);
                        onViewDetails(product);
                      }}
                      className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <div className="w-12 h-12 rounded-xl bg-[#FAF8F4] border border-[#E6DFD3] overflow-hidden shrink-0">
                        {isVerifiedProductImageUrl(product.imageUrl) && (
                          <img
                            src={product.imageUrl}
                            alt={product.name}
                            width={48}
                            height={48}
                            className="w-full h-full object-cover"
                          />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-gray-900 line-clamp-1">
                          {product.name}
                        </div>
                        <div className="text-[10.5px] text-gray-500 truncate">
                          {product.brand} • {product.packSize}
                        </div>
                        <div className="text-xs font-black text-[#0F5132] tabular-nums mt-0.5">
                          ₹{product.sellingPrice}{' '}
                          {product.mrp > product.sellingPrice && (
                            <span className="text-[10px] font-semibold line-through text-gray-400">
                              ₹{product.mrp}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => onAddProducts([product])}
                      className="shrink-0 px-2.5 py-1.5 rounded-xl bg-[#ECF4F1] hover:bg-[#0F5132] text-[#0F5132] hover:text-white border border-[#0F5132]/30 text-[11px] font-extrabold transition-colors cursor-pointer"
                    >
                      {(cartQuantityById.get(product.id) ?? 0) > 0 ? 'Added ✓' : '+ADD'}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Footer 1-Tap Add Routine CTA */}
            {curatedRoutine.length > 0 && (
              <div className="p-3.5 bg-white border-t border-[#E6DFD3] flex items-center justify-between gap-3">
                <div className="leading-tight">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-gray-500">
                    Complete Routine
                  </div>
                  <div className="text-sm font-black text-[#0F5132] tabular-nums">
                    ₹{routineTotal}{' '}
                    {routineMrp > routineTotal && (
                      <span className="text-xs font-semibold line-through text-gray-400">
                        ₹{routineMrp}
                      </span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onAddProducts(curatedRoutine);
                    setIsOpen(false);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-[#0F5132] hover:bg-[#0A3A23] text-white text-xs font-extrabold shadow-sm active:scale-95 transition-all cursor-pointer"
                >
                  {allInCart ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>All in Cart</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-4 h-4" />
                      <span>Add Routine</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
