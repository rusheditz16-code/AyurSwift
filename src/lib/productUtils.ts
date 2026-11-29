import { Product } from '@/types';

const PLACEHOLDER_BRAND_PATTERNS = [
  /^local\s*brand$/i,
  /^balms?$/i,
  /^multi\s*brand(\s*combo)?$/i,
  /^other$/i,
  /^generic$/i,
];

const INTERNAL_NOTE_PATTERNS = [
  /\((?:check the physical[^)]*)\)/gi,
  /\((?:the full ingredient list on the back[^)]*)\)/gi,
  /\((?:no specific company name[^)]*)\)/gi,
  /\((?:note:\s*this is[^)]*)\)/gi,
];

/**
 * Infers an accurate dosage/pack form when stored `form` contradicts
 * unmistakable product name or pack size keywords (e.g. Syrups/Toothbrushes saved as Husk).
 */
export function inferAccurateProductForm(
  name: string,
  packSize: string,
  currentForm: string
): string {
  const haystack = `${name} ${packSize}`.trim().toLowerCase();
  const raw = (currentForm || '').trim();

  if (/\bcombo\b|\bpack of\s*[2-9]\d*/i.test(haystack)) return 'Combo';
  if (/\btoothbrush(es)?\b/i.test(haystack)) return 'Toothbrush';
  if (/\btoothpaste\b/i.test(haystack)) return 'Toothpaste';
  if (/\bsoap\b/i.test(haystack)) return 'Soap';
  if (/\bspray\b/i.test(haystack)) return 'Spray';
  if (/\b(face\s*wash|scrub|aloe\s*vera\s*gel|aloevera\s*gel|herbal\s*gel)\b/i.test(haystack)) {
    return 'Gel';
  }
  if (/\b(syrup|tonic|juice)\b/i.test(haystack)) return 'Syrup';
  if (
    /\b(dusting\s*powder|antifungal\s*powder|sachet(s)?)\b/i.test(haystack) &&
    !/\b(isabgol|psyllium|husk)\b/i.test(haystack)
  ) {
    return 'Powder';
  }
  if (/\b(isabgol|psyllium)\b/i.test(haystack)) return 'Husk';
  if (/\bchurna\b/i.test(haystack)) return 'Churna';
  if (/\bpearls?\b|\bcapsules?\b/i.test(haystack)) return 'Capsules';
  if (/\btablets?\b/i.test(haystack)) return 'Tablets';
  if (/\bcream\b/i.test(haystack)) return 'Cream';
  if (/\blotion\b/i.test(haystack)) return 'Lotion';
  if (/\bdrops?\b/i.test(haystack)) return 'Drops';
  if (/\bbalm\b/i.test(haystack)) return 'Balm';
  if (/\b(tel|tail|oil)\b/i.test(haystack)) return 'Oil';

  if (raw === 'Tablet') return 'Tablets';
  return raw || 'Tablets';
}

/**
 * Replaces generic placeholder brands ("Local brand", "Balms", "Multi brand combo", "Other")
 * with a clean consumer-facing brand derived from the product name or manufacturer.
 */
