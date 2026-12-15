import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdminClient, verifyAdminSessionStrict } from '@/lib/serverSecurity';
import {
  buildProductEmbeddingText,
  formatPgVectorLiteral,
  generateTextEmbedding,
} from '@/lib/aiEmbeddings';

export async function POST(request: NextRequest) {
  const auth = await verifyAdminSessionStrict(request);
  if (!auth) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!process.env.GEMINI_API_KEY?.trim()) {
    return NextResponse.json(
      { error: 'GEMINI_API_KEY is not configured in environment variables.' },
      { status: 400 }
    );
  }

  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json({ error: 'Supabase admin client unavailable.' }, { status: 500 });
  }

  const { data: rows, error } = await supabase
    .from('products')
    .select('id, name, brand, category, form, pack_size, indications, composition')
    .eq('is_live', true)
    .limit(200);

  if (error || !rows) {
    return NextResponse.json({ error: error?.message || 'Failed to load products.' }, { status: 500 });
  }

  let indexed = 0;
  for (const row of rows) {
    const desc = [row.form, row.indications, row.composition].filter(Boolean).join(' • ');
    const text = buildProductEmbeddingText({
      id: row.id,
      name: row.name,
      brand: row.brand,
      category: row.category,
      description: desc || null,
      packSize: row.pack_size,
      activeIngredients: null,
    });
    const vector = await generateTextEmbedding(text, 'RETRIEVAL_DOCUMENT').catch(() => null);
    if (!vector) continue;

    const { error: upErr } = await supabase
      .from('products')
      .update({ embedding: formatPgVectorLiteral(vector) })
      .eq('id', row.id);

    if (!upErr) indexed += 1;
  }

  return NextResponse.json({ ok: true, total: rows.length, indexed });
}
