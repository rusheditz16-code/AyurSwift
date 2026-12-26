'use client';

import React, {
  Suspense,
  useState,
  useEffect,
  useMemo,
  useRef,
  useCallback,
  useDeferredValue,
} from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useSearchParams } from 'next/navigation';
import { Header } from '@/components/Header';
import { ProductCard } from '@/components/ProductCard';
import { CategoryFilter } from '@/components/CategoryFilter';
import type { SortKey } from '@/components/CategoryFilter';
import type { LocationInfo } from '@/components/LocationModal';
import { DynamicThemeShowcase } from '@/components/DynamicThemeShowcase';
import { MobileFirstImpressionStrip } from '@/components/MobileFirstImpressionStrip';
import { PullToRefresh } from '@/components/PullToRefresh';
import { AyurConciergeDrawer } from '@/components/AyurConciergeDrawer';
import { LuxurySplashVeil } from '@/components/LuxurySplashVeil';
import {
  initSilkBotanicalTracker,
  triggerSilkBotanicalAddToCart,
  triggerWishlistHeartBurst,
  triggerOrderPlacedCelebration,
} from '@/lib/silkBotanicalCartAnimation';
import { TopBrandsRail } from '@/components/TopBrandsRail';
import { CompactHorizontalShelf } from '@/components/CompactHorizontalShelf';
import type {
  CategoryTransitionDirection,
  CategoryTransitionState,
} from '@/components/CategoryTransitionOverlay';
import { LazyMedicinePackVisual } from '@/components/LazyMedicinePackVisual';
import { AppInstallAndPermissionGate } from '@/components/AppInstallAndPermissionGate';
import {
  CornerRibbonBow,
  DetailedSnowflake,
  GroomingFairyLights,
  PromoCardWatermark,
  SnowCap,
} from '@/components/ChristmasDecorations';
import {
  SeasonalAmbientOverlay,
  SeasonalDividerAccent,
  SeasonalHeroOverlay,
  SeasonalNavTrim,
} from '@/components/SeasonalDecorations';
import { useSeasonalTheme } from '@/lib/useSeasonalTheme';
import {
  WISHLIST_STORAGE_KEY,
  RECENTLY_VIEWED_STORAGE_KEY,
  loadIdListFromStorage,
  saveIdListToStorage,
  recordZeroResultSearch,
} from '@/lib/customerPrefs';

const CartDrawer = dynamic(
  () => import('@/components/CartDrawer').then((m) => m.CartDrawer),
  { ssr: false }
);
const PaymentModal = dynamic(
  () => import('@/components/PaymentModal').then((m) => m.PaymentModal),
  { ssr: false }
);
const MedicineDetailModal = dynamic(
  () => import('@/components/MedicineDetailModal').then((m) => m.MedicineDetailModal),
  { ssr: false }
);
const LocationModal = dynamic(
  () => import('@/components/LocationModal').then((m) => m.LocationModal),
  { ssr: false }
);
const QuickBuyModal = dynamic(
  () => import('@/components/QuickBuyModal').then((m) => m.QuickBuyModal),
  { ssr: false }
);
const MobileFilterDrawer = dynamic(
  () => import('@/components/MobileFilterDrawer').then((m) => m.MobileFilterDrawer),
  { ssr: false }
);
const AccountModal = dynamic(
  () => import('@/components/AccountModal').then((m) => m.AccountModal),
  { ssr: false }
);
const OrderTrackingModal = dynamic(
  () => import('@/components/OrderTrackingModal').then((m) => m.OrderTrackingModal),
  { ssr: false }
);
const ConsentBanner = dynamic(
  () => import('@/components/ConsentBanner').then((m) => m.ConsentBanner),
  { ssr: false }
);
import {
  Product,
  CartItem,
  Order,
  DeliveryType,
  PaymentMethod,
  MerchantSettings,
} from '@/types';
import {
  CATALOG_SYNC_CHANNEL,
  getStoredProducts,
  saveStoredProducts,
  getStoredSettings,
  saveStoredSettings,
  getStoredOrders,
  placeOrderOnServer,
  fetchLiveCatalogFromServer,
  fetchLiveSettingsFromServer,
} from '@/lib/storefrontStore';
import { isBiometricLockEnabled } from '@/lib/secureClientVault';
import {
  DELIVERY_PROMISE,
  isVerifiedProductImageUrl,
} from '@/lib/storeConfig';
import {
  registerAyurSwiftServiceWorker,
  syncExistingPushForOrders,
} from '@/lib/webPushClient';
import {
  getNextSlotCountdownInfo,
  matchesSymptomPill,
  NextSlotCountdownInfo,
  SYMPTOM_RELIEF_PILLS,
} from '@/lib/deliverySlots';
import {
  CANONICAL_CATEGORIES,
  normalizeProductMetadata,
  formatShortCategoryLabel,
  isBrandFilterable,
  normalizeCategoryName,
} from '@/lib/productUtils';
import { smartSearchProducts } from '@/lib/searchUtils';
import {
  filterProductsForTheme,
  getStoreTheme,
  STORE_THEMES,
  StoreThemeConfig,
  StoreThemeId,
} from '@/lib/storeThemes';

const THEME_VISUAL_ACCENTS: Record<
  StoreThemeId,
  { accentHex: string; glowRgba: string; motif: StoreThemeConfig['motif'] }
> = {
  all: { accentHex: '#0F5132', glowRgba: 'rgba(15, 81, 50, 0.28)', motif: 'leaves' },
  skin: { accentHex: '#BE185D', glowRgba: 'rgba(190, 24, 93, 0.28)', motif: 'blossom' },
  grooming: { accentHex: '#E5C158', glowRgba: 'rgba(229, 193, 88, 0.28)', motif: 'festive' },
  vitamins: { accentHex: '#D97706', glowRgba: 'rgba(217, 119, 6, 0.28)', motif: 'leaves' },
  winter: { accentHex: '#0284C7', glowRgba: 'rgba(2, 132, 199, 0.28)', motif: 'snow' },
  pain: { accentHex: '#EA580C', glowRgba: 'rgba(234, 88, 12, 0.28)', motif: 'warmth' },
  digestion: { accentHex: '#059669', glowRgba: 'rgba(5, 150, 105, 0.28)', motif: 'mint' },
  deals: { accentHex: '#EAB308', glowRgba: 'rgba(234, 179, 8, 0.30)', motif: 'festive' },
};

function getCategoryVisualAccent(catName: string): {
  accentHex: string;
  glowRgba: string;
  motif: StoreThemeConfig['motif'];
} {
  const lower = catName.toLowerCase();
  if (/cold|cough|immun|respira|throat|winter/.test(lower)) return THEME_VISUAL_ACCENTS.winter;
  if (/skin|hair|personal|soap|face|beauty|glow/.test(lower)) return THEME_VISUAL_ACCENTS.skin;
  if (/pain|joint|muscle|ortho|balm|headache/.test(lower)) return THEME_VISUAL_ACCENTS.pain;
  if (/digest|gut|stomach|acid|detox|energy|liver/.test(lower)) return THEME_VISUAL_ACCENTS.digestion;
  if (/combo|deal|offer|value/.test(lower)) return THEME_VISUAL_ACCENTS.deals;
  return THEME_VISUAL_ACCENTS.all;
}
import {
  ArrowRight,
  PhoneCall,
  Home,
  LayoutGrid,
  Package,
  Zap,
  Sparkles,
  Activity,
  Leaf,
  HeartPulse,
  Droplets,
  ShieldPlus,
  CheckCircle2,
  MessageCircle,
  Search,
  Truck,
  ChevronRight,
  AlertCircle,
  RefreshCw,
  ShoppingCart,
  Receipt,
  User,
  ShieldCheck,
} from 'lucide-react';

export interface StorefrontClientProps {
  initialProducts: Product[];
  initialSettings: MerchantSettings;
}

const DEFAULT_LOCATION: LocationInfo = {
  area: 'Bhavnagar City',
  city: 'Bhavnagar',
  pincode: '364001',
  dispatchType: 'RAPIDO_CITY',
  estimate: `Scheduled Slot Delivery (${DELIVERY_PROMISE.localSlotsSummary})`,
};

const CATEGORY_CARDS = [
  {
    id: 'Joint & Muscle Pain',
    title: 'Joint & Pain',
    sub: 'Balms, oils & sprays',
    icon: Activity,
    bg: 'bg-amber-50',
    iconColor: 'text-amber-700',
    border: 'border-amber-200/80',
  },
  {
    id: 'Immunity & Cold',
    title: 'Immunity & Cold',
    sub: 'Cough syrups & inhalers',
    icon: ShieldPlus,
    bg: 'bg-sky-50',
    iconColor: 'text-sky-700',
    border: 'border-sky-200/80',
  },
  {
    id: 'Digestion & Acidity',
    title: 'Digestion',
    sub: 'Isabgol, pudina & soda',
    icon: Leaf,
    bg: 'bg-teal-50',
    iconColor: 'text-teal-700',
    border: 'border-teal-200/80',
  },
  {
    id: 'Vitamins & Supplements',
    title: 'Vitamins & Energy',
    sub: 'Iron, calcium & glucose',
    icon: HeartPulse,
    bg: 'bg-rose-50',
    iconColor: 'text-rose-700',
    border: 'border-rose-200/80',
  },
  {
    id: 'Diabetes & Herbal Care',
    title: 'Herbal & Diabetes',
    sub: 'Jamun & karela powders',
    icon: Leaf,
    bg: 'bg-emerald-50',
    iconColor: 'text-emerald-700',
    border: 'border-emerald-200/80',
  },
  {
    id: 'Face Wash & Scrubs',
    title: 'Face Wash & Scrubs',
    sub: 'Cleansers, scrubs & toners',
    icon: Sparkles,
    bg: 'bg-rose-50',
    iconColor: 'text-rose-700',
    border: 'border-rose-200/80',
  },
  {
    id: 'Deodorants & Fragrances',
    title: 'Deodorants & Sprays',
    sub: 'Long-lasting body sprays',
    icon: Droplets,
    bg: 'bg-indigo-50',
    iconColor: 'text-indigo-700',
    border: 'border-indigo-200/80',
  },
  {
    id: 'Skin Care',
    title: 'Skin Care',
    sub: 'Face wash, aloe & creams',
    icon: Sparkles,
    bg: 'bg-pink-50',
    iconColor: 'text-pink-700',
    border: 'border-pink-200/80',
  },
  {
    id: 'Hair Care',
    title: 'Hair Care',
    sub: 'Shampoo, henna & herbs',
    icon: Droplets,
    bg: 'bg-purple-50',
    iconColor: 'text-purple-700',
    border: 'border-purple-200/80',
  },
  {
    id: 'Bath & Soaps',
    title: 'Bath & Soaps',
    sub: 'Neem, haldi & herbal soaps',
    icon: Sparkles,
    bg: 'bg-lime-50',
    iconColor: 'text-lime-700',
    border: 'border-lime-200/80',
  },
  {
    id: 'Oral Care',
    title: 'Oral Care',
    sub: 'Toothpaste & toothbrushes',
    icon: CheckCircle2,
    bg: 'bg-cyan-50',
    iconColor: 'text-cyan-700',
    border: 'border-cyan-200/80',
  },
  {
    id: 'Personal Care',
    title: 'Personal Care',
    sub: 'Deodorants & daily hygiene',
    icon: Package,
    bg: 'bg-indigo-50',
    iconColor: 'text-indigo-700',
    border: 'border-indigo-200/80',
  },
  {
    id: 'Value Combos',
    title: 'Value Combos',
    sub: 'Family saver bundles',
    icon: Zap,
    bg: 'bg-yellow-50',
    iconColor: 'text-yellow-700',
    border: 'border-yellow-200/80',
  },
  {
    id: 'Liver & Detox',
    title: 'Liver & Detox',
    sub: 'Liv.52 & liver support',
    icon: Droplets,
    bg: 'bg-cyan-50',
    iconColor: 'text-cyan-700',
    border: 'border-cyan-200/80',
  },
  {
    id: 'Daily Wellness',
    title: 'Daily Wellness',
    sub: 'Revitalizers & churna',
    icon: HeartPulse,
    bg: 'bg-emerald-50',
    iconColor: 'text-[#0C831F]',
    border: 'border-emerald-200/80',
  },
];

const VALID_PRICE_RANGES = new Set(['ALL', 'UNDER_100', '100_TO_200', 'ABOVE_200']);
const VALID_SORT_KEYS = new Set<SortKey>([
  'FEATURED',
  'PRICE_ASC',
  'PRICE_DESC',
  'DISCOUNT_DESC',
  'NAME_ASC',
]);
const VALID_SYMPTOM_IDS = new Set(SYMPTOM_RELIEF_PILLS.map((p) => p.id));

function computeCatalogFingerprint(list: Product[]): string {
  return list
    .map(
      (p) =>
        `${p.id}:${p.sellingPrice}:${p.mrp}:${p.stockQuantity}:${p.isLive ? 1 : 0}:${p.imageUrl}:${p.category}:${p.badgeText || ''}`
    )
    .join('|');
}

interface StorefrontUrlSyncProps {
  onApplyFilters: (next: {
    q: string;
    category: string;
    brand: string;
    symptom: string;
    price: string;
    sort: SortKey;
  }) => void;
  onOpenTracking: (trackId: string) => void;
  onScrollToCatalog: () => void;
  onUrlHydrated: () => void;
}

