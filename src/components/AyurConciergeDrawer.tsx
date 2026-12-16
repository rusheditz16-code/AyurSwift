'use client';

import React, { useCallback, useMemo, useRef, useState } from 'react';
import { Sparkles, X, Send, Plus, Check, ArrowRight, Loader2, Leaf } from 'lucide-react';
import { Product } from '@/types';
import { isVerifiedProductImageUrl } from '@/lib/storeConfig';

interface ConciergeRecommendation {
  productId: string;
  reason: string;
  usageTip: string;
}

interface ConciergeResult {
  mode: 'gemini' | 'smart_fallback';
  summary: string;
  lifestyleTip: string;
  recommendations: ConciergeRecommendation[];
}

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
  const [inputQuery, setInputQuery] = useState('');
  const [activeQuery, setActiveQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ConciergeResult | null>(null);
  const [dragY, setDragY] = useState(0);
  const dragStartRef = useRef<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const productById = useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products]
  );

  const runConcierge = useCallback(async (q: string) => {
    const trimmed = q.trim();
    if (trimmed.length < 2) return;
    setActiveQuery(trimmed);
    setLoading(true);
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch('/api/ai/concierge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({ query: trimmed }),
      });
      if (res.ok) {
        const data = (await res.json()) as ConciergeResult;
        setResult(data);
      }
    } catch {
      // Ignore abort / transient errors
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, []);

  const matchedItems = useMemo(() => {
    if (!result) return [];
    return result.recommendations
      .map((rec) => {
        const product = productById.get(rec.productId);
        return product ? { product, reason: rec.reason, usageTip: rec.usageTip } : null;
      })
      .filter((x): x is { product: Product; reason: string; usageTip: string } => Boolean(x));
  }, [result, productById]);

  const routineProducts = useMemo(() => matchedItems.map((m) => m.product), [matchedItems]);
  const routineTotal = routineProducts.reduce((s, p) => s + p.sellingPrice, 0);
  const routineMrp = routineProducts.reduce((s, p) => s + Math.max(p.mrp, p.sellingPrice), 0);
  const allInCart =
    routineProducts.length > 0 &&
    routineProducts.every((p) => (cartQuantityById.get(p.id) ?? 0) > 0);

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
    if (dragY > 85) setIsOpen(false);
    dragStartRef.current = null;
    setDragY(0);
  };

  return (
    <>
      {/* Sleek Floating Luxury Concierge Pill */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => {
            setIsOpen(true);
            if (!result && !loading) {
              void runConcierge(CONCIERGE_PROMPTS[0]);
            }
          }}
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
                <div className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#F5DFA8]">
                  <Sparkles className="w-3 h-3" />
                  <span>AyurSwift AI • Gemini Wellness Pharmacist</span>
                </div>
                <h2 className="text-base sm:text-lg font-black tracking-tight leading-tight">
                  Describe your symptom in English, Hindi or Gujarati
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
              {/* Search Form */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void runConcierge(inputQuery);
                }}
                className="relative flex items-center gap-2"
              >
                <input
                  type="text"
                  value={inputQuery}
                  onChange={(e) => setInputQuery(e.target.value)}
                  placeholder='e.g. "khansi aur gala kharab", "pet ma gas", "joint pain"...'
                  className="flex-1 pl-3.5 pr-3 py-2.5 rounded-2xl bg-white border border-[#DDD1BE] text-sm font-semibold text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#0F5132]/30"
                />
                <button
                  type="submit"
                  disabled={loading || inputQuery.trim().length < 2}
                  className="shrink-0 inline-flex items-center justify-center px-3.5 py-2.5 rounded-2xl bg-[#0F5132] hover:bg-[#0A3A23] disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer transition-colors"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                </button>
              </form>

              {/* Quick Prompts */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {CONCIERGE_PROMPTS.map((p) => {
                  const selected = activeQuery === p;
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => {
                        setInputQuery(p);
                        void runConcierge(p);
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

              {/* Loading State */}
              {loading && (
                <div className="rounded-2xl border border-[#DFD3BE] bg-white p-4 flex items-center gap-3 text-xs font-bold text-[#0F5132]">
                  <Loader2 className="w-4 h-4 animate-spin shrink-0 text-[#B88A44]" />
                  <span>Analyzing your symptoms & matching 100% in-stock authentic remedies…</span>
                </div>
              )}

              {/* AI Guidance + Curated Routine Cards */}
              {!loading && result && (
                <div className="space-y-3">
                  <div className="rounded-2xl bg-[#ECF4F1] border border-[#CBE4D2] p-3 text-xs font-semibold text-[#134E3A] leading-relaxed">
                    {result.summary}
                  </div>

                  <div className="space-y-2">
                    <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-gray-500">
                      AI-Matched Authentic Remedies ({matchedItems.length})
                    </div>
                    {matchedItems.map(({ product, reason, usageTip }) => (
                      <div
                        key={product.id}
                        className="p-2.5 rounded-2xl bg-white border border-[#E6DFD3] shadow-2xs space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2.5">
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

                        <div className="pt-1.5 border-t border-gray-100 text-[11px] space-y-0.5">
                          <div className="font-bold text-[#0F5132]">Why it fits: {reason}</div>
                          <div className="text-gray-600">Usage: {usageTip}</div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {result.lifestyleTip && (
                    <div className="rounded-xl bg-[#FAF6EC] border border-[#E6DFD3] px-3 py-2 flex items-start gap-2 text-[11px] text-[#5C5346]">
                      <Leaf className="w-3.5 h-3.5 text-[#0F5132] shrink-0 mt-0.5" />
                      <span>
                        <strong className="text-gray-800">Ayurvedic Tip:</strong> {result.lifestyleTip}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Footer 1-Tap Add Routine CTA */}
            {routineProducts.length > 0 && !loading && (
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
                    onAddProducts(routineProducts);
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
