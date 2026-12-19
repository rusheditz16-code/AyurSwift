'use client';

import { useEffect, useState } from 'react';
import {
  getActiveSeasonalTheme,
  type SeasonalThemeConfig,
} from '@/lib/seasonalThemeEngine';

/**
 * Live Runtime Seasonal Theme Hook
 * - Evaluates deterministically on initial render (matching SSR to avoid hydration mismatch)
 * - Immediately applies `?season=<id>` URL preview on mount if present
 * - Auto-rechecks every 15 minutes so midnight IST festival transitions happen live without redeploy!
 */
export function useSeasonalTheme(): SeasonalThemeConfig {
  const [theme, setTheme] = useState<SeasonalThemeConfig>(() =>
    getActiveSeasonalTheme(new Date(), null)
  );

  useEffect(() => {
    const sync = () => {
      const next = getActiveSeasonalTheme(new Date());
      setTheme((prev) => (prev.id === next.id ? prev : next));
    };
    const initTimer = window.setTimeout(sync, 0);
    const interval = window.setInterval(sync, 15 * 60 * 1000);
    return () => {
      window.clearTimeout(initTimer);
      window.clearInterval(interval);
    };
  }, []);

  return theme;
}
