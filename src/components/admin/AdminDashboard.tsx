'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { Product, Order, MerchantSettings } from '@/types';
import type { InventoryCsvUpdateItem } from '@/lib/inventoryCsv';
import { DEFAULT_SETTINGS } from '@/lib/storeConfig';
import { AdminAuthPortal } from '@/components/admin/AdminAuthPortal';
import type { AdminTab } from '@/components/admin/AdminSidebar';
import { ShieldCheck, Lock, X, Loader2 } from 'lucide-react';
import {
  getStoredProducts,
  saveStoredProducts,
  getStoredOrders,
  saveStoredOrders,
  getStoredSettings,
  broadcastCatalogChange,
  fetchLiveCatalogFromServer,
  fetchLiveSettingsFromServer,
} from '@/lib/storefrontStore';
import {
  formatRapidoDropText,
  generateSmartAdminWhatsAppUrl,
  patchProductOnServer,
  syncProductToServer,
  deleteProductOnServer,
  saveSettingsToServer,
  restoreStarterCatalogOnServer,
  exportOrdersToCsv,
  getIstDateKey,
} from '@/lib/adminStore';

const InvoiceModal = dynamic(
  () => import('@/components/InvoiceModal').then((m) => m.InvoiceModal),
  { ssr: false }
);
const AdminReviewsTab = dynamic(
  () => import('@/components/admin/AdminReviewsTab').then((m) => m.AdminReviewsTab),
  { ssr: false }
);
const AdminSidebar = dynamic(
  () => import('@/components/admin/AdminSidebar').then((m) => m.AdminSidebar),
  { ssr: false }
);
const AdminTopbar = dynamic(
  () => import('@/components/admin/AdminTopbar').then((m) => m.AdminTopbar),
  { ssr: false }
);
const AdminOverviewTab = dynamic(
  () => import('@/components/admin/AdminOverviewTab').then((m) => m.AdminOverviewTab),
  { ssr: false }
);
const AdminDispatchTab = dynamic(
  () => import('@/components/admin/AdminDispatchTab').then((m) => m.AdminDispatchTab),
  { ssr: false }
);
const AdminInventoryTab = dynamic(
  () => import('@/components/admin/AdminInventoryTab').then((m) => m.AdminInventoryTab),
  { ssr: false }
);
const AdminProductDrawer = dynamic(
  () => import('@/components/admin/AdminProductDrawer').then((m) => m.AdminProductDrawer),
  { ssr: false }
);
const AdminCreateOrderModal = dynamic(
  () => import('@/components/admin/AdminCreateOrderModal').then((m) => m.AdminCreateOrderModal),
  { ssr: false }
);
const AdminSettingsTab = dynamic(
  () => import('@/components/admin/AdminSettingsTab').then((m) => m.AdminSettingsTab),
  { ssr: false }
);
const AdminSecurityTab = dynamic(
  () => import('@/components/admin/AdminSecurityTab').then((m) => m.AdminSecurityTab),
  { ssr: false }
);
const AdminSupabaseTab = dynamic(
  () => import('@/components/admin/AdminSupabaseTab').then((m) => m.AdminSupabaseTab),
  { ssr: false }
);
const AdminThemesTab = dynamic(
  () => import('@/components/admin/AdminThemesTab').then((m) => m.AdminThemesTab),
  { ssr: false }
);
const AdminPushAlertBar = dynamic(
  () => import('@/components/admin/AdminPushAlertBar').then((m) => m.AdminPushAlertBar),
  { ssr: false }
);

/**
 * Normalizes & compresses uploaded product photos onto a uniform 720x720 1:1 studio canvas:
 * - Genuine white-background studio cutouts stay centered on clean #FFFFFF without distortion.
 * - Portrait/landscape lifestyle photos preserve 100% of the product cleanly centered while
 *   extending left/right (or top/bottom) edges with seamless horizon-aligned studio bokeh wings.
 */
