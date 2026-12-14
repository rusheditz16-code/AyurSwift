export type StoreLanguage = 'en' | 'gu' | 'hi';

export const LANG_STORAGE_KEY = 'ayurswift_lang_v1';

export const LANG_LABELS: Record<StoreLanguage, string> = {
  en: 'EN',
  gu: 'ગુજ',
  hi: 'हिं',
};

const DICTIONARY = {
  en: {
    deliveryAddress: 'Delivery Address',
    searchPlaceholder: 'Search medicines, symptoms, or brands...',
    topBrands: 'Top Brands',
    shopByConcern: 'Shop by Concern',
    orderAgain: 'Order Again from Your Recent Purchase',
    recentlyViewed: 'Recently Viewed',
    savedWishlist: 'Saved Wishlist',
    add: 'ADD',
    buy: 'BUY',
    inCart: 'in Cart',
    viewCart: 'View Cart',
    checkout: 'Checkout',
    heroTitle: 'Authentic Ayurvedic Pharmacy',
    quickOrder: 'Quick Order',
    trackOrder: 'Track Order',
    allRemedies: 'All Ayurvedic Remedies',
  },
  gu: {
    deliveryAddress: 'ડિલિવરી સરનામું',
    searchPlaceholder: 'આયુર્વેદિક દવા, બ્રાન્ડ કે તકલીફ શોધો...',
    topBrands: 'ટોપ બ્રાન્ડ્સ',
    shopByConcern: 'તકલીફ મુજબ ખરીદો',
    orderAgain: 'ફરીથી ઓર્ડર કરો',
    recentlyViewed: 'તાજેતરમાં જોયેલી વસ્તુઓ',
    savedWishlist: 'સેવ કરેલી વિશલિસ્ટ',
    add: 'ઉમેરો',
    buy: 'ખરીદો',
    inCart: 'કાર્ટમાં',
    viewCart: 'કાર્ટ જુઓ',
    checkout: 'ચેકઆઉટ',
    heroTitle: 'અસલી આયુર્વેદિક ફાર્મસી',
    quickOrder: 'ઝડપી ઓર્ડર',
    trackOrder: 'ઓર્ડર ટ્રેક કરો',
    allRemedies: 'બધી આયુર્વેદિક દવાઓ',
  },
  hi: {
    deliveryAddress: 'डिलीवरी पता',
    searchPlaceholder: 'आयुर्वेदिक दवा, ब्रांड या समस्या खोजें...',
    topBrands: 'टॉप ब्रांड्स',
    shopByConcern: 'समस्या के अनुसार चुनें',
    orderAgain: 'पिछला ऑर्डर दोबारा करें',
    recentlyViewed: 'हाल ही में देखे गए',
    savedWishlist: 'सेव की गई विशलिस्ट',
    add: 'जोड़ें',
    buy: 'खरीदें',
    inCart: 'कार्ट में',
    viewCart: 'कार्ट देखें',
    checkout: 'चेकआउट',
    heroTitle: 'असली आयुर्वेदिक फार्मेसी',
    quickOrder: 'तुरंत ऑर्डर',
    trackOrder: 'ऑर्डर ट्रैक करें',
    allRemedies: 'सभी आयुर्वेदिक दवाइयां',
  },
} as const;

export type TranslationKey = keyof typeof DICTIONARY.en;

export function tStore(lang: StoreLanguage, key: TranslationKey): string {
  return DICTIONARY[lang]?.[key] || DICTIONARY.en[key];
}
