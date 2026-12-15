'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ShieldCheck, CheckCircle2, Search, MessageCircle } from 'lucide-react';

interface TicketInfo {
  id: string;
  order_id: string | null;
  issue_type: string;
  status: string;
  resolution_note: string | null;
  created_at: string;
}

export default function GrievancePortalPage() {
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [orderId, setOrderId] = useState('');
  const [issueType, setIssueType] = useState('DAMAGED_ITEM');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdTicket, setCreatedTicket] = useState<TicketInfo | null>(null);

  const [lookupId, setLookupId] = useState('');
  const [lookupResult, setLookupResult] = useState<TicketInfo | null>(null);
  const [lookupError, setLookupError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/grievances', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName,
          customerPhone,
          orderId,
          issueType,
          description,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not submit grievance.');
      } else {
        setCreatedTicket(data.ticket);
      }
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError('');
    setLookupResult(null);
    if (!lookupId.trim()) return;
    try {
      const res = await fetch(`/api/grievances?ticketId=${encodeURIComponent(lookupId.trim())}`);
      const data = await res.json();
      if (!res.ok) setLookupError(data.error || 'Ticket not found.');
      else setLookupResult(data.ticket);
    } catch {
      setLookupError('Could not check ticket status.');
    }
  };

  return (
    <main className="min-h-screen bg-[#F9F6F0] text-[#181B18] py-10 px-4">
      <div className="max-w-2xl mx-auto bg-white rounded-3xl border border-[#E6DFD3] shadow-[0_8px_30px_rgba(19,78,58,0.06)] p-6 sm:p-8 space-y-6">
        <div className="flex items-center justify-between border-b border-[#EFEAE0] pb-4">
          <Link href="/" className="inline-flex items-center gap-2">
            <img src="/ayurswift-logo.png" alt="AyurSwift" width={120} height={30} className="h-7 w-auto object-contain" />
          </Link>
          <Link href="/" className="text-xs font-bold text-[#134E3A] hover:underline">
            ← Back to Store
          </Link>
        </div>

        <header className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#B88A44]">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Automated Grievance Redressal Desk</span>
          </div>
          <h1 className="text-2xl font-bold text-[#134E3A]">File a Grievance or Track Ticket</h1>
          <p className="text-xs text-[#5C5346]">
            Grievance Officer: <strong>Rushiraj Dabhi</strong> • Email: <strong>ayurswift.care@gmail.com</strong> • Instant Ticket Acknowledgment (E-Commerce Rules, 2020)
          </p>
        </header>

        {createdTicket ? (
          <div className="p-5 rounded-2xl bg-[#ECF4F1] border border-[#C7DED5] space-y-3">
            <div className="flex items-center gap-2 text-[#134E3A] font-extrabold text-sm">
              <CheckCircle2 className="w-5 h-5" />
              <span>Grievance Acknowledged — Ticket #{createdTicket.id}</span>
            </div>
            <p className="text-xs text-[#3F3A32] leading-relaxed">
              Your complaint has been logged and officially acknowledged. Our Grievance Officer will review and resolve it within 15 days.
              For damaged/wrong item claims, please share your <strong>continuous uncut unboxing video</strong> on WhatsApp now:
            </p>
            <div className="flex flex-wrap gap-2">
              <a
                href={`https://wa.me/919624766242?text=${encodeURIComponent(
                  `Grievance Ticket #${createdTicket.id}${createdTicket.order_id ? ` (Order #${createdTicket.order_id})` : ''} — Attaching unboxing video / details.`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#134E3A] text-white text-xs font-extrabold hover:bg-[#0D3A2B]"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Send Unboxing Video on WhatsApp</span>
              </a>
              <button
                type="button"
                onClick={() => setCreatedTicket(null)}
                className="px-4 py-2 rounded-xl bg-white border border-[#C7DED5] text-[#134E3A] text-xs font-bold cursor-pointer"
              >
                File Another Ticket
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-gray-700 mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Your full name"
                  className="w-full px-3 py-2 rounded-xl border border-[#E6DFD3] focus:outline-none focus:border-[#134E3A]"
                />
              </div>
              <div>
                <label className="block font-bold text-gray-700 mb-1">10-Digit Mobile *</label>
                <input
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="10-digit WhatsApp number"
                  className="w-full px-3 py-2 rounded-xl border border-[#E6DFD3] focus:outline-none focus:border-[#134E3A]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-gray-700 mb-1">Order ID (optional)</label>
                <input
                  type="text"
                  value={orderId}
                  onChange={(e) => setOrderId(e.target.value)}
                  placeholder="e.g. AS-1234"
                  className="w-full px-3 py-2 rounded-xl border border-[#E6DFD3] focus:outline-none focus:border-[#134E3A]"
                />
              </div>
              <div>
                <label className="block font-bold text-gray-700 mb-1">Issue Type *</label>
                <select
                  value={issueType}
                  onChange={(e) => setIssueType(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#E6DFD3] bg-white focus:outline-none focus:border-[#134E3A]"
                >
                  <option value="DAMAGED_ITEM">Damaged / Leaking Item</option>
                  <option value="WRONG_ITEM">Wrong Item Delivered</option>
                  <option value="MISSING_ITEM">Missing Item</option>
                  <option value="REFUND_STATUS">Refund / Payment Query</option>
                  <option value="DELIVERY_DELAY">Delivery Delay</option>
                  <option value="DATA_DELETION">DPDP Data Deletion Request</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-bold text-gray-700 mb-1">Describe Your Issue *</label>
              <textarea
                required
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Briefly describe the issue..."
                className="w-full px-3 py-2 rounded-xl border border-[#E6DFD3] focus:outline-none focus:border-[#134E3A]"
              />
            </div>

            {error && <p className="text-rose-600 font-bold">{error}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-xl bg-[#134E3A] hover:bg-[#0D3A2B] disabled:opacity-60 text-white font-extrabold text-xs cursor-pointer"
            >
              {submitting ? 'Generating Ticket...' : 'Submit Grievance & Get Instant Ticket ID'}
            </button>
          </form>
        )}

        {/* Track Existing Ticket */}
        <div className="pt-4 border-t border-[#EFEAE0] space-y-2.5">
          <div className="text-xs font-extrabold text-[#134E3A]">Track Existing Grievance Ticket</div>
          <form onSubmit={handleLookup} className="flex gap-2">
            <input
              type="text"
              value={lookupId}
              onChange={(e) => setLookupId(e.target.value.toUpperCase())}
              placeholder="Enter Ticket ID (e.g. GRV-AB12CD)"
              className="flex-1 px-3 py-2 text-xs rounded-xl border border-[#E6DFD3] uppercase"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-gray-900 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Track</span>
            </button>
          </form>
          {lookupError && <p className="text-xs text-rose-600 font-semibold">{lookupError}</p>}
          {lookupResult && (
            <div className="p-3 rounded-xl bg-[#FAF7F0] border border-[#E6DFD3] text-xs space-y-1">
              <div className="flex items-center justify-between">
                <strong className="font-mono text-[#134E3A]">{lookupResult.id}</strong>
                <span className="px-2 py-0.5 rounded-full bg-[#ECF4F1] text-[#134E3A] font-extrabold text-[10px]">
                  {lookupResult.status}
                </span>
              </div>
              {lookupResult.resolution_note && (
                <p className="text-[#5C5346]">{lookupResult.resolution_note}</p>
              )}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
