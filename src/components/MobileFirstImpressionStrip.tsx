'use client';

import React from 'react';
import { Sparkles } from 'lucide-react';
import { StoreThemeConfig, StoreThemeId } from '@/lib/storeThemes';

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
  onSelectTheme: (id: StoreThemeId) => void;
}

export const MobileFirstImpressionStrip = React.memo(function MobileFirstImpressionStrip({
  activeTheme,
  activeThemeId,
  onSelectTheme,
}: MobileFirstImpressionStripProps) {
  return (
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
            onClick={() => onSelectTheme(chip.themeId)}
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
  );
});
