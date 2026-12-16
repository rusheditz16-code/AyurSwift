'use client';

import React, { useState, useRef, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  Search,
  ShoppingCart,
  Zap,
  ChevronDown,
  X,
  Tag,
  Sparkles,
  User,
  Plus,
  Minus,
  Truck,
  TrendingUp,
  MapPin,
  LayoutGrid,
  Snowflake,
  Flame,
  Leaf,
  Mic,
  Droplets,
  HeartPulse,
} from 'lucide-react';
import { CartItem, DeliveryType, MerchantSettings, Product } from '@/types';
import { DELIVERY_PROMISE, isVerifiedProductImageUrl } from '@/lib/storeConfig';
import { NextSlotCountdownInfo } from '@/lib/deliverySlots';
import { formatShortCategoryLabel, isBrandFilterable } from '@/lib/productUtils';
import { POPULAR_SYMPTOM_CHIPS, smartSearchProducts } from '@/lib/searchUtils';
import { filterProductsForTheme, getStoreTheme, STORE_THEMES, StoreThemeId } from '@/lib/storeThemes';
import { LazyMedicinePackVisual } from '@/components/LazyMedicinePackVisual';

interface HeaderProps {
  cart: CartItem[];
  cartCount: number;
  cartTotal: number;
  onOpenCart: () => void;
  onAddToCart: (product: Product) => void;
  onUpdateQuantity: (productId: string, quantity: number) => void;
  settings: MerchantSettings;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  selectedCategory: string;
  onSelectCategory: (cat: string) => void;
  selectedBrand?: string;
  onSelectBrand?: (brand: string) => void;
  availableCategories?: string[];
  nextSlotCountdown?: NextSlotCountdownInfo;
  currentLocation: {
    area: string;
    pincode: string;
    estimate: string;
    dispatchType?: DeliveryType;
  };
  onOpenLocationModal: () => void;
  onOpenQuickBuyModal: () => void;
  onOpenAccountModal: () => void;
  products: Product[];
  onSelectProduct: (p: Product) => void;
  activeThemeId?: StoreThemeId;
  onSelectTheme?: (id: StoreThemeId) => void;
  categorySwitchNonce?: number;
  categorySwitchAccent?: string;
}

const FALLBACK_PLACEHOLDERS = [
  'Search medicines, balms, or syrups...',
  'Search "Digestion" or "Acidity"...',
  'Search "Pain Balm" or "Soap"...',
  'Search by herb or brand name...',
];

