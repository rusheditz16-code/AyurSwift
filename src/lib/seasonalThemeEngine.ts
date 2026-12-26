/**
 * AyurSwift Automated Indian & Gujarat Seasonal Engine (13 Seasons — Zero-Redeploy Auto-Switch)
 *
 * Automatically resolves the active storefront theme at runtime from the live IST (Asia/Kolkata)
 * calendar, covering every major Gujarat/India festival & Ayurvedic Ritu (weather season):
 *   1. christmas       (Dec 10 – Jan 5)   — Winter Christmas & New Year
 *   2. uttarayan       (Jan 6 – Jan 20)   — Uttarayan / Makar Sankranti (Gujarat Kite Festival)
 *   3. republic        (Jan 21 – Jan 28)  — Republic Day Wellness Pride
 *   4. shivratri       (Feb 10 – Feb 22)  — Maha Shivratri Sacred Ayurveda
 *   5. holi            (Mar 1 – Mar 20)   — Holi / Dhuleti Festival of Colours
 *   6. summer          (Apr 1 – Jun 15)   — Grishma (Gujarat Cooling Summer Care)
 *   7. monsoon         (Jun 16 – Aug 9)   — Varsha (Monsoon Immunity & Cold Care)
 *   8. independence    (Aug 10 – Aug 22)  — Independence Day & Raksha Bandhan
 *   9. janmashtami     (Aug 23 – Sep 5)   — Janmashtami (Huge in Saurashtra / Bhavnagar)
 *  10. ganesh          (Sep 6 – Sep 20)   — Ganesh Chaturthi Festive Wellness
 *  11. navratri        (Sep 25 – Oct 20)  — Navratri & Garba Energy (Gujarat)
 *  12. diwali          (Oct 21 – Nov 15)  — Diwali & Gujarati New Year (Bestu Varas)
 *  13. winter_wellness (Nov 16 – Dec 9)   — Hemant Ritu (Early Winter Joint & Immunity Care)
 *   + classic          (Remaining transitional dates)
 *
 * Live Preview / Override Priority:
 *   1. URL query param `?season=<id>` (client-side live testing of any season!)
 *   2. `NEXT_PUBLIC_SEASONAL_THEME` env var (`auto` or any specific season id)
 *   3. Automatic IST date calendar (zero redeploy needed when dates change!)
 */

export type SeasonalThemeId =
  | 'christmas'
  | 'uttarayan'
  | 'republic'
  | 'shivratri'
  | 'holi'
  | 'summer'
  | 'monsoon'
  | 'independence'
  | 'janmashtami'
  | 'ganesh'
  | 'navratri'
  | 'diwali'
  | 'winter_wellness'
  | 'classic';

export interface SeasonalThemeConfig {
  id: SeasonalThemeId;
  label: string;
  dateWindow: string;
  welcomeTagline: string;
  heroGlowGradient: string;
  accentColor: string;
  headerRibbonGradient?: string;
  cartLeafPalette: string[];
  cartSparklePalette: string[];
  hasSnowfall: boolean;
  isChristmas: boolean;
}

const VALID_SEASON_IDS = new Set<SeasonalThemeId>([
  'christmas',
  'uttarayan',
  'republic',
  'shivratri',
  'holi',
  'summer',
  'monsoon',
  'independence',
  'janmashtami',
  'ganesh',
  'navratri',
  'diwali',
  'winter_wellness',
  'classic',
]);

