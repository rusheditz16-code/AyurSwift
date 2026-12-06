import { MerchantSettings } from '@/types';

export const DELIVERY_PROMISE = {
  localTimeShort: '4 Daily Slots',
  localTimeBadge: 'SLOT DELIVERY',
  localLabel: 'Bhavnagar Slot Delivery (9–11 AM & 6–8 PM)',
  localSlotsSummary: '9–10 AM, 10–11 AM, 6–7 PM & 7–8 PM',
  courierTimeShort: '2–4 days',
  courierTimeBadge: '2–4 DAYS',
  courierLabel: 'All-India Courier (2–4 days)',
} as const;

export function isVerifiedProductImageUrl(url?: string | null): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  // Never display generic Unsplash stock photos as medicine packshots
  if (/images\.unsplash\.com/i.test(trimmed)) return false;
  return (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('data:image/')
  );
}

export const DEFAULT_SETTINGS: MerchantSettings = {
  storeName: 'AyurSwift',
  tagline: 'Tradition Meets Speed',
  merchantWhatsApp: '919624766242',
  merchantUpiId: '9624766242@fam',
  merchantUpiName: 'AyurSwift',
  minOrderValue: 149,
  cityDeliveryFee: 35,
  cityFreeDeliveryAbove: 399,
  courierDeliveryFee: 60,
  adminEmail: 'ayurswift.care@gmail.com',
  billingMode: 'NON_GST',
  legalBusinessName: 'AyurSwift Wellness & Ayurvedic Store',
  proprietorName: '',
  storeAddress: 'Bhavnagar City, Dist. Bhavnagar, Gujarat - 364001',
  storeStateCode: '24',
  gstin: '',
  defaultGstRate: 12,
  udyamNumber: '',
  fssaiNumber: '',
  ayushLicenseNote: 'Retail sale of sealed manufacturer-packed Ayurvedic & Personal Care goods',
  restrictCourierToGujarat: false,
  thermalPaperWidth: '80mm',
  thermalCompactMode: true,
  thermalShowAddress: true,
  thermalShowLogo: true,
};
