'use client';

import React, { useMemo } from 'react';
import { Zap, Sparkles, Plus, Check, MapPin } from 'lucide-react';
import { Product } from '@/types';
import { StoreThemeConfig, StoreThemeId } from '@/lib/storeThemes';
import { NextSlotCountdownInfo } from '@/lib/deliverySlots';
import { isVerifiedProductImageUrl } from '@/lib/storeConfig';
import { triggerHaptic } from '@/lib/haptics';

interface SymptomChip {
  id: string;
  label: string;
  emoji: string;
  themeId: StoreThemeId;
}

const QUICK_SYMPTOM_CHIPS: SymptomChip[] = [
  { id: 'cold', label: 'Cough & Cold', emoji: '🤧', themeId: 'winter' },
  { id: 'acidity', label: 'Acidity & Gas', emoji: '🔥', themeId: 'digestion' },
  { id: 'pain', label: 'Joint Pain', emoji: '🦴', themeId: 'pain' },
  { id: 'skin', label: 'Skin & Hair', emoji: '✨', themeId: 'skin' },
  { id: 'energy', label: 'Tonics & Energy', emoji: '⚡', themeId: 'vitamins' },
  { id: 'bath', label: 'Bath & Deo', emoji: '🧼', themeId: 'grooming' },
  { id: 'deals', label: 'Up to 80% Off', emoji: '🏷️', themeId: 'deals' },
];

interface MobileFirstImpressionStripProps {
  activeTheme: StoreThemeConfig;
  activeThemeId: StoreThemeId;
  products: Product[];
  nextSlotCountdown: NextSlotCountdownInfo | null;
  cityFreeDeliveryAbove: number;
  cartQuantityById: Map<string, number>;
  onSelectTheme: (id: StoreThemeId) => void;
  onAddCombo: (items: Product[]) => void;
  onOpenLocationModal: () => void;
}

