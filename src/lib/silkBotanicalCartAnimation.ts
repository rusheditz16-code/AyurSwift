/**
 * Luxury "Silk Botanical Burst" Add-to-Cart Animation Engine
 * - 60fps HiDPI Canvas (auto-pauses rAF when idle -> 0% background CPU)
 * - Quadratic Bezier flying product silk arc (680ms)
 * - Origin botanical leaf & gold silk dust burst + arc trail + cart impact burst
 * - Elastic spring bounce + gold-emerald ripple ring on visible desktop/mobile cart icon
 * - Respects prefers-reduced-motion: reduce
 */

interface Particle {
  type: 'leaf' | 'dust' | 'sparkle';
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  decay: number;
  color: string;
  rot: number;
  vrot: number;
  drag: number;
}

import { getActiveSeasonalTheme } from '@/lib/seasonalThemeEngine';
import { triggerHaptic } from '@/lib/haptics';

function getLeafPalette(): string[] {
  return getActiveSeasonalTheme().cartLeafPalette;
}
function getGoldPalette(): string[] {
  return getActiveSeasonalTheme().cartSparklePalette;
}

/** Admin Preview helper: plays the full 2-stage Add-to-Cart chime for any festival */
export function previewSeasonalChime(seasonId: string): void {
  playSilkTapChime(seasonId);
  window.setTimeout(() => playCartLandChime(seasonId), 320);
}

let canvasEl: HTMLCanvasElement | null = null;
let ctx: CanvasRenderingContext2D | null = null;
const particles: Particle[] = [];
let rafId: number | null = null;
let lastPointerOrigin: { x: number; y: number; el: HTMLElement | null; ts: number } | null = null;
let pointerTrackerAttached = false;
let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      void sharedAudioCtx.resume();
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

