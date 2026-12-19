/**
 * AyurSwift Automated Indian Seasonal & Festival Theme Engine
 * Automatically resolves the active storefront theme by IST (Asia/Kolkata) date,
 * tailored for Bhavnagar / Gujarat & All-India Ayurvedic wellness seasons.
 *
 * Manual override via env:
 *   NEXT_PUBLIC_SEASONAL_THEME = 'auto' | 'christmas' | 'uttarayan' | 'holi' | 'summer' | 'monsoon' | 'navratri' | 'diwali' | 'classic'
 * Legacy flag support:
 *   NEXT_PUBLIC_CHRISTMAS_THEME = 'true' forces 'christmas' if SEASONAL_THEME is unset.
 */

export type SeasonalThemeId =
  | 'christmas'
  | 'uttarayan'
  | 'holi'
  | 'summer'
  | 'monsoon'
  | 'navratri'
  | 'diwali'
  | 'classic';

export interface SeasonalThemeConfig {
  id: SeasonalThemeId;
  label: string;
  welcomeTagline: string;
  heroGlowGradient: string;
  accentColor: string;
  cartLeafPalette: string[];
  cartSparklePalette: string[];
  hasSnowfall: boolean;
  isChristmas: boolean;
}

const VALID_SEASON_IDS = new Set<SeasonalThemeId>([
  'christmas',
  'uttarayan',
  'holi',
  'summer',
  'monsoon',
  'navratri',
  'diwali',
  'classic',
]);

export const SEASONAL_THEMES: Record<SeasonalThemeId, SeasonalThemeConfig> = {
  christmas: {
    id: 'christmas',
    label: 'Winter & Christmas Edition',
    welcomeTagline:
      'Winter Wellness Edition • 100% Authentic Ayurvedic Pharmacy • Same-Day Bhavnagar Delivery',
    heroGlowGradient:
      'radial-gradient(circle at 85% 20%, rgba(18, 114, 62, 0.65) 0%, transparent 55%), linear-gradient(140deg, #172B20 0%, #0F462A 55%, #0D5D35 100%)',
    accentColor: '#B91C1C',
    cartLeafPalette: ['#10B981', '#F59E0B', '#EC4899', '#8B5CF6', '#06B6D4', '#EF4444', '#3B82F6', '#22C55E'],
    cartSparklePalette: ['#FACC15', '#FF6B9D', '#38BDF8', '#A78BFA', '#34D399', '#FB923C', '#FDE047', '#F472B6'],
    hasSnowfall: true,
    isChristmas: true,
  },
  uttarayan: {
    id: 'uttarayan',
    label: 'Uttarayan / Makar Sankranti',
    welcomeTagline:
      'Happy Uttarayan Bhavnagar! • Winter Immunity & Authentic Ayurveda • Same-Day Slot Delivery',
    heroGlowGradient:
      'radial-gradient(circle at 85% 20%, rgba(245, 158, 11, 0.35) 0%, transparent 55%), linear-gradient(140deg, #0D3624 0%, #134E3A 58%, #1C5D40 100%)',
    accentColor: '#D97706',
    cartLeafPalette: ['#F59E0B', '#EF4444', '#10B981', '#3B82F6', '#EC4899', '#EAB308'],
    cartSparklePalette: ['#FDE047', '#FB923C', '#38BDF8', '#F472B6', '#34D399'],
    hasSnowfall: false,
    isChristmas: false,
  },
  holi: {
    id: 'holi',
    label: 'Holi Festival of Colours',
    welcomeTagline:
      'Happy Holi! • Natural Skin & Hair Protection Ayurveda • Same-Day Bhavnagar Delivery',
    heroGlowGradient:
      'radial-gradient(circle at 85% 22%, rgba(236, 72, 153, 0.28) 0%, transparent 55%), linear-gradient(140deg, #0F3A28 0%, #144D36 60%, #1D3E4E 100%)',
    accentColor: '#DB2777',
    cartLeafPalette: ['#EC4899', '#F59E0B', '#8B5CF6', '#06B6D4', '#10B981', '#EF4444'],
    cartSparklePalette: ['#F472B6', '#FACC15', '#A78BFA', '#38BDF8', '#34D399', '#FB7185'],
    hasSnowfall: false,
    isChristmas: false,
  },
  summer: {
    id: 'summer',
    label: 'Cooling Summer Care',
    welcomeTagline:
      'Beat the Gujarat Heat • Cooling Herbs, Hydration & Skin Care • Same-Day Bhavnagar Delivery',
    heroGlowGradient:
      'radial-gradient(circle at 85% 20%, rgba(20, 184, 166, 0.35) 0%, transparent 55%), linear-gradient(140deg, #0A3829 0%, #0F513D 58%, #0E6251 100%)',
    accentColor: '#0D9488',
    cartLeafPalette: ['#14B8A6', '#10B981', '#34D399', '#F59E0B', '#38BDF8'],
    cartSparklePalette: ['#99F6E4', '#FDE68A', '#6EE7B7', '#E0F2FE'],
    hasSnowfall: false,
    isChristmas: false,
  },
  monsoon: {
    id: 'monsoon',
    label: 'Monsoon Immunity Care',
    welcomeTagline:
      'Monsoon Immunity & Cold Care • 100% Authentic Ayurveda • Same-Day Bhavnagar Delivery',
    heroGlowGradient:
      'radial-gradient(circle at 85% 20%, rgba(56, 189, 248, 0.25) 0%, transparent 55%), linear-gradient(140deg, #092E24 0%, #0F473A 58%, #103F4A 100%)',
    accentColor: '#0284C7',
    cartLeafPalette: ['#059669', '#0D9488', '#0284C7', '#10B981', '#38BDF8'],
    cartSparklePalette: ['#BAE6FD', '#A7F3D0', '#FDE68A', '#7DD3FC'],
    hasSnowfall: false,
    isChristmas: false,
  },
  navratri: {
    id: 'navratri',
    label: 'Navratri & Garba Wellness',
    welcomeTagline:
      'Happy Navratri Bhavnagar! • Stamina, Glow & Joint Relief Ayurveda • Same-Day Delivery',
    heroGlowGradient:
      'radial-gradient(circle at 85% 20%, rgba(217, 119, 6, 0.35) 0%, transparent 55%), linear-gradient(140deg, #27122B 0%, #193A2B 55%, #0F4931 100%)',
    accentColor: '#C2410C',
    cartLeafPalette: ['#F59E0B', '#DC2626', '#9333EA', '#10B981', '#EC4899'],
    cartSparklePalette: ['#FACC15', '#FB923C', '#F472B6', '#FDE047'],
    hasSnowfall: false,
    isChristmas: false,
  },
  diwali: {
    id: 'diwali',
    label: 'Diwali Festival of Lights',
    welcomeTagline:
      'Shubh Deepavali! • Royal Ayurvedic Wellness & Festive Gifting • Same-Day Bhavnagar Delivery',
    heroGlowGradient:
      'radial-gradient(circle at 85% 20%, rgba(250, 204, 21, 0.32) 0%, transparent 55%), linear-gradient(140deg, #1B281B 0%, #123E29 55%, #3B290B 100%)',
    accentColor: '#B45309',
    cartLeafPalette: ['#D4AF37', '#F59E0B', '#DC2626', '#10B981', '#F97316'],
    cartSparklePalette: ['#FEF08A', '#FACC15', '#FDBA74', '#FFFBEB'],
    hasSnowfall: false,
    isChristmas: false,
  },
  classic: {
    id: 'classic',
    label: 'Royal Ayurvedic Classic',
    welcomeTagline:
      '100% Authentic Ayurvedic Pharmacy • Same-Day Bhavnagar Delivery • Free AI Remedy Guide',
    heroGlowGradient:
      'linear-gradient(135deg, #093220 0%, #0F452D 55%, #0A3824 100%)',
    accentColor: '#0C831F',
    cartLeafPalette: ['#1B4D3E', '#2D6A4F', '#52796F', '#84A98C'],
    cartSparklePalette: ['#D4AF37', '#F3E5AB', '#E8C868', '#FFF8DC'],
    hasSnowfall: false,
    isChristmas: false,
  },
};

