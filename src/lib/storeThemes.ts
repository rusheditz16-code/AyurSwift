import { Product } from '@/types';

export type StoreThemeId =
  | 'all'
  | 'winter'
  | 'skin'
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
  motif: 'leaves' | 'snow' | 'blossom' | 'warmth' | 'mint' | 'festive';
}

export const STORE_THEMES: StoreThemeConfig[] = [
  {
    id: 'all',
    tabLabel: 'All',
    eyebrow: 'AYURSWIFT CLASSIC',
    headline: 'Authentic Ayurvedic Wellness',
    subheadline: '100% genuine sealed stock delivered across Bhavnagar & Gujarat',
    isDarkHeader: false,
    headerBgClass: 'bg-[#FAF8F4]/95',
    headerBorderClass: 'border-[#E5DAC6]',
    navStripBgClass: 'bg-[#F4EDE1]/70 border-[#E6DFD3]',
    activeTabBarClass: 'bg-[#1B2A21]',
    activeTabTextClass: 'text-[#181B18]',
    inactiveTabTextClass: 'text-[#5C5346] hover:text-[#181B18]',
    pageBgClass: 'bg-[#FAF8F4]',
    stageBgClass: 'bg-gradient-to-b from-[#F4EDE1] to-[#FAF8F4]',
    stageBorderClass: 'border-[#E5DAC6]',
    stageTitleClass: 'text-[#181B18]',
    stageEyebrowClass: 'text-[#0C831F]',
    stageSubtextClass: 'text-[#5C5346]',
    tileBgClass: 'bg-white',
    tileBorderClass: 'border-[#E5DAC6]',
    tileTextClass: 'text-[#181B18]',
    tilePriceClass: 'text-[#0C831F]',
    accentBadgeClass: 'bg-[#0C831F] text-white',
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
    pageBgClass: 'bg-gradient-to-b from-[#EFF8FF] via-[#FAF8F4] to-[#FAF8F4]',
    stageBgClass: 'bg-gradient-to-b from-[#C7E8FE] via-[#E1F3FF] to-[#F3FAFF]',
    stageBorderClass: 'border-[#9AD3F8]',
    stageTitleClass: 'text-[#0C4A6E]',
    stageEyebrowClass: 'text-[#0369A1]',
    stageSubtextClass: 'text-[#1E5678]',
    tileBgClass: 'bg-white/90 backdrop-blur-xs',
    tileBorderClass: 'border-[#BAE6FD]',
    tileTextClass: 'text-[#0F2940]',
    tilePriceClass: 'text-[#0369A1]',
    accentBadgeClass: 'bg-[#0284C7] text-white',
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
    pageBgClass: 'bg-gradient-to-b from-[#FFF5F8] via-[#FAF8F4] to-[#FAF8F4]',
    stageBgClass: 'bg-gradient-to-b from-[#FFE0EA] via-[#FFF0F5] to-[#FFF9FB]',
    stageBorderClass: 'border-[#FBCFE8]',
    stageTitleClass: 'text-[#831843]',
    stageEyebrowClass: 'text-[#BE185D]',
    stageSubtextClass: 'text-[#9D174D]/85',
    tileBgClass: 'bg-white/95',
    tileBorderClass: 'border-[#FBCFE8]',
    tileTextClass: 'text-[#3F1225]',
    tilePriceClass: 'text-[#BE185D]',
    accentBadgeClass: 'bg-[#BE185D] text-white',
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
    pageBgClass: 'bg-gradient-to-b from-[#FFFBEB] via-[#FAF8F4] to-[#FAF8F4]',
    stageBgClass: 'bg-gradient-to-b from-[#FDE7A2] via-[#FEF4D1] to-[#FFFDF5]',
    stageBorderClass: 'border-[#FCD34D]',
    stageTitleClass: 'text-[#78350F]',
    stageEyebrowClass: 'text-[#B45309]',
    stageSubtextClass: 'text-[#92400E]',
    tileBgClass: 'bg-white/95',
    tileBorderClass: 'border-[#FDE68A]',
    tileTextClass: 'text-[#451A03]',
    tilePriceClass: 'text-[#B45309]',
    accentBadgeClass: 'bg-[#B45309] text-white',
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
    pageBgClass: 'bg-gradient-to-b from-[#F0FDF4] via-[#FAF8F4] to-[#FAF8F4]',
    stageBgClass: 'bg-gradient-to-b from-[#C4F6D6] via-[#E2FCEB] to-[#F4FFF8]',
    stageBorderClass: 'border-[#86EFAC]',
    stageTitleClass: 'text-[#064E3B]',
    stageEyebrowClass: 'text-[#0C831F]',
    stageSubtextClass: 'text-[#065F46]',
    tileBgClass: 'bg-white/95',
    tileBorderClass: 'border-[#BBF7D0]',
    tileTextClass: 'text-[#052E16]',
    tilePriceClass: 'text-[#0C831F]',
    accentBadgeClass: 'bg-[#0C831F] text-white',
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
    pageBgClass: 'bg-[#FAF8F4]',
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
    const text = `${p.name} ${p.category} ${p.indications} ${p.composition} ${p.form}`.toLowerCase();
    switch (themeId) {
      case 'winter':
        return (
          p.category.toLowerCase().includes('immunity') ||
          p.category.toLowerCase().includes('cold') ||
          /\b(cough|kof|cold|tulsi|ardusa|inhaler|inhelar|sudocoff|throat|honey|balm)\b/.test(text)
        );
      case 'skin':
        return (
          p.category.toLowerCase().includes('skin') ||
          p.category.toLowerCase().includes('hair') ||
          /\b(soap|face\s*wash|scrub|shampoo|lotion|rose|aloe|neem|charcoal|ubtan|shikakai|aritha|antifungal|deo|body\s*spray)\b/.test(
            text
          )
        );
      case 'pain':
        return (
          p.category.toLowerCase().includes('pain') ||
          p.category.toLowerCase().includes('joint') ||
          /\b(balm|pain|diclo|spray|oil|headache|joint|muscle)\b/.test(text) &&
            !/\b(body\s*spray|deo|deodorant)\b/.test(text)
        );
      case 'digestion':
        return (
          p.category.toLowerCase().includes('digestion') ||
          p.category.toLowerCase().includes('vitamin') ||
          p.category.toLowerCase().includes('liver') ||
          /\b(pudina|isabgol|soda|acidity|gas|digestion|glucose|glucolade|vitalux|iron|haematinic|calcium|brahmi|shankhpushpi|energy)\b/.test(
            text
          )
        );
      default:
        return true;
    }
  });
}