async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const rawDataUrl = reader.result as string;
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const SIZE = 720;
        const w = Math.max(1, img.width);
        const h = Math.max(1, img.height);

        const canvas = document.createElement('canvas');
        canvas.width = SIZE;
        canvas.height = SIZE;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawDataUrl);
          return;
        }

        const encodeCanvas = () => {
          const webp = canvas.toDataURL('image/webp', 0.8);
          if (webp.startsWith('data:image/webp;base64,')) {
            resolve(webp);
          } else {
            resolve(canvas.toDataURL('image/jpeg', 0.82));
          }
        };

        // Probe perimeter pixels on a compact offscreen canvas to detect genuine white cutouts
        const probeW = Math.min(240, w);
        const probeH = Math.max(1, Math.round((h / w) * probeW));
        const probeCanvas = document.createElement('canvas');
        probeCanvas.width = probeW;
        probeCanvas.height = probeH;
        const pCtx = probeCanvas.getContext('2d');
        let isWhiteCutout = false;
        if (pCtx) {
          pCtx.drawImage(img, 0, 0, probeW, probeH);
          const pData = pCtx.getImageData(0, 0, probeW, probeH).data;
          let total = 0;
          let white = 0;
          const border = 3;
          for (let y = 0; y < probeH; y++) {
            for (let x = 0; x < probeW; x++) {
              if (x >= border && x < probeW - border && y >= border && y < probeH - border) continue;
              total++;
              const idx = (y * probeW + x) * 4;
              if (
                pData[idx + 3] < 30 ||
                (pData[idx] >= 245 && pData[idx + 1] >= 245 && pData[idx + 2] >= 245)
              ) {
                white++;
              }
            }
          }
          isWhiteCutout = total > 0 && white / total >= 0.92;
        }

        if (isWhiteCutout) {
          const maxDraw = 656;
          const scale = Math.min(maxDraw / w, maxDraw / h);
          const drawW = Math.max(1, Math.round(w * scale));
          const drawH = Math.max(1, Math.round(h * scale));
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, SIZE, SIZE);
          ctx.drawImage(
            img,
            Math.round((SIZE - drawW) / 2),
            Math.round((SIZE - drawH) / 2),
            drawW,
            drawH
          );
          encodeCanvas();
          return;
        }

        if (Math.abs(w - h) <= 6) {
          ctx.drawImage(img, 0, 0, SIZE, SIZE);
          encodeCanvas();
          return;
        }

        if (w < h) {
          const scaleH = w / h < 0.62 ? 780 : SIZE;
          const scaledW = Math.max(1, Math.round((w / h) * scaleH));
          if (scaledW >= 714) {
            const cropTop = Math.floor((scaleH - SIZE) / 2);
            const srcCropTop = Math.round((cropTop / scaleH) * h);
            const srcCropH = Math.round((SIZE / scaleH) * h);
            ctx.drawImage(img, 0, srcCropTop, w, srcCropH, 0, 0, SIZE, SIZE);
            encodeCanvas();
            return;
          }

          const fgCanvas = document.createElement('canvas');
          fgCanvas.width = scaledW;
          fgCanvas.height = SIZE;
          const fgCtx = fgCanvas.getContext('2d');
          if (!fgCtx) {
            ctx.drawImage(img, 0, 0, SIZE, SIZE);
            encodeCanvas();
            return;
          }
          const dy = Math.floor((SIZE - scaleH) / 2);
          fgCtx.drawImage(img, 0, dy, scaledW, scaleH);

          const leftX = Math.floor((SIZE - scaledW) / 2);
          const rightX = leftX + scaledW;
          const rightWing = SIZE - rightX;
          const stripW = Math.min(scaledW, Math.max(16, Math.min(64, Math.round(scaledW * 0.16))));
          const featherW = Math.min(
            Math.floor(scaledW / 2) - 1,
            Math.max(20, Math.min(44, Math.round(scaledW * 0.11)))
          );

          // Horizon-aligned mirrored bokeh wings
          ctx.save();
          ctx.fillStyle = '#F5F2EC';
          ctx.fillRect(0, 0, SIZE, SIZE);
          ctx.filter = 'blur(24px)';
          ctx.drawImage(fgCanvas, leftX, 0);

          ctx.save();
          ctx.translate(leftX + featherW, 0);
          ctx.scale(-1, 1);
          ctx.drawImage(fgCanvas, 0, 0, stripW, SIZE, 0, 0, leftX + featherW, SIZE);
          ctx.restore();

          ctx.save();
          ctx.translate(rightX - featherW + rightWing + featherW, 0);
          ctx.scale(-1, 1);
          ctx.drawImage(
            fgCanvas,
            scaledW - stripW,
            0,
            stripW,
            SIZE,
            0,
            0,
            rightWing + featherW,
            SIZE
          );
          ctx.restore();
          ctx.restore();

          // Cosine-feathered sharp foreground Layer 2
          const fgImgData = fgCtx.getImageData(0, 0, scaledW, SIZE);
          const fgData = fgImgData.data;
          for (let y = 0; y < SIZE; y++) {
            const rowStart = y * scaledW * 4;
            for (let x = 0; x < featherW; x++) {
              const weight = 0.5 * (1 - Math.cos((Math.PI * (x + 0.5)) / featherW));
              const idxL = rowStart + x * 4 + 3;
              const idxR = rowStart + (scaledW - 1 - x) * 4 + 3;
              fgData[idxL] = Math.round(fgData[idxL] * weight);
              fgData[idxR] = Math.round(fgData[idxR] * weight);
            }
          }
          fgCtx.putImageData(fgImgData, 0, 0);
          ctx.drawImage(fgCanvas, leftX, 0);
          encodeCanvas();
          return;
        }

        // Landscape (w > h): top/bottom horizon-aligned mirrored bokeh wings
        const scaleW = h / w < 0.62 ? 780 : SIZE;
        const scaledH = Math.max(1, Math.round((h / w) * scaleW));
        if (scaledH >= 714) {
          const cropLeft = Math.floor((scaleW - SIZE) / 2);
          const srcCropLeft = Math.round((cropLeft / scaleW) * w);
          const srcCropW = Math.round((SIZE / scaleW) * w);
          ctx.drawImage(img, srcCropLeft, 0, srcCropW, h, 0, 0, SIZE, SIZE);
          encodeCanvas();
          return;
        }

        const fgCanvas = document.createElement('canvas');
        fgCanvas.width = SIZE;
        fgCanvas.height = scaledH;
        const fgCtx = fgCanvas.getContext('2d');
        if (!fgCtx) {
          ctx.drawImage(img, 0, 0, SIZE, SIZE);
          encodeCanvas();
          return;
        }
        const dx = Math.floor((SIZE - scaleW) / 2);
        fgCtx.drawImage(img, dx, 0, scaleW, scaledH);

        const topY = Math.floor((SIZE - scaledH) / 2);
        const bottomY = topY + scaledH;
        const bottomWing = SIZE - bottomY;
        const stripH = Math.min(scaledH, Math.max(16, Math.min(64, Math.round(scaledH * 0.16))));
        const featherH = Math.min(
          Math.floor(scaledH / 2) - 1,
          Math.max(20, Math.min(44, Math.round(scaledH * 0.11)))
        );

        ctx.save();
        ctx.fillStyle = '#F5F2EC';
        ctx.fillRect(0, 0, SIZE, SIZE);
        ctx.filter = 'blur(24px)';
        ctx.drawImage(fgCanvas, 0, topY);

        ctx.save();
        ctx.translate(0, topY + featherH);
        ctx.scale(1, -1);
        ctx.drawImage(fgCanvas, 0, 0, SIZE, stripH, 0, 0, SIZE, topY + featherH);
        ctx.restore();

        ctx.save();
        ctx.translate(0, bottomY - featherH + bottomWing + featherH);
        ctx.scale(1, -1);
        ctx.drawImage(
          fgCanvas,
          0,
          scaledH - stripH,
          SIZE,
          stripH,
          0,
          0,
          SIZE,
          bottomWing + featherH
        );
        ctx.restore();
        ctx.restore();

        const fgImgData = fgCtx.getImageData(0, 0, SIZE, scaledH);
        const fgData = fgImgData.data;
        for (let y = 0; y < featherH; y++) {
          const weight = 0.5 * (1 - Math.cos((Math.PI * (y + 0.5)) / featherH));
          const topRow = y * SIZE * 4;
          const botRow = (scaledH - 1 - y) * SIZE * 4;
          for (let x = 0; x < SIZE; x++) {
            const idxT = topRow + x * 4 + 3;
            const idxB = botRow + x * 4 + 3;
            fgData[idxT] = Math.round(fgData[idxT] * weight);
            fgData[idxB] = Math.round(fgData[idxB] * weight);
          }
        }
        fgCtx.putImageData(fgImgData, 0, 0);
        ctx.drawImage(fgCanvas, 0, topY);
        encodeCanvas();
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Verifies real image file magic bytes (PNG, JPEG, WebP only — rejects SVG/HTML/scripts).
 */
async function hasValidImageMagicBytes(file: File): Promise<boolean> {
  const allowedMimes = new Set(['image/png', 'image/jpeg', 'image/webp']);
  if (!allowedMimes.has(file.type)) return false;

  const headerBuf = await file.slice(0, 12).arrayBuffer();
  const bytes = new Uint8Array(headerBuf);
  if (bytes.length < 12) return false;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  const isPng =
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47;
  // JPEG: FF D8 FF
  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  // WebP: RIFF....WEBP
  const isWebp =
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50;

  return isPng || isJpeg || isWebp;
}

const DEFAULT_NEW_PROD: Partial<Product> = {
  name: '',
  brand: '',
  category: 'Daily Wellness',
  manufacturer: '',
  form: 'Tablets',
  packSize: '',
  agencyCostPrice: 50,
  mrp: 80,
  sellingPrice: 70,
  stockQuantity: 10,
  isLive: true,
  indications: '',
  dosage: 'Use as directed on the pack.',
  composition: '',
  imageUrl: '',
};

