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
  ShieldCheck,
} from 'lucide-react';
import { CartItem, DeliveryType, MerchantSettings, Product } from '@/types';
import { DELIVERY_PROMISE, isVerifiedProductImageUrl } from '@/lib/initialData';
import {
  extractClinicalCardSummary,
  NextSlotCountdownInfo,
} from '@/lib/deliverySlots';
import { MedicinePackVisual } from '@/components/MedicinePackVisual';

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
}

const ROTATING_PLACEHOLDERS = [
  'Search "Zandu Balm"',
  'Search "Pudin Hara"',
  'Search "Mahanarayan Tel"',
  'Search "Chyawanprash"',
  'Search "Liv.52 Tablets"',
  'Search "Digestion & Acidity"',
];

const TRENDING_SEARCHES = [
  'Zandu Balm',
  'Pudin Hara',
  'Mahanarayan Tel',
  'Chyawanprash',
  'Liv.52',
  'Isabgol',
];

export function Header({
  cart,
  cartCount,
  cartTotal,
  onOpenCart,
  onAddToCart,
  onUpdateQuantity,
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
}: HeaderProps) {
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [placeholderIdx, setPlaceholderIdx] = useState(0);
  const searchContainerDesktopRef = useRef<HTMLDivElement>(null);
  const searchContainerMobileRef = useRef<HTMLDivElement>(null);
  const desktopInputRef = useRef<HTMLInputElement>(null);

  const isLocalExpress = currentLocation.dispatchType !== 'COURIER_OUTSIDE';

  useEffect(() => {
    const interval = setInterval(() => {
      setPlaceholderIdx((prev) => (prev + 1) % ROTATING_PLACEHOLDERS.length);
    }, 3200);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      const clickedDesktop = searchContainerDesktopRef.current?.contains(target);
      const clickedMobile = searchContainerMobileRef.current?.contains(target);
      if (!clickedDesktop && !clickedMobile) {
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
            desktopInputRef.current?.focus();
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
    };
  }, []);

  const navCategories = useMemo(() => {
    if (availableCategories.length > 0) return availableCategories;
    const inStock = products.filter((p) => p.isLive && p.stockQuantity > 0);
    return Array.from(new Set(inStock.map((p) => p.category)));
  }, [availableCategories, products]);

  const { matchedProducts, matchedCategories, matchedBrands } = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) {
      return { matchedProducts: [], matchedCategories: [], matchedBrands: [] };
    }

    const inStock = products.filter((p) => p.isLive && p.stockQuantity > 0);
    const prods = inStock
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.indications.toLowerCase().includes(q) ||
          (p.composition && p.composition.toLowerCase().includes(q))
      )
      .slice(0, 6);

    const categories = navCategories.filter((c) => c.toLowerCase().includes(q));
    const brands = Array.from(new Set(inStock.map((p) => p.brand))).filter((b) =>
      b.toLowerCase().includes(q)
    );

    return { matchedProducts: prods, matchedCategories: categories, matchedBrands: brands };
  }, [searchQuery, products, navCategories]);

  const isTyping = searchQuery.trim().length > 0;
  const hasMatches =
    matchedProducts.length > 0 || matchedCategories.length > 0 || matchedBrands.length > 0;

  const renderSuggestionsDropdown = () => {
    if (!showSuggestions) return null;

    return (
      <div
        role="region"
        aria-label="Search suggestions"
        className="absolute top-full left-0 right-0 mt-2 bg-white rounded-2xl border border-gray-200 shadow-2xl shadow-gray-900/12 z-50 overflow-hidden animate-modal-pop max-h-[70vh] overflow-y-auto thin-scrollbar"
      >
        {!isTyping ? (
          <div className="p-3.5 space-y-3">
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#5C5346] uppercase tracking-wider">
                <TrendingUp className="w-3.5 h-3.5 text-[#0C831F]" />
                <span>Popular Searches</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {TRENDING_SEARCHES.map((tag) => (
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
                  Quick Health Concerns
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {navCategories.slice(0, 6).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        onSelectCategory(cat);
                        setShowSuggestions(false);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-[#1B2A21] hover:text-white border border-[#DFD3BE] text-[11.5px] font-bold text-[#1F2421] transition-colors cursor-pointer"
                    >
                      <Tag className="w-3 h-3 text-[#9A3412]" />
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
              Try searching by concern like &ldquo;pain&rdquo; or &ldquo;acidity&rdquo;, or send a custom request via Quick Buy.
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
              <div className="p-3 bg-gray-50/70 flex flex-wrap gap-2">
                {matchedCategories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      onSelectCategory(cat);
                      setShowSuggestions(false);
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-gray-200 hover:border-[#0C831F] hover:text-[#0C831F] text-xs font-semibold text-gray-800 transition-colors cursor-pointer"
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
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-gray-200 hover:border-teal-600 hover:text-teal-800 text-xs font-semibold text-gray-800 transition-colors cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3 text-teal-600" />
                    <span>{brand}</span>
                  </button>
                ))}
              </div>
            )}

            {matchedProducts.length > 0 && (
              <div>
                <div className="px-3.5 py-2 bg-gray-50/50 text-[10.5px] font-bold text-gray-500 uppercase tracking-wider flex items-center justify-between">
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
                    const clinical = extractClinicalCardSummary(item);

                    return (
                      <div
                        key={item.id}
                        className="px-3.5 py-2.5 hover:bg-gray-50/90 flex items-center justify-between gap-3 transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onSelectProduct(item);
                            setShowSuggestions(false);
                          }}
                          className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer rounded-lg"
                        >
                          <div
                            className={`w-11 h-11 rounded-xl bg-[#F7FAF8] border border-gray-200/80 flex items-center justify-center shrink-0 overflow-hidden ${
                              showPhoto ? 'p-0' : 'p-1'
                            }`}
                          >
                            {showPhoto ? (
                              <img
                                src={item.imageUrl}
                                alt={`${item.name} (${item.packSize})`}
                                width={44}
                                height={44}
                                className="w-full h-full object-cover object-center"
                              />
                            ) : (
                              <MedicinePackVisual product={item} compact className="w-full h-full" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs sm:text-[13px] font-bold text-gray-900 truncate">
                              {item.name}
                            </div>
                            <div className="text-[10.5px] font-semibold text-[#0F766E] truncate">
                              {clinical.keyHerbs}
                            </div>
                            <div className="text-[11px] text-gray-500 flex items-center gap-1.5 mt-0.5 flex-wrap">
                              <span>{item.packSize}</span>
                              <span aria-hidden="true">•</span>
                              <span className="font-bold text-gray-900 tabular-nums">
                                ₹{item.sellingPrice}
                              </span>
                              {item.mrp > item.sellingPrice && (
                                <span className="text-[10px] text-gray-400 line-through tabular-nums">
                                  ₹{item.mrp}
                                </span>
                              )}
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
    );
  };

  return (
    <header className="sticky top-0 z-40 bg-[#FAF8F4]/95 backdrop-blur-md border-b border-[#E5DAC6] shadow-[0_2px_14px_rgba(27,42,33,0.05)] w-full">
      {/* Row 1: Compact Utility Bar (Brand, Location, Search, Quick Buy, Orders, Cart) */}
      <div className="max-w-7xl mx-auto px-3 sm:px-5 h-15 sm:h-[68px] flex items-center justify-between gap-2 sm:gap-4">
        <div className="flex items-center gap-2 sm:gap-3.5 min-w-0">
          <Link
            href="/"
            className="flex items-center shrink-0 group py-0.5 rounded-lg"
            aria-label="AyurSwift Home"
          >
            <img
              src="/ayurswift-logo.png"
              alt="AyurSwift — Tradition Meets Speed"
              width={136}
              height={34}
              className="h-7 sm:h-8.5 w-auto object-contain transition-transform duration-200 group-hover:scale-[1.02]"
            />
          </Link>

          <div className="hidden sm:block h-7 w-px bg-[#DFD3BE] shrink-0" />

          <button
            type="button"
            onClick={onOpenLocationModal}
            className="text-left group cursor-pointer rounded-xl px-1.5 sm:px-2 py-1 -mx-1 hover:bg-[#F4EDE1]/80 transition-colors min-w-0 max-w-[205px] sm:max-w-[275px]"
            aria-label={`Change delivery location. Currently ${currentLocation.area}, estimated ${isLocalExpress ? DELIVERY_PROMISE.localTimeShort : DELIVERY_PROMISE.courierTimeShort}`}
          >
            <div className="hidden sm:block text-[9.5px] font-bold uppercase tracking-wider text-[#6B6256] leading-none mb-0.5">
              Delivery Address
            </div>
            <div className="flex items-center gap-1 sm:gap-1.5 text-[11.5px] sm:text-[13px] font-extrabold text-[#181B18] tracking-tight leading-tight">
              {isLocalExpress ? (
                <>
                  <Zap className="w-3.5 h-3.5 text-amber-500 fill-amber-500 shrink-0" />
                  <span className="truncate">
                    {nextSlotCountdown?.shortText || DELIVERY_PROMISE.localTimeShort}
                  </span>
                  {nextSlotCountdown?.countdownText && (
                    <span
                      className={`hidden sm:inline-flex items-center px-1.5 py-0.5 rounded text-[9.5px] font-extrabold tracking-tight shrink-0 ${
                        nextSlotCountdown.isUrgent
                          ? 'bg-[#9A3412] text-white'
                          : 'bg-[#ECFDF3] text-[#0C831F] border border-[#BBF7D0]'
                      }`}
                    >
                      {nextSlotCountdown.countdownText}
                    </span>
                  )}
                </>
              ) : (
                <>
                  <Truck className="w-3.5 h-3.5 text-[#0C831F] shrink-0" />
                  <span className="truncate">Courier {DELIVERY_PROMISE.courierTimeShort}</span>
                </>
              )}
            </div>
            <div className="flex items-center gap-1 text-[11px] text-[#5C5346] font-medium mt-0.5">
              <MapPin className="w-3 h-3 text-[#9A3412] shrink-0 hidden sm:inline" />
              <span className="truncate">
                {currentLocation.area}
                {currentLocation.pincode && currentLocation.pincode !== 'Other'
                  ? ` • ${currentLocation.pincode}`
                  : ''}
              </span>
              <ChevronDown className="w-3 h-3 text-[#8A8277] group-hover:text-[#181B18] shrink-0" />
            </div>
          </button>
        </div>

        {/* Center: Desktop Live Search */}
        <div
          ref={searchContainerDesktopRef}
          className="hidden md:flex flex-1 max-w-xl mx-2 relative"
        >
          <label htmlFor="desktop-catalog-search" className="sr-only">
            Search Ayurvedic medicines, brands, or health concerns
          </label>
          <div className="w-full relative flex items-center bg-[#F4EDE1]/70 hover:bg-[#F4EDE1] focus-within:bg-white border border-[#DFD3BE] focus-within:border-[#1B2A21] focus-within:ring-4 focus-within:ring-[#1B2A21]/10 rounded-xl transition-all">
            <Search className="w-4 h-4 text-[#5C5346] ml-3.5 shrink-0" aria-hidden="true" />
            <div className="relative flex-1">
              <input
                ref={desktopInputRef}
                id="desktop-catalog-search"
                type="text"
                inputMode="search"
                aria-label="Search Ayurvedic medicines, brands, or health concerns"
                value={searchQuery}
                onFocus={() => setShowSuggestions(true)}
                onChange={(e) => {
                  onSearchChange(e.target.value);
                  setShowSuggestions(true);
                }}
                className="w-full py-2.5 px-3 text-sm text-[#181B18] bg-transparent focus:outline-none relative z-10"
                autoComplete="off"
              />
              {!searchQuery && (
                <span
                  key={placeholderIdx}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-3 right-3 flex items-center text-sm text-[#6B6256] animate-placeholder select-none overflow-hidden whitespace-nowrap text-ellipsis"
                >
                  <span className="truncate">{ROTATING_PLACEHOLDERS[placeholderIdx]}</span>
                </span>
              )}
            </div>
            {!searchQuery && (
              <kbd
                title="Press / to search"
                className="hidden lg:inline-flex items-center justify-center mr-2.5 px-1.5 py-0.5 text-[10px] font-bold text-[#6B6256] bg-white border border-[#DFD3BE] rounded"
              >
                /
              </kbd>
            )}
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="p-2 text-gray-500 hover:text-gray-800 cursor-pointer rounded-lg"
                aria-label="Clear search"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          {renderSuggestionsDropdown()}
        </div>

        {/* Right: Quick Buy, Orders, Cart */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenQuickBuyModal}
            className="hidden lg:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-[#F4EDE1] border border-[#DFD3BE] text-[#181B18] text-xs font-bold transition-all active:scale-95 cursor-pointer"
          >
            <Zap className="w-3.5 h-3.5 text-[#9A3412] fill-[#9A3412]/15" />
            <span>Quick Buy</span>
          </button>

          <button
            type="button"
            onClick={onOpenAccountModal}
            className="hidden md:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-[#4A463E] hover:text-[#181B18] hover:bg-[#F4EDE1] text-xs font-bold transition-colors cursor-pointer"
            aria-label="Track orders and account"
          >
            <User className="w-4 h-4 text-[#5C5346]" />
            <span>Orders</span>
          </button>

          <button
            type="button"
            onClick={onOpenCart}
            className={`flex items-center gap-2 px-3 sm:px-4 py-2 rounded-xl font-extrabold text-xs sm:text-sm transition-all active:scale-95 cursor-pointer ${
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
                <span className="text-xs sm:text-sm font-extrabold tabular-nums mt-0.5">
                  ₹{cartTotal}
                </span>
              </div>
            ) : (
              <span>Cart</span>
            )}
          </button>
        </div>
      </div>

      {/* Mobile Search Strip */}
      <div ref={searchContainerMobileRef} className="md:hidden px-3 pb-2.5 relative">
        <label htmlFor="mobile-catalog-search" className="sr-only">
          Search medicines
        </label>
        <div className="w-full relative flex items-center bg-[#F4EDE1]/75 focus-within:bg-white border border-[#DFD3BE] focus-within:border-[#1B2A21] focus-within:ring-2 focus-within:ring-[#1B2A21]/10 rounded-xl transition-all">
          <Search className="w-4 h-4 text-[#5C5346] ml-3 shrink-0" aria-hidden="true" />
          <div className="relative flex-1">
            <input
              id="mobile-catalog-search"
              type="text"
              inputMode="search"
              aria-label="Search Ayurvedic medicines"
              value={searchQuery}
              onFocus={() => setShowSuggestions(true)}
              onChange={(e) => {
                onSearchChange(e.target.value);
                setShowSuggestions(true);
              }}
              className="w-full py-2.5 px-2.5 text-xs text-[#181B18] bg-transparent focus:outline-none relative z-10"
              autoComplete="off"
            />
            {!searchQuery && (
              <span
                key={placeholderIdx}
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-2.5 right-2.5 flex items-center text-xs text-[#6B6256] animate-placeholder select-none overflow-hidden whitespace-nowrap"
              >
                <span className="truncate">{ROTATING_PLACEHOLDERS[placeholderIdx]}</span>
              </span>
            )}
          </div>
          {searchQuery ? (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="p-2 text-gray-500 hover:text-gray-800 cursor-pointer"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenQuickBuyModal}
              className="mr-1.5 px-2.5 py-1.5 rounded-lg bg-white border border-[#DFD3BE] text-[#181B18] text-[10.5px] font-extrabold flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <Zap className="w-3 h-3 text-[#9A3412]" />
              <span>Quick Buy</span>
            </button>
          )}
        </div>
        {renderSuggestionsDropdown()}
      </div>

      {/* Row 2: Apollo-Style Category & Condition Strip + Pharmacy Trust Seal */}
      <nav
        aria-label="Medicine Categories"
        className="border-t border-[#E6DFD3] bg-[#F4EDE1]/65"
      >
        <div className="max-w-7xl mx-auto px-3 sm:px-5 h-10 flex items-center justify-between gap-3">
          <div className="flex-1 min-w-0 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => onSelectCategory('ALL')}
              aria-current={selectedCategory === 'ALL' ? 'page' : undefined}
              className={`whitespace-nowrap px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer shrink-0 ${
                selectedCategory === 'ALL'
                  ? 'bg-[#1B2A21] text-[#FAF8F4] shadow-2xs'
                  : 'text-[#4A463E] hover:bg-white hover:text-[#181B18]'
              }`}
            >
              All Medicines
            </button>
            {navCategories.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => onSelectCategory(cat)}
                  aria-current={active ? 'page' : undefined}
                  className={`whitespace-nowrap px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer shrink-0 ${
                    active
                      ? 'bg-[#1B2A21] text-[#FAF8F4] shadow-2xs'
                      : 'text-[#4A463E] hover:bg-white hover:text-[#181B18]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <div className="hidden lg:inline-flex items-center gap-1.5 text-[11px] font-bold text-[#1B2A21] shrink-0 pl-3 border-l border-[#DFD3BE]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#0C831F]" aria-hidden="true" />
            <span>100% Genuine Sealed • Official Bill</span>
          </div>
        </div>
      </nav>
    </header>
  );
}
