'use client';

import dynamic from 'next/dynamic';
import type { Product } from '@/types';

export interface MedicinePackVisualProps {
  product: Product;
  className?: string;
  compact?: boolean;
}

export const LazyMedicinePackVisual = dynamic<MedicinePackVisualProps>(
  () => import('@/components/MedicinePackVisual').then((m) => m.MedicinePackVisual),
  {
    ssr: false,
    loading: () => <div className="w-full h-full bg-[#FAF8F4] rounded-lg" aria-hidden="true" />,
  }
);
