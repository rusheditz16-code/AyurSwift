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

export const CANONICAL_CATEGORIES = [
  'Joint & Muscle Pain',
  'Immunity & Cold',
  'Digestion & Acidity',
  'Vitamins & Supplements',
  'Diabetes & Herbal Care',
  'Skin Care',
  'Hair Care',
  'Bath & Soaps',
  'Oral Care',
  'Personal Care',
  'Value Combos',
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

export interface AutoSuggestedProductMetadata {
  category: string;
  form: Product['form'];
  composition: string;
  indications: string;
  dosage: string;
}

const KNOWN_HERB_ACTIVES: { regex: RegExp; label: string }[] = [
  { regex: /\b(haldi|turmeric)\b/i, label: 'Haldi (Turmeric)' },
  { regex: /\b(chandan|sandal)\b/i, label: 'Chandan (Sandalwood)' },
  { regex: /\bneem\b/i, label: 'Neem Extract' },
  { regex: /\b(aloevera|aloe\s*vera|aloe)\b/i, label: 'Aloe Vera' },
  { regex: /\bshikakai\b/i, label: 'Shikakai' },
  { regex: /\bamla\b/i, label: 'Amla' },
  { regex: /\baritha\b/i, label: 'Aritha (Reetha)' },
  { regex: /\btulsi\b/i, label: 'Tulsi' },
  { regex: /\bhoney\b/i, label: 'Natural Honey' },
  { regex: /\bvasaka\b/i, label: 'Vasaka' },
  { regex: /\bsitopaladi\b/i, label: 'Sitopaladi' },
  { regex: /\b(pudina|mint|peppermint)\b/i, label: 'Pudina (Mint)' },
  { regex: /\b(nimboo|lemon|lime)\b/i, label: 'Natural Lime Extract' },
  { regex: /\b(isabgol|psyllium)\b/i, label: 'Natural Psyllium Husk (Isabgol)' },
  { regex: /\b(charcoal)\b/i, label: 'Activated Charcoal' },
  { regex: /\b(ubtan)\b/i, label: 'Traditional Ubtan & Saffron' },
  { regex: /\b(rose\s*water|gulab)\b/i, label: 'Pure Rose Water (Gulab Jal)' },
  { regex: /\b(vitamin[\s-]*c|orange)\b/i, label: 'Vitamin C & Citrus Extract' },
  { regex: /\b(iron|haematinic)\b/i, label: 'Elemental Iron' },
  { regex: /\b(b12|vitamin[\s-]*b12)\b/i, label: 'Vitamin B12' },
  { regex: /\bfolic\s*acid\b/i, label: 'Folic Acid' },
  { regex: /\bcalcium\b/i, label: 'Natural Calcium' },
  { regex: /\bbrahmi\b/i, label: 'Brahmi' },
  { regex: /\bshankhpushpi\b/i, label: 'Shankhpushpi' },
  { regex: /\b(diclo|diclofenac)\b/i, label: 'Diclofenac & Methyl Salicylate' },
  { regex: /\bclotrimazole\b/i, label: 'Clotrimazole Antifungal 1% w/w' },
  { regex: /\b(glucose|glucolade|dextrose)\b/i, label: 'Instant Glucose, Vitamin C & Minerals' },
];

/**
 * Infers Category, Dosage Form, Composition, Indications, and Usage Dosage from a product's name
 * so Admin can fill a new SKU card accurately in 1 click.
 */
export function autoSuggestProductMetadata(
  name: string,
  brand = '',
  packSize = ''
): AutoSuggestedProductMetadata {
  const combined = `${name} ${brand} ${packSize}`.trim();
  const form = inferAccurateProductForm(name, packSize, 'Tablets');

  let category = 'Daily Wellness';
  let indications = 'Daily Ayurvedic wellness and family care';

  if (/\bcombo\b|\bpack of\s*[2-9]\d*/i.test(combined)) {
    category = 'Value Combos';
    indications = 'Value combo pack for complete daily family wellness and savings';
  } else if (/\b(toothpaste|toothbrush|dentist|dental|vajradanti|oral)\b/i.test(combined)) {
    category = 'Oral Care';
    indications = 'Complete daily oral & dental hygiene care for strong teeth and healthy gums';
  } else if (/\b(cough|kof|ardusa|tulsi|cold|inhaler|inhelar|sudocoff|throat)\b/i.test(combined)) {
    category = 'Immunity & Cold';
    indications = 'Relieves cough, sore throat, nasal congestion, and seasonal cold';
  } else if (/\b(balm|pain|diclo|ortho|moov|joint|muscle|spray)\b/i.test(combined) && !/\b(body\s*spray|deo|deodorant)\b/i.test(combined)) {
    category = 'Joint & Muscle Pain';
    indications = 'Fast relief from headache, body ache, joint stiffness, and muscle sprains';
  } else if (/\b(isabgol|pudina|soda|acidity|gas|digestion|constipation|churna|triphala|hing)\b/i.test(combined)) {
    category = 'Digestion & Acidity';
    indications = 'Supports smooth digestion and relieves acidity, gas, bloating, and indigestion';
  } else if (/\b(jamun|karela|bitter\s*gourd|diabet|sugar|madhunashini)\b/i.test(combined)) {
    category = 'Diabetes & Herbal Care';
    indications = 'Traditional Ayurvedic herbal powder supporting healthy blood sugar & metabolism';
  } else if (/\b(deo|deodorant|body\s*spray|swabs|cotton)\b/i.test(combined)) {
    category = 'Personal Care';
    indications = /\b(swabs|cotton)\b/i.test(combined)
      ? 'Gentle daily personal hygiene & grooming essential'
      : 'Long-lasting all-day freshness and body odour protection';
  } else if (/\bsoap\b/i.test(combined)) {
    category = 'Bath & Soaps';
    indications = 'Gently cleanses, refreshes, and nourishes skin naturally for daily bathing';
  } else if (/\b(shampoo|bhringraj|shikakai|aritha|henna|methi|hair\s*oil)\b/i.test(combined)) {
    category = 'Hair Care';
    indications = 'Cleanses scalp gently, strengthens roots, and promotes healthy lustrous hair';
  } else if (/\b(face\s*wash|scrub|lotion|cream|rose\s*water|aloe|aloevera|antifungal|clocip|leezole|multani|mitti|skin)\b/i.test(combined)) {
    category = 'Skin Care';
    if (/\b(face\s*wash|scrub)\b/i.test(combined)) {
      indications = 'Deeply cleanses pores, removes dirt & excess oil, and keeps skin fresh';
    } else if (/\b(antifungal|clocip|leezole)\b/i.test(combined)) {
      indications = 'Protects against fungal skin infections, sweat rash, itching, and irritation';
    } else {
      indications = 'Nourishes, hydrates, and protects skin naturally for daily skincare';
    }
  } else if (/\b(iron|haematinic|calcium|vitamin|glucose|glucolade|vitalux|brahmi|shankhpushpi|moringa|saragavapan|tonic|energy)\b/i.test(combined)) {
    category = 'Vitamins & Supplements';
    if (/\b(glucose|glucolade|vitalux|energy)\b/i.test(combined)) {
      indications = 'Instant energy replenishment, hydration, and fatigue recovery';
    } else if (/\b(brahmi|shankhpushpi)\b/i.test(combined)) {
      indications = 'Supports memory, focus, mental calmness, and restful sleep';
    } else {
      indications = 'Supports daily vitality, haemoglobin, bone strength, and nutritional wellness';
    }
  } else if (/\b(liver|liv|detox)\b/i.test(combined)) {
    category = 'Liver & Detox';
    indications = 'Supports healthy liver function, metabolism, and natural detoxification';
  }

  const matchedActives = KNOWN_HERB_ACTIVES.filter((h) => h.regex.test(combined)).map(
    (h) => h.label
  );
  const composition =
    matchedActives.length > 0
      ? matchedActives.join(', ')
      : `Authentic ${brand.trim() || 'Ayurvedic'} herbal formulation`;

  let dosage = 'Use as directed on the pack or advised by a healthcare professional';
  if (form === 'Syrup') {
    dosage = 'Adults: 1–2 teaspoons (5–10 ml) twice daily after meals, or as directed by physician';
  } else if (form === 'Powder') {
    dosage = 'Mix 1–2 teaspoons in a glass of water and consume as directed on the pack';
  } else if (form === 'Capsules' || form === 'Tablets') {
    dosage = '1–2 units daily with lukewarm water after meals, or as advised by physician';
  } else if (form === 'Balm') {
    dosage = 'Apply a small amount gently on forehead or affected area 2–3 times daily';
  } else if (form === 'Spray') {
    dosage = 'Spray gently from 10–15 cm distance on the target area; avoid eyes & open wounds';
  } else if (form === 'Gel' || form === 'Oil') {
    dosage = 'Apply gently onto clean skin or scalp and massage softly until absorbed';
  } else if (form === 'Paste') {
    dosage = 'Brush thoroughly twice daily using a pea-sized amount';
  } else if (/\b(soap|face\s*wash|scrub|shampoo)\b/i.test(combined)) {
    dosage = 'Apply onto wet skin/hair, lather gently for 30 seconds, and rinse thoroughly';
  }

  return {
    category,
    form,
    composition,
    indications,
    dosage,
  };
}
