import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdminClient } from '@/lib/serverSecurity';
import { INITIAL_PRODUCTS } from '@/lib/initialData';
import { smartSearchProducts } from '@/lib/searchUtils';
import { Product } from '@/types';

interface ConciergeRecommendation {
  productId: string;
  reason: string;
  usageTip: string;
}

interface ConciergeResponsePayload {
  mode: 'ai' | 'smart_fallback';
  understoodSymptom: string;
  summary: string;
  ayurvedicTips: string[];
  recommendations: ConciergeRecommendation[];
}

async function loadLiveInStockCatalog(): Promise<Product[]> {
  try {
    const supabase = getSupabaseAdminClient();
    if (supabase) {
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .eq('is_live', true)
        .gt('stock_quantity', 0)
        .limit(120);

      if (!error && Array.isArray(data) && data.length > 0) {
        return data.map((row) => ({
          id: String(row.id),
          name: String(row.name || ''),
          brand: String(row.brand || 'AyurSwift'),
          manufacturer: String(row.manufacturer || row.brand || 'AyurSwift'),
          category: String(row.category || 'Ayurvedic Care'),
          form: String(row.form || 'Ayurvedic'),
          packSize: String(row.pack_size || ''),
          mrp: Number(row.mrp || 0),
          sellingPrice: Number(row.selling_price || 0),
          agencyCostPrice: Number(row.agency_cost_price || 0),
          stockQuantity: Number(row.stock_quantity || 0),
          isLive: Boolean(row.is_live),
          composition: String(row.composition || ''),
          indications: String(row.indications || ''),
          imageUrl: String(row.image_url || ''),
          dosage: String(row.dosage || ''),
        }));
      }
    }
  } catch {
    // Fall back to static seed catalog
  }
  return INITIAL_PRODUCTS.filter((p) => p.isLive && p.stockQuantity > 0);
}

interface SymptomRule {
  keywords: string[];
  understood: string;
  categoryMatch: (p: Product) => boolean;
  tips: string[];
}

const SYMPTOM_RULES: SymptomRule[] = [
  {
    keywords: ['khansi', 'cough', 'gala', 'throat', 'sardi', 'cold', 'zukam', 'flu', 'sneeze', 'nak', 'nose', 'balgam', 'phlegm', 'sharadi'],
    understood: 'Cough, Sore Throat & Cold Relief',
    categoryMatch: (p) => {
      const t = `${p.category} ${p.name} ${p.indications}`.toLowerCase();
      return t.includes('cold') || t.includes('cough') || t.includes('immunity') || t.includes('inhaler') || t.includes('tulsi') || t.includes('ardusa') || t.includes('vasaka') || t.includes('kof');
    },
    tips: [
      'Sip warm water boiled with fresh Tulsi leaves, crushed ginger, and a pinch of black pepper 2–3 times daily.',
      'Gargle with warm salt + turmeric water before bedtime to soothe throat irritation.',
      'Avoid cold drinks, curd at night, and fried foods until throat congestion clears.',
    ],
  },
  {
    keywords: ['gas', 'acidity', 'pet', 'stomach', 'digestion', 'kabj', 'constipation', 'bloating', 'indigestion', 'jalan', 'acid'],
    understood: 'Acidity, Gas & Digestive Comfort',
    categoryMatch: (p) => {
      const t = `${p.category} ${p.name} ${p.indications}`.toLowerCase();
      return t.includes('digestion') || t.includes('acidity') || t.includes('pudina') || t.includes('isabgol') || t.includes('soda') || t.includes('liver') || t.includes('gas');
    },
    tips: [
      'Chew ½ teaspoon of roasted fennel (saunf) with a tiny piece of mishri after meals.',
      'Drink lukewarm water in the morning and avoid lying down immediately after eating.',
      'Limit overly spicy, oily, and late-night heavy meals to calm Pitta.',
    ],
  },
  {
    keywords: ['dard', 'pain', 'ghutne', 'knee', 'joint', 'kamar', 'back', 'muscle', 'sprain', 'moch', 'headache', 'sir', 'body ache', 'dukhavo'],
    understood: 'Joint, Back & Muscle Pain Relief',
    categoryMatch: (p) => {
      const t = `${p.category} ${p.name} ${p.indications}`.toLowerCase();
      return t.includes('pain') || t.includes('joint') || t.includes('balm') || t.includes('spray') || t.includes('oil');
    },
    tips: [
      'Apply gentle warm fomentation (hot water bag) on the painful joint for 10 minutes before massaging herbal oil.',
      'Add a pinch of turmeric + dry ginger (sonth) to warm milk at night to reduce stiffness.',
      'Avoid sitting in one posture for too long; do light stretching.',
    ],
  },
  {
    keywords: ['skin', 'pimple', 'acne', 'face', 'chehra', 'glow', 'dark spot', 'tan', 'dry skin', 'cream', 'face wash'],
    understood: 'Skin Clarity, Glow & Face Care',
    categoryMatch: (p) => {
      const t = `${p.category} ${p.name}`.toLowerCase();
      return t.includes('skin') || t.includes('face') || t.includes('cream') || t.includes('rose') || t.includes('aloe') || t.includes('charcoal');
    },
    tips: [
      'Wash your face gently twice daily with lukewarm water and avoid harsh scrubbing.',
      'Stay hydrated with 8+ glasses of water and include seasonal fruits for natural skin radiance.',
      'Apply pure rose water or aloe vera gel at night to calm skin inflammation.',
    ],
  },
  {
    keywords: ['hair', 'baal', 'dandruff', 'hair fall', 'jhad', 'scalp', 'shampoo', 'henna', 'mehndi'],
    understood: 'Hair Strength & Scalp Care',
    categoryMatch: (p) => {
      const t = `${p.category} ${p.name}`.toLowerCase();
      return t.includes('hair') || t.includes('shampoo') || t.includes('henna') || t.includes('shikakai') || t.includes('amla');
    },
    tips: [
      'Massage your scalp gently with lukewarm herbal oil twice a week to boost root circulation.',
      'Avoid very hot water on the scalp and comb hair gently when dry.',
      'Include iron- and protein-rich foods like soaked almonds, amla, and leafy greens.',
    ],
  },
  {
    keywords: ['energy', 'kamjori', 'weakness', 'tired', 'fatigue', 'vitamin', 'iron', 'calcium', 'sugar', 'diabetes', 'immunity', 'tonic', 'thakan'],
    understood: 'Daily Vitality, Energy & Nutrition',
    categoryMatch: (p) => {
      const t = `${p.category} ${p.name}`.toLowerCase();
      return t.includes('vitamin') || t.includes('energy') || t.includes('tonic') || t.includes('syrup') || t.includes('moringa') || t.includes('karela') || t.includes('jamun') || t.includes('diabetes') || t.includes('iron');
    },
    tips: [
      'Start your morning with warm water, soaked almonds/raisins, and 15 minutes of morning sunlight.',
      'Maintain a consistent sleep schedule (7–8 hours) so your body restores Ojas (vital energy).',
      'Eat fresh, warm home-cooked meals at regular times instead of skipping breakfast.',
    ],
  },
];

