'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Leaf, RefreshCw } from 'lucide-react';

interface PullToRefreshProps {
  onRefresh: () => Promise<void> | void;
}

const MAX_PULL = 84;
const TRIGGER_PULL = 58;

export function PullToRefresh({ onRefresh }: PullToRefreshProps) {
  const [pullDistance, setPullDistance] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const startYRef = useRef<number | null>(null);
  const pullRef = useRef(0);
  const refreshingRef = useRef(false);

  useEffect(() => {
    const onTouchStart = (e: TouchEvent) => {
      if (refreshingRef.current || window.scrollY > 2 || e.touches.length !== 1) return;
      startYRef.current = e.touches[0].clientY;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (startYRef.current === null || refreshingRef.current) return;
      if (window.scrollY > 2) {
        startYRef.current = null;
        if (pullRef.current > 0) {
          pullRef.current = 0;
          setPullDistance(0);
        }
        return;
      }
      const delta = e.touches[0].clientY - startYRef.current;
      if (delta > 8) {
        const damped = Math.min(MAX_PULL, Math.round((delta - 8) * 0.45));
        pullRef.current = damped;
        setPullDistance(damped);
      }
    };

    const onTouchEnd = () => {
      if (startYRef.current === null) return;
      startYRef.current = null;
      const pulled = pullRef.current;
      if (pulled >= TRIGGER_PULL && !refreshingRef.current) {
        refreshingRef.current = true;
        setIsRefreshing(true);
        setPullDistance(52);
        Promise.resolve(onRefresh())
          .catch(() => {})
          .finally(() => {
            window.setTimeout(() => {
              refreshingRef.current = false;
              pullRef.current = 0;
              setIsRefreshing(false);
              setPullDistance(0);
            }, 450);
          });
      } else {
        pullRef.current = 0;
        setPullDistance(0);
      }
    };

    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
    };
  }, [onRefresh]);

  if (pullDistance <= 0 && !isRefreshing) return null;

  const ready = pullDistance >= TRIGGER_PULL;

  return (
    <div
      aria-live="polite"
      className="md:hidden fixed top-16 left-0 right-0 z-50 flex justify-center pointer-events-none transition-transform duration-150"
      style={{ transform: `translateY(${Math.max(0, pullDistance - 18)}px)` }}
    >
      <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#0F5132]/95 text-[#FAF8F4] border border-[#C9A25B]/50 shadow-lg backdrop-blur-md text-[11px] font-extrabold tracking-wide">
        {isRefreshing ? (
          <RefreshCw className="w-3.5 h-3.5 text-[#F5DFA8] animate-spin" />
        ) : (
          <Leaf
            className="w-3.5 h-3.5 text-[#F5DFA8] transition-transform duration-150"
            style={{ transform: `rotate(${Math.min(180, pullDistance * 2.5)}deg)` }}
          />
        )}
        <span>
          {isRefreshing
            ? 'Refreshing live stock…'
            : ready
            ? 'Release to refresh'
            : 'Pull to refresh'}
        </span>
      </div>
    </div>
  );
}
