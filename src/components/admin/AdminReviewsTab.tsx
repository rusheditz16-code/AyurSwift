'use client';

import React, { useEffect, useState } from 'react';
import { Star, CheckCircle2, EyeOff, Trash2, MessageSquareReply, RefreshCw } from 'lucide-react';
import type { ProductReview, ReviewStatus } from '@/lib/reviewsStore';

export function AdminReviewsTab() {
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadReviews = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/reviews?admin=1', { cache: 'no-store' });
      const data = (await res.json()) as { success?: boolean; reviews?: ProductReview[] };
      if (data.success && Array.isArray(data.reviews)) {
        setReviews(data.reviews);
      }
    } catch {}
    setLoading(false);
  };

  useEffect(() => {
    let active = true;
    fetch('/api/reviews?admin=1', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data: { success?: boolean; reviews?: ProductReview[] }) => {
        if (active && data.success && Array.isArray(data.reviews)) {
          setReviews(data.reviews);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const updateStatus = async (id: string, status: ReviewStatus) => {
    setBusyId(id);
    try {
      const res = await fetch('/api/reviews', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status }),
      });
      const data = (await res.json()) as { success?: boolean; review?: ProductReview };
      if (data.success && data.review) {
        setReviews((prev) => prev.map((r) => (r.id === id ? data.review! : r)));
      }
    } finally {
      setBusyId(null);
    }
  };

  const saveReply = async (id: string) => {
    const reply = (replyDrafts[id] || '').trim();
    setBusyId(id);
    try {
      const res = await fetch('/api/reviews', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, adminReply: reply }),
      });
      const data = (await res.json()) as { success?: boolean; review?: ProductReview };
      if (data.success && data.review) {
        setReviews((prev) => prev.map((r) => (r.id === id ? data.review! : r)));
      }
    } finally {
      setBusyId(null);
    }
  };

  const removeReview = async (id: string) => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/reviews?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      const data = (await res.json()) as { success?: boolean };
      if (data.success) {
        setReviews((prev) => prev.filter((r) => r.id !== id));
      }
    } finally {
      setBusyId(null);
    }
  };

  const pendingCount = reviews.filter((r) => r.status === 'PENDING').length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-gray-200 rounded-2xl p-4">
        <div>
          <h2 className="text-base font-black text-gray-900">Customer Reviews Moderation</h2>
          <p className="text-xs text-gray-500">
            Verified buyers auto-publish &amp; receive a scratch card. Non-buyer reviews wait here for your approval.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {pendingCount > 0 && (
            <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-extrabold">
              {pendingCount} Pending
            </span>
          )}
          <button
            type="button"
            onClick={() => void loadReviews()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-gray-200 hover:bg-gray-50 text-xs font-bold text-gray-700 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center text-xs text-gray-500">
          Loading customer reviews...
        </div>
      ) : reviews.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center text-xs text-gray-500">
          No customer reviews submitted yet.
        </div>
      ) : (
        <div className="space-y-3">
          {reviews.map((rev) => (
            <div
              key={rev.id}
              className="bg-white rounded-2xl border border-gray-200 p-4 space-y-2.5 shadow-2xs"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-extrabold text-sm text-gray-900">{rev.productName}</span>
                    <span
                      className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                        rev.status === 'APPROVED'
                          ? 'bg-emerald-100 text-emerald-800'
                          : rev.status === 'PENDING'
                          ? 'bg-amber-100 text-amber-900'
                          : 'bg-gray-100 text-gray-600'
                      }`}
                    >
                      {rev.status}
                    </span>
                    {rev.verifiedBuyer && (
                      <span className="text-[10px] font-extrabold text-[#0C831F] bg-[#ECFDF3] px-2 py-0.5 rounded-full">
                        ✓ Verified Buyer
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-gray-500">
                    {rev.customerName} ({rev.customerPhoneMasked}) • {rev.city} •{' '}
                    {new Date(rev.createdAt).toLocaleDateString('en-IN')}
                  </div>
                </div>
                <div className="flex items-center gap-0.5">
                  {Array.from({ length: rev.rating }).map((_, i) => (
                    <Star key={i} className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                  ))}
                </div>
              </div>

              <p className="text-xs text-gray-800 bg-gray-50 rounded-xl p-2.5 border border-gray-100">
                {rev.comment}
              </p>

              <div className="flex flex-wrap items-center gap-2">
                {rev.status !== 'APPROVED' && (
                  <button
                    type="button"
                    disabled={busyId === rev.id}
                    onClick={() => void updateStatus(rev.id, 'APPROVED')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0C831F] text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Approve</span>
                  </button>
                )}
                {rev.status !== 'HIDDEN' && (
                  <button
                    type="button"
                    disabled={busyId === rev.id}
                    onClick={() => void updateStatus(rev.id, 'HIDDEN')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    <EyeOff className="w-3.5 h-3.5" />
                    <span>Hide</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={busyId === rev.id}
                  onClick={() => void removeReview(rev.id)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="text"
                  value={replyDrafts[rev.id] ?? rev.adminReply ?? ''}
                  onChange={(e) =>
                    setReplyDrafts((prev) => ({ ...prev, [rev.id]: e.target.value }))
                  }
                  placeholder="Write an official AyurSwift Pharmacy reply..."
                  className="flex-1 px-3 py-1.5 rounded-lg border border-gray-200 text-xs"
                />
                <button
                  type="button"
                  disabled={busyId === rev.id}
                  onClick={() => void saveReply(rev.id)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#1B2A21] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  <MessageSquareReply className="w-3.5 h-3.5" />
                  <span>Reply</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