export function AdminDashboard() {
  // Auth state (verified strictly by server HttpOnly session cookie)
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [openAuthInResetMode, setOpenAuthInResetMode] = useState(false);
  const [emailInput, setEmailInput] = useState('');
  const [pinInput, setPinInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isPasskeyBusy, setIsPasskeyBusy] = useState(false);
  const [mfaRequired, setMfaRequired] = useState(false);
  const [totpInput, setTotpInput] = useState('');
  const [idleTimeoutMinutes, setIdleTimeoutMinutes] = useState(30);
  const [showStepUpModal, setShowStepUpModal] = useState(false);
  const [stepUpPinInput, setStepUpPinInput] = useState('');
  const [stepUpTotpInput, setStepUpTotpInput] = useState('');
  const [stepUpError, setStepUpError] = useState<string | null>(null);
  const [isVerifyingStepUp, setIsVerifyingStepUp] = useState(false);
  const lastActivityRef = useRef<number>(0);

  // Shell & Theme state
  const [activeTab, setActiveTab] = useState<AdminTab>('OVERVIEW');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [dark, setDark] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');

  // Core data
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [settings, setSettings] = useState<MerchantSettings>(DEFAULT_SETTINGS);

  // Inventory filters & SKU Drawer
  const [searchFilter, setSearchFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [showAddDrawer, setShowAddDrawer] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [newProd, setNewProd] = useState<Partial<Product>>(DEFAULT_NEW_PROD);
  const [uploadedImages, setUploadedImages] = useState<string[]>([]);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [isSavingProduct, setIsSavingProduct] = useState(false);
  const [pendingProductIds, setPendingProductIds] = useState<Record<string, boolean>>({});
  const [resetToast, setResetToast] = useState(false);

  // Dispatch state & live sync
  const [isLiveSync, setIsLiveSync] = useState(true);
  const [isRefreshingOrders, setIsRefreshingOrders] = useState(false);
  const [newOrderBanner, setNewOrderBanner] = useState<Order | null>(null);
  const [copiedOrderId, setCopiedOrderId] = useState<string | null>(null);
  const [orderDateFilter, setOrderDateFilter] = useState<'ALL' | 'TODAY' | 'YESTERDAY' | 'CUSTOM'>('ALL');
  const [orderCustomDate, setOrderCustomDate] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<'ALL' | Order['orderStatus']>('ALL');
  const [orderSearchQuery, setOrderSearchQuery] = useState('');

  // Settings & Billing & Modals
  const [settingsSavedToast, setSettingsSavedToast] = useState(false);
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [selectedBillOrder, setSelectedBillOrder] = useState<Order | null>(null);
  const [billFormat, setBillFormat] = useState<'A4' | 'THERMAL'>('THERMAL');
  const [showCreateOrderModal, setShowCreateOrderModal] = useState(false);
  const [actionToast, setActionToast] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const prevOrderCountRef = useRef(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const toastTimerRef = useRef<NodeJS.Timeout | null>(null);

  const showToast = useCallback((type: 'success' | 'error', text: string) => {
    setActionToast({ type, text });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setActionToast(null), 2800);
  }, []);

  // Initial theme + server-verified session check (defer heavy catalog/order/settings reads until authenticated)
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      try {
        if (localStorage.getItem('ayurswift_admin_theme') === 'dark') {
          setDark(true);
        }
        const savedIdle = Number(localStorage.getItem('ayurswift_admin_idle_mins'));
        if (savedIdle === 0 || savedIdle === 15 || savedIdle === 30 || savedIdle === 60) {
          setIdleTimeoutMinutes(savedIdle);
        }
        lastActivityRef.current = Date.now();
        // Clean up any legacy client-side auth flags
        sessionStorage.removeItem('ayurswift_admin_session');
        sessionStorage.removeItem('ayurswift_admin_email');
      } catch {}
    });

    fetch('/api/admin/auth')
      .then((res) => res.json())
      .then((data) => {
        if (active && data?.authenticated) {
          setIsAuthenticated(true);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  // Global Ctrl+K / Cmd+K shortcut to focus command search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const toggleDark = () => {
    setDark((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('ayurswift_admin_theme', next ? 'dark' : 'light');
      } catch {}
      return next;
    });
  };

  // Loud, clear 3-chime Web Audio ringtone on new incoming order
  const playNewOrderSound = () => {
    try {
      const AudioCtx =
        (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      const notes = [
        { freq: 880, start: 0, dur: 0.25 },
        { freq: 1174.66, start: 0.28, dur: 0.25 },
        { freq: 1567.98, start: 0.56, dur: 0.45 },
      ];
      notes.forEach(({ freq, start, dur }) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, ctx.currentTime + start);
        gain.gain.setValueAtTime(0.65, ctx.currentTime + start);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + start + dur);
        osc.start(ctx.currentTime + start);
        osc.stop(ctx.currentTime + start + dur);
      });
    } catch {}
  };

  const refreshOrders = useCallback(async () => {
    await Promise.resolve();
    setIsRefreshingOrders(true);
    try {
      const res = await fetch('/api/orders?limit=100');
      if (res.status === 401 || res.status === 403) {
        setIsAuthenticated(false);
        return;
      }
      if (res.ok) {
        const data = await res.json();
        if (data.success && Array.isArray(data.orders)) {
          const serverOrders = [...(data.orders as Order[])].sort(
            (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );

          if (prevOrderCountRef.current > 0 && serverOrders.length > prevOrderCountRef.current) {
            setNewOrderBanner(serverOrders[0]);
            playNewOrderSound();
          }
          prevOrderCountRef.current = serverOrders.length;
          setOrders(serverOrders);
          saveStoredOrders(serverOrders);
        }
      }
    } catch {
      // Ignore transient refresh error
    } finally {
      setIsRefreshingOrders(false);
    }
  }, []);

  const refreshCatalog = useCallback(async () => {
    await Promise.resolve();
    const liveProds = await fetchLiveCatalogFromServer(true);
    if (liveProds !== null) {
      setProducts(liveProds);
    }
  }, []);

  // Load orders, settings & authoritative products when authenticated + visibility-aware 5s polling
  useEffect(() => {
    if (!isAuthenticated) return;
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      setProducts(getStoredProducts());
      const localOrders = getStoredOrders();
      setOrders(localOrders);
      prevOrderCountRef.current = localOrders.length;
      setSettings(getStoredSettings());
      void refreshOrders();
      void refreshCatalog();
      fetchLiveSettingsFromServer(true).then((liveSettings) => {
        if (active && liveSettings) setSettings(liveSettings);
      });
    });
    if (!isLiveSync) {
      return () => {
        active = false;
      };
    }

    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && !document.hidden) {
        void refreshOrders();
      }
    }, 5000);

    const onVisibilityChange = () => {
      if (!document.hidden) {
        void refreshOrders();
        void refreshCatalog();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [isAuthenticated, isLiveSync, refreshOrders, refreshCatalog]);

  const handleRefreshAll = useCallback(async () => {
    await Promise.all([refreshOrders(), refreshCatalog()]);
  }, [refreshOrders, refreshCatalog]);

  // Server-Verified Admin Auth (HttpOnly signed session cookie, 2FA, & no countdown lockout freeze)
  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    try {
      const res = await fetch('/api/admin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: emailInput.trim(),
          pin: pinInput.trim(),
          totpCode: mfaRequired ? totpInput.trim() : undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));

      if (res.ok && data.mfaRequired) {
        setMfaRequired(true);
        setAuthError(null);
        return;
      }

      if (res.ok && data.authenticated) {
        lastActivityRef.current = Date.now();
        setIsAuthenticated(true);
        setMfaRequired(false);
        setAuthError(null);
        setPinInput('');
        setTotpInput('');
        return;
      }

      setAuthError(data.error || 'Invalid email address or security PIN. Access denied.');
    } catch {
      setAuthError('Unable to reach authentication server. Please try again.');
    }
  };

  const handlePasskeyLogin = async () => {
    if (isPasskeyBusy) return;
    setAuthError(null);
    setIsPasskeyBusy(true);

    try {
      const optRes = await fetch('/api/admin/passkey', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'auth_options',
          email: emailInput.trim() || undefined,
        }),
      });
      const optData = await optRes.json().catch(() => ({}));
      if (!optRes.ok || !optData?.options) {
        setAuthError(optData?.error || 'Could not initialize fingerprint authentication.');
        return;
      }

      const { runPasskeyAuthentication } = await import('@/lib/webauthnClient');
      const assertion = await runPasskeyAuthentication(optData.options);

      const verifyRes = await fetch('/api/admin/passkey', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'auth_verify',
          ...assertion,
        }),
      });
      const verifyData = await verifyRes.json().catch(() => ({}));
      if (!verifyRes.ok || !verifyData?.authenticated) {
        setAuthError(verifyData?.error || 'Fingerprint verification failed.');
        return;
      }

      lastActivityRef.current = Date.now();
      setIsAuthenticated(true);
      setMfaRequired(false);
      setAuthError(null);
      setPinInput('');
      setTotpInput('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Fingerprint login cancelled or failed.';
      setAuthError(
        msg.includes('timed out or was not allowed')
          ? 'No enrolled AyurSwift fingerprint matched on this device yet. Sign in with Gmail + PIN once and add it in Security Center.'
          : msg
      );
    } finally {
      setIsPasskeyBusy(false);
    }
  };

  const handleLogout = useCallback(async (reason?: string) => {
    try {
      await fetch('/api/admin/auth', { method: 'DELETE' });
    } catch {}
    setIsAuthenticated(false);
    setMfaRequired(false);
    setEmailInput('');
    setPinInput('');
    setTotpInput('');
    setShowStepUpModal(false);
    setStepUpPinInput('');
    setStepUpTotpInput('');
    setStepUpError(null);
    setAuthError(reason || null);
  }, []);

  const handleChangeIdleTimeoutMinutes = (mins: number) => {
    setIdleTimeoutMinutes(mins);
    lastActivityRef.current = Date.now();
    try {
      localStorage.setItem('ayurswift_admin_idle_mins', String(mins));
    } catch {}
  };

  // Automatic screen lock after prolonged admin inactivity
  useEffect(() => {
    if (!isAuthenticated || idleTimeoutMinutes <= 0) return;

    lastActivityRef.current = Date.now();
    const bumpActivity = () => {
      const now = Date.now();
      if (now - lastActivityRef.current > 5_000) {
        lastActivityRef.current = now;
      }
    };

    const events: Array<keyof WindowEventMap> = ['mousemove', 'keydown', 'pointerdown', 'scroll'];
    events.forEach((evt) => window.addEventListener(evt, bumpActivity, { passive: true }));

    const timer = setInterval(() => {
      const idleMs = Date.now() - lastActivityRef.current;
      if (idleMs >= idleTimeoutMinutes * 60_000) {
        void handleLogout(
          `Session locked automatically after ${idleTimeoutMinutes} minutes of inactivity.`
        );
      }
    }, 15_000);

    return () => {
      events.forEach((evt) => window.removeEventListener(evt, bumpActivity));
      clearInterval(timer);
    };
  }, [isAuthenticated, idleTimeoutMinutes, handleLogout]);

  // Global search syncs into active view cleanly
  const handleGlobalSearch = (val: string) => {
    setGlobalSearch(val);
    if (val.trim().toUpperCase().startsWith('#AS') || /^\d{5,}$/.test(val.trim())) {
      setActiveTab('DISPATCH');
      setOrderSearchQuery(val);
    } else if (activeTab === 'DISPATCH') {
      setOrderSearchQuery(val);
    } else {
      setSearchFilter(val);
      if (val.trim() && activeTab !== 'INVENTORY') {
        setActiveTab('INVENTORY');
      }
    }
  };

  // Inventory actions: ultra-fast 48-byte PATCH with per-SKU lock & functional state updates (1-click instant!)
  const handleStockChange = async (productId: string, delta: number) => {
    if (pendingProductIds[productId]) return;
    const currentItem = products.find((p) => p.id === productId);
    if (!currentItem) return;

    const prevStock = currentItem.stockQuantity;
    const prevLive = currentItem.isLive;
    const newStock = Math.max(0, prevStock + delta);
    const nextLive =
      newStock === 0
        ? false
        : prevStock === 0 && newStock > 0
        ? true
        : prevLive;

    setPendingProductIds((prev) => ({ ...prev, [productId]: true }));
    setProducts((prev) => {
      const next = prev.map((p) =>
        p.id === productId ? { ...p, stockQuantity: newStock, isLive: nextLive } : p
      );
      saveStoredProducts(next);
      return next;
    });

    const res = await patchProductOnServer(productId, {
      stockQuantity: newStock,
      isLive: nextLive,
    });

    setPendingProductIds((prev) => {
      const copy = { ...prev };
      delete copy[productId];
      return copy;
    });

    if (!res.ok) {
      setProducts((prev) => {
        const reverted = prev.map((p) =>
          p.id === productId ? { ...p, stockQuantity: prevStock, isLive: prevLive } : p
        );
        saveStoredProducts(reverted);
        return reverted;
      });
      if (res.status === 401 || res.status === 403) {
        setIsAuthenticated(false);
        setAuthError('Your admin session expired. Please sign in again.');
      } else {
        showToast('error', res.error || 'Could not update stock in database.');
      }
      return;
    }

    if (res.stockQuantity !== undefined || res.isLive !== undefined) {
      setProducts((prev) => {
        const confirmed = prev.map((p) =>
          p.id === productId
            ? {
                ...p,
                stockQuantity: res.stockQuantity ?? p.stockQuantity,
                isLive: res.isLive ?? p.isLive,
              }
            : p
        );
        saveStoredProducts(confirmed);
        return confirmed;
      });
    }
  };

  const handleToggleLive = async (productId: string) => {
    if (pendingProductIds[productId]) return;
    const currentItem = products.find((p) => p.id === productId);
    if (!currentItem || currentItem.stockQuantity <= 0) return;

    const prevLive = currentItem.isLive;
    const nextLive = !prevLive;

    setPendingProductIds((prev) => ({ ...prev, [productId]: true }));
    setProducts((prev) => {
      const next = prev.map((p) => (p.id === productId ? { ...p, isLive: nextLive } : p));
      saveStoredProducts(next);
      return next;
    });

    const res = await patchProductOnServer(productId, { isLive: nextLive });

    setPendingProductIds((prev) => {
      const copy = { ...prev };
      delete copy[productId];
      return copy;
    });

    if (!res.ok) {
      setProducts((prev) => {
        const reverted = prev.map((p) => (p.id === productId ? { ...p, isLive: prevLive } : p));
        saveStoredProducts(reverted);
        return reverted;
      });
      if (res.status === 401 || res.status === 403) {
        setIsAuthenticated(false);
        setAuthError('Your admin session expired. Please sign in again.');
      } else {
        showToast('error', res.error || 'Could not update storefront visibility.');
      }
      return;
    }

    const confirmedLive = res.isLive ?? nextLive;
    setProducts((prev) => {
      const synced = prev.map((p) => (p.id === productId ? { ...p, isLive: confirmedLive } : p));
      saveStoredProducts(synced);
      return synced;
    });
    showToast(
      'success',
      confirmedLive
        ? `"${currentItem.name}" is now Live on storefront`
        : `"${currentItem.name}" Hidden from storefront`
    );
  };

  const handleOpenAddDrawer = () => {
    setEditingProductId(null);
    setNewProd({
      ...DEFAULT_NEW_PROD,
      badgeText: '',
      safetyAdvice: 'Store in a cool dry place away from direct sunlight.',
    });
    setUploadedImages([]);
    setImageUrlInput('');
    setShowAddDrawer(true);
  };

  const handleOpenEditDrawer = (product: Product) => {
    setEditingProductId(product.id);
    setNewProd({ ...product });
    const existing =
      product.images && product.images.length > 0
        ? [...product.images]
        : product.imageUrl
        ? [product.imageUrl]
        : [];
    setUploadedImages(existing);
    setImageUrlInput('');
    setShowAddDrawer(true);
  };

  const handleDeleteProduct = async (productId: string) => {
    const target = products.find((p) => p.id === productId);
    if (!confirm(`Permanently remove "${target?.name || productId}" from storefront & database?`)) {
      return;
    }

    const previous = products;
    const updated = products.filter((p) => p.id !== productId);
    setProducts(updated);
    saveStoredProducts(updated);

    const res = await deleteProductOnServer(productId);
    if (!res.ok) {
      setProducts(previous);
      saveStoredProducts(previous);
      if (res.status === 401 || res.status === 403) {
        setIsAuthenticated(false);
        setAuthError('Your admin session expired. Please sign in again.');
      } else {
        showToast('error', res.error || 'Failed to delete product from database.');
      }
      return;
    }

    showToast('success', `"${target?.name || 'Product'}" deleted from storefront & database`);
  };

  const handleMultipleImageFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const remainingSlots = Math.max(0, 6 - uploadedImages.length);
    const chosen = Array.from(files).slice(0, remainingSlots);

    for (const file of chosen) {
      if (file.size > 10 * 1024 * 1024) {
        showToast('error', `${file.name} exceeds 10MB limit.`);
        continue;
      }
      const validImage = await hasValidImageMagicBytes(file);
      if (!validImage) {
        showToast('error', `Rejected ${file.name}: only genuine PNG, JPG, or WebP images allowed.`);
        continue;
      }
      try {
        const compressed = await compressImageToDataUrl(file);
        if (compressed && /^data:image\/(png|jpeg|webp);base64,/.test(compressed)) {
          setUploadedImages((prev) =>
            prev.length >= 3 || prev.includes(compressed) ? prev : [...prev, compressed]
          );
        }
      } catch {
        showToast('error', `Could not process ${file.name}.`);
      }
    }
    if (e.target) e.target.value = '';
  };

  const handleAddImageUrl = () => {
    const url = imageUrlInput.trim();
    if (!url) return;
    if (uploadedImages.length >= 3) {
      showToast('error', 'Maximum 3 optimized photos per product.');
      return;
    }
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== 'https:') {
        showToast('error', 'Only secure https:// image URLs are allowed.');
        return;
      }
    } catch {
      showToast('error', 'Please enter a valid https:// image URL.');
      return;
    }
    setUploadedImages((prev) => (prev.includes(url) ? prev : [...prev, url]));
    setImageUrlInput('');
  };

  const handleSetPrimaryImage = (index: number) => {
    setUploadedImages((prev) => [prev[index], ...prev.filter((_, i) => i !== index)]);
  };

  const handleRemoveImageAtIndex = (index: number) => {
    setUploadedImages((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSaveProductSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingProduct) return;

    const trimmedName = (newProd.name || '').trim();
    const trimmedPack = (newProd.packSize || '').trim();
    const trimmedBrand = (newProd.brand || '').trim();
    const trimmedCategory = (newProd.category || '').trim();
    if (!trimmedName || !trimmedPack || !trimmedBrand || !trimmedCategory) {
      showToast('error', 'Please fill in Medicine Name, Brand, Category, and Pack Size.');
      return;
    }

    const mrpVal = Number(newProd.mrp);
    const sellVal = Number(newProd.sellingPrice);
    const costVal = Number(newProd.agencyCostPrice) || 0;
    const stockVal = Math.max(0, Math.floor(Number(newProd.stockQuantity) || 0));

    if (!Number.isFinite(mrpVal) || mrpVal <= 0 || !Number.isFinite(sellVal) || sellVal <= 0) {
      showToast('error', 'MRP and Selling Price must be greater than ₹0.');
      return;
    }
    if (sellVal > mrpVal) {
      showToast('error', 'Selling Price cannot exceed MRP.');
      return;
    }

    if (!editingProductId) {
      const duplicate = products.find(
        (p) =>
          p.name.trim().toLowerCase() === trimmedName.toLowerCase() &&
          p.packSize.trim().toLowerCase() === trimmedPack.toLowerCase()
      );
      if (duplicate) {
        showToast('error', `SKU "${trimmedName} (${trimmedPack})" already exists in catalog.`);
        return;
      }
    }

    const finalImages = uploadedImages.filter(Boolean).slice(0, 3);
    const primaryImageUrl = finalImages[0] || '';
    const isLiveVal = stockVal > 0 ? newProd.isLive !== false : false;

    const existingProd = editingProductId
      ? products.find((p) => p.id === editingProductId)
      : undefined;

    const itemToSave: Product = {
      id: editingProductId || `sku-custom-${Date.now()}`,
      name: trimmedName,
      brand: trimmedBrand,
      category: trimmedCategory,
      manufacturer: (
        newProd.manufacturer ||
        existingProd?.manufacturer ||
        trimmedBrand ||
        'Ayurvedic Pharmacy'
      ).trim(),
      form: ((newProd.form as Product['form']) || existingProd?.form || 'Tablets'),
      packSize: trimmedPack,
      agencyCostPrice: Math.max(0, costVal),
      mrp: mrpVal,
      sellingPrice: sellVal,
      stockQuantity: stockVal,
      isLive: isLiveVal,
      badgeText: (newProd.badgeText || '').trim() || undefined,
      indications:
        (newProd.indications || existingProd?.indications || 'Targeted Ayurvedic health remedy').trim(),
      dosage: (newProd.dosage || existingProd?.dosage || 'As directed on pack').trim(),
      composition:
        (newProd.composition || existingProd?.composition || 'Herbal Ayurvedic Formulation').trim(),
      safetyAdvice: (newProd.safetyAdvice || '').trim() || undefined,
      hsnCode: (newProd.hsnCode || '').trim() || undefined,
      gstRate: typeof newProd.gstRate === 'number' ? newProd.gstRate : undefined,
      batchNo: (newProd.batchNo || '').trim() || undefined,
      expiryDate: (newProd.expiryDate || '').trim() || undefined,
      imageUrl: primaryImageUrl,
      images: finalImages,
    };

    setIsSavingProduct(true);
    const res = await syncProductToServer(itemToSave);
    setIsSavingProduct(false);

    if (!res.ok) {
      if (res.status === 401 || res.status === 403) {
        setShowAddDrawer(false);
        setIsAuthenticated(false);
        setAuthError('Your admin session expired. Please sign in again.');
      } else {
        showToast('error', res.error || 'Could not save product to database.');
      }
      return;
    }

    const confirmed = res.product || itemToSave;
    const updated = editingProductId
      ? products.map((p) => (p.id === editingProductId ? confirmed : p))
      : [confirmed, ...products.filter((p) => p.id !== confirmed.id)];

    setProducts(updated);
    saveStoredProducts(updated);
    setShowAddDrawer(false);
    setEditingProductId(null);
    showToast(
      'success',
      confirmed.isLive
        ? `"${confirmed.name}" saved & live on storefront!`
        : `"${confirmed.name}" saved as hidden draft.`
    );
  };

  const handleResetCatalog = async () => {
    if (
      !confirm(
        'Restore all 20 verified starter Ayurvedic medicines directly into your live Supabase database?'
      )
    ) {
      return;
    }

    const res = await restoreStarterCatalogOnServer();
    if (!res.ok) {
      if (res.status === 401 || res.status === 403) {
        setIsAuthenticated(false);
        setAuthError('Your admin session expired. Please sign in again.');
      } else {
        showToast('error', res.error || 'Could not restore starter catalog.');
      }
      return;
    }

    await refreshCatalog();
    setResetToast(true);
    showToast('success', '20 starter products restored & live on storefront!');
    setTimeout(() => setResetToast(false), 3000);
  };

  // Shared authenticated order mutation helper with rollback + user feedback
  const commitOrderUpdate = async (
    orderId: string,
    patch: Partial<Order>,
    apiPayload: Record<string, unknown>,
    successMsg: string
  ): Promise<boolean> => {
    const previousOrders = orders;
    const optimistic = orders.map((o) => (o.id === orderId ? { ...o, ...patch } : o));
    setOrders(optimistic);
    saveStoredOrders(optimistic);

    try {
      const res = await fetch('/api/orders', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, ...apiPayload }),
      });

      if (res.status === 401 || res.status === 403) {
        setOrders(previousOrders);
        saveStoredOrders(previousOrders);
        setIsAuthenticated(false);
        setAuthError('Your admin session expired. Please sign in again.');
        return false;
      }

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setOrders(previousOrders);
        saveStoredOrders(previousOrders);
        showToast('error', data.error || 'Server rejected order update.');
        return false;
      }

      if (data.order) {
        const synced = optimistic.map((o) => (o.id === orderId ? (data.order as Order) : o));
        setOrders(synced);
        saveStoredOrders(synced);
      }

      showToast('success', successMsg);
      return true;
    } catch {
      setOrders(previousOrders);
      saveStoredOrders(previousOrders);
      showToast('error', 'Network error updating order. Changes reverted.');
      return false;
    }
  };

  // Dispatch actions (authenticated automatically via HttpOnly session cookie)
  const handleCopyForRapido = async (order: Order) => {
    navigator.clipboard.writeText(formatRapidoDropText(order));
    setCopiedOrderId(order.id);
    setTimeout(() => setCopiedOrderId(null), 2500);
    await commitOrderUpdate(
      order.id,
      { rapidoCopied: true, orderStatus: 'DISPATCHED' },
      { rapidoCopied: true, orderStatus: 'DISPATCHED' },
      `Rapido address copied & ${order.id} marked Dispatched`
    );
  };

  const handleUpdateOrderStatus = async (orderId: string, status: Order['orderStatus']) => {
    const ok = await commitOrderUpdate(
      orderId,
      { orderStatus: status },
      { orderStatus: status },
      status === 'CANCELLED'
        ? `${orderId} cancelled & stock restored to storefront`
        : `${orderId} updated to ${status}`
    );
    if (ok && status === 'CANCELLED') {
      refreshCatalog();
      broadcastCatalogChange();
    }
  };

  const handleTogglePaymentVerified = async (orderId: string) => {
    const existing = orders.find((o) => o.id === orderId);
    if (!existing) return;
    const nextStatus: Order['paymentStatus'] =
      existing.paymentStatus === 'VERIFIED' ? 'PENDING' : 'VERIFIED';
    await commitOrderUpdate(
      orderId,
      { paymentStatus: nextStatus },
      { paymentStatus: nextStatus },
      nextStatus === 'VERIFIED'
        ? `${orderId} payment marked Verified`
        : `${orderId} payment set back to Pending`
    );
  };

  const handleVerifyAndPack = async (orderId: string) => {
    await commitOrderUpdate(
      orderId,
      { paymentStatus: 'VERIFIED', orderStatus: 'PACKED' },
      { paymentStatus: 'VERIFIED', orderStatus: 'PACKED' },
      `${orderId} payment verified & marked Packed`
    );
  };

  const handleSaveOrderLogistics = async (
    orderId: string,
    courierTracking: string,
    adminNote: string
  ): Promise<boolean> => {
    return commitOrderUpdate(
      orderId,
      {
        courierTracking: courierTracking.trim() || undefined,
        adminNote: adminNote.trim() || undefined,
      },
      {
        courierTracking: courierTracking.trim(),
        adminNote: adminNote.trim(),
      },
      `Saved tracking & note for ${orderId}`
    );
  };

  const handleWhatsAppCustomer = (order: Order, stageOverride?: Order['orderStatus']) => {
    window.open(generateSmartAdminWhatsAppUrl(order, stageOverride), '_blank');
  };

  const handleBulkUpdateProducts = async (
    updates: InventoryCsvUpdateItem[],
    onProgress?: (done: number, total: number) => void
  ): Promise<{ updated: number; failed: number }> => {
    let updated = 0;
    let failed = 0;
    const total = updates.length;
    const confirmedMap = new Map<string, Partial<Product>>();

    const BATCH_SIZE = 5;
    for (let i = 0; i < updates.length; i += BATCH_SIZE) {
      const slice = updates.slice(i, i + BATCH_SIZE);
      await Promise.all(
        slice.map(async (item) => {
          const res = await patchProductOnServer(item.productId, item.patch);
          if (res.ok) {
            updated++;
            confirmedMap.set(item.productId, {
              ...item.patch,
              ...(res.stockQuantity !== undefined ? { stockQuantity: res.stockQuantity } : {}),
              ...(res.isLive !== undefined ? { isLive: res.isLive } : {}),
            });
          } else {
            failed++;
          }
        })
      );
      if (onProgress) onProgress(Math.min(total, i + slice.length), total);
    }

    if (confirmedMap.size > 0) {
      setProducts((prev) => {
        const next = prev.map((p) => {
          const patch = confirmedMap.get(p.id);
          return patch ? { ...p, ...patch } : p;
        });
        saveStoredProducts(next);
        return next;
      });
      broadcastCatalogChange();
    }

    return { updated, failed };
  };

  const handleDeleteOrder = async (orderId: string) => {
    if (!confirm(`Delete order ${orderId}? This cannot be undone.`)) return;
    const previousOrders = orders;
    const updated = orders.filter((o) => o.id !== orderId);
    setOrders(updated);
    saveStoredOrders(updated);
    prevOrderCountRef.current = updated.length;

    try {
      const res = await fetch(`/api/orders?id=${encodeURIComponent(orderId)}`, {
        method: 'DELETE',
      });
      if (res.status === 401 || res.status === 403) {
        setOrders(previousOrders);
        saveStoredOrders(previousOrders);
        setIsAuthenticated(false);
        setAuthError('Your admin session expired. Please sign in again.');
        return;
      }
      if (!res.ok) {
        setOrders(previousOrders);
        saveStoredOrders(previousOrders);
        showToast('error', 'Failed to delete order from server.');
        return;
      }
      showToast('success', `Order ${orderId} deleted`);
    } catch {
      setOrders(previousOrders);
      saveStoredOrders(previousOrders);
      showToast('error', 'Network error deleting order.');
    }
  };

  const handleExportCsv = (ordersToExport: Order[]) => {
    const blob = new Blob([exportOrdersToCsv(ordersToExport, settings)], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const tag =
      orderDateFilter === 'TODAY'
        ? 'today'
        : orderDateFilter === 'YESTERDAY'
        ? 'yesterday'
        : orderDateFilter === 'CUSTOM'
        ? orderCustomDate
        : 'all';
    link.setAttribute('download', `ayurswift_orders_${tag}_${getIstDateKey()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleOpenBill = (order: Order, format: 'A4' | 'THERMAL' = 'THERMAL') => {
    setSelectedBillOrder(order);
    setBillFormat(format);
  };

  const handleQuickThermalPrint = async (order: Order) => {
    const { printThermalReceipt } = await import('@/lib/thermalPrint');
    printThermalReceipt(order, settings, { compactMode: true, showLogo: true });
  };

  const applySettingsSuccess = (savedSettings?: MerchantSettings) => {
    if (savedSettings) {
      setSettings(savedSettings);
    }
    setSettingsSavedToast(true);
    showToast(
      'success',
      savedSettings?.billingMode === 'GST'
        ? 'GST Tax Invoice mode & store settings synced live!'
        : 'Retail Cash Memo mode & store settings synced live!'
    );
    setTimeout(() => setSettingsSavedToast(false), 2600);
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingSettings) return;
    setIsSavingSettings(true);
    const res = await saveSettingsToServer(settings);
    setIsSavingSettings(false);

    if (!res.ok) {
      if (res.requiresStepUp) {
        setStepUpPinInput('');
        setStepUpTotpInput('');
        setStepUpError(null);
        setShowStepUpModal(true);
        return;
      }
      if (res.status === 401 || res.status === 403) {
        setIsAuthenticated(false);
        setAuthError('Your admin session expired. Please sign in again.');
      } else {
        showToast('error', res.error || 'Could not save settings to server.');
      }
      return;
    }

    applySettingsSuccess(res.settings);
  };

  const handleStepUpSettingsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isVerifyingStepUp || !stepUpPinInput.trim()) return;
    setIsVerifyingStepUp(true);
    setStepUpError(null);

    const res = await saveSettingsToServer(settings, {
      stepUpPin: stepUpPinInput.trim(),
      stepUpTotp: stepUpTotpInput.trim() || undefined,
    });
    setIsVerifyingStepUp(false);

    if (!res.ok) {
      if (res.status === 401) {
        setShowStepUpModal(false);
        setIsAuthenticated(false);
        setAuthError('Your admin session expired. Please sign in again.');
        return;
      }
      setStepUpError(res.error || 'Step-up re-authentication failed.');
      return;
    }

    setShowStepUpModal(false);
    setStepUpPinInput('');
    setStepUpTotpInput('');
    setStepUpError(null);
    applySettingsSuccess(res.settings);
  };

  if (!isAuthenticated) {
    return (
      <AdminAuthPortal
        emailInput={emailInput}
        onEmailChange={setEmailInput}
        pinInput={pinInput}
        onPinChange={setPinInput}
        showPassword={showPassword}
        onToggleShowPassword={() => setShowPassword((v) => !v)}
        authError={authError}
        mfaRequired={mfaRequired}
        totpInput={totpInput}
        onTotpChange={setTotpInput}
        onCancelMfa={() => {
          setMfaRequired(false);
          setTotpInput('');
          setAuthError(null);
        }}
        onPasskeyLogin={handlePasskeyLogin}
        isPasskeyBusy={isPasskeyBusy}
        onSubmit={handleAuthSubmit}
        dark={dark}
        initialResetOpen={openAuthInResetMode}
      />
    );
  }

  const newOrdersCount = orders.filter((o) => o.orderStatus === 'NEW').length;
  const lowStockCount = products.filter((p) => p.stockQuantity <= 5).length;

  return (
    <div
      className={`min-h-screen flex font-sans transition-colors ${
        dark ? 'bg-[#090D16] text-slate-100' : 'bg-[#F8FAFC] text-slate-900'
      }`}
    >
      <AdminSidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        newOrdersCount={newOrdersCount}
        lowStockCount={lowStockCount}
        totalProductsCount={products.length}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onLogout={() => {
          void handleLogout();
        }}
        dark={dark}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <AdminTopbar
          activeTab={activeTab}
          globalSearch={globalSearch}
          onGlobalSearchChange={handleGlobalSearch}
          searchInputRef={searchInputRef}
          isLiveSync={isLiveSync}
          onToggleLiveSync={() => setIsLiveSync((s) => !s)}
          isRefreshing={isRefreshingOrders}
          onRefresh={handleRefreshAll}
          onOpenAddSku={handleOpenAddDrawer}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          dark={dark}
          onToggleDark={toggleDark}
        />

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          <AdminPushAlertBar showToast={showToast} dark={dark} />
          {activeTab === 'OVERVIEW' && (
            <AdminOverviewTab
              products={products}
              orders={orders}
              onQuickRestock={handleStockChange}
              onJumpToDispatch={(status) => {
                if (status) setOrderStatusFilter(status);
                setActiveTab('DISPATCH');
              }}
              onJumpToTab={setActiveTab}
              onOpenBill={handleOpenBill}
              dark={dark}
            />
          )}

          {activeTab === 'DISPATCH' && (
            <AdminDispatchTab
              orders={orders}
              newOrderBanner={newOrderBanner}
              onDismissBanner={() => setNewOrderBanner(null)}
              orderDateFilter={orderDateFilter}
              onDateFilterChange={setOrderDateFilter}
              orderCustomDate={orderCustomDate}
              onCustomDateChange={setOrderCustomDate}
              orderStatusFilter={orderStatusFilter}
              onStatusFilterChange={setOrderStatusFilter}
              orderSearchQuery={orderSearchQuery}
              onOrderSearchChange={setOrderSearchQuery}
              copiedOrderId={copiedOrderId}
              onCopyForRapido={handleCopyForRapido}
              onUpdateOrderStatus={handleUpdateOrderStatus}
              onTogglePaymentVerified={handleTogglePaymentVerified}
              onVerifyAndPack={handleVerifyAndPack}
              onSaveOrderLogistics={handleSaveOrderLogistics}
              onOpenCreateOrder={() => setShowCreateOrderModal(true)}
              onWhatsAppCustomer={handleWhatsAppCustomer}
              onOpenBill={handleOpenBill}
              onQuickThermalPrint={handleQuickThermalPrint}
              onDeleteOrder={handleDeleteOrder}
              onExportCsv={handleExportCsv}
              dark={dark}
            />
          )}

          {activeTab === 'INVENTORY' && (
            <AdminInventoryTab
              products={products}
              searchFilter={searchFilter}
              onSearchFilterChange={setSearchFilter}
              categoryFilter={categoryFilter}
              onCategoryFilterChange={setCategoryFilter}
              onStockChange={handleStockChange}
              onToggleLive={handleToggleLive}
              onBulkUpdateProducts={handleBulkUpdateProducts}
              pendingProductIds={pendingProductIds}
              onOpenAdd={handleOpenAddDrawer}
              onOpenEdit={handleOpenEditDrawer}
              onDeleteProduct={handleDeleteProduct}
              onResetCatalog={handleResetCatalog}
              resetToast={resetToast}
              dark={dark}
            />
          )}

          {activeTab === 'REVIEWS' && <AdminReviewsTab />}

          {activeTab === 'SETTINGS' && (
            <AdminSettingsTab
              settings={settings}
              onChangeSettings={setSettings}
              onSaveSettings={handleSaveSettings}
              onOpenCredentialReset={async () => {
                setOpenAuthInResetMode(true);
                await handleLogout();
              }}
              savedToast={settingsSavedToast}
              isSavingSettings={isSavingSettings}
              dark={dark}
            />
          )}

          {activeTab === 'SECURITY' && (
            <AdminSecurityTab
              idleTimeoutMinutes={idleTimeoutMinutes}
              onChangeIdleTimeoutMinutes={handleChangeIdleTimeoutMinutes}
              onLockNow={() => {
                void handleLogout('Dashboard locked manually. Sign in again to resume.');
              }}
              onSessionsKilled={() => {
                void handleLogout('All sessions terminated globally. Sign in again.');
              }}
              showToast={showToast}
              dark={dark}
            />
          )}

          {activeTab === 'SUPABASE' && (
            <AdminSupabaseTab
              products={products}
              onJumpToSettings={() => setActiveTab('SETTINGS')}
              showToast={showToast}
              dark={dark}
            />
          )}

          {activeTab === 'THEMES' && <AdminThemesTab dark={dark} />}
        </main>
      </div>

      {showAddDrawer && (
        <AdminProductDrawer
          isOpen={showAddDrawer}
          editingProductId={editingProductId}
          newProd={newProd}
          onChangeProd={setNewProd}
          existingBrands={Array.from(new Set(products.map((p) => p.brand).filter(Boolean)))}
          existingCategories={Array.from(new Set(products.map((p) => p.category).filter(Boolean)))}
          uploadedImages={uploadedImages}
          imageUrlInput={imageUrlInput}
          onImageUrlInputChange={setImageUrlInput}
          fileInputRef={fileInputRef}
          onMultipleImageFiles={handleMultipleImageFiles}
          onAddImageUrl={handleAddImageUrl}
          onSetPrimaryImage={handleSetPrimaryImage}
          onRemoveImage={handleRemoveImageAtIndex}
          onSubmit={handleSaveProductSubmit}
          onClose={() => setShowAddDrawer(false)}
          isSaving={isSavingProduct}
          dark={dark}
        />
      )}

      {Boolean(selectedBillOrder) && (
        <InvoiceModal
          order={selectedBillOrder}
          isOpen={Boolean(selectedBillOrder)}
          onClose={() => setSelectedBillOrder(null)}
          initialFormat={billFormat}
          settings={settings}
        />
      )}

      {showCreateOrderModal && (
        <AdminCreateOrderModal
          isOpen={showCreateOrderModal}
          onClose={() => setShowCreateOrderModal(false)}
          products={products}
          settings={settings}
          onOrderCreated={(newOrder) => {
            const updated = [newOrder, ...orders.filter((o) => o.id !== newOrder.id)];
            setOrders(updated);
            saveStoredOrders(updated);
            prevOrderCountRef.current = updated.length;
            showToast('success', `Phone order ${newOrder.id} added to queue`);
          }}
          onPrintBill={(ord) => handleOpenBill(ord, 'THERMAL')}
          dark={dark}
        />
      )}

      {showStepUpModal && (
        <div
          className="fixed inset-0 z-70 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="stepup-modal-title"
        >
          <div
            className={`w-full max-w-md rounded-2xl border shadow-2xl p-6 ${
              dark
                ? 'bg-slate-900 border-slate-700 text-slate-100'
                : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h2 id="stepup-modal-title" className="text-base font-extrabold tracking-tight">
                    Step-Up Verification Required
                  </h2>
                  <p className={`text-xs ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                    Confirm identity before changing UPI, GSTIN, billing mode, or admin email.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowStepUpModal(false);
                  setStepUpPinInput('');
                  setStepUpTotpInput('');
                  setStepUpError(null);
                }}
                className={`p-1.5 rounded-lg transition-colors ${
                  dark ? 'hover:bg-slate-800 text-slate-400' : 'hover:bg-slate-100 text-slate-500'
                }`}
                aria-label="Close step-up verification modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleStepUpSettingsSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider mb-1.5">
                  Security PIN
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    autoFocus
                    value={stepUpPinInput}
                    onChange={(e) => setStepUpPinInput(e.target.value)}
                    placeholder="Enter your current Admin PIN"
                    className={`w-full pl-9 pr-3 py-2.5 rounded-xl border text-sm font-medium outline-none focus:ring-2 focus:ring-emerald-500/40 ${
                      dark
                        ? 'bg-slate-950 border-slate-700 text-white placeholder:text-slate-500'
                        : 'bg-slate-50 border-slate-300 text-slate-900 placeholder:text-slate-400'
                    }`}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider mb-1.5">
                  Authenticator 2FA Code (if enabled)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={stepUpTotpInput}
                  onChange={(e) => setStepUpTotpInput(e.target.value)}
                  placeholder="6-digit TOTP or backup code"
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm font-mono tracking-wider outline-none focus:ring-2 focus:ring-emerald-500/40 ${
                    dark
                      ? 'bg-slate-950 border-slate-700 text-white placeholder:text-slate-500'
                      : 'bg-slate-50 border-slate-300 text-slate-900 placeholder:text-slate-400'
                  }`}
                />
              </div>

              {stepUpError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs font-semibold text-rose-500">
                  {stepUpError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowStepUpModal(false);
                    setStepUpPinInput('');
                    setStepUpTotpInput('');
                    setStepUpError(null);
                  }}
                  className={`px-4 py-2 rounded-xl text-xs font-bold border transition-colors ${
                    dark
                      ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                      : 'border-slate-300 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isVerifyingStepUp || !stepUpPinInput.trim()}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white flex items-center gap-2 transition-colors"
                >
                  {isVerifyingStepUp && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Verify & Save Changes</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {actionToast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-80 px-4 py-2.5 rounded-2xl shadow-xl text-xs font-extrabold flex items-center gap-2 border animate-fade-in ${
            actionToast.type === 'error'
              ? 'bg-rose-600 text-white border-rose-500'
              : 'bg-slate-950 text-white border-slate-800'
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full ${
              actionToast.type === 'error' ? 'bg-amber-300' : 'bg-emerald-400'
            }`}
          />
          <span>{actionToast.text}</span>
        </div>
      )}
    </div>
  );
}
