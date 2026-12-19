'use client';

import React, { useState } from 'react';
import {
  AyurSwiftXmasLogo,
  PineGarlandPair,
  HollySprig,
  SnowCap,
  CornerRibbonBow,
  HeroHolidayArt,
  GroomingFairyLights,
  PromoCardWatermark,
  AmbientSnowfall,
} from './ChristmasDecorations';

/**
 * Drop-in Next.js (App Router) / React + Tailwind Homepage Component
 * Matches the Christmas Edition AyurSwift UI (h1.png + h2.png).
 *
 * Usage inside src/app/page.tsx:
 *   import '@/styles/christmas-theme.css';
 *   import AyurSwiftChristmasHome from '@/components/AyurSwiftChristmasHome';
 *   export default function Page() {
 *     return (
 *       <AyurSwiftChristmasHome
 *         categories={cats}
 *         brands={brands}
 *         recentProducts={recent}
 *         botanicalHeroImage="/images/botanical.jpg"
 *         groomingHeroImage="/images/grooming.jpg"
 *         vitalityHeroImage="/images/vitality.jpg"
 *       />
 *     );
 *   }
 */

export interface CategoryTile {
  id: string;
  title: string;
  remedyCount: number;
  imageUrl?: string;
}

export interface BrandCircle {
  id: string;
  name: string;
  imageUrl?: string;
}

export interface ProductCard {
  id: string;
  name: string;
  price: number;
  mrp: number;
  discountLabel?: string;
  imageUrl?: string;
}

export interface AyurSwiftChristmasHomeProps {
  /** Master feature flag — toggle via env NEXT_PUBLIC_CHRISTMAS_THEME=true */
  isChristmas?: boolean;
  deliverySlot?: string;
  cityLabel?: string;
  categories?: CategoryTile[];
  brands?: BrandCircle[];
  recentProducts?: ProductCard[];
  cartCount?: number;
  botanicalHeroImage?: string;
  groomingHeroImage?: string;
  vitalityHeroImage?: string;
  onQuickOrder?: () => void;
  onTrackOrder?: () => void;
  onAskAi?: () => void;
  onSearch?: (query: string) => void;
  onSelectCategory?: (id: string) => void;
  onSelectBrand?: (id: string) => void;
  onAddToCart?: (product: ProductCard) => void;
  onNavigate?: (tab: 'home' | 'filters' | 'orders' | 'cart' | 'profile') => void;
}

// Sample defaults — pass real Supabase queries from your Server/Client component
const DEFAULT_CATEGORIES: CategoryTile[] = [
  { id: 'face-wash', title: 'Face Wash & Scrubs', remedyCount: 9 },
  { id: 'vitamins', title: 'Vitamins & Energy', remedyCount: 8 },
  { id: 'soaps', title: 'Herbal Soaps', remedyCount: 12 },
];

const DEFAULT_BRANDS: BrandCircle[] = [
  { id: 'ayurved', name: 'Ayurved...' },
  { id: 'heng-fang', name: 'Heng Fang' },
  { id: 'karnani', name: 'Karnani' },
  { id: 'the-man', name: 'The Man...' },
  { id: 'sanctum', name: 'Sanctum' },
];

const DEFAULT_RECENT: ProductCard[] = [
  { id: 'r1', name: 'Haldi Chandan Powder', price: 119, mrp: 199, discountLabel: '40% OFF' },
  { id: 'r2', name: 'Neem & Lime Soap', price: 45, mrp: 90, discountLabel: '50% OFF' },
  { id: 'r3', name: 'Herbal Joint Balm', price: 96, mrp: 120, discountLabel: '20% OFF' },
];

const SYMPTOMS = [
  { emoji: '🤧', label: 'Cough & Cold' },
  { emoji: '🔥', label: 'Acidity & Gas' },
  { emoji: '🦴', label: 'Joint Pain' },
];