function buildFallbackResponse(query: string, catalog: Product[]): ConciergeResponsePayload {
  const qLower = query.toLowerCase();
  const matchedRule = SYMPTOM_RULES.find((rule) =>
    rule.keywords.some((kw) => qLower.includes(kw))
  );

  let picks: Product[] = [];
  if (matchedRule) {
    picks = catalog.filter(matchedRule.categoryMatch).slice(0, 3);
  } else {
    // Only use smartSearchProducts if it actually finds a high-relevance match; NEVER dump random catalog items
    picks = smartSearchProducts(catalog, query).slice(0, 3);
  }

  const understoodSymptom = matchedRule ? matchedRule.understood : query;
  const tips = matchedRule
    ? matchedRule.tips
    : [
        'Drink warm water through the day and eat light, freshly cooked meals.',
        'Get adequate rest and avoid cold, overly oily, or processed foods while recovering.',
        'If your symptom is severe, persistent, or accompanied by high fever, please consult a qualified doctor.',
      ];

  return {
    mode: 'smart_fallback',
    understoodSymptom,
    summary:
      picks.length > 0
        ? `We understood your concern (${understoodSymptom}) and matched ${picks.length} authentic in-stock Ayurvedic ${picks.length === 1 ? 'remedy' : 'remedies'} for you.`
        : `We understood your concern (${understoodSymptom}). We don't currently have a specific in-stock medicine for this exact symptom, so here are the best Ayurvedic home tips for relief.`,
    ayurvedicTips: tips,
    recommendations: picks.map((p) => ({
      productId: p.id,
      reason: p.indications
        ? `Specifically suited for ${p.indications.slice(0, 85)}`
        : `Authentic ${p.category} remedy from ${p.brand}.`,
      usageTip: p.dosage || 'Follow the dosage printed on the sealed pack or as advised by your doctor.',
    })),
  };
}

