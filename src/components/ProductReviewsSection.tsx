'use client';

import React, { useEffect, useState } from 'react';
import { Star, CheckCircle2, Sparkles, MessageSquarePlus } from 'lucide-react';
import type { Product } from '@/types';
import type { ProductReview } from '@/lib/reviewsStore';
import type { ScratchCardRecord } from '@/lib/loyaltyStore';
import { ScratchCardModal } from '@/components/ScratchCardModal';

const QUICK_TAGS = [
  'Fast Delivery',
  'Genuine Pack',
  'Effective Relief',
  'Great Value',
  'Good Packaging',
];

interface ProductReviewsSectionProps {
  product: Product;
}

export function ProductReviewsSection({ product }: ProductReviewsSectionProps) {
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [loadedProductId, setLoadedProductId] = useState<string>('');
  const loading = loadedProductId !== product.id;
  const [showForm, setShowForm] = useState(false);

  const [rating, setRating] = useState(5);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [selectedTags, setSelectedTags] = useState<string[]>(['Genuine Pack']);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [scratchCard, setScratchCard] = useState<ScratchCardRecord | null>(null);

  useEffect(() => {
    let active = true;
    fetch(`/api/reviews?productId=${encodeURIComponent(product.id)}`)
      .then((r) => r.json())
      .then((d: { success?: boolean; reviews?: ProductReview[] }) => {
        if (active && d.success && Array.isArray(d.reviews)) {
          setReviews(d.reviews);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadedProductId(product.id);
      });
    return () => {
      active = false;
    };
  }, [product.id]);

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : prev.length < 3 ? [...prev, tag] : prev
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !comment.trim()) {
      setNotice({ type: 'err', text: 'Please enter your name and a short review.' });
      return;
    }
    setSubmitting(true);
    setNotice(null);
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: product.id,
          productName: product.name,
          customerName: customerName.trim(),
          customerPhone: customerPhone.replace(/\D/g, '').slice(-10),
          rating,
          tags: selectedTags,
          comment: comment.trim(),
        }),
      });
      const data = (await res.json()) as {
        success?: boolean;
        review?: ProductReview;
        scratchCard?: ScratchCardRecord | null;
        error?: string;
      };
      if (!res.ok || !data.success || !data.review) {
        setNotice({ type: 'err', text: data.error || 'Could not submit review.' });
        return;
      }

      if (data.review.status === 'APPROVED') {
        setReviews((prev) => [data.review!, ...prev]);
        setNotice({
          type: 'ok',
          text: 'Verified Buyer review published! Scratch your reward card below.',
        });
      } else {
        setNotice({
          type: 'ok',
          text: 'Thank you! Your review has been submitted for quick approval.',
        });
      }

      if (data.scratchCard && !data.scratchCard.scratched) {
        setScratchCard(data.scratchCard);
      }

      setComment('');
      setShowForm(false);
    } catch {
      setNotice({ type: 'err', text: 'Network error. Please try again.' });
    } finally {
      setSubmitting(false);
    }
  };

  const avgRating =
    reviews.length > 0
      ? (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1)
      : null;

  return (
    <div className="pt-4 border-t border-[#EFEAE0] space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h4 className="font-extrabold text-sm text-[#181B18]">Customer Reviews</h4>
          {avgRating && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#ECFDF3] border border-[#BBF7D0] text-[#0A5C16] text-[11px] font-extrabold tabular-nums">
              <Star className="w-3 h-3 fill-[#0C831F] text-[#0C831F]" />
              {avgRating} ({reviews.length})
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => {
            setShowForm((v) => !v);
            setNotice(null);
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#ECFDF3] hover:bg-[#0C831F] text-[#0C831F] hover:text-white border border-[#0C831F]/30 text-[11px] font-extrabold transition-colors cursor-pointer"
        >
          <MessageSquarePlus className="w-3.5 h-3.5" />
          <span>{showForm ? 'Close' : 'Write Review & Win Coins'}</span>
        </button>
      </div>

      {notice && (
        <div
          className={`p-2.5 rounded-xl text-xs font-bold ${
            notice.type === 'ok'
              ? 'bg-[#ECFDF3] text-[#0A5C16] border border-[#BBF7D0]'
              : 'bg-rose-50 text-rose-700 border border-rose-200'
          }`}
        >
          {notice.text}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="p-3.5 rounded-2xl bg-[#FAF8F4] border border-[#E5DAC6] space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-[#181B18]">Your Rating</span>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setRating(n)}
                  className="p-0.5 cursor-pointer"
                  aria-label={`Rate ${n} stars`}
                >
                  <Star
                    className={`w-5 h-5 ${
                      n <= rating ? 'fill-amber-400 text-amber-500' : 'text-gray-300'
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Your Name *"
              required
              className="px-3 py-2 rounded-xl bg-white border border-[#E5DAC6] text-xs font-medium text-gray-900"
            />
            <input
              type="tel"
              inputMode="numeric"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
              placeholder="Order Mobile (for Scratch Card)"
              className="px-3 py-2 rounded-xl bg-white border border-[#E5DAC6] text-xs font-medium text-gray-900"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {QUICK_TAGS.map((tag) => {
              const active = selectedTags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleTag(tag)}
                  className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold border cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#0C831F] text-white border-[#0C831F]'
                      : 'bg-white text-[#5C5346] border-[#E5DAC6]'
                  }`}
                >
                  {tag}
                </button>
              );
            })}
          </div>

          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            rows={2}
            required
            placeholder="Share your honest experience..."
            className="w-full px-3 py-2 rounded-xl bg-white border border-[#E5DAC6] text-xs font-medium text-gray-900 resize-none"
          />

          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[#0C831F]">
              <Sparkles className="w-3 h-3" />
              Verified buyers win a Scratch Card (up to 500 Coins)
            </span>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-xl bg-[#0C831F] hover:bg-[#096B19] text-white font-extrabold text-xs cursor-pointer disabled:opacity-60"
            >
              {submitting ? 'Submitting...' : 'Submit Review'}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="text-xs text-gray-400">Loading reviews...</div>
      ) : reviews.length === 0 ? (
        <p className="text-xs text-[#5C5346]">
          No reviews yet. Be the first verified buyer to review &amp; unlock a Scratch Card!
        </p>
      ) : (
        <div className="space-y-2.5 max-h-60 overflow-y-auto thin-scrollbar pr-1">
          {reviews.map((rev) => (
            <div
              key={rev.id}
              className="p-3 rounded-xl bg-[#FAF8F4] border border-[#EFEAE0] space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="font-extrabold text-xs text-[#181B18] truncate">
                    {rev.customerName}
                  </span>
                  {rev.verifiedBuyer && (
                    <span className="inline-flex items-center gap-0.5 text-[9.5px] font-extrabold text-[#0A5C16] bg-[#ECFDF3] px-1.5 py-0.5 rounded-full shrink-0">
                      <CheckCircle2 className="w-2.5 h-2.5" />
                      Verified
                    </span>
                  )}
                  <span className="text-[10px] text-gray-400 truncate">• {rev.city}</span>
                </div>
                <div className="flex items-center gap-0.5 shrink-0">
                  {Array.from({ length: rev.rating }).map((_, i) => (
                    <Star key={i} className="w-3 h-3 fill-amber-400 text-amber-500" />
                  ))}
                </div>
              </div>
              {rev.tags.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {rev.tags.map((t) => (
                    <span
                      key={t}
                      className="text-[9.5px] font-bold px-1.5 py-0.5 rounded bg-white border border-[#E5DAC6] text-[#5C5346]"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              )}
              <p className="text-xs text-[#333] leading-relaxed">{rev.comment}</p>
              {rev.adminReply && (
                <div className="mt-1.5 pl-2.5 border-l-2 border-[#0C831F] text-[11px] text-[#0A5C16] bg-white/80 p-2 rounded-r-lg">
                  <span className="font-extrabold">AyurSwift Pharmacy:</span> {rev.adminReply}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <ScratchCardModal
        card={scratchCard}
        phone={customerPhone}
        onClose={() => setScratchCard(null)}
      />
    </div>
  );
}
