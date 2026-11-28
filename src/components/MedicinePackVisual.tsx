'use client';

import React from 'react';
import { Product } from '@/types';

interface MedicinePackVisualProps {
  product: Product;
  className?: string;
  compact?: boolean;
}

interface BrandPalette {
  primary: string;
  primaryDark: string;
  tint: string;
  accent: string;
  badgeText: string;
}

function getBrandPalette(brand: string): BrandPalette {
  switch (brand) {
    case 'Zandu':
      return {
        primary: '#B91C1C',
        primaryDark: '#7F1D1D',
        tint: '#FEF2F2',
        accent: '#F59E0B',
        badgeText: '#991B1B',
      };
    case 'Dabur':
      return {
        primary: '#0C831F',
        primaryDark: '#065F46',
        tint: '#ECFDF3',
        accent: '#D97706',
        badgeText: '#065F46',
      };
    case 'Himalaya':
      return {
        primary: '#0F766E',
        primaryDark: '#115E59',
        tint: '#F0FDFA',
        accent: '#EA580C',
        badgeText: '#0F766E',
      };
    case 'Baidyanath':
      return {
        primary: '#B45309',
        primaryDark: '#78350F',
        tint: '#FFFBEB',
        accent: '#0C831F',
        badgeText: '#92400E',
      };
    case 'Patanjali':
      return {
        primary: '#C2410C',
        primaryDark: '#9A3412',
        tint: '#FFF7ED',
        accent: '#15803D',
        badgeText: '#9A3412',
      };
    case 'Dr. Ortho':
      return {
        primary: '#047857',
        primaryDark: '#064E3B',
        tint: '#ECFDF5',
        accent: '#DC2626',
        badgeText: '#065F46',
      };
    case 'Moov':
      return {
        primary: '#1D4ED8',
        primaryDark: '#1E3A8A',
        tint: '#EFF6FF',
        accent: '#F59E0B',
        badgeText: '#1E40AF',
      };
    case 'Vicco':
      return {
        primary: '#9F1239',
        primaryDark: '#881337',
        tint: '#FFF1F2',
        accent: '#D97706',
        badgeText: '#9F1239',
      };
    default:
      return {
        primary: '#0C831F',
        primaryDark: '#065F46',
        tint: '#ECFDF3',
        accent: '#0F766E',
        badgeText: '#065F46',
      };
  }
}

function getShortLabel(name: string, brand: string, maxChars = 14): string {
  const escaped = brand.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const stripped = name.replace(new RegExp(`^${escaped}\\s*`, 'i'), '').trim();
  const base = stripped || name;
  if (base.length <= maxChars) return base;
  // Prefer breaking cleanly at a word boundary when possible
  const slice = base.slice(0, maxChars - 1).trim();
  const lastSpace = slice.lastIndexOf(' ');
  const clean = lastSpace >= Math.floor(maxChars * 0.55) ? slice.slice(0, lastSpace) : slice;
  return `${clean.trim()}…`;
}

