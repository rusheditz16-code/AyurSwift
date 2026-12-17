'use client';

import React from 'react';
import {
  SlidersHorizontal,
  ChevronDown,
  X,
  RotateCcw,
} from 'lucide-react';

export type SortKey =
  | 'FEATURED'
  | 'PRICE_ASC'
  | 'PRICE_DESC'
  | 'DISCOUNT_DESC'
  | 'NAME_ASC';

interface CategoryFilterProps {
  categories: string[];
  brands: string[];
  searchQuery: string;
  onSearchChange: (q: string) => void;
  selectedCategory: string;
  onSelectCategory: (cat: string) => void;
  selectedBrand: string;
  onSelectBrand: (brand: string) => void;
  selectedSymptomLabel?: string;
  onClearSymptom?: () => void;
  selectedPriceRange: string;
  onSelectPriceRange: (range: string) => void;
  sortBy: SortKey;
  onSortChange: (sort: SortKey) => void;
  activeFilterCount: number;
  onResetFilters: () => void;
  onOpenMobileFilter: () => void;
  resultCount: number;
  totalCount: number;
  isLoading?: boolean;
}

const PRICE_CHIPS = [
  { id: 'ALL', label: 'All Prices' },
  { id: 'UNDER_100', label: 'Under ₹100' },
  { id: '100_TO_200', label: '₹100 – ₹200' },
  { id: 'ABOVE_200', label: 'Above ₹200' },
];

