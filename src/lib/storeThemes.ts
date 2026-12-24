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
  logoTone: 'dark' | 'light' | 'gold';
  navStripIsLight?: boolean;
  headerBgClass: string;
  headerBorderClass: string;
  navStripBgClass: string;
  activeTabBarClass: string;
  activeTabTextClass: string;
  inactiveTabTextClass: string;
  quickZapClass: string;
  pageBgClass: string;
  stageBgClass: string;
  stageBorderClass: string;
  stageTitleClass: string;
  stageEyebrowClass: string;
  stageSubtextClass: string;
  seeAllBtnClass: string;
  discountBadgeClass: string;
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
  cartBarGradient: string;
  aiPillClass: string;
  navBottomBgClass: string;
  navBottomActiveBgClass: string;
  navBottomActiveClass: string;
  stageBgImage?: string;
  christmasBannerImage?: string;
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
    logoTone: 'dark',
    headerBgClass: 'bg-gradient-to-b from-[#EBF5EE]/95 via-[#F6F3EB]/95 to-[#FAF8F3]/95',
    headerBorderClass: 'border-[#CFE2D5]',
    navStripBgClass: 'bg-gradient-to-r from-[#ECF5EF]/95 via-[#F7F3EA]/95 to-[#ECF5EF]/95 border-[#D5E4DA]',
    activeTabBarClass: 'bg-[#0F5132]',
    activeTabTextClass: 'text-[#0F5132]',
    inactiveTabTextClass: 'text-[#4B554E] hover:text-[#0F5132]',
    quickZapClass: 'text-[#0C831F] fill-[#0C831F]/15',
    pageBgClass: 'bg-[#F9F6F0]',
    stageBgClass: 'bg-gradient-to-br from-[#0B2E1E] via-[#134E3A] to-[#1C6B4F]',
    stageBorderClass: 'border-[#C9A25B]/55',
    stageTitleClass: 'text-[#FAF8F4]',
    stageEyebrowClass: 'text-[#F5DFA8]',
    stageSubtextClass: 'text-emerald-100/90',
    seeAllBtnClass:
      'bg-gradient-to-r from-[#F0D484] to-[#D4AE4E] hover:from-[#F6DF9A] hover:to-[#DFBA5C] text-[#0B2E1E] border border-[#FFF1C4]/75',
    discountBadgeClass: 'bg-[#0F5132] text-white',
    tileBgClass: 'bg-white/98 hover:bg-white',
    tileBorderClass: 'border-[#DCE8DF]',
    tileTextClass: 'text-[#181B18]',
    tilePriceClass: 'text-[#0F5132]',
    accentBadgeClass: 'bg-[#0F5132] text-white',
    sectionBgClass: 'bg-gradient-to-r from-[#ECF4F1] via-white to-[#FAF6EC]',
    sectionBorderClass: 'border-[#CBE4D2]',
    cardAccentClass: 'border-[#E6DFD3] hover:border-[#0F5132]/60',
    pillActiveClass: 'bg-[#ECF4F1] border-[#0F5132] ring-2 ring-[#0F5132]/20 text-[#0F5132]',
    ctaBtnClass: 'bg-[#0F5132] hover:bg-[#0A3A23] text-white border-[#0A3A23]',
    addBtnClass: 'bg-white hover:bg-[#0F5132] text-[#0F5132] hover:text-white border-[#0F5132]/50 hover:border-[#0F5132]',
    brandTextClass: 'text-[#0F5132]',
    cartBarGradient: 'linear-gradient(135deg, #0D4A2F 0%, #14603E 55%, #0A3A24 100%)',
    aiPillClass: 'bg-gradient-to-r from-[#0B2E1E] via-[#134E3A] to-[#0F5132] text-[#FAF8F4] border-[#C9A25B]/75',
    navBottomBgClass: 'bg-[#FAF8F4]/95 border-[#DCE7DF]',
    navBottomActiveBgClass: 'bg-[#EAF5EE]',
    navBottomActiveClass: 'text-[#0F5132]',
    motif: 'leaves',
  },
  {
    id: 'skin',
    tabLabel: 'Skin & Hair',
    eyebrow: 'SKIN & HAIR CARE',
    headline: 'Radiant Skin, Face & Hair Care',
    subheadline: 'Face washes, Haldi-Chandan, Rose Water, Henna & herbal shampoos',
    isDarkHeader: true,
    logoTone: 'light',
    headerBgClass: 'bg-gradient-to-b from-[#4A0817] via-[#660D21] to-[#771228]',
    headerBorderClass: 'border-[#9E2D45]/45',
    navStripBgClass: 'bg-[#570A1B]/95 border-[#8F243B]/45',
    activeTabBarClass: 'bg-[#E6B87A]',
    activeTabTextClass: 'text-white',
    inactiveTabTextClass: 'text-rose-100/75 hover:text-white',
    quickZapClass: 'text-[#15803D] fill-[#15803D]/20',
    pageBgClass: 'bg-gradient-to-b from-[#FAF3F1] via-[#FDF9F6] to-[#F9F6F0]',
    stageBgClass: 'bg-gradient-to-br from-[#52081D] via-[#7A0F2E] to-[#460616]',
    stageBorderClass: 'border-[#D8AE6C]/75',
    stageTitleClass: 'text-white',
    stageEyebrowClass: 'text-[#F6D6A4]',
    stageSubtextClass: 'text-rose-100/90',
    seeAllBtnClass:
      'bg-gradient-to-r from-[#B86E74] to-[#A45960] hover:from-[#C77B82] hover:to-[#B4646B] text-white border border-[#EBC79D]/65',
    discountBadgeClass: 'bg-[#9A1B3E] text-white',
    tileBgClass: 'bg-white hover:bg-white',
    tileBorderClass: 'border-[#EAD0D6]',
    tileTextClass: 'text-[#240B14]',
    tilePriceClass: 'text-[#9A1B3E]',
    accentBadgeClass: 'bg-[#9A1B3E] text-white',
    sectionBgClass: 'bg-gradient-to-r from-[#FDEEF2] via-white to-[#FAF6EC]',
    sectionBorderClass: 'border-[#EAD0D6]',
    cardAccentClass: 'border-[#EBD6DC] hover:border-[#9A1B3E]/60',
    pillActiveClass: 'bg-[#FBE6EC] border-[#9A1B3E] ring-2 ring-[#9A1B3E]/20 text-[#7A1330]',
    ctaBtnClass: 'bg-[#9A1B3E] hover:bg-[#7A1330] text-white border-[#9A1B3E]',
    addBtnClass: 'bg-white hover:bg-[#9A1B3E] text-[#9A1B3E] hover:text-white border-[#C8768C] hover:border-[#9A1B3E]',
    brandTextClass: 'text-[#9A1B3E]',
    cartBarGradient: 'linear-gradient(135deg, #0D4A2F 0%, #14603E 55%, #0A3A24 100%)',
    aiPillClass: 'bg-gradient-to-r from-[#0B3B26] via-[#135337] to-[#0D442C] text-[#FAF8F4] border-[#D4AF5A]/80',
    navBottomBgClass: 'bg-[#FFF9F8]/95 border-[#EAD0D6]',
    navBottomActiveBgClass: 'bg-[#F8E5E8]',
    navBottomActiveClass: 'text-[#A61B3A]',
    stageBgImage: '/themes/skin-stage.webp?v=2',
    christmasBannerImage: '/themes/xmas-skin-banner.webp?v=2',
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
    logoTone: 'light',
    headerBgClass: 'bg-gradient-to-b from-[#073834] via-[#0F524B] to-[#136057]',
    headerBorderClass: 'border-[#3D8F85]/40',
    navStripBgClass: 'bg-[#0C4943]/95 border-[#328077]/40',
    activeTabBarClass: 'bg-[#E3C968]',
    activeTabTextClass: 'text-white',
    inactiveTabTextClass: 'text-teal-100/75 hover:text-white',
    quickZapClass: 'text-[#0E746B] fill-[#0E746B]/15',
    pageBgClass: 'bg-gradient-to-b from-[#EFF9F7] via-[#F6FCFB] to-[#F9F6F0]',
    stageBgClass: 'bg-gradient-to-br from-[#073834] via-[#0F5851] to-[#0A433D]',
    stageBorderClass: 'border-[#D6BF6E]/75',
    stageTitleClass: 'text-white',
    stageEyebrowClass: 'text-[#F3DC8C]',
    stageSubtextClass: 'text-teal-100/90',
    seeAllBtnClass:
      'bg-gradient-to-r from-[#F0D484] to-[#D4B050] hover:from-[#F6DF9A] hover:to-[#DFBA5C] text-[#093632] border border-[#FFF1C4]/75',
    discountBadgeClass: 'bg-[#E6CB65] text-[#103A36]',
    tileBgClass: 'bg-white hover:bg-white',
    tileBorderClass: 'border-[#B9DBD5]',
    tileTextClass: 'text-[#0C2926]',
    tilePriceClass: 'text-[#0E5851]',
    accentBadgeClass: 'bg-[#0E5851] text-white',
    sectionBgClass: 'bg-gradient-to-r from-[#E6F6F3] via-white to-[#FAF6EC]',
    sectionBorderClass: 'border-[#B9DBD5]',
    cardAccentClass: 'border-[#CFE5E1] hover:border-[#0E5851]/60',
    pillActiveClass: 'bg-[#E0F3EF] border-[#0E5851] ring-2 ring-[#0E5851]/20 text-[#0A423C]',
    ctaBtnClass: 'bg-[#0E5851] hover:bg-[#0A423C] text-white border-[#0E5851]',
    addBtnClass: 'bg-white hover:bg-[#0E5851] text-[#0E5851] hover:text-white border-[#7CB7AE] hover:border-[#0E5851]',
    brandTextClass: 'text-[#0E5851]',
    cartBarGradient: 'linear-gradient(135deg, #0B4640 0%, #125F57 55%, #093B36 100%)',
    aiPillClass: 'bg-gradient-to-r from-[#0A413B] via-[#125A52] to-[#0B4640] text-[#FAF8F4] border-[#D6BF6E]/80',
    navBottomBgClass: 'bg-[#F3FAF9]/95 border-[#B9DBD5]',
    navBottomActiveBgClass: 'bg-[#DCF3EF]',
    navBottomActiveClass: 'text-[#0E5851]',
    stageBgImage: '/themes/grooming-stage.webp?v=2',
    stageHighlightPill: 'Fresh Everyday Luxury • Sealed Packs',
    motif: 'mint',
  },
  {
    id: 'vitamins',
    tabLabel: 'Tonics & Care',
    eyebrow: 'TONICS & DAILY VITALITY',
    headline: 'Herbal Tonics, Vitamins & Energy',
    subheadline: 'Brahmi, Shankhpushpi, Iron-Calcium syrups, Moringa, Jamun & Karela',
    isDarkHeader: true,
    logoTone: 'light',
    headerBgClass: 'bg-gradient-to-b from-[#1E103D] via-[#311B5E] to-[#27144D]',
    headerBorderClass: 'border-[#69499E]/45',
    navStripBgClass: 'bg-[#281550]/95 border-[#5A3D8C]/40',
    activeTabBarClass: 'bg-[#E8B949]',
    activeTabTextClass: 'text-white',
    inactiveTabTextClass: 'text-purple-100/75 hover:text-white',
    quickZapClass: 'text-[#15803D] fill-[#15803D]/20',
    pageBgClass: 'bg-gradient-to-b from-[#F5F1FC] via-[#FAF8FD] to-[#F9F6F0]',
    stageBgClass: 'bg-gradient-to-br from-[#28124B] via-[#592D49] to-[#8C5A28]',
    stageBorderClass: 'border-[#DFB55B]/75',
    stageTitleClass: 'text-white',
    stageEyebrowClass: 'text-[#F6D78A]',
    stageSubtextClass: 'text-amber-100/90',
    seeAllBtnClass:
      'bg-gradient-to-r from-[#F0D182] to-[#CE9E42] hover:from-[#F6DC97] hover:to-[#DAA94C] text-[#261144] border border-[#FFF0C2]/75',
    discountBadgeClass: 'bg-[#C98C32] text-white',
    tileBgClass: 'bg-white hover:bg-white',
    tileBorderClass: 'border-[#E5D3B3]',
    tileTextClass: 'text-[#241634]',
    tilePriceClass: 'text-[#B3751D]',
    accentBadgeClass: 'bg-[#C98C32] text-white',
    sectionBgClass: 'bg-gradient-to-r from-[#F3ECFB] via-white to-[#FFF8EB]',
    sectionBorderClass: 'border-[#E5D3B3]',
    cardAccentClass: 'border-[#E6DCF2] hover:border-[#B3751D]/60',
    pillActiveClass: 'bg-[#F3ECFB] border-[#4C247D] ring-2 ring-[#4C247D]/20 text-[#2E1454]',
    ctaBtnClass: 'bg-[#0F5132] hover:bg-[#0A3A23] text-white border-[#0F5132]',
    addBtnClass: 'bg-white hover:bg-[#B87A20] text-[#B3751D] hover:text-white border-[#D9AE68] hover:border-[#B87A20]',
    brandTextClass: 'text-[#B3751D]',
    cartBarGradient: 'linear-gradient(135deg, #0D4A2F 0%, #14603E 55%, #0A3A24 100%)',
    aiPillClass: 'bg-gradient-to-r from-[#0C432B] via-[#145D3E] to-[#0D4930] text-[#FAF8F4] border-[#DFB55B]/80',
    navBottomBgClass: 'bg-[#FAF8FD]/95 border-[#E5D3B3]',
    navBottomActiveBgClass: 'bg-[#FDEBD6]',
    navBottomActiveClass: 'text-[#B3751D]',
    stageBgImage: '/themes/vitamins-stage.webp?v=2',
    stageHighlightPill: 'Daily Vitality • 100% Natural',
    motif: 'festive',
  },
  {
    id: 'winter',
    tabLabel: 'Cold & Flu',
    eyebrow: 'COLD, COUGH & IMMUNITY',
    headline: 'Fast Cough, Cold & Throat Relief',
    subheadline: 'Tulsi-Ardusa cough syrups, honey-vasaka remedies & instant inhalers',
    isDarkHeader: true,
    logoTone: 'gold',
    headerBgClass: 'bg-gradient-to-b from-[#3A1A0C] via-[#5A2A14] to-[#74381B]',
    headerBorderClass: 'border-[#A65E34]/45',
    navStripBgClass: 'bg-[#4A2210]/95 border-[#94512B]/40',
    activeTabBarClass: 'bg-[#E5B869]',
    activeTabTextClass: 'text-white',
    inactiveTabTextClass: 'text-amber-100/75 hover:text-white',
    quickZapClass: 'text-[#9E4620] fill-[#9E4620]/20',
    pageBgClass: 'bg-gradient-to-b from-[#FAF2EA] via-[#FDF8F3] to-[#F9F6F0]',
    stageBgClass: 'bg-gradient-to-br from-[#37180A] via-[#5C2D14] to-[#793F1C]',
    stageBorderClass: 'border-[#DCA95B]/75',
    stageTitleClass: 'text-white',
    stageEyebrowClass: 'text-[#F5D38E]',
    stageSubtextClass: 'text-amber-100/90',
    seeAllBtnClass:
      'bg-gradient-to-r from-[#ECC77D] to-[#CA963D] hover:from-[#F3D390] hover:to-[#D7A248] text-[#2F1406] border border-[#FFE7B3]/70',
    discountBadgeClass: 'bg-[#A64B24] text-white',
    tileBgClass: 'bg-white hover:bg-white',
    tileBorderClass: 'border-[#E2BEA0]',
    tileTextClass: 'text-[#2D1408]',
    tilePriceClass: 'text-[#8E3C1A]',
    accentBadgeClass: 'bg-[#A64B24] text-white',
    sectionBgClass: 'bg-gradient-to-r from-[#F9EDE2] via-white to-[#FFF8EE]',
    sectionBorderClass: 'border-[#E2BEA0]',
    cardAccentClass: 'border-[#E8CEB8] hover:border-[#A64B24]/60',
    pillActiveClass: 'bg-[#F8E7D8] border-[#8E3C1A] ring-2 ring-[#8E3C1A]/20 text-[#5C250E]',
    ctaBtnClass: 'bg-[#8B3B19] hover:bg-[#6E2D12] text-white border-[#B96A3F]',
    addBtnClass: 'bg-white hover:bg-[#9E4620] text-[#8E3C1A] hover:text-white border-[#C98359] hover:border-[#9E4620]',
    brandTextClass: 'text-[#8E3C1A]',
    cartBarGradient: 'linear-gradient(135deg, #3A1D0F 0%, #5B2E17 55%, #34190C 100%)',
    aiPillClass: 'bg-gradient-to-r from-[#3A1C0E] via-[#572B16] to-[#3B1D0F] text-[#FCE6B4] border-[#DCA95B]/80',
    navBottomBgClass: 'bg-[#FDF8F3]/95 border-[#E2BEA0]',
    navBottomActiveBgClass: 'bg-[#F6E5D8]',
    navBottomActiveClass: 'text-[#8E3C1A]',
    stageBgImage: '/themes/winter-stage.webp?v=2',
    stageHighlightPill: 'Quick Immunity Boost • 100% Natural Relief',
    motif: 'warmth',
  },
  {
    id: 'pain',
    tabLabel: 'Pain Relief',
    eyebrow: 'JOINT & MUSCLE RELIEF',
    headline: 'Instant Joint, Back & Muscle Comfort',
    subheadline: 'Fast-acting pain sprays, Ayurvedic massage oils & strong herbal balms',
    isDarkHeader: true,
    logoTone: 'light',
    headerBgClass: 'bg-gradient-to-b from-[#0D1936] via-[#17284E] to-[#142345]',
    headerBorderClass: 'border-[#3A5282]/45',
    navStripBgClass: 'bg-[#132242]/95 border-[#3A5282]/40',
    activeTabBarClass: 'bg-[#E85D2A]',
    activeTabTextClass: 'text-white',
    inactiveTabTextClass: 'text-slate-200/75 hover:text-white',
    quickZapClass: 'text-[#E85D2A] fill-[#E85D2A]/20',
    pageBgClass: 'bg-gradient-to-b from-[#F1F5FB] via-[#FAF7F5] to-[#F9F6F0]',
    stageBgClass: 'bg-gradient-to-br from-[#0E1935] via-[#182647] to-[#26201D]',
    stageBorderClass: 'border-[#D9A760]/70',
    stageTitleClass: 'text-white',
    stageEyebrowClass: 'text-[#F3CE8A]',
    stageSubtextClass: 'text-slate-200/90',
    seeAllBtnClass:
      'bg-gradient-to-r from-[#F3CE8A] to-[#DFAB58] hover:from-[#F8DA9F] hover:to-[#E8B665] text-[#162038] border border-[#FFE8BA]/70',
    discountBadgeClass: 'bg-[#E85D2A] text-white',
    tileBgClass: 'bg-white hover:bg-white',
    tileBorderClass: 'border-[#ECC8B8]',
    tileTextClass: 'text-[#141F36]',
    tilePriceClass: 'text-[#C94B1E]',
    accentBadgeClass: 'bg-[#E85D2A] text-white',
    sectionBgClass: 'bg-gradient-to-r from-[#EEF3FA] via-white to-[#FFF4EE]',
    sectionBorderClass: 'border-[#D5E0F0]',
    cardAccentClass: 'border-[#E6D6CE] hover:border-[#E85D2A]/60',
    pillActiveClass: 'bg-[#16264B] border-[#16264B] ring-2 ring-[#E85D2A]/35 text-white',
    ctaBtnClass: 'bg-[#16264B] hover:bg-[#0F1B38] text-white border-[#3B558A]',
    addBtnClass: 'bg-white hover:bg-[#E85D2A] text-[#C94B1E] hover:text-white border-[#DE8564] hover:border-[#E85D2A]',
    brandTextClass: 'text-[#C94B1E]',
    cartBarGradient: 'linear-gradient(135deg, #122244 0%, #243658 55%, #162442 100%)',
    aiPillClass: 'bg-gradient-to-r from-[#112040] via-[#1D315C] to-[#132345] text-[#FAF8F4] border-[#E0A95C]/80',
    navBottomBgClass: 'bg-[#FAF9F7]/95 border-[#E2D6CE]',
    navBottomActiveBgClass: 'bg-[#FCEAE2]',
    navBottomActiveClass: 'text-[#D65022]',
    stageBgImage: '/themes/pain-stage.webp?v=2',
    stageHighlightPill: 'Fast-Acting Herbal Relief',
    motif: 'warmth',
  },
  {
    id: 'digestion',
    tabLabel: 'Digestion',
    eyebrow: 'DIGESTION & GUT CARE',
    headline: 'Cooling Acidity & Digestive Relief',
    subheadline: 'Natural Sat-Isabgol husk, Pudina pearls & Nimbu Masala Sodacool',
    isDarkHeader: true,
    logoTone: 'light',
    navStripIsLight: true,
    headerBgClass: 'bg-gradient-to-b from-[#0A3C29] via-[#155C40] to-[#1D734E]',
    headerBorderClass: 'border-[#4AA37A]/35',
    navStripBgClass: 'bg-[#E8F6EF]/95 border-[#BEE3CE]',
    activeTabBarClass: 'bg-[#196E43]',
    activeTabTextClass: 'text-white',
    inactiveTabTextClass: 'text-[#174A33] hover:text-[#0B3B25]',
    quickZapClass: 'text-[#0F8A4D] fill-[#0F8A4D]/20',
    pageBgClass: 'bg-gradient-to-b from-[#EEFAF3] via-[#F7FCF9] to-[#F9F6F0]',
    stageBgClass: 'bg-gradient-to-br from-[#0A3B29] via-[#135A40] to-[#0D4A35]',
    stageBorderClass: 'border-[#D4B662]/75',
    stageTitleClass: 'text-white',
    stageEyebrowClass: 'text-[#F2DC96]',
    stageSubtextClass: 'text-emerald-100/90',
    seeAllBtnClass:
      'bg-gradient-to-r from-[#F0D382] to-[#D4AE4E] hover:from-[#F6DE98] hover:to-[#DFB95A] text-[#0B3322] border border-[#FFF0C2]/75',
    discountBadgeClass: 'bg-[#0F9D58] text-white',
    tileBgClass: 'bg-white hover:bg-white',
    tileBorderClass: 'border-[#BBE3CC]',
    tileTextClass: 'text-[#082E1D]',
    tilePriceClass: 'text-[#0B7A43]',
    accentBadgeClass: 'bg-[#0F9D58] text-white',
    sectionBgClass: 'bg-gradient-to-r from-[#E6F8EE] via-white to-[#F0FDFA]',
    sectionBorderClass: 'border-[#BBE3CC]',
    cardAccentClass: 'border-[#C6E8D6] hover:border-[#0F9D58]/60',
    pillActiveClass: 'bg-[#D6F5E4] border-[#0E6A3E] ring-2 ring-[#0E6A3E]/20 text-[#073D23]',
    ctaBtnClass: 'bg-[#0E6A3E] hover:bg-[#0A5330] text-white border-[#0E6A3E]',
    addBtnClass: 'bg-white hover:bg-[#0F8A4D] text-[#0B7A43] hover:text-white border-[#5EB987] hover:border-[#0F8A4D]',
    brandTextClass: 'text-[#0B7A43]',
    cartBarGradient: 'linear-gradient(135deg, #0D4B32 0%, #176947 55%, #0B3F2A 100%)',
    aiPillClass: 'bg-gradient-to-r from-[#0C432D] via-[#145E40] to-[#0D4931] text-[#FAF8F4] border-[#D4B662]/80',
    navBottomBgClass: 'bg-[#F4FCF7]/95 border-[#BBE3CC]',
    navBottomActiveBgClass: 'bg-[#DCF5E7]',
    navBottomActiveClass: 'text-[#0C7A43]',
    stageBgImage: '/themes/digestion-stage.webp?v=2',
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
    logoTone: 'light',
    headerBgClass: 'bg-gradient-to-b from-[#0E0D0B] via-[#1B1710] to-[#17140F]',
    headerBorderClass: 'border-[#C9A24B]/35',
    navStripBgClass: 'bg-[#15120D]/95 border-[#C9A24B]/25',
    activeTabBarClass: 'bg-[#DFB95F]',
    activeTabTextClass: 'text-white',
    inactiveTabTextClass: 'text-amber-100/70 hover:text-white',
    quickZapClass: 'text-[#C99B3B] fill-[#C99B3B]/25',
    pageBgClass: 'bg-gradient-to-b from-[#F8F4E8] via-[#FAF7EE] to-[#F9F6F0]',
    stageBgClass: 'bg-gradient-to-br from-[#13100B] via-[#211A10] to-[#17130C]',
    stageBorderClass: 'border-[#D8B45E]/75',
    stageTitleClass: 'text-white',
    stageEyebrowClass: 'text-[#ECD082]',
    stageSubtextClass: 'text-amber-100/85',
    seeAllBtnClass:
      'bg-gradient-to-r from-[#EAD08A] to-[#CCA048] hover:from-[#F2DC9B] hover:to-[#D6AA50] text-[#1D1609] border border-[#FFF1C4]/70',
    discountBadgeClass: 'bg-[#D8B768] text-[#2F2107]',
    tileBgClass: 'bg-white hover:bg-white',
    tileBorderClass: 'border-[#E2CC96]',
    tileTextClass: 'text-[#1E170B]',
    tilePriceClass: 'text-[#6E5018]',
    accentBadgeClass: 'bg-[#D8B768] text-[#2F2107]',
    sectionBgClass: 'bg-gradient-to-r from-[#FAF2DB] via-white to-[#FAF6EC]',
    sectionBorderClass: 'border-[#E2CC96]',
    cardAccentClass: 'border-[#E5D7B5] hover:border-[#B88F36]/65',
    pillActiveClass: 'bg-[#211A10] border-[#211A10] ring-2 ring-[#DFB95F]/45 text-[#F6DE9B]',
    ctaBtnClass: 'bg-[#2A2113] hover:bg-[#1B150B] text-[#F5D98E] border-[#C9A24B]',
    addBtnClass: 'bg-white hover:bg-[#8E6A20] text-[#6E5018] hover:text-white border-[#C4A054] hover:border-[#8E6A20]',
    brandTextClass: 'text-[#6E5018]',
    cartBarGradient: 'linear-gradient(135deg, #211B11 0%, #3A2E1B 55%, #1D170E 100%)',
    aiPillClass: 'bg-gradient-to-r from-[#1D1810] via-[#312718] to-[#1F1A11] text-[#F7DF9E] border-[#D8B45E]/80',
    navBottomBgClass: 'bg-[#FAF6EC]/95 border-[#E2CC96]',
    navBottomActiveBgClass: 'bg-[#F4EBD6]',
    navBottomActiveClass: 'text-[#6E5018]',
    stageBgImage: '/themes/deals-stage.webp?v=2',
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