export async function POST(request: NextRequest) {
  let query = '';
  try {
    const body = (await request.json()) as { query?: unknown };
    query = typeof body?.query === 'string' ? body.query.trim().slice(0, 240) : '';
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  if (query.length < 2) {
    return NextResponse.json({ error: 'Please describe your symptom or wellness goal.' }, { status: 400 });
  }

  const catalog = await loadLiveInStockCatalog();
  if (catalog.length === 0) {
    return NextResponse.json({
      mode: 'smart_fallback',
      understoodSymptom: query,
      summary: 'Our live catalog is refreshing right now. Here are helpful Ayurvedic tips in the meantime.',
      ayurvedicTips: [
        'Drink warm water and rest well.',
        'Consult a doctor if symptoms persist or worsen.',
      ],
      recommendations: [],
    } satisfies ConciergeResponsePayload);
  }

  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    return NextResponse.json(buildFallbackResponse(query, catalog));
  }

  const catalogById = new Map(catalog.map((p) => [p.id, p]));
  const compactCatalog = catalog
    .map(
      (p) =>
        `${p.id} | ${p.name} | ${p.brand} | ${p.category} | ₹${p.sellingPrice} | ${
          p.indications || p.composition || ''
        }`
    )
    .join('\n');

  const systemPrompt = `You are AyurSwift AI, an advanced Ayurvedic symptom analyst for Bhavnagar, Gujarat.
Understand customer symptoms deeply in English, Hindi, Hinglish, or Gujarati (e.g. "khansi aur gala kharab hai", "pet ma gas thay che", "ghutne ka dard", "baal jhad rahe hain", "bukhar", "sar dard", "neend nahi aati").

STRICT ACCURACY RULES (100% PRECISION):
1. First deeply understand the user's exact symptom and name it clearly in "understoodSymptom" (3-6 words).
2. Search the LIVE CATALOG below ONLY for products that genuinely, directly treat that EXACT symptom.
3. NEVER recommend an unrelated product (e.g. NEVER recommend Henna, Soap, Face Wash, or Deodorant for cough/cold/fever/stomach/pain!).
4. If NO product in the LIVE CATALOG genuinely treats the user's exact symptom (for example: high fever, insomnia, migraine, eye infection, toothache, etc.), you MUST return "recommendations": [] (EMPTY ARRAY) and explain politely in "summary" that we don't currently stock a specific medicine for that symptom, while giving 3-4 genuinely helpful, safe Ayurvedic home remedies & lifestyle tips in "ayurvedicTips".
5. Only recommend 1 to 3 products whose exact "id" exists in LIVE CATALOG. Never invent IDs.
6. Always include 3 practical, safe, specific Ayurvedic home remedies / lifestyle tips in "ayurvedicTips" tailored to the user's symptom.
7. Return ONLY valid JSON matching:
{
  "understoodSymptom": "string",
  "summary": "string (1-2 warm, clear sentences)",
  "ayurvedicTips": ["tip 1", "tip 2", "tip 3"],
  "recommendations": [
    { "productId": "exact_id_from_catalog", "reason": "max 15 words why it fits this exact symptom", "usageTip": "max 15 words usage guidance" }
  ]
}

LIVE CATALOG:
${compactCatalog}`;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 9500);
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [{ text: `${systemPrompt}\n\nCUSTOMER SYMPTOM: "${query}"` }],
            },
          ],
          generationConfig: {
            temperature: 0.15,
            responseMimeType: 'application/json',
          },
        }),
      }
    );
    clearTimeout(timeout);

    if (!res.ok) {
      return NextResponse.json(buildFallbackResponse(query, catalog));
    }

    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const parsed = JSON.parse(rawText) as Partial<ConciergeResponsePayload>;

    const validRecs = (Array.isArray(parsed.recommendations) ? parsed.recommendations : [])
      .filter(
        (r): r is ConciergeRecommendation =>
          Boolean(r && typeof r.productId === 'string' && catalogById.has(r.productId))
      )
      .slice(0, 3);

    const tips = Array.isArray(parsed.ayurvedicTips)
      ? parsed.ayurvedicTips
          .map((t) => (typeof t === 'string' ? t.trim() : ''))
          .filter(Boolean)
          .slice(0, 4)
      : [];

    return NextResponse.json({
      mode: 'ai',
      understoodSymptom:
        typeof parsed.understoodSymptom === 'string' && parsed.understoodSymptom.trim()
          ? parsed.understoodSymptom.trim()
          : query,
      summary:
        typeof parsed.summary === 'string' && parsed.summary.trim()
          ? parsed.summary.trim()
          : validRecs.length > 0
          ? `Matched ${validRecs.length} authentic Ayurvedic remedies for your symptom.`
          : `We don't currently stock a specific medicine for "${query}", so here are the best Ayurvedic home tips for relief.`,
      ayurvedicTips:
        tips.length > 0
          ? tips
          : [
              'Stay hydrated with warm water and eat light, freshly cooked meals.',
              'Rest well and consult a qualified doctor if symptoms persist.',
            ],
      recommendations: validRecs.map((r) => ({
        productId: r.productId,
        reason: typeof r.reason === 'string' ? r.reason.trim() : 'Matched to your symptom.',
        usageTip:
          typeof r.usageTip === 'string'
            ? r.usageTip.trim()
            : 'Use as directed on the sealed pack.',
      })),
    } satisfies ConciergeResponsePayload);
  } catch {
    return NextResponse.json(buildFallbackResponse(query, catalog));
  }
}