function getIstMonthDay(now: Date = new Date()): { month: number; day: number } {
  // Convert to IST (+05:30) deterministically on both server and client
  const istMs = now.getTime() + 5.5 * 60 * 60 * 1000;
  const d = new Date(istMs);
  return { month: d.getUTCMonth() + 1, day: d.getUTCDate() };
}

/** Auto-resolves active Indian seasonal theme strictly from IST date */
export function resolveAutoSeasonByDate(now: Date = new Date()): SeasonalThemeId {
  const { month, day } = getIstMonthDay(now);
  const md = month * 100 + day; // e.g., Dec 19 => 1219, Jan 14 => 114

  if (md >= 1210 || md <= 105) return 'christmas'; // Dec 10 – Jan 5
  if (md >= 106 && md <= 120) return 'uttarayan';  // Jan 6 – Jan 20 (Gujarat Uttarayan)
  if (md >= 301 && md <= 320) return 'holi';       // Mar 1 – Mar 20
  if (md >= 401 && md <= 615) return 'summer';     // Apr 1 – Jun 15
  if (md >= 616 && md <= 915) return 'monsoon';    // Jun 16 – Sep 15
  if (md >= 925 && md <= 1020) return 'navratri';  // Sep 25 – Oct 20 (Gujarat Navratri)
  if (md >= 1021 && md <= 1115) return 'diwali';   // Oct 21 – Nov 15
  return 'classic';
}

export function getActiveSeasonalTheme(now?: Date): SeasonalThemeConfig {
  const explicit = (process.env.NEXT_PUBLIC_SEASONAL_THEME || '').trim().toLowerCase();
  if (explicit && explicit !== 'auto' && VALID_SEASON_IDS.has(explicit as SeasonalThemeId)) {
    return SEASONAL_THEMES[explicit as SeasonalThemeId];
  }

  const legacyXmas = (process.env.NEXT_PUBLIC_CHRISTMAS_THEME || '').trim().toLowerCase();
  if (legacyXmas === 'false') {
    const autoId = resolveAutoSeasonByDate(now);
    return SEASONAL_THEMES[autoId === 'christmas' ? 'classic' : autoId];
  }
  if (legacyXmas === 'true' && !explicit) {
    // Allow automatic transitions after Jan 5 if NEXT_PUBLIC_SEASONAL_THEME is 'auto'
    // While in Dec 10–Jan 5, auto ALSO returns 'christmas'.
    const autoId = resolveAutoSeasonByDate(now);
    if (autoId === 'christmas') return SEASONAL_THEMES.christmas;
    return SEASONAL_THEMES.christmas;
  }

  return SEASONAL_THEMES[resolveAutoSeasonByDate(now)];
}