function StorefrontUrlSync({
  onApplyFilters,
  onOpenTracking,
  onScrollToCatalog,
  onUrlHydrated,
}: StorefrontUrlSyncProps) {
  const searchParams = useSearchParams();
  const searchParamsString = searchParams.toString();
  const didInitialApplyRef = useRef(false);

  const applyFromSearchString = useCallback(
    (qs: string, shouldScroll: boolean) => {
      const params = new URLSearchParams(qs);
      const qParam = (params.get('q') || '').trim();
      const rawCat = (params.get('category') || '').trim();
      const catParam =
        rawCat && rawCat.toUpperCase() !== 'ALL' ? normalizeCategoryName(rawCat) : 'ALL';
      const rawBrand = (params.get('brand') || '').trim();
      const brandParam = rawBrand && rawBrand.toUpperCase() !== 'ALL' ? rawBrand : 'ALL';
      const rawSymptom = (params.get('symptom') || '').trim();
      const symptomParam =
        rawSymptom && VALID_SYMPTOM_IDS.has(rawSymptom) ? rawSymptom : 'ALL';
      const rawPrice = (params.get('price') || '').trim();
      const priceParam =
        rawPrice && VALID_PRICE_RANGES.has(rawPrice) ? rawPrice : 'ALL';
      const rawSort = (params.get('sort') || '').trim() as SortKey;
      const sortParam: SortKey =
        rawSort && VALID_SORT_KEYS.has(rawSort) ? rawSort : 'FEATURED';
      const trackParam = (params.get('track') || '').trim();

      onApplyFilters({
        q: qParam,
        category: catParam,
        brand: brandParam,
        symptom: symptomParam,
        price: priceParam,
        sort: sortParam,
      });

      if (trackParam) {
        onOpenTracking(trackParam);
        params.delete('track');
        const cleanedQs = params.toString();
        window.history.replaceState(
          null,
          '',
          `${window.location.pathname}${cleanedQs ? `?${cleanedQs}` : ''}${window.location.hash}`
        );
      }

      if (
        shouldScroll &&
        (qParam ||
          catParam !== 'ALL' ||
          brandParam !== 'ALL' ||
          symptomParam !== 'ALL' ||
          priceParam !== 'ALL' ||
          sortParam !== 'FEATURED')
      ) {
        onScrollToCatalog();
      }
    },
    [onApplyFilters, onOpenTracking, onScrollToCatalog]
  );

  useEffect(() => {
    let active = true;
    const isInitial = !didInitialApplyRef.current;
    didInitialApplyRef.current = true;

    Promise.resolve().then(() => {
      if (!active) return;
      applyFromSearchString(searchParamsString, isInitial);
      onUrlHydrated();
    });

    const onPopState = () => {
      applyFromSearchString(window.location.search, false);
    };
    window.addEventListener('popstate', onPopState);
    return () => {
      active = false;
      window.removeEventListener('popstate', onPopState);
    };
  }, [searchParamsString, applyFromSearchString, onUrlHydrated]);

  return null;
}

