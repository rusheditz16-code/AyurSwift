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
  mode: 'gemini' | 'smart_fallback';
  summary: string;
  lifestyleTip: string;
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

function buildFallbackResponse(query: string, catalog: Product[]): ConciergeResponsePayload {
  const matched = smartSearchProducts(catalog, query);
  const picks = (matched.length > 0 ? matched : catalog).slice(0, 3);
  return {
    mode: 'smart_fallback',
    summary:
      matched.length > 0
        ? `Based on "${query}", here are the most relevant authentic Ayurvedic remedies currently in stock.`
        : `Here are our top-rated authentic Ayurvedic essentials currently in stock for daily wellness.`,
    lifestyleTip:
      'Stay hydrated with warm water, avoid cold/fried foods during recovery, and consult a doctor if symptoms persist.',
    recommendations: picks.map((p) => ({
      productId: p.id,
      reason: p.indications
        ? `Targeted for ${p.indications.slice(0, 90)}`
        : `Authentic ${p.category} formulation from ${p.brand}.`,
      usageTip: 'Follow the dosage printed on the sealed pack or as advised by your physician.',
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
      summary: 'Our catalog is refreshing right now. Please try again in a moment.',
      lifestyleTip: 'Drink warm water and rest well.',
      recommendations: [],
    });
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

  const systemPrompt = `You are AyurSwift AI, an expert Ayurvedic pharmacy concierge for Bhavnagar, Gujarat.
Understand queries in English, Hindi, Hinglish, and Gujarati (e.g. "khansi", "gala kharab", "pet ma gas", "ghutne ka dard", "hair fall", "pimples", "kamjori").
STRICT RULES:
1. Recommend ONLY 1 to 3 products whose exact "id" appears in the LIVE CATALOG below. NEVER invent products or IDs.
2. Pick products with 100% clinical/symptom relevance. If the user asks for cough/cold, ONLY pick cough/cold/immunity products — never unrelated soaps or creams.
3. Keep "summary" warm, concise (1 sentence), and safe (never claim to cure serious diseases).
4. Keep each "reason" and "usageTip" crisp (max 15 words each).
5. Return ONLY valid JSON matching:
{
  "summary": "string",
  "lifestyleTip": "string",
  "recommendations": [
    { "productId": "exact_id_from_catalog", "reason": "why it fits", "usageTip": "short usage tip" }
  ]
}

LIVE CATALOG:
${compactCatalog}`;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 9000);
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
              parts: [{ text: `${systemPrompt}\n\nCUSTOMER QUERY: "${query}"` }],
            },
          ],
          generationConfig: {
            temperature: 0.2,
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

    if (validRecs.length === 0) {
      return NextResponse.json(buildFallbackResponse(query, catalog));
    }

    return NextResponse.json({
      mode: 'gemini',
      summary:
        typeof parsed.summary === 'string' && parsed.summary.trim()
          ? parsed.summary.trim()
          : `Curated authentic Ayurvedic routine for "${query}".`,
      lifestyleTip:
        typeof parsed.lifestyleTip === 'string' && parsed.lifestyleTip.trim()
          ? parsed.lifestyleTip.trim()
          : 'Stay hydrated with warm water and follow the pack dosage instructions.',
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
