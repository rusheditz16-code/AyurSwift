import { Product } from '@/types';

export type StoreThemeId =
  | 'all'
  | 'skin'
  | 'grooming'
  | 'vitamins'
  | 'winter'
  | 'pain'
  | 'digestion'
  | 'deals';

export interface StoreThemeConfig {
  id: StoreThemeId;
  tabLabel: string;
  eyebrow: string;
  headline: string;
  subheadline: string;
  isDarkHeader: boolean;
  headerBgClass: string;
  headerBorderClass: string;
  navStripBgClass: string;
  activeTabBarClass: string;
  activeTabTextClass: string;
  inactiveTabTextClass: string;
  pageBgClass: string;
  stageBgClass: string;
  stageBorderClass: string;
  stageTitleClass: string;
  stageEyebrowClass: string;
  stageSubtextClass: string;
  tileBgClass: string;
  tileBorderClass: string;
  tileTextClass: string;
  tilePriceClass: string;
  accentBadgeClass: string;
  // Full-page section & card tokens
  sectionBgClass: string;
  sectionBorderClass: string;
  cardAccentClass: string;
  pillActiveClass: string;
  ctaBtnClass: string;
  addBtnClass: string;
  brandTextClass: string;
  navBottomBgClass: string;
  navBottomActiveClass: string;
  motif: 'leaves' | 'snow' | 'blossom' | 'warmth' | 'mint' | 'festive';
}

