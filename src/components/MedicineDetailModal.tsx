'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  Zap,
  Truck,
  Plus,
  Minus,
  ShieldCheck,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Images,
  CheckCircle2,
  FlaskConical,
  ClipboardList,
  ZoomIn,
  ZoomOut,
  Sparkles,
  ShoppingCart,
} from 'lucide-react';
import { CartItem, DeliveryType, Product } from '@/types';
import { DELIVERY_PROMISE, isVerifiedProductImageUrl } from '@/lib/initialData';
import { MedicinePackVisual } from '@/components/MedicinePackVisual';
import { ProductReviewsSection } from '@/components/ProductReviewsSection';

interface MedicineDetailModalProps {
  product: Product | null;
  onClose: () => void;
  quantityInCart: number;
  onAddToCart: (product: Product) => void;
  onBuyNow: (product: Product) => void;
  onUpdateQuantity: (productId: string, quantity: number) => void;
  dispatchType?: DeliveryType;
  allProducts?: Product[];
  cart?: CartItem[];
  onSelectProduct?: (product: Product) => void;
}

export function MedicineDetailModal({
  product,
  onClose,
  quantityInCart,
  onAddToCart,
  onBuyNow,
  onUpdateQuantity,
  dispatchType = 'RAPIDO_CITY',
  allProducts = [],
  cart = [],
  onSelectProduct,
}: MedicineDetailModalProps) {
  const [mediaState, setMediaState] = useState<{
    productId: string;
    idx: number;
    failed: Record<number, boolean>;
    zoomed: boolean;
  }>({ productId: '', idx: 0, failed: {}, zoomed: false });
  const [touchStartX, setTouchStartX] = useState<number | null>(null);

  const currentProdId = product?.id || '';
  const activeImageIdx = mediaState.productId === currentProdId ? mediaState.idx : 0;
  const failedImages = mediaState.productId === currentProdId ? mediaState.failed : {};
  const isZoomed = mediaState.productId === currentProdId ? mediaState.zoomed : false;
  const [pinchScale, setPinchScale] = useState(1);
  const [pinchStartDist, setPinchStartDist] = useState<number | null>(null);
  const [notifyRequested, setNotifyRequested] = useState(false);

  const handleTouchStartStage = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      setPinchStartDist(Math.hypot(dx, dy));
    }
  };

  const handleTouchMoveStage = (e: React.TouchEvent) => {
    if (e.touches.length === 2 && pinchStartDist) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const next = Math.min(2.8, Math.max(1, Number((dist / pinchStartDist).toFixed(2))));
      setPinchScale(next);
    }
  };

  const setActiveImageIdx = (updater: number | ((prev: number) => number)) => {
    setMediaState((prev) => {
      const base = prev.productId === currentProdId ? prev : { productId: currentProdId, idx: 0, failed: {}, zoomed: false };
      const nextIdx = typeof updater === 'function' ? updater(base.idx) : updater;
      return { ...base, idx: nextIdx };
    });
  };
  const setFailedImages = (updater: (prev: Record<number, boolean>) => Record<number, boolean>) => {
    setMediaState((prev) => {
      const base = prev.productId === currentProdId ? prev : { productId: currentProdId, idx: 0, failed: {}, zoomed: false };
      return { ...base, failed: updater(base.failed) };
    });
  };
  const setIsZoomed = (updater: boolean | ((prev: boolean) => boolean)) => {
    setMediaState((prev) => {
      const base = prev.productId === currentProdId ? prev : { productId: currentProdId, idx: 0, failed: {}, zoomed: false };
      const nextZoom = typeof updater === 'function' ? updater(base.zoomed) : updater;
      return { ...base, zoomed: nextZoom };
    });
  };

  useEffect(() => {
    if (!product) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [product, onClose]);

  if (!product) return null;

  const verifiedImages: string[] = (
    product.images && product.images.length > 0
      ? product.images
      : product.imageUrl
      ? [product.imageUrl]
      : []
  ).filter((u) => isVerifiedProductImageUrl(u));

  const currentImage = verifiedImages[activeImageIdx];
  const isCurrentFailed = failedImages[activeImageIdx];
  const showVerifiedPhoto = Boolean(currentImage) && !isCurrentFailed;
  const discountPercent =
    product.mrp > product.sellingPrice
      ? Math.round(((product.mrp - product.sellingPrice) / product.mrp) * 100)
      : 0;
  const isLocal = dispatchType !== 'COURIER_OUTSIDE';

  const pairedProducts = (() => {
    if (!allProducts || allProducts.length === 0) return [];
    const others = allProducts.filter(
      (p) => p.id !== product.id && p.isLive && p.stockQuantity > 0
    );
    const sameCat = others.filter((p) => p.category === product.category);
    const diffCat = others.filter((p) => p.category !== product.category);
    return [...sameCat, ...diffCat].slice(0, 3);
  })();
  const hasOnlySameCategory =
    pairedProducts.length > 0 && pairedProducts.every((p) => p.category === product.category);

  return (
    <div
      className="fixed inset-0 z-70 bg-slate-950/55 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4 overscroll-contain animate-fade-in"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="medicine-detail-title"
        onClick={(e) => e.stopPropagation()}
        className="relative bg-white rounded-t-3xl sm:rounded-3xl max-w-xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl border border-gray-200 animate-sheet-up sm:animate-modal-pop"
      >
        {/* Top Bar */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-gray-100 flex items-center justify-between bg-white shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="bg-[#ECFDF3] text-[#0A5C16] border border-[#BBF7D0] text-[11px] font-extrabold px-2.5 py-0.5 rounded-full truncate">
              {product.category}
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-gray-600 shrink-0">
              {isLocal ? (
                <>
                  <Zap className="w-3 h-3 text-amber-500 fill-amber-500" aria-hidden="true" />
                  <span>{DELIVERY_PROMISE.localTimeShort}</span>
                </>
              ) : (
                <>
                  <Truck className="w-3 h-3 text-[#0C831F]" aria-hidden="true" />
                  <span>{DELIVERY_PROMISE.courierTimeShort}</span>
                </>
              )}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-600 hover:text-gray-950 flex items-center justify-center transition-colors cursor-pointer"
            aria-label="Close product details"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto overscroll-contain thin-scrollbar p-4 sm:p-5 space-y-4 bg-[#F8F6F1]">
          {/* Image Stage */}
          <div className="space-y-2.5">
            <div
              onTouchStart={(e) => {
                handleTouchStartStage(e);
                if (!isZoomed && verifiedImages.length > 1 && e.touches.length === 1) {
                  setTouchStartX(e.touches[0].clientX);
                }
              }}
              onTouchMove={handleTouchMoveStage}
              onTouchEnd={(e) => {
                if (isZoomed || touchStartX === null || verifiedImages.length <= 1) return;
                const deltaX = e.changedTouches[0].clientX - touchStartX;
                setTouchStartX(null);
                if (Math.abs(deltaX) < 35) return;
                if (deltaX < 0) {
                  setActiveImageIdx((prev) =>
                    prev < verifiedImages.length - 1 ? prev + 1 : 0
                  );
                } else {
                  setActiveImageIdx((prev) =>
                    prev > 0 ? prev - 1 : verifiedImages.length - 1
                  );
                }
              }}
              className={`relative bg-white rounded-2xl border border-[#E5DAC6] flex items-center justify-center w-full max-w-[320px] sm:max-w-[340px] aspect-square mx-auto select-none ${
                isZoomed ? 'overflow-auto p-3' : showVerifiedPhoto ? 'overflow-hidden p-0' : 'overflow-hidden p-5'
              }`}
            >
              {showVerifiedPhoto ? (
                <>
                  <img
                    src={currentImage}
                    alt={`${product.name} (${product.packSize}) by ${product.brand} — View ${activeImageIdx + 1}`}
                    width={420}
                    height={320}
                    onClick={() => setIsZoomed((z) => !z)}
                    onError={() =>
                      setFailedImages((prev) => ({ ...prev, [activeImageIdx]: true }))
                    }
                    style={
                      !isZoomed && pinchScale > 1
                        ? { transform: `scale(${pinchScale})`, transformOrigin: 'center center' }
                        : undefined
                    }
                    className={`select-none transition-all duration-200 ${
                      isZoomed
                        ? 'h-auto w-[155%] max-w-none m-auto cursor-zoom-out object-contain'
                        : 'h-full w-full object-cover cursor-zoom-in'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsZoomed((z) => !z);
                    }}
                    className="absolute bottom-3 right-3 z-20 bg-[#1B2A21]/90 hover:bg-[#1B2A21] text-white text-[10.5px] font-bold px-2.5 py-1 rounded-lg shadow-md flex items-center gap-1 cursor-pointer"
                    aria-label={isZoomed ? 'Reset label zoom' : 'Zoom pack label'}
                  >
                    {isZoomed ? (
                      <>
                        <ZoomOut className="w-3.5 h-3.5" />
                        <span>Reset Zoom</span>
                      </>
                    ) : (
                      <>
                        <ZoomIn className="w-3.5 h-3.5" />
                        <span>Zoom Label</span>
                      </>
                    )}
                  </button>
                </>
              ) : (
                <MedicinePackVisual product={product} className="w-full h-full" />
              )}

              {/* Corner Badges (hidden while zoomed so full label fine print stays readable) */}
              {!isZoomed && discountPercent > 0 && (
                <span className="absolute top-3 left-3 z-20 bg-[#0C831F] text-white text-[11px] font-extrabold px-2.5 py-1 rounded-lg shadow-md tabular-nums pointer-events-none">
                  {discountPercent}% OFF
                </span>
              )}

              {!isZoomed && (
                <span className="absolute bottom-3 left-3 z-20 bg-white/95 backdrop-blur-xs border border-gray-200 text-gray-900 text-[11px] font-extrabold px-2.5 py-1 rounded-lg shadow-md pointer-events-none">
                  {product.packSize} • {product.form}
                </span>
              )}

              {!isZoomed && verifiedImages.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveImageIdx((prev) =>
                        prev > 0 ? prev - 1 : verifiedImages.length - 1
                      );
                    }}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-white/95 hover:bg-white active:scale-90 text-gray-900 shadow-lg border border-gray-200/90 flex items-center justify-center transition-transform cursor-pointer"
                    aria-label="Previous image"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveImageIdx((prev) =>
                        prev < verifiedImages.length - 1 ? prev + 1 : 0
                      );
                    }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-white/95 hover:bg-white active:scale-90 text-gray-900 shadow-lg border border-gray-200/90 flex items-center justify-center transition-transform cursor-pointer"
                    aria-label="Next image"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                  <div className="absolute top-3 right-3 z-20 bg-gray-900/80 text-white text-[10.5px] font-bold px-2.5 py-0.5 rounded-full flex items-center gap-1 shadow-md pointer-events-none">
                    <Images className="w-3 h-3" />
                    <span>
                      {activeImageIdx + 1}/{verifiedImages.length}
                    </span>
                  </div>
                </>
              )}
            </div>

            {verifiedImages.length > 1 && (
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
                {verifiedImages.map((img, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setIsZoomed(false);
                      setActiveImageIdx(idx);
                    }}
                    aria-label={`View image ${idx + 1} of ${product.name}`}
                    className={`w-13 h-13 rounded-xl border bg-white p-1 shrink-0 overflow-hidden cursor-pointer transition-all ${
                      idx === activeImageIdx
                        ? 'border-[#0C831F] ring-2 ring-[#0C831F]/30'
                        : 'border-gray-200 opacity-70 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={img}
                      alt={`${product.name} thumbnail ${idx + 1}`}
                      width={52}
                      height={52}
                      className="w-full h-full object-contain object-center"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Title, Brand & Availability */}
          <div className="bg-white rounded-2xl border border-gray-200/80 p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[#0F766E] uppercase tracking-wide">
                {product.brand}
              </span>
              {product.badgeText && (
                <span className="bg-[#ECFDF3] border border-[#BBF7D0] px-2.5 py-0.5 rounded-full text-[11px] font-bold text-[#0A5C16]">
                  {product.badgeText}
                </span>
              )}
            </div>

            <h2
              id="medicine-detail-title"
              className="text-lg sm:text-xl font-extrabold text-gray-950 leading-snug"
            >
              {product.name}
            </h2>

            <div className="text-xs text-gray-600 flex flex-wrap items-center gap-x-2 gap-y-1">
              {product.manufacturer && (
                <>
                  <span>
                    By <strong className="text-gray-900">{product.manufacturer}</strong>
                  </span>
                  <span className="hidden sm:inline text-gray-300" aria-hidden="true">
                    •
                  </span>
                </>
              )}
              <span className="inline-flex items-center gap-1 text-[#0C831F] font-bold">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>100% Authentic Sealed Pack</span>
              </span>
            </div>

            {/* Pharmacy Authenticity & Statutory Metadata Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-gray-100 text-[10.5px]">
              <div className="bg-[#FAF8F4] border border-[#EFEAE0] rounded-lg px-2 py-1.5">
                <div className="text-gray-500 font-semibold">Form</div>
                <div className="font-bold text-gray-900 truncate">{product.form}</div>
              </div>
              <div className="bg-[#FAF8F4] border border-[#EFEAE0] rounded-lg px-2 py-1.5">
                <div className="text-gray-500 font-semibold">Pack Size</div>
                <div className="font-bold text-gray-900 truncate">{product.packSize}</div>
              </div>
              <div className="bg-[#FAF8F4] border border-[#EFEAE0] rounded-lg px-2 py-1.5">
                <div className="text-gray-500 font-semibold">Country of Origin</div>
                <div className="font-bold text-gray-900 truncate">India</div>
              </div>
              {product.batchNo && (
                <div className="bg-[#FAF8F4] border border-[#EFEAE0] rounded-lg px-2 py-1.5">
                  <div className="text-gray-500 font-semibold">Batch No.</div>
                  <div className="font-bold text-gray-900 font-mono truncate">{product.batchNo}</div>
                </div>
              )}
              {product.expiryDate && (
                <div className="bg-[#FAF8F4] border border-[#EFEAE0] rounded-lg px-2 py-1.5">
                  <div className="text-gray-500 font-semibold">Best Before</div>
                  <div className="font-bold text-gray-900 font-mono truncate">{product.expiryDate}</div>
                </div>
              )}
              {product.hsnCode && (
                <div className="bg-[#FAF8F4] border border-[#EFEAE0] rounded-lg px-2 py-1.5">
                  <div className="text-gray-500 font-semibold">HSN Code</div>
                  <div className="font-bold text-gray-900 font-mono truncate">{product.hsnCode}</div>
                </div>
              )}
            </div>
          </div>

          {/* Clinical Details Grid */}
          <div className="space-y-2.5">
            <div className="bg-white rounded-2xl border border-gray-200/80 p-3.5 space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-gray-900 uppercase tracking-wider">
                <ShieldCheck className="w-3.5 h-3.5 text-[#0C831F]" />
                <span>Primary Indications &amp; Benefits</span>
              </div>
              <p className="text-xs text-gray-700 leading-relaxed">{product.indications}</p>
            </div>

            <div className="bg-white rounded-2xl border border-gray-200/80 p-3.5 space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-gray-900 uppercase tracking-wider">
                <ClipboardList className="w-3.5 h-3.5 text-[#0C831F]" />
                <span>Dosage &amp; Method of Use</span>
              </div>
              <p className="text-xs text-gray-700 leading-relaxed">{product.dosage}</p>
            </div>

            <div className="bg-white rounded-2xl border border-gray-200/80 p-3.5 space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-gray-900 uppercase tracking-wider">
                <FlaskConical className="w-3.5 h-3.5 text-[#0C831F]" />
                <span>Composition / Key Ingredients</span>
              </div>
              <p className="text-xs text-gray-700 leading-relaxed">{product.composition}</p>
            </div>

            {product.stockQuantity <= 0 && (
              <div className="bg-rose-50 border border-rose-200 rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="text-xs text-rose-950">
                  <div className="font-extrabold">Currently Out of Stock</div>
                  <p className="text-[11px] text-rose-800">
                    Tap Notify Me to get an instant WhatsApp alert when {product.name} is restocked.
                  </p>
                </div>
                <a
                  href={`https://wa.me/919624766242?text=${encodeURIComponent(
                    `Hello AyurSwift! Please notify me when "${product.name}" (${product.packSize}) is back in stock.`
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => {
                    setNotifyRequested(true);
                    try {
                      const prev = JSON.parse(localStorage.getItem('ayurswift_restock_alerts_v1') || '[]');
                      const next = Array.from(new Set([product.id, ...(Array.isArray(prev) ? prev : [])]));
                      localStorage.setItem('ayurswift_restock_alerts_v1', JSON.stringify(next));
                    } catch {}
                  }}
                  className="px-3.5 py-2 rounded-xl bg-[#0C831F] hover:bg-[#096B19] text-white font-extrabold text-xs shrink-0 text-center"
                >
                  {notifyRequested ? 'Alert Requested ✓' : 'Notify Me on WhatsApp'}
                </a>
              </div>
            )}

            {product.safetyAdvice && (
              <div className="bg-amber-50/90 rounded-2xl border border-amber-200/80 p-3.5 flex items-start gap-2.5 text-xs text-amber-950">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-extrabold block text-[11px] uppercase tracking-wider text-amber-900">
                    Safety &amp; Storage
                  </span>
                  <span className="leading-relaxed">{product.safetyAdvice}</span>
                </div>
              </div>
            )}
          </div>

          <ProductReviewsSection product={product} />

          {/* 1mg/Blinkit Style: Frequently Paired for Complete Relief Rail */}
          {pairedProducts.length > 0 && (
            <div className="bg-white rounded-2xl border border-gray-200/80 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-[#1B2A21] uppercase tracking-wider">
                  <Sparkles className="w-3.5 h-3.5 text-[#0C831F]" />
                  <span>
                    {hasOnlySameCategory
                      ? 'Frequently Paired Together'
                      : 'Popular Store Essentials'}
                  </span>
                </div>
                <span className="text-[10px] font-bold text-[#0C831F]">1-Tap Add</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {pairedProducts.map((paired) => {
                  const pairedQty =
                    cart.find((c) => c.product.id === paired.id)?.quantity ?? 0;
                  const pairedImg = paired.imageUrl || paired.images?.[0] || '';
                  const showPairedPhoto = isVerifiedProductImageUrl(pairedImg);

                  return (
                    <div
                      key={paired.id}
                      className="rounded-xl border border-[#E5DAC6] bg-[#FAF8F4] p-2 flex sm:flex-col items-center sm:items-stretch justify-between gap-2"
                    >
                      <button
                        type="button"
                        onClick={() => onSelectProduct?.(paired)}
                        className="flex sm:flex-col items-center sm:items-start gap-2 min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <div className="w-11 h-11 sm:w-full sm:h-20 rounded-lg bg-white border border-[#EFEAE0] p-1 flex items-center justify-center shrink-0 overflow-hidden">
                          {showPairedPhoto ? (
                            <img
                              src={pairedImg}
                              alt={paired.name}
                              width={80}
                              height={80}
                              className="w-full h-full object-contain object-center"
                            />
                          ) : (
                            <MedicinePackVisual product={paired} compact className="w-full h-full" />
                          )}
                        </div>
                        <div className="min-w-0 w-full">
                          <div className="text-[11px] font-bold text-gray-900 line-clamp-2 leading-tight">
                            {paired.name}
                          </div>
                          <div className="text-[10px] text-gray-500 truncate mt-0.5">
                            {paired.packSize}
                          </div>
                        </div>
                      </button>

                      <div className="flex sm:items-center justify-between gap-2 shrink-0 sm:pt-1">
                        <span className="text-xs font-extrabold text-gray-950 tabular-nums">
                          ₹{paired.sellingPrice}
                        </span>
                        {pairedQty === 0 ? (
                          <button
                            type="button"
                            onClick={() => onAddToCart(paired)}
                            disabled={pairedQty >= paired.stockQuantity}
                            className="px-2.5 py-1 rounded-lg text-[10.5px] font-extrabold transition-colors cursor-pointer inline-flex items-center gap-1 bg-[#F2FBF4] border border-[#0C831F] text-[#0C831F] hover:bg-[#0C831F] hover:text-white"
                          >
                            <Plus className="w-3 h-3" />
                            <span>ADD</span>
                          </button>
                        ) : (
                          <div className="flex items-center bg-[#0C831F] text-white rounded-lg overflow-hidden">
                            <button
                              type="button"
                              onClick={() => onUpdateQuantity(paired.id, pairedQty - 1)}
                              aria-label={`Decrease quantity for ${paired.name}`}
                              className="px-1.5 py-1 hover:bg-[#096B19] cursor-pointer"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="px-1.5 text-[10.5px] font-extrabold tabular-nums">
                              {pairedQty}
                            </span>
                            <button
                              type="button"
                              onClick={() => onUpdateQuantity(paired.id, pairedQty + 1)}
                              disabled={pairedQty >= paired.stockQuantity}
                              aria-label={`Increase quantity for ${paired.name}`}
                              className="px-1.5 py-1 hover:bg-[#096B19] disabled:opacity-40 cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Sticky Bottom Price + Dual E-Commerce CTA Bar (Add to Cart + Buy Now) */}
        <div className="px-4 pt-3 pb-[max(0.9rem,env(safe-area-inset-bottom,0px))] sm:p-4 bg-white border-t border-gray-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-4 shrink-0 shadow-[0_-6px_20px_rgba(15,23,42,0.06)]">
          <div className="flex items-center justify-between sm:block gap-2">
            <div className="flex items-baseline gap-2 flex-wrap">
              <span className="text-xl sm:text-2xl font-extrabold text-gray-950 tabular-nums leading-none">
                ₹{product.sellingPrice}
              </span>
              {product.mrp > product.sellingPrice && (
                <span className="text-xs text-gray-500 line-through tabular-nums">
                  MRP ₹{product.mrp}
                </span>
              )}
              {discountPercent > 0 && (
                <span className="text-[10.5px] font-extrabold text-[#0C831F] bg-[#ECFDF3] border border-[#BBF7D0] px-1.5 py-0.5 rounded-md tabular-nums">
                  {discountPercent}% OFF
                </span>
              )}
            </div>
            <div className="text-[10.5px] sm:text-[11px] text-gray-600 font-medium sm:mt-0.5 shrink-0">
              Inclusive of all taxes • {product.packSize}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:items-center gap-2.5 shrink-0">
            {quantityInCart === 0 ? (
              <button
                type="button"
                onClick={() => onAddToCart(product)}
                className="h-11 px-4 sm:px-5 rounded-xl border-2 border-[#0C831F] bg-[#F2FBF4] hover:bg-[#E2F7E7] text-[#0C831F] font-extrabold text-[13px] sm:text-sm transition-all active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ShoppingCart className="w-4 h-4 stroke-[2.25] shrink-0" />
                <span>Add to Cart</span>
              </button>
            ) : (
              <div
                className="h-11 rounded-xl border-2 border-[#0C831F] bg-[#F2FBF4] text-[#0C831F] flex items-center justify-between overflow-hidden"
                role="group"
                aria-label="Quantity in cart"
              >
                <button
                  type="button"
                  onClick={() => onUpdateQuantity(product.id, quantityInCart - 1)}
                  className="px-3 h-full hover:bg-[#DCFCE7] transition-colors cursor-pointer"
                  aria-label="Decrease quantity"
                >
                  <Minus className="w-4 h-4 stroke-[2.5]" />
                </button>
                <span className="px-2 font-extrabold text-xs sm:text-sm text-center tabular-nums whitespace-nowrap">
                  {quantityInCart} in Cart
                </span>
                <button
                  type="button"
                  onClick={() => onUpdateQuantity(product.id, quantityInCart + 1)}
                  disabled={quantityInCart >= product.stockQuantity}
                  className="px-3 h-full hover:bg-[#DCFCE7] disabled:opacity-40 transition-colors cursor-pointer"
                  aria-label="Increase quantity"
                >
                  <Plus className="w-4 h-4 stroke-[2.5]" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => onBuyNow(product)}
              className="h-11 px-4 sm:px-6 rounded-xl bg-[#0C831F] hover:bg-[#096B19] text-white font-extrabold text-[13px] sm:text-sm shadow-md shadow-[#0C831F]/25 transition-all active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ShoppingCart className="w-4 h-4 stroke-[2.2] shrink-0" />
              <span>Buy Now</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