export function MedicinePackVisual({
  product,
  className = 'w-full h-full',
  compact = false,
}: MedicinePackVisualProps) {
  const palette = getBrandPalette(product.brand);
  const wideLabel = getShortLabel(product.name, product.brand, 15);
  const medLabel = getShortLabel(product.name, product.brand, 11);
  const narrowLabel = getShortLabel(product.name, product.brand, 9);
  const brandUpper = (product.brand || 'AYURSWIFT').toUpperCase().slice(0, 10);
  const packShort = (product.packSize || '')
    .replace(/\s*\([^)]*\)/g, '')
    .replace(/Bottle|Container|Spray Can/gi, '')
    .trim()
    .slice(0, 12);
  const form = product.form;
  const formUpper = (form || 'REMEDY').toUpperCase().slice(0, 14);
  const isKnownForm = [
    'Balm',
    'Spray',
    'Tablets',
    'Syrup',
    'Oil',
    'Churna',
    'Capsules',
    'Gel',
    'Husk',
    'Soap',
    'Toothpaste',
    'Toothbrush',
    'Cream',
    'Drops',
    'Lotion',
  ].includes(form);

  return (
    <div
      role="img"
      aria-label={`${product.name} (${product.packSize}) by ${product.brand} — branded ${form.toLowerCase()} pack illustration`}
      className={`relative flex items-center justify-center select-none overflow-hidden ${className}`}
    >
      <svg
        viewBox="0 0 220 165"
        className="w-full h-full max-w-full max-h-full"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <radialGradient id={`bg-${product.id}`} cx="50%" cy="48%" r="52%">
            <stop offset="0%" stopColor={palette.tint} stopOpacity="1" />
            <stop offset="100%" stopColor="#F8FAFC" stopOpacity="0.2" />
          </radialGradient>
          <linearGradient id={`cap-${product.id}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={palette.primaryDark} />
            <stop offset="45%" stopColor={palette.primary} />
            <stop offset="100%" stopColor={palette.primaryDark} />
          </linearGradient>
          <linearGradient id={`glass-${product.id}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#E5E7EB" />
            <stop offset="28%" stopColor="#FFFFFF" />
            <stop offset="72%" stopColor="#F9FAFB" />
            <stop offset="100%" stopColor="#E2E8F0" />
          </linearGradient>
          <linearGradient id={`amber-${product.id}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#5C2808" />
            <stop offset="35%" stopColor="#92400E" />
            <stop offset="70%" stopColor="#78350F" />
            <stop offset="100%" stopColor="#451A03" />
          </linearGradient>
        </defs>

        {/* Soft Studio Halo & Pedestal Shadow */}
        <rect x="6" y="6" width="208" height="153" rx="18" fill={`url(#bg-${product.id})`} />
        <ellipse cx="110" cy="144" rx="54" ry="7" fill="#0F172A" fillOpacity="0.08" />

        {/* === FORM 1: BALM JAR === */}
        {form === 'Balm' && (
          <g>
            {/* Screw Lid */}
            <rect x="64" y="42" width="92" height="22" rx="7" fill={`url(#cap-${product.id})`} />
            <rect x="68" y="46" width="84" height="3" rx="1.5" fill="#FFFFFF" fillOpacity="0.3" />
            {/* Glass Jar Body */}
            <rect
              x="56"
              y="62"
              width="108"
              height="78"
              rx="16"
              fill="#FEF3C7"
              stroke="#D97706"
              strokeWidth="1.5"
              strokeOpacity="0.45"
            />
            <rect x="62" y="66" width="12" height="68" rx="6" fill="#FFFFFF" fillOpacity="0.45" />
            {/* Wraparound Label */}
            <rect
              x="64"
              y="74"
              width="92"
              height="54"
              rx="8"
              fill="#FFFFFF"
              stroke={palette.primary}
              strokeWidth="1.2"
              strokeOpacity="0.35"
            />
            <rect x="64" y="74" width="92" height="15" rx="6" fill={palette.primary} />
            <text
              x="110"
              y="84.5"
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="9"
              fontWeight="800"
              letterSpacing="0.8"
            >
              {brandUpper}
            </text>
            {!compact && (
              <>
                <text x="110" y="102" textAnchor="middle" fill="#111827" fontSize="8" fontWeight="800">
                  {wideLabel}
                </text>
                <rect x="82" y="109" width="56" height="13" rx="6.5" fill={palette.tint} />
                <text x="110" y="118.5" textAnchor="middle" fill={palette.badgeText} fontSize="7.5" fontWeight="800">
                  {packShort}
                </text>
              </>
            )}
          </g>
        )}

        {/* === FORM 2: SPRAY CAN === */}
        {form === 'Spray' && (
          <g>
            {/* Nozzle Cap */}
            <rect x="92" y="20" width="36" height="19" rx="5" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.2" />
            <rect x="103" y="24" width="14" height="6" rx="2" fill={palette.primary} />
            {/* Shoulder */}
            <path d="M84 48 C84 38 92 37 110 37 C128 37 136 38 136 48 Z" fill="#E2E8F0" />
            {/* Cylinder Body */}
            <rect
              x="80"
              y="46"
              width="60"
              height="95"
              rx="8"
              fill={`url(#cap-${product.id})`}
            />
            {/* Front Label */}
            <rect x="85" y="60" width="50" height="68" rx="6" fill="#FFFFFF" />
            <rect x="85" y="60" width="50" height="14" rx="5" fill={palette.accent} />
            <text x="110" y="70" textAnchor="middle" fill="#111827" fontSize="8.5" fontWeight="900">
              {brandUpper}
            </text>
            {!compact && (
              <>
                <text x="110" y="88" textAnchor="middle" fill="#111827" fontSize="7.5" fontWeight="800">
                  PAIN SPRAY
                </text>
                <text x="110" y="102" textAnchor="middle" fill="#475569" fontSize="7" fontWeight="700">
                  {packShort}
                </text>
                <rect x="92" y="110" width="36" height="11" rx="5.5" fill={palette.tint} />
                <text x="110" y="118" textAnchor="middle" fill={palette.badgeText} fontSize="6.5" fontWeight="800">
                  AYURVEDIC
                </text>
              </>
            )}
          </g>
        )}

        {/* === FORM 3: TABLETS BOTTLE === */}
        {form === 'Tablets' && (
          <g>
            {/* Ribbed Screw Cap */}
            <rect x="83" y="24" width="54" height="17" rx="5" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.3" />
            <line x1="92" y1="27" x2="92" y2="38" stroke="#CBD5E1" strokeWidth="1.2" />
            <line x1="101" y1="27" x2="101" y2="38" stroke="#CBD5E1" strokeWidth="1.2" />
            <line x1="110" y1="27" x2="110" y2="38" stroke="#CBD5E1" strokeWidth="1.2" />
            <line x1="119" y1="27" x2="119" y2="38" stroke="#CBD5E1" strokeWidth="1.2" />
            <line x1="128" y1="27" x2="128" y2="38" stroke="#CBD5E1" strokeWidth="1.2" />
            {/* Bottle Body */}
            <rect
              x="71"
              y="40"
              width="78"
              height="100"
              rx="14"
              fill={`url(#glass-${product.id})`}
              stroke="#CBD5E1"
              strokeWidth="1.4"
            />
            {/* Label */}
            <rect
              x="76"
              y="55"
              width="68"
              height="70"
              rx="7"
              fill="#FFFFFF"
              stroke={palette.primary}
              strokeWidth="1.2"
              strokeOpacity="0.4"
            />
            <rect x="76" y="55" width="68" height="16" rx="5" fill={palette.primary} />
            <text x="110" y="66" textAnchor="middle" fill="#FFFFFF" fontSize="8.5" fontWeight="800" letterSpacing="0.5">
              {brandUpper}
            </text>
            {!compact && (
              <>
                <text x="110" y="86" textAnchor="middle" fill="#111827" fontSize="7.5" fontWeight="800">
                  {medLabel}
                </text>
                <rect x="83" y="95" width="54" height="14" rx="7" fill={palette.tint} />
                <text x="110" y="104.5" textAnchor="middle" fill={palette.badgeText} fontSize="7" fontWeight="800">
                  {packShort}
                </text>
                <text x="110" y="119" textAnchor="middle" fill="#64748B" fontSize="6.5" fontWeight="700">
                  OTC AYURVEDA
                </text>
              </>
            )}
          </g>
        )}

        {/* === FORM 4: SYRUP AMBER BOTTLE === */}
        {form === 'Syrup' && (
          <g>
            {/* Cap */}
            <rect x="93" y="18" width="34" height="15" rx="4" fill={`url(#cap-${product.id})`} />
            {/* Bottle Neck */}
            <rect x="98" y="33" width="24" height="14" fill={`url(#amber-${product.id})`} />
            {/* Shoulder + Body */}
            <path
              d="M78 62 C78 48 94 46 98 46 L122 46 C126 46 142 48 142 62 L142 132 C142 137 137 141 132 141 L88 141 C83 141 78 137 78 132 Z"
              fill={`url(#amber-${product.id})`}
            />
            {/* Glass Highlight */}
            <rect x="84" y="60" width="7" height="72" rx="3.5" fill="#FFFFFF" fillOpacity="0.18" />
            {/* Label */}
            <rect x="84" y="68" width="52" height="58" rx="6" fill="#FFFFFF" />
            <rect x="84" y="68" width="52" height="14" rx="5" fill={palette.primary} />
            <text x="110" y="78" textAnchor="middle" fill="#FFFFFF" fontSize="8" fontWeight="800">
              {brandUpper}
            </text>
            {!compact && (
              <>
                <text x="110" y="95" textAnchor="middle" fill="#111827" fontSize="7" fontWeight="800">
                  {narrowLabel}
                </text>
                <rect x="89" y="103" width="42" height="13" rx="6.5" fill={palette.tint} />
                <text x="110" y="112" textAnchor="middle" fill={palette.badgeText} fontSize="6.8" fontWeight="800">
                  {packShort}
                </text>
              </>
            )}
          </g>
        )}

        {/* === FORM 5: HERBAL OIL BOTTLE === */}
        {form === 'Oil' && (
          <g>
            {/* Cap */}
            <rect x="94" y="18" width="32" height="15" rx="4" fill={`url(#cap-${product.id})`} />
            {/* Neck */}
            <rect x="99" y="33" width="22" height="12" fill="#ECFDF5" stroke="#A7F3D0" strokeWidth="1" />
            {/* Oil Bottle Body */}
            <rect
              x="76"
              y="44"
              width="68"
              height="97"
              rx="14"
              fill="#FEFCE8"
              stroke={palette.primary}
              strokeWidth="1.4"
              strokeOpacity="0.4"
            />
            <rect x="81" y="50" width="8" height="84" rx="4" fill="#FFFFFF" fillOpacity="0.55" />
            {/* Label */}
            <rect x="82" y="60" width="56" height="66" rx="7" fill="#FFFFFF" stroke={palette.primary} strokeOpacity="0.3" />
            <rect x="82" y="60" width="56" height="15" rx="5" fill={palette.primary} />
            <text x="110" y="70.5" textAnchor="middle" fill="#FFFFFF" fontSize="8" fontWeight="800">
              {brandUpper}
            </text>
            {!compact && (
              <>
                <text x="110" y="90" textAnchor="middle" fill="#111827" fontSize="7.2" fontWeight="800">
                  {narrowLabel}
                </text>
                <rect x="88" y="98" width="44" height="13" rx="6.5" fill={palette.tint} />
                <text x="110" y="107" textAnchor="middle" fill={palette.badgeText} fontSize="6.8" fontWeight="800">
                  {packShort}
                </text>
                <text x="110" y="121" textAnchor="middle" fill="#64748B" fontSize="6" fontWeight="700">
                  HERBAL OIL
                </text>
              </>
            )}
          </g>
        )}

        {/* === FORM 6: CHURNA / CHYAWANPRASH JAR === */}
        {form === 'Churna' && (
          <g>
            {/* Wide Lid */}
            <rect x="64" y="34" width="92" height="18" rx="6" fill={`url(#cap-${product.id})`} />
            <rect x="68" y="38" width="84" height="3" rx="1.5" fill="#FFFFFF" fillOpacity="0.28" />
            {/* Wide Container Body */}
            <rect
              x="60"
              y="51"
              width="100"
              height="90"
              rx="14"
              fill={`url(#glass-${product.id})`}
              stroke="#CBD5E1"
              strokeWidth="1.4"
            />
            {/* Label */}
            <rect
              x="67"
              y="62"
              width="86"
              height="68"
              rx="8"
              fill="#FFFFFF"
              stroke={palette.primary}
              strokeWidth="1.2"
              strokeOpacity="0.35"
            />
            <rect x="67" y="62" width="86" height="16" rx="6" fill={palette.primary} />
            <text x="110" y="73" textAnchor="middle" fill="#FFFFFF" fontSize="8.8" fontWeight="800" letterSpacing="0.6">
              {brandUpper}
            </text>
            {!compact && (
              <>
                <text x="110" y="94" textAnchor="middle" fill="#111827" fontSize="7.8" fontWeight="800">
                  {wideLabel}
                </text>
                <rect x="80" y="104" width="60" height="15" rx="7.5" fill={palette.tint} />
                <text x="110" y="114.5" textAnchor="middle" fill={palette.badgeText} fontSize="7.3" fontWeight="800">
                  {packShort}
                </text>
              </>
            )}
          </g>
        )}

        {/* === FORM 7: CAPSULES / PEARLS BLISTER STRIP === */}
        {form === 'Capsules' && (
          <g>
            {/* Foil Strip */}
            <rect
              x="44"
              y="42"
              width="132"
              height="86"
              rx="14"
              fill="#E2E8F0"
              stroke="#94A3B8"
              strokeWidth="1.5"
            />
            <rect x="50" y="48" width="120" height="74" rx="10" fill="#F8FAFC" />
            {/* 10 Capsule / Pearl Blisters */}
            {[0, 1, 2, 3, 4].map((col) => (
              <g key={col}>
                <rect
                  x={60 + col * 21}
                  y="56"
                  width="15"
                  height="21"
                  rx="7.5"
                  fill={palette.primary}
                  fillOpacity="0.88"
                />
                <ellipse cx={65 + col * 21} cy="62" rx="2.5" ry="4" fill="#FFFFFF" fillOpacity="0.45" />
                <rect
                  x={60 + col * 21}
                  y="83"
                  width="15"
                  height="21"
                  rx="7.5"
                  fill={palette.primary}
                  fillOpacity="0.88"
                />
                <ellipse cx={65 + col * 21} cy="89" rx="2.5" ry="4" fill="#FFFFFF" fillOpacity="0.45" />
              </g>
            ))}
            {!compact && (
              <>
                <rect x="56" y="108" width="108" height="12" rx="4" fill={palette.tint} />
                <text x="110" y="116.5" textAnchor="middle" fill={palette.badgeText} fontSize="7.2" fontWeight="800">
                  {brandUpper} • {packShort}
                </text>
              </>
            )}
          </g>
        )}

        {/* === FORM 8: GEL / PASTE TUBE === */}
        {form === 'Gel' && (
          <g>
            {/* Crimp Top */}
            <rect x="78" y="20" width="64" height="8" rx="2" fill={palette.primaryDark} />
            {/* Tapered Tube Body */}
            <path
              d="M80 28 L140 28 L131 124 L89 124 Z"
              fill={`url(#glass-${product.id})`}
              stroke="#CBD5E1"
              strokeWidth="1.4"
            />
            {/* Flip Cap at Bottom */}
            <rect x="93" y="124" width="34" height="16" rx="4" fill={`url(#cap-${product.id})`} />
            {/* Label */}
            <rect x="86" y="42" width="48" height="68" rx="6" fill="#FFFFFF" stroke={palette.primary} strokeOpacity="0.35" />
            <rect x="86" y="42" width="48" height="15" rx="5" fill={palette.primary} />
            <text x="110" y="52.5" textAnchor="middle" fill="#FFFFFF" fontSize="8" fontWeight="800">
              {brandUpper}
            </text>
            {!compact && (
              <>
                <text x="110" y="72" textAnchor="middle" fill="#111827" fontSize="7" fontWeight="800">
                  {narrowLabel}
                </text>
                <rect x="91" y="82" width="38" height="13" rx="6.5" fill={palette.tint} />
                <text x="110" y="91" textAnchor="middle" fill={palette.badgeText} fontSize="6.8" fontWeight="800">
                  {packShort}
                </text>
              </>
            )}
          </g>
        )}

        {/* === FORM 9: HUSK / CARTON BOX === */}
        {form === 'Husk' && (
          <g>
            {/* Box Top */}
            <rect x="66" y="28" width="88" height="113" rx="10" fill="#FFFFFF" stroke={palette.primary} strokeWidth="1.5" strokeOpacity="0.45" />
            <rect x="66" y="28" width="88" height="26" rx="9" fill={`url(#cap-${product.id})`} />
            <text x="110" y="44.5" textAnchor="middle" fill="#FFFFFF" fontSize="9.5" fontWeight="800" letterSpacing="0.8">
              {brandUpper}
            </text>
            {!compact && (
              <>
                <text x="110" y="76" textAnchor="middle" fill="#111827" fontSize="8.2" fontWeight="900">
                  {medLabel}
                </text>
                <text x="110" y="91" textAnchor="middle" fill="#64748B" fontSize="7.5" fontWeight="700">
                  PURE AYURVEDIC HUSK
                </text>
                <rect x="80" y="104" width="60" height="16" rx="8" fill={palette.tint} />
                <text x="110" y="115" textAnchor="middle" fill={palette.badgeText} fontSize="7.8" fontWeight="800">
                  {packShort}
                </text>
              </>
            )}
          </g>
        )}

        {/* === FORM 10: HERBAL SOAP BAR & CARTON === */}
        {form === 'Soap' && (
          <g>
            {/* Outer Carton Box */}
            <rect
              x="48"
              y="38"
              width="124"
              height="74"
              rx="10"
              fill="#FFFFFF"
              stroke={palette.primary}
              strokeWidth="1.5"
              strokeOpacity="0.45"
            />
            <rect x="48" y="38" width="124" height="22" rx="9" fill={`url(#cap-${product.id})`} />
            <text x="110" y="52.5" textAnchor="middle" fill="#FFFFFF" fontSize="9.5" fontWeight="800" letterSpacing="0.8">
              {brandUpper}
            </text>
            {!compact && (
              <>
                <text x="110" y="75" textAnchor="middle" fill="#111827" fontSize="8" fontWeight="800">
                  {wideLabel}
                </text>
                <text x="110" y="88" textAnchor="middle" fill="#64748B" fontSize="6.8" fontWeight="700">
                  HERBAL BATHING BAR
                </text>
              </>
            )}
            {/* Sculpted Soap Bar Front Accent */}
            <rect
              x="70"
              y="98"
              width="80"
              height="38"
              rx="14"
              fill={palette.tint}
              stroke={palette.primary}
              strokeWidth="1.4"
              strokeOpacity="0.6"
            />
            <path d="M98 117 Q110 106 122 117 Q110 128 98 117 Z" fill={palette.primary} fillOpacity="0.75" />
            {!compact && (
              <text x="110" y="131" textAnchor="middle" fill={palette.badgeText} fontSize="6.8" fontWeight="800">
                {packShort}
              </text>
            )}
          </g>
        )}

        {/* === FORM 11: AYURVEDIC TOOTHPASTE === */}
        {form === 'Toothpaste' && (
          <g>
            {/* Carton Box Behind */}
            <rect
              x="34"
              y="46"
              width="152"
              height="48"
              rx="7"
              fill="#FFFFFF"
              stroke={palette.primary}
              strokeWidth="1.3"
              strokeOpacity="0.45"
            />
            <rect x="34" y="46" width="44" height="48" rx="6" fill={`url(#cap-${product.id})`} />
            <text x="56" y="73" textAnchor="middle" fill="#FFFFFF" fontSize="7.5" fontWeight="900">
              {brandUpper}
            </text>
            {!compact && (
              <>
                <text x="130" y="66" textAnchor="middle" fill="#111827" fontSize="8" fontWeight="800">
                  {wideLabel}
                </text>
                <text x="130" y="81" textAnchor="middle" fill={palette.badgeText} fontSize="7" fontWeight="700">
                  HERBAL PASTE • {packShort}
                </text>
              </>
            )}
            {/* Foreground Tube */}
            <rect x="44" y="106" width="12" height="26" rx="2" fill={palette.primaryDark} />
            <path
              d="M56 104 L144 108 L144 130 L56 134 Z"
              fill={`url(#glass-${product.id})`}
              stroke={palette.primary}
              strokeWidth="1.2"
              strokeOpacity="0.5"
            />
            <rect x="72" y="112" width="54" height="14" rx="4" fill={palette.primary} fillOpacity="0.88" />
            <rect x="144" y="111" width="22" height="16" rx="4" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.2" />
          </g>
        )}

        {/* === FORM 12: TOOTHBRUSH BLISTER PACK === */}
        {form === 'Toothbrush' && (
          <g>
            {/* Hanging Blister Card */}
            <rect
              x="64"
              y="22"
              width="92"
              height="120"
              rx="12"
              fill="#FFFFFF"
              stroke="#CBD5E1"
              strokeWidth="1.4"
            />
            <rect x="64" y="22" width="92" height="24" rx="10" fill={`url(#cap-${product.id})`} />
            <circle cx="110" cy="29" r="3" fill="#FFFFFF" />
            <text x="110" y="41" textAnchor="middle" fill="#FFFFFF" fontSize="8" fontWeight="800">
              {brandUpper}
            </text>
            {/* Left Brush */}
            <rect x="92" y="55" width="11" height="16" rx="4" fill={palette.tint} stroke={palette.primary} strokeWidth="1" />
            <line x1="95" y1="59" x2="100" y2="59" stroke={palette.primary} strokeWidth="1.5" />
            <line x1="95" y1="63" x2="100" y2="63" stroke={palette.primary} strokeWidth="1.5" />
            <line x1="95" y1="67" x2="100" y2="67" stroke={palette.primary} strokeWidth="1.5" />
            <rect x="94.5" y="71" width="6" height="54" rx="3" fill={palette.primary} />
            {/* Right Brush */}
            <rect x="117" y="55" width="11" height="16" rx="4" fill="#ECFDF5" stroke="#0C831F" strokeWidth="1" />
            <line x1="120" y1="59" x2="125" y2="59" stroke="#0C831F" strokeWidth="1.5" />
            <line x1="120" y1="63" x2="125" y2="63" stroke="#0C831F" strokeWidth="1.5" />
            <line x1="120" y1="67" x2="125" y2="67" stroke="#0C831F" strokeWidth="1.5" />
            <rect x="119.5" y="71" width="6" height="54" rx="3" fill="#0C831F" />
            {!compact && (
              <text x="110" y="136" textAnchor="middle" fill={palette.badgeText} fontSize="7" fontWeight="800">
                {packShort}
              </text>
            )}
          </g>
        )}

        {/* === FORM 13: CREAM / OINTMENT JAR === */}
        {form === 'Cream' && (
          <g>
            {/* Dome Cap */}
            <path d="M62 60 C62 42 78 36 110 36 C142 36 158 42 158 60 Z" fill={`url(#cap-${product.id})`} />
            {/* Wide Squat Jar Body */}
            <rect
              x="56"
              y="60"
              width="108"
              height="74"
              rx="18"
              fill="#FFFFFF"
              stroke={palette.primary}
              strokeWidth="1.4"
              strokeOpacity="0.45"
            />
            <rect x="64" y="72" width="92" height="50" rx="10" fill={palette.tint} />
            <rect x="64" y="72" width="92" height="15" rx="6" fill={palette.primary} />
            <text x="110" y="82.5" textAnchor="middle" fill="#FFFFFF" fontSize="8.5" fontWeight="800">
              {brandUpper}
            </text>
            {!compact && (
              <>
                <text x="110" y="101" textAnchor="middle" fill="#111827" fontSize="7.6" fontWeight="800">
                  {wideLabel}
                </text>
                <text x="110" y="114.5" textAnchor="middle" fill={palette.badgeText} fontSize="7" fontWeight="800">
                  {packShort}
                </text>
              </>
            )}
          </g>
        )}

        {/* === FORM 14: DROPS DROPPER BOTTLE === */}
        {form === 'Drops' && (
          <g>
            {/* Rubber Dropper Bulb */}
            <path d="M101 18 C101 12 119 12 119 18 L121 31 L99 31 Z" fill="#1B2A21" />
            <rect x="94" y="31" width="32" height="12" rx="3" fill={`url(#cap-${product.id})`} />
            {/* Dropper Bottle Body */}
            <rect
              x="79"
              y="46"
              width="62"
              height="92"
              rx="14"
              fill={`url(#amber-${product.id})`}
            />
            <rect x="85" y="64" width="50" height="56" rx="6" fill="#FFFFFF" />
            <rect x="85" y="64" width="50" height="14" rx="4" fill={palette.primary} />
            <text x="110" y="74" textAnchor="middle" fill="#FFFFFF" fontSize="7.8" fontWeight="800">
              {brandUpper}
            </text>
            {!compact && (
              <>
                <text x="110" y="92" textAnchor="middle" fill="#111827" fontSize="7" fontWeight="800">
                  {narrowLabel}
                </text>
                <rect x="90" y="100" width="40" height="12" rx="6" fill={palette.tint} />
                <text x="110" y="108.5" textAnchor="middle" fill={palette.badgeText} fontSize="6.5" fontWeight="800">
                  {packShort}
                </text>
              </>
            )}
          </g>
        )}

        {/* === FORM 15: LOTION PUMP BOTTLE === */}
        {form === 'Lotion' && (
          <g>
            {/* Pump Dispenser Spout */}
            <path d="M98 18 L126 18 L126 24 L115 24 L115 32 L105 32 L105 24 L98 24 Z" fill="#1B2A21" />
            <rect x="95" y="32" width="30" height="11" rx="3" fill={`url(#cap-${product.id})`} />
            {/* Tall Bottle */}
            <rect
              x="76"
              y="43"
              width="68"
              height="97"
              rx="16"
              fill={`url(#glass-${product.id})`}
              stroke={palette.primary}
              strokeWidth="1.3"
              strokeOpacity="0.4"
            />
            <rect x="82" y="60" width="56" height="64" rx="8" fill="#FFFFFF" />
            <rect x="82" y="60" width="56" height="15" rx="6" fill={palette.primary} />
            <text x="110" y="70.5" textAnchor="middle" fill="#FFFFFF" fontSize="8" fontWeight="800">
              {brandUpper}
            </text>
            {!compact && (
              <>
                <text x="110" y="90" textAnchor="middle" fill="#111827" fontSize="7.4" fontWeight="800">
                  {narrowLabel}
                </text>
                <rect x="88" y="99" width="44" height="14" rx="7" fill={palette.tint} />
                <text x="110" y="109" textAnchor="middle" fill={palette.badgeText} fontSize="7" fontWeight="800">
                  {packShort}
                </text>
              </>
            )}
          </g>
        )}

        {/* === FALLBACK FOR POWDER & CUSTOM DOSAGE FORMS === */}
        {!isKnownForm && (
          <g>
            <rect
              x="64"
              y="30"
              width="92"
              height="111"
              rx="14"
              fill="#FFFFFF"
              stroke={palette.primary}
              strokeWidth="1.5"
              strokeOpacity="0.45"
            />
            <rect x="64" y="30" width="92" height="24" rx="10" fill={`url(#cap-${product.id})`} />
            <text x="110" y="45" textAnchor="middle" fill="#FFFFFF" fontSize="9" fontWeight="800">
              {brandUpper}
            </text>
            {!compact && (
              <>
                <text x="110" y="74" textAnchor="middle" fill="#111827" fontSize="8" fontWeight="800">
                  {wideLabel}
                </text>
                <text x="110" y="90" textAnchor="middle" fill="#64748B" fontSize="6.8" fontWeight="700">
                  {formUpper}
                </text>
                <rect x="80" y="104" width="60" height="15" rx="7.5" fill={palette.tint} />
                <text x="110" y="114.5" textAnchor="middle" fill={palette.badgeText} fontSize="7.2" fontWeight="800">
                  {packShort}
                </text>
              </>
            )}
          </g>
        )}
      </svg>
    </div>
  );
}