/** Stage 1 (0ms): Festival-adaptive Add-to-Cart tap chime + native haptic */
function playSilkTapChime(overrideSeason?: string): void {
  if (!overrideSeason) {
    triggerHaptic('light');
  }
  const audio = getAudioContext();
  if (!audio) return;
  try {
    const now = audio.currentTime;
    const season = overrideSeason || getActiveSeasonalTheme().id;

    // Select festival-specific tap motif (0 KB Web Audio synthesis)
    const partials =
      season === 'christmas'
        ? [
            { freq: 1318.51, peak: 0.042, dur: 0.16 }, // E6 crystal snow-bell
            { freq: 1975.53, peak: 0.022, dur: 0.11 }, // B6 shimmer
          ]
        : season === 'diwali' || season === 'navratri' || season === 'ganesh' || season === 'janmashtami' || season === 'shivratri'
        ? [
            { freq: 523.25, peak: 0.045, dur: 0.22 },  // C5 warm sacred temple bell
            { freq: 1046.5, peak: 0.026, dur: 0.16 },  // C6 golden overtone
          ]
        : season === 'uttarayan' || season === 'holi'
        ? [
            { freq: 880.0, peak: 0.04, dur: 0.14 },    // A5 upbeat festive chime
            { freq: 1174.66, peak: 0.024, dur: 0.12 }, // D6 sparkle
          ]
        : [
            { freq: 659.25, peak: 0.042, dur: 0.15 },  // E5 soothing Ayurvedic spa droplet
            { freq: 987.77, peak: 0.02, dur: 0.12 },   // B5 soft harmonic
          ];

    for (const p of partials) {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(p.freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(p.peak, now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + p.dur);
      osc.connect(gain);
      gain.connect(audio.destination);
      osc.start(now);
      osc.stop(now + p.dur + 0.02);
    }
  } catch {
    // Ignore audio playback errors
  }
}

/** Stage 2 (on cart arrival): Festival-adaptive harmonic resolve chime */
function playCartLandChime(overrideSeason?: string): void {
  const audio = getAudioContext();
  if (!audio) return;
  try {
    const now = audio.currentTime;
    const season = overrideSeason || getActiveSeasonalTheme().id;

    const notes =
      season === 'christmas'
        ? [
            // Twinkling G-major winter celesta + sleigh-bell sparkle
            { freq: 783.99, peak: 0.036, delay: 0, dur: 0.17 },
            { freq: 987.77, peak: 0.036, delay: 0.045, dur: 0.18 },
            { freq: 1174.66, peak: 0.038, delay: 0.09, dur: 0.2 },
            { freq: 1567.98, peak: 0.042, delay: 0.135, dur: 0.28 },
            { freq: 3135.96, peak: 0.014, delay: 0.14, dur: 0.14 },
          ]
        : season === 'diwali' || season === 'navratri' || season === 'ganesh' || season === 'janmashtami' || season === 'shivratri'
        ? [
            // Resonant golden temple-bell / sitar fifth chord (C5 -> G5 -> C6 -> E6)
            { freq: 523.25, peak: 0.038, delay: 0, dur: 0.22 },
            { freq: 783.99, peak: 0.038, delay: 0.055, dur: 0.24 },
            { freq: 1046.5, peak: 0.042, delay: 0.11, dur: 0.3 },
            { freq: 1318.51, peak: 0.022, delay: 0.14, dur: 0.22 },
          ]
        : season === 'uttarayan' || season === 'holi'
        ? [
            // Joyful Indian pentatonic wind-chime sparkle (D5 -> F#5 -> A5 -> D6)
            { freq: 587.33, peak: 0.036, delay: 0, dur: 0.16 },
            { freq: 739.99, peak: 0.036, delay: 0.04, dur: 0.18 },
            { freq: 880.0, peak: 0.038, delay: 0.08, dur: 0.2 },
            { freq: 1174.66, peak: 0.04, delay: 0.12, dur: 0.26 },
          ]
        : [
            // Soothing Ayurvedic singing-bowl resolve (E5 -> B5 -> E6)
            { freq: 659.25, peak: 0.036, delay: 0, dur: 0.2 },
            { freq: 987.77, peak: 0.034, delay: 0.05, dur: 0.22 },
            { freq: 1318.51, peak: 0.032, delay: 0.1, dur: 0.26 },
          ];

    for (const n of notes) {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = 'sine';
      const t0 = now + n.delay;
      osc.frequency.setValueAtTime(n.freq, t0);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(n.peak, t0 + 0.007);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + n.dur);
      osc.connect(gain);
      gain.connect(audio.destination);
      osc.start(t0);
      osc.stop(t0 + n.dur + 0.02);
    }
  } catch {
    // Ignore audio playback errors
  }
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Lightweight global pointer tracker so any Add-to-Cart handler automatically
 * knows the exact button & product card that was tapped without changing signatures.
 */
export function initSilkBotanicalTracker(): void {
  if (typeof window === 'undefined' || pointerTrackerAttached) return;
  pointerTrackerAttached = true;
  window.addEventListener(
    'pointerdown',
    (e: PointerEvent) => {
      const target = e.target instanceof HTMLElement ? e.target : null;
      lastPointerOrigin = {
        x: e.clientX,
        y: e.clientY,
        el: target ? (target.closest('button, a, article') as HTMLElement | null) || target : null,
        ts: performance.now(),
      };
    },
    { passive: true, capture: true }
  );
}

function ensureCanvas(): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined') return null;
  if (!canvasEl || !document.body.contains(canvasEl)) {
    canvasEl = document.createElement('canvas');
    canvasEl.id = 'ayurswift-silk-botanical-canvas';
    canvasEl.setAttribute('aria-hidden', 'true');
    canvasEl.style.cssText =
      'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:9998;';
    document.body.appendChild(canvasEl);
    ctx = canvasEl.getContext('2d');
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas, { passive: true });
  }
  return ctx;
}

