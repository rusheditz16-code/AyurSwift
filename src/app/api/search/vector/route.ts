import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdminClient } from '@/lib/serverSecurity';
import { formatPgVectorLiteral, generateTextEmbedding } from '@/lib/aiEmbeddings';

export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get('q') || '').trim();
  if (q.length < 3) {
    return NextResponse.json({ mode: 'short_query', ids: [] });
  }

  const embedding = await generateTextEmbedding(q, 'RETRIEVAL_QUERY').catch(() => null);
  if (!embedding) {
    return NextResponse.json({ mode: 'local_fallback', ids: [] });
  }

  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json({ mode: 'no_db', ids: [] });
  }

  const { data, error } = await supabase.rpc('match_products', {
    query_embedding: formatPgVectorLiteral(embedding),
    match_threshold: 0.45,
    match_count: 12,
  });

  if (error || !Array.isArray(data)) {
    return NextResponse.json({ mode: 'rpc_fallback', ids: [] });
  }

  const ids = data
    .map((row: { id?: string }) => (typeof row?.id === 'string' ? row.id : ''))
    .filter(Boolean);

  return NextResponse.json(
    { mode: 'pgvector', ids },
    { headers: { 'Cache-Control': 'private, max-age=30' } }
  );
}