function TabIcon({ id }: { id: 'all' | 'skin' | 'bath' | 'tonics' }) {
  if (id === 'all') {
    return (
      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
        <rect x="14" y="14" width="7" height="7" rx="1.5" />
      </svg>
    );
  }
  if (id === 'skin') {
    return (
      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z" />
      </svg>
    );
  }
  if (id === 'bath') {
    return (
      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 3c-4 5-6 8-6 11a6 6 0 0012 0c0-3-2-6-6-11z" />
      </svg>
    );
  }
  return (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path strokeLinecap="round" strokeLinejoin="round" d="M20.8 4.6a5.5 5.5 0 00-7.8 0L12 5.7l-1-1a5.5 5.5 0 00-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 000-7.8z" />
    </svg>
  );
}

function NavIcon({ tab }: { tab: 'home' | 'filters' | 'orders' | 'cart' }) {
  if (tab === 'home') {
    return (
      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 10.5L12 3l9 7.5V20a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1v-9.5z" />
      </svg>
    );
  }
  if (tab === 'filters') {
    return (
      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
        <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
        <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
        <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
      </svg>
    );
  }
  if (tab === 'orders') {
    return (
      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" />
        <path strokeLinecap="round" d="M12 12l8-4.5M12 12v9M12 12L4 7.5" />
      </svg>
    );
  }
  return (
    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="9" cy="20" r="1.4" />
      <circle cx="18" cy="20" r="1.4" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 4h2l2.4 11h11l2-7H6" />
    </svg>
  );
}

const TABS: Array<{ id: 'all' | 'skin' | 'bath' | 'tonics'; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'skin', label: 'Skin & Hair' },
  { id: 'bath', label: 'Bath & Deo' },
  { id: 'tonics', label: 'Tonics & Care' },
];

