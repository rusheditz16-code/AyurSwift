import { Product } from '@/types';

export interface SymptomChip {
  label: string;
  query: string;
}

export const POPULAR_SYMPTOM_CHIPS: SymptomChip[] = [
  { label: 'Cough & Cold', query: 'cough' },
  { label: 'Pain Relief', query: 'pain' },
  { label: 'Face Wash', query: 'face wash' },
  { label: 'Herbal Soaps', query: 'soap' },
  { label: 'Digestion & Gas', query: 'digestion' },
  { label: 'Energy & Iron', query: 'energy' },
  { label: 'Dental Care', query: 'toothpaste' },
];

const SYMPTOM_SYNONYM_GROUPS: string[][] = [
  ['cough', 'kof', 'khansi', 'cold', 'sardi', 'throat', 'gala', 'tulsi', 'ardusa', 'syrup', 'inhaler', 'inhelar'],
  ['pain', 'dard', 'headache', 'sir', 'joint', 'muscle', 'body', 'balm', 'spray', 'diclo', 'ortho', 'moov'],
  ['gas', 'acidity', 'kabz', 'constipation', 'digestion', 'stomach', 'pet', 'pudina', 'isabgol', 'soda', 'powder'],
  ['skin', 'face', 'pimple', 'acne', 'glow', 'detan', 'tan', 'scrub', 'charcoal', 'ubtan', 'aloevera', 'aloe', 'soap', 'rose', 'lotion', 'fungal', 'itching', 'clocip'],
  ['hair', 'shampoo', 'dandruff', 'amla', 'shikakai', 'aritha', 'oil'],
  ['energy', 'glucose', 'glucolade', 'weakness', 'iron', 'blood', 'vitamin', 'b12', 'calcium', 'honey', 'tonic', 'brain', 'memory', 'brahmi', 'shankhpushpi'],
  ['teeth', 'tooth', 'toothpaste', 'brush', 'toothbrush', 'dental', 'mouth', 'gum', 'dentist'],
  ['deo', 'deodorant', 'perfume', 'body spray', 'fragrance', 'smell'],
];

const SYNONYM_LOOKUP = new Map<string, string[]>();
for (const group of SYMPTOM_SYNONYM_GROUPS) {
  for (const term of group) {
    const existing = SYNONYM_LOOKUP.get(term) || [];
    for (const sibling of group) {
      if (sibling !== term && !existing.includes(sibling)) {
        existing.push(sibling);
      }
    }
    SYNONYM_LOOKUP.set(term, existing);
  }
}

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Bounded Damerau-Levenshtein edit distance (transpositions count as 1 edit).
 * Returns maxDist + 1 early when distance exceeds threshold.
 */
function boundedEditDistance(a: string, b: string, maxDist: number): number {
  const m = a.length;
  const n = b.length;
  if (Math.abs(m - n) > maxDist) return maxDist + 1;
  if (a === b) return 0;

  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    let rowMin = maxDist + 1;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        val = Math.min(val, dp[i - 2][j - 2] + 1);
      }
      dp[i][j] = val;
      if (val < rowMin) rowMin = val;
    }
    if (rowMin > maxDist) return maxDist + 1;
  }

  return dp[m][n];
}

function scoreTokenAgainstWords(token: string, words: string[]): number {
  if (!token) return 0;
  let best = 0;

  for (const w of words) {
    if (w === token) return 100;
    if (w.startsWith(token)) {
      if (85 > best) best = 85;
      continue;
    }
    if (token.length >= 3 && w.includes(token)) {
      if (70 > best) best = 70;
      continue;
    }
    if (token.length >= 4 && w.length >= 4) {
      const maxDist = token.length >= 6 ? 2 : 1;
      // Check against whole word and prefix of same length for partial typo typing (e.g. "kofjeet" vs "kofjit")
      const dist = boundedEditDistance(token, w, maxDist);
      if (dist <= maxDist) {
        const fuzzyScore = dist === 1 ? 55 : 42;
        if (fuzzyScore > best) best = fuzzyScore;
      } else if (w.length > token.length) {
        const prefixDist = boundedEditDistance(token, w.slice(0, token.length), 1);
        if (prefixDist <= 1 && 48 > best) best = 48;
      }
    }
  }

  return best;
}

function getSynonymsForToken(token: string): string[] {
  const direct = SYNONYM_LOOKUP.get(token);
  if (direct) return direct;
  if (token.length >= 4) {
    const maxDist = token.length >= 6 ? 2 : 1;
    for (const [key, list] of SYNONYM_LOOKUP.entries()) {
      if (boundedEditDistance(token, key, maxDist) <= maxDist) {
        return [key, ...list];
      }
    }
  }
  return [];
}

/**
 * Typo-tolerant, symptom-aware product search with deterministic relevance ranking.
 */
export function smartSearchProducts(products: Product[], rawQuery: string): Product[] {
  const normQuery = normalizeText(rawQuery);
  if (!normQuery) return products;

  const queryTokens = normQuery.split(' ').filter(Boolean);
  const scored: { product: Product; score: number }[] = [];

  for (const p of products) {
    const nameNorm = normalizeText(p.name);
    const brandNorm = normalizeText(p.brand);
    const catNorm = normalizeText(p.category);
    const extraNorm = normalizeText(
      [
        p.indications,
        p.composition,
        p.manufacturer,
        p.packSize,
        p.form,
        p.badgeText,
      ]
        .filter(Boolean)
        .join(' ')
    );

    const nameWords = nameNorm.split(' ').filter(Boolean);
    const brandCatWords = `${brandNorm} ${catNorm}`.split(' ').filter(Boolean);
    const extraWords = extraNorm.split(' ').filter(Boolean);
    const allWords = [...nameWords, ...brandCatWords, ...extraWords];

    let totalScore = 0;
    let matchedTokens = 0;

    // Strong full-phrase bonuses
    if (nameNorm.startsWith(normQuery)) {
      totalScore += 300;
    } else if (nameNorm.includes(normQuery)) {
      totalScore += 220;
    } else if (`${brandNorm} ${catNorm}`.includes(normQuery)) {
      totalScore += 160;
    } else if (extraNorm.includes(normQuery)) {
      totalScore += 120;
    }

    for (const token of queryTokens) {
      const nameHit = scoreTokenAgainstWords(token, nameWords);
      const brandCatHit = scoreTokenAgainstWords(token, brandCatWords);
      const extraHit = scoreTokenAgainstWords(token, extraWords);
      let tokenBest = Math.max(nameHit * 1.4, brandCatHit * 1.15, extraHit);

      if (tokenBest === 0) {
        const synonyms = getSynonymsForToken(token);
        for (const syn of synonyms) {
          const synExact = allWords.some(
            (w) => w === syn || (syn.length >= 4 && w.startsWith(syn))
          );
          if (synExact) {
            tokenBest = Math.max(tokenBest, 65);
            break;
          }
        }
      }

      if (tokenBest > 0) {
        matchedTokens++;
        totalScore += tokenBest;
      }
    }

    // Require all query tokens to match for 1-2 word queries, or >= 60% for longer queries
    const minRequired = queryTokens.length <= 2 ? queryTokens.length : Math.ceil(queryTokens.length * 0.6);
    if (matchedTokens >= minRequired && totalScore > 0) {
      scored.push({ product: p, score: totalScore });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.map((s) => s.product);
}
