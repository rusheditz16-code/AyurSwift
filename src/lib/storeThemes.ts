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
    eyebrow: 'HERITAGE EMERALD • AYURSWIFT',
    headline: 'Authentic Ayurvedic Apothecary',
    subheadline: '100% genuine sealed formulations delivered across Bhavnagar & Gujarat',
    isDarkHeader: true,
    headerBgClass: 'bg-gradient-to-b from-[#0E3629] via-[#134E3A] to-[#1A634B]',
    headerBorderClass: 'border-[#C9A25B]/35',
    navStripBgClass: 'bg-[#0E3629]/90 border-[#C9A25B]/30',
    activeTabBarClass: 'bg-[#C9A25B]',
    activeTabTextClass: 'text-[#F5DFA8]',
    inactiveTabTextClass: 'text-emerald-100/80 hover:text-white',
    pageBgClass: 'bg-[#F9F6F0]',
    stageBgClass: 'bg-gradient-to-br from-[#0E3629] via-[#134E3A] to-[#1C644C]',
    stageBorderClass: 'border-[#C9A25B]/40',
    stageTitleClass: 'text-[#F5DFA8]',
    stageEyebrowClass: 'text-[#C9A25B]',
    stageSubtextClass: 'text-emerald-100/85',
    tileBgClass: 'bg-white/10 hover:bg-white/15',
    tileBorderClass: 'border-[#C9A25B]/35',
    tileTextClass: 'text-white',
    tilePriceClass: 'text-[#F5DFA8]',
    accentBadgeClass: 'bg-[#C9A25B] text-[#0E3629]',
    sectionBgClass: 'bg-gradient-to-r from-[#ECF4F1] via-white to-[#FAF6EC]',
    sectionBorderClass: 'border-[#C9A25B]/40',
    cardAccentClass: 'border-[#E6DFD3] hover:border-[#C9A25B]/70',
    pillActiveClass: 'bg-[#134E3A] border-[#134E3A] ring-2 ring-[#C9A25B]/35 text-[#F5DFA8]',
    ctaBtnClass: 'bg-[#134E3A] hover:bg-[#0E3629] text-[#F5DFA8] border-[#0E3629]',
    addBtnClass: 'bg-[#ECF4F1] hover:bg-[#134E3A] text-[#134E3A] hover:text-[#F5DFA8] border-[#C9A25B]/55 hover:border-[#134E3A]',
    brandTextClass: 'text-[#134E3A]',
    navBottomBgClass: 'bg-[#0E3629]/95 border-[#C9A25B]/35 text-emerald-100',
    navBottomActiveClass: 'text-[#F5DFA8]',
    motif: 'leaves',
  },
  {
    id: 'winter',
    tabLabel: 'Cold & Flu',
    eyebrow: 'SAPPHIRE FROST • IMMUNITY',
    headline: 'Seasonal Immunity & Relief',
    subheadline: 'Ayurvedic syrups, herbal inhalers & soothing respiratory care',
    isDarkHeader: true,
    headerBgClass: 'bg-gradient-to-b from-[#0B2545] via-[#13426B] to-[#1B5585]',
    headerBorderClass: 'border-[#8EC5FF]/35',
    navStripBgClass: 'bg-[#0B2545]/90 border-[#8EC5FF]/30',
    activeTabBarClass: 'bg-[#8EC5FF]',
    activeTabTextClass: 'text-[#E0F0FF]',
    inactiveTabTextClass: 'text-sky-100/80 hover:text-white',
    pageBgClass: 'bg-[#F8F6F1]',
    stageBgClass: 'bg-gradient-to-br from-[#0B2545] via-[#13426B] to-[#1A4E7A]',
    stageBorderClass: 'border-[#8EC5FF]/40',
    stageTitleClass: 'text-[#E0F0FF]',
    stageEyebrowClass: 'text-[#8EC5FF]',
    stageSubtextClass: 'text-sky-100/85',
    tileBgClass: 'bg-white/10 hover:bg-white/15',
    tileBorderClass: 'border-[#8EC5FF]/35',
    tileTextClass: 'text-white',
    tilePriceClass: 'text-[#E0F0FF]',
    accentBadgeClass: 'bg-[#8EC5FF] text-[#0B2545]',
    sectionBgClass: 'bg-gradient-to-r from-[#EFF6FF] via-white to-[#F4F8FC]',
    sectionBorderClass: 'border-[#8EC5FF]/45',
    cardAccentClass: 'border-[#DCE6F2] hover:border-[#8EC5FF]/80',
    pillActiveClass: 'bg-[#13426B] border-[#13426B] ring-2 ring-[#8EC5FF]/35 text-[#E0F0FF]',
    ctaBtnClass: 'bg-[#13426B] hover:bg-[#0B2545] text-[#E0F0FF] border-[#0B2545]',
    addBtnClass: 'bg-[#EFF6FF] hover:bg-[#13426B] text-[#13426B] hover:text-[#E0F0FF] border-[#8EC5FF]/60 hover:border-[#13426B]',
    brandTextClass: 'text-[#13426B]',
    navBottomBgClass: 'bg-[#0B2545]/95 border-[#8EC5FF]/35 text-sky-100',
    navBottomActiveClass: 'text-[#E0F0FF]',
    motif: 'snow',
  },
  {
    id: 'skin',
    tabLabel: 'Skin & Hair',
    eyebrow: 'ROSE QUARTZ LUXE • RADIANCE',
    headline: 'Botanical Skin & Hair Rituals',
    subheadline: 'Haldi, Chandan, Rose Water, Shikakai & gentle glow formulations',
    isDarkHeader: true,
    headerBgClass: 'bg-gradient-to-b from-[#4A1D2F] via-[#7A2E4A] to-[#8F3A59]',
    headerBorderClass: 'border-[#E8B4BC]/35',
    navStripBgClass: 'bg-[#4A1D2F]/90 border-[#E8B4BC]/30',
    activeTabBarClass: 'bg-[#E8B4BC]',
    activeTabTextClass: 'text-[#FCE7EC]',
    inactiveTabTextClass: 'text-rose-100/80 hover:text-white',
    pageBgClass: 'bg-[#F9F6F0]',
    stageBgClass: 'bg-gradient-to-br from-[#4A1D2F] via-[#7A2E4A] to-[#63243C]',
    stageBorderClass: 'border-[#E8B4BC]/40',
    stageTitleClass: 'text-[#FCE7EC]',
    stageEyebrowClass: 'text-[#E8B4BC]',
    stageSubtextClass: 'text-rose-100/85',
    tileBgClass: 'bg-white/10 hover:bg-white/15',
    tileBorderClass: 'border-[#E8B4BC]/35',
    tileTextClass: 'text-white',
    tilePriceClass: 'text-[#FCE7EC]',
    accentBadgeClass: 'bg-[#E8B4BC] text-[#4A1D2F]',
    sectionBgClass: 'bg-gradient-to-r from-[#FDF2F5] via-white to-[#FAF6F4]',
    sectionBorderClass: 'border-[#E8B4BC]/45',
    cardAccentClass: 'border-[#EDDDE1] hover:border-[#E8B4BC]/80',
    pillActiveClass: 'bg-[#7A2E4A] border-[#7A2E4A] ring-2 ring-[#E8B4BC]/35 text-[#FCE7EC]',
    ctaBtnClass: 'bg-[#7A2E4A] hover:bg-[#4A1D2F] text-[#FCE7EC] border-[#4A1D2F]',
    addBtnClass: 'bg-[#FDF2F5] hover:bg-[#7A2E4A] text-[#7A2E4A] hover:text-[#FCE7EC] border-[#E8B4BC]/60 hover:border-[#7A2E4A]',
    brandTextClass: 'text-[#7A2E4A]',
    navBottomBgClass: 'bg-[#4A1D2F]/95 border-[#E8B4BC]/35 text-rose-100',
    navBottomActiveClass: 'text-[#FCE7EC]',
    motif: 'blossom',
  },
  {
    id: 'pain',
    tabLabel: 'Pain Relief',
    eyebrow: 'AMBER EMBER • RECOVERY',
    headline: 'Targeted Ayurvedic Pain Care',
    subheadline: 'Warming balms, sprays & herbal oils for joints, back & muscles',
    isDarkHeader: true,
    headerBgClass: 'bg-gradient-to-b from-[#4A1E0E] via-[#7C2D12] to-[#943919]',
    headerBorderClass: 'border-[#F59E0B]/35',
    navStripBgClass: 'bg-[#4A1E0E]/90 border-[#F59E0B]/30',
    activeTabBarClass: 'bg-[#F59E0B]',
    activeTabTextClass: 'text-[#FDE7C4]',
    inactiveTabTextClass: 'text-amber-100/80 hover:text-white',
    pageBgClass: 'bg-[#F8F6F1]',
    stageBgClass: 'bg-gradient-to-br from-[#4A1E0E] via-[#7C2D12] to-[#63240E]',
    stageBorderClass: 'border-[#F59E0B]/40',
    stageTitleClass: 'text-[#FDE7C4]',
    stageEyebrowClass: 'text-[#F59E0B]',
    stageSubtextClass: 'text-amber-100/85',
    tileBgClass: 'bg-white/10 hover:bg-white/15',
    tileBorderClass: 'border-[#F59E0B]/35',
    tileTextClass: 'text-white',
    tilePriceClass: 'text-[#FDE7C4]',
    accentBadgeClass: 'bg-[#F59E0B] text-[#4A1E0E]',
    sectionBgClass: 'bg-gradient-to-r from-[#FFFBEB] via-white to-[#FAF6F0]',
    sectionBorderClass: 'border-[#F59E0B]/40',
    cardAccentClass: 'border-[#EFE1CE] hover:border-[#F59E0B]/70',
    pillActiveClass: 'bg-[#7C2D12] border-[#7C2D12] ring-2 ring-[#F59E0B]/35 text-[#FDE7C4]',
    ctaBtnClass: 'bg-[#7C2D12] hover:bg-[#4A1E0E] text-[#FDE7C4] border-[#4A1E0E]',
    addBtnClass: 'bg-[#FFFBEB] hover:bg-[#7C2D12] text-[#7C2D12] hover:text-[#FDE7C4] border-[#F59E0B]/55 hover:border-[#7C2D12]',
    brandTextClass: 'text-[#7C2D12]',
    navBottomBgClass: 'bg-[#4A1E0E]/95 border-[#F59E0B]/35 text-amber-100',
    navBottomActiveClass: 'text-[#FDE7C4]',
    motif: 'warmth',
  },
  {
    id: 'digestion',
    tabLabel: 'Digestion',
    eyebrow: 'MINT JADE • INNER BALANCE',
    headline: 'Digestion & Herbal Detox',
    subheadline: 'Pudina capsules, Sat-Isabgol & cooling digestive formulations',
    isDarkHeader: true,
    headerBgClass: 'bg-gradient-to-b from-[#0F3B36] via-[#115E59] to-[#15726C]',
    headerBorderClass: 'border-[#5EEAD4]/35',
    navStripBgClass: 'bg-[#0F3B36]/90 border-[#5EEAD4]/30',
    activeTabBarClass: 'bg-[#5EEAD4]',
    activeTabTextClass: 'text-[#D7FBF4]',
    inactiveTabTextClass: 'text-teal-100/80 hover:text-white',
    pageBgClass: 'bg-[#F9F6F0]',
    stageBgClass: 'bg-gradient-to-br from-[#0F3B36] via-[#115E59] to-[#14524D]',
    stageBorderClass: 'border-[#5EEAD4]/40',
    stageTitleClass: 'text-[#D7FBF4]',
    stageEyebrowClass: 'text-[#5EEAD4]',
    stageSubtextClass: 'text-teal-100/85',
    tileBgClass: 'bg-white/10 hover:bg-white/15',
    tileBorderClass: 'border-[#5EEAD4]/35',
    tileTextClass: 'text-white',
    tilePriceClass: 'text-[#D7FBF4]',
    accentBadgeClass: 'bg-[#5EEAD4] text-[#0F3B36]',
    sectionBgClass: 'bg-gradient-to-r from-[#F0FDFA] via-white to-[#F4FAF8]',
    sectionBorderClass: 'border-[#5EEAD4]/45',
    cardAccentClass: 'border-[#D8EBE7] hover:border-[#5EEAD4]/80',
    pillActiveClass: 'bg-[#115E59] border-[#115E59] ring-2 ring-[#5EEAD4]/35 text-[#D7FBF4]',
    ctaBtnClass: 'bg-[#115E59] hover:bg-[#0F3B36] text-[#D7FBF4] border-[#0F3B36]',
    addBtnClass: 'bg-[#F0FDFA] hover:bg-[#115E59] text-[#115E59] hover:text-[#D7FBF4] border-[#5EEAD4]/60 hover:border-[#115E59]',
    brandTextClass: 'text-[#115E59]',
    navBottomBgClass: 'bg-[#0F3B36]/95 border-[#5EEAD4]/35 text-teal-100',
    navBottomActiveClass: 'text-[#D7FBF4]',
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
    eyebrow: 'OBSIDIAN GOLD • GROOMING',
    headline: 'Obsidian Grooming & Bath',
    subheadline: 'Signature deodorants, botanical bath soaps & daily freshness rituals',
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
    eyebrow: 'SAFFRON ROYAL • VITALITY',
    headline: 'Herbal Tonics & Vitality',
    subheadline: 'Ayurvedic syrups, moringa, jamun, karela & daily energy elixirs',
    isDarkHeader: true,
    headerBgClass: 'bg-gradient-to-b from-[#5A3410] via-[#8A5A1C] to-[#9E6A22]',
    headerBorderClass: 'border-[#F2C14E]/35',
    navStripBgClass: 'bg-[#5A3410]/90 border-[#F2C14E]/30',
    activeTabBarClass: 'bg-[#F2C14E]',
    activeTabTextClass: 'text-[#FFF1C9]',
    inactiveTabTextClass: 'text-amber-100/80 hover:text-white',
    pageBgClass: 'bg-[#F9F6F0]',
    stageBgClass: 'bg-gradient-to-br from-[#5A3410] via-[#8A5A1C] to-[#6E4414]',
    stageBorderClass: 'border-[#F2C14E]/40',
    stageTitleClass: 'text-[#FFF1C9]',
    stageEyebrowClass: 'text-[#F2C14E]',
    stageSubtextClass: 'text-amber-100/85',
    tileBgClass: 'bg-white/10 hover:bg-white/15',
    tileBorderClass: 'border-[#F2C14E]/35',
    tileTextClass: 'text-white',
    tilePriceClass: 'text-[#FFF1C9]',
    accentBadgeClass: 'bg-[#F2C14E] text-[#5A3410]',
    sectionBgClass: 'bg-gradient-to-r from-[#FFFBEB] via-white to-[#FAF6EC]',
    sectionBorderClass: 'border-[#F2C14E]/45',
    cardAccentClass: 'border-[#EDE2CB] hover:border-[#F2C14E]/75',
    pillActiveClass: 'bg-[#8A5A1C] border-[#8A5A1C] ring-2 ring-[#F2C14E]/35 text-[#FFF1C9]',
    ctaBtnClass: 'bg-[#8A5A1C] hover:bg-[#5A3410] text-[#FFF1C9] border-[#5A3410]',
    addBtnClass: 'bg-[#FFFBEB] hover:bg-[#8A5A1C] text-[#8A5A1C] hover:text-[#FFF1C9] border-[#F2C14E]/60 hover:border-[#8A5A1C]',
    brandTextClass: 'text-[#8A5A1C]',
    navBottomBgClass: 'bg-[#5A3410]/95 border-[#F2C14E]/35 text-amber-100',
    navBottomActiveClass: 'text-[#FFF1C9]',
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