export default function AyurSwiftChristmasHome({
  isChristmas = process.env.NEXT_PUBLIC_CHRISTMAS_THEME !== 'false',
  deliverySlot = 'Today, 6–7 PM',
  cityLabel = 'Bhavnagar City • 3640...',
  categories = DEFAULT_CATEGORIES,
  brands = DEFAULT_BRANDS,
  recentProducts = DEFAULT_RECENT,
  cartCount = 0,
  botanicalHeroImage,
  groomingHeroImage,
  vitalityHeroImage,
  onQuickOrder,
  onTrackOrder,
  onAskAi,
  onSearch,
  onSelectCategory,
  onSelectBrand,
  onAddToCart,
  onNavigate,
}: AyurSwiftChristmasHomeProps) {
  const [activeTab, setActiveTab] = useState<'all' | 'skin' | 'bath' | 'tonics'>('all');
  const [activeNav, setActiveNav] = useState<'home' | 'filters' | 'orders' | 'cart'>('home');
  const [searchValue, setSearchValue] = useState('');

  const handleNav = (tab: 'home' | 'filters' | 'orders' | 'cart' | 'profile') => {
    if (tab !== 'profile') setActiveNav(tab);
    onNavigate?.(tab);
  };

  const handleQuickOrder = () => {
    if (onQuickOrder) return onQuickOrder();
    window.open(
      'https://wa.me/919624766242?text=Hi%20AyurSwift%2C%20I%20would%20like%20to%20place%20a%20quick%20order.',
      '_blank',
      'noopener,noreferrer'
    );
  };

  return (
    <div className="ayur-app-bg relative mx-auto min-h-dvh w-full max-w-[430px] overflow-x-hidden pb-32">
      <AmbientSnowfall enabled={isChristmas} />

      <div className="h-[6px] w-full bg-[#1B2A21]" />

      {/* STICKY HEADER */}
      <header className="ayur-header-frost sticky top-0 z-30 border-b border-[#E8E4DA]">
        {isChristmas && <PineGarlandPair />}

        <div className="relative z-20 flex items-center justify-between gap-2 px-3.5 pt-4 pb-2.5">
          <AyurSwiftXmasLogo isChristmas={isChristmas} />

          <button type="button" className="flex-1 min-w-0 text-left px-1.5">
            <div className="flex items-center gap-1 text-[12px] font-extrabold text-[#1B2A21] leading-tight truncate">
              <svg className="w-3.5 h-3.5 shrink-0 text-[#F59E0B]" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z" />
              </svg>
              <span className="truncate">{deliverySlot}</span>
            </div>
            <div className="flex items-center gap-0.5 text-[10.5px] font-medium text-[#526057] truncate mt-0.5">
              <span className="truncate">{cityLabel}</span>
              <svg className="w-3 h-3 shrink-0 text-[#526057]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 9l6 6 6-6" />
              </svg>
            </div>
          </button>

          <button
            type="button"
            onClick={handleQuickOrder}
            className="xmas-frost-card shrink-0 flex items-center gap-1 rounded-full px-3 py-1.5 text-[12px] font-bold text-[#1B2A21] active:scale-95 transition-transform"
          >
            <svg className="w-3.5 h-3.5 text-[#0C831F]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M13 2L4 14h6l-1 8 9-12h-6l1-8z" />
            </svg>
            <span>Quick</span>
          </button>
        </div>

        {/* Search Pill */}
        <div className="relative px-3.5 pb-2.5">
          <div className="relative">
            {isChristmas && (
              <>
                <SnowCap className="absolute -top-[4px] right-4 w-[54px] h-[11px] z-10" />
                <HollySprig className="pointer-events-none absolute -top-[7px] -right-[3px] w-5 h-5 z-20" />
              </>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onSearch?.(searchValue);
              }}
              className="xmas-frost-card flex items-center rounded-full pl-3.5 pr-2 py-2.5"
            >
              <svg className="w-4 h-4 text-[#4C5C52] shrink-0 mr-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <circle cx="11" cy="11" r="7" />
                <path strokeLinecap="round" d="M20 20l-3.5-3.5" />
              </svg>
              <input
                type="search"
                value={searchValue}
                onChange={(e) => setSearchValue(e.target.value)}
                placeholder='Search "Jamun Seed Powder"'
                className="w-full bg-transparent text-[13.5px] font-medium text-[#1B2A21] placeholder:text-[#7A887E] focus:outline-none"
              />
              <div className="h-4 w-[1px] bg-[#E5E7EB] mx-2" />
              <button type="button" aria-label="Voice Search" className="p-1 text-[#4C5C52]">
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                  <rect x="9" y="3" width="6" height="11" rx="3" />
                  <path strokeLinecap="round" d="M5 10v1a7 7 0 0014 0v-1M12 18v3m-3 0h6" />
                </svg>
              </button>
            </form>
          </div>
        </div>

        {/* Category Tabs */}
        <nav className="no-scrollbar flex items-center gap-5 overflow-x-auto px-4 pt-0.5 text-[13px] font-bold" aria-label="Categories">
          {TABS.map((t) => {
            const isActive = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`relative flex items-center gap-1.5 pb-2.5 shrink-0 ${
                  isActive ? 'text-[#0C831F]' : 'text-[#3F4D44]'
                }`}
              >
                <TabIcon id={t.id} />
                <span>{t.label}</span>
                {isActive && (
                  <>
                    <span className="absolute bottom-0 left-0 right-0 h-[3px] rounded-t-full bg-[#0C831F]" />
                    {isChristmas && (
                      <HollySprig className="pointer-events-none absolute -bottom-[6px] -right-[11px] w-4 h-4" />
                    )}
                  </>
                )}
              </button>
            );
          })}
        </nav>
      </header>

      {/* MAIN CONTENT */}
      <main className="relative z-10 px-3.5 pt-3 space-y-5">
        {/* Quick Symptom Pills */}
        <section className="no-scrollbar flex items-center gap-2 overflow-x-auto -mx-3.5 px-3.5">
          {SYMPTOMS.map((s) => (
            <button
              key={s.label}
              type="button"
              onClick={() => onSearch?.(s.label)}
              className="xmas-frost-card shrink-0 flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[12.5px] font-bold text-[#1B2A21]"
            >
              <span aria-hidden="true">{s.emoji}</span>
              <span>{s.label}</span>
            </button>
          ))}
        </section>

        {/* Hero Card */}
        <section className="relative pt-1">
          {isChristmas && (
            <>
              <SnowCap className="absolute -top-[1px] left-5 w-[105px] h-[14px] z-20" />
              <SnowCap className="absolute top-[1px] right-7 w-[58px] h-[11px] z-20" />
            </>
          )}
          <div className="xmas-hero-card relative overflow-hidden rounded-[24px] p-5 text-white">
            <div className="xmas-hero-inset-border pointer-events-none absolute inset-[5px] rounded-[20px]" />
            {isChristmas && <HeroHolidayArt />}

            <div className="relative z-10">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#E5C158]/50 bg-[#0F2A1C]/70 px-3 py-1.5 text-[12px] font-semibold">
                <span className="anim-dot-live inline-block h-2.5 w-2.5 rounded-full bg-[#22C55E]" />
                <span>{deliverySlot} • Bhavnagar City</span>
              </div>

              <h1 className="ayur-serif mt-4 text-[30px] leading-[1.12] font-bold tracking-tight max-w-[300px]">
                Authentic Ayurvedic Pharmacy
              </h1>

              <div className="mt-5 grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={handleQuickOrder}
                  className="xmas-btn-gold flex items-center justify-center gap-2 rounded-full py-3 px-4 text-[14px] font-extrabold transition-transform"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M21 11.5a8.38 8.38 0 01-.9 3.8 8.5 8.5 0 01-7.6 4.7 8.38 8.38 0 01-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 01-.9-3.8 8.5 8.5 0 014.7-7.6 8.38 8.38 0 013.8-.9h.5a8.48 8.48 0 018 8v.5z" />
                  </svg>
                  <span>Quick Order</span>
                </button>
                <button
                  type="button"
                  onClick={onTrackOrder}
                  className="xmas-btn-pine-outline flex items-center justify-center gap-2 rounded-full py-3 px-4 text-[14px] font-bold active:scale-95 transition-transform"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 3h12v18l-3-2-3 2-3-2-3 2V3z" />
                    <path strokeLinecap="round" d="M12 7v8m-2-6c0-1 4-1 4 0s-4 1-4 2 4 1 4 2" />
                  </svg>
                  <span>Track Order</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Shop by Category */}
        <section>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <h2 className="ayur-serif text-[20px] font-bold text-[#1B2A21]">Shop by Category</h2>
              <span className="h-[1px] w-7 bg-gradient-to-r from-[#C99738] to-transparent" />
              {isChristmas && <HollySprig className="w-5 h-5 -ml-1.5" />}
            </div>
            <button type="button" className="text-[12.5px] font-bold text-[#C99738]">
              Top Deals ›
            </button>
          </div>
          <div className="no-scrollbar flex gap-3 overflow-x-auto -mx-3.5 px-3.5 pb-1">
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectCategory?.(cat.id)}
                className="xmas-frost-card relative shrink-0 w-[216px] overflow-hidden rounded-2xl p-2.5 flex items-center gap-3 text-left"
              >
                {isChristmas && <SnowCap className="absolute -top-[1px] left-2 w-[36px] h-[7px]" />}
                <div className="w-[52px] h-[52px] shrink-0 rounded-xl overflow-hidden bg-[#ECE8DE]">
                  {cat.imageUrl ? (
                    <img src={cat.imageUrl} alt={cat.title} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-[#DED6C0] to-[#7D9266]" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-[13.5px] font-extrabold text-[#1B2A21] truncate">{cat.title}</div>
                  <div className="text-[12px] font-medium text-[#5A675E]">{cat.remedyCount} remedies</div>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* Three Stacked Editorial Promo Cards */}
        <section className="space-y-3.5">
          {/* Botanical Glow */}
          <article className="xmas-promo-blush relative overflow-hidden rounded-[22px] p-4 flex items-center justify-between gap-3">
            {isChristmas && (
              <>
                <SnowCap className="absolute -top-[1px] left-4 w-[68px] h-[10px]" />
                <PromoCardWatermark variant="blush" />
              </>
            )}
            <div className="relative z-10">
              <span className="inline-block rounded-full bg-[#B91C1C] px-3 py-1 text-[10.5px] font-extrabold uppercase tracking-[0.06em] text-white">
                Botanical Glow
              </span>
              <h3 className="mt-2.5 text-[18px] font-extrabold text-[#1B2A21]">Skin, Face &amp; Hair Care</h3>
              <p className="mt-1 text-[13px] font-semibold text-[#7F1D1D]">21 remedies • Explore →</p>
            </div>
            <div className="relative shrink-0 w-[82px] h-[82px]">
              <div className="w-full h-full rounded-[16px] overflow-hidden border-2 border-white shadow-md bg-[#E7E2D6]">
                {botanicalHeroImage && (
                  <img src={botanicalHeroImage} alt="Skin, Face and Hair Care" className="w-full h-full object-cover" />
                )}
              </div>
              {isChristmas && <CornerRibbonBow variant="red" />}
            </div>
          </article>

          {/* Luxury Grooming */}
          <article className="xmas-promo-pine relative overflow-hidden rounded-[22px] p-4 flex items-center justify-between gap-3">
            {isChristmas && (
              <>
                <SnowCap className="absolute -top-[1px] left-4 w-[76px] h-[11px]" />
                <GroomingFairyLights />
                <PromoCardWatermark variant="pine" />
              </>
            )}
            <div className="relative z-10">
              <span className="inline-block rounded-full bg-[#FACC15] px-3 py-1 text-[10.5px] font-extrabold uppercase tracking-[0.06em] text-[#1B2A21]">
                Luxury Grooming
              </span>
              <h3 className="mt-2.5 text-[18px] font-extrabold text-white">Bath Soaps, Deos &amp; Oral</h3>
              <p className="mt-1 text-[13px] font-semibold text-[#D2E0DA]">20 remedies • Explore →</p>
            </div>
            <div className="relative z-10 shrink-0 w-[82px] h-[82px] rounded-[16px] overflow-hidden border-2 border-white/80 shadow-lg bg-[#2B2418]">
              {groomingHeroImage && (
                <img src={groomingHeroImage} alt="Bath Soaps, Deos and Oral" className="w-full h-full object-cover" />
              )}
            </div>
          </article>

          {/* Daily Vitality */}
          <article className="xmas-promo-gold relative overflow-hidden rounded-[22px] p-4 flex items-center justify-between gap-3">
            {isChristmas && (
              <>
                <SnowCap className="absolute -top-[1px] left-4 w-[70px] h-[10px]" />
                <PromoCardWatermark variant="gold" />
              </>
            )}
            <div className="relative z-10">
              <span className="inline-block rounded-full bg-[#B88224] px-3 py-1 text-[10.5px] font-extrabold uppercase tracking-[0.06em] text-white">
                Daily Vitality
              </span>
              <h3 className="mt-2.5 text-[18px] font-extrabold text-[#1B2A21]">Herbal Tonics &amp; Vitamins</h3>
              <p className="mt-1 text-[13px] font-semibold text-[#664A16]">10 remedies • Explore →</p>
            </div>
            <div className="relative shrink-0 w-[82px] h-[82px]">
              <div className="w-full h-full rounded-[16px] overflow-hidden border-2 border-white shadow-md bg-[#E8E2C6]">
                {vitalityHeroImage && (
                  <img src={vitalityHeroImage} alt="Herbal Tonics and Vitamins" className="w-full h-full object-cover" />
                )}
              </div>
              {isChristmas && <CornerRibbonBow variant="gold" />}
            </div>
          </article>
        </section>

        {/* Top Brands */}
        <section>
          <div className="flex items-center gap-2 mb-3.5">
            <h2 className="ayur-serif text-[20px] font-bold text-[#1B2A21]">Top Brands</h2>
            <span className="h-[1px] w-7 bg-gradient-to-r from-[#C99738] to-transparent" />
            {isChristmas && <HollySprig className="w-5 h-5 -ml-1.5" />}
          </div>
          <div className="no-scrollbar flex gap-3.5 overflow-x-auto -mx-3.5 px-3.5 pb-1">
            {brands.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => onSelectBrand?.(b.id)}
                className="shrink-0 flex flex-col items-center gap-2 w-[82px]"
              >
                <div className="w-[74px] h-[74px] rounded-full overflow-hidden ring-4 ring-white shadow-md border border-[#E2ECEF] bg-[#ECE8DE]">
                  {b.imageUrl && <img src={b.imageUrl} alt={b.name} className="w-full h-full object-cover" />}
                </div>
                <span className="text-[12.5px] font-bold text-[#1B2A21] truncate w-full text-center">{b.name}</span>
              </button>
            ))}
          </div>
        </section>

        {/* Recently Viewed */}
        <section>
          <h2 className="ayur-serif text-[20px] font-bold text-[#1B2A21] mb-3">Recently Viewed</h2>
          <div className="no-scrollbar flex gap-3 overflow-x-auto -mx-3.5 px-3.5 pb-2">
            {recentProducts.map((p) => (
              <article key={p.id} className="xmas-frost-card shrink-0 w-[132px] overflow-hidden rounded-2xl p-1.5">
                <div className="relative w-full h-[96px] rounded-xl overflow-hidden bg-[#ECE8DE]">
                  {p.imageUrl && <img src={p.imageUrl} alt={p.name} className="w-full h-full object-cover" />}
                  {p.discountLabel && (
                    <span className="absolute top-1.5 left-1.5 rounded-full bg-[#0C831F] px-2 py-0.5 text-[9.5px] font-extrabold text-white">
                      {p.discountLabel}
                    </span>
                  )}
                </div>
                <div className="pt-2 px-1 pb-1">
                  <h3 className="text-[12px] font-bold text-[#1B2A21] truncate">{p.name}</h3>
                  <div className="mt-1 flex items-center justify-between">
                    <span className="text-[12.5px] font-extrabold text-[#1B2A21]">₹{p.price}</span>
                    <button
                      type="button"
                      onClick={() => onAddToCart?.(p)}
                      className="rounded-lg bg-[#0C831F]/10 border border-[#0C831F]/30 px-2 py-0.5 text-[10.5px] font-extrabold text-[#0C831F]"
                    >
                      + Add
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>

      {/* Ask Ayur AI FAB */}
      <div className="fixed bottom-[94px] left-1/2 -translate-x-1/2 w-full max-w-[430px] pointer-events-none z-40 px-4 flex justify-end">
        <button
          type="button"
          onClick={onAskAi}
          className="xmas-ai-fab pointer-events-auto flex items-center gap-2 rounded-full px-4 py-2.5 text-[13.5px] font-bold text-white"
        >
          <svg className="w-4 h-4 text-[#FACC15]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 3l1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7L12 3z" />
            <path strokeLinecap="round" d="M19 3v3m-1.5-1.5h3" />
          </svg>
          <span>Ask Ayur AI</span>
        </button>
      </div>

      {/* Floating Bottom Nav Pill + Detached Gold Profile Orb */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 w-full max-w-[430px] z-40 px-3 flex items-center gap-2.5">
        <div className="relative flex-1 min-w-0">
          {isChristmas && (
            <SnowCap stretch className="absolute -top-[4px] left-6 w-[calc(100%-48px)] h-[10px] z-10" />
          )}
          <nav className="xmas-bottom-nav-pill grid grid-cols-4 items-center rounded-full px-2 py-2" aria-label="Bottom Navigation">
            {(['home', 'filters', 'orders', 'cart'] as const).map((tab) => {
              const active = activeNav === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => handleNav(tab)}
                  className={`relative flex flex-col items-center gap-0.5 capitalize ${
                    active ? 'text-[#0C831F]' : 'text-[#3F4D44]'
                  }`}
                >
                  <NavIcon tab={tab} />
                  <span className={`text-[11px] ${active ? 'font-bold' : 'font-semibold'}`}>{tab}</span>
                  {tab === 'cart' && cartCount > 0 && (
                    <span className="absolute -top-1 right-2 min-w-[16px] h-[16px] rounded-full bg-[#B91C1C] text-white text-[9.5px] font-extrabold flex items-center justify-center">
                      {cartCount}
                    </span>
                  )}
                  {isChristmas && active && <span className="h-1.5 w-1.5 rounded-full bg-[#B91C1C]" />}
                </button>
              );
            })}
          </nav>
        </div>
        <button
          type="button"
          onClick={() => handleNav('profile')}
          className="xmas-profile-orb shrink-0 w-[60px] h-[60px] rounded-full flex flex-col items-center justify-center text-[#1B2A21]"
        >
          <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
            <circle cx="12" cy="8.5" r="3.5" />
            <path strokeLinecap="round" d="M5 19.5c1.5-3.5 4.2-5 7-5s5.5 1.5 7 5" />
          </svg>
          <span className="text-[10.5px] font-extrabold leading-none mt-0.5">Profile</span>
        </button>
      </div>
    </div>
  );
}
