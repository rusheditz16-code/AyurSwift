'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Sparkles,
  X,
  Send,
  Plus,
  Check,
  ArrowRight,
  Loader2,
  Leaf,
  Mic,
  MicOff,
  Stethoscope,
  Camera,
  Volume2,
  VolumeX,
  ShieldAlert,
  Sun,
  Moon,
  Clock,
} from 'lucide-react';
import { Product } from '@/types';
import { isVerifiedProductImageUrl } from '@/lib/storeConfig';

type ConciergeLanguage = 'gu' | 'hi' | 'en';
type RoutineTiming = 'Morning' | 'Night' | 'As needed';

interface ConciergeRecommendation {
  productId: string;
  reason: string;
  usageTip: string;
  timing?: RoutineTiming;
}

interface ConciergeRoutine {
  morning?: string;
  night?: string;
}

interface ConciergeResult {
  mode: 'ai' | 'smart_fallback';
  language?: ConciergeLanguage;
  understoodSymptom: string;
  summary: string;
  safetyAlert?: string;
  followUpChips?: string[];
  routine?: ConciergeRoutine;
  ayurvedicTips: string[];
  recommendations: ConciergeRecommendation[];
}

interface AyurConciergeDrawerProps {
  products: Product[];
  cartQuantityById: Map<string, number>;
  hasFloatingCartBar: boolean;
  pillClassName?: string;
  onAddProducts: (items: Product[]) => void;
  onViewDetails: (product: Product) => void;
}

const CONCIERGE_PROMPTS = [
  { label: '🤧 Khansi & Gala Kharab', query: 'Khansi aur gala kharab hai' },
  { label: '🔥 Acidity & Gas', query: 'Pet me gas aur acidity hai' },
  { label: '🦴 Joint & Back Pain', query: 'Ghutne aur kamar me dard hai' },
  { label: '✨ Glowing Skin & Pimples', query: 'Chehre par pimples aur glowing skin chahiye' },
  { label: '💆 Hair Fall & Dandruff', query: 'Baal jhad rahe hain aur dandruff hai' },
  { label: '⚡ Weakness & Low Energy', query: 'Kamjori lagti hai aur energy chahiye' },
];

type BrowserSpeechRecognition = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript?: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
};

