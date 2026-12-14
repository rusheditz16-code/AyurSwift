'use client';

import React, { useState, useMemo } from 'react';
import { Plus, Minus, ShoppingCart, Heart, Share2 } from 'lucide-react';
import { DeliveryType, Product } from '@/types';
import { isVerifiedProductImageUrl } from '@/lib/storeConfig';
import type { StoreThemeConfig } from '@/lib/storeThemes';
import { StoreLanguage, tStore } from '@/lib/i18n';
import { LazyMedicinePackVisual } from '@/components/LazyMedicinePackVisual';

interface ProductCardProps {
  product: Product;
  quantityInCart: number;
  onAddToCart: (product: Product) => void;
  onUpdateQuantity: (productId: string, quantity: number) => void;
  onViewDetails: (product: Product) => void;
  onBuyNow?: (product: Product) => void;
  dispatchType?: DeliveryType;
  compact?: boolean;
  priority?: boolean;
  theme?: StoreThemeConfig;
  isWishlisted?: boolean;
  onToggleWishlist?: (productId: string) => void;
  onShareProduct?: (product: Product) => void;
  lang?: StoreLanguage;
}

export const ProductCard = React.memo(function ProductCard({
  product,
  quantityInCart,
  onAddToCart,
  onUpdateQuantity,
  onViewDetails,
  onBuyNow,
  compact = false,
  priority = false,
  theme,
  isWishlisted = false,
  onToggleWishlist,
  onShareProduct,
  lang = 'en',
}: ProductCardProps) {
  const [imgState, setImgState] = useState<{
    key: string;
    idx: number;
    failed: Record<number, boolean>;
  }>({ key: '', idx: 0, failed: {} });

  const verifiedGallery = useMemo(() => {
    const rawList =
      product.images && product.images.length > 0
        ? product.images
        : product.imageUrl
          ? [product.imageUrl]
          : [];
    return rawList.filter((u) => isVerifiedProductImageUrl(u));
  }, [product.images, product.imageUrl]);

  const galleryKey = `${product.id}:${verifiedGallery.length}`;
  const activeImgIdx = imgState.key === galleryKey ? imgState.idx : 0;
  const failedMap = imgState.key === galleryKey ? imgState.failed : {};

  const safeIdx = verifiedGallery.length > 0 ? activeImgIdx % verifiedGallery.length : 0;
  const activePhotoUrl = verifiedGallery[safeIdx] || '';
  const showPhoto = Boolean(activePhotoUrl) && !failedMap[safeIdx];

  const discountPercent =
    product.mrp > product.sellingPrice
      ? Math.round(((product.mrp - product.sellingPrice) / product.mrp) * 100)
      : 0;
  const isLowStock = product.stockQuantity > 0 && product.stockQuantity <= 5;

  const cardBorderCls = theme?.cardAccentClass || 'border-[#E5DAC6] hover:border-[#1B2A21]/45';
  const badgeCls = theme?.accentBadgeClass || 'bg-[#0C831F] text-white';
  const brandCls = theme?.brandTextClass || 'text-[#0F766E]';
  const addBtnCls =
    theme?.addBtnClass ||
    'bg-[#F2FBF4] hover:bg-[#0C831F] text-[#0C831F] hover:text-white border-[#0C831F]/45 hover:border-[#0C831F]';
  const ctaBtnCls = theme?.ctaBtnClass || 'bg-[#0C831F] hover:bg-[#096B19] text-white';

  return (
    <article
      className={`h-full flex flex-col bg-white rounded-2xl border ${cardBorderCls} hover:shadow-[0_12px_28px_-12px_rgba(27,42,33,0.16)] transition-[border-color,box-shadow] duration-200 overflow-hidden group relative ${
        priority ? '' : '[content-visibility:auto] [contain-intrinsic-size:290px]'
      } ${
        compact ? 'w-[184px] sm:w-[216px] shrink-0 snap-start' : 'w-full'
      }`}
      aria-label={`${product.name} (${product.packSize}) by ${product.brand}`}
    >
      {/* Uniform 1:1 Studio Packshot Stage (Zero Cropping, Consistent Size) */}
      <div className="pt-2 px-2 sm:pt-2.5 sm:px-2.5">
        <div className="relative w-full aspect-square rounded-xl bg-[#F8F6F2] ring-1 ring-black/[0.04] overflow-hidden">
          {discountPercent > 0 && (
            <span
              className={`absolute top-2 left-2 z-10 text-[10px] font-extrabold px-2 py-0.5 rounded-md tracking-wide tabular-nums pointer-events-none shadow-2xs transition-colors duration-300 ${
                discountPercent >= 50 ? 'animate-shimmer-sweep' : ''
              } ${badgeCls}`}
            >
              {discountPercent}% OFF
            </span>
          )}

          {(onToggleWishlist || onShareProduct) && (
            <div className="absolute top-1.5 right-1.5 z-10 flex items-center gap-1">
              {onToggleWishlist && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleWishlist(product.id);
                  }}
                  aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
                  aria-pressed={isWishlisted}
                  className="tap-spring w-7 h-7 rounded-full bg-white/90 backdrop-blur-xs border border-black/10 flex items-center justify-center shadow-2xs cursor-pointer hover:scale-105"
                >
                  <Heart
                    className={`w-3.5 h-3.5 ${
                      isWishlisted ? 'fill-rose-500 text-rose-500' : 'text-gray-600'
                    }`}
                  />
                </button>
              )}
              {onShareProduct && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onShareProduct(product);
                  }}
                  aria-label={`Share ${product.name}`}
                  className="tap-spring w-7 h-7 rounded-full bg-white/90 backdrop-blur-xs border border-black/10 flex items-center justify-center shadow-2xs cursor-pointer hover:scale-105 text-gray-600 hover:text-[#0C831F]"
                >
                  <Share2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => onViewDetails(product)}
            aria-label={`View clinical details for ${product.name}, ${product.packSize}`}
            className="absolute inset-0 w-full h-full flex items-center justify-center cursor-pointer text-left"
          >
            {showPhoto ? (
              <img
                src={activePhotoUrl}
                alt={`${product.name} (${product.packSize}) by ${product.brand}`}
                width={400}
                height={400}
                loading={priority ? 'eager' : 'lazy'}
                fetchPriority={priority ? 'high' : undefined}
                decoding="async"
                onError={() =>
                  setImgState((prev) => ({
                    key: galleryKey,
                    idx: prev.key === galleryKey ? prev.idx : 0,
                    failed: { ...(prev.key === galleryKey ? prev.failed : {}), [safeIdx]: true },
                  }))
                }
                className="w-full h-full object-cover object-center transition-transform duration-300 ease-out group-hover:scale-[1.04]"
              />
            ) : (
              <div className="w-full h-full p-3.5 bg-white flex items-center justify-center">
                <LazyMedicinePackVisual
                  product={product}
                  className="w-full h-full transition-transform duration-300 ease-out group-hover:scale-[1.03]"
                />
              </div>
            )}
          </button>

          {isLowStock && (
            <span className="absolute bottom-2 left-2 z-10 bg-amber-100/95 border border-amber-300 text-amber-950 text-[9.5px] font-extrabold px-2 py-0.5 rounded-md shadow-2xs pointer-events-none">
              Only {product.stockQuantity} left
            </span>
          )}
        </div>
      </div>

      {/* High-Signal 3-Row Product Body with Exact Baseline Alignment */}
      <div className="px-2.5 pb-2.5 pt-2 sm:px-3 sm:pb-3 sm:pt-2.5 flex flex-col flex-1">
        <div className="flex items-center justify-between gap-2 mb-0.5 text-[10px] sm:text-[10.5px]">
          <span className={`font-bold uppercase tracking-wide truncate transition-colors duration-300 ${brandCls}`}>
            {product.brand}
          </span>
          <span className="font-semibold text-[#5C5346] shrink-0 truncate max-w-[48%]">
            {product.packSize}
          </span>
        </div>

        <h3 className="font-bold text-[12.5px] sm:text-[13.5px] text-[#181B18] leading-[1.32] min-h-[2.25rem] mb-1.5">
          <button
            type="button"
            onClick={() => onViewDetails(product)}
            className="block w-full text-left hover:opacity-80 transition-opacity cursor-pointer rounded"
          >
            <span className="line-clamp-2">{product.name}</span>
          </button>
        </h3>

        {/* Pinned Baseline Footer */}
        <div className="pt-2 mt-auto border-t border-[#EFEAE0] flex flex-col gap-1.5">
          <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 leading-tight">
            <span className="font-extrabold text-[14.5px] sm:text-[15.5px] text-[#181B18] tabular-nums">
              ₹{product.sellingPrice}
            </span>
            {product.mrp > product.sellingPrice && (
              <span className="text-[10.5px] text-[#8A8277] line-through tabular-nums">
                MRP ₹{product.mrp}
              </span>
            )}
          </div>

          {quantityInCart === 0 ? (
            <div className="grid grid-cols-2 gap-1.5 w-full">
              <button
                type="button"
                onClick={() => onAddToCart(product)}
                className={`h-8.5 rounded-xl border font-extrabold text-[11.5px] tracking-wide transition-colors duration-200 active:scale-95 flex items-center justify-center gap-1 cursor-pointer ${addBtnCls}`}
                aria-label={`Add ${product.name} to cart`}
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>{tStore(lang, 'add')}</span>
              </button>
              <button
                type="button"
                onClick={() => (onBuyNow ? onBuyNow(product) : onAddToCart(product))}
                className={`h-8.5 rounded-xl font-extrabold text-[11.5px] tracking-wide shadow-2xs transition-[transform,background-color,box-shadow] duration-150 active:scale-95 flex items-center justify-center gap-1 cursor-pointer ${ctaBtnCls}`}
                aria-label={`Buy ${product.name} now`}
              >
                <ShoppingCart className="w-3.5 h-3.5 stroke-[2.2]" />
                <span>{tStore(lang, 'buy')}</span>
              </button>
            </div>
          ) : (
            <div
              className={`w-full h-8.5 flex items-center justify-between px-1 rounded-xl shadow-2xs overflow-hidden animate-badge-pop transition-colors duration-200 ${ctaBtnCls}`}
              role="group"
              aria-label={`Quantity in cart for ${product.name}`}
            >
              <button
                type="button"
                onClick={() => onUpdateQuantity(product.id, quantityInCart - 1)}
                className="w-8 h-7 rounded-lg hover:bg-black/15 transition-colors active:scale-90 flex items-center justify-center cursor-pointer"
                aria-label={`Decrease quantity for ${product.name}`}
              >
                <Minus className="w-3.5 h-3.5 stroke-[2.5]" />
              </button>
              <span
                className="text-[11.5px] font-extrabold tabular-nums"
                aria-live="polite"
              >
                {quantityInCart} in Cart
              </span>
              <button
                type="button"
                onClick={() => onUpdateQuantity(product.id, quantityInCart + 1)}
                disabled={quantityInCart >= product.stockQuantity}
                className="w-8 h-7 rounded-lg hover:bg-black/15 disabled:opacity-40 transition-colors active:scale-90 flex items-center justify-center cursor-pointer"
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
});
