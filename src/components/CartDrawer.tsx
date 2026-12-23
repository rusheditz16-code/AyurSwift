'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import { triggerGoldCelebrationBurst } from '@/lib/silkBotanicalCartAnimation';
import {
  X,
  Plus,
  Minus,
  Package,
  AlertCircle,
  ArrowRight,
  MapPin,
  CheckCircle2,
  Sparkles,
  Receipt,
  Smartphone,
  Trash2,
  Clock,
  CalendarDays,
  MessageCircle,
  Coins,
  Gift,
  Tag,
} from 'lucide-react';
import type { CustomerLoyaltySummary, ScratchCardRecord } from '@/lib/loyaltyStore';
import { ScratchCardModal } from '@/components/ScratchCardModal';
import {
  CartItem,
  DeliveryType,
  PaymentMethod,
  MerchantSettings,
  Product,
} from '@/types';
import { DELIVERY_PROMISE, isVerifiedProductImageUrl } from '@/lib/storeConfig';
import {
  isGujaratPincode,
  isValidIndianGstin,
  resolveIndianStateFromPincode,
} from '@/lib/billing';
import {
  DeliveryDayType,
  DeliverySlotId,
  getIstClock,
  getNextAvailableSlot,
  getSlotsForDay,
  getTomorrowIstDate,
  hasAnyAvailableSlotToday,
} from '@/lib/deliverySlots';
import { MedicinePackVisual } from '@/components/MedicinePackVisual';
import {
  acceptPrivacyConsent,
  checkPrivacyConsentStatus,
  CONSENT_EVENT_NAME,
  fetchAndSolveCheckoutGuard,
  SolvedCheckoutGuard,
} from '@/lib/checkoutGuardClient';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  cart: CartItem[];
  products?: Product[];
  onAddToCart?: (product: Product) => void;
  onUpdateQuantity: (productId: string, quantity: number) => void;
  onClearCart: () => void;
  onViewProduct?: (product: Product) => void;
  onPlaceOrder: (orderData: {
    customerName: string;
    customerPhone: string;
    deliveryType: DeliveryType;
    deliverySlotId?: string;
    deliverySlotDate?: string;
    deliveryAddress: string;
    city: string;
    pincode: string;
    landmark?: string;
    paymentMethod: PaymentMethod;
    idempotencyKey?: string;
    guardToken?: string;
    guardSolution?: string;
    website?: string;
    useCoins?: boolean;
    couponCode?: string;
  }) => Promise<void>;
  settings: MerchantSettings;
  defaultDeliveryType?: DeliveryType;
  currentLocation?: {
    area: string;
    city: string;
    pincode: string;
    dispatchType?: DeliveryType;
  };
  checkoutJumpTick?: number;
}