export function StorefrontClient({
  initialProducts,
  initialSettings,
}: StorefrontClientProps) {
  const ACTIVE_SEASON = useSeasonalTheme();
  const IS_CHRISTMAS = ACTIVE_SEASON.isChristmas;
  const [products, setProducts] = useState<Product[]>(() =>
    initialProducts
      .filter((p) => p.isLive && p.stockQuantity > 0)
      .map(normalizeProductMetadata)
  );
  const [isLoadingCatalog, setIsLoadingCatalog] = useState(false);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [settings, setSettings] = useState<MerchantSettings>(initialSettings);

  // Modals & Drawers
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [cartEverOpened, setCartEverOpened] = useState(false);
  const [checkoutJumpTick, setCheckoutJumpTick] = useState(0);
  const openCart = useCallback((jumpToCheckout = false) => {
    setCartEverOpened(true);
    if (jumpToCheckout) {
      setCheckoutJumpTick((prev) => prev + 1);
    }
    setIsCartOpen(true);
  }, []);
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);
  const [isQuickBuyModalOpen, setIsQuickBuyModalOpen] = useState(false);
  const [isOrderTrackingOpen, setIsOrderTrackingOpen] = useState(false);
  const [initialTrackQuery, setInitialTrackQuery] = useState('');
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [activeOrder, setActiveOrder] = useState<Order | null>(null);
  const [recentOrders, setRecentOrders] = useState<Order[]>([]);
  const [selectedMedicineDetails, setSelectedMedicineDetails] = useState<Product | null>(null);
  const [currentLocation, setCurrentLocation] = useState<LocationInfo>(DEFAULT_LOCATION);
  const [toastText, setToastText] = useState<string | null>(null);
  const [showFirstTimeWelcome, setShowFirstTimeWelcome] = useState(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      if (!window.localStorage.getItem('ayurswift_first_welcome_dismissed_v1')) {
        timer = setTimeout(() => setShowFirstTimeWelcome(true), 0);
      }
    } catch {
      // Ignore storage access errors in private browsing
    }
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, []);

  const dismissFirstTimeWelcome = useCallback(() => {
    setShowFirstTimeWelcome(false);
    try {
      window.localStorage.setItem('ayurswift_first_welcome_dismissed_v1', '1');
    } catch {
      // Ignore storage access errors
    }
  }, []);
  const [nextSlotCountdown, setNextSlotCountdown] = useState<NextSlotCountdownInfo>({
    shortText: DELIVERY_PROMISE.localTimeShort,
    slotLabel: DELIVERY_PROMISE.localSlotsSummary,
    dayType: 'TODAY',
    minutesRemaining: 120,
    countdownText: 'Open for booking',
    isUrgent: false,
  });

  useEffect(() => {
    const refreshNextSlot = () => setNextSlotCountdown(getNextSlotCountdownInfo(new Date()));
    refreshNextSlot();
    const timer = setInterval(refreshNextSlot, 30_000);
    return () => clearInterval(timer);
  }, []);

  // Filters & Sorting
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [activeThemeId, setActiveThemeId] = useState<StoreThemeId>('all');
  const [selectedBrand, setSelectedBrand] = useState('ALL');
  const [selectedSymptom, setSelectedSymptom] = useState('ALL');
  const [selectedPriceRange, setSelectedPriceRange] = useState('ALL');
  const [sortBy, setSortBy] = useState<SortKey>('FEATURED');
  const [isUrlHydrated, setIsUrlHydrated] = useState(false);
  const [categoryTransition, setCategoryTransition] = useState<CategoryTransitionState>({
    nonce: 0,
    direction: 'zoom',
    label: '',
    count: 0,
    accentHex: '#0C831F',
    glowRgba: 'rgba(12, 131, 31, 0.24)',
    motif: 'leaves',
  });
  const [paginationState, setPaginationState] = useState<{ signature: string; limit: number }>({
    signature: '',
    limit: 12,
  });

  // Refs synced with latest cart & catalog for stable ProductCard callbacks
  const cartRef = useRef<CartItem[]>(cart);
  const productsRef = useRef<Product[]>(products);
  const hasServerPropsRef = useRef<boolean>(initialProducts.length > 0);
  const initialProductsRef = useRef<Product[]>(initialProducts);
  const initialSettingsRef = useRef<MerchantSettings>(initialSettings);

  useEffect(() => {
    cartRef.current = cart;
  }, [cart]);
  useEffect(() => {
    productsRef.current = products;
  }, [products]);

  // Preload highest-frequency interactive modal/drawer chunks & every theme's showcase images during idle
  // so tapping Cold & Flu, any section, Cart, BUY, or Product renders instantaneously with zero decode lag.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const navConn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (navConn?.saveData === true) return;

    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    let idleId: number | null = null;
    const warmUp = () => {
      void import('@/components/CartDrawer');
      void import('@/components/MedicineDetailModal');

      const live = productsRef.current.filter((p) => p.isLive && p.stockQuantity > 0);
      const urlSet = new Set<string>();
      const pushPrimaryPhoto = (p: Product) => {
        const u = isVerifiedProductImageUrl(p.imageUrl)
          ? p.imageUrl || ''
          : (p.images || []).find((x) => isVerifiedProductImageUrl(x)) || '';
        if (u) urlSet.add(u);
      };

      for (const themeItem of STORE_THEMES) {
        if (themeItem.id === 'all') continue;
        for (const p of filterProductsForTheme(live, themeItem.id).slice(0, 6)) {
          pushPrimaryPhoto(p);
        }
      }
      for (const p of live.slice(6, 16)) {
        pushPrimaryPhoto(p);
      }

      for (const url of urlSet) {
        const img = new window.Image();
        img.decoding = 'async';
        img.src = url;
        if (typeof img.decode === 'function') {
          void img.decode().catch(() => {});
        }
      }
    };

    const timerId = window.setTimeout(() => {
      if (typeof win.requestIdleCallback === 'function') {
        idleId = win.requestIdleCallback(warmUp, { timeout: 2000 });
      } else {
        warmUp();
      }
    }, 800);

    return () => {
      window.clearTimeout(timerId);
      if (idleId !== null) win.cancelIdleCallback?.(idleId);
    };
  }, []);

  // WhatsApp callback form
  const [callbackPhone, setCallbackPhone] = useState('');
  const [callbackError, setCallbackError] = useState<string | null>(null);
  const [callbackSent, setCallbackSent] = useState(false);

  const catalogRef = useRef<HTMLElement>(null);
  const catalogGridRef = useRef<HTMLDivElement>(null);
  const lastWrittenSearchRef = useRef<string | null>(null);
  const toastTimerRef = useRef<NodeJS.Timeout | null>(null);
  const lastCatalogSyncRef = useRef<number>(0);

  const showToast = useCallback((msg: string) => {
    setToastText(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastText(null), 2600);
  }, []);

  const syncLiveCatalog = useCallback(async (silent = false, forceFresh = false) => {
    const now = Date.now();
    if (silent && !forceFresh && now - lastCatalogSyncRef.current < 20_000) {
      return;
    }
    lastCatalogSyncRef.current = now;
    if (!silent) setIsLoadingCatalog(true);
    setCatalogError(null);
    try {
      const liveProds = await fetchLiveCatalogFromServer(false, forceFresh);
      if (liveProds !== null) {
        const nextFp = computeCatalogFingerprint(liveProds);
        const currFp = computeCatalogFingerprint(productsRef.current);
        if (nextFp !== currFp) {
          setProducts(liveProds);
          const liveMap = new Map(liveProds.map((p) => [p.id, p]));
          setCart((prev) => {
            if (prev.length === 0) return prev;
            const refreshed = prev
              .map((item) => {
                const fresh = liveMap.get(item.product.id);
                if (!fresh || !fresh.isLive || fresh.stockQuantity <= 0) return null;
                return {
                  product: fresh,
                  quantity: Math.min(item.quantity, fresh.stockQuantity),
                };
              })
              .filter((x): x is CartItem => x !== null);
            try {
              localStorage.setItem('ayurswift_cart', JSON.stringify(refreshed));
            } catch {}
            return refreshed;
          });
        }
      } else if (!silent) {
        setCatalogError('Live inventory could not refresh right now. Please tap Retry.');
      }
    } catch {
      if (!silent) {
        setCatalogError('Live inventory could not refresh right now. Please tap Retry.');
      }
    } finally {
      if (!silent) setIsLoadingCatalog(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    let bgIdleId: number | null = null;
    let bgTimerId: ReturnType<typeof setTimeout> | null = null;
    let swIdleId: number | null = null;
    let swTimerId: ReturnType<typeof setTimeout> | null = null;

    Promise.resolve().then(() => {
      if (!active) return;
      try {
        const savedCart =
          localStorage.getItem('ayurswift_cart') || sessionStorage.getItem('ayurswift_cart');
        if (savedCart) {
          const parsedCart = JSON.parse(savedCart);
          setCart(parsedCart);
          cartRef.current = parsedCart;
        }
        const savedLoc = sessionStorage.getItem('ayurswift_location');
        if (savedLoc) setCurrentLocation(JSON.parse(savedLoc));
      } catch {}

      if (hasServerPropsRef.current) {
        // Hydrated from SSR server props: mirror to localStorage & defer silent check past first-fold interaction
        saveStoredProducts(initialProductsRef.current);
        saveStoredSettings(initialSettingsRef.current);

        const runDeferredSync = () => {
          if (!active) return;
          void syncLiveCatalog(true, false);
          fetchLiveSettingsFromServer(false).then((liveSettings) => {
            if (active && liveSettings) {
              setSettings((prev) =>
                JSON.stringify(prev) === JSON.stringify(liveSettings) ? prev : liveSettings
              );
            }
          });
        };
        bgTimerId = setTimeout(() => {
          if (!active) return;
          if (typeof win.requestIdleCallback === 'function') {
            bgIdleId = win.requestIdleCallback(runDeferredSync, { timeout: 5000 });
          } else {
            runDeferredSync();
          }
        }, 25_000);
      } else {
        const cached = getStoredProducts();
        if (cached.length > 0) {
          setProducts(cached);
        }
        setSettings(getStoredSettings());
        void syncLiveCatalog(false, false);
        fetchLiveSettingsFromServer(false).then((liveSettings) => {
          if (active && liveSettings) {
            setSettings((prev) =>
              JSON.stringify(prev) === JSON.stringify(liveSettings) ? prev : liveSettings
            );
          }
        });
      }
    });

    // High-scale sync strategy (0 DB load at 1k-2k shoppers + ~0s owner updates):
    // 1. Same-browser instant BroadcastChannel + localStorage ping -> bypasses CDN for ~0s Admin->Storefront feedback
    // 2. Cross-device background refresh every 90s against Vercel Edge CDN /api/catalog (0 DB hits!)
    let bc: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        bc = new BroadcastChannel(CATALOG_SYNC_CHANNEL);
        bc.onmessage = () => {
          syncLiveCatalog(true, true);
          fetchLiveSettingsFromServer(true).then((liveSettings) => {
            if (liveSettings) {
              setSettings((prev) =>
                JSON.stringify(prev) === JSON.stringify(liveSettings) ? prev : liveSettings
              );
            }
          });
        };
      }
    } catch {}

    const onFocus = () => {
      syncLiveCatalog(true, false);
      fetchLiveSettingsFromServer(false).then((liveSettings) => {
        if (liveSettings) {
          setSettings((prev) =>
            JSON.stringify(prev) === JSON.stringify(liveSettings) ? prev : liveSettings
          );
        }
      });
    };
    const onVisibility = () => {
      if (!document.hidden) syncLiveCatalog(true, false);
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'ayurswift_catalog_ping' || e.key === 'ayurswift_products_v3') {
        syncLiveCatalog(true, true);
      }
      if (e.key === 'ayurswift_catalog_ping' || e.key === 'ayurswift_settings_v2') {
        fetchLiveSettingsFromServer(true).then((liveSettings) => {
          if (liveSettings) {
            setSettings((prev) =>
              JSON.stringify(prev) === JSON.stringify(liveSettings) ? prev : liveSettings
            );
          }
        });
      }
    };

    const cdnRefreshPoll = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      syncLiveCatalog(true, false);
    }, 90_000);

    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('storage', onStorage);

    // Defer AyurSwift PWA Service Worker registration until after window load + idle
    const scheduleSwRegister = () => {
      if (!active) return;
      if (typeof win.requestIdleCallback === 'function') {
        swIdleId = win.requestIdleCallback(
          () => {
            if (active) void registerAyurSwiftServiceWorker();
          },
          { timeout: 4000 }
        );
      } else {
        swTimerId = setTimeout(() => {
          if (active) void registerAyurSwiftServiceWorker();
        }, 3000);
      }
    };

    if (document.readyState === 'complete') {
      scheduleSwRegister();
    } else {
      window.addEventListener('load', scheduleSwRegister, { once: true });
    }

    const onSwMessage = (event: MessageEvent) => {
      const msg = event.data as { type?: string; orderId?: string } | undefined;
      if (msg?.type === 'AYURSWIFT_OPEN_ORDER') {
        setInitialTrackQuery(msg.orderId || '');
        setIsOrderTrackingOpen(true);
      }
    };
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', onSwMessage);
    }

    return () => {
      active = false;
      clearInterval(cdnRefreshPoll);
      if (bgIdleId !== null) win.cancelIdleCallback?.(bgIdleId);
      if (bgTimerId !== null) clearTimeout(bgTimerId);
      if (swIdleId !== null) win.cancelIdleCallback?.(swIdleId);
      if (swTimerId !== null) clearTimeout(swTimerId);
      window.removeEventListener('load', scheduleSwRegister);
      try {
        bc?.close();
      } catch {}
      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', onSwMessage);
      }
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('storage', onStorage);
    };
  }, [syncLiveCatalog]);

  const saveCart = useCallback((newCart: CartItem[]) => {
    cartRef.current = newCart;
    setCart(newCart);
    try {
      localStorage.setItem('ayurswift_cart', JSON.stringify(newCart));
    } catch {}
  }, []);

  const handleSelectLocation = (loc: LocationInfo) => {
    setCurrentLocation(loc);
    try {
      sessionStorage.setItem('ayurswift_location', JSON.stringify(loc));
    } catch {}
    showToast(`Delivery updated to ${loc.area}`);
  };

  // In-stock live products only
  const inStockProducts = useMemo(
    () => products.filter((p) => p.isLive && p.stockQuantity > 0),
    [products]
  );

  const availableCategories = useMemo(() => {
    const counts: Record<string, number> = {};
    inStockProducts.forEach((p) => {
      counts[p.category] = (counts[p.category] || 0) + 1;
    });
    const present = Array.from(new Set(inStockProducts.map((p) => p.category)));
    return present.sort((a, b) => {
      const diff = (counts[b] || 0) - (counts[a] || 0);
      if (diff !== 0) return diff;
      const idxA = CANONICAL_CATEGORIES.indexOf(a);
      const idxB = CANONICAL_CATEGORIES.indexOf(b);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      return a.localeCompare(b);
    });
  }, [inStockProducts]);

  const availableBrands = useMemo(
    () => Array.from(new Set(inStockProducts.map((p) => p.brand))).filter(isBrandFilterable),
    [inStockProducts]
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    inStockProducts.forEach((p) => {
      counts[p.category] = (counts[p.category] || 0) + 1;
    });
    return counts;
  }, [inStockProducts]);

  // Show Health Concern tiles for every live category (preset + custom categories created in Admin)
  const visibleCategoryCards = useMemo(() => {
    const presetCards = CATEGORY_CARDS.filter((c) => (categoryCounts[c.id] || 0) > 0);
    const presetIds = new Set(CATEGORY_CARDS.map((c) => c.id));
    const customThemes = [
      { icon: Leaf, bg: 'bg-emerald-50', iconColor: 'text-[#0C831F]', border: 'border-emerald-200/80' },
      { icon: Sparkles, bg: 'bg-teal-50', iconColor: 'text-teal-700', border: 'border-teal-200/80' },
      { icon: ShieldPlus, bg: 'bg-amber-50', iconColor: 'text-amber-700', border: 'border-amber-200/80' },
      { icon: HeartPulse, bg: 'bg-cyan-50', iconColor: 'text-cyan-700', border: 'border-cyan-200/80' },
    ];
    const customCards = availableCategories
      .filter((cat) => !presetIds.has(cat) && (categoryCounts[cat] || 0) > 0)
      .map((cat, idx) => {
        const theme = customThemes[idx % customThemes.length];
        return {
          id: cat,
          title: formatShortCategoryLabel(cat),
          sub: 'Ayurvedic essentials',
          ...theme,
        };
      });
    return [...presetCards, ...customCards].sort(
      (a, b) => (categoryCounts[b.id] || 0) - (categoryCounts[a.id] || 0)
    );
  }, [availableCategories, categoryCounts]);

  const isFilterActive =
    selectedCategory !== 'ALL' ||
    selectedBrand !== 'ALL' ||
    selectedSymptom !== 'ALL' ||
    selectedPriceRange !== 'ALL' ||
    searchQuery.trim().length > 0;

  const activeFilterCount =
    (selectedCategory !== 'ALL' ? 1 : 0) +
    (selectedBrand !== 'ALL' ? 1 : 0) +
    (selectedSymptom !== 'ALL' ? 1 : 0) +
    (selectedPriceRange !== 'ALL' ? 1 : 0);

  const activeDispatchType: DeliveryType = currentLocation.dispatchType || 'RAPIDO_CITY';

  const activeTheme = useMemo(() => getStoreTheme(activeThemeId), [activeThemeId]);

  const productsByTheme = useMemo(() => {
    const map = {} as Record<StoreThemeId, Product[]>;
    for (const themeItem of STORE_THEMES) {
      map[themeItem.id] = filterProductsForTheme(inStockProducts, themeItem.id);
    }
    return map;
  }, [inStockProducts]);

  const themeScopedProducts = productsByTheme[activeThemeId] || inStockProducts;

  const painAndDigestionProducts = useMemo(() => {
    const merged = [...(productsByTheme.pain || []), ...(productsByTheme.digestion || [])];
    const seen = new Set<string>();
    return merged.filter((p) => {
      if (seen.has(p.id)) return false;
      seen.add(p.id);
      return true;
    });
  }, [productsByTheme]);

  const [vectorMatchIds, setVectorMatchIds] = useState<string[]>([]);

  useEffect(() => {
    const q = deferredSearchQuery.trim();
    if (q.length < 4) {
      Promise.resolve().then(() => setVectorMatchIds([]));
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      fetch(`/api/search/vector?q=${encodeURIComponent(q)}`, { signal: controller.signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.mode === 'pgvector' && Array.isArray(data.ids)) {
            setVectorMatchIds(data.ids);
          } else {
            setVectorMatchIds([]);
          }
        })
        .catch(() => {});
    }, 320);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [deferredSearchQuery]);

  const filteredProducts = useMemo(() => {
    const result = themeScopedProducts.filter((p) => {
      if (
        selectedCategory !== 'ALL' &&
        p.category.toLowerCase() !== selectedCategory.toLowerCase()
      ) {
        return false;
      }
      if (selectedBrand !== 'ALL' && p.brand.toLowerCase() !== selectedBrand.toLowerCase()) {
        return false;
      }
      if (selectedSymptom !== 'ALL' && !matchesSymptomPill(p, selectedSymptom)) return false;
      if (selectedPriceRange === 'UNDER_100' && p.sellingPrice >= 100) return false;
      if (
        selectedPriceRange === '100_TO_200' &&
        (p.sellingPrice < 100 || p.sellingPrice > 200)
      ) {
        return false;
      }
      if (selectedPriceRange === 'ABOVE_200' && p.sellingPrice <= 200) return false;
      return true;
    });

    let searched = deferredSearchQuery.trim()
      ? smartSearchProducts(result, deferredSearchQuery)
      : result;

    if (deferredSearchQuery.trim().length >= 4 && vectorMatchIds.length > 0) {
      const seen = new Set(searched.map((p) => p.id));
      const byId = new Map(result.map((p) => [p.id, p]));
      const extra = vectorMatchIds
        .filter((id) => !seen.has(id))
        .map((id) => byId.get(id))
        .filter((p): p is Product => Boolean(p));
      if (extra.length > 0) {
        searched = [...searched, ...extra];
      }
    }

    switch (sortBy) {
      case 'PRICE_ASC':
        searched.sort((a, b) => a.sellingPrice - b.sellingPrice);
        break;
      case 'PRICE_DESC':
        searched.sort((a, b) => b.sellingPrice - a.sellingPrice);
        break;
      case 'DISCOUNT_DESC':
        searched.sort((a, b) => {
          const discA = a.mrp > 0 ? (a.mrp - a.sellingPrice) / a.mrp : 0;
          const discB = b.mrp > 0 ? (b.mrp - b.sellingPrice) / b.mrp : 0;
          return discB - discA;
        });
        break;
      case 'NAME_ASC':
        searched.sort((a, b) => a.name.localeCompare(b.name));
        break;
      case 'FEATURED':
      default:
        break;
    }

    return searched;
  }, [
    themeScopedProducts,
    selectedCategory,
    selectedBrand,
    selectedSymptom,
    selectedPriceRange,
    deferredSearchQuery,
    sortBy,
    vectorMatchIds,
  ]);

  const filterSignature = `${activeThemeId}|${selectedCategory}|${selectedBrand}|${selectedSymptom}|${selectedPriceRange}|${deferredSearchQuery.trim()}|${sortBy}`;
  const visibleProductCount =
    paginationState.signature === filterSignature ? paginationState.limit : 12;
  const displayedProducts = useMemo(
    () => filteredProducts.slice(0, visibleProductCount),
    [filteredProducts, visibleProductCount]
  );

  // Cart totals
  const cartCount = cart.reduce((acc, item) => acc + item.quantity, 0);
  const cartSubtotal = cart.reduce(
    (acc, item) => acc + item.product.sellingPrice * item.quantity,
    0
  );
  const cartTotalMrp = cart.reduce((acc, item) => acc + item.product.mrp * item.quantity, 0);
  const cartSavings = Math.max(0, cartTotalMrp - cartSubtotal);
  const cartQuantityById = useMemo(
    () => new Map(cart.map((item) => [item.product.id, item.quantity])),
    [cart]
  );

  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [recentlyViewedIds, setRecentlyViewedIds] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    initSilkBotanicalTracker();
    Promise.resolve().then(() => {
      if (!active) return;
      try {
        setWishlistIds(loadIdListFromStorage(WISHLIST_STORAGE_KEY));
        setRecentlyViewedIds(loadIdListFromStorage(RECENTLY_VIEWED_STORAGE_KEY));
      } catch {
        // ignore storage errors
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const q = deferredSearchQuery.trim();
    if (q.length >= 3 && filteredProducts.length === 0) {
      const timer = window.setTimeout(() => {
        recordZeroResultSearch(q);
      }, 900);
      return () => window.clearTimeout(timer);
    }
  }, [deferredSearchQuery, filteredProducts.length]);

  const handleToggleWishlist = useCallback((productId: string) => {
    setWishlistIds((prev) => {
      const adding = !prev.includes(productId);
      if (adding) triggerWishlistHeartBurst();
      const next = adding
        ? [productId, ...prev]
        : prev.filter((id) => id !== productId);
      saveIdListToStorage(WISHLIST_STORAGE_KEY, next);
      return next;
    });
  }, []);

  const handleShareProduct = useCallback((product: Product) => {
    const shareUrl = `${window.location.origin}/product/${encodeURIComponent(product.id)}`;
    const text = `Check out ${product.name} at ₹${product.sellingPrice} (MRP ₹${product.mrp}) on AyurSwift: ${shareUrl}`;
    if (navigator.share) {
      navigator.share({ title: product.name, text, url: shareUrl }).catch(() => {});
    } else {
      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
    }
  }, []);

  const recentlyViewedProducts = useMemo(() => {
    if (recentlyViewedIds.length === 0) return [];
    const byId = new Map(products.map((p) => [p.id, p]));
    return recentlyViewedIds.map((id) => byId.get(id)).filter((p): p is Product => Boolean(p));
  }, [recentlyViewedIds, products]);

  const handleViewDetails = useCallback((p: Product) => {
    setSelectedMedicineDetails(p);
    setRecentlyViewedIds((prev) => {
      const next = [p.id, ...prev.filter((id) => id !== p.id)].slice(0, 8);
      saveIdListToStorage(RECENTLY_VIEWED_STORAGE_KEY, next);
      return next;
    });
  }, []);

  const handleAddToCart = useCallback(
    (product: Product) => {
      if (!product.isLive || product.stockQuantity <= 0) {
        showToast('This item is currently out of stock');
        return;
      }
      const currentCart = cartRef.current;
      const existing = currentCart.find((item) => item.product.id === product.id);
      let updated: CartItem[];
      if (existing) {
        if (existing.quantity >= product.stockQuantity) {
          showToast('Maximum order quantity reached for this item');
          return;
        }
        updated = currentCart.map((item) =>
          item.product.id === product.id
            ? { product, quantity: item.quantity + 1 }
            : item
        );
      } else {
        updated = [...currentCart, { product, quantity: 1 }];
      }
      saveCart(updated);
      triggerSilkBotanicalAddToCart({ imageUrl: product.imageUrl });
    },
    [saveCart, showToast]
  );

  const handleAddMultipleToCart = useCallback(
    (itemsToAdd: Product[]) => {
      const currentCart = [...cartRef.current];
      let addedCount = 0;
      for (const product of itemsToAdd) {
        if (!product.isLive || product.stockQuantity <= 0) continue;
        const idx = currentCart.findIndex((i) => i.product.id === product.id);
        if (idx >= 0) {
          if (currentCart[idx].quantity < product.stockQuantity) {
            currentCart[idx] = { product, quantity: currentCart[idx].quantity + 1 };
            addedCount++;
          }
        } else {
          currentCart.push({ product, quantity: 1 });
          addedCount++;
        }
      }
      if (addedCount > 0) {
        saveCart(currentCart);
      }
    },
    [saveCart]
  );

  const handleBuyNow = useCallback(
    (product: Product) => {
      if (!product.isLive || product.stockQuantity <= 0) {
        showToast('This item is currently out of stock');
        return;
      }
      const currentCart = cartRef.current;
      const existing = currentCart.find((item) => item.product.id === product.id);
      if (!existing) {
        saveCart([...currentCart, { product, quantity: 1 }]);
      }
      setSelectedMedicineDetails(null);
      openCart(true);
    },
    [openCart, saveCart, showToast]
  );

  const handleUpdateQuantity = useCallback(
    (productId: string, quantity: number) => {
      const currentCart = cartRef.current;
      if (quantity <= 0) {
        saveCart(currentCart.filter((item) => item.product.id !== productId));
      } else {
        const product =
          productsRef.current.find((p) => p.id === productId) ||
          currentCart.find((i) => i.product.id === productId)?.product;
        if (!product) return;
        const finalQty = Math.min(quantity, product.stockQuantity);
        saveCart(
          currentCart.map((item) =>
            item.product.id === productId ? { product, quantity: finalQty } : item
          )
        );
      }
    },
    [saveCart]
  );

  const handleReorder = (items: { productId: string; quantity: number }[]) => {
    const updated: CartItem[] = cart.map((item) => ({ ...item }));
    let addedCount = 0;

    items.forEach(({ productId, quantity }) => {
      const product = products.find((p) => p.id === productId);
      if (product && product.isLive && product.stockQuantity > 0) {
        const idx = updated.findIndex((i) => i.product.id === productId);
        if (idx >= 0) {
          const nextQty = Math.min(updated[idx].quantity + quantity, product.stockQuantity);
          if (nextQty > updated[idx].quantity) addedCount += nextQty - updated[idx].quantity;
          updated[idx] = { product, quantity: nextQty };
        } else {
          const nextQty = Math.min(quantity, product.stockQuantity);
          if (nextQty > 0) {
            updated.push({ product, quantity: nextQty });
            addedCount += nextQty;
          }
        }
      }
    });

    if (addedCount === 0) {
      showToast('Previous items are currently out of stock');
      return;
    }

    saveCart(updated);
    openCart();
    showToast(`Added ${addedCount} available ${addedCount === 1 ? 'item' : 'items'} to cart`);
  };

  const handleClearCart = () => saveCart([]);

  useEffect(() => {
    let active = true;
    initSilkBotanicalTracker();
    Promise.resolve().then(() => {
      if (!active) return;
      try {
        if (!isBiometricLockEnabled()) {
          const stored = getStoredOrders();
          if (Array.isArray(stored) && stored.length > 0) {
            setRecentOrders(stored.slice(0, 10));
          }
        }
      } catch {}
    });
    return () => {
      active = false;
    };
  }, []);

  const { latestOrder, reorderableProducts } = useMemo(() => {
    if (recentOrders.length === 0 || inStockProducts.length === 0) {
      return { latestOrder: null as Order | null, reorderableProducts: [] as Product[] };
    }
    const inStockMap = new Map(inStockProducts.map((p) => [p.id, p]));
    const seen = new Set<string>();
    const list: Product[] = [];
    for (const ord of recentOrders) {
      for (const item of ord.items || []) {
        const prod = inStockMap.get(item.productId);
        if (prod && !seen.has(prod.id)) {
          seen.add(prod.id);
          list.push(prod);
          if (list.length >= 6) break;
        }
      }
      if (list.length >= 6) break;
    }
    return { latestOrder: recentOrders[0] || null, reorderableProducts: list };
  }, [recentOrders, inStockProducts]);

  const fireCategoryTransition = useCallback(
    (payload: {
      direction: CategoryTransitionDirection;
      label: string;
      count: number;
      accentHex: string;
      glowRgba: string;
      motif: StoreThemeConfig['motif'];
    }) => {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try {
          navigator.vibrate(8);
        } catch {
          // ignore unsupported haptic contexts
        }
      }
      setCategoryTransition((prev) => ({
        nonce: prev.nonce + 1,
        ...payload,
      }));
    },
    []
  );

  const handleResetFilters = () => {
    const hadFilter =
      activeThemeId !== 'all' ||
      selectedCategory !== 'ALL' ||
      selectedSymptom !== 'ALL' ||
      selectedBrand !== 'ALL';
    setActiveThemeId('all');
    setSelectedCategory('ALL');
    setSelectedBrand('ALL');
    setSelectedSymptom('ALL');
    setSelectedPriceRange('ALL');
    setSearchQuery('');
    setSortBy('FEATURED');
    if (hadFilter) {
      fireCategoryTransition({
        direction: 'left',
        label: 'All Remedies',
        count: inStockProducts.length,
        ...THEME_VISUAL_ACCENTS.all,
      });
    }
  };

  const handleSelectTheme = useCallback(
    (nextTheme: StoreThemeId) => {
      if (nextTheme === activeThemeId && selectedCategory === 'ALL' && selectedSymptom === 'ALL') {
        return;
      }
      const prevIdx = STORE_THEMES.findIndex((t) => t.id === activeThemeId);
      const nextIdx = STORE_THEMES.findIndex((t) => t.id === nextTheme);
      const direction: CategoryTransitionDirection =
        prevIdx >= 0 && nextIdx >= 0 && nextIdx !== prevIdx
          ? nextIdx > prevIdx
            ? 'right'
            : 'left'
          : 'zoom';
      const nextThemeCfg = getStoreTheme(nextTheme);
      const nextCount = (productsByTheme[nextTheme] || inStockProducts).length;

      setActiveThemeId(nextTheme);
      setSelectedCategory('ALL');
      setSelectedBrand('ALL');
      setSelectedSymptom('ALL');
      setSelectedPriceRange('ALL');
      setSearchQuery('');
      setSortBy(nextTheme === 'deals' ? 'DISCOUNT_DESC' : 'FEATURED');
      fireCategoryTransition({
        direction,
        label: nextTheme === 'all' ? 'All Remedies' : nextThemeCfg.tabLabel,
        count: nextCount,
        ...THEME_VISUAL_ACCENTS[nextTheme],
      });
      if (typeof window !== 'undefined' && window.scrollY > 60) {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    },
    [
      activeThemeId,
      selectedCategory,
      selectedSymptom,
      productsByTheme,
      inStockProducts,
      fireCategoryTransition,
    ]
  );

  const handleSelectCategory = useCallback(
    (nextCat: string, preferredDirection?: CategoryTransitionDirection) => {
      setSelectedSymptom('ALL');
      if (nextCat === selectedCategory) return;
      let direction: CategoryTransitionDirection = preferredDirection || 'zoom';
      if (!preferredDirection && selectedCategory !== 'ALL' && nextCat !== 'ALL') {
        const prevIdx = availableCategories.indexOf(selectedCategory);
        const nextIdx = availableCategories.indexOf(nextCat);
        if (prevIdx >= 0 && nextIdx >= 0 && nextIdx !== prevIdx) {
          direction = nextIdx > prevIdx ? 'right' : 'left';
        }
      } else if (!preferredDirection && nextCat === 'ALL') {
        direction = 'left';
      }

      const nextCount =
        nextCat === 'ALL'
          ? inStockProducts.length
          : inStockProducts.filter((p) => p.category.toLowerCase() === nextCat.toLowerCase())
              .length;
      const visual = nextCat === 'ALL' ? THEME_VISUAL_ACCENTS.all : getCategoryVisualAccent(nextCat);

      setSelectedCategory(nextCat);
      fireCategoryTransition({
        direction,
        label: nextCat === 'ALL' ? 'All Categories' : formatShortCategoryLabel(nextCat),
        count: nextCount,
        ...visual,
      });
    },
    [selectedCategory, availableCategories, inStockProducts, fireCategoryTransition]
  );

  const handleSelectSymptom = useCallback(
    (nextSymptom: string) => {
      if (nextSymptom === selectedSymptom) return;
      const prevIdx = SYMPTOM_RELIEF_PILLS.findIndex((p) => p.id === selectedSymptom);
      const nextIdx = SYMPTOM_RELIEF_PILLS.findIndex((p) => p.id === nextSymptom);
      const direction: CategoryTransitionDirection =
        nextSymptom === 'ALL'
          ? 'left'
          : prevIdx >= 0 && nextIdx >= 0 && nextIdx !== prevIdx
          ? nextIdx > prevIdx
            ? 'right'
            : 'left'
          : 'zoom';

      const pill = SYMPTOM_RELIEF_PILLS.find((p) => p.id === nextSymptom);
      const nextCount =
        nextSymptom === 'ALL'
          ? inStockProducts.length
          : inStockProducts.filter((p) => matchesSymptomPill(p, nextSymptom)).length;
      const visual =
        nextSymptom === 'ALL'
          ? THEME_VISUAL_ACCENTS.all
          : getCategoryVisualAccent(pill?.label || nextSymptom);

      setSelectedSymptom(nextSymptom);
      fireCategoryTransition({
        direction,
        label: pill ? pill.label : 'All Remedies',
        count: nextCount,
        ...visual,
      });
    },
    [selectedSymptom, inStockProducts, fireCategoryTransition]
  );

  const scrollToCatalog = useCallback(() => {
    if (typeof window === 'undefined') return;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (!catalogRef.current) return;
        const headerOffset = window.innerWidth < 768 ? 156 : 124;
        const offset =
          catalogRef.current.getBoundingClientRect().top + window.scrollY - headerOffset;
        window.scrollTo({ top: Math.max(0, offset), behavior: 'smooth' });
      });
    });
  }, []);

  const handleApplyUrlFilters = useCallback(
    (next: {
      q: string;
      category: string;
      brand: string;
      symptom: string;
      price: string;
      sort: SortKey;
    }) => {
      setSearchQuery(next.q);
      setSelectedCategory(next.category);
      setSelectedBrand(next.brand);
      setSelectedSymptom(next.symptom);
      setSelectedPriceRange(next.price);
      setSortBy(next.sort);
    },
    []
  );

  const handleOpenTrackingFromUrl = useCallback((trackId: string) => {
    setInitialTrackQuery(trackId);
    setIsOrderTrackingOpen(true);
  }, []);

  const handleMarkUrlHydrated = useCallback(() => {
    setIsUrlHydrated(true);
  }, []);

  // Canonicalize brand casing once live brands arrive so dropdown/pills reflect URL brand cleanly
  useEffect(() => {
    if (selectedBrand === 'ALL' || availableBrands.length === 0) return;
    const match = availableBrands.find(
      (b) => b.toLowerCase() === selectedBrand.toLowerCase()
    );
    if (match && match !== selectedBrand) {
      let active = true;
      Promise.resolve().then(() => {
        if (active) setSelectedBrand(match);
      });
      return () => {
        active = false;
      };
    }
  }, [availableBrands, selectedBrand]);

  // Pure-compositor interruptible grid glide on section/category switch (zero card DOM remounts)
  useEffect(() => {
    if (categoryTransition.nonce <= 0 || typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const gridEl = catalogGridRef.current;
    if (!gridEl || typeof gridEl.animate !== 'function') return;

    const fromTransform =
      categoryTransition.direction === 'left'
        ? 'translate3d(-14px, 4px, 0)'
        : categoryTransition.direction === 'right'
        ? 'translate3d(14px, 4px, 0)'
        : 'translate3d(0, 8px, 0) scale(0.985)';

    const anim = gridEl.animate(
      [
        { opacity: 0.6, transform: fromTransform },
        { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
      ],
      { duration: 180, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
    );
    return () => {
      anim.cancel();
    };
  }, [categoryTransition.nonce, categoryTransition.direction]);

  // Sync active filter & sort state into shareable URL query parameters (debounced to avoid mid-animation loops)
  useEffect(() => {
    if (!isUrlHydrated || typeof window === 'undefined') return;
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams(window.location.search);

      if (searchQuery.trim()) params.set('q', searchQuery.trim());
      else params.delete('q');

      if (selectedCategory !== 'ALL') params.set('category', selectedCategory);
      else params.delete('category');

      if (selectedBrand !== 'ALL') params.set('brand', selectedBrand);
      else params.delete('brand');

      if (selectedSymptom !== 'ALL') params.set('symptom', selectedSymptom);
      else params.delete('symptom');

      if (selectedPriceRange !== 'ALL') params.set('price', selectedPriceRange);
      else params.delete('price');

      if (sortBy !== 'FEATURED') params.set('sort', sortBy);
      else params.delete('sort');

      const qs = params.toString();
      if (lastWrittenSearchRef.current === qs) return;
      const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`;
      const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      if (nextUrl !== currentUrl) {
        lastWrittenSearchRef.current = qs;
        window.history.replaceState(null, '', nextUrl);
      }
    }, 120);
    return () => window.clearTimeout(timer);
  }, [
    isUrlHydrated,
    searchQuery,
    selectedCategory,
    selectedBrand,
    selectedSymptom,
    selectedPriceRange,
    sortBy,
  ]);

  const handlePlaceOrder = async (orderData: {
    customerName: string;
    customerPhone: string;
    deliveryType: DeliveryType;
    deliverySlotId?: string;
    deliverySlotDate?: string;
    deliveryAddress: string;
    city: string;
    pincode: string;
    landmark?: string;
    paymentMethod: PaymentMethod;
    idempotencyKey?: string;
    guardToken?: string;
    guardSolution?: string;
    website?: string;
    useCoins?: boolean;
    couponCode?: string;
  }) => {
    const order = await placeOrderOnServer({
      customerName: orderData.customerName,
      customerPhone: orderData.customerPhone,
      deliveryType: orderData.deliveryType,
      deliverySlotId: orderData.deliverySlotId,
      deliverySlotDate: orderData.deliverySlotDate,
      deliveryAddress: orderData.deliveryAddress,
      city: orderData.city,
      pincode: orderData.pincode,
      landmark: orderData.landmark,
      paymentMethod: orderData.paymentMethod,
      items: cart.map((item) => ({
        productId: item.product.id,
        quantity: item.quantity,
      })),
      idempotencyKey: orderData.idempotencyKey,
      guardToken: orderData.guardToken,
      guardSolution: orderData.guardSolution,
      website: orderData.website,
      useCoins: orderData.useCoins,
      couponCode: orderData.couponCode,
    });

    setIsCartOpen(false);
    setActiveOrder(order);
    triggerOrderPlacedCelebration();
    setRecentOrders((prev) => [order, ...prev.filter((o) => o.id !== order.id)].slice(0, 10));
    syncLiveCatalog(true, true);
    void syncExistingPushForOrders([order.id], 'PLACED');
  };

  const handleCallbackSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = callbackPhone.replace(/\D/g, '');
    if (!/^[6-9]\d{9}$/.test(clean)) {
      setCallbackError('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    setCallbackError(null);
    const waDigits = (settings.merchantWhatsApp || '919624766242').replace(/\D/g, '');
    const message = encodeURIComponent(
      `Hello AyurSwift! I want to order Ayurvedic medicines via WhatsApp. My phone number is: ${clean}.`
    );
    window.open(`https://wa.me/${waDigits}?text=${message}`, '_blank');
    setCallbackSent(true);
    setTimeout(() => setCallbackSent(false), 3500);
  };

  const isLocal = activeDispatchType !== 'COURIER_OUTSIDE';
  const minOrderValue = settings.minOrderValue ?? 149;
  const amountToMinOrder = Math.max(0, Math.ceil(minOrderValue - cartSubtotal));
  const amountToFreeDelivery = Math.max(0, Math.ceil(settings.cityFreeDeliveryAbove - cartSubtotal));
  const activeSymptomLabel =
    selectedSymptom !== 'ALL'
      ? SYMPTOM_RELIEF_PILLS.find((p) => p.id === selectedSymptom)?.label || ''
      : '';
  const merchantPhoneClean = (settings.merchantWhatsApp || '919624766242').replace(/\D/g, '');
  const formattedHelpline =
    merchantPhoneClean.length === 12 && merchantPhoneClean.startsWith('91')
      ? `+91 ${merchantPhoneClean.slice(2, 7)} ${merchantPhoneClean.slice(7)}`
      : `+${merchantPhoneClean}`;

  return (
    <div
      className={`min-h-screen ${activeTheme.pageBgClass} text-gray-900 flex flex-col font-sans pb-40 md:pb-12 transition-colors duration-150`}
    >
      <Suspense fallback={null}>
        <StorefrontUrlSync
          onApplyFilters={handleApplyUrlFilters}
          onOpenTracking={handleOpenTrackingFromUrl}
          onScrollToCatalog={scrollToCatalog}
          onUrlHydrated={handleMarkUrlHydrated}
        />
      </Suspense>

      {/* 1. Compact Header + Clearly Separated Category Navigation Bar */}
      <LuxurySplashVeil />
      <SeasonalAmbientOverlay season={ACTIVE_SEASON.id} />
      <PullToRefresh onRefresh={() => syncLiveCatalog(true, true)} />
      <AppInstallAndPermissionGate />
      <Header
        cart={cart}
        cartCount={cartCount}
        cartTotal={cartSubtotal}
        onOpenCart={() => openCart()}
        onAddToCart={handleAddToCart}
        onUpdateQuantity={handleUpdateQuantity}
        settings={settings}
        searchQuery={searchQuery}
        onSearchChange={(q) => {
          setSearchQuery(q);
          if (q.trim()) scrollToCatalog();
        }}
        selectedCategory={selectedCategory}
        onSelectCategory={(cat) => {
          handleSelectCategory(cat);
          scrollToCatalog();
        }}
        selectedBrand={selectedBrand}
        onSelectBrand={(brand) => {
          setSelectedBrand(brand);
          scrollToCatalog();
        }}
        availableCategories={availableCategories}
        nextSlotCountdown={nextSlotCountdown}
        currentLocation={currentLocation}
        onOpenLocationModal={() => setIsLocationModalOpen(true)}
        onOpenQuickBuyModal={() => setIsQuickBuyModalOpen(true)}
        onOpenAccountModal={() => setIsAccountModalOpen(true)}
        products={products}
        onSelectProduct={handleViewDetails}
        activeThemeId={activeThemeId}
        onSelectTheme={handleSelectTheme}
        categorySwitchNonce={categoryTransition.nonce}
        categorySwitchAccent={categoryTransition.accentHex}
      />

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-3 sm:px-5 pt-3 sm:pt-5 flex-1 w-full space-y-5 sm:space-y-8">
        {/* Mobile-First Symptom Quick-Chips (Homepage All View only — keeps Category Themes ultra-clean) */}
        {activeThemeId === 'all' && (
          <MobileFirstImpressionStrip
            activeTheme={activeTheme}
            activeThemeId={activeThemeId}
            onSelectTheme={handleSelectTheme}
          />
        )}
        {/* Cart Abandonment Recovery / Quick Resume Strip */}
        {cart.length > 0 && !isCartOpen && (
          <div className="p-3 rounded-2xl bg-[#FAF7F0] border border-[#E6DFD3] shadow-[0_6px_24px_rgba(19,78,58,0.05)] flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 font-bold text-[#134E3A]">
              <ShoppingCart className="w-4 h-4 text-[#B88A44] shrink-0" />
              <span>
                You have <strong>{cartCount} item{cartCount > 1 ? 's' : ''}</strong> (₹{cartSubtotal}) saved in your cart
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => openCart()}
                className={`px-3.5 py-1.5 rounded-full font-extrabold text-[11px] transition cursor-pointer shadow-2xs ${activeTheme.ctaBtnClass}`}
              >
                Resume Checkout →
              </button>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(
                  `My saved AyurSwift cart (${cartCount} items, ₹${cartSubtotal}):\n${cart
                    .map((i) => `• ${i.product.name} x${i.quantity}`)
                    .join('\n')}\nResume here: https://www.ayurswift.in`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white border border-[#E6DFD3] text-[#134E3A] font-bold text-[11px] hover:bg-[#F3EFE6] transition"
              >
                <MessageCircle className="w-3.5 h-3.5 text-[#134E3A]" />
                <span>WhatsApp</span>
              </a>
            </div>
          </div>
        )}

        {/* Catalog Sync Error Banner (if server sync failed) */}
        {catalogError && (
          <div
            role="status"
            className="bg-amber-50 border border-amber-200 text-amber-950 rounded-2xl px-4 py-3 flex items-center justify-between gap-3 text-xs"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
              <span className="font-semibold">{catalogError}</span>
            </div>
            <button
              type="button"
              onClick={() => syncLiveCatalog(false)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-amber-300 hover:bg-amber-100 font-bold text-amber-950 shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>
          </div>
        )}

        {/* 2. Dynamic Mood Theme Showcase OR Signature Royal Botanical Entrance Stage */}
        {!isFilterActive && activeThemeId !== 'all' ? (
          <DynamicThemeShowcase
            theme={activeTheme}
            products={themeScopedProducts}
            cartQuantityById={cartQuantityById}
            onAddToCart={handleAddToCart}
            onUpdateQuantity={handleUpdateQuantity}
            onViewDetails={handleViewDetails}
            onResetTheme={() => handleSelectTheme('all')}
            onSwitchTheme={handleSelectTheme}
            onExploreAll={scrollToCatalog}
            transitionDirection={categoryTransition.direction}
          />
        ) : !isFilterActive && (
          <section aria-label="AyurSwift classic pharmacy banner" className="space-y-2.5">
            {showFirstTimeWelcome && (
              <div
                role="status"
                className="flex items-center justify-between gap-2.5 rounded-2xl bg-gradient-to-r from-[#FFFDF7] via-[#FAF3E1] to-[#FFFDF7] border border-[#D4AF37]/55 px-3.5 py-2 shadow-[0_6px_18px_-10px_rgba(143,107,38,0.45)]"
              >
                <p className="text-[11px] sm:text-xs font-semibold text-[#0F3D2B] leading-snug">
                  <span className="text-[#B8892E] font-extrabold mr-1" aria-hidden="true">✦</span>
                  <span className="font-extrabold text-[#0B2E1E]">Welcome to AyurSwift</span>
                  <span className="text-[#4B5E54]"> — {ACTIVE_SEASON.welcomeTagline}</span>
                </p>
                <button
                  type="button"
                  onClick={dismissFirstTimeWelcome}
                  aria-label="Dismiss welcome banner"
                  className="shrink-0 w-6 h-6 rounded-full inline-flex items-center justify-center text-[#5F6F66] hover:text-[#0B2E1E] hover:bg-[#EBDDB8]/50 transition-colors cursor-pointer text-xs font-bold leading-none"
                >
                  <span aria-hidden="true">✕</span>
                </button>
              </div>
            )}
            <div className="relative pt-1">
              {IS_CHRISTMAS && (
                <>
                  <SnowCap className="absolute -top-[1px] left-5 w-[105px] h-[14px] z-20" />
                  <SnowCap className="absolute top-[1px] right-7 w-[58px] h-[11px] z-20" />
                </>
              )}
              <div
                style={
                  !IS_CHRISTMAS && ACTIVE_SEASON.id !== 'classic'
                    ? { background: ACTIVE_SEASON.heroGlowGradient }
                    : undefined
                }
                className={`relative overflow-hidden rounded-[22px] ${IS_CHRISTMAS ? 'xmas-hero-card' : 'bg-gradient-to-br from-[#093220] via-[#0F452D] to-[#0A3824]'} text-[#FAF8F4] p-4 sm:px-6 sm:py-5 shadow-[0_14px_34px_-12px_rgba(9,36,24,0.52)]`}
              >
                {/* Royal Inset Antique-Gold Hairline Frame */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-[5px] rounded-[17px] border border-[#D4AF37]/65"
                />
                <SeasonalHeroOverlay season={ACTIVE_SEASON.id} />

                {/* Delicate Etched Botanical Leaf Line-Art (Classic Mode Only — never over festive studio photos) */}
                {ACTIVE_SEASON.id === 'classic' && (
                  <>
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 220 140"
                      fill="none"
                      className="pointer-events-none absolute -top-2 -right-2 w-44 sm:w-56 h-auto opacity-25"
                    >
                      <path
                        d="M210 10C170 25 145 55 125 95M175 24C165 12 150 10 138 18C148 28 162 32 175 24ZM156 44C144 36 128 38 118 48C130 56 146 54 156 44ZM186 48C198 42 210 46 216 58C204 62 192 58 186 48ZM166 72C178 68 192 74 198 88C184 90 172 84 166 72ZM142 68C130 62 116 66 108 78C122 84 134 78 142 68Z"
                        stroke="#D4AF37"
                        strokeWidth="1.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 180 120"
                      fill="none"
                      className="pointer-events-none absolute -bottom-3 -left-3 w-36 sm:w-44 h-auto opacity-20"
                    >
                      <path
                        d="M12 112C44 92 72 68 96 36M38 92C26 84 22 70 30 58C42 66 46 80 38 92ZM60 72C50 62 48 48 58 38C68 48 70 62 60 72ZM56 96C68 98 80 92 88 80C76 78 64 84 56 96Z"
                        stroke="#D4AF37"
                        strokeWidth="1.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </>
                )}

              <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-5">
                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsLocationModalOpen(true)}
                      className="tap-spring inline-flex items-center gap-2 bg-[#0A301F]/80 hover:bg-[#0E3F29] border border-[#D4AF37]/65 px-3 py-1 rounded-full text-[11px] sm:text-xs font-bold text-[#FAF8F4] shadow-[inset_0_1px_0_rgba(255,255,255,0.18)] cursor-pointer max-w-full"
                    >
                      {isLocal ? (
                        <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                          <span className="relative inline-flex rounded-full h-2 w-2 bg-[#10B981] shadow-[0_0_8px_#10B981]" />
                        </span>
                      ) : (
                        <Truck className="w-3.5 h-3.5 text-[#F3E5AB] shrink-0" aria-hidden="true" />
                      )}
                      <span className="truncate">
                        {isLocal
                          ? `${nextSlotCountdown.shortText} • ${currentLocation.area}`
                          : `All-India Courier (${DELIVERY_PROMISE.courierTimeShort})`}
                      </span>
                    </button>
                  </div>

                  {ACTIVE_SEASON.id !== 'classic' && (
                    <div className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#F5DFA8]/95 flex items-center gap-1">
                      <span aria-hidden="true">✦</span>
                      <span>{ACTIVE_SEASON.label}</span>
                    </div>
                  )}
                  <h1 className="font-display font-bold text-[25px] sm:text-[32px] text-[#FAF8F4] tracking-[0.005em] leading-[1.08] max-w-[245px] sm:max-w-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.35)]">
                    Pure <span className="italic font-semibold text-[#F5DFA8]">Ayurveda</span>, Delivered Swift.
                  </h1>
                </div>

                <div className="grid grid-cols-2 sm:flex items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsQuickBuyModalOpen(true)}
                    className="tap-spring xmas-gold-sheen relative overflow-hidden sm:min-w-[148px] bg-gradient-to-b from-[#F5E2A6] via-[#E0C172] to-[#C69E47] hover:brightness-105 text-[#09291B] border border-[#FFF4CE]/85 font-extrabold text-xs sm:text-[13px] px-4 py-2.5 rounded-2xl inline-flex items-center justify-center gap-1.5 shadow-[0_6px_18px_rgba(212,175,55,0.28),inset_0_1px_0_rgba(255,255,255,0.75)] cursor-pointer whitespace-nowrap"
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Quick Order</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsOrderTrackingOpen(true)}
                    className="tap-spring sm:min-w-[148px] bg-gradient-to-b from-[#235941]/80 to-[#143D2B]/90 hover:from-[#2A684D]/85 hover:to-[#184833]/95 text-[#FAF8F4] border border-[#D4AF37]/75 font-bold text-xs sm:text-[13px] px-4 py-2.5 rounded-2xl inline-flex items-center justify-center gap-1.5 shadow-[0_6px_18px_rgba(0,0,0,0.22),inset_0_1px_0_rgba(255,255,255,0.16)] cursor-pointer whitespace-nowrap"
                  >
                    <Receipt className="w-4 h-4 text-[#F3E5AB] shrink-0" aria-hidden="true" />
                    <span>Track Order</span>
                  </button>
                </div>
              </div>
              </div>
            </div>
          </section>
        )}

        {/* 3. Compact Classic Shop by Concern Strip */}
        {!isFilterActive && visibleCategoryCards.length > 0 && (
          <section aria-labelledby="health-concern-heading" className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2
                  id="health-concern-heading"
                  className="font-serif font-bold text-base sm:text-lg text-[#181B18] tracking-tight"
                >
                  Shop by Category
                </h2>
                <span aria-hidden="true" className="w-8 h-[1.5px] bg-gradient-to-r from-[#D4AF37] to-transparent" />
                <SeasonalDividerAccent season={ACTIVE_SEASON.id} />
              </div>
              <button
                type="button"
                onClick={() => handleSelectTheme('deals')}
                className={`text-[11.5px] font-bold hover:underline inline-flex items-center gap-1 cursor-pointer shrink-0 transition-colors ${activeTheme.brandTextClass}`}
              >
                <span>Top Deals</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
              {visibleCategoryCards.map((cat) => {
                const Icon = cat.icon;
                const count = categoryCounts[cat.id] || 0;
                const isSelected = selectedCategory === cat.id;
                const catFirstPhoto = inStockProducts
                  .filter((p) => p.category.toLowerCase() === cat.id.toLowerCase())
                  .map((p) =>
                    isVerifiedProductImageUrl(p.imageUrl)
                      ? p.imageUrl
                      : (p.images || []).find((u) => isVerifiedProductImageUrl(u)) || ''
                  )
                  .find(Boolean);

                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      handleSelectCategory(isSelected ? 'ALL' : cat.id, isSelected ? 'left' : 'zoom');
                      scrollToCatalog();
                    }}
                    aria-pressed={isSelected}
                    className={`tap-spring group relative overflow-hidden shrink-0 px-2.5 py-2 rounded-xl border text-left transition-all duration-200 cursor-pointer flex items-center gap-2.5 ${
                      isSelected
                        ? `${activeTheme.pillActiveClass} shadow-xs`
                        : IS_CHRISTMAS
                        ? 'xmas-frost-card hover:shadow-xs'
                        : `bg-white ${activeTheme.cardAccentClass} hover:shadow-xs`
                    }`}
                  >
                    {IS_CHRISTMAS && (
                      <>
                        <SnowCap className="absolute -top-[1px] left-2 w-[42px] h-[9px]" />
                        <DetailedSnowflake
                          color="#7AA2B8"
                          className="absolute -bottom-1 right-1 w-[26px] h-[26px] opacity-30"
                        />
                      </>
                    )}
                    {catFirstPhoto ? (
                      <div className="w-9 h-9 rounded-lg overflow-hidden bg-[#F8F6F2] ring-1 ring-black/[0.06] shrink-0">
                        <img
                          src={catFirstPhoto}
                          alt=""
                          width={36}
                          height={36}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover object-center scale-[1.08] transition-transform duration-300 group-hover:scale-[1.14]"
                        />
                      </div>
                    ) : (
                      <div
                        className={`w-9 h-9 rounded-lg ${cat.bg} border ${cat.border} ${cat.iconColor} flex items-center justify-center shrink-0`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                    )}

                    <div className="min-w-0 pr-0.5">
                      <div className="font-extrabold text-xs text-[#181B18] leading-tight whitespace-nowrap">
                        {cat.title}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1 text-[10px] font-semibold text-[#5C5346] tabular-nums">
                        {isSelected ? (
                          <CheckCircle2 className="w-3 h-3 text-[#0C831F] shrink-0" />
                        ) : (
                          <span>
                            {count} {count === 1 ? 'remedy' : 'remedies'}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* 3b. Seasonal & Curated Wellness Collections (Real Catalog Packshots) */}
        {!isFilterActive && activeThemeId === 'all' && (
          <section aria-label="Curated wellness collections" className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {(
              [
                {
                  id: 'skin',
                  badge: 'BOTANICAL GLOW',
                  title: 'Skin, Face & Hair Care',
                  tone: IS_CHRISTMAS
                    ? 'xmas-promo-blush text-[#1B2A21]'
                    : 'from-[#FFE4EC] to-[#FFF9FB] border-[#FBCFE8] text-[#831843]',
                  pill: IS_CHRISTMAS ? 'bg-[#B91C1C] text-white' : 'bg-[#BE185D] text-white',
                  subTone: IS_CHRISTMAS ? 'text-[#7F1D1D]' : 'opacity-80',
                  xmasVariant: 'blush' as const,
                  bow: 'red' as const,
                },
                {
                  id: 'grooming',
                  badge: 'LUXURY GROOMING',
                  title: 'Bath Soaps, Deos & Oral',
                  tone: IS_CHRISTMAS
                    ? 'xmas-promo-pine text-white'
                    : 'from-[#0F172A] to-[#1E3252] border-[#E5C158]/40 text-[#FEF3C7]',
                  pill: IS_CHRISTMAS ? 'bg-[#FACC15] text-[#1B2A21]' : 'bg-[#E5C158] text-[#0F172A]',
                  subTone: IS_CHRISTMAS ? 'text-[#D2E0DA]' : 'opacity-80',
                  xmasVariant: 'pine' as const,
                  bow: null,
                },
                {
                  id: 'vitamins',
                  badge: 'DAILY VITALITY',
                  title: 'Herbal Tonics & Vitamins',
                  tone: IS_CHRISTMAS
                    ? 'xmas-promo-gold text-[#1B2A21]'
                    : 'from-[#FEF0C4] to-[#FFFDF5] border-[#FDE68A] text-[#78350F]',
                  pill: IS_CHRISTMAS ? 'bg-[#B88224] text-white' : 'bg-[#D97706] text-white',
                  subTone: IS_CHRISTMAS ? 'text-[#664A16]' : 'opacity-80',
                  xmasVariant: 'gold' as const,
                  bow: 'gold' as const,
                },
              ] as const
            ).map((col) => {
              const colItems = productsByTheme[col.id] || [];
              if (colItems.length === 0) return null;
              const thumb = colItems
                .map((p) =>
                  isVerifiedProductImageUrl(p.imageUrl)
                    ? p.imageUrl || ''
                    : (p.images || []).find((u) => isVerifiedProductImageUrl(u)) || ''
                )
                .find(Boolean);
              return (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => handleSelectTheme(col.id)}
                  className={`tap-spring group relative overflow-hidden rounded-[20px] ${
                    IS_CHRISTMAS ? col.tone : `border bg-gradient-to-br ${col.tone}`
                  } p-3.5 flex items-center justify-between gap-3 text-left transition-shadow hover:shadow-sm cursor-pointer`}
                >
                  {IS_CHRISTMAS && (
                    <>
                      <SnowCap className="absolute -top-[1px] left-4 w-[70px] h-[10px]" />
                      {col.xmasVariant === 'pine' && <GroomingFairyLights />}
                      <PromoCardWatermark variant={col.xmasVariant} />
                    </>
                  )}
                  <div className="relative z-10 min-w-0 space-y-1">
                    <span className={`inline-block text-[9px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full ${col.pill}`}>
                      {col.badge}
                    </span>
                    <div className="font-display font-bold text-[18px] leading-tight truncate">{col.title}</div>
                    <div className={`text-[11.5px] font-semibold tabular-nums ${col.subTone}`}>
                      {colItems.length} remedies • Explore →
                    </div>
                  </div>
                  {thumb && (
                    <div className="relative z-10 shrink-0 w-16 h-16">
                      <div className={`w-full h-full rounded-[14px] overflow-hidden bg-white ${IS_CHRISTMAS && col.xmasVariant === 'pine' ? 'border-2 border-white/80 shadow-lg' : 'border-2 border-white shadow-md'}`}>
                        <img
                          src={thumb}
                          alt={col.title}
                          width={64}
                          height={64}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover object-center scale-[1.08] transition-transform duration-200 group-hover:scale-[1.14]"
                        />
                      </div>
                      {IS_CHRISTMAS && col.bow && <CornerRibbonBow variant={col.bow} />}
                    </div>
                  )}
                </button>
              );
            })}
          </section>
        )}

        {/* 3c. JioMart / Blinkit-Style Top Brands Rail & Compact Quick-Pick Shelves */}
        {!isFilterActive && activeThemeId === 'all' && (
          <div className="space-y-5">
            <TopBrandsRail
              products={inStockProducts}
              selectedBrand={selectedBrand}
              onSelectBrand={(brand) => {
                setSelectedBrand(brand);
                if (brand !== 'ALL') scrollToCatalog();
              }}
            />

            {recentlyViewedProducts.length > 0 && (
              <CompactHorizontalShelf
                title="Recently Viewed"
                products={recentlyViewedProducts}
                cartQuantityById={cartQuantityById}
                deliveryBadgeText={isLocal ? nextSlotCountdown.shortText : DELIVERY_PROMISE.courierTimeShort}
                onAddToCart={handleAddToCart}
                onUpdateQuantity={handleUpdateQuantity}
                onViewDetails={handleViewDetails}
                onViewAll={scrollToCatalog}
                theme={activeTheme}
              />
            )}

            <CompactHorizontalShelf
              title="Top Picks For Skin, Face & Hair"
              products={productsByTheme.skin || []}
              cartQuantityById={cartQuantityById}
              deliveryBadgeText={isLocal ? nextSlotCountdown.shortText : DELIVERY_PROMISE.courierTimeShort}
              onAddToCart={handleAddToCart}
              onUpdateQuantity={handleUpdateQuantity}
              onViewDetails={handleViewDetails}
              onViewAll={() => handleSelectTheme('skin')}
              theme={activeTheme}
            />

            <CompactHorizontalShelf
              title="Top Picks For Bath, Deos & Grooming"
              products={productsByTheme.grooming || []}
              cartQuantityById={cartQuantityById}
              deliveryBadgeText={isLocal ? nextSlotCountdown.shortText : DELIVERY_PROMISE.courierTimeShort}
              onAddToCart={handleAddToCart}
              onUpdateQuantity={handleUpdateQuantity}
              onViewDetails={handleViewDetails}
              onViewAll={() => handleSelectTheme('grooming')}
              theme={activeTheme}
            />

            <CompactHorizontalShelf
              title="Top Picks For Herbal Tonics & Vitality"
              products={productsByTheme.vitamins || []}
              cartQuantityById={cartQuantityById}
              deliveryBadgeText={isLocal ? nextSlotCountdown.shortText : DELIVERY_PROMISE.courierTimeShort}
              onAddToCart={handleAddToCart}
              onUpdateQuantity={handleUpdateQuantity}
              onViewDetails={handleViewDetails}
              onViewAll={() => handleSelectTheme('vitamins')}
              theme={activeTheme}
            />

            <CompactHorizontalShelf
              title="Top Picks For Cold, Pain & Digestion"
              products={[...(productsByTheme.winter || []), ...painAndDigestionProducts]}
              cartQuantityById={cartQuantityById}
              deliveryBadgeText={isLocal ? nextSlotCountdown.shortText : DELIVERY_PROMISE.courierTimeShort}
              onAddToCart={handleAddToCart}
              onUpdateQuantity={handleUpdateQuantity}
              onViewDetails={handleViewDetails}
              onViewAll={() => handleSelectTheme('winter')}
              theme={activeTheme}
            />
          </div>
        )}

        {/* 4b. 1-Tap Repeat Last Order ("Order Again") for Returning Customers */}
        {!isFilterActive && latestOrder && reorderableProducts.length > 0 && (
          <section
            aria-labelledby="order-again-heading"
            className={`rounded-2xl ${activeTheme.sectionBgClass} border ${activeTheme.sectionBorderClass} p-3.5 sm:p-4 space-y-3 shadow-2xs transition-colors duration-300`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div>
                <div
                  className={`inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider transition-colors ${activeTheme.brandTextClass}`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Welcome Back • 1-Tap Reorder</span>
                </div>
                <h2
                  id="order-again-heading"
                  className="font-extrabold text-base sm:text-lg text-[#181B18] tracking-tight"
                >
                  Order Again from Your Recent Purchase
                </h2>
              </div>
              <button
                type="button"
                onClick={() =>
                  handleReorder(
                    latestOrder.items.map((i) => ({
                      productId: i.productId,
                      quantity: i.quantity,
                    }))
                  )
                }
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-extrabold text-xs shadow-xs transition-all duration-300 active:scale-95 cursor-pointer ${activeTheme.ctaBtnClass}`}
              >
                <span>Reorder Last Order ({latestOrder.items.length} items)</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
              {reorderableProducts.map((product) => {
                const qty = cartQuantityById.get(product.id) ?? 0;
                return (
                  <ProductCard
                    key={`reorder-${product.id}`}
                    product={product}
                    quantityInCart={qty}
                    onAddToCart={handleAddToCart}
                    onUpdateQuantity={handleUpdateQuantity}
                    onViewDetails={handleViewDetails}
                    onBuyNow={handleBuyNow}
                    dispatchType={activeDispatchType}
                    compact
                    theme={activeTheme}
                    isWishlisted={wishlistIds.includes(product.id)}
                    onToggleWishlist={handleToggleWishlist}
                    onShareProduct={handleShareProduct}
                  />
                );
              })}
            </div>
          </section>
        )}

        {/* 4. Unified Medicine Catalog (Products Visible Directly on Screen 1) */}
        <section
          ref={catalogRef}
          aria-labelledby="catalog-section-heading"
          className="scroll-mt-28 space-y-3"
        >
          {/* Clean Breadcrumb (Only When Filtered) + Classic Heading & Count */}
          <div className="space-y-1">
            {isFilterActive && (
              <nav aria-label="Catalog breadcrumb" className="flex items-center gap-1.5 text-xs text-gray-500 font-semibold flex-wrap">
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="hover:text-[#0C831F] cursor-pointer rounded"
                >
                  Home
                </button>
                <ChevronRight className="w-3.5 h-3.5 text-gray-400" aria-hidden="true" />
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="hover:text-[#0C831F] cursor-pointer rounded"
                >
                  All Remedies
                </button>
                {selectedSymptom !== 'ALL' && (
                  <>
                    <ChevronRight className="w-3.5 h-3.5 text-gray-400" aria-hidden="true" />
                    <span className="text-[#0C831F] font-bold">{activeSymptomLabel}</span>
                  </>
                )}
                {selectedCategory !== 'ALL' && (
                  <>
                    <ChevronRight className="w-3.5 h-3.5 text-gray-400" aria-hidden="true" />
                    <span className="text-[#0C831F] font-bold">{selectedCategory}</span>
                  </>
                )}
                {selectedBrand !== 'ALL' && (
                  <>
                    <ChevronRight className="w-3.5 h-3.5 text-gray-400" aria-hidden="true" />
                    <span className="text-[#0F766E] font-bold">{selectedBrand}</span>
                  </>
                )}
              </nav>
            )}

            <div className="flex flex-wrap items-end justify-between gap-2">
              <div
                key={`cat-heading-${categoryTransition.nonce}`}
                className={
                  categoryTransition.nonce > 0
                    ? categoryTransition.direction === 'left'
                      ? 'animate-cat-heading-left'
                      : categoryTransition.direction === 'right'
                      ? 'animate-cat-heading-right'
                      : 'animate-cat-heading-zoom'
                    : undefined
                }
              >
                <h2
                  id="catalog-section-heading"
                  className="font-extrabold text-lg sm:text-xl text-[#181B18] tracking-tight"
                >
                  {searchQuery.trim()
                    ? `Search results for "${searchQuery}"`
                    : selectedSymptom !== 'ALL'
                    ? `${activeSymptomLabel} Remedies`
                    : selectedCategory !== 'ALL'
                    ? selectedCategory
                    : selectedBrand !== 'ALL'
                    ? `${selectedBrand} Remedies`
                    : 'Ayurvedic & OTC Remedies'}
                </h2>
                <p className="text-xs text-[#5C5346] mt-0.5 font-medium tabular-nums">
                  {isLoadingCatalog && products.length === 0 ? (
                    <span>Loading live in-stock remedies...</span>
                  ) : (
                    <>
                      Showing <strong className="text-[#181B18]">{filteredProducts.length}</strong>{' '}
                      of <strong className="text-[#181B18]">{inStockProducts.length}</strong>{' '}
                      in-stock remedies
                    </>
                  )}
                </p>
              </div>
              {!isFilterActive && sortBy !== 'DISCOUNT_DESC' && (
                <button
                  type="button"
                  onClick={() => setSortBy('DISCOUNT_DESC')}
                  className={`text-xs font-bold hover:underline inline-flex items-center gap-1 cursor-pointer shrink-0 transition-colors ${activeTheme.brandTextClass}`}
                >
                  <span>Highest Discounts</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Seamless 1-Tap Relief Pills */}
          <div
            role="region"
            aria-label="Filter by relief need"
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
          >
            {SYMPTOM_RELIEF_PILLS.map((pill) => {
              const active = selectedSymptom === pill.id;
              return (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => handleSelectSymptom(active ? 'ALL' : pill.id)}
                  aria-pressed={active}
                  className={`tap-spring whitespace-nowrap px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer shrink-0 border ${
                    active
                      ? 'bg-[#1B2A21] border-[#1B2A21] text-[#FAF8F4] shadow-2xs scale-[1.03]'
                      : 'bg-white border-[#E5DAC6] text-[#4A463E] hover:border-[#1B2A21]/50 hover:text-[#181B18]'
                  }`}
                >
                  {pill.label}
                </button>
              );
            })}
          </div>

          <CategoryFilter
            categories={availableCategories}
            brands={availableBrands}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            selectedCategory={selectedCategory}
            onSelectCategory={(cat) => handleSelectCategory(cat)}
            selectedBrand={selectedBrand}
            onSelectBrand={setSelectedBrand}
            selectedSymptomLabel={activeSymptomLabel}
            onClearSymptom={() => handleSelectSymptom('ALL')}
            selectedPriceRange={selectedPriceRange}
            onSelectPriceRange={setSelectedPriceRange}
            sortBy={sortBy}
            onSortChange={setSortBy}
            activeFilterCount={activeFilterCount}
            onResetFilters={handleResetFilters}
            onOpenMobileFilter={() => setIsMobileFilterOpen(true)}
            resultCount={filteredProducts.length}
            totalCount={inStockProducts.length}
            isLoading={isLoadingCatalog && products.length === 0}
          />

          {/* Loading Skeleton (only if products array is empty during initial fetch) */}
          {isLoadingCatalog && products.length === 0 ? (
            <div
              aria-busy="true"
              aria-label="Loading remedies"
              className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4"
            >
              {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                <div
                  key={n}
                  className="bg-white rounded-2xl border border-gray-200 overflow-hidden animate-pulse"
                >
                  <div className="aspect-[4/5] bg-gray-100" />
                  <div className="p-4 space-y-2.5">
                    <div className="h-3 w-1/3 bg-gray-200 rounded" />
                    <div className="h-4 w-5/6 bg-gray-200 rounded" />
                    <div className="h-3 w-1/2 bg-gray-100 rounded" />
                    <div className="h-8 w-full bg-gray-100 rounded-xl mt-3" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="bg-white rounded-3xl border border-gray-200 p-10 text-center space-y-3 shadow-2xs">
              <div className="w-12 h-12 rounded-2xl bg-gray-100 text-gray-500 flex items-center justify-center mx-auto">
                <Search className="w-6 h-6" />
              </div>
              <h3 className="font-extrabold text-gray-950 text-base">
                {inStockProducts.length === 0
                  ? 'Store catalog is being updated'
                  : 'No matching in-stock medicines found'}
              </h3>
              <p className="text-xs text-gray-600 max-w-sm mx-auto">
                {inStockProducts.length === 0
                  ? 'New Ayurvedic products are being added right now. Need something urgently? Send your list directly on WhatsApp.'
                  : 'Try clearing a filter or send your medicine name to our Bhavnagar desk via Quick Buy.'}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                {inStockProducts.length > 0 && (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="bg-[#0C831F] hover:bg-[#096B19] text-white text-xs font-extrabold px-5 py-2.5 rounded-xl transition-all shadow-xs cursor-pointer"
                  >
                    Reset All Filters
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsQuickBuyModalOpen(true)}
                  className="bg-teal-50 hover:bg-teal-100 border border-teal-200 text-teal-900 text-xs font-extrabold px-4 py-2.5 rounded-xl transition-all cursor-pointer"
                >
                  Request on WhatsApp
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div
                ref={catalogGridRef}
                className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4"
              >
                {displayedProducts.map((product, idx) => {
                  const qty = cartQuantityById.get(product.id) ?? 0;
                  return (
                    <ProductCard
                      key={product.id}
                      product={product}
                      quantityInCart={qty}
                      onAddToCart={handleAddToCart}
                      onUpdateQuantity={handleUpdateQuantity}
                      onViewDetails={handleViewDetails}
                      onBuyNow={handleBuyNow}
                      dispatchType={activeDispatchType}
                      priority={idx < (categoryTransition.nonce > 0 ? 8 : 6)}
                      theme={activeTheme}
                      isWishlisted={wishlistIds.includes(product.id)}
                      onToggleWishlist={handleToggleWishlist}
                      onShareProduct={handleShareProduct}
                    />
                  );
                })}
              </div>

              {filteredProducts.length > visibleProductCount && (
                <div className="flex justify-center pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      setPaginationState((prev) => ({
                        signature: filterSignature,
                        limit: (prev.signature === filterSignature ? prev.limit : 12) + 16,
                      }))
                    }
                    className={`inline-flex items-center gap-2 px-6 py-2.5 rounded-2xl border font-extrabold text-xs sm:text-sm shadow-2xs transition-colors duration-300 cursor-pointer ${activeTheme.addBtnClass}`}
                  >
                    <span>
                      Load More Remedies ({filteredProducts.length - visibleProductCount} more)
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          )}
        </section>

        {/* 5. Compact Classic WhatsApp Help Footer Strip */}
        <section
          aria-labelledby="whatsapp-assist-heading"
          className={`bg-white border ${activeTheme.sectionBorderClass} rounded-2xl p-3.5 sm:p-4 shadow-2xs flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3 transition-colors duration-300`}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#ECFDF3] border border-[#BBF7D0] text-[#0C831F] flex items-center justify-center shrink-0">
              <MessageCircle className="w-5 h-5" />
            </div>
            <div>
              <h2
                id="whatsapp-assist-heading"
                className="font-extrabold text-sm text-[#181B18]"
              >
                Need help finding a remedy?
              </h2>
              <p className="text-xs text-[#5C5346] mt-0.5">
                Order on WhatsApp or call{' '}
                <a
                  href={`tel:+${merchantPhoneClean}`}
                  className="font-bold text-[#0C831F] hover:underline"
                >
                  {formattedHelpline}
                </a>{' '}
                for instant Bhavnagar stock check.
              </p>
            </div>
          </div>

          <form
            onSubmit={handleCallbackSubmit}
            noValidate
            className="flex flex-col gap-1.5 w-full lg:w-auto"
          >
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full lg:w-auto">
              <label htmlFor="whatsapp-callback-phone" className="sr-only">
                Your 10-digit Indian mobile number for WhatsApp order
              </label>
              <div className="flex items-center border border-[#E5DAC6] rounded-xl px-3.5 py-2.5 bg-[#FAF8F4] focus-within:bg-white focus-within:border-[#0C831F] focus-within:ring-2 focus-within:ring-[#0C831F]/15 text-xs text-[#181B18] w-full sm:w-60">
                <PhoneCall className="w-3.5 h-3.5 text-[#7A6F5D] mr-2 shrink-0" aria-hidden="true" />
                <span className="font-bold text-[#4A463E] mr-1.5 shrink-0">+91</span>
                <input
                  id="whatsapp-callback-phone"
                  type="tel"
                  inputMode="numeric"
                  aria-label="10-digit Indian mobile number for WhatsApp order"
                  value={callbackPhone}
                  onChange={(e) => {
                    const cleaned = e.target.value
                      .replace(/[\s\-()]/g, '')
                      .replace(/^\+?91(?=\d{10})/, '')
                      .replace(/^0+/, '')
                      .replace(/\D/g, '')
                      .slice(0, 10);
                    setCallbackPhone(cleaned);
                    if (callbackError) setCallbackError(null);
                  }}
                  placeholder="Enter 10-digit mobile"
                  maxLength={10}
                  required
                  className="w-full min-w-0 focus:outline-none text-xs bg-transparent font-medium placeholder:text-[#8A8173]"
                />
              </div>
              <button
                type="submit"
                className={`w-full sm:w-auto font-extrabold text-xs px-5 py-2.5 rounded-xl transition-all duration-300 shadow-sm shrink-0 active:scale-95 cursor-pointer text-center ${activeTheme.ctaBtnClass}`}
              >
                {callbackSent ? 'Opening WhatsApp...' : 'Order on WhatsApp'}
              </button>
            </div>
            {callbackError && (
              <p role="alert" className="text-[11px] font-semibold text-rose-700">
                {callbackError}
              </p>
            )}
          </form>
        </section>
      </main>

      {/* 8. Signature Frosted Winter Emerald Pill Cart Dock with Light Snowfall */}
      {cartCount > 0 && (
        <div className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] md:bottom-5 inset-x-0 z-40 px-3 sm:px-4 pointer-events-none">
          <div className="max-w-md mx-auto pointer-events-auto relative cart-speed-beam-wrap">
            <button
              type="button"
              onClick={() => openCart(amountToMinOrder === 0)}
              style={{ background: activeTheme.cartBarGradient }}
              className={`tap-spring cart-frosted-pill relative z-10 overflow-hidden w-full h-14 rounded-full pl-2.5 pr-2 flex items-center justify-between gap-2.5 transition-all duration-300 cursor-pointer border border-[#D4AF5A]/70 ${
                amountToMinOrder === 0 && (!isLocal || amountToFreeDelivery === 0)
                  ? 'animate-shimmer-sweep'
                  : ''
              }`}
            >
              {/* Gentle GPU Snowfall Particles Inside Cart Pill */}
              <span aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-full">
                {[
                  { left: '8%', size: 4, dur: '3.8s', delay: '0s' },
                  { left: '22%', size: 3, dur: '4.6s', delay: '0.9s' },
                  { left: '38%', size: 4.5, dur: '4.1s', delay: '1.7s' },
                  { left: '54%', size: 3, dur: '5.0s', delay: '0.4s' },
                  { left: '68%', size: 4, dur: '4.3s', delay: '1.3s' },
                  { left: '82%', size: 3.5, dur: '3.9s', delay: '2.1s' },
                  { left: '92%', size: 3, dur: '4.8s', delay: '0.6s' },
                ].map((f, i) => (
                  <span
                    key={i}
                    className="cart-snow-flake"
                    style={{
                      left: f.left,
                      width: `${f.size}px`,
                      height: `${f.size}px`,
                      animationDuration: f.dur,
                      animationDelay: f.delay,
                    }}
                  />
                ))}
              </span>

              {/* Frosted Top Snow Edge Glow */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-4 top-0 h-[3px] rounded-full bg-gradient-to-r from-white/55 via-white/10 to-white/60 blur-[1px]"
              />

              {/* Live Glowing Gold Min-Order / Free-Delivery Progress Bar */}
              <span
                aria-hidden="true"
                className="absolute top-[2px] left-12 right-12 h-[3px] rounded-full bg-black/25 overflow-hidden"
              >
                <span
                  className="block h-full rounded-full bg-gradient-to-r from-[#D4AF37] via-[#F9E79F] to-[#D4AF37] shadow-[0_0_8px_rgba(249,231,159,0.75)] transition-all duration-500 ease-out"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.max(
                        12,
                        Math.round(
                          (cartSubtotal /
                            Math.max(
                              1,
                              isLocal && settings.cityFreeDeliveryAbove > minOrderValue
                                ? settings.cityFreeDeliveryAbove
                                : minOrderValue
                            )) *
                            100
                        )
                      )
                    )}%`,
                  }}
                />
              </span>

              <div className="relative z-10 flex items-center gap-2 min-w-0 flex-1">
                <div className="flex items-center -space-x-2 shrink-0">
                  {cart.slice(0, 1).map((item) => (
                    <div
                      key={item.product.id}
                      className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-white/95 border-2 border-white/80 shadow-md p-0.5 flex items-center justify-center overflow-hidden"
                    >
                      {isVerifiedProductImageUrl(item.product.imageUrl) ? (
                        <img
                          src={item.product.imageUrl}
                          alt={item.product.name}
                          width={32}
                          height={32}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <LazyMedicinePackVisual product={item.product} compact className="w-full h-full" />
                      )}
                    </div>
                  ))}
                </div>

                <div className="text-left leading-tight min-w-0 flex-1 overflow-hidden">
                  <div className="flex items-center gap-1 font-extrabold text-[11px] sm:text-[13px] text-white tabular-nums min-w-0">
                    <span className="whitespace-nowrap shrink-0">
                      {cartCount} {cartCount === 1 ? 'item' : 'items'} • ₹{cartSubtotal}
                    </span>
                    {cartSavings > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-gradient-to-b from-[#FCE9A5] to-[#E5C158] text-[#3A2B12] text-[8.5px] sm:text-[9.5px] font-black shrink-0 whitespace-nowrap shadow-xs">
                        Saved ₹{cartSavings}
                      </span>
                    )}
                  </div>
                  <div className="text-[9.5px] sm:text-[10.5px] text-emerald-50/90 font-semibold truncate">
                    {amountToMinOrder > 0
                      ? `Add ₹${amountToMinOrder} more (Min ₹${minOrderValue})`
                      : isLocal
                      ? amountToFreeDelivery > 0
                        ? `Add ₹${amountToFreeDelivery} for FREE delivery`
                        : '✓ FREE Bhavnagar Delivery unlocked'
                      : cartSavings > 0
                      ? `Saving ₹${cartSavings} on MRP`
                      : `Courier in ${DELIVERY_PROMISE.courierTimeShort}`}
                  </div>
                </div>
              </div>

              <div className="relative z-10 cart-cta-cream px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-full font-black text-[11px] sm:text-xs flex items-center gap-1 shrink-0 whitespace-nowrap">
                <span>{amountToMinOrder === 0 ? 'Checkout' : 'View Cart'}</span>
                <ArrowRight className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              </div>
            </button>
          </div>
        </div>
      )}

      {/* 9. Royal Emerald & Gold Mobile Floating Pill Bottom Navigation Dock */}
      <nav
        aria-label="Mobile Navigation"
        className="fixed bottom-[max(0.65rem,env(safe-area-inset-bottom,0px))] inset-x-3 z-50 flex items-center gap-2 md:hidden pointer-events-none"
      >
        <div className="relative flex-1 min-w-0">
          {IS_CHRISTMAS ? (
            <SnowCap stretch className="absolute -top-[4px] left-5 w-[calc(100%-40px)] h-[10px] z-10" />
          ) : (
            <SeasonalNavTrim season={ACTIVE_SEASON.id} />
          )}
          <div className={`pointer-events-auto flex-1 h-12 rounded-full ${IS_CHRISTMAS ? 'xmas-bottom-nav-pill' : 'bg-[#FAF8F4]/95 backdrop-blur-md border border-[#D4AF37]/45 shadow-[0_10px_30px_-8px_rgba(11,46,30,0.22)]'} px-1.5 flex items-center justify-around`}>
          <button
            type="button"
            onClick={() => {
              handleResetFilters();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className={`tap-spring flex flex-col items-center justify-center text-[10px] font-extrabold min-w-[52px] h-9 px-2 rounded-full transition-colors cursor-pointer ${
              !isFilterActive && activeThemeId === 'all'
                ? `${activeTheme.navBottomActiveBgClass} ${activeTheme.navBottomActiveClass}`
                : 'text-[#5C5346]'
            }`}
          >
            <Home className="w-4 h-4 mb-0.5" />
            <span className="leading-none">Home</span>
            {IS_CHRISTMAS && !isFilterActive && activeThemeId === 'all' && (
              <span className="mt-0.5 h-1.5 w-1.5 rounded-full bg-[#B91C1C]" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              scrollToCatalog();
              setIsMobileFilterOpen(true);
            }}
            className={`tap-spring relative flex flex-col items-center justify-center text-[10px] font-extrabold min-w-[52px] h-9 px-2 rounded-full transition-colors cursor-pointer ${
              isFilterActive
                ? `${activeTheme.navBottomActiveBgClass} ${activeTheme.navBottomActiveClass}`
                : 'text-[#5C5346]'
            }`}
          >
            <LayoutGrid className="w-4 h-4 mb-0.5" />
            {activeFilterCount > 0 && (
              <span
                className={`absolute top-0 right-2 text-[8.5px] font-extrabold min-w-[14px] h-[14px] px-1 rounded-full flex items-center justify-center tabular-nums ${activeTheme.accentBadgeClass}`}
              >
                {activeFilterCount}
              </span>
            )}
            <span className="leading-none">Filters</span>
          </button>

          <button
            type="button"
            onClick={() => setIsOrderTrackingOpen(true)}
            className="tap-spring flex flex-col items-center justify-center text-[10px] font-extrabold text-[#5C5346] hover:text-[#181B18] min-w-[52px] h-9 px-2 rounded-full transition-colors cursor-pointer"
          >
            <Package className="w-4 h-4 mb-0.5" />
            <span className="leading-none">Orders</span>
          </button>

          <button
            type="button"
            data-cart-target="true"
            onClick={() => openCart()}
            className={`tap-spring relative flex flex-col items-center justify-center text-[10px] font-extrabold min-w-[52px] h-9 px-2 rounded-full transition-colors cursor-pointer ${
              cartCount > 0
                ? `${activeTheme.navBottomActiveBgClass} ${activeTheme.navBottomActiveClass}`
                : 'text-[#5C5346]'
            }`}
          >
            <ShoppingCart className="w-4 h-4 mb-0.5" />
            {cartCount > 0 && (
              <span
                className={`absolute top-0 right-2 text-[8.5px] font-extrabold min-w-[14px] h-[14px] px-1 rounded-full flex items-center justify-center tabular-nums ${activeTheme.accentBadgeClass}`}
              >
                {cartCount}
              </span>
            )}
            <span className="leading-none">Cart</span>
          </button>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsAccountModalOpen(true)}
          aria-label="Open Profile"
          className="pointer-events-auto tap-spring w-12 h-12 rounded-full shrink-0 bg-gradient-to-b from-[#F5E2A6] via-[#E0C172] to-[#C69E47] text-[#09291B] border border-[#FFF4CE]/90 shadow-[0_10px_24px_-6px_rgba(11,46,30,0.35),0_0_12px_rgba(212,175,55,0.3)] flex flex-col items-center justify-center text-[9.5px] font-black leading-none cursor-pointer"
        >
          <User className="w-4 h-4 mb-0.5" />
          <span>Profile</span>
        </button>
      </nav>

      {/* Luxury Floating AI Wellness Concierge */}
      <AyurConciergeDrawer
        products={products}
        cartQuantityById={cartQuantityById}
        hasFloatingCartBar={cart.length > 0 && !isCartOpen}
        pillClassName={activeTheme.aiPillClass}
        onAddProducts={handleAddMultipleToCart}
        onViewDetails={handleViewDetails}
      />

      {/* Signature Apothecary Seal Trust Strip */}
      <section aria-label="AyurSwift Apothecary Guarantee" className="max-w-7xl mx-auto px-3 sm:px-5 mt-10">
        <div className="rounded-2xl bg-[#FAF7F0] border border-[#E6DFD3] px-4 py-3.5 flex flex-wrap items-center justify-center sm:justify-between gap-3 text-[11.5px] font-semibold text-[#3F3A32] shadow-[0_6px_24px_rgba(19,78,58,0.04)]">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#134E3A]" />
            <span>100% Authentic Sealed Packs</span>
          </span>
          <span className="hidden sm:inline text-[#C9BFA9]">•</span>
          <span className="inline-flex items-center gap-1.5">
            <Truck className="w-4 h-4 text-[#B88A44]" />
            <span>Direct Bhavnagar Dispatch</span>
          </span>
          <span className="hidden sm:inline text-[#C9BFA9]">•</span>
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-[#134E3A]" />
            <span>Verified MRP Savings</span>
          </span>
        </div>
      </section>

      {/* 10. Clean Minimal Footer */}
      <footer className="mt-12 bg-white border-t border-[#E5DAC6] py-7 text-xs text-gray-600">
        <div className="max-w-7xl mx-auto px-4 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex flex-col sm:flex-row items-center gap-2.5 text-center sm:text-left">
            <img
              src="/ayurswift-logo.png"
              alt="AyurSwift"
              width={112}
              height={28}
              loading="lazy"
              decoding="async"
              className="h-7 w-auto object-contain"
            />
            <span className="text-gray-300 hidden sm:inline" aria-hidden="true">•</span>
            <span className="font-medium text-gray-600">
              {settings.legalBusinessName || 'AyurSwift'} — {settings.storeAddress || 'Bhavnagar, Gujarat'}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4 font-semibold">
            <Link href="/privacy" prefetch={false} className="hover:text-[#0C831F]">
              Privacy Policy
            </Link>
            <span className="text-gray-300" aria-hidden="true">•</span>
            <Link href="/terms" prefetch={false} className="hover:text-[#0C831F]">
              Terms &amp; Refunds
            </Link>
            <span className="text-gray-300" aria-hidden="true">•</span>
            <a
              href={`mailto:${settings.adminEmail || 'ayurswift.care@gmail.com'}`}
              className="hover:text-[#0C831F]"
            >
              {settings.adminEmail || 'ayurswift.care@gmail.com'}
            </a>
            <span className="text-gray-300" aria-hidden="true">•</span>
            <a
              href={`https://wa.me/${settings.merchantWhatsApp.replace(/\D/g, '')}?text=Hi%20AyurSwift,%20I%20have%20an%20inquiry.`}
              target="_blank"
              rel="noreferrer"
              className="hover:text-[#0C831F]"
            >
              WhatsApp Desk
            </a>
          </div>
        </div>
      </footer>

      {/* Modals & Drawers (Code-split & mounted on demand) */}
      {(cartEverOpened || isCartOpen) && (
        <CartDrawer
          isOpen={isCartOpen}
          onClose={() => setIsCartOpen(false)}
          cart={cart}
          products={products}
          onAddToCart={handleAddToCart}
          onUpdateQuantity={handleUpdateQuantity}
          onClearCart={handleClearCart}
          onViewProduct={handleViewDetails}
          onPlaceOrder={handlePlaceOrder}
          settings={settings}
          defaultDeliveryType={activeDispatchType}
          currentLocation={currentLocation}
          checkoutJumpTick={checkoutJumpTick}
        />
      )}

      {activeOrder && (
        <PaymentModal
          order={activeOrder}
          onClose={() => setActiveOrder(null)}
          settings={settings}
          onTrackOrder={() => {
            setActiveOrder(null);
            setIsOrderTrackingOpen(true);
          }}
          onOrderUpdated={(updated) => setActiveOrder(updated)}
        />
      )}

      {selectedMedicineDetails && (
        <MedicineDetailModal
          product={selectedMedicineDetails}
          onClose={() => setSelectedMedicineDetails(null)}
          quantityInCart={cartQuantityById.get(selectedMedicineDetails.id) ?? 0}
          onAddToCart={handleAddToCart}
          onBuyNow={handleBuyNow}
          onUpdateQuantity={handleUpdateQuantity}
          dispatchType={activeDispatchType}
          allProducts={inStockProducts}
          cart={cart}
          onSelectProduct={handleViewDetails}
        />
      )}

      {isLocationModalOpen && (
        <LocationModal
          isOpen={isLocationModalOpen}
          onClose={() => setIsLocationModalOpen(false)}
          currentLocation={currentLocation}
          onSelectLocation={handleSelectLocation}
        />
      )}

      {isQuickBuyModalOpen && (
        <QuickBuyModal
          isOpen={isQuickBuyModalOpen}
          onClose={() => setIsQuickBuyModalOpen(false)}
          products={products}
          cart={cart}
          onAddToCart={handleAddToCart}
          onOpenCart={() => openCart()}
          settings={settings}
        />
      )}

      {isMobileFilterOpen && (
        <MobileFilterDrawer
          isOpen={isMobileFilterOpen}
          onClose={() => setIsMobileFilterOpen(false)}
          products={products}
          selectedCategory={selectedCategory}
          onSelectCategory={(cat) => {
            handleSelectCategory(cat);
            scrollToCatalog();
          }}
          selectedBrand={selectedBrand}
          onSelectBrand={(b) => {
            setSelectedBrand(b);
            scrollToCatalog();
          }}
          selectedSymptom={selectedSymptom}
          onSelectSymptom={handleSelectSymptom}
          selectedPriceRange={selectedPriceRange}
          onSelectPriceRange={setSelectedPriceRange}
          availableCategories={availableCategories}
          availableBrands={availableBrands}
          onResetFilters={handleResetFilters}
          totalFilteredCount={filteredProducts.length}
        />
      )}

      {isAccountModalOpen && (
        <AccountModal
          isOpen={isAccountModalOpen}
          onClose={() => setIsAccountModalOpen(false)}
          settings={settings}
          currentLocation={currentLocation}
          onOpenLocationModal={() => setIsLocationModalOpen(true)}
          onOpenOrderTracking={() => setIsOrderTrackingOpen(true)}
          onReorder={handleReorder}
        />
      )}

      {isOrderTrackingOpen && (
        <OrderTrackingModal
          isOpen={isOrderTrackingOpen}
          onClose={() => {
            setIsOrderTrackingOpen(false);
            setInitialTrackQuery('');
          }}
          settings={settings}
          onReorder={handleReorder}
          initialTrackQuery={initialTrackQuery}
        />
      )}

      {/* Non-blocking Smart DPDP Privacy Policy & Essential Security Cookie Banner */}
      <ConsentBanner />

      {/* Standard Accessible Status Notification (only for important notices: stock limit, reorder, location) */}
      {toastText && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-24 sm:bottom-6 left-1/2 sm:left-auto sm:right-6 -translate-x-1/2 sm:translate-x-0 z-80 bg-white text-[#181B18] border border-[#BBF7D0] px-4 py-2.5 rounded-xl shadow-lg shadow-emerald-950/10 text-xs font-bold flex items-center gap-2 animate-toast-in pointer-events-none whitespace-nowrap max-w-[90vw]"
        >
          <span className="w-2 h-2 rounded-full bg-[#0C831F] shrink-0" />
          <span className="truncate">{toastText}</span>
        </div>
      )}
    </div>
  );
}