export const STORE_THEMES: StoreThemeConfig[] = [
  {
    id: 'all',
    tabLabel: 'All',
    eyebrow: 'AYURSWIFT BOTANICAL LUXE',
    headline: 'Authentic Ayurvedic Wellness',
    subheadline: '100% genuine sealed stock delivered across Bhavnagar & Gujarat',
    isDarkHeader: false,
    headerBgClass: 'bg-gradient-to-b from-[#E3F3E8]/95 via-[#F3EFE6]/95 to-[#FAF8F4]/95',
    headerBorderClass: 'border-[#CFE3D5]',
    navStripBgClass: 'bg-gradient-to-r from-[#EAF5EE]/90 via-[#F4EFE5]/90 to-[#EAF5EE]/90 border-[#D5E5DA]',
    activeTabBarClass: 'bg-[#0C831F]',
    activeTabTextClass: 'text-[#0B3B24]',
    inactiveTabTextClass: 'text-[#4B554E] hover:text-[#0B3B24]',
    pageBgClass: 'bg-gradient-to-b from-[#EEF7F1] via-[#FAF8F4] to-[#FAF8F4]',
    stageBgClass: 'bg-gradient-to-br from-[#0B291C] via-[#123D2A] to-[#1A5238]',
    stageBorderClass: 'border-[#256B49]',
    stageTitleClass: 'text-[#FAF8F4]',
    stageEyebrowClass: 'text-[#0C831F]',
    stageSubtextClass: 'text-[#5C5346]',
    tileBgClass: 'bg-white',
    tileBorderClass: 'border-[#DCE8DF]',
    tileTextClass: 'text-[#181B18]',
    tilePriceClass: 'text-[#0C831F]',
    accentBadgeClass: 'bg-[#0C831F] text-white',
    sectionBgClass: 'bg-gradient-to-r from-[#EAF7EE] via-white to-[#F7F3EA]',
    sectionBorderClass: 'border-[#CBE4D2]',
    cardAccentClass: 'border-[#DCE7DF] hover:border-[#0C831F]/55',
    pillActiveClass: 'bg-[#ECFDF3] border-[#0C831F] ring-2 ring-[#0C831F]/20 text-[#0A5C16]',
    ctaBtnClass: 'bg-[#0C831F] hover:bg-[#096B19] text-white border-[#096B19]',
    addBtnClass: 'bg-[#F2FBF4] hover:bg-[#0C831F] text-[#0C831F] hover:text-white border-[#0C831F]/45 hover:border-[#0C831F]',
    brandTextClass: 'text-[#0F766E]',
    navBottomBgClass: 'bg-[#FAF8F4]/95 border-[#DCE7DF]',
    navBottomActiveClass: 'text-[#0C831F]',
    motif: 'leaves',
  },
  {
    id: 'winter',
    tabLabel: 'Cold & Flu',
    eyebrow: 'SEASONAL IMMUNITY ZONE',
    headline: 'Get Ready for Cold & Cough',
    subheadline: 'Ayurvedic syrups, herbal inhalers & soothing immunity boosters',
    isDarkHeader: false,
    headerBgClass: 'bg-gradient-to-b from-[#BFE4FC] via-[#D8F0FE] to-[#EAF7FF]',
    headerBorderClass: 'border-[#9AD3F8]',
    navStripBgClass: 'bg-[#D6EEFE]/85 border-[#A6D9F9]',
    activeTabBarClass: 'bg-[#0369A1]',
    activeTabTextClass: 'text-[#0C4A6E]',
    inactiveTabTextClass: 'text-[#1E5678] hover:text-[#0C4A6E]',
    pageBgClass: 'bg-gradient-to-b from-[#E6F4FE] via-[#F4FAFF] to-[#FAF8F4]',
    stageBgClass: 'bg-gradient-to-b from-[#C4E6FE] via-[#DFF2FF] to-[#F2FAFF]',
    stageBorderClass: 'border-[#9AD3F8]',
    stageTitleClass: 'text-[#0C4A6E]',
    stageEyebrowClass: 'text-[#0369A1]',
    stageSubtextClass: 'text-[#1E5678]',
    tileBgClass: 'bg-white/95',
    tileBorderClass: 'border-[#BAE6FD]',
    tileTextClass: 'text-[#0F2940]',
    tilePriceClass: 'text-[#0369A1]',
    accentBadgeClass: 'bg-[#0284C7] text-white',
    sectionBgClass: 'bg-gradient-to-r from-[#E0F2FE] via-white to-[#F0F9FF]',
    sectionBorderClass: 'border-[#BAE6FD]',
    cardAccentClass: 'border-[#BAE6FD] hover:border-[#0284C7]/60',
    pillActiveClass: 'bg-[#E0F2FE] border-[#0284C7] ring-2 ring-[#0284C7]/20 text-[#0C4A6E]',
    ctaBtnClass: 'bg-[#0284C7] hover:bg-[#0369A1] text-white border-[#0369A1]',
    addBtnClass: 'bg-[#F0F9FF] hover:bg-[#0284C7] text-[#0369A1] hover:text-white border-[#0284C7]/45 hover:border-[#0284C7]',
    brandTextClass: 'text-[#0369A1]',
    navBottomBgClass: 'bg-[#F0F9FF]/95 border-[#BAE6FD]',
    navBottomActiveClass: 'text-[#0284C7]',
    motif: 'snow',
  },
  {
    id: 'skin',
    tabLabel: 'Skin & Hair',
    eyebrow: 'BOTANICAL GLOW ZONE',
    headline: 'Herbal Skin & Hair Care',
    subheadline: 'Haldi, Chandan, Neem, Charcoal, Rose Water & Shikakai essentials',
    isDarkHeader: false,
    headerBgClass: 'bg-gradient-to-b from-[#FFDCE6] via-[#FFEAF0] to-[#FFF5F8]',
    headerBorderClass: 'border-[#FBCFE8]',
    navStripBgClass: 'bg-[#FFE7EE]/85 border-[#F9C6D8]',
    activeTabBarClass: 'bg-[#BE185D]',
    activeTabTextClass: 'text-[#831843]',
    inactiveTabTextClass: 'text-[#9D174D]/80 hover:text-[#831843]',
    pageBgClass: 'bg-gradient-to-b from-[#FFEFF4] via-[#FFF8FA] to-[#FAF8F4]',
    stageBgClass: 'bg-gradient-to-b from-[#FFDCE8] via-[#FFEFF5] to-[#FFF9FB]',
    stageBorderClass: 'border-[#FBCFE8]',
    stageTitleClass: 'text-[#831843]',
    stageEyebrowClass: 'text-[#BE185D]',
    stageSubtextClass: 'text-[#9D174D]/85',
    tileBgClass: 'bg-white/95',
    tileBorderClass: 'border-[#FBCFE8]',
    tileTextClass: 'text-[#3F1225]',
    tilePriceClass: 'text-[#BE185D]',
    accentBadgeClass: 'bg-[#BE185D] text-white',
    sectionBgClass: 'bg-gradient-to-r from-[#FCE7F3] via-white to-[#FFF1F2]',
    sectionBorderClass: 'border-[#FBCFE8]',
    cardAccentClass: 'border-[#FBCFE8] hover:border-[#BE185D]/55',
    pillActiveClass: 'bg-[#FCE7F3] border-[#BE185D] ring-2 ring-[#BE185D]/20 text-[#831843]',
    ctaBtnClass: 'bg-[#BE185D] hover:bg-[#9D174D] text-white border-[#9D174D]',
    addBtnClass: 'bg-[#FFF1F2] hover:bg-[#BE185D] text-[#BE185D] hover:text-white border-[#BE185D]/40 hover:border-[#BE185D]',
    brandTextClass: 'text-[#BE185D]',
    navBottomBgClass: 'bg-[#FFF5F8]/95 border-[#FBCFE8]',
    navBottomActiveClass: 'text-[#BE185D]',
    motif: 'blossom',
  },
  {
    id: 'pain',
    tabLabel: 'Pain Relief',
    eyebrow: 'ACTIVE COMFORT ZONE',
    headline: 'Fast Ayurvedic Pain Relief',
    subheadline: 'Herbal balms, sprays & soothing oils for headache, joint & muscle care',
    isDarkHeader: false,
    headerBgClass: 'bg-gradient-to-b from-[#FDE293] via-[#FEF0C3] to-[#FFF9E6]',
    headerBorderClass: 'border-[#FCD34D]',
    navStripBgClass: 'bg-[#FEF2C7]/90 border-[#FBD36A]',
    activeTabBarClass: 'bg-[#B45309]',
    activeTabTextClass: 'text-[#78350F]',
    inactiveTabTextClass: 'text-[#92400E]/80 hover:text-[#78350F]',
    pageBgClass: 'bg-gradient-to-b from-[#FEF6DB] via-[#FFFDF2] to-[#FAF8F4]',
    stageBgClass: 'bg-gradient-to-b from-[#FDE69E] via-[#FEF4CE] to-[#FFFDF5]',
    stageBorderClass: 'border-[#FCD34D]',
    stageTitleClass: 'text-[#78350F]',
    stageEyebrowClass: 'text-[#B45309]',
    stageSubtextClass: 'text-[#92400E]',
    tileBgClass: 'bg-white/95',
    tileBorderClass: 'border-[#FDE68A]',
    tileTextClass: 'text-[#451A03]',
    tilePriceClass: 'text-[#B45309]',
    accentBadgeClass: 'bg-[#B45309] text-white',
    sectionBgClass: 'bg-gradient-to-r from-[#FEF3C7] via-white to-[#FFFBEB]',
    sectionBorderClass: 'border-[#FDE68A]',
    cardAccentClass: 'border-[#FDE68A] hover:border-[#B45309]/55',
    pillActiveClass: 'bg-[#FEF3C7] border-[#B45309] ring-2 ring-[#B45309]/20 text-[#78350F]',
    ctaBtnClass: 'bg-[#B45309] hover:bg-[#92400E] text-white border-[#92400E]',
    addBtnClass: 'bg-[#FFFBEB] hover:bg-[#B45309] text-[#B45309] hover:text-white border-[#B45309]/45 hover:border-[#B45309]',
    brandTextClass: 'text-[#B45309]',
    navBottomBgClass: 'bg-[#FFFBEB]/95 border-[#FDE68A]',
    navBottomActiveClass: 'text-[#B45309]',
    motif: 'warmth',
  },
  {
    id: 'digestion',
    tabLabel: 'Digestion',
    eyebrow: 'HERBAL GUT & ENERGY',
    headline: 'Digestion, Detox & Energy',
    subheadline: 'Pudina capsules, Isabgol, glucose boosters & iron-rich tonics',
    isDarkHeader: false,
    headerBgClass: 'bg-gradient-to-b from-[#B7F4CE] via-[#D8FBE5] to-[#EEFFF4]',
    headerBorderClass: 'border-[#86EFAC]',
    navStripBgClass: 'bg-[#D3F9E1]/85 border-[#9CEEB9]',
    activeTabBarClass: 'bg-[#0C831F]',
    activeTabTextClass: 'text-[#064E3B]',
    inactiveTabTextClass: 'text-[#065F46]/80 hover:text-[#064E3B]',
    pageBgClass: 'bg-gradient-to-b from-[#E6FCEF] via-[#F5FFF9] to-[#FAF8F4]',
    stageBgClass: 'bg-gradient-to-b from-[#C1F5D4] via-[#E1FCEB] to-[#F4FFF8]',
    stageBorderClass: 'border-[#86EFAC]',
    stageTitleClass: 'text-[#064E3B]',
    stageEyebrowClass: 'text-[#0C831F]',
    stageSubtextClass: 'text-[#065F46]',
    tileBgClass: 'bg-white/95',
    tileBorderClass: 'border-[#BBF7D0]',
    tileTextClass: 'text-[#052E16]',
    tilePriceClass: 'text-[#0C831F]',
    accentBadgeClass: 'bg-[#059669] text-white',
    sectionBgClass: 'bg-gradient-to-r from-[#DCFCE7] via-white to-[#F0FDF4]',
    sectionBorderClass: 'border-[#86EFAC]',
    cardAccentClass: 'border-[#BBF7D0] hover:border-[#059669]/60',
    pillActiveClass: 'bg-[#DCFCE7] border-[#059669] ring-2 ring-[#059669]/20 text-[#064E3B]',
    ctaBtnClass: 'bg-[#059669] hover:bg-[#047857] text-white border-[#047857]',
    addBtnClass: 'bg-[#ECFDF5] hover:bg-[#059669] text-[#059669] hover:text-white border-[#059669]/45 hover:border-[#059669]',
    brandTextClass: 'text-[#059669]',
    navBottomBgClass: 'bg-[#F0FDF4]/95 border-[#BBF7D0]',
    navBottomActiveClass: 'text-[#059669]',
    motif: 'mint',
  },
  {
    id: 'deals',
    tabLabel: 'Top Deals',
    eyebrow: 'ROYAL AYURVEDIC SAVINGS',
    headline: 'Mega Discount Zone',
    subheadline: 'Biggest verified MRP savings (up to 80% OFF) across authentic packs',
    isDarkHeader: true,
    headerBgClass: 'bg-gradient-to-b from-[#0A2E1E] via-[#103D29] to-[#144B32]',
    headerBorderClass: 'border-[#1E5E40]',
    navStripBgClass: 'bg-[#0D3523]/95 border-[#1E5E40]',
    activeTabBarClass: 'bg-[#FACC15]',
    activeTabTextClass: 'text-[#FEF08A]',
    inactiveTabTextClass: 'text-emerald-100/80 hover:text-white',
    pageBgClass: 'bg-gradient-to-b from-[#E8F3EC] via-[#F7F5EE] to-[#FAF8F4]',
    stageBgClass: 'bg-gradient-to-b from-[#0B3221] via-[#11422C] to-[#175137]',
    stageBorderClass: 'border-[#1F6444]',
    stageTitleClass: 'text-[#FEF08A]',
    stageEyebrowClass: 'text-emerald-300',
    stageSubtextClass: 'text-emerald-100/85',
    tileBgClass: 'bg-[#8F1D24]/95 hover:bg-[#A32129]',
    tileBorderClass: 'border-[#C99B3B]/45',
    tileTextClass: 'text-white',
    tilePriceClass: 'text-[#FEF08A]',
    accentBadgeClass: 'bg-[#FACC15] text-[#1B2A21]',
    sectionBgClass: 'bg-gradient-to-r from-[#FEF9C3]/70 via-white to-[#ECFDF3]',
    sectionBorderClass: 'border-[#D4AF37]/45',
    cardAccentClass: 'border-[#D4AF37]/40 hover:border-[#14532D]/60',
    pillActiveClass: 'bg-[#14532D] border-[#14532D] ring-2 ring-[#FACC15]/35 text-[#FEF08A]',
    ctaBtnClass: 'bg-[#14532D] hover:bg-[#0F3F22] text-[#FEF08A] border-[#0F3F22]',
    addBtnClass: 'bg-[#FEFCE8] hover:bg-[#14532D] text-[#14532D] hover:text-[#FEF08A] border-[#14532D]/45 hover:border-[#14532D]',
    brandTextClass: 'text-[#991B1B]',
    navBottomBgClass: 'bg-[#0D3523]/95 border-[#1E5E40] text-emerald-100',
    navBottomActiveClass: 'text-[#FACC15]',
    motif: 'festive',
  },
  {
    id: 'grooming',
    tabLabel: 'Bath & Deo',
    eyebrow: 'LUXURY GROOMING & FRAGRANCES',
    headline: 'Obsidian Grooming & Bath',
    subheadline: 'Signature deodorants, herbal bath soaps & daily freshness essentials.',
    isDarkHeader: true,
    headerBgClass: 'bg-gradient-to-b from-[#0E1318] via-[#17212B] to-[#1F2C38]',
    headerBorderClass: 'border-[#C9A25B]/30',
    navStripBgClass: 'bg-[#0E1318]/90',
    activeTabBarClass: 'bg-[#C9A25B]',
    activeTabTextClass: 'text-[#F5DFA8]',
    inactiveTabTextClass: 'text-slate-300/80 hover:text-white',
    pageBgClass: 'bg-[#F8F6F1]',
    stageBgClass: 'bg-gradient-to-br from-[#121921] via-[#1B2632] to-[#0E141B]',
    stageBorderClass: 'border-[#C9A25B]/35',
    stageTitleClass: 'text-[#F5DFA8]',
    stageEyebrowClass: 'text-[#C9A25B]',
    stageSubtextClass: 'text-slate-200/85',
    tileBgClass: 'bg-white/10 hover:bg-white/15',
    tileBorderClass: 'border-[#C9A25B]/30',
    tileTextClass: 'text-white',
    tilePriceClass: 'text-[#F5DFA8]',
    accentBadgeClass: 'bg-[#C9A25B] text-[#11161C]',
    sectionBgClass: 'bg-gradient-to-r from-[#F7F4EE] via-white to-[#F2EFE8]',
    sectionBorderClass: 'border-[#C9A25B]/35',
    cardAccentClass: 'border-[#E6DFD3] hover:border-[#C9A25B]/70',
    pillActiveClass: 'bg-[#17212B] border-[#17212B] ring-2 ring-[#C9A25B]/35 text-[#F5DFA8]',
    ctaBtnClass: 'bg-[#17212B] hover:bg-[#0E1318] text-[#F5DFA8] border-[#0E1318]',
    addBtnClass: 'bg-[#FAF7F0] hover:bg-[#17212B] text-[#17212B] hover:text-[#F5DFA8] border-[#C9A25B]/50 hover:border-[#17212B]',
    brandTextClass: 'text-[#8C6A2B]',
    navBottomBgClass: 'bg-[#121921]/95 border-[#C9A25B]/30 text-slate-200',
    navBottomActiveClass: 'text-[#F5DFA8]',
    motif: 'festive',
  },
  {
    id: 'vitamins',
    tabLabel: 'Tonics & Care',
    eyebrow: 'ROYAL VITALITY & SUPPLEMENTS',
    headline: 'Herbal Tonics & Vitality',
    subheadline: 'Ayurvedic syrups, moringa, jamun, karela & daily energy formulas.',
    isDarkHeader: true,
    headerBgClass: 'bg-gradient-to-b from-[#0E3629] via-[#134E3A] to-[#1A634B]',
    headerBorderClass: 'border-[#D4A13E]/35',
    navStripBgClass: 'bg-[#0E3629]/90',
    activeTabBarClass: 'bg-[#D4A13E]',
    activeTabTextClass: 'text-[#FDE68A]',
    inactiveTabTextClass: 'text-emerald-100/80 hover:text-white',
    pageBgClass: 'bg-[#F9F6F0]',
    stageBgClass: 'bg-gradient-to-br from-[#0E3629] via-[#134E3A] to-[#1F5E47]',
    stageBorderClass: 'border-[#D4A13E]/40',
    stageTitleClass: 'text-[#FDE68A]',
    stageEyebrowClass: 'text-[#E7C271]',
    stageSubtextClass: 'text-emerald-100/85',
    tileBgClass: 'bg-white/10 hover:bg-white/15',
    tileBorderClass: 'border-[#D4A13E]/30',
    tileTextClass: 'text-white',
    tilePriceClass: 'text-[#FDE68A]',
    accentBadgeClass: 'bg-[#D4A13E] text-[#12261E]',
    sectionBgClass: 'bg-gradient-to-r from-[#FAF6EC] via-white to-[#ECF4F1]',
    sectionBorderClass: 'border-[#D4A13E]/35',
    cardAccentClass: 'border-[#E6DFD3] hover:border-[#134E3A]/60',
    pillActiveClass: 'bg-[#134E3A] border-[#134E3A] ring-2 ring-[#D4A13E]/35 text-[#FDE68A]',
    ctaBtnClass: 'bg-[#134E3A] hover:bg-[#0D3A2B] text-[#FDE68A] border-[#0D3A2B]',
    addBtnClass: 'bg-[#ECF4F1] hover:bg-[#134E3A] text-[#134E3A] hover:text-[#FDE68A] border-[#134E3A]/40 hover:border-[#134E3A]',
    brandTextClass: 'text-[#134E3A]',
    navBottomBgClass: 'bg-[#0E3629]/95 border-[#D4A13E]/30 text-emerald-100',
    navBottomActiveClass: 'text-[#FDE68A]',
    motif: 'leaves',
  },
];

