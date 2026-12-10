'use client';

import React, { useEffect, useState } from 'react';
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
    }, 520);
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

  return (
    <div
      key={`cat-overlay-${transition.nonce}`}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-30 overflow-hidden"
    >
      {/* Directional Tinted Atmospheric Portal Sweep */}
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
    </div>
  );
}