function resizeCanvas(): void {
  if (!canvasEl || !ctx) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvasEl.width = Math.floor(window.innerWidth * dpr);
  canvasEl.height = Math.floor(window.innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function startLoop(): void {
  if (rafId !== null) return;
  const loop = () => {
    if (!ctx || !canvasEl) {
      rafId = null;
      return;
    }
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.vx *= p.drag;
      p.vy *= p.drag;
      p.vy += p.type === 'leaf' ? 0.032 : 0.018;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vrot;
      p.alpha -= p.decay;

      if (p.alpha <= 0.01) {
        particles.splice(i, 1);
        continue;
      }

      ctx.save();
      ctx.globalAlpha = Math.max(0, p.alpha);
      ctx.fillStyle = p.color;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);

      if (p.type === 'leaf') {
        const s = p.size;
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.quadraticCurveTo(s * 0.8, 0, 0, s);
        ctx.quadraticCurveTo(-s * 0.8, 0, 0, -s);
        ctx.fill();
      } else if (p.type === 'sparkle') {
        const r = p.size;
        ctx.beginPath();
        for (let k = 0; k < 4; k++) {
          ctx.lineTo(0, -r);
          ctx.lineTo(r * 0.28, -r * 0.28);
          ctx.rotate(Math.PI / 2);
        }
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (particles.length > 0) {
      rafId = window.requestAnimationFrame(loop);
    } else {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      rafId = null;
    }
  };
  rafId = window.requestAnimationFrame(loop);
}

function spawnOriginBurst(x: number, y: number): void {
  if (!ensureCanvas()) return;
  // 10 curved emerald/sage botanical leaves + 8 antique silk gold dust/sparkles
  for (let i = 0; i < 10; i++) {
    const angle = (Math.PI * 2 * i) / 10 + (Math.random() - 0.5) * 0.45;
    const speed = 1.6 + Math.random() * 2.8;
    particles.push({
      type: 'leaf',
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 0.8,
      size: 4 + Math.random() * 3.5,
      alpha: 0.94,
      decay: 0.017 + Math.random() * 0.008,
      color: getLeafPalette()[i % getLeafPalette().length],
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.14,
      drag: 0.965,
    });
  }
  for (let i = 0; i < 8; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 1.1 + Math.random() * 2.4;
    particles.push({
      type: i % 2 === 0 ? 'sparkle' : 'dust',
      x: x + (Math.random() - 0.5) * 8,
      y: y + (Math.random() - 0.5) * 8,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 0.5,
      size: i % 2 === 0 ? 2.6 + Math.random() * 2 : 1.6 + Math.random() * 1.5,
      alpha: 0.95,
      decay: 0.022 + Math.random() * 0.01,
      color: getGoldPalette()[i % getGoldPalette().length],
      rot: Math.random() * Math.PI,
      vrot: (Math.random() - 0.5) * 0.1,
      drag: 0.96,
    });
  }
  startLoop();
}

function spawnArcSparkle(x: number, y: number): void {
  if (!ensureCanvas()) return;
  particles.push({
    type: Math.random() > 0.45 ? 'dust' : 'sparkle',
    x: x + (Math.random() - 0.5) * 8,
    y: y + (Math.random() - 0.5) * 8,
    vx: (Math.random() - 0.5) * 0.6,
    vy: (Math.random() - 0.5) * 0.6 - 0.15,
    size: 1.5 + Math.random() * 2,
    alpha: 0.85,
    decay: 0.035,
    color: getGoldPalette()[Math.floor(Math.random() * getGoldPalette().length)],
    rot: Math.random() * Math.PI,
    vrot: 0.06,
    drag: 0.95,
  });
  startLoop();
}

function spawnImpactBurst(x: number, y: number): void {
  if (!ensureCanvas()) return;
  for (let i = 0; i < 12; i++) {
    const angle = (Math.PI * 2 * i) / 12 + (Math.random() - 0.5) * 0.35;
    const speed = 1.4 + Math.random() * 2.6;
    const isLeaf = i % 3 === 0;
    particles.push({
      type: isLeaf ? 'leaf' : 'sparkle',
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 0.4,
      size: isLeaf ? 3.5 + Math.random() * 2.5 : 2.5 + Math.random() * 2.2,
      alpha: 0.96,
      decay: 0.02 + Math.random() * 0.01,
      color: isLeaf
        ? getLeafPalette()[i % getLeafPalette().length]
        : getGoldPalette()[i % getGoldPalette().length],
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.14,
      drag: 0.955,
    });
  }
  startLoop();
}

function findVisibleCartTarget(): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  const candidates = Array.from(
    document.querySelectorAll<HTMLElement>('[data-cart-target="true"]')
  );
  for (const el of candidates) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < window.innerHeight) {
      return el;
    }
  }
  return null;
}

