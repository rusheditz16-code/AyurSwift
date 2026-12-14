export const WISHLIST_STORAGE_KEY = 'ayurswift_wishlist_v1';
export const RECENTLY_VIEWED_STORAGE_KEY = 'ayurswift_recently_viewed_v1';

export function loadIdListFromStorage(key: string, maxItems = 40): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
      .slice(0, maxItems);
  } catch {
    return [];
  }
}

export function saveIdListToStorage(key: string, ids: string[], maxItems = 40): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(ids.slice(0, maxItems)));
  } catch {}
}

export function generateReferralCode(phone: string): string {
  const digits = phone.replace(/\D/g, '').slice(-10);
  if (digits.length < 4) return 'AYUR50';
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    sum = (sum * 31 + digits.charCodeAt(i)) % 97;
  }
  const suffix = String(sum).padStart(2, '0');
  return `AYUR${digits.slice(-4)}${suffix}`;
}

export interface StreakBadgeInfo {
  title: string;
  multiplierText: string;
  toneClass: string;
}

export function getCustomerStreakBadge(deliveredOrTotalOrders: number): StreakBadgeInfo {
  if (deliveredOrTotalOrders >= 10) {
    return {
      title: 'VIP Member',
      multiplierText: '2x AyurCoins + Free Delivery',
      toneClass: 'bg-amber-100 text-amber-900 border-amber-300',
    };
  }
  if (deliveredOrTotalOrders >= 3) {
    return {
      title: `${deliveredOrTotalOrders}x Order Streak`,
      multiplierText: '1.5x AyurCoins Unlocked',
      toneClass: 'bg-[#ECFDF3] text-[#0A5C16] border-[#BBF7D0]',
    };
  }
  return {
    title: 'AyurSwift Member',
    multiplierText: 'Order 3x for Streak Bonus',
    toneClass: 'bg-gray-100 text-gray-700 border-gray-200',
  };
}

export const ZERO_SEARCH_STORAGE_KEY = 'ayurswift_zero_search_v1';

export interface ZeroSearchEntry {
  query: string;
  count: number;
  lastSeenAt: string;
}

export function loadZeroResultSearches(): ZeroSearchEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(ZERO_SEARCH_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function recordZeroResultSearch(rawQuery: string): void {
  if (typeof window === 'undefined') return;
  const normalized = rawQuery.trim().toLowerCase().slice(0, 60);
  if (normalized.length < 3) return;
  try {
    const current = loadZeroResultSearches();
    const existing = current.find((e) => e.query === normalized);
    const nowIso = new Date().toISOString();
    const next = existing
      ? current.map((e) =>
          e.query === normalized ? { ...e, count: e.count + 1, lastSeenAt: nowIso } : e
        )
      : [{ query: normalized, count: 1, lastSeenAt: nowIso }, ...current];
    next.sort((a, b) => b.count - a.count);
    window.localStorage.setItem(ZERO_SEARCH_STORAGE_KEY, JSON.stringify(next.slice(0, 25)));
  } catch {
    // ignore storage errors
  }
}