export function CategoryFilter({
  categories,
  brands,
  searchQuery,
  onSearchChange,
  selectedCategory,
  onSelectCategory,
  selectedBrand,
  onSelectBrand,
  selectedSymptomLabel = '',
  onClearSymptom,
  selectedPriceRange,
  onSelectPriceRange,
  sortBy,
  onSortChange,
  activeFilterCount,
  onResetFilters,
  onOpenMobileFilter,
  resultCount,
  totalCount,
  isLoading = false,
}: CategoryFilterProps) {
  const hasActiveSearch = searchQuery.trim().length > 0;

  return (
    <div className="bg-white rounded-2xl border border-[#E5DAC6] p-3 sm:p-3.5 shadow-2xs space-y-2.5">
      {/* Main Filter Row (Mobile Filter Trigger + Desktop Dropdowns/Price Chips + Sort) */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        {/* Left Controls */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={onOpenMobileFilter}
            className="lg:hidden inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FAF8F4] border border-[#E5DAC6] hover:border-[#0C831F] text-xs font-bold text-[#181B18] cursor-pointer active:scale-95"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#0C831F]" />
            <span>Filters</span>
            {activeFilterCount > 0 && (
              <span className="bg-[#0C831F] text-white text-[10px] w-4 h-4 rounded-full flex items-center justify-center font-extrabold tabular-nums">
                {activeFilterCount}
              </span>
            )}
          </button>

          {/* Desktop Category Select */}
          <div className="hidden lg:block relative">
            <label htmlFor="desktop-category-filter" className="sr-only">
              Filter by health category
            </label>
            <select
              id="desktop-category-filter"
              aria-label="Filter by health category"
              value={selectedCategory}
              onChange={(e) => onSelectCategory(e.target.value)}
              className={`appearance-none rounded-xl pl-3 pr-7 py-1.5 text-xs font-bold border transition-colors cursor-pointer ${
                selectedCategory !== 'ALL'
                  ? 'bg-[#ECFDF3] border-[#0C831F] text-[#0A5C16]'
                  : 'bg-white border-[#E5DAC6] text-[#181B18] hover:border-[#1B2A21]/40'
              }`}
            >
              <option value="ALL">
                {isLoading && categories.length === 0
                  ? 'Category: All'
                  : `Category: All (${categories.length})`}
              </option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <ChevronDown
              className="w-3.5 h-3.5 text-gray-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
          </div>

          {/* Desktop Brand Select */}
          <div className="hidden lg:block relative">
            <label htmlFor="desktop-brand-filter" className="sr-only">
              Filter by Ayurvedic brand
            </label>
            <select
              id="desktop-brand-filter"
              aria-label="Filter by Ayurvedic brand"
              value={selectedBrand}
              onChange={(e) => onSelectBrand(e.target.value)}
              className={`appearance-none rounded-xl pl-3 pr-7 py-1.5 text-xs font-bold border transition-colors cursor-pointer ${
                selectedBrand !== 'ALL'
                  ? 'bg-[#ECFDF3] border-[#0C831F] text-[#0A5C16]'
                  : 'bg-white border-[#E5DAC6] text-[#181B18] hover:border-[#1B2A21]/40'
              }`}
            >
              <option value="ALL">
                {isLoading && brands.length === 0
                  ? 'Brand: All'
                  : `Brand: All (${brands.length})`}
              </option>
              {brands.map((brand) => (
                <option key={brand} value={brand}>
                  {brand}
                </option>
              ))}
            </select>
            <ChevronDown
              className="w-3.5 h-3.5 text-gray-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
          </div>

          <span className="hidden lg:inline-block h-4 w-px bg-[#E5DAC6]" aria-hidden="true" />

          {/* Desktop Price Chips */}
          <div
            className="hidden lg:flex items-center gap-1.5"
            role="group"
            aria-label="Price range filter"
          >
            {PRICE_CHIPS.map((chip) => {
              const active = selectedPriceRange === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => onSelectPriceRange(chip.id)}
                  aria-pressed={active}
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                    active
                      ? 'bg-[#ECFDF3] border-[#0C831F] text-[#0A5C16]'
                      : 'bg-white border-[#E5DAC6] text-[#4A463E] hover:border-[#1B2A21]/40 hover:text-[#181B18]'
                  }`}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Controls: Result Count + Sort */}
        <div className="flex items-center gap-3 shrink-0 ml-auto">
          <div className="hidden xl:block text-xs font-semibold text-[#5C5346] tabular-nums">
            {isLoading ? (
              <span>Syncing catalog...</span>
            ) : (
              <>
                Showing <strong className="text-[#181B18]">{resultCount}</strong> of{' '}
                <strong className="text-[#181B18]">{totalCount}</strong>
              </>
            )}
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="catalog-sort-select"
              className="text-xs font-semibold text-[#5C5346] hidden sm:inline"
            >
              Sort
            </label>
            <div className="relative">
              <select
                id="catalog-sort-select"
                aria-label="Sort remedies"
                value={sortBy}
                onChange={(e) => onSortChange(e.target.value as SortKey)}
                className="appearance-none bg-[#FAF8F4] hover:bg-white border border-[#E5DAC6] hover:border-[#1B2A21]/40 rounded-xl pl-3 pr-8 py-1.5 sm:py-2 text-xs font-bold text-[#181B18] focus:bg-white focus:border-[#0C831F] cursor-pointer"
              >
                <option value="FEATURED">Featured</option>
                <option value="DISCOUNT_DESC">Highest Discount</option>
                <option value="PRICE_ASC">Price: Low to High</option>
                <option value="PRICE_DESC">Price: High to Low</option>
                <option value="NAME_ASC">Name: A to Z</option>
              </select>
              <ChevronDown
                className="w-3.5 h-3.5 text-gray-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Active Removable Filter & Search Pills (Unified Across Desktop & Mobile) */}
      {(activeFilterCount > 0 || hasActiveSearch) && (
        <div className="flex items-center gap-1.5 flex-wrap pt-2 border-t border-[#EFEAE0]">
          {hasActiveSearch && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#1B2A21] text-white text-[11px] font-bold cursor-pointer"
            >
              <span>Search: &ldquo;{searchQuery.trim()}&rdquo;</span>
              <X className="w-3 h-3" />
            </button>
          )}
          {selectedSymptomLabel && onClearSymptom && (
            <button
              type="button"
              onClick={onClearSymptom}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#ECFDF3] border border-[#BBF7D0] text-[#0A5C16] text-[11px] font-bold cursor-pointer"
            >
              <span>Relief: {selectedSymptomLabel}</span>
              <X className="w-3 h-3" />
            </button>
          )}
          {selectedCategory !== 'ALL' && (
            <button
              type="button"
              onClick={() => onSelectCategory('ALL')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#ECFDF3] border border-[#BBF7D0] text-[#0A5C16] text-[11px] font-bold cursor-pointer"
            >
              <span>{selectedCategory}</span>
              <X className="w-3 h-3" />
            </button>
          )}
          {selectedBrand !== 'ALL' && (
            <button
              type="button"
              onClick={() => onSelectBrand('ALL')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#ECFDF3] border border-[#BBF7D0] text-[#0A5C16] text-[11px] font-bold cursor-pointer"
            >
              <span>Brand: {selectedBrand}</span>
              <X className="w-3 h-3" />
            </button>
          )}
          {selectedPriceRange !== 'ALL' && (
            <button
              type="button"
              onClick={() => onSelectPriceRange('ALL')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#ECFDF3] border border-[#BBF7D0] text-[#0A5C16] text-[11px] font-bold cursor-pointer"
            >
              <span>{PRICE_CHIPS.find((p) => p.id === selectedPriceRange)?.label}</span>
              <X className="w-3 h-3" />
            </button>
          )}
          <button
            type="button"
            onClick={onResetFilters}
            className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 hover:bg-rose-50 px-2.5 py-1 rounded-full cursor-pointer ml-auto"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Clear all</span>
          </button>
        </div>
      )}
    </div>
  );
}
