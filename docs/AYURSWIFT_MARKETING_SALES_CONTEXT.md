# AyurSwift — Master Business, Product & Marketing Context

> **Last Updated:** 2026-12-22  
> **Live Storefront:** https://www.ayurswift.in  
> **Admin Portal:** https://www.ayurswift.in/admin  
> **WhatsApp Quick Order:** +91 96247 66242  
> **City / Service Area:** Bhavnagar City, Gujarat, India (Same-Day Hyperlocal Delivery)

---

## 1. Brand Identity & Positioning
- **Brand Name:** AyurSwift
- **Tagline:** *"Pure Ayurveda, Delivered Swift."*
- **Founder:** Solo 1st-year college student building Bhavnagar's first hyperlocal, same-day authentic Ayurvedic pharmacy web app & PWA.
- **Core Value Proposition:** Authentic Ayurvedic & herbal brands at **20–50% OFF MRP** (up to 80% off on Top Deals), delivered **same day (6–7 PM slot)** in Bhavnagar via Rapido Parcel, with **Cash on Delivery (COD)** and **UPI** payment options.
- **Compliance Positioning:** 100% Ayurvedic, Herbal, Personal Care, Grooming & Wellness products (zero allopathic prescription drugs).

---

## 2. Live Web App & PWA Features (Production)
- **Storefront & UX:**
  - Installable PWA with festive winter home-screen icon, zero-instruction sticky auto-install bar, and seamless `#F8F6F1` ivory mobile chrome.
  - 2×2 high-alignment product grid with **Luxury Crimson Velvet & Antique Gold** seasonal cards, instant category/symptom filters, and full product detail pages.
  - **13-Season Automated IST Theme Engine** (Christmas, Uttarayan, Republic Day, Shivratri, Holi, Summer, Monsoon, Raksha Bandhan, Janmashtami, Ganesh Chaturthi, Navratri, Diwali, Winter) with studio-grade WebP visuals, festive chimes, and 1-tap preview in `/admin → Themes`.
  - **Silk Botanical Burst** Add-to-Cart animation + festive sound effects + floating Cart Bar.
- **AyurSwift AI Pharmacist (`/api/ai/concierge`):**
  - Senior Ayurvedic Pharmacist powered by a free-tier multi-model Gemini cascade (`gemini-2.5-flash` → `gemini-2.0-flash` → `gemini-2.0-flash-lite`) + optional Groq fallback.
  - Auto-language replies in **Gujarati, Hindi/Hinglish, and English**.
  - **📷 Photo Scanner:** Customers can snap an empty bottle, pouch, or handwritten list to match exact in-stock AyurSwift products.
  - **🔊 Voice Input & Voice Read-Aloud** (`gu-IN` / `hi-IN` / `en-IN`).
  - **🚨 Typo-Tolerant Medical Emergency Shield:** Detects heart attack, chest pain, stroke, breathing trouble, poisoning, snake/dog bite, high fever, pregnancy/infants, and mental health crises → shows 108/112/14416 emergency guidance with zero product pushing.
  - **Morning / Night Routine Builder** + 1-tap **Add Complete Routine** CTA.
- **Checkout, Delivery & Admin Operations:**
  - Mandatory step-by-step checkout validation + automatic GPS pin capture for Rapido Parcel dispatch (1-tap copy pin in `/admin`).
  - Same-day **6–7 PM** delivery slot + **Scheduled Future Date** delivery slots.
  - High-crispness thermal bill printer support in `/admin`.
  - **Active Coupons:** `AYUR50` is currently **DISABLED** (`enabled: false` in `src/lib/promoCoupons.ts`).
- **Security & Legal (DPDP Act 2023):**
  - HMAC-signed `HttpOnly` customer sessions, rate-limited APIs, optional Fingerprint/Face ID order lock, Privacy Control Center, `/privacy`, `/terms`, and `/grievance` pages.

---

## 3. Marketing & Sales Strategy (Bhavnagar)
- **Primary Hook:** *"Authentic Ayurvedic Brands at 20–50% OFF MRP — Delivered Today (6–7 PM) in Bhavnagar. Pay on Delivery."*
- **Target Audience:** Bhavnagar City (+8 km radius), ages 22–55 (homemakers, families, senior citizens, students, gym/yoga goers).
- **Channel Mix:**
  1. **Meta Ads (Instagram + Facebook Reels):** ₹250–₹350/day, Bhavnagar City only, Click-to-WhatsApp (`+91 96247 66242`) & Website (`ayurswift.in`). Target Cost per Order: ₹35–₹50.
  2. **Organic Reels (3/week):** Price Reveal (*₹20–₹99 finds*), Packing Behind-the-Scenes (*real kraft bag + thermal bill*), and Problem → Solution (*cough, hair fall, joint pain*).
  3. **WhatsApp Broadcast & 21-Day Refill Loop:** Save all customers as `AS - [Name] - [Area]`; send 1 Sunday Family Combo/week + 21-day refill check-ins.
  4. **Offline Hyperlocal:** Printed QR slip inside every bag, morning-walk park flyers (Victoria Park / Takhteshwar), society WhatsApp groups, and QR standees in 10–20 local salons/gyms/yoga centers (10% commission).
- **Growth Milestones:**
  - **#1 → #50 Orders (Days 1–7):** Warm network + flyers + ₹300/day ad.
  - **#50 → #150 Orders (Days 8–18):** Scale winning Reel ad + Sunday Combos (lift AOV to ₹200+).
  - **#150 → #300 Orders (Days 19–30):** Local micro-creators + 15–20 shop QR standees + part-time evening packer.
  - **#300 → #500 Orders (Days 31–45):** 30%+ repeat rate via 21-day refills + dedicated evening delivery rider (drops delivery cost from ~₹40 to ~₹18/order).