export function getStoreTheme(id: StoreThemeId): StoreThemeConfig {
  return STORE_THEMES.find((t) => t.id === id) || STORE_THEMES[0];
}

/**
 * Filters in-stock catalog products belonging to a given dynamic mood theme.
 */
export function filterProductsForTheme(products: Product[], themeId: StoreThemeId): Product[] {
  if (themeId === 'all') return products;

  if (themeId === 'deals') {
    return [...products]
      .filter((p) => p.mrp > p.sellingPrice)
      .sort((a, b) => {
        const dA = (a.mrp - a.sellingPrice) / a.mrp;
        const dB = (b.mrp - b.sellingPrice) / b.mrp;
        return dB - dA;
      });
  }

  return products.filter((p) => {
    const cat = p.category.toLowerCase();
    switch (themeId) {
      case 'winter':
        return cat.includes('immunity') || cat.includes('cold');
      case 'skin':
        return (
          cat.includes('skin') ||
          cat.includes('face') ||
          cat.includes('hair')
        );
      case 'grooming':
        return (
          cat.includes('deodorant') ||
          cat.includes('bath') ||
          cat.includes('soap') ||
          cat.includes('oral') ||
          cat.includes('personal')
        );
      case 'vitamins':
        return (
          cat.includes('vitamin') ||
          cat.includes('diabetes') ||
          cat.includes('supplement')
        );
      case 'pain':
        return cat.includes('pain') || cat.includes('joint');
      case 'digestion':
        return (
          cat.includes('digestion') ||
          cat.includes('acidity') ||
          cat.includes('liver')
        );
      default:
        return true;
    }
  });
}
