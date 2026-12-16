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
  stageBgImage?: string;
  stageHighlightPill?: string;
  motif: 'leaves' | 'snow' | 'blossom' | 'warmth' | 'mint' | 'festive';
}

export const STORE_THEMES: StoreThemeConfig[] = [
  {
    id: 'all',
    tabLabel: 'All',
    eyebrow: 'AYURSWIFT APOTHECARY',
    headline: 'Authentic Ayurvedic Wellness',
    subheadline: '100% genuine sealed packs • Fast Bhavnagar slots & All-India delivery',
    isDarkHeader: false,
    headerBgClass: 'bg-gradient-to-b from-[#EBF5EE]/95 via-[#F6F3EB]/95 to-[#FAF8F3]/95',
    headerBorderClass: 'border-[#CFE2D5]',
    navStripBgClass: 'bg-gradient-to-r from-[#ECF5EF]/95 via-[#F7F3EA]/95 to-[#ECF5EF]/95 border-[#D5E4DA]',
    activeTabBarClass: 'bg-[#0F5132]',
    activeTabTextClass: 'text-[#0F5132]',
    inactiveTabTextClass: 'text-[#4B554E] hover:text-[#0F5132]',
    pageBgClass: 'bg-[#F9F6F0]',
    stageBgClass: 'bg-gradient-to-br from-[#0B2E1E] via-[#134E3A] to-[#1C6B4F]',
    stageBorderClass: 'border-[#C9A25B]/40',
    stageTitleClass: 'text-[#FAF8F4]',
    stageEyebrowClass: 'text-[#F5DFA8]',
    stageSubtextClass: 'text-emerald-100/90',
    tileBgClass: 'bg-white/95 hover:bg-white',
    tileBorderClass: 'border-[#DCE8DF]',
    tileTextClass: 'text-[#181B18]',
    tilePriceClass: 'text-[#0F5132]',
    accentBadgeClass: 'bg-[#0F5132] text-white',
    sectionBgClass: 'bg-gradient-to-r from-[#ECF4F1] via-white to-[#FAF6EC]',
    sectionBorderClass: 'border-[#CBE4D2]',
    cardAccentClass: 'border-[#E6DFD3] hover:border-[#0F5132]/60',
    pillActiveClass: 'bg-[#ECF4F1] border-[#0F5132] ring-2 ring-[#0F5132]/20 text-[#0F5132]',
    ctaBtnClass: 'bg-[#0F5132] hover:bg-[#0A3A23] text-white border-[#0A3A23]',
    addBtnClass: 'bg-[#ECF4F1] hover:bg-[#0F5132] text-[#0F5132] hover:text-white border-[#0F5132]/45 hover:border-[#0F5132]',
    brandTextClass: 'text-[#0F5132]',
    navBottomBgClass: 'bg-[#FAF8F4]/95 border-[#DCE7DF]',
    navBottomActiveClass: 'text-[#0F5132]',
    motif: 'leaves',
  },
  {
    id: 'skin',
    tabLabel: 'Skin & Hair',
    eyebrow: 'SKIN & HAIR CARE',
    headline: 'Radiant Skin, Face & Hair Care',
    subheadline: 'Face washes, Haldi-Chandan, Rose Water, Henna & herbal shampoos',
    isDarkHeader: false,
    headerBgClass: 'bg-gradient-to-b from-[#FFE0EA] via-[#FFF0F5] to-[#FFF9FB]',
    headerBorderClass: 'border-[#F9BED3]',
    navStripBgClass: 'bg-[#FFEAF1]/90 border-[#F9C6D8]',
    activeTabBarClass: 'bg-[#BE185D]',
    activeTabTextClass: 'text-[#831843]',
    inactiveTabTextClass: 'text-[#9D174D]/80 hover:text-[#831843]',
    pageBgClass: 'bg-gradient-to-b from-[#FFF3F7] via-[#FFFBFD] to-[#F9F6F0]',
    stageBgClass: 'bg-gradient-to-br from-[#590D2D] via-[#881343] to-[#BE185D]',
    stageBorderClass: 'border-[#F9A8D4]/45',
    stageTitleClass: 'text-white',
    stageEyebrowClass: 'text-[#FBCFE8]',
    stageSubtextClass: 'text-rose-100/90',
    tileBgClass: 'bg-white/95 hover:bg-white',
    tileBorderClass: 'border-[#FBCFE8]',
    tileTextClass: 'text-[#2C0B1A]',
    tilePriceClass: 'text-[#BE185D]',
    accentBadgeClass: 'bg-[#BE185D] text-white',
    sectionBgClass: 'bg-gradient-to-r from-[#FCE7F3] via-white to-[#FFF1F2]',
    sectionBorderClass: 'border-[#FBCFE8]',
    cardAccentClass: 'border-[#F5D0E0] hover:border-[#BE185D]/65',
    pillActiveClass: 'bg-[#FCE7F3] border-[#BE185D] ring-2 ring-[#BE185D]/20 text-[#831843]',
    ctaBtnClass: 'bg-[#BE185D] hover:bg-[#9D174D] text-white border-[#9D174D]',
    addBtnClass: 'bg-[#FFF1F5] hover:bg-[#BE185D] text-[#BE185D] hover:text-white border-[#BE185D]/45 hover:border-[#BE185D]',
    brandTextClass: 'text-[#BE185D]',
    navBottomBgClass: 'bg-[#FFF5F8]/95 border-[#FBCFE8]',
    navBottomActiveClass: 'text-[#BE185D]',
    stageBgImage: '/themes/skin-stage.webp',
    stageHighlightPill: '100% Herbal Glow • Authentic Care',
    motif: 'blossom',
  },
  {
    id: 'grooming',
    tabLabel: 'Bath & Deo',
    eyebrow: 'BATH, DEO & GROOMING',
    headline: 'Luxury Deodorants, Bath & Oral Care',
    subheadline: 'Long-lasting body sprays, Neem-Haldi bath soaps & herbal oral hygiene',
    isDarkHeader: true,
    headerBgClass: 'bg-gradient-to-b from-[#0C1424] via-[#15233B] to-[#1E3252]',
    headerBorderClass: 'border-[#E5C158]/35',
    navStripBgClass: 'bg-[#0C1424]/95 border-[#E5C158]/25',
    activeTabBarClass: 'bg-[#E5C158]',
    activeTabTextClass: 'text-[#FDE68A]',
    inactiveTabTextClass: 'text-slate-200/80 hover:text-white',
    pageBgClass: 'bg-gradient-to-b from-[#F1F4F9] via-[#F9F8F5] to-[#F9F6F0]',
    stageBgClass: 'bg-gradient-to-br from-[#0B1324] via-[#172844] to-[#233B61]',
    stageBorderClass: 'border-[#E5C158]/45',
    stageTitleClass: 'text-[#FEF3C7]',
    stageEyebrowClass: 'text-[#E5C158]',
    stageSubtextClass: 'text-slate-200/90',
    tileBgClass: 'bg-white/95 hover:bg-white',
    tileBorderClass: 'border-[#E5C158]/40',
    tileTextClass: 'text-[#0F172A]',
    tilePriceClass: 'text-[#1E3A8A]',
    accentBadgeClass: 'bg-[#E5C158] text-[#0F172A]',
    sectionBgClass: 'bg-gradient-to-r from-[#EFF3F9] via-white to-[#FAF6EC]',
    sectionBorderClass: 'border-[#CBD5E1]',
    cardAccentClass: 'border-[#E2E8F0] hover:border-[#1E3A8A]/60',
    pillActiveClass: 'bg-[#15233B] border-[#15233B] ring-2 ring-[#E5C158]/40 text-[#FDE68A]',
    ctaBtnClass: 'bg-[#15233B] hover:bg-[#0C1424] text-[#FDE68A] border-[#0C1424]',
    addBtnClass: 'bg-[#F1F5F9] hover:bg-[#15233B] text-[#15233B] hover:text-[#FDE68A] border-[#15233B]/40 hover:border-[#15233B]',
    brandTextClass: 'text-[#1E3A8A]',
    navBottomBgClass: 'bg-[#0C1424]/95 border-[#E5C158]/30 text-slate-200',
    navBottomActiveClass: 'text-[#FDE68A]',
    stageBgImage: '/themes/grooming-stage.webp',
    stageHighlightPill: 'Fresh Everyday Luxury • Sealed Packs',
    motif: 'festive',
  },
  {
    id: 'vitamins',
    tabLabel: 'Tonics & Care',
    eyebrow: 'TONICS & DAILY VITALITY',
    headline: 'Herbal Tonics, Vitamins & Energy',
    subheadline: 'Brahmi, Shankhpushpi, Iron-Calcium syrups, Moringa, Jamun & Karela',
    isDarkHeader: false,
    headerBgClass: 'bg-gradient-to-b from-[#FDE4A6] via-[#FEF2CE] to-[#FFFDF4]',
    headerBorderClass: 'border-[#F5C663]',
    navStripBgClass: 'bg-[#FEF0C4]/90 border-[#F7CE74]',
    activeTabBarClass: 'bg-[#B45309]',
    activeTabTextClass: 'text-[#78350F]',
    inactiveTabTextClass: 'text-[#92400E]/80 hover:text-[#78350F]',
    pageBgClass: 'bg-gradient-to-b from-[#FFF8E7] via-[#FFFCF5] to-[#F9F6F0]',
    stageBgClass: 'bg-gradient-to-br from-[#6B2D0B] via-[#9A3B0E] to-[#CA5310]',
    stageBorderClass: 'border-[#FCD34D]/45',
    stageTitleClass: 'text-[#FEF3C7]',
    stageEyebrowClass: 'text-[#FDE68A]',
    stageSubtextClass: 'text-amber-100/90',
    tileBgClass: 'bg-white/95 hover:bg-white',
    tileBorderClass: 'border-[#FDE68A]',
    tileTextClass: 'text-[#291505]',
    tilePriceClass: 'text-[#B45309]',
    accentBadgeClass: 'bg-[#D97706] text-white',
    sectionBgClass: 'bg-gradient-to-r from-[#FEF3C7] via-white to-[#FFFBEB]',
    sectionBorderClass: 'border-[#FDE68A]',
    cardAccentClass: 'border-[#F3DFB9] hover:border-[#D97706]/65',
    pillActiveClass: 'bg-[#FEF3C7] border-[#B45309] ring-2 ring-[#B45309]/20 text-[#78350F]',
    ctaBtnClass: 'bg-[#B45309] hover:bg-[#92400E] text-white border-[#92400E]',
    addBtnClass: 'bg-[#FFFBEB] hover:bg-[#B45309] text-[#B45309] hover:text-white border-[#B45309]/45 hover:border-[#B45309]',
    brandTextClass: 'text-[#B45309]',
    navBottomBgClass: 'bg-[#FFFBEB]/95 border-[#FDE68A]',
    navBottomActiveClass: 'text-[#B45309]',
    stageBgImage: '/themes/vitamins-stage.webp',
    stageHighlightPill: 'Daily Vitality • 100% Natural',
    motif: 'leaves',
  },
  {
    id: 'winter',
    tabLabel: 'Cold & Flu',
    eyebrow: 'COLD, COUGH & IMMUNITY',
    headline: 'Fast Cough, Cold & Throat Relief',
    subheadline: 'Tulsi-Ardusa cough syrups, honey-vasaka remedies & instant inhalers',
    isDarkHeader: false,
    headerBgClass: 'bg-gradient-to-b from-[#C7E8FE] via-[#E1F3FE] to-[#F3FAFF]',
    headerBorderClass: 'border-[#9AD3F8]',
    navStripBgClass: 'bg-[#DAF0FE]/90 border-[#A6D9F9]',
    activeTabBarClass: 'bg-[#0284C7]',
    activeTabTextClass: 'text-[#0C4A6E]',
    inactiveTabTextClass: 'text-[#1E5678] hover:text-[#0C4A6E]',
    pageBgClass: 'bg-gradient-to-b from-[#EAF6FF] via-[#F7FBFF] to-[#F9F6F0]',
    stageBgClass: 'bg-gradient-to-br from-[#082F49] via-[#0C4A6E] to-[#0284C7]',
    stageBorderClass: 'border-[#7DD3FC]/45',
    stageTitleClass: 'text-white',
    stageEyebrowClass: 'text-[#BAE6FD]',
    stageSubtextClass: 'text-sky-100/90',
    tileBgClass: 'bg-white/95 hover:bg-white',
    tileBorderClass: 'border-[#BAE6FD]',
    tileTextClass: 'text-[#0F2940]',
    tilePriceClass: 'text-[#0369A1]',
    accentBadgeClass: 'bg-[#0284C7] text-white',
    sectionBgClass: 'bg-gradient-to-r from-[#E0F2FE] via-white to-[#F0F9FF]',
    sectionBorderClass: 'border-[#BAE6FD]',
    cardAccentClass: 'border-[#BAE6FD] hover:border-[#0284C7]/65',
    pillActiveClass: 'bg-[#E0F2FE] border-[#0284C7] ring-2 ring-[#0284C7]/20 text-[#0C4A6E]',
    ctaBtnClass: 'bg-[#0284C7] hover:bg-[#0369A1] text-white border-[#0369A1]',
    addBtnClass: 'bg-[#F0F9FF] hover:bg-[#0284C7] text-[#0369A1] hover:text-white border-[#0284C7]/45 hover:border-[#0284C7]',
    brandTextClass: 'text-[#0369A1]',
    navBottomBgClass: 'bg-[#F0F9FF]/95 border-[#BAE6FD]',
    navBottomActiveClass: 'text-[#0284C7]',
    stageBgImage: '/themes/winter-stage.webp',
    stageHighlightPill: 'Quick Immunity Boost • 100% Natural Relief',
    motif: 'snow',
  },
  {
    id: 'pain',
    tabLabel: 'Pain Relief',
    eyebrow: 'JOINT & MUSCLE RELIEF',
    headline: 'Instant Joint, Back & Muscle Comfort',
    subheadline: 'Fast-acting pain sprays, Ayurvedic massage oils & strong herbal balms',
    isDarkHeader: false,
    headerBgClass: 'bg-gradient-to-b from-[#FED7AA] via-[#FFEDD5] to-[#FFF7ED]',
    headerBorderClass: 'border-[#FDBA74]',
    navStripBgClass: 'bg-[#FFE8CC]/90 border-[#FDBA74]',
    activeTabBarClass: 'bg-[#C2410C]',
    activeTabTextClass: 'text-[#7C2D12]',
    inactiveTabTextClass: 'text-[#9A3412]/80 hover:text-[#7C2D12]',
    pageBgClass: 'bg-gradient-to-b from-[#FFF1E6] via-[#FFFAF5] to-[#F9F6F0]',
    stageBgClass: 'bg-gradient-to-br from-[#431407] via-[#7C2D12] to-[#C2410C]',
    stageBorderClass: 'border-[#FDBA74]/45',
    stageTitleClass: 'text-[#FFEDD5]',
    stageEyebrowClass: 'text-[#FDBA74]',
    stageSubtextClass: 'text-orange-100/90',
    tileBgClass: 'bg-white/95 hover:bg-white',
    tileBorderClass: 'border-[#FED7AA]',
    tileTextClass: 'text-[#2A0E05]',
    tilePriceClass: 'text-[#C2410C]',
    accentBadgeClass: 'bg-[#EA580C] text-white',
    sectionBgClass: 'bg-gradient-to-r from-[#FFEDD5] via-white to-[#FFF7ED]',
    sectionBorderClass: 'border-[#FED7AA]',
    cardAccentClass: 'border-[#F5D0B5] hover:border-[#EA580C]/65',
    pillActiveClass: 'bg-[#FFEDD5] border-[#C2410C] ring-2 ring-[#C2410C]/20 text-[#7C2D12]',
    ctaBtnClass: 'bg-[#C2410C] hover:bg-[#9A3412] text-white border-[#9A3412]',
    addBtnClass: 'bg-[#FFF7ED] hover:bg-[#C2410C] text-[#C2410C] hover:text-white border-[#C2410C]/45 hover:border-[#C2410C]',
    brandTextClass: 'text-[#C2410C]',
    navBottomBgClass: 'bg-[#FFF7ED]/95 border-[#FED7AA]',
    navBottomActiveClass: 'text-[#C2410C]',
    stageBgImage: '/themes/pain-stage.webp',
    stageHighlightPill: 'Fast-Acting Herbal Relief',
    motif: 'warmth',
  },
  {
    id: 'digestion',
    tabLabel: 'Digestion',
    eyebrow: 'DIGESTION & GUT CARE',
    headline: 'Cooling Acidity & Digestive Relief',
    subheadline: 'Natural Sat-Isabgol husk, Pudina pearls & Nimbu Masala Sodacool',
    isDarkHeader: false,
    headerBgClass: 'bg-gradient-to-b from-[#BCEFD9] via-[#DCF8EC] to-[#F2FCF8]',
    headerBorderClass: 'border-[#86EFAC]',
    navStripBgClass: 'bg-[#D2F6E6]/90 border-[#9CEEB9]',
    activeTabBarClass: 'bg-[#047857]',
    activeTabTextClass: 'text-[#064E3B]',
    inactiveTabTextClass: 'text-[#065F46]/80 hover:text-[#064E3B]',
    pageBgClass: 'bg-gradient-to-b from-[#E8FBF2] via-[#F6FEF9] to-[#F9F6F0]',
    stageBgClass: 'bg-gradient-to-br from-[#064E3B] via-[#047857] to-[#0D9488]',
    stageBorderClass: 'border-[#6EE7B7]/45',
    stageTitleClass: 'text-white',
    stageEyebrowClass: 'text-[#A7F3D0]',
    stageSubtextClass: 'text-emerald-100/90',
    tileBgClass: 'bg-white/95 hover:bg-white',
    tileBorderClass: 'border-[#A7F3D0]',
    tileTextClass: 'text-[#052E16]',
    tilePriceClass: 'text-[#047857]',
    accentBadgeClass: 'bg-[#059669] text-white',
    sectionBgClass: 'bg-gradient-to-r from-[#DCFCE7] via-white to-[#F0FDFA]',
    sectionBorderClass: 'border-[#A7F3D0]',
    cardAccentClass: 'border-[#C6EFE0] hover:border-[#059669]/65',
    pillActiveClass: 'bg-[#D1FAE5] border-[#047857] ring-2 ring-[#047857]/20 text-[#064E3B]',
    ctaBtnClass: 'bg-[#047857] hover:bg-[#065F46] text-white border-[#065F46]',
    addBtnClass: 'bg-[#ECFDF5] hover:bg-[#047857] text-[#047857] hover:text-white border-[#047857]/45 hover:border-[#047857]',
    brandTextClass: 'text-[#047857]',
    navBottomBgClass: 'bg-[#F0FDF4]/95 border-[#BBF7D0]',
    navBottomActiveClass: 'text-[#047857]',
    stageBgImage: '/themes/digestion-stage.webp',
    stageHighlightPill: 'Cooling Gut & Acidity Care',
    motif: 'mint',
  },
  {
    id: 'deals',
    tabLabel: 'Top Deals',
    eyebrow: 'TOP DEALS • UP TO 80% OFF',
    headline: 'Mega Value & Super Saver Zone',
    subheadline: 'Highest verified MRP discounts across authentic sealed packs',
    isDarkHeader: true,
    headerBgClass: 'bg-gradient-to-b from-[#380816] via-[#590E24] to-[#751330]',
    headerBorderClass: 'border-[#FACC15]/35',
    navStripBgClass: 'bg-[#380816]/95 border-[#FACC15]/25',
    activeTabBarClass: 'bg-[#FACC15]',
    activeTabTextClass: 'text-[#FEF08A]',
    inactiveTabTextClass: 'text-rose-100/80 hover:text-white',
    pageBgClass: 'bg-gradient-to-b from-[#FDF2F4] via-[#FAF8F4] to-[#F9F6F0]',
    stageBgClass: 'bg-gradient-to-br from-[#42091A] via-[#6E112A] to-[#991B38]',
    stageBorderClass: 'border-[#FACC15]/45',
    stageTitleClass: 'text-[#FEF08A]',
    stageEyebrowClass: 'text-[#FDE047]',
    stageSubtextClass: 'text-rose-100/90',
    tileBgClass: 'bg-white/95 hover:bg-white',
    tileBorderClass: 'border-[#FACC15]/50',
    tileTextClass: 'text-[#181B18]',
    tilePriceClass: 'text-[#991B1B]',
    accentBadgeClass: 'bg-[#FACC15] text-[#380816]',
    sectionBgClass: 'bg-gradient-to-r from-[#FEF9C3]/70 via-white to-[#FFF1F2]',
    sectionBorderClass: 'border-[#EAB308]/45',
    cardAccentClass: 'border-[#E6DFD3] hover:border-[#991B1B]/60',
    pillActiveClass: 'bg-[#590E24] border-[#590E24] ring-2 ring-[#FACC15]/40 text-[#FEF08A]',
    ctaBtnClass: 'bg-[#751330] hover:bg-[#590E24] text-[#FEF08A] border-[#590E24]',
    addBtnClass: 'bg-[#FFF1F2] hover:bg-[#751330] text-[#751330] hover:text-[#FEF08A] border-[#751330]/45 hover:border-[#751330]',
    brandTextClass: 'text-[#991B1B]',
    navBottomBgClass: 'bg-[#380816]/95 border-[#FACC15]/30 text-rose-100',
    navBottomActiveClass: 'text-[#FACC15]',
    stageBgImage: '/themes/deals-stage.webp',
    stageHighlightPill: 'Verified MRP Savings • Up to 80% OFF',
    motif: 'festive',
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
