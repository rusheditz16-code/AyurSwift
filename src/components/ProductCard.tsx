'use client';

import React, { useState, useMemo } from 'react';
import { Plus, Minus, ShoppingCart, Heart } from 'lucide-react';
import { DeliveryType, Product } from '@/types';
import { isVerifiedProductImageUrl } from '@/lib/storeConfig';
import type { StoreThemeConfig } from '@/lib/storeThemes';
import { LazyMedicinePackVisual } from '@/components/LazyMedicinePackVisual';
import { useSeasonalTheme } from '@/lib/useSeasonalTheme';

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
}: ProductCardProps) {
  const activeSeason = useSeasonalTheme();
  const isChristmas = activeSeason.isChristmas;
  const isUttarayan = activeSeason.id === 'uttarayan';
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
  const savingsRs =
    product.mrp > product.sellingPrice ? Math.round(product.mrp - product.sellingPrice) : 0;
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
      className={`h-full flex flex-col relative overflow-hidden group transition-[border-color,box-shadow,transform] duration-200 ${
        isChristmas
          ? 'rounded-[20px] sm:rounded-[24px] border-[1.5px] border-[#d8b56c] hover:border-[#f0d79e] bg-gradient-to-b from-[#3e0d16] via-[#380b13] to-[#29070d] shadow-[0_14px_34px_rgba(24,4,8,0.42)] hover:shadow-[0_20px_44px_rgba(24,4,8,0.55)] hover:-translate-y-0.5'
          : isUttarayan
          ? 'rounded-[20px] sm:rounded-[22px] border-[1.5px] border-[#D8BF84] hover:border-[#C2A052] bg-gradient-to-b from-[#FDFBF5] via-[#FCF9EF] to-[#FAF4E4] shadow-[0_8px_24px_-10px_rgba(140,109,50,0.22)] hover:shadow-[0_14px_32px_-10px_rgba(140,109,50,0.3)] hover:-translate-y-0.5'
          : `bg-white rounded-2xl border ${cardBorderCls} hover:shadow-[0_12px_28px_-12px_rgba(27,42,33,0.16)]`
      } ${
        priority ? '' : '[content-visibility:auto] [contain-intrinsic-size:290px]'
      } ${
        compact ? 'w-[184px] sm:w-[216px] shrink-0 snap-start' : 'w-full'
      }`}
      aria-label={`${product.name} (${product.packSize}) by ${product.brand}`}
    >
      {/* Subtle Inner Gold Hairline Frame + Corner Snowflakes (Christmas Luxury Edition) */}
      {isChristmas && (
        <>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-[4px] sm:inset-[5px] rounded-[16px] sm:rounded-[19px] border border-[#d8b56c]/30 z-0"
          />
          <span aria-hidden="true" className="pointer-events-none select-none absolute top-[6px] left-[7px] text-[9px] leading-none text-[#d8b56c]/80 z-10">❄</span>
          <span aria-hidden="true" className="pointer-events-none select-none absolute top-[6px] right-[7px] text-[9px] leading-none text-[#d8b56c]/80 z-10">❄</span>
          <span aria-hidden="true" className="pointer-events-none select-none absolute bottom-[6px] left-[7px] text-[9px] leading-none text-[#d8b56c]/80 z-10">❄</span>
          <span aria-hidden="true" className="pointer-events-none select-none absolute bottom-[6px] right-[7px] text-[9px] leading-none text-[#d8b56c]/80 z-10">❄</span>
        </>
      )}

      {/* Luxury Ivory & Antique-Gold Double Filigree Frame + Subtle Kite Watermark (Uttarayan Kite Festival Edition) */}
      {isUttarayan && (
        <>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-[4px] sm:inset-[5px] rounded-[16px] sm:rounded-[17px] border border-[#DFC993]/60 z-0"
          />
          <span aria-hidden="true" className="pointer-events-none select-none absolute top-[6px] left-[7px] text-[7px] leading-none text-[#C9A25B]/80 z-10">◆</span>
          <span aria-hidden="true" className="pointer-events-none select-none absolute top-[6px] right-[7px] text-[7px] leading-none text-[#C9A25B]/80 z-10">◆</span>
          <span aria-hidden="true" className="pointer-events-none select-none absolute bottom-[6px] left-[7px] text-[7px] leading-none text-[#C9A25B]/80 z-10">◆</span>
          <span aria-hidden="true" className="pointer-events-none select-none absolute bottom-[6px] right-[7px] text-[7px] leading-none text-[#C9A25B]/80 z-10">◆</span>
          <svg
            aria-hidden="true"
            viewBox="0 0 36 60"
            fill="none"
            className="pointer-events-none absolute right-2 bottom-16 w-7 h-12 text-[#D5B874]/30 z-0"
          >
            <path d="M18 2 L32 16 L18 30 L4 16 Z" stroke="currentColor" strokeWidth="1.2" />
            <path d="M18 2 L18 30 M4 16 Q18 11 32 16" stroke="currentColor" strokeWidth="0.9" />
            <path d="M18 30 C13 40 24 46 16 58" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
          </svg>
        </>
      )}

      {/* Uniform 1:1 Studio Packshot Stage */}
      <div className={isChristmas || isUttarayan ? 'relative z-10 pt-2.5 px-2.5 sm:pt-3 sm:px-3' : 'pt-2 px-2 sm:pt-2.5 sm:px-2.5'}>
        <div
          className={`relative w-full aspect-square overflow-hidden ${
            isChristmas
              ? 'rounded-[14px] sm:rounded-[16px] bg-[#2b1815] ring-1 ring-[#d8b56c]/25'
              : isUttarayan
              ? 'rounded-[14px] sm:rounded-[15px] bg-[#F6F1E4] ring-1 ring-[#D8BF84]/45'
              : 'rounded-xl bg-[#F8F6F2] ring-1 ring-black/[0.04]'
          }`}
        >
          {discountPercent > 0 && (
            <span
              className={`absolute top-2 left-2 z-10 text-[9.5px] sm:text-[10.5px] font-extrabold tracking-wide tabular-nums pointer-events-none shadow-2xs transition-colors duration-300 ${
                isChristmas
                  ? 'inline-block bg-[#1d432e] text-[#f0d79e] border border-[#d8b56c]/60 px-2.5 py-0.5 rounded-full shadow-[0_4px_12px_rgba(0,0,0,0.3)]'
                  : isUttarayan
                  ? 'inline-block bg-gradient-to-r from-[#2D7A5B] to-[#3B9270] text-white border border-[#B5E2CE]/45 px-2.5 py-0.5 rounded-full shadow-[0_3px_10px_rgba(18,84,58,0.28)]'
                  : `hidden sm:inline-block px-2 py-0.5 rounded-md ${
                      discountPercent >= 50 ? 'animate-shimmer-sweep' : ''
                    } ${badgeCls}`
              }`}
            >
              {discountPercent}% OFF
            </span>
          )}

          {onToggleWishlist && (
            <div className="absolute top-1.5 right-1.5 sm:top-2 sm:right-2 z-10 flex items-center">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleWishlist(product.id);
                }}
                aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
                aria-pressed={isWishlisted}
                className={`tap-spring rounded-full flex items-center justify-center shadow-2xs cursor-pointer hover:scale-105 ${
                  isChristmas
                    ? 'w-7 h-7 sm:w-8 sm:h-8 bg-[#221814]/65 backdrop-blur-md border border-[#d8b56c]/60'
                    : isUttarayan
                    ? 'w-7 h-7 sm:w-7.5 sm:h-7.5 bg-[#FAF6EC]/95 backdrop-blur-xs border border-[#DFC993]'
                    : 'w-6 h-6 sm:w-7 sm:h-7 bg-white/90 backdrop-blur-xs border border-[#E6DFD3]'
                }`}
              >
                <Heart
                  className={`w-3.5 h-3.5 ${
                    isWishlisted
                      ? isChristmas
                        ? 'fill-[#d8b56c] text-[#d8b56c]'
                        : 'fill-rose-500 text-rose-500'
                      : isChristmas
                        ? 'text-[#f0d79e]'
                        : isUttarayan
                        ? 'text-[#8C6D32]'
                        : 'text-[#5C5346]'
                  }`}
                />
              </button>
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
      <div className={`relative z-10 flex flex-col flex-1 ${isChristmas || isUttarayan ? 'px-3 pb-3 pt-2 sm:px-3.5 sm:pb-3.5 sm:pt-2.5' : 'px-2.5 pb-2.5 pt-2 sm:px-3 sm:pb-3 sm:pt-2.5'}`}>
        <div className="flex items-center justify-between gap-2 mb-0.5 text-[10px] sm:text-[10.5px]">
          <span
            className={`font-bold uppercase truncate transition-colors duration-300 ${
              isChristmas
                ? 'text-[#d8b56c] tracking-[0.12em]'
                : isUttarayan
                ? 'text-[#8C6D32] tracking-[0.06em]'
                : `tracking-wide ${brandCls}`
            }`}
          >
            {product.brand}
          </span>
          <span
            className={`font-semibold shrink-0 truncate max-w-[48%] ${
              isChristmas ? 'text-[#f0d79e]/90' : 'text-[#5C5346]'
            }`}
          >
            {product.packSize}
          </span>
        </div>

        <h3
          className={`min-h-[2.35rem] mb-1.5 ${
            isChristmas
              ? 'font-display font-bold text-[15px] sm:text-[17px] text-[#fbf7f0] leading-[1.2]'
              : isUttarayan
              ? 'font-extrabold text-[13px] sm:text-[14px] text-[#151A17] leading-[1.28]'
              : 'font-bold text-[12.5px] sm:text-[13.5px] text-[#181B18] leading-[1.32]'
          }`}
        >
          <button
            type="button"
            onClick={() => onViewDetails(product)}
            className="block w-full text-left hover:opacity-85 transition-opacity cursor-pointer rounded"
          >
            <span className="line-clamp-2">{product.name}</span>
          </button>
        </h3>

        {/* Pinned Baseline Footer */}
        <div className={`mt-auto flex flex-col gap-2 ${isChristmas || isUttarayan ? 'pt-0.5' : 'pt-2 border-t border-[#EFEAE0]'}`}>
          {isChristmas && (
            <div className="flex items-center gap-2" aria-hidden="true">
              <span className="flex-1 h-px bg-gradient-to-r from-transparent via-[#d8b56c]/40 to-transparent" />
              <span className="text-[10px] leading-none text-[#d8b56c]">❄</span>
              <span className="flex-1 h-px bg-gradient-to-r from-transparent via-[#d8b56c]/40 to-transparent" />
            </div>
          )}

          {isUttarayan && (
            <div className="flex items-center gap-2" aria-hidden="true">
              <span className="flex-1 h-px bg-gradient-to-r from-transparent via-[#D8BF84]/75 to-transparent" />
              <svg viewBox="0 0 16 22" fill="none" className="w-3 h-4 text-[#C6A254] shrink-0">
                <path d="M8 1 L14 7 L8 13 L2 7 Z" stroke="currentColor" strokeWidth="1.2" />
                <path d="M8 1 L8 13 M2 7 Q8 5 14 7" stroke="currentColor" strokeWidth="0.8" />
                <path d="M8 13 C6.5 16 9.5 18 7.5 21" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
              </svg>
              <span className="flex-1 h-px bg-gradient-to-r from-transparent via-[#D8BF84]/75 to-transparent" />
            </div>
          )}

          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 leading-tight">
            <span
              className={`font-extrabold tabular-nums shrink-0 ${
                isChristmas
                  ? 'text-[15px] sm:text-[18px] text-[#fbf7f0]'
                  : isUttarayan
                  ? 'text-[14px] sm:text-[16.5px] text-[#151A17]'
                  : 'text-[14px] sm:text-[15px] text-[#181B18]'
              }`}
            >
              ₹{product.sellingPrice}
            </span>
            {product.mrp > product.sellingPrice && (
              <span
                className={`text-[10px] sm:text-[11px] line-through tabular-nums shrink-0 ${
                  isChristmas ? 'text-[#a99391]' : 'text-[#8A8277]'
                }`}
              >
                ₹{product.mrp}
              </span>
            )}
            {isChristmas && savingsRs > 0 ? (
              <span className="inline-flex items-center px-1.5 py-0.5 rounded-full bg-[#1d432e] border border-[#d8b56c]/60 text-[#f0d79e] text-[8.5px] sm:text-[10px] font-bold tabular-nums shrink-0 whitespace-nowrap">
                Save ₹{savingsRs}
              </span>
            ) : isUttarayan && savingsRs > 0 ? (
              <span className="inline-flex items-center px-1.5 py-0.5 rounded-full bg-[#E5F4EC] border border-[#B2DEC8] text-[#0F5132] text-[8.5px] sm:text-[10px] font-extrabold tabular-nums shrink-0 whitespace-nowrap">
                Save ₹{savingsRs}
              </span>
            ) : (
              !isChristmas &&
              !isUttarayan &&
              discountPercent > 0 && (
                <span className="sm:hidden text-[10px] font-extrabold text-[#0C831F] tabular-nums truncate">
                  {discountPercent}% off
                </span>
              )
            )}
          </div>

          {quantityInCart === 0 ? (
            <div className="grid grid-cols-2 gap-1.5 w-full">
              <button
                type="button"
                onClick={() => onAddToCart(product)}
                className={`h-8.5 font-extrabold text-[11px] sm:text-[11.5px] tracking-wide transition-all duration-200 active:scale-95 flex items-center justify-center gap-1 cursor-pointer ${
                  isChristmas
                    ? 'rounded-full border-[1.5px] border-[#d8b56c]/65 bg-white/[0.03] hover:bg-[#d8b56c]/15 hover:border-[#f0d79e] text-[#fbf7f0]'
                    : isUttarayan
                    ? 'rounded-full border-[1.5px] border-[#C9AD6B] bg-white hover:bg-[#FAF4E4] text-[#151A17]'
                    : `rounded-xl border ${addBtnCls}`
                }`}
                aria-label={`Add ${product.name} to cart`}
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>ADD</span>
              </button>
              <button
                type="button"
                onClick={() => (onBuyNow ? onBuyNow(product) : onAddToCart(product))}
                className={`h-8.5 font-extrabold text-[11px] sm:text-[11.5px] tracking-wide shadow-2xs transition-all duration-150 active:scale-95 flex items-center justify-center gap-1 cursor-pointer ${
                  isChristmas
                    ? 'rounded-full bg-gradient-to-br from-[#f2da9f] via-[#d5a958] to-[#b5883a] text-[#2c0910] border border-[#edd395] hover:brightness-105'
                    : isUttarayan
                    ? 'rounded-full bg-gradient-to-b from-[#F0D589] via-[#DEB95E] to-[#C89B3B] text-[#1A1408] border border-[#E5C675] hover:brightness-105 shadow-[0_3px_10px_rgba(200,155,59,0.28)]'
                    : `rounded-xl ${ctaBtnCls}`
                }`}
                aria-label={`Buy ${product.name} now`}
              >
                {!isChristmas && !isUttarayan && <ShoppingCart className="w-3.5 h-3.5 stroke-[2.2]" />}
                <span>{isChristmas || isUttarayan ? 'BUY NOW' : 'BUY'}</span>
              </button>
            </div>
          ) : (
            <div
              className={`w-full h-8.5 flex items-center justify-between px-1 shadow-2xs overflow-hidden animate-badge-pop transition-colors duration-200 ${
                isChristmas || isUttarayan
                  ? 'rounded-full bg-gradient-to-br from-[#f2da9f] via-[#d5a958] to-[#b5883a] text-[#1A1408] border border-[#edd395]'
                  : `rounded-xl ${ctaBtnCls}`
              }`}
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