export function Header({
  cart,
  cartCount,
  cartTotal,
  onOpenCart,
  onAddToCart,
  onUpdateQuantity,
  settings,
  searchQuery,
  onSearchChange,
  selectedCategory,
  onSelectCategory,
  onSelectBrand,
  availableCategories = [],
  nextSlotCountdown,
  currentLocation,
  onOpenLocationModal,
  onOpenQuickBuyModal,
  onOpenAccountModal,
  products,
  onSelectProduct,
  activeThemeId = 'all',
  onSelectTheme,
  categorySwitchNonce = 0,
  categorySwitchAccent = '#0C831F',
}: HeaderProps) {
  const activeTheme = getStoreTheme(activeThemeId);
  const isDark = activeTheme.isDarkHeader;
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [placeholderIdx, setPlaceholderIdx] = useState(0);
  const [isListeningVoice, setIsListeningVoice] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<{ stop: () => void; abort?: () => void } | null>(null);
  const themeRailRef = useRef<HTMLDivElement>(null);
  const themeTabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const hasMeasuredThemeRef = useRef(false);
  const [slidingPill, setSlidingPill] = useState<{
    left: number;
    width: number;
    ready: boolean;
    animated: boolean;
  }>({ left: 0, width: 0, ready: false, animated: false });

  useEffect(() => {
    const measureActiveTab = (allowAnimate: boolean) => {
      const btn = themeTabRefs.current[activeThemeId];
      if (!btn) return;
      const nextLeft = btn.offsetLeft;
      const nextWidth = btn.offsetWidth;
      setSlidingPill({
        left: nextLeft,
        width: nextWidth,
        ready: nextWidth > 0,
        animated: allowAnimate && hasMeasuredThemeRef.current,
      });
      if (!hasMeasuredThemeRef.current && nextWidth > 0) {
        hasMeasuredThemeRef.current = true;
      }
      if (allowAnimate && typeof btn.scrollIntoView === 'function') {
        btn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
      }
    };

    const rafId = window.requestAnimationFrame(() => measureActiveTab(true));
    const handleResize = () => measureActiveTab(false);
    window.addEventListener('resize', handleResize);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
    };
  }, [activeThemeId]);

  const isLocalExpress = currentLocation.dispatchType !== 'COURIER_OUTSIDE';

  const inStock = useMemo(
    () => products.filter((p) => p.isLive && p.stockQuantity > 0),
    [products]
  );

  // Dynamically derive trending search chips from actual live in-stock inventory
  const trendingSearches = useMemo(() => {
    if (inStock.length === 0) return ['Pain Balm', 'Acidity', 'Cough Syrup', 'Aloevera Gel'];
    const labels: string[] = [];
    for (const p of inStock) {
      const shortName = p.name.split(/\s*\(/)[0].trim();
      if (shortName && !labels.includes(shortName)) {
        labels.push(shortName);
      }
      if (labels.length >= 6) break;
    }
    return labels;
  }, [inStock]);

  const rotatingPlaceholders = useMemo(() => {
    if (trendingSearches.length === 0) return FALLBACK_PLACEHOLDERS;
    return [
      ...trendingSearches.slice(0, 4).map((t) => `Search "${t}"`),
      'Search medicines, symptoms, or brands...',
    ];
  }, [trendingSearches]);

  useEffect(() => {
    const interval = setInterval(() => {
      setPlaceholderIdx((prev) => (prev + 1) % Math.max(1, rotatingPlaceholders.length));
    }, 3200);
    return () => clearInterval(interval);
  }, [rotatingPlaceholders.length]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      if (!searchContainerRef.current?.contains(target)) {
        setShowSuggestions(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setShowSuggestions(false);
        return;
      }
      if (event.key === '/' && !event.metaKey && !event.ctrlKey && !event.altKey) {
        const tag = (event.target as HTMLElement | null)?.tagName;
        if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
          event.preventDefault();
          event.stopPropagation();
          requestAnimationFrame(() => {
            searchInputRef.current?.focus();
            setShowSuggestions(true);
          });
        }
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown, true);
      try {
        recognitionRef.current?.abort?.();
      } catch {}
    };
  }, []);

  const handleVoiceSearchToggle = () => {
    if (isListeningVoice) {
      try {
        recognitionRef.current?.stop();
      } catch {}
      setIsListeningVoice(false);
      return;
    }

    type SpeechRecognitionCtor = new () => {
      lang: string;
      interimResults: boolean;
      maxAlternatives: number;
      onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
      onerror: (() => void) | null;
      onend: (() => void) | null;
      start: () => void;
      stop: () => void;
      abort: () => void;
    };

    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      setVoiceNotice('Voice search is not supported in this browser — type to search.');
      setTimeout(() => setVoiceNotice(null), 3500);
      searchInputRef.current?.focus();
      setShowSuggestions(true);
      return;
    }

    setVoiceNotice(null);
    try {
      const rec = new SpeechRec();
      rec.lang = 'en-IN';
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      rec.onresult = (ev) => {
        let transcript = '';
        for (let i = 0; i < ev.results.length; i++) {
          transcript += ev.results[i]?.[0]?.transcript || '';
        }
        const cleaned = transcript.trim();
        if (cleaned) {
          onSearchChange(cleaned);
          setShowSuggestions(true);
        }
      };
      rec.onerror = (ev?: { error?: string }) => {
        setIsListeningVoice(false);
        const code = ev?.error || '';
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          setVoiceNotice('Please allow microphone permission in your browser to use voice search.');
        } else if (code === 'no-speech') {
          setVoiceNotice('No speech heard — tap the mic and speak clearly.');
        } else if (code && code !== 'aborted') {
          setVoiceNotice('Voice search unavailable right now — type to search.');
        }
        setTimeout(() => setVoiceNotice(null), 4000);
      };
      rec.onend = () => setIsListeningVoice(false);
      recognitionRef.current = rec;
      setIsListeningVoice(true);
      rec.start();
    } catch {
      setIsListeningVoice(false);
      setVoiceNotice('Could not start voice search — type to search.');
      setTimeout(() => setVoiceNotice(null), 3500);
      searchInputRef.current?.focus();
    }
  };

  const navCategories = useMemo(() => {
    if (availableCategories.length > 0) return availableCategories;
    return Array.from(new Set(inStock.map((p) => p.category)));
  }, [availableCategories, inStock]);

  const orderedThemes = useMemo(() => {
    const allTheme = STORE_THEMES.find((t) => t.id === 'all');
    const dealsTheme = STORE_THEMES.find((t) => t.id === 'deals');
    const categoryThemes = STORE_THEMES.filter((t) => t.id !== 'all' && t.id !== 'deals').sort(
      (a, b) =>
        filterProductsForTheme(inStock, b.id).length - filterProductsForTheme(inStock, a.id).length
    );
    return [
      ...(allTheme ? [allTheme] : []),
      ...categoryThemes,
      ...(dealsTheme ? [dealsTheme] : []),
    ];
  }, [inStock]);

  const { matchedProducts, matchedCategories, matchedBrands } = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) {
      return { matchedProducts: [], matchedCategories: [], matchedBrands: [] };
    }

    const prods = smartSearchProducts(inStock, searchQuery).slice(0, 6);

    const categories = navCategories.filter((c) => c.toLowerCase().includes(q));
    const brands = Array.from(new Set(inStock.map((p) => p.brand))).filter(
      (b) => isBrandFilterable(b) && b.toLowerCase().includes(q)
    );

    return { matchedProducts: prods, matchedCategories: categories, matchedBrands: brands };
  }, [searchQuery, inStock, navCategories]);

  const isTyping = searchQuery.trim().length > 0;
  const hasMatches =
    matchedProducts.length > 0 || matchedCategories.length > 0 || matchedBrands.length > 0;
  const cleanWa = (settings.merchantWhatsApp || '919624766242').replace(/\D/g, '');
  const activePlaceholder =
    rotatingPlaceholders[placeholderIdx % rotatingPlaceholders.length] ||
    'Search medicines...';

  return (
    <header
      className={`sticky top-0 z-40 backdrop-blur-md border-b shadow-[0_2px_14px_rgba(27,42,33,0.06)] w-full transition-colors duration-150 ${activeTheme.headerBgClass} ${activeTheme.headerBorderClass}`}
    >
      {/* Connected JioMart-Style Mode Switcher Tabs + Calm Utility Bar */}
      <div
        className={`w-full transition-colors duration-150 ${
          activeThemeId === 'grooming'
            ? 'bg-[#090F1C] text-amber-100'
            : activeThemeId === 'deals'
            ? 'bg-[#26050F] text-amber-100'
            : activeThemeId === 'skin'
            ? 'bg-[#701238] text-white'
            : activeThemeId === 'vitamins'
            ? 'bg-[#78350F] text-white'
            : activeThemeId === 'winter'
            ? 'bg-[#0C4A6E] text-white'
            : activeThemeId === 'pain'
            ? 'bg-[#7C2D12] text-white'
            : activeThemeId === 'digestion'
            ? 'bg-[#064E3B] text-white'
            : 'bg-[#0F3D29] text-[#F5EFE6]'
        }`}
      >
        <div className="max-w-7xl mx-auto px-2.5 sm:px-5 pt-1.5 flex items-end justify-between gap-3">
          {/* 3 Connected Mode Pill Tabs: Quick | Ayurveda | Mega Deals */}
          <div className="flex items-end gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar">
            {(
              [
                {
                  id: 'quick' as const,
                  label: 'Quick',
                  icon: Zap,
                  isActive: activeThemeId === 'all',
                  onClick: () => {
                    if (onSelectTheme) onSelectTheme('all');
                    else onSelectCategory('ALL');
                  },
                },
                {
                  id: 'ayurveda' as const,
                  label: 'Ayurveda',
                  icon: Leaf,
                  isActive:
                    activeThemeId === 'skin' ||
                    activeThemeId === 'grooming' ||
                    activeThemeId === 'vitamins' ||
                    activeThemeId === 'winter' ||
                    activeThemeId === 'pain' ||
                    activeThemeId === 'digestion',
                  onClick: () => {
                    if (onSelectTheme) onSelectTheme(orderedThemes[1]?.id || 'skin');
                  },
                },
                {
                  id: 'deals' as const,
                  label: 'Mega Deals',
                  icon: Tag,
                  isActive: activeThemeId === 'deals',
                  onClick: () => {
                    if (onSelectTheme) onSelectTheme('deals');
                  },
                },
              ] as const
            ).map((tab) => {
              const TabIcon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={tab.onClick}
                  aria-pressed={tab.isActive}
                  className={`inline-flex items-center gap-1 px-3 sm:px-4 py-1 text-[11px] sm:text-xs font-black tracking-tight transition-all cursor-pointer shrink-0 ${
                    tab.isActive
                      ? 'rounded-t-xl bg-white text-[#0C831F] shadow-xs pt-1.5 pb-1.5'
                      : 'rounded-xl mb-1 bg-white/15 hover:bg-white/25 text-white/95'
                  }`}
                >
                  <TabIcon
                    className={`w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0 ${
                      tab.isActive ? 'fill-[#0C831F]/15 text-[#0C831F]' : 'text-white'
                    }`}
                  />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 pb-1 text-[11px] font-semibold">
            <span className="hidden md:inline truncate opacity-90">
              Min Order ₹{settings.minOrderValue ?? 149} • Free Bhavnagar Delivery above ₹{settings.cityFreeDeliveryAbove}
            </span>
            <a
              href={`https://wa.me/${cleanWa}?text=${encodeURIComponent(
                'Hello AyurSwift! I want to check medicine availability.'
              )}`}
              target="_blank"
              rel="noreferrer"
              className="hidden sm:inline text-emerald-300 hover:text-white underline underline-offset-2 shrink-0 font-bold"
            >
              WhatsApp Order Desk
            </a>
          </div>
        </div>
      </div>

      {/* Main Header Row with Single Responsive Search Bar */}
      <div className="max-w-7xl mx-auto px-3 sm:px-5 py-2 md:py-0 md:h-[66px] flex flex-wrap md:flex-nowrap items-center justify-between gap-2 md:gap-4">
        {/* Left: Brand Logo + Delivery Location Pill */}
        <div className="flex items-center gap-1.5 sm:gap-3 min-w-0 flex-1 md:flex-initial">
          <Link
            href="/"
            prefetch={false}
            className="flex items-center shrink-0 group py-0.5 rounded-lg"
            aria-label="AyurSwift Home"
          >
            <img
              src="/ayurswift-logo.png"
              alt="AyurSwift — Tradition Meets Speed"
              width={136}
              height={35}
              loading="eager"
              fetchPriority="high"
              decoding="async"
              className={`h-6 sm:h-8 w-auto object-contain transition-transform duration-200 group-hover:scale-[1.02] ${
                isDark ? 'bg-white/95 rounded-lg px-1.5 py-0.5' : ''
              }`}
            />
          </Link>

          <div
            className={`hidden sm:block h-7 w-px shrink-0 ${
              isDark ? 'bg-emerald-300/25' : 'bg-[#DFD3BE]'
            }`}
          />

          <button
            type="button"
            onClick={onOpenLocationModal}
            className={`text-left group cursor-pointer rounded-xl px-1.5 sm:px-2 py-1 transition-colors min-w-0 flex-1 md:flex-initial md:max-w-[255px] ${
              isDark ? 'hover:bg-white/10' : 'hover:bg-white/60'
            }`}
            aria-label={`Change delivery location. Currently ${currentLocation.area}, estimated ${isLocalExpress ? nextSlotCountdown?.shortText || DELIVERY_PROMISE.localTimeShort : DELIVERY_PROMISE.courierTimeShort}`}
          >
            <div
              className={`hidden sm:block text-[9.5px] font-bold uppercase tracking-wider leading-none mb-0.5 ${
                isDark ? 'text-emerald-200/80' : 'text-[#6B6256]'
              }`}
            >
              Delivery Address
            </div>
            <div
              className={`flex items-center gap-1 text-[11.5px] sm:text-[13px] font-extrabold tracking-tight leading-tight ${
                isDark ? 'text-white' : 'text-[#181B18]'
              }`}
            >
              {isLocalExpress ? (
                <>
                  <Zap className="w-3.5 h-3.5 text-amber-400 fill-amber-400 shrink-0" />
                  <span className="truncate">
                    {nextSlotCountdown?.shortText || DELIVERY_PROMISE.localTimeShort}
                  </span>
                </>
              ) : (
                <>
                  <Truck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span className="truncate">Courier {DELIVERY_PROMISE.courierTimeShort}</span>
                </>
              )}
            </div>
            <div
              className={`flex items-center gap-1 text-[11px] font-semibold mt-0.5 ${
                isDark ? 'text-emerald-100/85' : 'text-[#5C5346]'
              }`}
            >
              <MapPin
                className={`w-3 h-3 shrink-0 hidden sm:inline ${
                  isDark ? 'text-emerald-300' : 'text-[#0C831F]'
                }`}
              />
              <span className="truncate">
                {currentLocation.area}
                {currentLocation.pincode && currentLocation.pincode !== 'Other'
                  ? ` • ${currentLocation.pincode}`
                  : ''}
              </span>
              <ChevronDown
                className={`w-3 h-3 shrink-0 ${
                  isDark ? 'text-emerald-200' : 'text-[#8A8277] group-hover:text-[#181B18]'
                }`}
              />
            </div>
          </button>
        </div>

        {/* Center (Single Authoritative Search Input Across Mobile & Desktop) */}
        <div
          ref={searchContainerRef}
          className="order-3 md:order-2 w-full md:flex-1 md:max-w-xl relative"
        >
          <label htmlFor="catalog-search-input" className="sr-only">
            Search Ayurvedic medicines, brands, or health concerns
          </label>
          <div className="w-full relative flex items-center bg-white hover:bg-white focus-within:bg-white border border-black/12 focus-within:border-[#0C831F] focus-within:ring-2 focus-within:ring-[#0C831F]/15 rounded-full shadow-2xs transition-all">
            <Search className="w-4 h-4 text-[#5C5346] ml-3.5 shrink-0" aria-hidden="true" />
            <div className="relative flex-1 min-w-0">
              <input
                ref={searchInputRef}
                id="catalog-search-input"
                type="text"
                inputMode="search"
                aria-label="Search Ayurvedic medicines, brands, or health concerns"
                value={searchQuery}
                onFocus={() => setShowSuggestions(true)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setShowSuggestions(false);
                    searchInputRef.current?.blur();
                  }
                }}
                onChange={(e) => {
                  onSearchChange(e.target.value);
                  setShowSuggestions(true);
                }}
                className="w-full py-2 md:py-2.5 px-2.5 text-xs sm:text-sm text-[#181B18] bg-transparent focus:outline-none relative z-10"
                autoComplete="off"
              />
              {!searchQuery && (
                <span
                  key={placeholderIdx}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-2.5 right-2.5 flex items-center text-xs sm:text-sm text-[#6B6256] animate-placeholder select-none overflow-hidden whitespace-nowrap"
                >
                  <span className="truncate">
                    {isListeningVoice ? 'Listening... speak medicine or symptom' : activePlaceholder}
                  </span>
                </span>
              )}
            </div>
            {!searchQuery && (
              <kbd
                title="Press / to search"
                className="hidden lg:inline-flex items-center justify-center mr-1.5 px-1.5 py-0.5 text-[10px] font-bold text-[#6B6256] bg-[#F8F6F1] border border-[#DFD3BE] rounded-full"
              >
                /
              </kbd>
            )}
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="p-1.5 text-gray-500 hover:text-gray-800 cursor-pointer rounded-full"
                aria-label="Clear search"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            <span className="h-5 w-px bg-black/10 shrink-0" aria-hidden="true" />
            <button
              type="button"
              onClick={handleVoiceSearchToggle}
              aria-label={isListeningVoice ? 'Stop voice search' : 'Search by voice'}
              aria-pressed={isListeningVoice}
              title="Voice search"
              className={`tap-spring mr-1.5 ml-1 p-1.5 rounded-full transition-colors cursor-pointer shrink-0 ${
                isListeningVoice
                  ? 'bg-[#0C831F] text-white animate-pulse'
                  : 'text-[#4A463E] hover:bg-[#ECFDF3] hover:text-[#0C831F]'
              }`}
            >
              <Mic className="w-4 h-4" />
            </button>
          </div>

          {voiceNotice && (
            <div
              role="status"
              className="mt-1 px-3 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-semibold"
            >
              {voiceNotice}
            </div>
          )}

          {showSuggestions && (
            <div
              role="region"
              aria-label="Search suggestions"
              className="absolute top-full left-0 right-0 mt-1.5 bg-white rounded-2xl border border-[#E5DAC6] shadow-2xl shadow-gray-900/12 z-50 overflow-hidden animate-modal-pop max-h-[70vh] overflow-y-auto overscroll-contain thin-scrollbar"
            >
              {!isTyping ? (
                <div className="p-3.5 space-y-3">
                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#5C5346] uppercase tracking-wider">
                      <Sparkles className="w-3.5 h-3.5 text-[#0C831F]" />
                      <span>Quick Symptoms &amp; Needs</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {POPULAR_SYMPTOM_CHIPS.map((chip) => (
                        <button
                          key={chip.label}
                          type="button"
                          onClick={() => {
                            onSearchChange(chip.query);
                            setShowSuggestions(false);
                          }}
                          className="px-3 py-1.5 rounded-full bg-[#ECFDF3] hover:bg-[#0C831F] hover:text-white border border-[#BBF7D0] text-xs font-bold text-[#0A5C16] transition-colors cursor-pointer"
                        >
                          {chip.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2 pt-2.5 border-t border-[#EFEAE0]">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#5C5346] uppercase tracking-wider">
                      <TrendingUp className="w-3.5 h-3.5 text-[#0C831F]" />
                      <span>Popular In-Stock Searches</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {trendingSearches.map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => {
                            onSearchChange(tag);
                            setShowSuggestions(false);
                          }}
                          className="px-3 py-1.5 rounded-full bg-[#F8F6F1] hover:bg-[#ECFDF3] hover:text-[#0C831F] border border-[#E5DAC6] hover:border-[#BBF7D0] text-xs font-semibold text-[#181B18] transition-colors cursor-pointer"
                        >
                          {tag}
                        </button>
                      ))}
                    </div>
                  </div>

                  {navCategories.length > 0 && (
                    <div className="space-y-2 pt-2.5 border-t border-[#EFEAE0]">
                      <div className="text-[10.5px] font-bold text-[#6B6256] uppercase tracking-wider">
                        Browse by Health Category
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {navCategories.map((cat) => (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => {
                              onSelectCategory(cat);
                              setShowSuggestions(false);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-[#1B2A21] hover:text-white border border-[#DFD3BE] text-[11.5px] font-bold text-[#1F2421] transition-colors cursor-pointer"
                          >
                            <Tag className="w-3 h-3 text-[#0C831F]" />
                            <span>{cat}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : !hasMatches ? (
                <div className="p-6 text-center space-y-2">
                  <p className="text-sm font-bold text-gray-900">
                    No in-stock matches for &ldquo;{searchQuery}&rdquo;
                  </p>
                  <p className="text-xs text-gray-500">
                    Try searching by symptom like &ldquo;pain&rdquo; or &ldquo;acidity&rdquo;, or send a custom request via Quick Buy.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setShowSuggestions(false);
                      onOpenQuickBuyModal();
                    }}
                    className="mt-1 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#ECFDF3] text-[#0C831F] font-bold text-xs hover:bg-[#DCFCE7] cursor-pointer"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    <span>Request via Quick Buy</span>
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-gray-100">
                  {(matchedCategories.length > 0 || matchedBrands.length > 0) && (
                    <div className="p-3 bg-[#FAF8F4] flex flex-wrap gap-2">
                      {matchedCategories.map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => {
                            onSelectCategory(cat);
                            setShowSuggestions(false);
                          }}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-[#E5DAC6] hover:border-[#0C831F] hover:text-[#0C831F] text-xs font-semibold text-gray-800 transition-colors cursor-pointer"
                        >
                          <Tag className="w-3 h-3 text-[#0C831F]" />
                          <span>{cat}</span>
                        </button>
                      ))}
                      {matchedBrands.map((brand) => (
                        <button
                          key={brand}
                          type="button"
                          onClick={() => {
                            if (onSelectBrand) onSelectBrand(brand);
                            setShowSuggestions(false);
                          }}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-[#E5DAC6] hover:border-teal-600 hover:text-teal-800 text-xs font-semibold text-gray-800 transition-colors cursor-pointer"
                        >
                          <Sparkles className="w-3 h-3 text-teal-600" />
                          <span>{brand}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  {matchedProducts.length > 0 && (
                    <div>
                      <div className="px-3.5 py-2 bg-[#FAF8F4] text-[10.5px] font-bold text-[#6B6256] uppercase tracking-wider flex items-center justify-between">
                        <span>In-Stock Remedies</span>
                        <span className="text-[#0C831F]">Quick Add</span>
                      </div>
                      <div className="divide-y divide-gray-100">
                        {matchedProducts.map((item) => {
                          const qty = cart.find((c) => c.product.id === item.id)?.quantity ?? 0;
                          const discount =
                            item.mrp > item.sellingPrice
                              ? Math.round(((item.mrp - item.sellingPrice) / item.mrp) * 100)
                              : 0;
                          const showPhoto = isVerifiedProductImageUrl(item.imageUrl);

                          return (
                            <div
                              key={item.id}
                              className="px-3.5 py-2.5 hover:bg-[#FAF8F4] flex items-center justify-between gap-3 transition-colors"
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  onSelectProduct(item);
                                  setShowSuggestions(false);
                                }}
                                className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer rounded-lg"
                              >
                                <div className="w-11 h-11 rounded-xl bg-white border border-[#E5DAC6] flex items-center justify-center shrink-0 overflow-hidden p-1">
                                  {showPhoto ? (
                                    <img
                                      src={item.imageUrl}
                                      alt={`${item.name} (${item.packSize})`}
                                      width={44}
                                      height={44}
                                      className="w-full h-full object-contain object-center"
                                    />
                                  ) : (
                                    <LazyMedicinePackVisual product={item} compact className="w-full h-full" />
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <div className="text-xs sm:text-[13px] font-bold text-gray-900 truncate">
                                    {item.name}
                                  </div>
                                  <div className="text-[11px] text-gray-500 flex items-center gap-1.5 mt-0.5 flex-wrap">
                                    <span>{item.brand}</span>
                                    <span aria-hidden="true">•</span>
                                    <span>{item.packSize}</span>
                                    <span aria-hidden="true">•</span>
                                    <span className="font-bold text-gray-900 tabular-nums">
                                      ₹{item.sellingPrice}
                                    </span>
                                    {discount > 0 && (
                                      <span className="text-[10px] font-bold text-[#0C831F] bg-[#ECFDF3] px-1.5 py-0.5 rounded">
                                        {discount}% OFF
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </button>

                              <div className="shrink-0">
                                {qty === 0 ? (
                                  <button
                                    type="button"
                                    onClick={() => onAddToCart(item)}
                                    aria-label={`Add ${item.name} to cart`}
                                    className="px-3.5 py-1.5 rounded-lg border border-[#0C831F] bg-[#F2FBF4] hover:bg-[#0C831F] text-[#0C831F] hover:text-white font-extrabold text-[11px] tracking-wide transition-all active:scale-95 cursor-pointer"
                                  >
                                    ADD
                                  </button>
                                ) : (
                                  <div className="flex items-center bg-[#0C831F] text-white rounded-lg overflow-hidden shadow-xs">
                                    <button
                                      type="button"
                                      onClick={() => onUpdateQuantity(item.id, qty - 1)}
                                      className="px-2 py-1.5 hover:bg-[#096B19] transition-colors cursor-pointer"
                                      aria-label={`Decrease quantity for ${item.name}`}
                                    >
                                      <Minus className="w-3 h-3" />
                                    </button>
                                    <span className="px-2 text-xs font-extrabold tabular-nums">
                                      {qty}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => onUpdateQuantity(item.id, qty + 1)}
                                      disabled={qty >= item.stockQuantity}
                                      className="px-2 py-1.5 hover:bg-[#096B19] disabled:opacity-40 transition-colors cursor-pointer"
                                      aria-label={`Increase quantity for ${item.name}`}
                                    >
                                      <Plus className="w-3 h-3" />
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: Quick Buy (compact on mobile), Orders & Desktop Cart */}
        <div className="order-2 md:order-3 flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenQuickBuyModal}
            className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-white hover:bg-[#F4EDE1] border border-[#DFD3BE] text-[#181B18] text-[11px] sm:text-xs font-bold transition-all active:scale-95 cursor-pointer"
          >
            <Zap className="w-3.5 h-3.5 text-[#0C831F] fill-[#0C831F]/15 shrink-0" />
            <span>Quick</span>
            <span className="hidden sm:inline">Buy</span>
          </button>

          <button
            type="button"
            onClick={onOpenAccountModal}
            className={`hidden md:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              isDark
                ? 'text-emerald-100 hover:text-white hover:bg-white/10'
                : 'text-[#4A463E] hover:text-[#181B18] hover:bg-white/70'
            }`}
            aria-label="Profile and orders"
          >
            <User className={`w-4 h-4 ${isDark ? 'text-emerald-200' : 'text-[#5C5346]'}`} />
            <span>Profile</span>
          </button>

          <button
            type="button"
            onClick={onOpenCart}
            className={`hidden md:flex items-center gap-2 px-4 py-2 rounded-xl font-extrabold text-sm transition-all active:scale-95 cursor-pointer ${
              cartCount > 0
                ? 'bg-[#0C831F] hover:bg-[#096B19] text-white shadow-md shadow-[#0C831F]/25'
                : 'bg-[#1B2A21] hover:bg-[#121D17] text-[#FAF8F4]'
            }`}
            aria-label={`Open cart, ${cartCount} ${cartCount === 1 ? 'item' : 'items'}, subtotal ₹${cartTotal}`}
          >
            <ShoppingCart className="w-4 h-4 shrink-0" />
            {cartCount > 0 ? (
              <div
                key={cartCount}
                className="flex flex-col items-start leading-none animate-badge-pop text-left"
              >
                <span className="text-[10px] font-semibold text-emerald-100 tabular-nums">
                  {cartCount} {cartCount === 1 ? 'item' : 'items'}
                </span>
                <span className="text-sm font-extrabold tabular-nums mt-0.5">
                  ₹{cartTotal}
                </span>
              </div>
            ) : (
              <span>Cart</span>
            )}
          </button>
        </div>
      </div>

      {/* Blinkit-Style Ultra-Compact Animated Dynamic Theme Strip */}
      <nav
        aria-label="Interactive Wellness Themes"
        className={`relative border-t transition-colors duration-150 ${activeTheme.navStripBgClass}`}
      >
        <div className="max-w-7xl mx-auto px-2 sm:px-5 flex items-center justify-between gap-2">
          <div
            ref={themeRailRef}
            className="relative flex-1 min-w-0 flex items-center gap-0.5 sm:gap-1.5 overflow-x-auto no-scrollbar"
          >
            {/* GPU Sliding Active Highlight Pill & Underline */}
            {slidingPill.ready && (
              <>
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute top-1 bottom-1 left-0 rounded-xl ${
                    isDark ? 'bg-white/12 ring-1 ring-white/15' : 'bg-white/80 shadow-2xs ring-1 ring-black/[0.05]'
                  }`}
                  style={{
                    width: `${slidingPill.width}px`,
                    transform: `translate3d(${slidingPill.left}px, 0, 0)`,
                    transition: slidingPill.animated
                      ? 'transform 200ms cubic-bezier(0.22, 1, 0.36, 1), width 180ms cubic-bezier(0.22, 1, 0.36, 1), background-color 150ms ease'
                      : 'none',
                    willChange: 'transform, width',
                  }}
                />
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute bottom-0 left-0 h-[2.5px] rounded-t-full ${activeTheme.activeTabBarClass}`}
                  style={{
                    width: `${Math.max(12, slidingPill.width - 12)}px`,
                    transform: `translate3d(${slidingPill.left + 6}px, 0, 0)`,
                    transition: slidingPill.animated
                      ? 'transform 200ms cubic-bezier(0.22, 1, 0.36, 1), width 180ms cubic-bezier(0.22, 1, 0.36, 1), background-color 150ms ease'
                      : 'none',
                    willChange: 'transform, width',
                  }}
                />
              </>
            )}

            {orderedThemes.map((themeItem) => {
              const isSelected = activeThemeId === themeItem.id;
              const IconComp =
                themeItem.id === 'all'
                  ? LayoutGrid
                  : themeItem.id === 'skin'
                  ? Sparkles
                  : themeItem.id === 'grooming'
                  ? Droplets
                  : themeItem.id === 'vitamins'
                  ? HeartPulse
                  : themeItem.id === 'winter'
                  ? Snowflake
                  : themeItem.id === 'pain'
                  ? Flame
                  : themeItem.id === 'digestion'
                  ? Leaf
                  : Tag;
              return (
                <button
                  key={themeItem.id}
                  ref={(el) => {
                    themeTabRefs.current[themeItem.id] = el;
                  }}
                  type="button"
                  onClick={() => {
                    if (onSelectTheme) {
                      onSelectTheme(themeItem.id);
                    } else if (themeItem.id === 'all') {
                      onSelectCategory('ALL');
                    }
                  }}
                  aria-current={isSelected ? 'page' : undefined}
                  className={`relative z-10 flex items-center justify-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-[11.5px] font-extrabold whitespace-nowrap transition-colors duration-200 active:scale-95 cursor-pointer shrink-0 rounded-t-lg ${
                    isSelected ? activeTheme.activeTabTextClass : activeTheme.inactiveTabTextClass
                  }`}
                >
                  <span className="relative inline-flex items-center justify-center">
                    {isSelected && categorySwitchNonce > 0 && (
                      <span
                        key={`ring-${themeItem.id}-${categorySwitchNonce}`}
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 rounded-full animate-cat-tap-ring"
                        style={{ border: `2px solid ${categorySwitchAccent}` }}
                      />
                    )}
                    <IconComp
                      key={`${themeItem.id}-${isSelected ? categorySwitchNonce : 'idle'}`}
                      className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${
                        isSelected && categorySwitchNonce > 0
                          ? 'animate-cat-icon-burst'
                          : isSelected
                          ? 'scale-[1.04]'
                          : ''
                      }`}
                    />
                  </span>
                  <span>{themeItem.tabLabel}</span>
                  {isSelected && !slidingPill.ready && (
                    <span
                      className={`absolute bottom-0 inset-x-1.5 h-[2.5px] rounded-t-full ${activeTheme.activeTabBarClass}`}
                    />
                  )}
                </button>
              );
            })}
          </div>
          {navCategories.length > 0 && activeThemeId === 'all' && (
            <div className="hidden xl:flex items-center gap-1 shrink-0 pl-2 border-l border-[#E5DAC6]">
              {navCategories.slice(0, 4).map((cat) => {
                const active = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    title={cat}
                    onClick={() => onSelectCategory(cat)}
                    className={`tap-spring whitespace-nowrap px-2 py-0.5 rounded-md text-[10.5px] font-bold transition-all cursor-pointer ${
                      active
                        ? 'bg-[#1B2A21] text-[#FAF8F4] shadow-2xs scale-[1.03]'
                        : 'text-[#5C5346] hover:bg-white hover:text-[#181B18]'
                    }`}
                  >
                    {formatShortCategoryLabel(cat)}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Radiant Category-Switch Energy Beam across Header Bottom Edge */}
        {categorySwitchNonce > 0 && (
          <div
            key={`energy-beam-${categorySwitchNonce}`}
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[2.5px] overflow-hidden"
          >
            <div
              className="w-full h-full animate-cat-energy-beam"
              style={{
                background: `linear-gradient(90deg, transparent 0%, ${categorySwitchAccent} 45%, #FFFFFF 88%, ${categorySwitchAccent} 100%)`,
                boxShadow: `0 0 10px ${categorySwitchAccent}`,
              }}
            />
          </div>
        )}
      </nav>
      {/* Subtle 2px theme-colored scroll progress hairline */}
      <HeaderScrollHairline barClass={activeTheme.activeTabBarClass} />
    </header>
  );
}

function HeaderScrollHairline({ barClass }: { barClass: string }) {
  const [progress, setProgress] = React.useState(0);
  React.useEffect(() => {
    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = window.requestAnimationFrame(() => {
        raf = 0;
        const doc = document.documentElement;
        const max = Math.max(1, doc.scrollHeight - window.innerHeight);
        setProgress(Math.min(1, Math.max(0, window.scrollY / max)));
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, []);
  if (progress <= 0.01) return null;
  return (
    <div aria-hidden="true" className="pointer-events-none h-[2px] w-full bg-black/[0.04] overflow-hidden">
      <div
        className={`h-full w-full origin-left transition-transform duration-75 ${barClass}`}
        style={{ transform: `scaleX(${progress})` }}
      />
    </div>
  );
}
