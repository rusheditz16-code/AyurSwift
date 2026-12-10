'use client';

import React, { useEffect, useState } from 'react';
import { LayoutGrid, Snowflake, Sparkles, Flame, Leaf, Tag } from 'lucide-react';
import type { StoreThemeConfig } from '@/lib/storeThemes';

export type CategoryTransitionDirection = 'left' | 'right' | 'zoom';

export interface CategoryTransitionState {
  nonce: number;
  direction: CategoryTransitionDirection;
  label: string;
  count: number;
  accentHex: string;
  glowRgba: string;
  motif: StoreThemeConfig['motif'];
}

interface CategoryTransitionOverlayProps {
  transition: CategoryTransitionState;
}

/**
 * Ultra-lightweight, 100% GPU-composited category switch portal & floating pill.
 * Never renders on initial Home Page load (requires nonce > 0).
 * Auto-clears cleanly from the DOM after ~1.25s so idle memory/layer overhead is zero.
 */
export function CategoryTransitionOverlay({ transition }: CategoryTransitionOverlayProps) {
  const [dismissedNonce, setDismissedNonce] = useState(0);

  useEffect(() => {
    if (transition.nonce <= 0) return;
    const hideTimer = window.setTimeout(() => {
      setDismissedNonce(transition.nonce);
    }, 1250);
    return () => {
      window.clearTimeout(hideTimer);
    };
  }, [transition.nonce]);

  if (transition.nonce <= 0 || dismissedNonce === transition.nonce) {
    return null;
  }

  const portalCls =
    transition.direction === 'right'
      ? 'animate-cat-portal-right'
      : transition.direction === 'left'
      ? 'animate-cat-portal-left'
      : 'animate-cat-portal-zoom';

  const IconComp =
    transition.motif === 'snow'
      ? Snowflake
      : transition.motif === 'blossom'
      ? Sparkles
      : transition.motif === 'warmth'
      ? Flame
      : transition.motif === 'mint'
      ? Leaf
      : transition.motif === 'festive'
      ? Tag
      : LayoutGrid;

  return (
    <div
      key={`cat-overlay-${transition.nonce}`}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-40 overflow-hidden"
    >
      {/* 1. Directional Tinted Atmospheric Portal Sweep */}
      <div
        className={`absolute -inset-x-10 top-0 h-[44vh] max-h-[360px] ${portalCls}`}
        style={{
          background: `radial-gradient(ellipse 75% 65% at ${
            transition.direction === 'right'
              ? '75% 0%'
              : transition.direction === 'left'
              ? '25% 0%'
              : '50% 0%'
          }, ${transition.glowRgba} 0%, transparent 72%)`,
        }}
      />

      {/* 2. Floating Kinetic Category Switch Pill */}
      {transition.label && (
        <div
          className="fixed left-1/2 top-[118px] sm:top-[112px] animate-cat-switch-toast"
          style={{ willChange: 'transform, opacity' }}
        >
          <div
            className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/95 backdrop-blur-md shadow-[0_12px_30px_-10px_rgba(0,0,0,0.22)] border"
            style={{ borderColor: `${transition.accentHex}40` }}
          >
            <span
              className="w-5 h-5 rounded-full flex items-center justify-center text-white shrink-0 shadow-2xs"
              style={{ backgroundColor: transition.accentHex }}
            >
              <IconComp className="w-3 h-3" />
            </span>
            <span className="text-xs font-extrabold tracking-tight text-gray-900 whitespace-nowrap">
              {transition.label}
            </span>
            {transition.count > 0 && (
              <span
                className="text-[10px] font-black px-1.5 py-0.5 rounded-full tabular-nums whitespace-nowrap"
                style={{
                  backgroundColor: `${transition.accentHex}16`,
                  color: transition.accentHex,
                }}
              >
                {transition.count}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