function triggerCartReaction(cartEl: HTMLElement | null): void {
  if (!cartEl) return;
  cartEl.classList.remove('silk-cart-bounce');
  void cartEl.offsetWidth;
  cartEl.classList.add('silk-cart-bounce');

  const ripple = document.createElement('span');
  ripple.className = 'silk-cart-ripple';
  ripple.setAttribute('aria-hidden', 'true');
  const prevPos = window.getComputedStyle(cartEl).position;
  if (prevPos === 'static') cartEl.style.position = 'relative';
  cartEl.appendChild(ripple);
  window.setTimeout(() => ripple.remove(), 760);

  // Subtle non-blocking gold "Added ✨" whisper rising softly above Cart
  const r = cartEl.getBoundingClientRect();
  const whisper = document.createElement('div');
  whisper.className = 'silk-whisper-float';
  whisper.setAttribute('aria-hidden', 'true');
  whisper.textContent = 'Added ✦';
  whisper.style.left = `${Math.min(window.innerWidth - 52, Math.max(52, r.left + r.width / 2))}px`;
  whisper.style.top = `${Math.max(24, r.top - 10)}px`;
  document.body.appendChild(whisper);
  window.setTimeout(() => whisper.remove(), 880);
}

/**
 * Triggers the global Silk Botanical Burst Add-to-Cart animation.
 * Safe to call rapidly across multiple products simultaneously.
 */