export function cleanDisplayBrand(
  brand: string,
  name: string,
  manufacturer?: string
): string {
  const trimmed = (brand || '').trim();
  const isPlaceholder =
    !trimmed || PLACEHOLDER_BRAND_PATTERNS.some((rx) => rx.test(trimmed));

  if (!isPlaceholder) {
    return trimmed;
  }

  const lowerName = (name || '').toLowerCase();
  if (/^lion\s+king\b/i.test(name)) return 'Lion King';
  if (/^solar\b/i.test(name)) return 'Solar';
  if (/^gulab\b/i.test(name)) return 'Gulab';
  if (/combo/i.test(lowerName)) return 'Value Combo';

  const firstWords = (name || '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .join(' ')
    .replace(/[(),]+$/g, '');

  if (firstWords) return firstWords;

  const cleanMfg = (manufacturer || '').split(/[(,]/)[0].trim();
  return cleanMfg || 'AyurSwift';
}

/**
 * Returns false for non-brand bucket labels so Trusted Brand rails remain authentic.
 */
export function isBrandFilterable(brand: string): boolean {
  const trimmed = (brand || '').trim();
  if (!trimmed) return false;
  if (/^value\s*combo$/i.test(trimmed) || /^combo\s*pack$/i.test(trimmed)) {
    return false;
  }
  return !PLACEHOLDER_BRAND_PATTERNS.some((rx) => rx.test(trimmed));
}

const CANONICAL_CATEGORIES = [
  'Joint & Muscle Pain',
  'Digestion & Acidity',
  'Immunity & Cold',
  'Skin & Hair',
  'Vitamins & Supplements',
  'Liver & Detox',
  'Daily Wellness',
];

/**
 * Normalizes verbose or slash-stacked custom category names into clean preset categories.
 */
export function normalizeCategoryName(category?: string | null): string {
  const trimmed = (category || '').trim().replace(/\s+/g, ' ');
  if (!trimmed) return 'Daily Wellness';

  if (/^digestive\s*care\s*\/\s*gas\s*&\s*acidity$/i.test(trimmed)) {
    return 'Digestion & Acidity';
  }
  if (/^vitamins\s*&\s*supplements\s*\/\s*general\s*wellness$/i.test(trimmed)) {
    return 'Vitamins & Supplements';
  }
  const canonicalMatch = CANONICAL_CATEGORIES.find(
    (c) => c.toLowerCase() === trimmed.toLowerCase()
  );
  if (canonicalMatch) return canonicalMatch;

  return trimmed;
}

/**
 * Formats a concise display label for compact navigation pills and health-condition tiles
 * even if a merchant later creates a slash-delimited custom category.
 */
export function formatShortCategoryLabel(category: string): string {
  const normalized = normalizeCategoryName(category);
  if (normalized.includes(' / ')) {
    return normalized.split(' / ')[0].trim();
  }
  return normalized;
}

/**
 * Removes trailing punctuation/commas and internal OCR/data-entry notes from public copy.
 */
export function cleanProductText(text?: string | null): string {
  if (!text) return '';
  let cleaned = String(text);
  for (const pattern of INTERNAL_NOTE_PATTERNS) {
    cleaned = cleaned.replace(pattern, '');
  }
  return cleaned
    .replace(/\s+/g, ' ')
    .replace(/[\s,;:-]+$/g, '')
    .trim();
}

/**
 * Applies uniform display hygiene across cached, live-fetched, and client-stored products.
 */
export function normalizeProductMetadata(product: Product): Product {
  const normalizedCategory = normalizeCategoryName(product.category);
  const cleanedBrand = cleanDisplayBrand(
    product.brand,
    product.name,
    product.manufacturer
  );
  const inferredForm = inferAccurateProductForm(
    product.name,
    product.packSize,
    product.form
  );
  const cleanedBadge = cleanProductText(product.badgeText);
  const cleanedComposition = cleanProductText(product.composition);
  const cleanedIndications = cleanProductText(product.indications);
  const cleanedDosage = cleanProductText(product.dosage);
  const cleanedManufacturer = cleanProductText(product.manufacturer);

  return {
    ...product,
    category: normalizedCategory,
    brand: cleanedBrand,
    form: inferredForm,
    badgeText: cleanedBadge || undefined,
    composition: cleanedComposition,
    indications: cleanedIndications,
    dosage: cleanedDosage,
    manufacturer: cleanedManufacturer,
    rating: undefined,
    reviewCount: undefined,
  };
}

/**
 * Deduplicates identical live public SKUs (matching normalized name + packSize + sellingPrice),
 * preserving order of appearance (newest / primary entry first).
 */
export function deduplicatePublicCatalog(products: Product[]): Product[] {
  const seen = new Set<string>();
  const deduped: Product[] = [];

  for (const p of products) {
    const key = [
      p.name.trim().toLowerCase().replace(/\s+/g, ' '),
      p.packSize.trim().toLowerCase().replace(/\s+/g, ' '),
      Math.round(p.sellingPrice * 100),
    ].join('|');

    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(p);
  }

  return deduped;
}