async function compressImageToBase64(
  file: File
): Promise<{ base64: string; mimeType: string; previewUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read photo'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image format'));
      img.onload = () => {
        const maxWidth = 1024;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
        const base64 = dataUrl.split(',')[1] || '';
        resolve({ base64, mimeType: 'image/jpeg', previewUrl: dataUrl });
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export function AyurConciergeDrawer({
  products,
  cartQuantityById,
  hasFloatingCartBar,
  pillClassName,
  onAddProducts,
  onViewDetails,
}: AyurConciergeDrawerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [inputQuery, setInputQuery] = useState('');
  const [activeQuery, setActiveQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const [scanPreview, setScanPreview] = useState<string | null>(null);
  const [result, setResult] = useState<ConciergeResult | null>(null);
  const [dragY, setDragY] = useState(0);
  const [showFirstVisitHint, setShowFirstVisitHint] = useState(false);
  const dragStartRef = useRef<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stopSpeaking = useCallback(() => {
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // Ignore speech synthesis errors
    }
    setIsSpeaking(false);
  }, []);

  useEffect(() => {
    let showTimer: ReturnType<typeof setTimeout> | undefined;
    let hideTimer: ReturnType<typeof setTimeout> | undefined;
    try {
      if (!window.localStorage.getItem('ayurswift_ai_hint_seen_v1')) {
        showTimer = setTimeout(() => {
          setShowFirstVisitHint(true);
          hideTimer = setTimeout(() => {
            setShowFirstVisitHint(false);
          }, 12000);
        }, 1200);
      }
    } catch {
      // Ignore storage errors
    }
    return () => {
      if (showTimer) clearTimeout(showTimer);
      if (hideTimer) clearTimeout(hideTimer);
      stopSpeaking();
    };
  }, [stopSpeaking]);

  const closeDrawer = useCallback(() => {
    stopSpeaking();
    setIsOpen(false);
  }, [stopSpeaking]);

  const dismissFirstVisitHint = useCallback(() => {
    setShowFirstVisitHint(false);
    try {
      window.localStorage.setItem('ayurswift_ai_hint_seen_v1', '1');
    } catch {
      // Ignore storage errors
    }
  }, []);

  const openConcierge = useCallback(() => {
    dismissFirstVisitHint();
    setIsOpen(true);
  }, [dismissFirstVisitHint]);

  const productById = useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products]
  );

  const runConcierge = useCallback(
    async (
      q: string,
      imagePayload?: { base64: string; mimeType: string; previewUrl?: string }
    ) => {
      const trimmed = q.trim();
      if (!imagePayload && trimmed.length < 2) return;
      stopSpeaking();
      setVoiceError('');
      setActiveQuery(trimmed || 'Scanned Photo');
      if (imagePayload?.previewUrl) {
        setScanPreview(imagePayload.previewUrl);
      } else {
        setScanPreview(null);
      }
      setLoading(true);
      if (abortRef.current) abortRef.current.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const res = await fetch('/api/ai/concierge', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            query: trimmed,
            ...(imagePayload
              ? { imageBase64: imagePayload.base64, imageMimeType: imagePayload.mimeType }
              : {}),
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as ConciergeResult;
          setResult(data);
        } else if (res.status === 429) {
          setVoiceError('Too many requests right now. Please wait a minute and try again.');
        }
      } catch {
        // Ignore abort / transient errors
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    },
    [stopSpeaking]
  );

  const handlePhotoUpload = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      setVoiceError('');
      try {
        const compressed = await compressImageToBase64(file);
        void runConcierge(inputQuery, compressed);
      } catch {
        setVoiceError('Could not read that photo. Please try a clearer image.');
      }
    },
    [inputQuery, runConcierge]
  );

  const handleSpeakResult = useCallback(() => {
    if (!result) return;
    if (isSpeaking) {
      stopSpeaking();
      return;
    }
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setVoiceError('Voice read-aloud is not supported on this browser.');
      return;
    }

    try {
      window.speechSynthesis.cancel();
      const textParts = [
        result.safetyAlert ? result.safetyAlert : '',
        result.summary,
        ...result.ayurvedicTips.slice(0, 3),
      ].filter(Boolean);
      const utterance = new SpeechSynthesisUtterance(textParts.join('. '));
      const langCode =
        result.language === 'gu' ? 'gu-IN' : result.language === 'hi' ? 'hi-IN' : 'en-IN';
      utterance.lang = langCode;
      utterance.rate = 0.96;
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);
      setIsSpeaking(true);
      window.speechSynthesis.speak(utterance);
    } catch {
      setIsSpeaking(false);
    }
  }, [isSpeaking, result, stopSpeaking]);

  const handleVoiceToggle = useCallback(() => {
    setVoiceError('');
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setVoiceError('Voice input is not supported on this browser. Please type your symptom.');
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = 'en-IN';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (event) => {
        const spoken = event.results?.[0]?.[0]?.transcript?.trim() || '';
        if (spoken) {
          setInputQuery(spoken);
          void runConcierge(spoken);
        }
      };
      rec.onerror = () => {
        setIsListening(false);
        setVoiceError('Could not hear clearly. Tap the mic and try speaking again.');
      };
      rec.onend = () => {
        setIsListening(false);
      };
      recognitionRef.current = rec;
      setIsListening(true);
      rec.start();
    } catch {
      setIsListening(false);
      setVoiceError('Please allow microphone permission to speak your symptom.');
    }
  }, [isListening, runConcierge]);

  const matchedItems = useMemo(() => {
    if (!result) return [];
    return result.recommendations
      .map((rec) => {
        const product = productById.get(rec.productId);
        return product
          ? {
              product,
              reason: rec.reason,
              usageTip: rec.usageTip,
              timing: rec.timing || 'As needed',
            }
          : null;
      })
      .filter(
        (
          x
        ): x is {
          product: Product;
          reason: string;
          usageTip: string;
          timing: RoutineTiming;
        } => Boolean(x)
      );
  }, [result, productById]);

  const routineProducts = useMemo(() => matchedItems.map((m) => m.product), [matchedItems]);
  const routineTotal = routineProducts.reduce((s, p) => s + p.sellingPrice, 0);
  const routineMrp = routineProducts.reduce((s, p) => s + Math.max(p.mrp, p.sellingPrice), 0);
  const routineSavings = Math.max(0, routineMrp - routineTotal);
  const allInCart =
    routineProducts.length > 0 &&
    routineProducts.every((p) => (cartQuantityById.get(p.id) ?? 0) > 0);

  const handleSheetTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1) return;
    dragStartRef.current = e.touches[0].clientY;
  };
  const handleSheetTouchMove = (e: React.TouchEvent) => {
    if (dragStartRef.current === null) return;
    const delta = e.touches[0].clientY - dragStartRef.current;
    if (delta > 0) setDragY(Math.min(220, delta));
  };
  const handleSheetTouchEnd = () => {
    if (dragY > 85) closeDrawer();
    dragStartRef.current = null;
    setDragY(0);
  };

  return (
    <>
      {/* Hidden Photo Scanner Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handlePhotoUpload}
        className="hidden"
        aria-label="Scan bottle or handwritten list"
      />

      {/* Sleek Floating Ayur AI Pill + First-Time Guided Tooltip */}
      {!isOpen && (
        <div
          className={`fixed right-3 sm:right-5 z-40 flex flex-col items-end gap-2 ${
            hasFloatingCartBar ? 'bottom-[138px] md:bottom-6' : 'bottom-[74px] md:bottom-6'
          }`}
        >
          {showFirstVisitHint && (
            <div className="relative flex items-center gap-2 max-w-[250px] rounded-2xl bg-[#0B2E1E] text-[#FAF8F4] border border-[#D4AF37]/70 px-3 py-2 shadow-[0_12px_28px_rgba(11,46,30,0.42)] animate-in fade-in slide-in-from-bottom-2 duration-300">
              <button
                type="button"
                onClick={openConcierge}
                className="flex items-center gap-1.5 text-left text-[11px] font-bold leading-snug cursor-pointer"
              >
                <Mic className="w-3.5 h-3.5 text-[#F5DFA8] shrink-0" aria-hidden="true" />
                <span>Not sure what to buy? Speak or scan a photo</span>
              </button>
              <button
                type="button"
                onClick={dismissFirstVisitHint}
                aria-label="Dismiss AI hint"
                className="shrink-0 w-5 h-5 rounded-full inline-flex items-center justify-center text-[#D4AF37]/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-3 h-3" aria-hidden="true" />
              </button>
              <span
                aria-hidden="true"
                className="absolute -bottom-1.5 right-6 w-3 h-3 rotate-45 bg-[#0B2E1E] border-r border-b border-[#D4AF37]/70"
              />
            </div>
          )}

          <button
            type="button"
            onClick={openConcierge}
            aria-label="Open AyurSwift AI"
            className={`relative inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full border shadow-[0_10px_28px_rgba(11,46,30,0.32)] hover:scale-[1.03] active:scale-95 transition-all cursor-pointer ${
              pillClassName ||
              'bg-gradient-to-r from-[#0B2E1E] via-[#134E3A] to-[#0F5132] text-[#FAF8F4] border-[#C9A25B]/60'
            }`}
          >
            {showFirstVisitHint && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -inset-1 rounded-full border border-[#D4AF37]/75 animate-ping opacity-60"
              />
            )}
            <Sparkles className="w-4 h-4 text-[#F5DFA8] shrink-0" />
            <span className="text-xs font-extrabold tracking-tight">Ask Ayur AI</span>
          </button>
        </div>
      )}

      {/* Thumb-Swipeable Bottom Sheet */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[2px]">
          <button
            type="button"
            aria-label="Close concierge backdrop"
            onClick={closeDrawer}
            className="absolute inset-0 cursor-default"
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-label="AyurSwift AI Pharmacist"
            style={{ transform: dragY > 0 ? `translateY(${dragY}px)` : undefined }}
            className="relative z-10 w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-[#FAF8F4] border border-[#E2D6C3] shadow-2xl overflow-hidden transition-transform duration-150"
          >
            {/* Mobile Drag Handle */}
            <div
              onTouchStart={handleSheetTouchStart}
              onTouchMove={handleSheetTouchMove}
              onTouchEnd={handleSheetTouchEnd}
              className="pt-2.5 pb-1.5 flex justify-center cursor-grab active:cursor-grabbing bg-gradient-to-r from-[#0B2E1E] via-[#134E3A] to-[#1C6B4F]"
            >
              <span className="w-10 h-1 rounded-full bg-white/35" />
            </div>

            {/* Header */}
            <div className="px-4 pb-3.5 pt-1 bg-gradient-to-r from-[#0B2E1E] via-[#134E3A] to-[#1C6B4F] text-white flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#F5DFA8]">
                  <Sparkles className="w-3 h-3" />
                  <span>AyurSwift AI Pharmacist</span>
                </div>
                <h2 className="text-base sm:text-lg font-black tracking-tight leading-tight">
                  Speak, type, or scan a bottle
                </h2>
              </div>
              <button
                type="button"
                onClick={closeDrawer}
                className="p-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-4 space-y-3.5 max-h-[72vh] overflow-y-auto">
              {/* Input + Photo Scanner + Voice Mic + Send */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void runConcierge(inputQuery);
                }}
                className="relative flex items-center gap-1.5"
              >
                <input
                  type="text"
                  value={inputQuery}
                  onChange={(e) => setInputQuery(e.target.value)}
                  placeholder='Gujarati, Hindi or English: "khansi", "pet ma gas"...'
                  className="flex-1 min-w-0 pl-3.5 pr-3 py-2.5 rounded-2xl bg-white border border-[#DDD1BE] text-sm font-semibold text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#0F5132]/30"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={loading}
                  aria-label="Scan empty bottle or handwritten list"
                  title="Scan bottle or handwritten list"
                  className="shrink-0 inline-flex items-center justify-center w-10 h-10 rounded-2xl border bg-white border-[#DDD1BE] text-[#0F5132] hover:bg-[#ECF4F1] disabled:opacity-50 transition-all cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleVoiceToggle}
                  aria-label={isListening ? 'Stop voice input' : 'Speak your symptom'}
                  className={`shrink-0 inline-flex items-center justify-center w-10 h-10 rounded-2xl border transition-all cursor-pointer ${
                    isListening
                      ? 'bg-red-600 text-white border-red-600 animate-pulse'
                      : 'bg-white border-[#DDD1BE] text-[#0F5132] hover:bg-[#ECF4F1]'
                  }`}
                >
                  {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                </button>
                <button
                  type="submit"
                  disabled={loading || inputQuery.trim().length < 2}
                  aria-label="Ask Ayur AI"
                  className="shrink-0 inline-flex items-center justify-center w-10 h-10 rounded-2xl bg-[#0F5132] hover:bg-[#0A3A23] disabled:opacity-50 text-white cursor-pointer transition-colors"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                </button>
              </form>

              {isListening && (
                <div className="text-[11px] font-bold text-red-600 flex items-center gap-1.5 px-1">
                  <span className="w-2 h-2 rounded-full bg-red-600 animate-ping" />
                  <span>Listening… speak in Gujarati, Hindi, or English</span>
                </div>
              )}

              {voiceError && (
                <div className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-1.5">
                  {voiceError}
                </div>
              )}

              {/* Symptom Options Grid */}
              <div className="space-y-1.5">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-gray-500">
                  {result ? 'Or check another symptom' : 'Quick symptoms • or tap 📷 to scan a bottle'}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {CONCIERGE_PROMPTS.map((item) => {
                    const selected = activeQuery === item.query;
                    return (
                      <button
                        key={item.query}
                        type="button"
                        onClick={() => {
                          setInputQuery(item.query);
                          void runConcierge(item.query);
                        }}
                        className={`px-2.5 py-1.5 rounded-full text-[11px] font-bold border transition-all cursor-pointer ${
                          selected
                            ? 'bg-[#0F5132] text-white border-[#0F5132]'
                            : 'bg-white border-[#E2D6C3] text-gray-800 hover:border-[#0F5132]/50'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Loading State (with optional scanned photo preview) */}
              {loading && (
                <div className="rounded-2xl border border-[#DFD3BE] bg-white p-3.5 flex items-center gap-3 text-xs font-bold text-[#0F5132]">
                  {scanPreview ? (
                    <img
                      src={scanPreview}
                      alt="Scanning photo"
                      className="w-11 h-11 rounded-xl object-cover border border-[#E6DFD3] shrink-0"
                    />
                  ) : (
                    <Loader2 className="w-4 h-4 animate-spin shrink-0 text-[#B88A44]" />
                  )}
                  <span>
                    {scanPreview
                      ? 'Reading your photo & matching exact in-stock AyurSwift remedies…'
                      : 'Analyzing with Senior Ayurvedic Pharmacist accuracy…'}
                  </span>
                </div>
              )}

              {/* AI Analysis + Safety Shield + Follow-Ups + Routine + Tips */}
              {!loading && result && (
                <div className="space-y-3">
                  {/* Medical Safety Shield Banner */}
                  {result.safetyAlert && (
                    <div className="rounded-2xl bg-red-50 border border-red-200 p-3 flex items-start gap-2.5 text-red-900">
                      <ShieldAlert className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                      <div className="space-y-0.5">
                        <div className="text-[10.5px] font-black uppercase tracking-wider text-red-700">
                          Medical Safety Shield
                        </div>
                        <p className="text-xs font-bold leading-snug">{result.safetyAlert}</p>
                      </div>
                    </div>
                  )}

                  {/* Pharmacist Summary Card + Voice Read-Aloud */}
                  <div className="rounded-2xl bg-[#ECF4F1] border border-[#CBE4D2] p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-[#0F5132] min-w-0">
                        <Stethoscope className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{result.understoodSymptom}</span>
                      </div>
                      <button
                        type="button"
                        onClick={handleSpeakResult}
                        className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-extrabold border transition-colors cursor-pointer ${
                          isSpeaking
                            ? 'bg-[#0F5132] text-white border-[#0F5132]'
                            : 'bg-white text-[#0F5132] border-[#CBE4D2] hover:bg-[#0F5132]/10'
                        }`}
                      >
                        {isSpeaking ? (
                          <>
                            <VolumeX className="w-3 h-3" />
                            <span>Stop</span>
                          </>
                        ) : (
                          <>
                            <Volume2 className="w-3 h-3" />
                            <span>Listen</span>
                          </>
                        )}
                      </button>
                    </div>
                    <p className="text-xs font-semibold text-[#134E3A] leading-relaxed">
                      {result.summary}
                    </p>
                  </div>

                  {/* 1-Tap Follow-Up Refinement Chips */}
                  {result.followUpChips && result.followUpChips.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[10px] font-extrabold uppercase tracking-wider text-gray-500">
                        Tap to refine for higher accuracy
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {result.followUpChips.map((chip) => (
                          <button
                            key={chip}
                            type="button"
                            onClick={() => {
                              const refined = `${activeQuery} — ${chip}`;
                              setInputQuery(refined);
                              void runConcierge(refined);
                            }}
                            className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-white border border-[#C9A25B]/60 text-[#0F5132] hover:bg-[#ECF4F1] transition-colors cursor-pointer"
                          >
                            + {chip}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Morning / Night Routine Summary Strip */}
                  {result.routine && (result.routine.morning || result.routine.night) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {result.routine.morning && (
                        <div className="rounded-xl bg-amber-50/80 border border-amber-200/80 px-3 py-2 text-[11px]">
                          <div className="inline-flex items-center gap-1 font-extrabold text-amber-800 uppercase tracking-wider text-[10px]">
                            <Sun className="w-3 h-3" />
                            <span>Morning</span>
                          </div>
                          <div className="font-semibold text-gray-800 mt-0.5 leading-snug">
                            {result.routine.morning}
                          </div>
                        </div>
                      )}
                      {result.routine.night && (
                        <div className="rounded-xl bg-indigo-50/70 border border-indigo-200/70 px-3 py-2 text-[11px]">
                          <div className="inline-flex items-center gap-1 font-extrabold text-indigo-800 uppercase tracking-wider text-[10px]">
                            <Moon className="w-3 h-3" />
                            <span>Night</span>
                          </div>
                          <div className="font-semibold text-gray-800 mt-0.5 leading-snug">
                            {result.routine.night}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Matched In-Stock Products */}
                  {matchedItems.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-gray-500">
                        Available Matching Remedies ({matchedItems.length})
                      </div>
                      {matchedItems.map(({ product, reason, usageTip, timing }) => (
                        <div
                          key={product.id}
                          className="p-2.5 rounded-2xl bg-white border border-[#E6DFD3] shadow-2xs space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2.5">
                            <button
                              type="button"
                              onClick={() => {
                                closeDrawer();
                                onViewDetails(product);
                              }}
                              className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                            >
                              <div className="w-12 h-12 rounded-xl bg-[#FAF8F4] border border-[#E6DFD3] overflow-hidden shrink-0">
                                {isVerifiedProductImageUrl(product.imageUrl) && (
                                  <img
                                    src={product.imageUrl}
                                    alt={product.name}
                                    width={48}
                                    height={48}
                                    className="w-full h-full object-cover"
                                  />
                                )}
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="text-xs font-extrabold text-gray-900 line-clamp-1">
                                    {product.name}
                                  </span>
                                </div>
                                <div className="text-[10.5px] text-gray-500 truncate">
                                  {product.brand} • {product.packSize}
                                </div>
                                <div className="flex items-center gap-1.5 mt-0.5">
                                  <span className="text-xs font-black text-[#0F5132] tabular-nums">
                                    ₹{product.sellingPrice}
                                  </span>
                                  {product.mrp > product.sellingPrice && (
                                    <span className="text-[10px] font-semibold line-through text-gray-400">
                                      ₹{product.mrp}
                                    </span>
                                  )}
                                  <span
                                    className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9.5px] font-extrabold ${
                                      timing === 'Morning'
                                        ? 'bg-amber-100 text-amber-800'
                                        : timing === 'Night'
                                          ? 'bg-indigo-100 text-indigo-800'
                                          : 'bg-emerald-50 text-emerald-800'
                                    }`}
                                  >
                                    {timing === 'Morning' ? (
                                      <Sun className="w-2.5 h-2.5" />
                                    ) : timing === 'Night' ? (
                                      <Moon className="w-2.5 h-2.5" />
                                    ) : (
                                      <Clock className="w-2.5 h-2.5" />
                                    )}
                                    {timing}
                                  </span>
                                </div>
                              </div>
                            </button>

                            <button
                              type="button"
                              onClick={() => onAddProducts([product])}
                              className="shrink-0 px-2.5 py-1.5 rounded-xl bg-[#ECF4F1] hover:bg-[#0F5132] text-[#0F5132] hover:text-white border border-[#0F5132]/30 text-[11px] font-extrabold transition-colors cursor-pointer"
                            >
                              {(cartQuantityById.get(product.id) ?? 0) > 0 ? 'Added ✓' : '+ADD'}
                            </button>
                          </div>

                          <div className="pt-1.5 border-t border-gray-100 text-[11px] space-y-0.5">
                            <div className="font-bold text-[#0F5132]">Why it fits: {reason}</div>
                            <div className="text-gray-600">Usage: {usageTip}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Honest Ayurvedic Home Care Tips */}
                  {result.ayurvedicTips.length > 0 && (
                    <div className="rounded-2xl bg-[#FAF6EC] border border-[#E6DFD3] p-3 space-y-1.5">
                      <div className="inline-flex items-center gap-1.5 text-[10.5px] font-black uppercase tracking-wider text-[#0F5132]">
                        <Leaf className="w-3.5 h-3.5" />
                        <span>Best Ayurvedic Home Tips for Relief</span>
                      </div>
                      <ul className="space-y-1 text-[11.5px] text-[#4A4237] leading-relaxed list-disc pl-4">
                        {result.ayurvedicTips.map((tip, idx) => (
                          <li key={idx}>{tip}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Footer 1-Tap Add Complete Routine CTA */}
            {routineProducts.length > 0 && !loading && (
              <div className="p-3.5 bg-white border-t border-[#E6DFD3] flex items-center justify-between gap-3">
                <div className="leading-tight">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-gray-500">
                    Complete Routine ({routineProducts.length})
                  </div>
                  <div className="flex items-center gap-1.5 text-sm font-black text-[#0F5132] tabular-nums">
                    <span>₹{routineTotal}</span>
                    {routineMrp > routineTotal && (
                      <span className="text-xs font-semibold line-through text-gray-400">
                        ₹{routineMrp}
                      </span>
                    )}
                    {routineSavings > 0 && (
                      <span className="text-[10px] font-extrabold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded-full">
                        Save ₹{routineSavings}
                      </span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onAddProducts(routineProducts);
                    closeDrawer();
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-[#0F5132] hover:bg-[#0A3A23] text-white text-xs font-extrabold shadow-sm active:scale-95 transition-all cursor-pointer"
                >
                  {allInCart ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>All in Cart</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-4 h-4" />
                      <span>Add Complete Routine</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