export const MobileFirstImpressionStrip = React.memo(function MobileFirstImpressionStrip({
  activeTheme,
  activeThemeId,
  products,
  nextSlotCountdown,
  cityFreeDeliveryAbove,
  cartQuantityById,
  onSelectTheme,
  onAddCombo,
  onOpenLocationModal,
}: MobileFirstImpressionStripProps) {
  // Auto-curate a high-value 2-item combo from in-stock discounted items
  const comboPair = useMemo(() => {
    const discounted = products
      .filter((p) => p.isLive && p.stockQuantity > 0 && p.mrp > p.sellingPrice && isVerifiedProductImageUrl(p.imageUrl))
      .sort((a, b) => (b.mrp - b.sellingPrice) / b.mrp - (a.mrp - a.sellingPrice) / a.mrp);

    if (discounted.length < 2) return null;
    const first = discounted[0];
    const second = discounted.find((p) => p.id !== first.id && p.category !== first.category) || discounted[1];
    if (!first || !second) return null;

    const totalMrp = first.mrp + second.mrp;
    const totalPrice = first.sellingPrice + second.sellingPrice;
    const savingsPct = Math.round(((totalMrp - totalPrice) / Math.max(1, totalMrp)) * 100);
    return { items: [first, second], totalMrp, totalPrice, savingsPct };
  }, [products]);

  const comboInCart = Boolean(
    comboPair &&
      comboPair.items.every((item) => (cartQuantityById.get(item.id) ?? 0) > 0)
  );

  return (
    <div className="space-y-2.5 sm:space-y-3">
      {/* 1. Mobile Live Bhavnagar Slot & Free-Delivery Trust Strip */}
      <button
        type="button"
        onClick={() => {
          triggerHaptic('light');
          onOpenLocationModal();
        }}
        className={`md:hidden w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-left transition-colors active:scale-[0.99] cursor-pointer ${activeTheme.sectionBgClass} ${activeTheme.sectionBorderClass}`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-amber-100 text-amber-700 shrink-0">
            <Zap className="w-3 h-3 fill-amber-500 text-amber-600" />
          </span>
          <span className="text-[11px] font-extrabold text-gray-900 truncate">
            {nextSlotCountdown?.slotLabel
              ? `Next slot: ${nextSlotCountdown.slotLabel}`
              : 'Fast Bhavnagar Slot Delivery'}
          </span>
          <span className="text-gray-400 text-[10px]">•</span>
          <span className="text-[10.5px] font-bold text-[#0F5132] shrink-0">
            Free ≥ ₹{cityFreeDeliveryAbove}
          </span>
        </div>
        <MapPin className="w-3.5 h-3.5 text-gray-500 shrink-0" />
      </button>

      {/* 2. Interactive "What's Bothering You?" Symptom Quick-Chips */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 -mx-1 px-1">
        <span className="hidden sm:inline-flex items-center gap-1 text-[10.5px] font-extrabold uppercase tracking-wider text-gray-500 shrink-0 pr-1">
          <Sparkles className="w-3 h-3 text-amber-600" />
          Quick Relief:
        </span>
        {QUICK_SYMPTOM_CHIPS.map((chip) => {
          const isActive = activeThemeId === chip.themeId;
          return (
            <button
              key={chip.id}
              type="button"
              onClick={() => {
                triggerHaptic('light');
                onSelectTheme(chip.themeId);
              }}
              className={`shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[11px] font-extrabold border transition-all active:scale-95 cursor-pointer ${
                isActive
                  ? activeTheme.pillActiveClass
                  : 'bg-white/95 border-[#E6DFD3] text-gray-700 hover:border-[#0F5132]/40 hover:bg-[#FAF8F3]'
              }`}
            >
              <span aria-hidden="true" className="text-xs leading-none">
                {chip.emoji}
              </span>
              <span>{chip.label}</span>
            </button>
          );
        })}
      </div>

      {/* 3. Mobile 1-Tap Value Combo Spotlight (Only on 'all' home view) */}
      {activeThemeId === 'all' && comboPair && (
        <div className="md:hidden rounded-2xl border border-[#DFD3BE] bg-gradient-to-r from-[#FAF6EC] via-white to-[#ECF5EF] p-2.5 shadow-[0_4px_16px_rgba(15,81,50,0.06)] flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex items-center -space-x-2 shrink-0">
              {comboPair.items.map((item) => (
                <div
                  key={item.id}
                  className="w-10 h-10 rounded-xl bg-white border border-[#E6DFD3] p-0.5 shadow-2xs overflow-hidden"
                >
                  <img
                    src={item.imageUrl}
                    alt={item.name}
                    width={40}
                    height={40}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover rounded-lg"
                  />
                </div>
              ))}
            </div>
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1 text-[9.5px] font-black uppercase tracking-wider text-[#0F5132]">
                <span>1-Tap Saver Combo</span>
                <span className="px-1.5 py-0.5 rounded bg-[#0F5132] text-white text-[8.5px]">
                  {comboPair.savingsPct}% OFF
                </span>
              </div>
              <div className="text-[11.5px] font-extrabold text-gray-900 truncate">
                {comboPair.items[0].name.split(' ')[0]} + {comboPair.items[1].name.split(' ')[0]} Pack
              </div>
              <div className="text-[10.5px] font-bold text-gray-600 tabular-nums">
                <span className="text-[#0F5132] font-black">₹{comboPair.totalPrice}</span>{' '}
                <span className="line-through text-gray-400 text-[9.5px]">₹{comboPair.totalMrp}</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('success');
              onAddCombo(comboPair.items);
            }}
            className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-[11px] font-extrabold transition-all active:scale-95 cursor-pointer ${
              comboInCart
                ? 'bg-emerald-100 text-[#0F5132] border border-emerald-300'
                : 'bg-[#0F5132] text-white shadow-xs'
            }`}
          >
            {comboInCart ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Added</span>
              </>
            ) : (
              <>
                <Plus className="w-3.5 h-3.5" />
                <span>Add Both</span>
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
});