export function CartDrawer({
  isOpen,
  onClose,
  cart,
  products = [],
  onAddToCart,
  onUpdateQuantity,
  onClearCart,
  onViewProduct,
  onPlaceOrder,
  settings,
  defaultDeliveryType = 'RAPIDO_CITY',
  currentLocation,
  checkoutJumpTick = 0,
}: CartDrawerProps) {
  const [deliveryTypeOverride, setDeliveryTypeOverride] = useState<{
    source: string;
    value: DeliveryType;
  } | null>(null);
  const locationDeliverySource = `${defaultDeliveryType}|${currentLocation?.dispatchType || ''}`;
  const inferredDeliveryType: DeliveryType =
    currentLocation?.dispatchType || defaultDeliveryType;
  const deliveryType: DeliveryType =
    deliveryTypeOverride && deliveryTypeOverride.source === locationDeliverySource
      ? deliveryTypeOverride.value
      : inferredDeliveryType;
  const setDeliveryType = (val: DeliveryType) =>
    setDeliveryTypeOverride({ source: locationDeliverySource, value: val });

  const paymentMethod: PaymentMethod = 'UPI';
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [landmark, setLandmark] = useState('');
  const [city, setCity] = useState('Bhavnagar');
  const [pincode, setPincode] = useState('364001');
  const [honeypot, setHoneypot] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [hasSavedProfile, setHasSavedProfile] = useState(false);
  const [addressLabel, setAddressLabel] = useState<'Home' | 'Work' | 'Other'>('Home');
  const [savedAddresses, setSavedAddresses] = useState<
    {
      id: string;
      label: 'Home' | 'Work' | 'Other';
      customerName: string;
      customerPhone: string;
      deliveryAddress: string;
      landmark: string;
      city: string;
      pincode: string;
    }[]
  >([]);
  const [checkoutIdempotencyKey, setCheckoutIdempotencyKey] = useState('');
  const [hasServerConsent, setHasServerConsent] = useState(false);
  const [loyaltyState, setLoyaltyState] = useState<CustomerLoyaltySummary | null>(null);
  const [useCoins, setUseCoins] = useState(false);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCouponCode, setAppliedCouponCode] = useState('');
  const [promoCouponState, setPromoCouponState] = useState<{
    valid: boolean;
    code: string | null;
    discountRs: number;
    remainingSlots: number;
    message: string;
  } | null>(null);
  const [validatingCoupon, setValidatingCoupon] = useState(false);
  const [activeScratchCard, setActiveScratchCard] = useState<ScratchCardRecord | null>(null);
  const solvedGuardRef = useRef<SolvedCheckoutGuard | null>(null);
  const guardSolvingPromiseRef = useRef<Promise<SolvedCheckoutGuard | null> | null>(null);
  const checkoutSectionRef = useRef<HTMLDivElement | null>(null);
  const upsellSectionRef = useRef<HTMLDivElement | null>(null);

  const currentCartSubtotal = useMemo(
    () => cart.reduce((acc, item) => acc + item.product.sellingPrice * item.quantity, 0),
    [cart]
  );

  useEffect(() => {
    if (!isOpen || checkoutJumpTick === 0) return;
    const minVal = settings.minOrderValue ?? 149;
    if (minVal > 0 && currentCartSubtotal < minVal) return;
    const timer = setTimeout(() => {
      checkoutSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 120);
    return () => clearTimeout(timer);
  }, [isOpen, checkoutJumpTick, currentCartSubtotal, settings.minOrderValue]);

  const primeCheckoutGuard = () => {
    const p = fetchAndSolveCheckoutGuard().then((solved) => {
      if (solved) solvedGuardRef.current = solved;
      return solved;
    });
    guardSolvingPromiseRef.current = p;
    return p;
  };

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    checkPrivacyConsentStatus().then((ok) => {
      if (active) {
        setHasServerConsent(ok);
      }
    });

    const onConsentAccepted = () => {
      setHasServerConsent(true);
    };
    window.addEventListener(CONSENT_EVENT_NAME, onConsentAccepted);

    // Pre-solve invisible anti-bot handshake (~25ms in background while customer reviews cart)
    if (!solvedGuardRef.current || solvedGuardRef.current.expiresAt < Date.now() + 60_000) {
      primeCheckoutGuard();
    }

    return () => {
      active = false;
      window.removeEventListener(CONSENT_EVENT_NAME, onConsentAccepted);
    };
  }, [isOpen]);

  // Regenerate per-checkout idempotency key whenever cart signature changes so retries never double-order
  const cartSignature = useMemo(
    () =>
      cart
        .map((c) => `${c.product.id}:${c.quantity}`)
        .sort()
        .join('|'),
    [cart]
  );

  useEffect(() => {
    if (!isOpen || !cartSignature) return;
    let active = true;
    const key =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `ord-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    Promise.resolve().then(() => {
      if (active) setCheckoutIdempotencyKey(key);
    });
    return () => {
      active = false;
    };
  }, [isOpen, cartSignature]);

  // Live IST delivery slot state (populated strictly in useEffect to stay Next.js 16 prerender-safe)
  const [slotClockNow, setSlotClockNow] = useState<Date | null>(null);
  const [selectedSlotDay, setSelectedSlotDay] = useState<DeliveryDayType>('TODAY');
  const [selectedSlotId, setSelectedSlotId] = useState<DeliverySlotId>('09:00-10:00');
  const [riderTip, setRiderTip] = useState<number>(0);
  const [orderNotes, setOrderNotes] = useState<string>('');
  const [scheduledDate, setScheduledDate] = useState<string>('');
  const [gpsLoading, setGpsLoading] = useState<boolean>(false);
  const [gpsStatus, setGpsStatus] = useState<string>('');
  const [checkoutStep, setCheckoutStep] = useState<1 | 2 | 3>(1);
  const [pinnedCoords, setPinnedCoords] = useState<{ lat: number; lng: number } | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const raw = window.localStorage.getItem('ayurswift_last_gps_v1');
      if (!raw) return null;
      const parsed = JSON.parse(raw) as { lat?: number; lng?: number };
      if (typeof parsed.lat === 'number' && typeof parsed.lng === 'number') {
        return { lat: parsed.lat, lng: parsed.lng };
      }
    } catch {}
    return null;
  });

  // Automatically fetch live GPS pin as soon as customer reaches Step 3 (Address & Pay)
  useEffect(() => {
    if (!isOpen || checkoutStep !== 3) return;
    if (typeof navigator === 'undefined' || !navigator.geolocation) return;
    let active = true;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (!active) return;
        const coords = {
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        };
        setPinnedCoords(coords);
        setGpsStatus(`✓ Live GPS Pin attached (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`);
        try {
          window.localStorage.setItem('ayurswift_last_gps_v1', JSON.stringify(coords));
        } catch {}
      },
      () => {
        // Silent fallback — customer can still tap Attach GPS button manually
      },
      { enableHighAccuracy: true, timeout: 7000, maximumAge: 120000 }
    );
    return () => {
      active = false;
    };
  }, [isOpen, checkoutStep]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      try {
        const raw = window.localStorage.getItem('ayurswift_pinned_gps_v1');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (typeof parsed?.lat === 'number' && typeof parsed?.lng === 'number') {
            setPinnedCoords({ lat: parsed.lat, lng: parsed.lng });
          }
        }
      } catch {
        // ignore
      }
    });
    return () => {
      active = false;
    };
  }, [isOpen]);

  const handlePinCurrentLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsStatus('GPS is not supported on this browser.');
      return;
    }
    setGpsLoading(true);
    setGpsStatus('Getting your exact GPS pin...');

    const applyPosition = async (pos: GeolocationPosition) => {
      const lat = Number(pos.coords.latitude.toFixed(6));
      const lng = Number(pos.coords.longitude.toFixed(6));
      setPinnedCoords({ lat, lng });
      try {
        window.localStorage.setItem('ayurswift_pinned_gps_v1', JSON.stringify({ lat, lng }));
      } catch {
        // ignore
      }
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`,
          { headers: { Accept: 'application/json' } }
        );
        if (res.ok) {
          const data = await res.json();
          const addr = data?.address || {};
          const road = [addr.house_number, addr.road, addr.neighbourhood, addr.suburb]
            .filter(Boolean)
            .join(', ');
          if (road) setDeliveryAddress(road);
          else if (data?.display_name) setDeliveryAddress(String(data.display_name).slice(0, 140));
          const detectedCity = addr.city || addr.town || addr.village || addr.state_district;
          if (detectedCity) setCity(String(detectedCity));
          if (addr.postcode && /^\d{6}$/.test(String(addr.postcode))) {
            setPincode(String(addr.postcode));
          }
          setGpsStatus('Exact location pinned & address filled!');
        } else {
          setDeliveryAddress((prev) => prev || `Pinned GPS (${lat}, ${lng})`);
          setGpsStatus('GPS pin attached!');
        }
      } catch {
        setDeliveryAddress((prev) => prev || `Pinned GPS (${lat}, ${lng})`);
        setGpsStatus('GPS pin attached!');
      } finally {
        setGpsLoading(false);
      }
    };

    // Fast-first location lock (works indoors & outdoors in <1s)
    navigator.geolocation.getCurrentPosition(
      applyPosition,
      (err) => {
        if (err.code === 1) {
          setGpsLoading(false);
          setGpsStatus('Location blocked. Tap lock icon → Permissions → Location → Allow, then tap Pin again.');
          return;
        }
        // Retry with high-accuracy GPS if fast network lookup failed
        setGpsStatus('Refining GPS signal...');
        navigator.geolocation.getCurrentPosition(
          applyPosition,
          () => {
            setGpsLoading(false);
            setGpsStatus('Could not detect location. Turn on phone Location and tap Pin again.');
          },
          { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
        );
      },
      { enableHighAccuracy: false, timeout: 5000, maximumAge: 300000 }
    );
  };

  const hasCurrentLocation = Boolean(currentLocation);
  const locCity = currentLocation?.city;
  const locPincode = currentLocation?.pincode;
  const locDispatchType = currentLocation?.dispatchType;

  useEffect(() => {
    if (!hasCurrentLocation) return;
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      if (locCity && locCity !== 'All India') {
        setCity(locCity);
      }
      if (locPincode && /^\d{6}$/.test(locPincode)) {
        setPincode(locPincode);
      } else if (locDispatchType === 'COURIER_OUTSIDE') {
        setCity((prev) => (prev === 'Bhavnagar' ? '' : prev));
        setPincode((prev) => (prev.startsWith('364') ? '' : prev));
      }
    });
    return () => {
      active = false;
    };
  }, [hasCurrentLocation, locCity, locPincode, locDispatchType]);

  // Refresh IST clock immediately when drawer opens and every 30s while open
  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    const syncClock = () => {
      if (!active) return;
      const now = new Date();
      setSlotClockNow(now);
      setSelectedSlotDay((prevDay) => {
        const nextOverall = getNextAvailableSlot(now);
        if (prevDay === 'TODAY' && !hasAnyAvailableSlotToday(now)) {
          return nextOverall.dayType;
        }
        return prevDay;
      });
    };
    Promise.resolve().then(() => {
      if (!active) return;
      const now = new Date();
      const nextInit = getNextAvailableSlot(now);
      setSlotClockNow(now);
      setSelectedSlotDay(nextInit.dayType);
      setSelectedSlotId(nextInit.slot.id);
    });
    const timer = setInterval(syncClock, 30_000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [isOpen]);

  const todayClock = useMemo(
    () => (slotClockNow ? getIstClock(slotClockNow) : null),
    [slotClockNow]
  );
  const tomorrowDate = useMemo(
    () => (slotClockNow ? getTomorrowIstDate(slotClockNow) : null),
    [slotClockNow]
  );
  const todayHasOpenSlots = useMemo(
    () => (slotClockNow ? hasAnyAvailableSlotToday(slotClockNow) : true),
    [slotClockNow]
  );
  const daySlots = useMemo(
    () => (slotClockNow ? getSlotsForDay(selectedSlotDay, slotClockNow) : []),
    [selectedSlotDay, slotClockNow]
  );

  // Auto-advance selection whenever current chosen slot becomes in-progress or closed
  useEffect(() => {
    if (!slotClockNow || daySlots.length === 0) return;
    const activeChoice = daySlots.find((opt) => opt.slot.id === selectedSlotId);
    if (!activeChoice || !activeChoice.isSelectable) {
      let active = true;
      Promise.resolve().then(() => {
        if (!active) return;
        const firstInSelectedDay = daySlots.find((opt) => opt.isSelectable);
        if (firstInSelectedDay) {
          setSelectedSlotId(firstInSelectedDay.slot.id);
        } else {
          const nextOverall = getNextAvailableSlot(slotClockNow);
          setSelectedSlotDay(nextOverall.dayType);
          setSelectedSlotId(nextOverall.slot.id);
        }
      });
      return () => {
        active = false;
      };
    }
  }, [daySlots, selectedSlotId, slotClockNow]);

  const activeSlotOption = useMemo(() => {
    if (!slotClockNow) return null;
    return (
      daySlots.find((opt) => opt.slot.id === selectedSlotId && opt.isSelectable) ||
      daySlots.find((opt) => opt.isSelectable) ||
      getSlotsForDay('TOMORROW', slotClockNow)[0]
    );
  }, [slotClockNow, daySlots, selectedSlotId]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      try {
        const savedProfile = localStorage.getItem('ayurswift_saved_address');
        if (savedProfile) {
          const parsed = JSON.parse(savedProfile);
          setCustomerName(parsed.customerName || '');
          setCustomerPhone(parsed.customerPhone || '');
          setDeliveryAddress(parsed.deliveryAddress || '');
          setLandmark(parsed.landmark || '');
          setCity(parsed.city || 'Bhavnagar');
          setPincode((prev) => parsed.pincode || prev || '364001');
          if (parsed.customerName || parsed.deliveryAddress) {
            setHasSavedProfile(true);
          }
        }
        const savedBookRaw = localStorage.getItem('ayurswift_saved_addresses_v1');
        if (savedBookRaw) {
          const parsedBook = JSON.parse(savedBookRaw);
          if (Array.isArray(parsedBook) && parsedBook.length > 0) {
            setSavedAddresses(parsedBook.slice(0, 4));
          }
        } else if (savedProfile) {
          const parsed = JSON.parse(savedProfile);
          if (parsed.deliveryAddress && parsed.pincode) {
            const migrated = [
              {
                id: 'addr-default',
                label: 'Home' as const,
                customerName: parsed.customerName || '',
                customerPhone: parsed.customerPhone || '',
                deliveryAddress: parsed.deliveryAddress || '',
                landmark: parsed.landmark || '',
                city: parsed.city || 'Bhavnagar',
                pincode: parsed.pincode || '364001',
              },
            ];
            setSavedAddresses(migrated);
          }
        }
      } catch {}
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const upsellProducts = useMemo(() => {
    const inCartIds = new Set(cart.map((c) => c.product.id));
    return products
      .filter((p) => p.isLive && p.stockQuantity > 0 && !inCartIds.has(p.id))
      .slice(0, 6);
  }, [products, cart]);

  const cleanLoyaltyPhone = customerPhone.replace(/\D/g, '').slice(-10);
  const hasValidLoyaltyPhone = /^[6-9]\d{9}$/.test(cleanLoyaltyPhone);
  const subtotal = cart.reduce((acc, item) => acc + item.product.sellingPrice * item.quantity, 0);
  const minOrderValue = settings.minOrderValue ?? 149;

  useEffect(() => {
    if (!isOpen || !hasValidLoyaltyPhone) return;
    let active = true;
    fetch(`/api/loyalty?phone=${encodeURIComponent(cleanLoyaltyPhone)}`)
      .then((r) => r.json())
      .then((d: { success?: boolean; loyalty?: CustomerLoyaltySummary }) => {
        if (active && d.success && d.loyalty) {
          setLoyaltyState(d.loyalty);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isOpen, hasValidLoyaltyPhone, cleanLoyaltyPhone]);

  const loyalty = hasValidLoyaltyPhone ? loyaltyState : null;

  const matchedCoupon = useMemo(() => {
    if (!appliedCouponCode) return null;
    if (loyalty) {
      const vip = loyalty.activeCoupons.find(
        (c) => !c.used && c.code.toUpperCase() === appliedCouponCode.toUpperCase() && subtotal >= c.minOrderValue
      );
      if (vip) return vip;
    }
    if (
      promoCouponState?.valid &&
      promoCouponState.code &&
      promoCouponState.code.toUpperCase() === appliedCouponCode.toUpperCase()
    ) {
      return {
        code: promoCouponState.code,
        amount: promoCouponState.discountRs,
        minOrderValue: 149,
        used: false,
      };
    }
    return null;
  }, [loyalty, appliedCouponCode, subtotal, promoCouponState]);

  const handleApplyCouponCode = async (rawCode: string) => {
    const code = rawCode.trim().toUpperCase();
    if (!code) {
      setAppliedCouponCode('');
      setPromoCouponState(null);
      return;
    }
    setCouponInput(code);
    // Check VIP loyalty coupons first
    const vipMatch = loyalty?.activeCoupons.find(
      (c) => !c.used && c.code.toUpperCase() === code && subtotal >= c.minOrderValue
    );
    if (vipMatch) {
      setAppliedCouponCode(vipMatch.code);
      setPromoCouponState(null);
      return;
    }
    setValidatingCoupon(true);
    try {
      const res = await fetch(
        `/api/coupons/validate?code=${encodeURIComponent(code)}&subtotal=${encodeURIComponent(
          String(subtotal)
        )}&phone=${encodeURIComponent(cleanLoyaltyPhone)}`
      );
      if (res.ok) {
        const data = await res.json();
        setPromoCouponState(data);
        setAppliedCouponCode(data.valid && data.code ? data.code : '');
        if (data.valid) {
          triggerGoldCelebrationBurst();
        }
      }
    } catch {
      setPromoCouponState({
        valid: false,
        code: null,
        discountRs: 0,
        remainingSlots: 0,
        message: 'Could not verify coupon right now. Please try again.',
      });
    } finally {
      setValidatingCoupon(false);
    }
  };

  const couponDiscountRs = matchedCoupon ? Math.min(matchedCoupon.amount, Math.max(0, subtotal - 1)) : 0;

  const redeemableCoins = useMemo(() => {
    if (!loyalty || loyalty.coinsBalance < 100 || subtotal < minOrderValue) {
      return { coins: 0, rs: 0 };
    }
    const rem = Math.max(0, subtotal - couponDiscountRs);
    const maxByCoins = Math.floor(loyalty.coinsBalance / 100);
    const maxByCap = Math.max(1, Math.floor(rem * 0.2));
    const rs = Math.min(maxByCoins, maxByCap);
    return { coins: rs * 100, rs };
  }, [loyalty, subtotal, minOrderValue, couponDiscountRs]);

  if (!isOpen) return null;

  const itemCount = cart.reduce((acc, item) => acc + item.quantity, 0);
  const totalMrp = cart.reduce((acc, item) => acc + item.product.mrp * item.quantity, 0);
  const totalSavings = Math.max(0, totalMrp - subtotal);

  const amountToMinOrder = Math.max(0, Math.ceil(minOrderValue - subtotal));
  const minOrderPercent =
    minOrderValue > 0 ? Math.min(100, (subtotal / minOrderValue) * 100) : 100;

  const baseDeliveryFee =
    deliveryType === 'RAPIDO_CITY'
      ? subtotal >= settings.cityFreeDeliveryAbove
        ? 0
        : settings.cityDeliveryFee
      : settings.courierDeliveryFee;

  const isFifthOrderFreeDelivery = Boolean(loyalty?.isNextOrderFreeDelivery && baseDeliveryFee > 0);
  const deliveryFee = isFifthOrderFreeDelivery ? 0 : baseDeliveryFee;

  const coinDiscountRs = useCoins ? redeemableCoins.rs : 0;
  const grandTotal = Math.max(1, Number((subtotal + deliveryFee + riderTip - couponDiscountRs - coinDiscountRs).toFixed(2)));
  const amountToFreeDelivery = Math.max(0, Math.ceil(settings.cityFreeDeliveryAbove - subtotal));
  const freeDeliveryPercent =
    settings.cityFreeDeliveryAbove > 0
      ? Math.min(100, (subtotal / settings.cityFreeDeliveryAbove) * 100)
      : 100;
  const cleanPinDigits = pincode.replace(/\D/g, '');
  const resolvedPinState =
    cleanPinDigits.length === 6 ? resolveIndianStateFromPincode(cleanPinDigits) : null;
  const isGstActive =
    settings.billingMode === 'GST' && isValidIndianGstin(settings.gstin);
  const isOutsideGujaratBlocked = Boolean(
    deliveryType === 'COURIER_OUTSIDE' &&
      settings.restrictCourierToGujarat &&
      cleanPinDigits.length === 6 &&
      !isGujaratPincode(cleanPinDigits)
  );

  const handleDeliveryTypeChange = (type: DeliveryType) => {
    setDeliveryType(type);
  };

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setFormError('');

    if (cart.length === 0) {
      setFormError('Your cart is empty.');
      return;
    }
    if (minOrderValue > 0 && subtotal < minOrderValue) {
      setFormError(
        `Minimum order value is ₹${minOrderValue}. Please add ₹${Math.ceil(
          minOrderValue - subtotal
        )} more to place your order.`
      );
      return;
    }
    if (!customerName.trim()) {
      setFormError('Please enter your full name.');
      return;
    }
    const cleanPhone = customerPhone.replace(/\D/g, '').slice(-10);
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      setFormError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (!deliveryAddress.trim()) {
      setFormError('Please enter your complete street address.');
      return;
    }
    if (!city.trim()) {
      setFormError('Please enter your city.');
      return;
    }
    if (!pincode.trim() || pincode.replace(/\D/g, '').length < 6) {
      setFormError('Please enter a valid 6-digit postal pincode.');
      return;
    }
    const cleanPin = pincode.replace(/\D/g, '').slice(0, 6);
    if (deliveryType === 'RAPIDO_CITY' && !cleanPin.startsWith('364')) {
      setFormError(
        `Bhavnagar Slot Delivery is available for 364xxx pincodes. Switch Delivery mode above to "All-India Courier" for PIN ${cleanPin}.`
      );
      return;
    }
    if (
      deliveryType === 'COURIER_OUTSIDE' &&
      settings.restrictCourierToGujarat &&
      !isGujaratPincode(pincode)
    ) {
      setFormError(
        'Outside-Gujarat courier is currently paused. Please enter a Gujarat PIN code (36xxxx–39xxxx) or inquire via WhatsApp.'
      );
      return;
    }

    try {
      localStorage.setItem(
        'ayurswift_saved_address',
        JSON.stringify({
          customerName: customerName.trim(),
          customerPhone: cleanPhone,
          deliveryAddress: deliveryAddress.trim(),
          landmark: landmark.trim(),
          city: city.trim(),
          pincode: pincode.trim(),
        })
      );
    } catch {}

    if (deliveryType === 'RAPIDO_CITY') {
      // Re-verify against real-time IST clock right at submit so a just-started slot cannot be submitted
      const freshNow = new Date();
      const freshSlots = getSlotsForDay(selectedSlotDay, freshNow);
      const chosenNow = freshSlots.find((opt) => opt.slot.id === selectedSlotId);
      if (!chosenNow || !chosenNow.isSelectable) {
        setSlotClockNow(freshNow);
        const next = getNextAvailableSlot(freshNow);
        setSelectedSlotDay(next.dayType);
        setSelectedSlotId(next.slot.id);
        setFormError(
          `That delivery slot just closed. We moved your selection to the next available slot (${next.shortText}) — please review and tap Place Order again.`
        );
        return;
      }
    }

    setIsSubmitting(true);
    try {
      // Run consent cookie issuance and checkout guard priming in parallel for faster checkout
      const needConsent = !hasServerConsent;
      const needGuard = !solvedGuardRef.current || solvedGuardRef.current.expiresAt < Date.now() + 15_000;

      const [consentOk, primedGuard] = await Promise.all([
        needConsent ? acceptPrivacyConsent() : Promise.resolve(true),
        needGuard
          ? guardSolvingPromiseRef.current
            ? guardSolvingPromiseRef.current
            : primeCheckoutGuard()
          : Promise.resolve(solvedGuardRef.current),
      ]);

      if (!consentOk) {
        setFormError('Could not save your privacy & cookie consent. Please retry.');
        return;
      }
      if (needConsent) setHasServerConsent(true);

      let guard = primedGuard;
      if (!guard || guard.expiresAt < Date.now() + 15_000) {
        guard = await primeCheckoutGuard();
      }
      if (!guard) {
        setFormError('Security verification could not initialize. Please tap Place Order again.');
        return;
      }

      const elapsedMs = Date.now() - guard.issuedAt;
      if (elapsedMs < 1300) {
        await new Promise((r) => setTimeout(r, 1300 - elapsedMs));
      }

      const extraMeta = [
        landmark.trim(),
        pinnedCoords ? `GPS: https://maps.google.com/?q=${pinnedCoords.lat},${pinnedCoords.lng}` : '',
        orderNotes.trim() ? `Note: ${orderNotes.trim()}` : '',
        scheduledDate ? `Scheduled: ${scheduledDate}` : '',
        riderTip > 0 ? `Rider Tip: ₹${riderTip}` : '',
      ]
        .filter(Boolean)
        .join(' | ');

      await onPlaceOrder({
        customerName: customerName.trim(),
        customerPhone: cleanPhone,
        deliveryType,
        ...(deliveryType === 'RAPIDO_CITY' && activeSlotOption
          ? {
              deliverySlotId: activeSlotOption.slot.id,
              deliverySlotDate: scheduledDate || activeSlotOption.dateKey,
            }
          : {}),
        deliveryAddress: deliveryAddress.trim(),
        city: city.trim(),
        pincode: pincode.trim(),
        landmark: extraMeta || undefined,
        paymentMethod,
        idempotencyKey: checkoutIdempotencyKey || undefined,
        guardToken: guard.guardToken,
        guardSolution: guard.guardSolution,
        website: honeypot,
        useCoins: useCoins && coinDiscountRs > 0,
        couponCode: matchedCoupon ? matchedCoupon.code : undefined,
      });

      // Save to multi-address book (Home / Work / Other) for 1-tap future checkout
      try {
        const entry = {
          id: `addr-${Date.now()}`,
          label: addressLabel,
          customerName: customerName.trim(),
          customerPhone: cleanPhone,
          deliveryAddress: deliveryAddress.trim(),
          landmark: landmark.trim(),
          city: city.trim(),
          pincode: pincode.trim(),
        };
        const normKey = `${entry.deliveryAddress.toLowerCase()}|${entry.pincode}`;
        const nextBook = [
          entry,
          ...savedAddresses.filter(
            (a) => `${a.deliveryAddress.toLowerCase()}|${a.pincode}` !== normKey
          ),
        ].slice(0, 4);
        setSavedAddresses(nextBook);
        localStorage.setItem('ayurswift_saved_addresses_v1', JSON.stringify(nextBook));
      } catch {}

      // Consume and prime a fresh token for future orders
      solvedGuardRef.current = null;
    } catch (err) {
      solvedGuardRef.current = null;
      primeCheckoutGuard();
      setFormError(
        err instanceof Error
          ? err.message
          : 'Could not place order right now. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-70 bg-slate-950/50 backdrop-blur-xs flex justify-end overscroll-contain animate-fade-in"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-drawer-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[460px] bg-[#F8F6F1] text-gray-900 h-full flex flex-col shadow-2xl animate-drawer-right"
      >
        {/* Top Sticky Header */}
        <div className="px-4 py-3.5 bg-white border-b border-gray-200 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <h2
              id="cart-drawer-title"
              className="font-extrabold text-base sm:text-lg text-gray-950 tracking-tight"
            >
              My Cart
            </h2>
            {itemCount > 0 && (
              <span className="bg-[#ECFDF3] text-[#0C831F] border border-[#BBF7D0] text-[11px] font-extrabold px-2 py-0.5 rounded-full tabular-nums">
                {itemCount} {itemCount === 1 ? 'item' : 'items'}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cart"
            className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-600 hover:text-gray-950 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto overscroll-contain thin-scrollbar p-3.5 sm:p-4 space-y-3.5 bg-[#F7F5EE]">
          {cart.length === 0 ? (
            <div className="relative overflow-hidden bg-white rounded-3xl border border-[#DFD3A7] px-6 py-10 text-center space-y-3 my-6 shadow-[0_10px_30px_rgba(19,26,22,0.06)]">
              <span aria-hidden="true" className="pointer-events-none absolute top-3 left-4 text-[#C9A23F]/60 text-sm">❄</span>
              <span aria-hidden="true" className="pointer-events-none absolute top-3 right-4 text-[#C9A23F]/60 text-sm">✦</span>
              <span aria-hidden="true" className="pointer-events-none absolute bottom-3 left-4 text-[#125E36]/40 text-xs">✦</span>
              <span aria-hidden="true" className="pointer-events-none absolute bottom-3 right-4 text-[#C93B3B]/45 text-sm">❄</span>
              <div className="w-20 h-20 rounded-2xl bg-[#EAF6EE] border border-[#CBE4D2] flex items-center justify-center mx-auto">
                <svg width="44" height="44" viewBox="0 0 48 48" fill="none" aria-hidden="true">
                  <rect x="8" y="20" width="32" height="22" rx="4" fill="#187942" />
                  <rect x="6" y="14" width="36" height="8" rx="3" fill="#1E9451" />
                  <rect x="21.5" y="14" width="5" height="28" fill="#C93B3B" />
                  <path d="M24 14C20 8 13 8 13 12C13 15 19 15 24 14Z" fill="#C93B3B" />
                  <path d="M24 14C28 8 35 8 35 12C35 15 29 15 24 14Z" fill="#C93B3B" />
                  <circle cx="11" cy="11" r="2" fill="#C9A23F" />
                  <circle cx="38" cy="24" r="1.8" fill="#C9A23F" />
                </svg>
              </div>
              <h3 className="font-extrabold text-[#131A16] text-xl tracking-tight">
                Your cart is empty
              </h3>
              <p className="text-xs sm:text-sm text-[#5A655E] max-w-xs mx-auto leading-relaxed">
                Add authentic Ayurvedic remedies and everyday health essentials for {DELIVERY_PROMISE.localTimeShort} local delivery.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-2 inline-flex items-center gap-2 bg-[#125E36] hover:bg-[#0E4A2A] text-white text-sm font-bold px-6 py-3 rounded-2xl border border-[#C9A23F] shadow-[0_8px_20px_rgba(18,94,54,0.24)] transition-all active:scale-95 cursor-pointer"
              >
                <span>Start Shopping</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <form id="ayurswift-checkout-form" onSubmit={handleCheckoutSubmit} className="space-y-3">
              {/* Compact 3-Step Checkout Stepper */}
              <div className="grid grid-cols-3 gap-1.5 bg-white p-1.5 rounded-2xl border border-gray-200/90 shadow-2xs">
                {[
                  { step: 1 as const, label: '1. Cart' },
                  { step: 2 as const, label: '2. Bill' },
                  { step: 3 as const, label: '3. Address & Pay' },
                ].map((s) => (
                  <button
                    key={s.step}
                    type="button"
                    onClick={() => setCheckoutStep(s.step)}
                    className={`py-1.5 px-2 rounded-xl text-[11px] font-extrabold transition cursor-pointer ${
                      checkoutStep === s.step
                        ? 'bg-[#0C831F] text-white shadow-xs'
                        : checkoutStep > s.step
                        ? 'bg-[#ECFDF5] text-[#0C831F]'
                        : 'text-gray-500 hover:bg-gray-50'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>

              {/* STEP 1: Cart Items & Before You Checkout (Compressed) */}
              <div className={checkoutStep === 1 ? 'space-y-3' : 'hidden'}>
              {/* Savings Banner */}
              {totalSavings > 0 && (
                <div className="bg-gradient-to-r from-[#ECFDF3] to-emerald-50 border border-[#BBF7D0] rounded-2xl px-3.5 py-2.5 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 font-bold text-[#0A5C16]">
                    <Sparkles className="w-4 h-4 text-[#0C831F] shrink-0" />
                    <span>Your total savings on this order</span>
                  </div>
                  <span className="font-extrabold text-[#0C831F] bg-white px-2.5 py-0.5 rounded-full border border-[#BBF7D0] tabular-nums">
                    ₹{totalSavings}
                  </span>
                </div>
              )}

              {/* Shipment Card: ETA + Free Delivery Progress + Items */}
              <div className="bg-white rounded-2xl border border-gray-200/90 overflow-hidden shadow-2xs">
                {/* Shipment Header */}
                <div className="px-3.5 py-3 border-b border-gray-100 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200/70 flex items-center justify-center shrink-0">
                      <Clock className="w-4 h-4 text-[#0C831F]" />
                    </div>
                    <div>
                      <div className="text-xs sm:text-[13px] font-extrabold text-gray-950">
                        {deliveryType === 'RAPIDO_CITY' && activeSlotOption
                          ? `${activeSlotOption.dayType === 'TODAY' ? 'Today' : 'Tomorrow'} • ${activeSlotOption.slot.label}`
                          : 'Tracked Courier (2–4 days)'}
                      </div>
                      <div className="text-[11px] text-gray-500 font-medium">
                        Shipment of {itemCount} {itemCount === 1 ? 'item' : 'items'}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onClearCart}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-gray-400 hover:text-rose-600 transition-colors cursor-pointer"
                    title="Clear all items"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Clear</span>
                  </button>
                </div>

                {/* Minimum Order / Free Delivery Progress */}
                {amountToMinOrder > 0 ? (
                  <div className="px-3.5 py-2.5 bg-amber-50/90 border-b border-amber-200/70 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-amber-950 flex items-center gap-1.5">
                        <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        <span>
                          Add <strong className="text-amber-900 tabular-nums">₹{amountToMinOrder}</strong> more to reach{' '}
                          <strong>₹{minOrderValue} min order</strong>
                        </span>
                      </span>
                      <span className="text-[10.5px] font-bold text-amber-800 tabular-nums">
                        ₹{subtotal}/₹{minOrderValue}
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-amber-200/70 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-amber-500 rounded-full transition-all duration-300"
                        style={{ width: `${minOrderPercent}%` }}
                      />
                    </div>
                  </div>
                ) : deliveryType === 'RAPIDO_CITY' ? (
                  <div className="px-3.5 py-2.5 bg-gray-50/80 border-b border-gray-100 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-gray-800 flex items-center gap-1.5">
                        {amountToFreeDelivery === 0 ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#0C831F]" />
                            <span className="text-[#0C831F]">FREE local express delivery unlocked!</span>
                          </>
                        ) : (
                          <span>
                            Add <strong className="text-[#0C831F] tabular-nums">₹{amountToFreeDelivery}</strong> more for{' '}
                            <strong>FREE delivery</strong>
                          </span>
                        )}
                      </span>
                      <span className="text-[10.5px] font-bold text-gray-500 tabular-nums">
                        ₹{subtotal}/₹{settings.cityFreeDeliveryAbove}
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-gray-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#0C831F] rounded-full transition-all duration-300"
                        style={{ width: `${freeDeliveryPercent}%` }}
                      />
                    </div>
                  </div>
                ) : null}

                {/* Items List */}
                <div className="divide-y divide-gray-100">
                  {cart.map((item) => (
                    <div key={item.product.id} className="p-3 flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onViewProduct?.(item.product);
                        }}
                        className="flex items-center gap-3 flex-1 min-w-0 text-left cursor-pointer group rounded-xl"
                      >
                        <div className="w-13 h-13 rounded-xl bg-white border border-gray-200/80 flex items-center justify-center shrink-0 overflow-hidden p-1 group-hover:border-[#0C831F]/50 transition-colors">
                          {isVerifiedProductImageUrl(item.product.imageUrl) ? (
                            <img
                              src={item.product.imageUrl}
                              alt={`${item.product.name} (${item.product.packSize})`}
                              width={52}
                              height={52}
                              className="w-full h-full object-contain object-center"
                            />
                          ) : (
                            <MedicinePackVisual product={item.product} compact className="w-full h-full" />
                          )}
                        </div>

                        <div className="flex-1 min-w-0">
                          <h4 className="font-bold text-xs sm:text-[13px] text-gray-900 group-hover:text-[#0C831F] line-clamp-1 transition-colors">
                            {item.product.name}
                          </h4>
                          <div className="text-[11px] text-gray-500 font-medium">
                            {item.product.packSize} • {item.product.brand}
                          </div>
                          <div className="flex items-baseline gap-1.5 mt-0.5">
                            <span className="font-extrabold text-xs sm:text-sm text-gray-950 tabular-nums">
                              ₹{item.product.sellingPrice * item.quantity}
                            </span>
                            {item.product.mrp > item.product.sellingPrice && (
                              <span className="text-[10.5px] text-gray-400 line-through tabular-nums">
                                ₹{item.product.mrp * item.quantity}
                              </span>
                            )}
                          </div>
                        </div>
                      </button>

                      <div className="h-8 flex items-center bg-[#0C831F] text-white rounded-lg overflow-hidden shadow-2xs shrink-0">
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(item.product.id, item.quantity - 1)}
                          className="w-7 h-full hover:bg-[#096B19] flex items-center justify-center transition-colors cursor-pointer"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="w-3 h-3 stroke-[2.5]" />
                        </button>
                        <span className="min-w-[22px] text-center text-xs font-extrabold tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(item.product.id, item.quantity + 1)}
                          disabled={item.quantity >= item.product.stockQuantity}
                          className="w-7 h-full hover:bg-[#096B19] disabled:opacity-40 flex items-center justify-center transition-colors cursor-pointer"
                          aria-label="Increase quantity"
                        >
                          <Plus className="w-3 h-3 stroke-[2.5]" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Before You Checkout — Impulse Add-on Rail */}
              {onAddToCart && upsellProducts.length > 0 && (
                <div
                  ref={upsellSectionRef}
                  className="bg-white rounded-2xl border border-gray-200/90 p-3.5 space-y-2.5 shadow-2xs scroll-mt-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-extrabold text-xs text-gray-900">
                      {amountToMinOrder > 0
                        ? `Add ₹${amountToMinOrder} more to unlock order`
                        : 'Before you checkout'}
                    </h3>
                    <span className="text-[10.5px] font-bold text-[#0C831F] shrink-0">
                      1-tap essentials
                    </span>
                  </div>
                  <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-0.5">
                    {upsellProducts.map((prod) => (
                      <div
                        key={prod.id}
                        className="w-[126px] shrink-0 rounded-xl border border-gray-200/80 bg-[#F8FAFC] p-2 flex flex-col justify-between gap-1.5"
                      >
                        <div>
                          <div className="h-24 bg-white rounded-lg flex items-center justify-center border border-gray-100 mb-1.5 overflow-hidden">
                            {isVerifiedProductImageUrl(prod.imageUrl) ? (
                              <img
                                src={prod.imageUrl}
                                alt={`${prod.name} (${prod.packSize})`}
                                width={110}
                                height={96}
                                className="w-full h-full object-cover object-center scale-[1.06]"
                              />
                            ) : (
                              <MedicinePackVisual product={prod} compact className="w-full h-full" />
                            )}
                          </div>
                          <div className="text-[11px] font-bold text-gray-900 line-clamp-2 leading-tight min-h-[26px]">
                            {prod.name}
                          </div>
                          <div className="text-[10px] text-gray-500 truncate">{prod.packSize}</div>
                        </div>
                        <div className="flex items-center justify-between pt-1">
                          <span className="text-xs font-extrabold text-gray-950 tabular-nums">
                            ₹{prod.sellingPrice}
                          </span>
                          <button
                            type="button"
                            onClick={() => onAddToCart(prod)}
                            className="px-2.5 py-1 rounded-md border border-[#0C831F] bg-[#F2FBF4] hover:bg-[#0C831F] text-[#0C831F] hover:text-white text-[10px] font-extrabold transition-colors cursor-pointer active:scale-95"
                          >
                            ADD
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              </div>

              {/* STEP 2: AyurCoins, Bill Details & Extras */}
              <div className={checkoutStep === 2 ? 'space-y-3' : 'hidden'}>
              {/* AyurSwift Rewards: 5th-Order Free Delivery, AyurCoins & 10th-Order VIP Scratch Cards */}
              {loyalty && (
                <div className="bg-white rounded-2xl border border-[#DCE8DF] p-3.5 space-y-2.5 shadow-2xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#181B18]">
                      <Coins className="w-4 h-4 text-[#0C831F]" />
                      <span>AyurCoins &amp; Rewards</span>
                    </div>
                    <span className="text-[10.5px] font-extrabold text-[#0A5C16] bg-[#ECFDF3] px-2 py-0.5 rounded-full tabular-nums">
                      {loyalty.coinsBalance} Coins (₹{loyalty.coinsValueRs})
                    </span>
                  </div>

                  {/* 5th-Order Free Delivery & 10th-Order VIP Progress */}
                  <div className="text-[11px] font-semibold text-[#5C5346] flex flex-wrap items-center justify-between gap-1.5 bg-[#FAF8F4] px-2.5 py-2 rounded-xl border border-[#EFEAE0]">
                    {loyalty.isNextOrderFreeDelivery ? (
                      <span className="text-[#0C831F] font-extrabold">
                        🎉 5th Order Reward: FREE Delivery unlocked on this order!
                      </span>
                    ) : (
                      <span>
                        {loyalty.ordersUntilFreeDelivery} more{' '}
                        {loyalty.ordersUntilFreeDelivery === 1 ? 'order' : 'orders'} for{' '}
                        <strong className="text-[#181B18]">FREE Delivery</strong>
                      </span>
                    )}
                    <span className="text-[10px] text-amber-800 font-bold">
                      {loyalty.ordersUntilVipScratch} to VIP Scratch Card (up to ₹100)
                    </span>
                  </div>

                  {/* Unscratched Scratch Cards */}
                  {loyalty.unscratchedCards.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setActiveScratchCard(loyalty.unscratchedCards[0])}
                      className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 text-white font-extrabold text-xs flex items-center justify-between cursor-pointer shadow-xs active:scale-[0.98]"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Gift className="w-4 h-4" />
                        <span>
                          You have {loyalty.unscratchedCards.length} Scratch{' '}
                          {loyalty.unscratchedCards.length === 1 ? 'Card' : 'Cards'}!
                        </span>
                      </span>
                      <span>Scratch Now →</span>
                    </button>
                  )}

                  {/* Use AyurCoins Toggle */}
                  {redeemableCoins.rs > 0 && (
                    <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-[#BBF7D0] bg-[#ECFDF3]/60 cursor-pointer select-none">
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-[#0A5C16]">
                          Use {redeemableCoins.coins} AyurCoins (-₹{redeemableCoins.rs})
                        </div>
                        <div className="text-[10px] text-[#5C5346]">100 Coins = ₹1 instant discount</div>
                      </div>
                      <input
                        type="checkbox"
                        checked={useCoins}
                        onChange={(e) => setUseCoins(e.target.checked)}
                        className="w-4 h-4 accent-[#0C831F] cursor-pointer"
                      />
                    </label>
                  )}

                  {/* VIP Coupon Code Apply */}
                  {(loyalty.activeCoupons.length > 0 || appliedCouponCode) && (
                    <div className="space-y-1.5 pt-0.5">
                      <div className="flex items-center gap-1.5">
                        <div className="relative flex-1">
                          <Tag className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={couponInput}
                            onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                            placeholder="Enter VIP coupon code"
                            className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-gray-200 text-xs font-mono uppercase"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => setAppliedCouponCode(couponInput.trim().toUpperCase())}
                          className="px-3 py-1.5 rounded-lg bg-[#1B2A21] hover:bg-[#0C831F] text-white text-xs font-extrabold cursor-pointer"
                        >
                          Apply
                        </button>
                      </div>
                      {loyalty.activeCoupons.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {loyalty.activeCoupons.map((cp) => {
                            const active = matchedCoupon?.code === cp.code;
                            return (
                              <button
                                key={cp.code}
                                type="button"
                                onClick={() => {
                                  setCouponInput(cp.code);
                                  setAppliedCouponCode(active ? '' : cp.code);
                                }}
                                className={`px-2 py-1 rounded-lg text-[10.5px] font-extrabold border cursor-pointer ${
                                  active
                                    ? 'bg-[#0C831F] text-white border-[#0C831F]'
                                    : 'bg-amber-50 text-amber-950 border-amber-300'
                                }`}
                              >
                                {cp.code} • ₹{cp.amount} OFF {active ? '✓' : ''}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Coupon Code Box (Clean, No Suggested Code) */}
              <div className="bg-white rounded-2xl border border-gray-200/90 p-3 space-y-2 shadow-2xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0F5132]">
                    <Tag className="w-3.5 h-3.5 text-[#0F5132]" />
                    <span>Have a Coupon Code?</span>
                  </span>
                  {matchedCoupon && (
                    <button
                      type="button"
                      onClick={() => {
                        setAppliedCouponCode('');
                        setPromoCouponState(null);
                        setCouponInput('');
                      }}
                      className="text-[10.5px] font-bold text-red-600 hover:underline cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <div className="relative flex-1">
                    <Tag className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                      placeholder="Enter coupon code"
                      className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-gray-200 text-xs font-mono uppercase focus:outline-none focus:ring-2 focus:ring-[#0F5132]/25"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={validatingCoupon}
                    onClick={() => void handleApplyCouponCode(couponInput)}
                    className="px-3 py-1.5 rounded-lg bg-[#1B2A21] hover:bg-[#0C831F] disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer"
                  >
                    {validatingCoupon ? '...' : 'Apply'}
                  </button>
                </div>

                {promoCouponState && (
                  <div
                    className={`text-[11px] font-bold px-2.5 py-1.5 rounded-lg ${
                      promoCouponState.valid
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        : 'bg-amber-50 text-amber-900 border border-amber-200'
                    }`}
                  >
                    {promoCouponState.valid ? '✓ ' : ''}
                    {promoCouponState.message}
                  </div>
                )}
              </div>

              {/* Bill Details Card */}
              <div className="bg-white rounded-2xl border border-gray-200/90 p-3.5 space-y-2 shadow-2xs">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-gray-900 pb-1">
                  <Receipt className="w-3.5 h-3.5 text-[#0C831F]" />
                  <span>Bill details</span>
                </div>
                <div className="space-y-1.5 text-xs">
                  {coinDiscountRs > 0 && (
                    <div className="flex justify-between text-[#0C831F] font-bold">
                      <span>AyurCoins Discount ({redeemableCoins.coins} coins)</span>
                      <span className="tabular-nums">-₹{coinDiscountRs}</span>
                    </div>
                  )}
                  {couponDiscountRs > 0 && matchedCoupon && (
                    <div className="flex justify-between text-[#0C831F] font-bold">
                      <span>VIP Coupon ({matchedCoupon.code})</span>
                      <span className="tabular-nums">-₹{couponDiscountRs}</span>
                    </div>
                  )}
                  {isFifthOrderFreeDelivery && (
                    <div className="flex justify-between text-[#0C831F] font-bold">
                      <span>5th Order Free Delivery Reward</span>
                      <span>FREE</span>
                    </div>
                  )}
                  <div className="flex justify-between text-gray-600">
                    <span>Items total</span>
                    <div className="flex items-center gap-1.5 tabular-nums">
                      {totalMrp > subtotal && (
                        <span className="text-gray-400 line-through text-[11px]">₹{totalMrp}</span>
                      )}
                      <span className="font-bold text-gray-900">₹{subtotal}</span>
                    </div>
                  </div>
                  <div className="flex justify-between text-gray-600">
                    <span>
                      {deliveryType === 'RAPIDO_CITY' ? 'Delivery charge' : 'Courier shipping'}
                    </span>
                    <span className="font-bold tabular-nums">
                      {deliveryFee === 0 ? (
                        <span className="text-[#0C831F]">FREE</span>
                      ) : (
                        `₹${deliveryFee}`
                      )}
                    </span>
                  </div>
                  {riderTip > 0 && (
                    <div className="flex justify-between text-gray-600">
                      <span>Delivery partner tip</span>
                      <span className="font-bold text-[#0C831F] tabular-nums">₹{riderTip}</span>
                    </div>
                  )}
                  <div className="border-t border-gray-100 pt-2 flex justify-between items-center font-extrabold text-sm text-gray-950">
                    <span>Grand total</span>
                    <span className="tabular-nums">₹{grandTotal}</span>
                  </div>
                  <div className="pt-2 border-t border-gray-100 space-y-2.5">
                    {/* Share Cart on WhatsApp */}
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          const lines = cart.map((i) => `• ${i.product.name} x${i.quantity} (₹${i.product.sellingPrice * i.quantity})`).join('\n');
                          const msg = `My AyurSwift Cart:\n${lines}\nTotal: ₹${grandTotal}\nhttps://www.ayurswift.in`;
                          window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
                        }}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#FAF7F0] border border-[#E6DFD3] text-[#134E3A] text-[11px] font-bold hover:bg-[#F3EFE6] transition cursor-pointer"
                      >
                        <span>Share Cart on WhatsApp</span>
                      </button>
                    </div>

                    {/* Rider Tip */}
                    <div>
                      <div className="text-[11px] font-bold text-gray-700 mb-1">Tip your delivery partner</div>
                      <div className="flex gap-1.5">
                        {[0, 10, 20, 30].map((tip) => (
                          <button
                            key={tip}
                            type="button"
                            onClick={() => setRiderTip(tip)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                              riderTip === tip
                                ? 'bg-[#0C831F] text-white border-[#0C831F]'
                                : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                            }`}
                          >
                            {tip === 0 ? 'No tip' : `₹${tip}`}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Order Notes / Delivery Instructions */}
                    <div>
                      <div className="text-[11px] font-bold text-gray-700 mb-1">Delivery instructions</div>
                      <div className="flex flex-wrap gap-1 mb-1.5">
                        {['Call on arrival', 'Leave at security gate', "Don't ring bell"].map((chip) => (
                          <button
                            key={chip}
                            type="button"
                            onClick={() => setOrderNotes(chip)}
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border cursor-pointer ${
                              orderNotes === chip
                                ? 'bg-[#ECFDF5] border-[#10B981] text-[#047857]'
                                : 'bg-gray-50 border-gray-200 text-gray-600'
                            }`}
                          >
                            {chip}
                          </button>
                        ))}
                      </div>
                      <input
                        type="text"
                        value={orderNotes}
                        onChange={(e) => setOrderNotes(e.target.value)}
                        placeholder="Optional delivery note..."
                        className="w-full px-2.5 py-1.5 text-[11.5px] rounded-lg border border-gray-200 focus:outline-none focus:border-[#0C831F]"
                      />
                    </div>

                    {/* Future-Date Delivery Picker + Available Slots */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label className="block text-[10.5px] font-bold text-gray-600">
                          Schedule future date (optional)
                        </label>
                        {scheduledDate && (
                          <button
                            type="button"
                            onClick={() => setScheduledDate('')}
                            className="text-[10px] font-bold text-red-600 hover:underline cursor-pointer"
                          >
                            Clear date
                          </button>
                        )}
                      </div>
                      <input
                        type="date"
                        min={new Date().toISOString().slice(0, 10)}
                        value={scheduledDate}
                        onChange={(e) => setScheduledDate(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-[11px] rounded-lg border border-gray-200 focus:outline-none focus:border-[#0C831F]"
                      />
                      {scheduledDate && deliveryType === 'RAPIDO_CITY' && (
                        <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-2 space-y-1.5">
                          <div className="text-[10px] font-extrabold text-[#0F5132]">
                            ✓ Available Bhavnagar Slots on {scheduledDate}:
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            {(
                              [
                                { id: '09:00-10:00', label: '9:00 AM – 10:00 AM' },
                                { id: '10:00-11:00', label: '10:00 AM – 11:00 AM' },
                                { id: '18:00-19:00', label: '6:00 PM – 7:00 PM' },
                                { id: '19:00-20:00', label: '7:00 PM – 8:00 PM' },
                              ] as const
                            ).map((s) => {
                              const picked = selectedSlotId === s.id;
                              return (
                                <button
                                  key={s.id}
                                  type="button"
                                  onClick={() => setSelectedSlotId(s.id)}
                                  className={`px-2 py-1.5 rounded-lg text-[10px] font-extrabold border text-center transition-all cursor-pointer ${
                                    picked
                                      ? 'bg-[#0F5132] text-white border-[#0F5132]'
                                      : 'bg-white text-gray-800 border-emerald-200 hover:border-[#0F5132]'
                                  }`}
                                >
                                  {s.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="text-[10.5px] text-gray-500 pt-0.5">
                    {isGstActive
                      ? `Official GST Tax Invoice included (${
                          resolvedPinState && !resolvedPinState.isGujarat
                            ? `IGST • ${resolvedPinState.state}`
                            : 'CGST + SGST • Gujarat'
                        } included in MRP)`
                      : 'Official Retail Cash Memo included • Inclusive of all taxes'}
                  </div>
                </div>
              </div>
              </div>

              {/* STEP 3: Delivery Slot, Address + GPS Mini-Map, and Payment */}
              <div className={checkoutStep === 3 ? 'space-y-3' : 'hidden'}>
              {/* Delivery Mode Toggle */}
              <div
                ref={checkoutSectionRef}
                className="bg-white rounded-2xl border border-gray-200/90 p-3.5 space-y-2.5 shadow-2xs scroll-mt-3"
              >
                <div className="text-xs font-extrabold text-gray-900">Delivery mode</div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleDeliveryTypeChange('RAPIDO_CITY')}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      deliveryType === 'RAPIDO_CITY'
                        ? 'border-[#0C831F] bg-[#ECFDF3] ring-1 ring-[#0C831F]'
                        : 'border-gray-200 bg-white hover:bg-gray-50'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-gray-950">
                      <Clock className="w-3.5 h-3.5 text-[#0C831F]" />
                      <span>Bhavnagar Slots</span>
                    </div>
                    <div className="text-[10.5px] text-gray-600 mt-0.5">
                      Pick slot • {subtotal >= settings.cityFreeDeliveryAbove ? 'FREE' : `₹${settings.cityDeliveryFee}`} • Prepaid UPI
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDeliveryTypeChange('COURIER_OUTSIDE')}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      deliveryType === 'COURIER_OUTSIDE'
                        ? 'border-[#0C831F] bg-[#ECFDF3] ring-1 ring-[#0C831F]'
                        : 'border-gray-200 bg-white hover:bg-gray-50'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-gray-950">
                      <Package className="w-3.5 h-3.5 text-[#0C831F]" />
                      <span>All-India Courier</span>
                    </div>
                    <div className="text-[10.5px] text-gray-600 mt-0.5">
                      2–4 Days • ₹{settings.courierDeliveryFee} • UPI Only
                    </div>
                  </button>
                </div>

                {/* Scheduled Bhavnagar Delivery Slot Selector */}
                {deliveryType === 'RAPIDO_CITY' && (
                  <div className="pt-2.5 border-t border-gray-100 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-extrabold text-gray-900">
                        <CalendarDays className="w-3.5 h-3.5 text-[#0C831F]" />
                        <span>Choose Delivery Slot</span>
                      </div>
                      <span className="text-[10px] font-bold text-gray-500">
                        Current slot locked • Next open
                      </span>
                    </div>

                    {/* Today / Tomorrow Switcher */}
                    <div className="grid grid-cols-2 gap-1.5 bg-gray-100 p-1 rounded-xl">
                      <button
                        type="button"
                        disabled={!todayHasOpenSlots}
                        onClick={() => setSelectedSlotDay('TODAY')}
                        className={`py-1.5 px-2.5 rounded-lg text-[11px] font-extrabold transition-all flex items-center justify-center gap-1.5 ${
                          !todayHasOpenSlots
                            ? 'text-gray-400 cursor-not-allowed'
                            : selectedSlotDay === 'TODAY'
                            ? 'bg-white text-[#0C831F] shadow-2xs cursor-pointer'
                            : 'text-gray-600 hover:text-gray-900 cursor-pointer'
                        }`}
                      >
                        <span>Today{todayClock ? ` (${todayClock.shortDate})` : ''}</span>
                        {!todayHasOpenSlots && (
                          <span className="text-[9.5px] font-bold bg-gray-200 text-gray-500 px-1.5 py-0.5 rounded">
                            Closed
                          </span>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedSlotDay('TOMORROW')}
                        className={`py-1.5 px-2.5 rounded-lg text-[11px] font-extrabold transition-all cursor-pointer ${
                          selectedSlotDay === 'TOMORROW'
                            ? 'bg-white text-[#0C831F] shadow-2xs'
                            : 'text-gray-600 hover:text-gray-900'
                        }`}
                      >
                        Tomorrow{tomorrowDate ? ` (${tomorrowDate.shortDate})` : ''}
                      </button>
                    </div>

                    {/* 4 Delivery Time Slot Cards */}
                    <div
                      className="grid grid-cols-2 gap-2"
                      role="radiogroup"
                      aria-label="Bhavnagar delivery time slots"
                    >
                      {daySlots.map((opt) => {
                        const isSelected =
                          opt.isSelectable && activeSlotOption?.slot.id === opt.slot.id;
                        return (
                          <button
                            key={`${opt.dayType}-${opt.slot.id}`}
                            type="button"
                            role="radio"
                            aria-checked={isSelected}
                            disabled={!opt.isSelectable}
                            onClick={() => setSelectedSlotId(opt.slot.id)}
                            className={`p-2.5 rounded-xl border text-left transition-all ${
                              !opt.isSelectable
                                ? 'bg-gray-50 border-gray-200/80 text-gray-400 cursor-not-allowed opacity-75'
                                : isSelected
                                ? 'bg-[#ECFDF3] border-[#0C831F] ring-1 ring-[#0C831F] text-gray-950 cursor-pointer shadow-2xs'
                                : 'bg-white border-gray-200 hover:border-[#0C831F]/60 hover:bg-emerald-50/30 text-gray-900 cursor-pointer'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span
                                className={`text-[10px] font-extrabold uppercase tracking-wide ${
                                  !opt.isSelectable
                                    ? 'text-gray-400'
                                    : isSelected
                                    ? 'text-[#0C831F]'
                                    : 'text-gray-500'
                                }`}
                              >
                                {opt.slot.period}
                              </span>
                              {isSelected ? (
                                <CheckCircle2 className="w-3.5 h-3.5 text-[#0C831F] shrink-0" />
                              ) : opt.isNextAvailable ? (
                                <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-emerald-100 text-[#0A5C16]">
                                  Next
                                </span>
                              ) : opt.status === 'IN_PROGRESS' ? (
                                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                                  Active • Closed
                                </span>
                              ) : opt.status === 'PASSED' ? (
                                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-gray-200 text-gray-600">
                                  Passed
                                </span>
                              ) : null}
                            </div>
                            <div
                              className={`text-xs font-extrabold mt-1 tabular-nums ${
                                !opt.isSelectable ? 'line-through text-gray-400' : ''
                              }`}
                            >
                              {opt.slot.label}
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <p className="text-[10.5px] text-gray-500 leading-snug">
                      Complete UPI payment before your chosen slot starts to confirm delivery. If unpaid when a slot starts, your order automatically moves to the next open slot.
                    </p>
                  </div>
                )}
              </div>

              {/* Delivery Details Form */}
              <div className="bg-white rounded-2xl border border-gray-200/90 p-3.5 space-y-2.5 shadow-2xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-gray-900">
                    <MapPin className="w-3.5 h-3.5 text-[#0C831F]" />
                    <span>Delivery address</span>
                  </div>
                  {hasSavedProfile && (
                    <span className="text-[10px] font-bold text-[#0C831F] bg-[#ECFDF3] px-2 py-0.5 rounded-full">
                      Saved address loaded
                    </span>
                  )}
                </div>

                {/* Live GPS Pin + Mini-Map Preview */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={gpsLoading}
                      onClick={handlePinCurrentLocation}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#ECF4F1] border border-[#C7DED5] text-[#134E3A] text-[11px] font-extrabold hover:bg-[#DCECE6] transition cursor-pointer"
                    >
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      <span>{gpsLoading ? 'Pinning GPS...' : pinnedCoords ? 'Re-Pin Exact GPS Location' : 'Pin My Exact GPS Location'}</span>
                    </button>
                    {gpsStatus && (
                      <span className="text-[10.5px] font-semibold text-gray-600">{gpsStatus}</span>
                    )}
                  </div>
                  {pinnedCoords && (
                    <div className="rounded-xl overflow-hidden border border-[#BBF7D0] bg-[#F8FAF9]">
                      <iframe
                        title="Pinned delivery location map"
                        src={`https://www.openstreetmap.org/export/embed.html?bbox=${pinnedCoords.lng - 0.004},${pinnedCoords.lat - 0.003},${pinnedCoords.lng + 0.004},${pinnedCoords.lat + 0.003}&layer=mapnik&marker=${pinnedCoords.lat},${pinnedCoords.lng}`}
                        className="w-full h-32 border-0"
                        loading="lazy"
                      />
                      <div className="px-2.5 py-1.5 flex items-center justify-between text-[10.5px] bg-[#ECFDF5] text-[#065F46] font-bold">
                        <span>Pinned: {pinnedCoords.lat}, {pinnedCoords.lng}</span>
                        <a
                          href={`https://maps.google.com/?q=${pinnedCoords.lat},${pinnedCoords.lng}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="underline"
                        >
                          Open in Maps
                        </a>
                      </div>
                    </div>
                  )}
                </div>

                {/* 1-Tap Saved Addresses Book (Home / Work / Other) */}
                {savedAddresses.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                      Tap a Saved Address
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {savedAddresses.map((addr) => {
                        const isActive =
                          addr.deliveryAddress.trim().toLowerCase() ===
                            deliveryAddress.trim().toLowerCase() &&
                          addr.pincode.trim() === pincode.trim();
                        return (
                          <div
                            key={addr.id}
                            className={`inline-flex items-center gap-1 rounded-xl border px-2 py-1 text-[11px] font-bold transition-colors ${
                              isActive
                                ? 'bg-[#ECFDF3] border-[#0C831F] text-[#0A5C16]'
                                : 'bg-gray-50 border-gray-200 text-gray-700 hover:border-[#0C831F]/60'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setAddressLabel(addr.label);
                                setCustomerName(addr.customerName);
                                setCustomerPhone(addr.customerPhone);
                                setDeliveryAddress(addr.deliveryAddress);
                                setLandmark(addr.landmark);
                                setCity(addr.city);
                                setPincode(addr.pincode);
                                setHasSavedProfile(true);
                              }}
                              className="cursor-pointer text-left truncate max-w-[170px]"
                              title={`${addr.label}: ${addr.deliveryAddress}, ${addr.city} ${addr.pincode}`}
                            >
                              {addr.label} • {addr.pincode}
                            </button>
                            <button
                              type="button"
                              aria-label={`Remove saved ${addr.label} address`}
                              onClick={() => {
                                const next = savedAddresses.filter((a) => a.id !== addr.id);
                                setSavedAddresses(next);
                                try {
                                  localStorage.setItem(
                                    'ayurswift_saved_addresses_v1',
                                    JSON.stringify(next)
                                  );
                                } catch {}
                              }}
                              className="text-gray-400 hover:text-red-500 cursor-pointer ml-0.5"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Save Label Selector */}
                <div className="flex items-center gap-1.5 text-[10.5px]">
                  <span className="font-bold text-gray-500">Save as:</span>
                  {(['Home', 'Work', 'Other'] as const).map((lbl) => (
                    <button
                      key={lbl}
                      type="button"
                      onClick={() => setAddressLabel(lbl)}
                      className={`px-2 py-0.5 rounded-lg border font-bold cursor-pointer transition-colors ${
                        addressLabel === lbl
                          ? 'bg-[#1B2A21] text-white border-[#1B2A21]'
                          : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label
                      htmlFor="checkout-name"
                      className="block text-[10.5px] font-bold text-gray-600 mb-1"
                    >
                      Full name *
                    </label>
                    <input
                      id="checkout-name"
                      name="name"
                      type="text"
                      autoComplete="name"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Full name"
                      required
                      className="w-full px-3 py-2 text-xs bg-gray-50 border border-gray-200 rounded-xl text-gray-900 placeholder:text-gray-400 focus:bg-white focus:border-[#0C831F] focus:ring-2 focus:ring-[#0C831F]/15"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="checkout-phone"
                      className="block text-[10.5px] font-bold text-gray-600 mb-1"
                    >
                      10-digit mobile *
                    </label>
                    <input
                      id="checkout-phone"
                      name="tel"
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="10-digit mobile number"
                      maxLength={16}
                      required
                      className="w-full px-3 py-2 text-xs bg-gray-50 border border-gray-200 rounded-xl text-gray-900 placeholder:text-gray-400 focus:bg-white focus:border-[#0C831F] focus:ring-2 focus:ring-[#0C831F]/15"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="checkout-address"
                    className="block text-[10.5px] font-bold text-gray-600 mb-1"
                  >
                    Street address &amp; locality *
                  </label>
                  <textarea
                    id="checkout-address"
                    name="street-address"
                    autoComplete="street-address"
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="House / Flat no., Building, Street, Locality"
                    rows={2}
                    required
                    className="w-full px-3 py-2 text-xs bg-gray-50 border border-gray-200 rounded-xl text-gray-900 placeholder:text-gray-400 focus:bg-white focus:border-[#0C831F] focus:ring-2 focus:ring-[#0C831F]/15 resize-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="checkout-landmark"
                    className="block text-[10.5px] font-bold text-gray-600 mb-1"
                  >
                    Nearby landmark (optional)
                  </label>
                  <input
                    id="checkout-landmark"
                    name="address-line2"
                    type="text"
                    autoComplete="address-line2"
                    value={landmark}
                    onChange={(e) => setLandmark(e.target.value)}
                    placeholder="Opposite temple, near circle, etc."
                    className="w-full px-3 py-2 text-xs bg-gray-50 border border-gray-200 rounded-xl text-gray-900 placeholder:text-gray-400 focus:bg-white focus:border-[#0C831F] focus:ring-2 focus:ring-[#0C831F]/15"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label
                      htmlFor="checkout-city"
                      className="block text-[10.5px] font-bold text-gray-600 mb-1"
                    >
                      City *
                    </label>
                    <input
                      id="checkout-city"
                      name="address-level2"
                      type="text"
                      autoComplete="address-level2"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="City"
                      required
                      className="w-full px-3 py-2 text-xs bg-gray-50 border border-gray-200 rounded-xl text-gray-900 placeholder:text-gray-400 focus:bg-white focus:border-[#0C831F] focus:ring-2 focus:ring-[#0C831F]/15"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="checkout-pincode"
                      className="block text-[10.5px] font-bold text-gray-600 mb-1"
                    >
                      6-digit pincode *
                    </label>
                    <input
                      id="checkout-pincode"
                      name="postal-code"
                      type="text"
                      inputMode="numeric"
                      autoComplete="postal-code"
                      value={pincode}
                      onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="364001"
                      maxLength={6}
                      required
                      className="w-full px-3 py-2 text-xs bg-gray-50 border border-gray-200 rounded-xl text-gray-900 placeholder:text-gray-400 focus:bg-white focus:border-[#0C831F] focus:ring-2 focus:ring-[#0C831F]/15 font-mono"
                    />
                  </div>
                </div>

                {deliveryType === 'RAPIDO_CITY' &&
                  cleanPinDigits.length === 6 &&
                  !cleanPinDigits.startsWith('364') && (
                    <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] flex items-center justify-between gap-2">
                      <span>
                        PIN <strong>{cleanPinDigits}</strong> is outside Bhavnagar city slots.
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeliveryTypeChange('COURIER_OUTSIDE')}
                        className="px-2.5 py-1 rounded-lg bg-[#0C831F] text-white font-extrabold text-[10.5px] shrink-0 cursor-pointer"
                      >
                        Switch to Courier
                      </button>
                    </div>
                  )}

                {resolvedPinState && (
                  <div className="flex items-center justify-between text-[10.5px] text-gray-600 px-1">
                    <span>
                      Place of Supply:{' '}
                      <strong className="text-gray-900">
                        {resolvedPinState.state} (State Code {resolvedPinState.stateCode})
                      </strong>
                    </span>
                    {isGstActive && (
                      <span className="font-bold text-[#0C831F]">
                        {resolvedPinState.isGujarat ? 'CGST + SGST' : 'Inter-State IGST'}
                      </span>
                    )}
                  </div>
                )}

                {isOutsideGujaratBlocked && (
                  <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] space-y-1.5">
                    <div className="font-bold">
                      Outside-Gujarat courier is currently paused ({resolvedPinState?.state}).
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span>Gujarat PINs (36xxxx–39xxxx) are open, or inquire on WhatsApp:</span>
                      <a
                        href={`https://wa.me/${settings.merchantWhatsApp.replace(/\D/g, '')}?text=${encodeURIComponent(
                          `Hi AyurSwift! I want to inquire about courier delivery to PIN ${cleanPinDigits} (${resolvedPinState?.state || 'India'}).`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#25D366] text-white font-extrabold text-[10.5px] shrink-0"
                      >
                        <MessageCircle className="w-3 h-3" />
                        <span>WhatsApp</span>
                      </a>
                    </div>
                  </div>
                )}
              </div>

              {/* Payment Method Card — Clean Direct UPI */}
              <div className="bg-white rounded-2xl border border-gray-200/90 p-3.5 space-y-2.5 shadow-2xs">
                <div className="text-xs font-extrabold text-gray-900">Payment method</div>

                <div className="p-3 rounded-xl border border-[#0C831F] bg-[#ECFDF3]/70 flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[#0C831F] text-white flex items-center justify-center shrink-0">
                    <Smartphone className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-gray-950">
                      UPI (GPay, PhonePe, Paytm &amp; BHIM)
                    </div>
                    <p className="text-[11px] text-gray-700 mt-0.5 leading-snug">
                      Scan the UPI QR or tap to pay directly in your UPI app on the next step.
                    </p>
                  </div>
                </div>

                {/* Hidden anti-bot honeypot field */}
                <input
                  type="text"
                  name="website"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden="true"
                  className="hidden"
                />
              </div>
              </div>
            </form>
          )}
        </div>

        {/* Sticky Bottom Proceed Bar */}
        {cart.length > 0 && (
          <div className="p-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom,0px))] bg-white border-t border-gray-200 shrink-0 shadow-[0_-8px_24px_rgba(15,23,42,0.06)] space-y-2">
            {formError && (
              <div
                role="alert"
                className="p-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-bold flex items-center gap-2"
              >
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{formError}</span>
              </div>
            )}
            {amountToMinOrder > 0 ? (
              <button
                type="button"
                onClick={() => {
                  if (upsellSectionRef.current) {
                    upsellSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  } else {
                    onClose();
                  }
                }}
                className="w-full bg-[#1B2A21] hover:bg-[#0C831F] text-white rounded-2xl px-4 py-3 flex items-center justify-between transition-all shadow-lg active:scale-[0.98] cursor-pointer"
              >
                <div className="text-left leading-tight">
                  <div className="text-sm sm:text-base font-extrabold tabular-nums">
                    ₹{subtotal} <span className="text-xs font-semibold text-amber-300">/ ₹{minOrderValue} min</span>
                  </div>
                  <div className="text-[10px] font-semibold text-emerald-100 uppercase tracking-wider">
                    Add ₹{amountToMinOrder} more to place order
                  </div>
                </div>
                <div className="flex items-center gap-1.5 font-extrabold text-xs sm:text-sm bg-white/15 px-3 py-1.5 rounded-xl shrink-0">
                  <span>+ Add Items</span>
                </div>
              </button>
            ) : checkoutStep < 3 ? (
              <div className="flex items-stretch gap-2">
                {checkoutStep > 1 && (
                  <button
                    type="button"
                    onClick={() => setCheckoutStep((prev) => (prev === 3 ? 2 : 1))}
                    className="h-11 px-3.5 rounded-xl border border-gray-300 bg-white text-gray-800 font-extrabold text-xs hover:bg-gray-50 transition cursor-pointer shrink-0 flex items-center justify-center"
                  >
                    ← Back
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setCheckoutStep((prev) => (prev === 1 ? 2 : 3))}
                  className="flex-1 h-11 bg-[#134E3A] hover:bg-[#0D3A2B] text-white rounded-xl px-3.5 flex items-center justify-between transition-all shadow-md shadow-[#134E3A]/20 active:scale-[0.98] cursor-pointer"
                >
                  <div className="text-left leading-none">
                    <div className="text-sm font-extrabold tabular-nums">₹{grandTotal}</div>
                    <div className="text-[9px] font-semibold text-emerald-100 uppercase tracking-wider mt-0.5">
                      STEP {checkoutStep} OF 3
                    </div>
                  </div>
                  <div className="flex items-center gap-1 font-extrabold text-xs sm:text-sm">
                    <span>{checkoutStep === 1 ? 'Next: Bill & Offers' : 'Next: Address & Pay'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </button>
              </div>
            ) : (
              <>
                <div className="flex items-stretch gap-2">
                  <button
                    type="button"
                    onClick={() => setCheckoutStep(2)}
                    className="h-11 px-3.5 rounded-xl border border-gray-300 bg-white text-gray-800 font-extrabold text-xs hover:bg-gray-50 transition cursor-pointer shrink-0 flex items-center justify-center"
                  >
                    ← Back
                  </button>
                  <button
                    type="submit"
                    form="ayurswift-checkout-form"
                    disabled={isSubmitting}
                    className="flex-1 h-11 bg-[#134E3A] hover:bg-[#0D3A2B] disabled:opacity-60 text-white rounded-xl px-3.5 flex items-center justify-between transition-all shadow-md shadow-[#134E3A]/20 active:scale-[0.98] cursor-pointer"
                  >
                    <div className="text-left leading-none">
                      <div className="text-sm font-extrabold tabular-nums">₹{grandTotal}</div>
                      <div className="text-[9px] font-semibold text-emerald-100 uppercase tracking-wider mt-0.5">
                        PAY VIA {paymentMethod}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 font-extrabold text-xs sm:text-sm">
                      <span>{isSubmitting ? 'Confirming...' : 'Place Order'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </div>
                  </button>
                </div>
                <p className="text-[10px] text-center text-gray-500">
                  By placing your order, you agree to our{' '}
                  <Link href="/privacy" prefetch={false} className="text-[#0C831F] font-semibold hover:underline">
                    Privacy Policy
                  </Link>{' '}
                  &amp;{' '}
                  <Link href="/terms" prefetch={false} className="text-[#0C831F] font-semibold hover:underline">
                    Terms
                  </Link>
                  .
                </p>
              </>
            )}
          </div>
        )}
        <ScratchCardModal
          card={activeScratchCard}
          phone={customerPhone}
          onClose={() => setActiveScratchCard(null)}
          onRevealed={(updatedCard, newCoinsBalance) => {
            setLoyaltyState((prev) => {
              if (!prev) return prev;
              const nextCoupons =
                updatedCard.type === 'VIP_COUPON' && updatedCard.couponCode && updatedCard.couponAmount
                  ? [
                      {
                        code: updatedCard.couponCode,
                        amount: updatedCard.couponAmount,
                        minOrderValue: 149,
                        used: false,
                        createdAt: updatedCard.createdAt,
                      },
                      ...prev.activeCoupons.filter((c) => c.code !== updatedCard.couponCode),
                    ]
                  : prev.activeCoupons;
              return {
                ...prev,
                coinsBalance: newCoinsBalance,
                coinsValueRs: Math.floor(newCoinsBalance / 100),
                unscratchedCards: prev.unscratchedCards.filter((c) => c.id !== updatedCard.id),
                activeCoupons: nextCoupons,
              };
            });
          }}
          onApplyCoupon={(code) => {
            setCouponInput(code);
            setAppliedCouponCode(code);
          }}
        />
      </div>
    </div>
  );
}
