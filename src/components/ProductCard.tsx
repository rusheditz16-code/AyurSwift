'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { Plus, Minus, Eye, Zap, Truck, ShieldCheck, Images } from 'lucide-react';
import { DeliveryType, Product } from '@/types';
import { DELIVERY_PROMISE, isVerifiedProductImageUrl } from '@/lib/initialData';
import { extractClinicalCardSummary } from '@/lib/deliverySlots';
import { MedicinePackVisual } from '@/components/MedicinePackVisual';

interface ProductCardProps {
  product: Product;
  quantityInCart: number;
  onAddToCart: (product: Product) => void;
  onUpdateQuantity: (productId: string, quantity: number) => void;
  onViewDetails: (product: Product) => void;
  dispatchType?: DeliveryType;
  compact?: boolean;
}

export function ProductCard({
  product,
  quantityInCart,
  onAddToCart,
  onUpdateQuantity,
  onViewDetails,
  dispatchType = 'RAPIDO_CITY',
  compact = false,
}: ProductCardProps) {
  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [failedMap, setFailedMap] = useState<Record<number, boolean>>({});

  const verifiedGallery = useMemo(() => {
    const rawList =
      product.images && product.images.length > 0
        ? product.images
        : product.imageUrl
          ? [product.imageUrl]
          : [];
    return rawList.filter((u) => isVerifiedProductImageUrl(u));
  }, [product.images, product.imageUrl]);

  useEffect(() => {
    setActiveImgIdx(0);
    setFailedMap({});
  }, [product.id, verifiedGallery.length]);

  const safeIdx = verifiedGallery.length > 0 ? activeImgIdx % verifiedGallery.length : 0;
  const activePhotoUrl = verifiedGallery[safeIdx] || '';
  const showPhoto = Boolean(activePhotoUrl) && !failedMap[safeIdx];
  const hasMultiplePhotos = verifiedGallery.length > 1;

  const discountPercent =
    product.mrp > product.sellingPrice
      ? Math.round(((product.mrp - product.sellingPrice) / product.mrp) * 100)
      : 0;
  const rupeeSavings = Math.max(0, Math.round(product.mrp - product.sellingPrice));
  const isLocal = dispatchType !== 'COURIER_OUTSIDE';
  const clinical = useMemo(() => extractClinicalCardSummary(product), [product]);
  const isLowStock = product.stockQuantity > 0 && product.stockQuantity <= 5;

  return (
    <article
      className={`h-full flex flex-col bg-white rounded-2xl border border-[#E5DAC6] hover:border-[#1B2A21]/45 hover:shadow-[0_14px_32px_-12px_rgba(27,42,33,0.18)] transition-all duration-200 overflow-hidden group relative ${
        compact ? 'w-[210px] sm:w-[238px] shrink-0 snap-start' : 'w-full'
      }`}
      aria-label={`${product.name} (${product.packSize}) by ${product.brand}`}
    >
      {/* Verified Discount Pill */}
      {discountPercent > 0 && (
        <div className="absolute top-2.5 left-2.5 z-10 bg-[#9A3412] text-[#FFFBF5] text-[10px] sm:text-[10.5px] font-extrabold px-2 py-0.5 rounded-md shadow-xs tracking-wide tabular-nums pointer-events-none">
          {discountPercent}% OFF
        </div>
      )}

      {/* Top-Right Dosage Form & Multi-Photo Indicator */}
      <div className="absolute top-2.5 right-2.5 z-10 flex items-center gap-1 pointer-events-none">
        {hasMultiplePhotos && (
          <span className="bg-[#1B2A21]/85 text-white text-[9.5px] font-bold px-1.5 py-0.5 rounded-md flex items-center gap-0.5 tabular-nums">
            <Images className="w-2.5 h-2.5" aria-hidden="true" />
            <span>
              {safeIdx + 1}/{verifiedGallery.length}
            </span>
          </span>
        )}
        <span className="bg-white/95 border border-[#E5DAC6] text-[#4A463E] text-[10px] font-bold px-2 py-0.5 rounded-md shadow-2xs">
          {product.form}
        </span>
      </div>

      {/* Interactive Image Frame (Desktop hover alternates front/back, Mobile tap dots switch photos) */}
      <div
        onMouseEnter={() => {
          if (hasMultiplePhotos) setActiveImgIdx(1);
        }}
        onMouseLeave={() => {
          if (hasMultiplePhotos) setActiveImgIdx(0);
        }}
        className={`relative w-full aspect-[11/10] bg-[#F8F6F1] group-hover:bg-[#F4EDE1]/65 border-b border-[#EFEAE0] transition-colors flex items-center justify-center overflow-hidden ${
          showPhoto ? 'p-0' : 'p-3'
        }`}
      >
        <button
          type="button"
          onClick={() => onViewDetails(product)}
          aria-label={`View clinical details for ${product.name}, ${product.packSize}`}
          className="w-full h-full flex items-center justify-center cursor-pointer text-left"
        >
          {showPhoto ? (
            <img
              src={activePhotoUrl}
              alt={`${product.name} (${product.packSize}) by ${product.brand}`}
              width={400}
              height={500}
              loading="lazy"
              decoding="async"
              onError={() => setFailedMap((prev) => ({ ...prev, [safeIdx]: true }))}
              className="w-full h-full object-cover object-center transition-transform duration-300 ease-out group-hover:scale-105"
            />
          ) : (
            <>
              <MedicinePackVisual
                product={product}
                className="w-full h-full transition-transform duration-300 ease-out group-hover:scale-[1.03]"
              />
              <span className="absolute bottom-2 left-2.5 bg-white/90 border border-[#E5DAC6] text-[#5C5346] text-[9.5px] font-semibold px-1.5 py-0.5 rounded-md pointer-events-none">
                Illustrative
              </span>
            </>
          )}
        </button>

        {/* Low Stock Urgency Pill */}
        {isLowStock && (
          <span className="absolute bottom-2.5 left-2.5 z-10 bg-amber-100/95 border border-amber-300 text-amber-950 text-[9.5px] font-extrabold px-2 py-0.5 rounded-md shadow-2xs pointer-events-none">
            Only {product.stockQuantity} left
          </span>
        )}

        {/* Mobile/Touch & Mouse Multi-Photo Switcher Dots (siblings, never nested in button) */}
        {hasMultiplePhotos && (
          <div
            className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1 bg-white/90 backdrop-blur-xs border border-[#E5DAC6] px-2 py-1 rounded-full shadow-xs"
            role="group"
            aria-label="Switch pack photo view"
          >
            {verifiedGallery.slice(0, 4).map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveImgIdx(idx);
                }}
                aria-label={`Show pack view ${idx + 1}`}
                aria-pressed={idx === safeIdx}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  idx === safeIdx ? 'w-3.5 bg-[#1B2A21]' : 'w-1.5 bg-[#C7B79D] hover:bg-[#8A8277]'
                }`}
              />
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={() => onViewDetails(product)}
          aria-label={`Quick clinical preview for ${product.name}`}
          className="hidden sm:flex items-center justify-center absolute bottom-2.5 right-2.5 z-20 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity bg-white/95 border border-[#DFD3BE] p-1.5 rounded-full shadow-xs cursor-pointer"
        >
          <Eye className="w-3.5 h-3.5 text-[#1B2A21]" />
        </button>
      </div>

      {/* Clinical & Action Product Body */}
      <div className="p-2.5 sm:p-3.5 flex flex-col flex-1">
        {/* Brand Eyebrow & Optional Highlight Badge */}
        <div className="flex items-center justify-between gap-1.5 mb-1">
          <span className="text-[10px] sm:text-[11px] font-extrabold text-[#9A3412] uppercase tracking-wide truncate">
            {product.brand}
          </span>
          {product.badgeText && (
            <span className="text-[9px] sm:text-[9.5px] font-bold text-[#1B2A21] bg-[#F4EDE1] border border-[#E2D8C6] px-1.5 py-0.5 rounded-md truncate max-w-[55%] shrink-0">
              {product.badgeText}
            </span>
          )}
        </div>

        {/* Product Name */}
        <h3 className="font-bold text-[12.5px] sm:text-[14.5px] text-[#181B18] line-clamp-2 leading-[1.32] min-h-[33px] sm:min-h-[38px]">
          <button
            type="button"
            onClick={() => onViewDetails(product)}
            className="text-left hover:text-[#0C831F] transition-colors cursor-pointer rounded"
          >
            {product.name}
          </button>
        </h3>

        {/* 1mg-Grade Key Herbs & Clinical Indication Strip */}
        <div className="mt-1.5 bg-[#FAF8F4] border border-[#EFEAE0] rounded-xl px-2 py-1.5 space-y-0.5">
          <div className="text-[10px] sm:text-[10.5px] font-bold text-[#0F766E] truncate">
            {clinical.keyHerbs}
          </div>
          <p className="text-[10px] sm:text-[10.5px] text-[#5C5346] line-clamp-1">
            {clinical.primaryBenefit}
          </p>
        </div>

        {/* Pack Size, Delivery Speed & Sealed Authenticity */}
        <div className="mt-2 flex items-center justify-between gap-1 text-[10.5px]">
          <span className="text-[#4A463E] font-semibold truncate">{product.packSize}</span>
          <span className="inline-flex items-center gap-0.5 text-[#0C831F] font-bold shrink-0">
            <ShieldCheck className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Sealed</span>
          </span>
        </div>

        <div className="mt-1">
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#F4EDE1]/80 text-[10px] font-bold text-[#1F2421]">
            {isLocal ? (
              <>
                <Zap className="w-2.5 h-2.5 text-amber-500 fill-amber-500 shrink-0" aria-hidden="true" />
                <span>{DELIVERY_PROMISE.localTimeShort}</span>
              </>
            ) : (
              <>
                <Truck className="w-2.5 h-2.5 text-[#0C831F] shrink-0" aria-hidden="true" />
                <span>{DELIVERY_PROMISE.courierTimeShort}</span>
              </>
            )}
          </span>
        </div>

        {/* Apollo-Style 2-Tier Pricing + Full-Width Thumb CTA / Stepper */}
        <div className="pt-2.5 mt-auto space-y-2.5 border-t border-[#EFEAE0] mt-2.5">
          <div className="flex items-center justify-between gap-1.5 leading-tight">
            <div className="flex items-baseline gap-1.5 min-w-0">
              <span className="font-extrabold text-[15px] sm:text-base text-[#181B18] tabular-nums">
                ₹{product.sellingPrice}
              </span>
              {product.mrp > product.sellingPrice && (
                <span className="text-[10.5px] sm:text-[11px] text-[#8A8277] line-through tabular-nums">
                  MRP ₹{product.mrp}
                </span>
              )}
            </div>
            {rupeeSavings > 0 && (
              <span className="text-[10px] font-extrabold text-[#0C831F] bg-[#ECFDF3] border border-[#BBF7D0] px-1.5 py-0.5 rounded tabular-nums shrink-0">
                Save ₹{rupeeSavings}
              </span>
            )}
          </div>

          {quantityInCart === 0 ? (
            <button
              type="button"
              onClick={() => onAddToCart(product)}
              className="w-full h-9 rounded-xl bg-[#1B2A21] hover:bg-[#0C831F] text-white font-extrabold text-[11.5px] sm:text-xs tracking-wide transition-all active:scale-95 shadow-2xs flex items-center justify-center gap-1.5 cursor-pointer"
              aria-label={`Add ${product.name} to cart`}
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>ADD TO CART</span>
            </button>
          ) : (
            <div
              className="w-full h-9 flex items-center justify-between px-1 bg-[#0C831F] text-white rounded-xl shadow-sm shadow-[#0C831F]/25 overflow-hidden animate-badge-pop"
              role="group"
              aria-label={`Quantity in cart for ${product.name}`}
            >
              <button
                type="button"
                onClick={() => onUpdateQuantity(product.id, quantityInCart - 1)}
                className="w-9 h-7 rounded-lg hover:bg-[#096B19] transition-colors active:scale-90 flex items-center justify-center cursor-pointer"
                aria-label={`Decrease quantity for ${product.name}`}
              >
                <Minus className="w-3.5 h-3.5 stroke-[2.5]" />
              </button>
              <span
                className="text-xs font-extrabold tabular-nums"
                aria-live="polite"
              >
                {quantityInCart} in Cart
              </span>
              <button
                type="button"
                onClick={() => onUpdateQuantity(product.id, quantityInCart + 1)}
                disabled={quantityInCart >= product.stockQuantity}
                className="w-9 h-7 rounded-lg hover:bg-[#096B19] disabled:opacity-40 transition-colors active:scale-90 flex items-center justify-center cursor-pointer"
                aria-label={`Increase quantity for ${product.name}`}
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