export const SEASONAL_THEMES: Record<SeasonalThemeId, SeasonalThemeConfig> = {
  christmas: {
    id: 'christmas',
    label: 'Winter & Christmas Edition',
    dateWindow: 'Dec 10 – Dec 25',
    welcomeTagline:
      'Winter & Christmas Edition • 100% Authentic Ayurvedic Pharmacy • Same-Day Bhavnagar Delivery',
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
    label: 'Kite Festival Edition',
    dateWindow: 'Dec 26 – Jan 14',
    welcomeTagline:
      'Happy Uttarayan Bhavnagar! • Kite Festival Ayurvedic Specials • Same-Day Delivery',
    heroGlowGradient:
      'radial-gradient(circle at 85% 25%, rgba(245, 158, 11, 0.35) 0%, transparent 55%), linear-gradient(135deg, #0A342B 0%, #10463B 55%, #165148 100%)',
    accentColor: '#C89B3B',
    headerRibbonGradient: 'linear-gradient(90deg, #F59E0B 0%, #D4AF37 50%, #0F5132 100%)',
    cartLeafPalette: ['#F59E0B', '#EC4899', '#10B981', '#06B6D4', '#EAB308', '#D4AF37'],
    cartSparklePalette: ['#FDE047', '#FB923C', '#F472B6', '#38BDF8', '#34D399'],
    hasSnowfall: false,
    isChristmas: false,
  },
  republic: {
    id: 'republic',
    label: 'Republic Day — Swadeshi Ayurveda',
    dateWindow: 'Jan 21 – Jan 28',
    welcomeTagline:
      'Happy Republic Day! • 100% Swadeshi Authentic Indian Ayurveda • Same-Day Bhavnagar Delivery',
    heroGlowGradient:
      'radial-gradient(circle at 86% 20%, rgba(249, 115, 22, 0.28) 0%, transparent 55%), linear-gradient(140deg, #0A3322 0%, #0E472F 58%, #103A44 100%)',
    accentColor: '#EA580C',
    headerRibbonGradient: 'linear-gradient(90deg, #FF9933 0%, #FFFFFF 50%, #138808 100%)',
    cartLeafPalette: ['#FF9933', '#138808', '#1D4ED8', '#10B981', '#F59E0B'],
    cartSparklePalette: ['#FDBA74', '#FFFFFF', '#86EFAC', '#93C5FD'],
    hasSnowfall: false,
    isChristmas: false,
  },
  shivratri: {
    id: 'shivratri',
    label: 'Maha Shivratri Sacred Wellness',
    dateWindow: 'Feb 10 – Feb 22',
    welcomeTagline:
      'Har Har Mahadev! • Pure Herbal & Sattvic Ayurvedic Essentials • Same-Day Bhavnagar Delivery',
    heroGlowGradient:
      'radial-gradient(circle at 84% 20%, rgba(148, 163, 184, 0.28) 0%, transparent 55%), linear-gradient(140deg, #0D1F2D 0%, #12363A 55%, #0F4733 100%)',
    accentColor: '#6366F1',
    headerRibbonGradient: 'linear-gradient(90deg, #1E293B 0%, #D4AF37 50%, #1E293B 100%)',
    cartLeafPalette: ['#6366F1', '#D4AF37', '#10B981', '#94A3B8', '#38BDF8'],
    cartSparklePalette: ['#E2E8F0', '#FDE68A', '#C7D2FE', '#FFFFFF'],
    hasSnowfall: false,
    isChristmas: false,
  },
  holi: {
    id: 'holi',
    label: 'Holi — Festival of Colours',
    dateWindow: 'Mar 1 – Mar 20',
    welcomeTagline:
      'Happy Holi! • Natural Pre & Post-Holi Skin & Hair Protection • Same-Day Bhavnagar Delivery',
    heroGlowGradient:
      'radial-gradient(circle at 85% 22%, rgba(236, 72, 153, 0.30) 0%, transparent 55%), linear-gradient(140deg, #0F3A28 0%, #144D36 60%, #1E3A54 100%)',
    accentColor: '#DB2777',
    headerRibbonGradient: 'linear-gradient(90deg, #EC4899 0%, #FACC15 35%, #22C55E 68%, #06B6D4 100%)',
    cartLeafPalette: ['#EC4899', '#F59E0B', '#8B5CF6', '#06B6D4', '#10B981', '#EF4444'],
    cartSparklePalette: ['#F472B6', '#FACC15', '#A78BFA', '#38BDF8', '#34D399', '#FB7185'],
    hasSnowfall: false,
    isChristmas: false,
  },
  summer: {
    id: 'summer',
    label: 'Grishma — Gujarat Summer Cooling',
    dateWindow: 'Apr 1 – Jun 15',
    welcomeTagline:
      'Beat the Gujarat Heat • Cooling Churnas, Glucose, Aloe & Skin Care • Same-Day Delivery',
    heroGlowGradient:
      'radial-gradient(circle at 85% 20%, rgba(20, 184, 166, 0.36) 0%, transparent 55%), linear-gradient(140deg, #0A3829 0%, #0F513D 58%, #0E6251 100%)',
    accentColor: '#0D9488',
    headerRibbonGradient: 'linear-gradient(90deg, #0D9488 0%, #FDE047 50%, #0D9488 100%)',
    cartLeafPalette: ['#14B8A6', '#10B981', '#34D399', '#F59E0B', '#38BDF8'],
    cartSparklePalette: ['#99F6E4', '#FDE68A', '#6EE7B7', '#E0F2FE'],
    hasSnowfall: false,
    isChristmas: false,
  },
  monsoon: {
    id: 'monsoon',
    label: 'Varsha — Monsoon Immunity Care',
    dateWindow: 'Jun 16 – Aug 9',
    welcomeTagline:
      'Monsoon Immunity, Cold & Digestion Care • 100% Authentic Ayurveda • Same-Day Delivery',
    heroGlowGradient:
      'radial-gradient(circle at 85% 20%, rgba(56, 189, 248, 0.28) 0%, transparent 55%), linear-gradient(140deg, #092E24 0%, #0F473A 58%, #103F4A 100%)',
    accentColor: '#0284C7',
    headerRibbonGradient: 'linear-gradient(90deg, #059669 0%, #38BDF8 50%, #059669 100%)',
    cartLeafPalette: ['#059669', '#0D9488', '#0284C7', '#10B981', '#38BDF8'],
    cartSparklePalette: ['#BAE6FD', '#A7F3D0', '#FDE68A', '#7DD3FC'],
    hasSnowfall: false,
    isChristmas: false,
  },
  independence: {
    id: 'independence',
    label: 'Independence Day & Raksha Bandhan',
    dateWindow: 'Aug 10 – Aug 22',
    welcomeTagline:
      'Happy Independence Day & Raksha Bandhan! • Gift Pure Wellness to Family • Same-Day Delivery',
    heroGlowGradient:
      'radial-gradient(circle at 85% 20%, rgba(251, 146, 60, 0.30) 0%, transparent 55%), linear-gradient(140deg, #0A3422 0%, #104930 58%, #183E35 100%)',
    accentColor: '#EA580C',
    headerRibbonGradient: 'linear-gradient(90deg, #FF9933 0%, #FFFFFF 50%, #138808 100%)',
    cartLeafPalette: ['#FF9933', '#138808', '#E11D48', '#D4AF37', '#10B981'],
    cartSparklePalette: ['#FDBA74', '#FFFFFF', '#86EFAC', '#FDE047'],
    hasSnowfall: false,
    isChristmas: false,
  },
  janmashtami: {
    id: 'janmashtami',
    label: 'Janmashtami — Saurashtra Festive',
    dateWindow: 'Aug 23 – Sep 5',
    welcomeTagline:
      'Jai Shri Krishna! • Pure Authentic Ayurveda for Bhavnagar & Saurashtra • Same-Day Delivery',
    heroGlowGradient:
      'radial-gradient(circle at 84% 22%, rgba(20, 184, 166, 0.35) 0%, transparent 55%), linear-gradient(140deg, #0C2538 0%, #0F424A 54%, #104C36 100%)',
    accentColor: '#0E7490',
    headerRibbonGradient: 'linear-gradient(90deg, #0E7490 0%, #FACC15 50%, #10B981 100%)',
    cartLeafPalette: ['#0E7490', '#10B981', '#D4AF37', '#2563EB', '#14B8A6'],
    cartSparklePalette: ['#FDE047', '#5EEAD4', '#93C5FD', '#FEF08A'],
    hasSnowfall: false,
    isChristmas: false,
  },
  ganesh: {
    id: 'ganesh',
    label: 'Ganesh Chaturthi Wellness',
    dateWindow: 'Sep 6 – Sep 20',
    welcomeTagline:
      'Ganpati Bappa Morya! • Pure Herbal & Festive Digestion Care • Same-Day Bhavnagar Delivery',
    heroGlowGradient:
      'radial-gradient(circle at 85% 22%, rgba(234, 88, 12, 0.32) 0%, transparent 55%), linear-gradient(140deg, #1E2C1B 0%, #14462D 55%, #3B2810 100%)',
    accentColor: '#EA580C',
    headerRibbonGradient: 'linear-gradient(90deg, #DC2626 0%, #F59E0B 50%, #DC2626 100%)',
    cartLeafPalette: ['#EA580C', '#F59E0B', '#DC2626', '#10B981', '#D4AF37'],
    cartSparklePalette: ['#FDBA74', '#FDE047', '#FCA5A5', '#FEF08A'],
    hasSnowfall: false,
    isChristmas: false,
  },
  navratri: {
    id: 'navratri',
    label: 'Navratri & Garba Energy',
    dateWindow: 'Sep 25 – Oct 20',
    welcomeTagline:
      'Happy Navratri Bhavnagar! • Garba Stamina, Skin Glow & Joint Pain Relief • Same-Day Delivery',
    heroGlowGradient:
      'radial-gradient(circle at 85% 20%, rgba(217, 119, 6, 0.36) 0%, transparent 55%), linear-gradient(140deg, #27122B 0%, #193A2B 55%, #0F4931 100%)',
    accentColor: '#C2410C',
    headerRibbonGradient: 'linear-gradient(90deg, #B91C1C 0%, #FACC15 50%, #9333EA 100%)',
    cartLeafPalette: ['#F59E0B', '#DC2626', '#9333EA', '#10B981', '#EC4899'],
    cartSparklePalette: ['#FACC15', '#FB923C', '#F472B6', '#FDE047'],
    hasSnowfall: false,
    isChristmas: false,
  },
  diwali: {
    id: 'diwali',
    label: 'Diwali & Bestu Varas (New Year)',
    dateWindow: 'Oct 21 – Nov 15',
    welcomeTagline:
      'Shubh Deepavali & Saal Mubarak! • Royal Ayurvedic Wellness & Gifting • Same-Day Delivery',
    heroGlowGradient:
      'radial-gradient(circle at 85% 20%, rgba(250, 204, 21, 0.34) 0%, transparent 55%), linear-gradient(140deg, #1B281B 0%, #123E29 55%, #3B290B 100%)',
    accentColor: '#B45309',
    headerRibbonGradient: 'linear-gradient(90deg, #B45309 0%, #FACC15 50%, #B45309 100%)',
    cartLeafPalette: ['#D4AF37', '#F59E0B', '#DC2626', '#10B981', '#F97316'],
    cartSparklePalette: ['#FEF08A', '#FACC15', '#FDBA74', '#FFFBEB'],
    hasSnowfall: false,
    isChristmas: false,
  },
  winter_wellness: {
    id: 'winter_wellness',
    label: 'Hemant Ritu — Early Winter Care',
    dateWindow: 'Nov 16 – Dec 9',
    welcomeTagline:
      'Winter Immunity, Cough & Joint Pain Relief • 100% Authentic Ayurveda • Same-Day Delivery',
    heroGlowGradient:
      'radial-gradient(circle at 85% 22%, rgba(212, 175, 55, 0.25) 0%, transparent 55%), linear-gradient(140deg, #0A2E20 0%, #114531 58%, #133B36 100%)',
    accentColor: '#134E3A',
    headerRibbonGradient: 'linear-gradient(90deg, #0F452D 0%, #D4AF37 50%, #0F452D 100%)',
    cartLeafPalette: ['#1B4D3E', '#2D6A4F', '#D4AF37', '#52796F', '#84A98C'],
    cartSparklePalette: ['#D4AF37', '#F3E5AB', '#E8C868', '#FFF8DC'],
    hasSnowfall: false,
    isChristmas: false,
  },
  classic: {
    id: 'classic',
    label: 'Royal Ayurvedic Classic',
    dateWindow: 'Transitional Dates',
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
  const istMs = now.getTime() + 5.5 * 60 * 60 * 1000;
  const d = new Date(istMs);
  return { month: d.getUTCMonth() + 1, day: d.getUTCDate() };
}

/** Auto-resolves active Indian/Gujarat seasonal theme strictly from live IST date */
export function resolveAutoSeasonByDate(now: Date = new Date()): SeasonalThemeId {
  const { month, day } = getIstMonthDay(now);
  const md = month * 100 + day;

  if (md >= 1210 && md <= 1225) return 'christmas';      // Dec 10 – Dec 25 (auto-returns Christmas 2027)
  if (md >= 1226 || md <= 114) return 'uttarayan';       // Dec 26 – Jan 14 (Kite Festival / Uttarayan)
  if (md >= 115 && md <= 120) return 'winter_wellness';  // Jan 15 – Jan 20 (Winter Wellness)
  if (md >= 121 && md <= 128) return 'republic';        // Jan 21 – Jan 28
  if (md >= 210 && md <= 222) return 'shivratri';       // Feb 10 – Feb 22
  if (md >= 301 && md <= 320) return 'holi';            // Mar 1 – Mar 20
  if (md >= 401 && md <= 615) return 'summer';          // Apr 1 – Jun 15
  if (md >= 616 && md <= 809) return 'monsoon';         // Jun 16 – Aug 9
  if (md >= 810 && md <= 822) return 'independence';    // Aug 10 – Aug 22
  if (md >= 823 && md <= 905) return 'janmashtami';     // Aug 23 – Sep 5
  if (md >= 906 && md <= 920) return 'ganesh';          // Sep 6 – Sep 20
  if (md >= 925 && md <= 1020) return 'navratri';       // Sep 25 – Oct 20
  if (md >= 1021 && md <= 1115) return 'diwali';        // Oct 21 – Nov 15
  if (md >= 1116 && md <= 1209) return 'winter_wellness'; // Nov 16 – Dec 9
  return 'classic';
}

/** Resolves active seasonal theme with optional client `?season=<id>` preview & env override */
export function getActiveSeasonalTheme(now?: Date, urlSeasonOverride?: string | null): SeasonalThemeConfig {
  const cleanOverride = (urlSeasonOverride || '').trim().toLowerCase();
  if (cleanOverride && VALID_SEASON_IDS.has(cleanOverride as SeasonalThemeId)) {
    return SEASONAL_THEMES[cleanOverride as SeasonalThemeId];
  }

  // On client side, check `?season=<id>` for instant live testing without redeploys
  if (typeof window !== 'undefined' && urlSeasonOverride === undefined) {
    try {
      const param = new URLSearchParams(window.location.search).get('season')?.trim().toLowerCase();
      if (param && VALID_SEASON_IDS.has(param as SeasonalThemeId)) {
        return SEASONAL_THEMES[param as SeasonalThemeId];
      }
    } catch {
      // ignore URL parsing errors
    }
  }

  const explicit = (process.env.NEXT_PUBLIC_SEASONAL_THEME || '').trim().toLowerCase();
  if (explicit && explicit !== 'auto' && VALID_SEASON_IDS.has(explicit as SeasonalThemeId)) {
    return SEASONAL_THEMES[explicit as SeasonalThemeId];
  }

  const legacyXmas = (process.env.NEXT_PUBLIC_CHRISTMAS_THEME || '').trim().toLowerCase();
  if (legacyXmas === 'false') {
    const autoId = resolveAutoSeasonByDate(now);
    return SEASONAL_THEMES[autoId === 'christmas' ? 'classic' : autoId];
  }

  return SEASONAL_THEMES[resolveAutoSeasonByDate(now)];
}