export function triggerSilkBotanicalAddToCart(options?: {
  imageUrl?: string;
  sourceEl?: HTMLElement | null;
}): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  const cartTarget = findVisibleCartTarget();
  const reduced = prefersReducedMotion();

  if (reduced) {
    triggerCartReaction(cartTarget);
    return;
  }

  // Resolve origin element (explicit sourceEl -> recent pointerdown -> center fallback)
  const now = performance.now();
  const recentOrigin =
    lastPointerOrigin && now - lastPointerOrigin.ts < 850 ? lastPointerOrigin : null;
  const originEl = options?.sourceEl || recentOrigin?.el || null;

  // Apply subtle diagonal gold shimmer sweep on the clicked button
  if (originEl && originEl.tagName === 'BUTTON') {
    originEl.classList.remove('silk-btn-shimmer');
    void originEl.offsetWidth;
    originEl.classList.add('silk-btn-shimmer');
    window.setTimeout(() => originEl.classList.remove('silk-btn-shimmer'), 680);
  }

  // Find product thumbnail inside nearest card/article for crisp aspect-preserved clone
  const cardEl = originEl?.closest('article, [data-product-card], .group') as HTMLElement | null;
  const thumbImg = cardEl?.querySelector('img') as HTMLImageElement | null;
  const imgSrc = thumbImg?.currentSrc || thumbImg?.src || options?.imageUrl || '';

  const originRect = (thumbImg || originEl)?.getBoundingClientRect();
  const startX = originRect
    ? originRect.left + originRect.width / 2
    : recentOrigin?.x ?? window.innerWidth / 2;
  const startY = originRect
    ? originRect.top + originRect.height / 2
    : recentOrigin?.y ?? window.innerHeight / 2;

  // Soft gold aura ring at origin
  const btnRect = originEl?.getBoundingClientRect();
  const burstX = btnRect ? btnRect.left + btnRect.width / 2 : startX;
  const burstY = btnRect ? btnRect.top + btnRect.height / 2 : startY;

  const ring = document.createElement('div');
  ring.className = 'silk-botanical-ring';
  ring.style.left = `${burstX}px`;
  ring.style.top = `${burstY}px`;
  document.body.appendChild(ring);
  window.setTimeout(() => ring.remove(), 700);

  // Emit origin botanical leaves + multicolour shimmer dust + soft silk tap chime
  spawnOriginBurst(burstX, burstY);
  playSilkTapChime();

  if (!cartTarget) return;
  const cartRect = cartTarget.getBoundingClientRect();
  const endX = cartRect.left + cartRect.width / 2;
  const endY = cartRect.top + cartRect.height / 2;

  // Quadratic Bezier control point arcing gracefully upward
  const ctrlX = (startX + endX) / 2 + (startX < endX ? -35 : 35);
  const ctrlY = Math.min(startY, endY) - 115;

  // Spawn GPU-accelerated floating product clone
  const size = 52;
  const clone = document.createElement('div');
  clone.setAttribute('aria-hidden', 'true');
  clone.style.cssText = `
    position:fixed;left:0;top:0;width:${size}px;height:${size}px;
    border-radius:14px;border:1.5px solid #D4AF37;overflow:hidden;
    background:#FAF8F3;pointer-events:none;z-index:9999;will-change:transform,opacity;
    box-shadow:0 10px 24px rgba(27,77,62,0.28),0 0 16px rgba(212,175,55,0.65);
  `;
  if (imgSrc) {
    const img = document.createElement('img');
    img.src = imgSrc;
    img.alt = '';
    img.style.cssText = 'width:100%;height:100%;object-fit:cover;display:block;';
    clone.appendChild(img);
  } else {
    clone.style.background = 'radial-gradient(circle at 35% 35%, #F3E5AB 0%, #D4AF37 55%, #1B4D3E 100%)';
  }
  document.body.appendChild(clone);

  const duration = 680;
  const startTime = performance.now();

  const animateFlight = (tNow: number) => {
    const raw = Math.min((tNow - startTime) / duration, 1);
    // Smooth luxury ease-out cubic
    const t = 1 - Math.pow(1 - raw, 3);

    const x = (1 - t) * (1 - t) * startX + 2 * (1 - t) * t * ctrlX + t * t * endX;
    const y = (1 - t) * (1 - t) * startY + 2 * (1 - t) * t * ctrlY + t * t * endY;
    const scale = 1 - t * 0.65;
    const rot = t * (startX < endX ? 14 : -14);
    const opacity = raw > 0.82 ? Math.max(0, 1 - (raw - 0.82) / 0.18) : 1;

    clone.style.transform = `translate3d(${x - size / 2}px, ${y - size / 2}px, 0) scale(${scale}) rotate(${rot}deg)`;
    clone.style.opacity = String(opacity);

    if (Math.random() < 0.72) {
      spawnArcSparkle(x, y);
    }

    if (raw < 1) {
      window.requestAnimationFrame(animateFlight);
    } else {
      clone.remove();
      spawnImpactBurst(endX, endY);
      playCartLandChime();
      triggerCartReaction(findVisibleCartTarget() || cartTarget);
    }
  };

  window.requestAnimationFrame(animateFlight);
}

/**
 * 1. Wishlist Heart "Gold Petal Pop" — rose-gold sparkles & tiny petals from tapped heart.
 */
