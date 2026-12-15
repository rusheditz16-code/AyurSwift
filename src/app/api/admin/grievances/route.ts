import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdminClient, verifyAdminSessionStrict } from '@/lib/serverSecurity';

export async function GET(request: NextRequest) {
  const auth = await verifyAdminSessionStrict(request);
  if (!auth) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json({ error: 'Database unavailable.' }, { status: 500 });
  }

  const { data, error } = await supabase
    .from('grievances')
    .select('id, order_id, customer_name, customer_phone, issue_type, description, status, resolution_note, created_at, updated_at')
    .order('created_at', { ascending: false })
    .limit(50);

  if (error) {
    return NextResponse.json({ error: 'Failed to load grievances.' }, { status: 500 });
  }

  return NextResponse.json({ grievances: data || [] });
}

export async function PATCH(request: NextRequest) {
  const auth = await verifyAdminSessionStrict(request);
  if (!auth) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const id = String(body?.id || '').trim().toUpperCase();
  const status = String(body?.status || '').trim().toUpperCase();
  const resolutionNote = String(body?.resolutionNote || '').trim().slice(0, 500) || null;

  if (!id || !['ACKNOWLEDGED', 'IN_REVIEW', 'RESOLVED', 'REJECTED'].includes(status)) {
    return NextResponse.json({ error: 'Invalid ticket id or status.' }, { status: 400 });
  }

  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json({ error: 'Database unavailable.' }, { status: 500 });
  }

  const { data, error } = await supabase
    .from('grievances')
    .update({ status, resolution_note: resolutionNote, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select('id, status, resolution_note, updated_at')
    .single();

  if (error || !data) {
    return NextResponse.json({ error: 'Could not update ticket.' }, { status: 500 });
  }

  return NextResponse.json({ ok: true, ticket: data });
}
