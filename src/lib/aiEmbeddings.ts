/**
 * Gemini text-embedding-004 (768-dim) helper for Supabase pgvector semantic product search.
 * Requires GEMINI_API_KEY in environment variables; degrades gracefully when absent.
 */

export interface EmbeddableProduct {
  id: string;
  name: string;
  brand?: string | null;
  category?: string | null;
  description?: string | null;
  packSize?: string | null;
  activeIngredients?: string[] | null;
}

export function buildProductEmbeddingText(p: EmbeddableProduct): string {
  const parts = [
    p.name,
    p.brand ? `Brand: ${p.brand}` : '',
    p.category ? `Category: ${p.category}` : '',
    p.packSize ? `Pack: ${p.packSize}` : '',
    p.activeIngredients?.length ? `Ingredients: ${p.activeIngredients.join(', ')}` : '',
    p.description ? p.description.slice(0, 400) : '',
  ].filter(Boolean);
  return parts.join(' | ');
}

export async function generateTextEmbedding(
  text: string,
  taskType: 'RETRIEVAL_QUERY' | 'RETRIEVAL_DOCUMENT' = 'RETRIEVAL_QUERY'
): Promise<number[] | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  const cleanText = text.trim().slice(0, 1200);
  if (!cleanText) return null;

  const models = [
    { name: 'gemini-embedding-001', extra: { outputDimensionality: 768 } },
    { name: 'text-embedding-004', extra: {} },
  ];

  for (const m of models) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${m.name}:embedContent?key=${encodeURIComponent(apiKey)}`;
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: `models/${m.name}`,
          content: { parts: [{ text: cleanText }] },
          taskType,
          ...m.extra,
        }),
      });
      if (!res.ok) continue;
      const data = (await res.json()) as { embedding?: { values?: number[] } };
      const values = data?.embedding?.values;
      if (Array.isArray(values) && values.length === 768) return values;
    } catch {
      // try next model
    }
  }
  return null;
}

export function formatPgVectorLiteral(values: number[]): string {
  return `[${values.map((v) => Number(v.toFixed(6))).join(',')}]`;
}
