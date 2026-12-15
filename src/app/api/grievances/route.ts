import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdminClient } from '@/lib/serverSecurity';

const ALLOWED_ISSUES = new Set([
  'DAMAGED_ITEM',
  'WRONG_ITEM',
  'MISSING_ITEM',
  'REFUND_STATUS',
  'DELIVERY_DELAY',
  'DATA_DELETION',
  'OTHER',
]);

function generateTicketId(): string {
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `GRV-${rand}`;
}

export async function GET(request: NextRequest) {
  const ticketId = (request.nextUrl.searchParams.get('ticketId') || '').trim().toUpperCase();
  if (!ticketId) {
    return NextResponse.json({ error: 'ticketId is required.' }, { status: 400 });
  }

  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json({ error: 'Service unavailable.' }, { status: 500 });
  }

  const { data, error } = await supabase
    .from('grievances')
    .select('id, order_id, issue_type, status, resolution_note, created_at, updated_at')
    .eq('id', ticketId)
    .maybeSingle();

  if (error || !data) {
    return NextResponse.json({ error: 'Ticket not found.' }, { status: 404 });
  }

  return NextResponse.json({ ticket: data });
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  const customerName = String(body.customerName || '').trim().slice(0, 80);
  const customerPhone = String(body.customerPhone || '').replace(/\D/g, '').slice(-10);
  const orderId = String(body.orderId || '').trim().slice(0, 40) || null;
  const issueType = String(body.issueType || 'OTHER').trim().toUpperCase();
  const description = String(body.description || '').trim().slice(0, 800);

  if (customerName.length < 2) {
    return NextResponse.json({ error: 'Please enter your full name.' }, { status: 400 });
  }
  if (customerPhone.length !== 10) {
    return NextResponse.json({ error: 'Please enter a valid 10-digit mobile number.' }, { status: 400 });
  }
  if (!ALLOWED_ISSUES.has(issueType)) {
    return NextResponse.json({ error: 'Invalid issue type.' }, { status: 400 });
  }
  if (description.length < 10) {
    return NextResponse.json({ error: 'Please describe your issue (at least 10 characters).' }, { status: 400 });
  }

  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json({ error: 'Database unavailable.' }, { status: 500 });
  }

  const ticketId = generateTicketId();
  const { data, error } = await supabase
    .from('grievances')
    .insert({
      id: ticketId,
      order_id: orderId,
      customer_name: customerName,
      customer_phone: customerPhone,
      issue_type: issueType,
      description,
      status: 'ACKNOWLEDGED',
      resolution_note: 'Auto-acknowledged by AyurSwift Grievance Desk. Our officer will review within 48 hours.',
    })
    .select('id, order_id, issue_type, status, resolution_note, created_at')
    .single();

  if (error || !data) {
    return NextResponse.json({ error: 'Could not register grievance. Please try again.' }, { status: 500 });
  }

  return NextResponse.json({ ok: true, ticket: data }, { status: 201 });
}