export function triggerWishlistHeartBurst(): void {
  if (typeof window === 'undefined' || prefersReducedMotion()) return;
  if (!ensureCanvas()) return;
  const now = performance.now();
  const origin = lastPointerOrigin && now - lastPointerOrigin.ts < 850 ? lastPointerOrigin : null;
  const x = origin?.x ?? window.innerWidth / 2;
  const y = origin?.y ?? window.innerHeight / 2;
  const roseGold = ['#E11D48', '#FB7185', '#D4AF37', '#F3E5AB'];

  for (let i = 0; i < 10; i++) {
    const angle = (Math.PI * 2 * i) / 10 + (Math.random() - 0.5) * 0.4;
    const speed = 1.4 + Math.random() * 2.2;
    particles.push({
      type: i % 2 === 0 ? 'sparkle' : 'leaf',
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 0.6,
      size: i % 2 === 0 ? 2.5 + Math.random() * 2 : 3.2 + Math.random() * 2,
      alpha: 0.95,
      decay: 0.022 + Math.random() * 0.01,
      color: roseGold[i % roseGold.length],
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.16,
      drag: 0.95,
    });
  }
  startLoop();
}

/**
 * 2. Free-Delivery Unlock & Coupon Applied "Gold Celebration Burst".
 */
export function triggerGoldCelebrationBurst(x?: number, y?: number): void {
  if (typeof window === 'undefined' || prefersReducedMotion()) return;
  if (!ensureCanvas()) return;
  const cx = x ?? window.innerWidth / 2;
  const cy = y ?? window.innerHeight * 0.35;

  for (let i = 0; i < 22; i++) {
    const angle = (Math.PI * 2 * i) / 22 + (Math.random() - 0.5) * 0.3;
    const speed = 2.0 + Math.random() * 3.8;
    const isLeaf = i % 3 === 0;
    particles.push({
      type: isLeaf ? 'leaf' : 'sparkle',
      x: cx,
      y: cy,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 1.2,
      size: isLeaf ? 4.2 + Math.random() * 3 : 2.8 + Math.random() * 2.4,
      alpha: 0.98,
      decay: 0.015 + Math.random() * 0.008,
      color: isLeaf
        ? getLeafPalette()[i % getLeafPalette().length]
        : getGoldPalette()[i % getGoldPalette().length],
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.14,
      drag: 0.96,
    });
  }
  startLoop();
}

/**
 * 3. Order Placed "Apothecary Wax-Seal & Calligraphic Thank You Celebration" (2.2s, non-blocking).
 */
export function triggerOrderPlacedCelebration(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (!prefersReducedMotion()) {
    triggerGoldCelebrationBurst(window.innerWidth * 0.35, window.innerHeight * 0.28);
    window.setTimeout(() => {
      triggerGoldCelebrationBurst(window.innerWidth * 0.65, window.innerHeight * 0.28);
    }, 160);
  }

  const existing = document.getElementById('ayurswift-thankyou-banner');
  if (existing) existing.remove();

  const overlay = document.createElement('div');
  overlay.id = 'ayurswift-thankyou-banner';
  overlay.className = 'silk-thankyou-overlay';
  overlay.setAttribute('aria-hidden', 'true');
  overlay.innerHTML = `
    <div style="padding:14px 26px;border-radius:22px;background:linear-gradient(135deg,rgba(11,46,30,0.96),rgba(19,78,58,0.96));border:1.5px solid rgba(212,175,55,0.75);box-shadow:0 20px 48px rgba(11,46,30,0.42),0 0 24px rgba(212,175,55,0.28);text-align:center;backdrop-filter:blur(8px);">
      <div style="font-family:Georgia,'Times New Roman',serif;font-style:italic;font-size:28px;font-weight:700;letter-spacing:0.6px;background:linear-gradient(90deg,#F3E5AB,#D4AF37,#FFF8DC);-webkit-background-clip:text;-webkit-text-fill-color:transparent;line-height:1.15;">
        Thank You ✦
      </div>
      <div class="silk-thankyou-line" style="height:2px;width:110px;margin:6px auto 5px;border-radius:999px;background:linear-gradient(90deg,transparent,#D4AF37,#F3E5AB,#D4AF37,transparent);"></div>
      <div style="font-size:10.5px;font-weight:800;letter-spacing:0.14em;text-transform:uppercase;color:#F3E5AB;">
        AyurSwift • Order Confirmed
      </div>
    </div>
  `;
  document.body.appendChild(overlay);
  window.setTimeout(() => overlay.remove(), 2250);
}
