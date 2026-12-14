'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Gift, Sparkles, X, Copy, Check, Coins } from 'lucide-react';
import type { ScratchCardRecord } from '@/lib/loyaltyStore';

interface ScratchCardModalProps {
  card: ScratchCardRecord | null;
  phone: string;
  onClose: () => void;
  onRevealed?: (updatedCard: ScratchCardRecord, coinsBalance: number) => void;
  onApplyCoupon?: (code: string) => void;
}

export function ScratchCardModal({
  card,
  phone,
  onClose,
  onRevealed,
  onApplyCoupon,
}: ScratchCardModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const revealedRef = useRef(false);
  const [revealedCard, setRevealedCard] = useState<ScratchCardRecord | null>(null);
  const [isScratching, setIsScratching] = useState(false);
  const [copiedCardId, setCopiedCardId] = useState<string | null>(null);

  const activeCard = revealedCard && card && revealedCard.id === card.id ? revealedCard : card;
  const isRevealed = Boolean(activeCard?.scratched);
  const copied = Boolean(activeCard && copiedCardId === activeCard.id);

  useEffect(() => {
    revealedRef.current = Boolean(card?.scratched);

    if (!card || card.scratched) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const grad = ctx.createLinearGradient(0, 0, w, h);
    if (card.type === 'VIP_COUPON') {
      grad.addColorStop(0, '#D97706');
      grad.addColorStop(0.5, '#FACC15');
      grad.addColorStop(1, '#B45309');
    } else {
      grad.addColorStop(0, '#0C831F');
      grad.addColorStop(0.5, '#16A34A');
      grad.addColorStop(1, '#0A5C16');
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SCRATCH HERE', w / 2, h / 2 - 4);
    ctx.font = '600 11px sans-serif';
    ctx.fillText(
      card.type === 'VIP_COUPON' ? 'Win up to ₹100 OFF Coupon' : 'Win up to 500 AyurCoins',
      w / 2,
      h / 2 + 16
    );
  }, [card]);

  if (!activeCard) return null;

  const triggerReveal = async () => {
    if (revealedRef.current || isScratching) return;
    revealedRef.current = true;
    setIsScratching(true);
    try {
      const res = await fetch('/api/loyalty', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'scratch',
          phone,
          cardId: activeCard.id,
        }),
      });
      const data = (await res.json()) as {
        success?: boolean;
        card?: ScratchCardRecord;
        coinsBalance?: number;
      };
      if (data.success && data.card) {
        setRevealedCard(data.card);
        onRevealed?.(data.card, Number(data.coinsBalance ?? 0));
      } else {
        setRevealedCard({ ...activeCard, scratched: true });
      }
    } catch {
      setRevealedCard({ ...activeCard, scratched: true });
    } finally {
      setIsScratching(false);
    }
  };

  const scratchAt = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas || revealedRef.current) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * canvas.width;
    const y = ((clientY - rect.top) / rect.height) * canvas.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(x, y, 22, 0, Math.PI * 2);
    ctx.fill();

    // Sample alpha to auto-reveal once ~32% scratched
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let cleared = 0;
    const total = pixels.length / 16;
    for (let i = 3; i < pixels.length; i += 16) {
      if (pixels[i] === 0) cleared++;
    }
    if (cleared / total > 0.32) {
      void triggerReveal();
    }
  };

  const copyCode = async () => {
    if (!activeCard.couponCode) return;
    try {
      await navigator.clipboard.writeText(activeCard.couponCode);
      setCopiedCardId(activeCard.id);
      setTimeout(() => setCopiedCardId(null), 1800);
    } catch {}
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label={activeCard.title}
    >
      <div className="bg-white rounded-3xl max-w-sm w-full p-5 shadow-2xl border border-[#E5DAC6] relative space-y-4 animate-modal-pop">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close scratch card"
          className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700 flex items-center justify-center cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="text-center space-y-1 pt-1">
          <div className="inline-flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-wider text-[#0C831F] bg-[#ECFDF3] px-2.5 py-0.5 rounded-full">
            <Sparkles className="w-3 h-3" />
            <span>AyurSwift Reward</span>
          </div>
          <h3 className="font-black text-lg text-[#181B18]">{activeCard.title}</h3>
          <p className="text-xs text-[#5C5346]">{activeCard.subtitle}</p>
        </div>

        {/* Interactive Scratch Area */}
        <div className="relative w-full h-44 rounded-2xl overflow-hidden border-2 border-dashed border-[#D4AF37]/70 bg-gradient-to-br from-[#FEFCE8] via-white to-[#ECFDF3] flex flex-col items-center justify-center p-4 text-center select-none">
          {activeCard.type === 'VIP_COUPON' ? (
            <div className="space-y-1.5">
              <Gift className="w-8 h-8 text-amber-600 mx-auto" />
              <div className="text-2xl font-black text-[#181B18] tabular-nums">
                ₹{activeCard.couponAmount || 45} OFF
              </div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-100 border border-amber-300 font-mono text-xs font-extrabold text-amber-950">
                <span>{activeCard.couponCode}</span>
                {isRevealed && (
                  <button
                    type="button"
                    onClick={copyCode}
                    className="text-amber-800 hover:text-amber-950 cursor-pointer"
                    aria-label="Copy coupon code"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                )}
              </div>
              <p className="text-[10.5px] text-gray-600">Valid on orders ₹149+</p>
            </div>
          ) : (
            <div className="space-y-1.5">
              <Coins className="w-8 h-8 text-[#0C831F] mx-auto" />
              <div className="text-2xl font-black text-[#0C831F] tabular-nums">
                +{activeCard.rewardCoins || 200} Coins
              </div>
              <div className="text-xs font-bold text-[#181B18]">
                Worth ₹{((activeCard.rewardCoins || 200) / 100).toFixed(2)} in your wallet
              </div>
              <p className="text-[10.5px] text-gray-600">Use directly at checkout (100 Coins = ₹1)</p>
            </div>
          )}

          {!isRevealed && (
            <canvas
              ref={canvasRef}
              width={320}
              height={176}
              onPointerDown={(e) => {
                isDrawingRef.current = true;
                scratchAt(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (isDrawingRef.current) scratchAt(e.clientX, e.clientY);
              }}
              onPointerUp={() => {
                isDrawingRef.current = false;
              }}
              onPointerLeave={() => {
                isDrawingRef.current = false;
              }}
              className="absolute inset-0 w-full h-full cursor-pointer touch-none"
            />
          )}
        </div>

        {!isRevealed ? (
          <button
            type="button"
            onClick={() => void triggerReveal()}
            disabled={isScratching}
            className="w-full py-2.5 rounded-xl bg-[#0C831F] hover:bg-[#096B19] text-white font-extrabold text-xs cursor-pointer active:scale-95 transition-transform"
          >
            {isScratching ? 'Revealing...' : 'Tap to Scratch & Reveal'}
          </button>
        ) : activeCard.type === 'VIP_COUPON' && activeCard.couponCode && onApplyCoupon ? (
          <button
            type="button"
            onClick={() => {
              onApplyCoupon(activeCard.couponCode!);
              onClose();
            }}
            className="w-full py-2.5 rounded-xl bg-[#0C831F] hover:bg-[#096B19] text-white font-extrabold text-xs cursor-pointer active:scale-95 transition-transform"
          >
            Apply {activeCard.couponCode} at Checkout
          </button>
        ) : (
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 rounded-xl bg-[#1B2A21] hover:bg-[#0C831F] text-white font-extrabold text-xs cursor-pointer active:scale-95 transition-transform"
          >
            Awesome! Continue Shopping
          </button>
        )}
      </div>
    </div>
  );
}
