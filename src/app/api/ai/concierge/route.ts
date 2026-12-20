import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { INITIAL_PRODUCTS } from '@/lib/initialData';
import { checkMemoryRateLimit, getTrustedClientIp } from '@/lib/serverSecurity';

type ConciergeLanguage = 'gu' | 'hi' | 'en';
type RoutineTiming = 'Morning' | 'Night' | 'As needed';

interface CatalogProduct {
  id: string;
  name: string;
  brand: string;
  category: string;
  price: number;
  mrp: number;
  packSize: string;
  description: string;
}

interface ConciergeRecommendation {
  productId: string;
  reason: string;
  usageTip: string;
  timing: RoutineTiming;
}

interface ConciergeRoutine {
  morning?: string;
  night?: string;
}

interface ConciergeResponse {
  mode: 'ai' | 'smart_fallback';
  language: ConciergeLanguage;
  understoodSymptom: string;
  summary: string;
  safetyAlert?: string;
  followUpChips: string[];
  routine?: ConciergeRoutine;
  ayurvedicTips: string[];
  recommendations: ConciergeRecommendation[];
}

const ALLOWED_IMAGE_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_IMAGE_BASE64_LENGTH = 2_800_000; // ~2.1MB binary

// Free-tier Gemini model cascade (all work with the same free GEMINI_API_KEY)
const GEMINI_FREE_MODELS = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-2.0-flash-lite'] as const;

function detectLanguage(text: string): ConciergeLanguage {
  if (/[\u0A80-\u0AFF]/.test(text)) return 'gu';
  if (/[\u0900-\u097F]/.test(text)) return 'hi';
  const lower = text.toLowerCase();
  if (
    /\b(che|chhe|nathi|dukhavo|sharadi|khansi che|pet ma|gala ma|matha ma|dava|upay|su karvu|karvu|chhati)\b/.test(
      lower
    )
  ) {
    return 'gu';
  }
  if (
    /\b(hai|hain|nahi|dard|bukhar|khansi|gala|pet me|kamjori|baal|chehre|chahiye|batao|upay|dawai|ilaj|seene)\b/.test(
      lower
    )
  ) {
    return 'hi';
  }
  return 'en';
}

/**
 * Typo-tolerant & multi-language Medical Emergency & Critical Situation Shield.
 * Strips spaces/punctuation in a secondary check so typos like "heartatteck",
 * "hartattack", "chestpain", "snakebite", "suiside" are ALWAYS caught instantly.
 */
function detectMedicalRedFlag(query: string, lang: ConciergeLanguage): ConciergeResponse | null {
  const q = query.toLowerCase();
  const compact = q.replace(/[^a-z0-9\u0900-\u097F\u0A80-\u0AFF]/g, '');

  const matchAny = (spaced: RegExp, squashed?: RegExp) =>
    spaced.test(q) || (squashed ? squashed.test(compact) : false);

  // 1. Cardiac / Heart Attack / Chest Pain
  const isCardiac = matchAny(
    /(heart\s*att[aei]?c?k?|hart\s*att[aei]?c?k?|cardiac|angina|chest\s*pain|chest\s*tight|chhati\s*ma\s*dukhav|seene\s*me\s*dard|left\s*arm\s*pain|dil\s*ka\s*daura|હાર્ટ\s*એટેક|છાતીમાં\s*દુખાવો|दिल\s*का\s*दौरा|सीने\s*में\s*दर्द)/i,
    /(heartatt|hartatt|heartatk|hartatk|chestpain|chesttight|chhatima|seeneme|dilkadaura)/i
  );

  if (isCardiac) {
    const byLang: Record<ConciergeLanguage, { summary: string; alert: string; tips: string[] }> = {
      gu: {
        summary:
          'હાર્ટ એટેક અથવા છાતીમાં દુખાવો એ ગંભીર મેડિકલ ઇમરજન્સી છે. કૃપા કરીને કોઈ પણ આયુર્વેદિક કે ઘરેલું ઉપાય ન કરો — તરત જ 108 એમ્બ્યુલન્સ બોલાવો અથવા નજીકની હોસ્પિટલના ઇમરજન્સી વોર્ડમાં જાઓ.',
        alert: '🚨 MEDICAL EMERGENCY (108 / 112) — હાર્ટ એટેક / છાતીના દુખાવા માટે તરત જ હોસ્પિટલ જાઓ!',
        tips: [
          'તરત જ 108 (એમ્બ્યુલન્સ) અથવા 112 પર કોલ કરો — જાતે ગાડી ચલાવીને હોસ્પિટલ ન જાઓ.',
          'વ્યક્તિને શાંતિથી અર્ધ-બેઠેલી (semi-sitting) સ્થિતિમાં આરામથી બેસાડો અને કપડાં ઢીલા કરો.',
          'ડોક્ટરની સલાહ વિના કોઈ પણ આયુર્વેદિક દવા, કાઢો કે પાણી જબરદસ્તી ન આપો.',
          'જો વ્યક્તિ બેભાન થઈ જાય અને શ્વાસ ન ચાલે, તો 108 ના માર્ગદર્શન મુજબ CPR શરૂ કરો.',
        ],
      },
      hi: {
        summary:
          'Heart attack ya seene me dard ek gambhir medical emergency hai. Kripya koi bhi Ayurvedic ya gharelu dawai na lein — turant 108 ambulance bulayein ya najdiki hospital ke emergency ward me jayein.',
        alert: '🚨 MEDICAL EMERGENCY (108 / 112) — Heart Attack / Chest Pain ke liye turant hospital jayein!',
        tips: [
          'Turant 108 (Ambulance) ya 112 par call karein — mareez ko khud drive karke hospital na le jayein.',
          'Mareez ko shanti se aaramdayak semi-sitting position me baithayein aur tight kapde dheele kar dein.',
          'Doctor ke bina koi bhi Ayurvedic churna, kadha ya dawai bilkul na dein.',
          'Agar mareez behosh ho jaye aur saans na chale, to 108 ke nirdesh anusaar CPR shuru karein.',
        ],
      },
      en: {
        summary:
          'A suspected heart attack or severe chest pain is a life-threatening medical emergency. Do NOT rely on Ayurvedic or home remedies — call 108 (Ambulance) or 112 immediately and get to the nearest emergency hospital.',
        alert: '🚨 LIFE-THREATENING EMERGENCY — Call 108 / 112 Immediately for Cardiac Care',
        tips: [
          'Call 108 (Ambulance) or 112 right now. Do NOT let the patient drive themselves to the hospital.',
          'Keep the person calm, seated upright or semi-reclined, and loosen any tight clothing around the neck/chest.',
          'Do NOT give unprescribed herbal remedies, home drinks, or force fluids.',
          'If the person becomes unresponsive and stops breathing normally, begin CPR immediately while waiting for 108.',
        ],
      },
    };
    const m = byLang[lang];
    return {
      mode: 'smart_fallback',
      language: lang,
      understoodSymptom: '🚨 Cardiac / Heart Attack Emergency — Immediate Hospital Care Needed',
      summary: m.summary,
      safetyAlert: m.alert,
      followUpChips: [],
      ayurvedicTips: m.tips,
      recommendations: [],
    };
  }

  // 2. Mental Health / Self-Harm Crisis
  const isMentalCrisis = matchAny(
    /(suicid|suisid|kill\s*myself|end\s*my\s*life|self\s*harm|aatmahatya|atmahatya|mar\s*jana\s*chahta|want\s*to\s*die|આત્મહત્યા|आत्महत्या)/i,
    /(suicide|suiside|killmyself|selfharm|aatmahatya|atmahatya)/i
  );

  if (isMentalCrisis) {
    return {
      mode: 'smart_fallback',
      language: lang,
      understoodSymptom: 'Immediate Support Available — You Are Not Alone',
      summary:
        'Please reach out for free, confidential 24/7 support right now. Talking to a trained counselor or someone you trust can help you through this moment.',
      safetyAlert: '💛 Free 24/7 Mental Health Helpline (India): Call 14416 or 1800-891-4416 (Tele-MANAS)',
      followUpChips: [],
      ayurvedicTips: [
        'Call Tele-MANAS (Government of India 24/7 free helpline): 14416 or 1800-891-4416.',
        'You can also call AASRA (9820466726) or 112 if you are in immediate danger.',
        'Reach out to a family member, close friend, or doctor right now and stay with someone you trust.',
      ],
      recommendations: [],
    };
  }

  // 3. Other Life-Threatening Emergencies (Stroke, Breathing, Poison, Bite, Bleeding, Seizure, Burn)
  const isGeneralEmergency = matchAny(
    /(breath[ei]ng\s*diff|can'?t\s*breath|saans\s*nahi|shwas|asthma\s*attack|chok[ei]ng|stroke|lakwa|paralysis|seizur|mirgi|fits|unconsci?ous|behosh|faint[ei]ng|poison|zeher|jeher|snake\s*bite|saap\s*kat|dog\s*bite|kutta\s*kat|severe\s*bleed|heavy\s*bleed|khoon\s*ki\s*ulti|blood\s*vomit|head\s*injury|fracture|severe\s*burn|throat\s*swell|allergic\s*reaction|anaphylaxis)/i,
    /(cantbreathe|breathingdiff|asthmaattack|snakebite|dogbite|bloodvomit|headinjury|severeburn|unconscious|throatswell|allergicreaction)/i
  );

  if (isGeneralEmergency) {
    const byLang: Record<ConciergeLanguage, { summary: string; alert: string; tips: string[] }> = {
      gu: {
        summary:
          'આ ગંભીર મેડિકલ ઇમરજન્સી હોઈ શકે છે. કૃપા કરીને ઘરેલું કે આયુર્વેદિક દવા લેતા પહેલા તરત જ 108 એમ્બ્યુલન્સ બોલાવો અથવા નજીકની હોસ્પિટલમાં જાઓ.',
        alert: '🚨 MEDICAL EMERGENCY (108 / 112) — તરત જ ડોક્ટર અથવા હોસ્પિટલનો સંપર્ક કરો.',
        tips: [
          'તરત જ 108 એમ્બ્યુલન્સ અથવા 112 પર કોલ કરો અને નજીકની હોસ્પિટલમાં જાઓ.',
          'ડોક્ટરની તપાસ વિના કોઈ પણ દવા, કાઢો કે ઘરેલું નુસખો ન અજમાવો.',
          'દર્દીને શાંત રાખો અને શ્વાસ લેવામાં સરળતા રહે તેવી સ્થિતિમાં રાખો.',
        ],
      },
      hi: {
        summary:
          'Ye ek gambhir medical emergency ho sakti hai. Kripya koi bhi Ayurvedic ya gharelu dawai lene se pehle turant 108 ambulance bulayein ya najdiki hospital jayein.',
        alert: '🚨 MEDICAL EMERGENCY (108 / 112) — Turant Doctor ya Hospital me dikhayein.',
        tips: [
          'Turant 108 (Ambulance) ya 112 par call karein aur najdiki hospital jayein.',
          'Doctor ki jaanch ke bina koi bhi dawai ya gharelu upay na karein.',
          'Mareez ko shant rakhein aur saans lene me aasani rahe aisi position me rakhein.',
        ],
      },
      en: {
        summary:
          'This sounds like a serious medical emergency that requires immediate hospital care. Do not self-medicate — please call 108 / 112 or visit the nearest emergency room right away.',
        alert: '🚨 Urgent Medical Emergency — Call 108 / 112 or Visit the Nearest Hospital Immediately',
        tips: [
          'Call 108 (Ambulance) or 112 immediately and seek emergency medical evaluation.',
          'Do NOT take or give unprescribed herbal remedies, home mixtures, or force fluids.',
          'Keep the person calm, safe, and monitored until medical professionals take over.',
        ],
      },
    };
    const m = byLang[lang];
    return {
      mode: 'smart_fallback',
      language: lang,
      understoodSymptom: '🚨 Critical Medical Situation — Immediate Emergency Care Required',
      summary: m.summary,
      safetyAlert: m.alert,
      followUpChips: [],
      ayurvedicTips: m.tips,
      recommendations: [],
    };
  }

  // 4. Pregnancy / Breastfeeding / Infant Safety
  const isPregnancyOrInfant = matchAny(
    /(pregnant|pregnancy|garbhavati|breastfeed|newborn|infant|6\s*month\s*baby|1\s*year\s*baby|navjat)/i,
    /(pregnant|pregnancy|garbhavati|breastfeed|newborn|infant)/i
  );

  if (isPregnancyOrInfant) {
    const byLang: Record<ConciergeLanguage, { summary: string; alert: string; tips: string[] }> = {
      gu: {
        summary:
          'ગર્ભાવસ્થા (Pregnancy) અથવા નાના બાળકો માટે કોઈ પણ આયુર્વેદિક દવા ફક્ત ડોક્ટરની સલાહ મુજબ જ લેવી સુરક્ષિત છે. તેથી અમે અહીં કોઈ દવા સૂચવી રહ્યા નથી.',
        alert: '🛡️ ગર્ભાવસ્થા / નાના બાળકની સુરક્ષા માટે ફક્ત ડોક્ટરની સલાહ લો.',
        tips: [
          'તમારા ગાયનેકોલોજિસ્ટ અથવા બાળરોગ નિષ્ણાત (Pediatrician) ની સલાહ લો.',
          'સ્વ-દવા (self-medication) ટાળો અને પૂરતું પાણી તથા આરામ લો.',
        ],
      },
      hi: {
        summary:
          'Pregnancy ya chhote bachchon (infants) ke liye koi bhi Ayurvedic dawai sirf doctor ki salah se hi leni chahiye. Isliye hum yahan koi product suggest nahi kar rahe hain.',
        alert: '🛡️ Pregnancy / Infant Safety Shield — Kripya sirf doctor ki salah se dawai lein.',
        tips: [
          'Apne gynecologist ya pediatrician se turant salah lein.',
          'Bina doctor ke koi bhi kadha, churna ya syrup na lein.',
        ],
      },
      en: {
        summary:
          'For pregnancy, breastfeeding, or infants, even natural Ayurvedic remedies should only be taken under a doctor’s supervision. For your safety, we are not recommending products here.',
        alert: '🛡️ Pregnancy & Infant Safety Shield — Consult your doctor before taking any remedy.',
        tips: [
          'Speak with your gynecologist or pediatrician for safe, personalized care.',
          'Avoid self-medicating with herbal powders, kadhas, or syrups without medical approval.',
        ],
      },
    };
    const m = byLang[lang];
    return {
      mode: 'smart_fallback',
      language: lang,
      understoodSymptom: 'Pregnancy / Infant Care — Doctor Supervision Needed',
      summary: m.summary,
      safetyAlert: m.alert,
      followUpChips: [],
      ayurvedicTips: m.tips,
      recommendations: [],
    };
  }

  // 5. High Fever / Serious Infection
  const isHighFeverOrInfection = matchAny(
    /(high\s*fever|102|103|104|dengue|typhoid|malaria|jaundice|piliya|fever\s*for\s*[3-9]|3\s*din\s*se\s*bukhar|4\s*din\s*se\s*bukhar)/i,
    /(highfever|dengue|typhoid|malaria|jaundice|piliya)/i
  );

  if (isHighFeverOrInfection) {
    const byLang: Record<ConciergeLanguage, { summary: string; alert: string; tips: string[] }> = {
      gu: {
        summary:
          'વધારે તાવ અથવા ૩ દિવસથી વધુ તાવ માટે લોહીની તપાસ અને ડોક્ટરની સલાહ ખૂબ જરૂરી છે. અમે અહીં કોઈ દવા સૂચવી રહ્યા નથી.',
        alert: '⚠️ વધારે તાવ / ઇન્ફેક્શન માટે પહેલા ડોક્ટરની તપાસ કરાવો.',
        tips: [
          'તરત જ ડોક્ટરને બતાવો અને જરૂરી રિપોર્ટ કરાવો.',
          'પૂરતું પ્રવાહી (પાણી, ORS, નાળિયેર પાણી) પીઓ અને આરામ કરો.',
        ],
      },
      hi: {
        summary:
          'Tez bukhar (102°F+) ya 3 din se zyada bukhar me doctor ki jaanch aur blood test zaroori hai. Kripya pehle doctor se milein.',
        alert: '⚠️ High Fever / Infection Alert — Doctor ki jaanch zaroori hai.',
        tips: [
          'Doctor se milkar sahi jaanch (test) karwayein.',
          'Pani, ORS ya nariyal pani lete rahein aur poora aaram karein.',
        ],
      },
      en: {
        summary:
          'High fever (102°F+) or fever lasting more than 3 days needs proper clinical diagnosis by a doctor. For your safety, please consult a physician first.',
        alert: '⚠️ High Fever / Infection Alert — Please consult a qualified doctor first.',
        tips: [
          'Get evaluated by a doctor to rule out infections like dengue, typhoid, or malaria.',
          'Stay hydrated with clean water, ORS, or coconut water and take complete rest.',
        ],
      },
    };
    const m = byLang[lang];
    return {
      mode: 'smart_fallback',
      language: lang,
      understoodSymptom: 'High / Persistent Fever — Clinical Checkup Advised',
      summary: m.summary,
      safetyAlert: m.alert,
      followUpChips: [],
      ayurvedicTips: m.tips,
      recommendations: [],
    };
  }

  return null;
}

async function loadLiveInStockCatalog(): Promise<CatalogProduct[]> {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (supabaseUrl && supabaseKey) {
      const supabase = createClient(supabaseUrl, supabaseKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { data, error } = await supabase
        .from('products')
        .select(
          'id, name, brand, category, selling_price, mrp, pack_size, indications, composition, stock_quantity, is_live'
        )
        .eq('is_live', true)
        .gt('stock_quantity', 0)
        .limit(140);

      if (!error && data && data.length > 0) {
        return data.map((row) => ({
          id: String(row.id),
          name: String(row.name || ''),
          brand: String(row.brand || 'AyurSwift'),
          category: String(row.category || 'Ayurvedic'),
          price: Number(row.selling_price || 0),
          mrp: Number(row.mrp || row.selling_price || 0),
          packSize: String(row.pack_size || ''),
          description: `${row.indications || ''} ${row.composition || ''}`.trim().slice(0, 140),
        }));
      }
    }
  } catch {
    // Fallback to local static catalog below
  }

  return INITIAL_PRODUCTS.filter((p) => p.isLive && p.stockQuantity > 0).map((p) => ({
    id: p.id,
    name: p.name,
    brand: p.brand,
    category: p.category,
    price: p.sellingPrice,
    mrp: p.mrp,
    packSize: p.packSize,
    description: `${p.indications || ''} ${p.composition || ''}`.trim().slice(0, 140),
  }));
}

interface SymptomRule {
  label: string;
  queryPatterns: RegExp;
  productMatchPatterns: RegExp;
  excludeProductPatterns?: RegExp;
  followUpChips: string[];
  tips: string[];
  reason: string;
  usageTip: string;
  timing: RoutineTiming;
}

const SYMPTOM_RULES: SymptomRule[] = [
  {
    label: 'Cough, Cold & Sore Throat (Khansi / Gala Kharab)',
    queryPatterns: /(cough|cold|flu|khansi|khasi|sardi|jukam|throat|gala|balgam|phlegm|sinus|fever|bukhar|sharadi)/i,
    productMatchPatterns: /(cough|cold|throat|tulsi|giloy|sitopaladi|chyawanprash|chavanprash|kadha|joshanda|honitus|koflet|vasa|mulethi|ginger|honey|respir|immunity|swasari)/i,
    excludeProductPatterns: /(soap|shampoo|henna|mehndi|deo|deodorant|perfume|face\s*wash|scrub|lipstick|kajal|hair\s*oil)/i,
    followUpChips: ['Dry cough', 'With phlegm / balgam', 'Sore throat'],
    tips: [
      'Take 1 tsp warm honey mixed with a pinch of ginger juice & black pepper twice a day.',
      'Gargle with warm turmeric + rock salt water morning and night to soothe the throat.',
      'Sip warm Tulsi-ginger water throughout the day and avoid cold drinks or curd at night.',
    ],
    reason: 'Supports throat comfort, respiratory relief, and natural seasonal immunity.',
    usageTip: 'Take with lukewarm water after meals as directed on the pack.',
    timing: 'Morning',
  },
  {
    label: 'Acidity, Gas & Indigestion (Pet Me Gas / Acidity)',
    queryPatterns: /(acid|gas|bloat|indigest|stomach|pet|constipat|kabj|kabz|digest|ulcer|heartburn|khatti dakar)/i,
    productMatchPatterns: /(triphala|avipattikar|hingvastak|digest|pachan|churna|gastric|acid|gas|aloe\s*vera\s*juice|amla\s*juice|jeera|ajwain|isabgol|kayam|liver|liv)/i,
    excludeProductPatterns: /(soap|shampoo|henna|mehndi|deo|deodorant|perfume|face\s*wash|scrub|hair\s*oil)/i,
    followUpChips: ['Gas & bloating', 'Burning acidity', 'Constipation / kabz'],
    tips: [
      'Chew 1/2 tsp roasted fennel (saunf) or ajwain with a pinch of black salt after meals.',
      'Sip lukewarm water after eating and avoid heavy, oily, or spicy meals late at night.',
      'Take a gentle 10-minute walk (Shatapavali) after dinner to improve digestion.',
    ],
    reason: 'Helps calm gastric acidity, relieve bloating, and support smooth daily digestion.',
    usageTip: 'Take with lukewarm water after dinner or as advised on the label.',
    timing: 'Night',
  },
  {
    label: 'Joint, Knee & Back Pain (Ghutne / Kamar Dard)',
    queryPatterns: /(joint|knee|back|pain|dard|dukhavo|arthritis|ghutn|kamar|muscle|sprain|stiff|body\s*ache|shoulder|neck)/i,
    productMatchPatterns: /(pain|balm|liniment|mahanarayan|dhanwantharam|nilgiri|eucalyptus|shallaki|guggul|ortho|joint|relief\s*oil|massage\s*oil|peeda|peera)/i,
    excludeProductPatterns: /(soap|shampoo|henna|mehndi|deo|deodorant|perfume|face\s*wash|scrub)/i,
    followUpChips: ['Knee pain', 'Lower back pain', 'Muscle stiffness'],
    tips: [
      'Warm Ayurvedic massage oil slightly and massage gently over the painful joint for 5 minutes.',
      'Apply a warm compress (hot water bag) after oil massage to relax stiff muscles.',
      'Include warm turmeric milk (Haldi Doodh) at night and avoid very cold foods.',
    ],
    reason: 'Traditional topical/herbal support to ease joint stiffness and muscular discomfort.',
    usageTip: 'Massage gently on the affected area twice daily, especially before bedtime.',
    timing: 'Night',
  },
  {
    label: 'Skin Glow, Acne & Pimples',
    queryPatterns: /(skin|acne|pimple|face|glow|dark\s*spot|tan|dull|chehr|muhase|daag|oily\s*skin|dry\s*skin)/i,
    productMatchPatterns: /(face\s*wash|scrub|ubtan|neem|haldi|turmeric|chandan|sandal|kumkumadi|aloe|multani|rose\s*water|skin|glow|charcoal|saffron|kesar)/i,
    excludeProductPatterns: /(deo|deodorant|perfume|hair\s*dye)/i,
    followUpChips: ['Oily & pimple-prone', 'Dry & dull skin', 'Dark spots & tan'],
    tips: [
      'Cleanse gently morning and night with a mild herbal face wash suited to your skin type.',
      'Stay well hydrated (8+ glasses of water) and reduce refined sugar and fried snacks.',
      'Apply pure aloe vera gel or rose water at night to calm redness and support natural glow.',
    ],
    reason: 'Botanical skincare formulation to cleanse pores and support clear, radiant skin.',
    usageTip: 'Use gently morning and night on damp skin, then pat dry.',
    timing: 'Morning',
  },
  {
    label: 'Hair Fall, Dandruff & Scalp Care',
    queryPatterns: /(hair|baal|dandruff|scalp|bald|hairfall|hair\s*fall|grey\s*hair|safed\s*baal)/i,
    productMatchPatterns: /(hair|bhringraj|amla|shikakai|reetha|henna|mehndi|shampoo|scalp|dandruff|onion|rosemary|hibiscus|brahmi)/i,
    excludeProductPatterns: /(deo|deodorant|perfume|face\s*wash|toothpaste)/i,
    followUpChips: ['Heavy hair fall', 'Dandruff & itching', 'Premature greying'],
    tips: [
      'Massage warm herbal hair oil (Bhringraj/Amla) into the scalp 2–3 times a week before washing.',
      'Use lukewarm (not hot) water to wash hair and avoid harsh chemical styling.',
      'Include protein, iron, soaked almonds, and seasonal Amla in your daily diet.',
    ],
    reason: 'Nourishes hair roots and scalp with traditional Ayurvedic botanicals.',
    usageTip: 'Apply gently to scalp & roots 2–3 times weekly as directed on the pack.',
    timing: 'Night',
  },
  {
    label: 'Weakness, Energy & Vitality',
    queryPatterns: /(weak|energy|tired|fatigue|kamjori|stamina|strength|vitamin|iron|hemoglobin|blood|stress|sleep|neend)/i,
    productMatchPatterns: /(ashwagandha|shilajit|shatavari|chyawanprash|tonic|vitamin|iron|haematinic|syrup|energy|vital|amla|giloy|moringa|safed\s*musli)/i,
    excludeProductPatterns: /(soap|shampoo|henna|mehndi|deo|deodorant|perfume|face\s*wash|scrub)/i,
    followUpChips: ['Daily low energy', 'Stress & poor sleep', 'Low iron / weakness'],
    tips: [
      'Start the morning with warm water, soaked almonds/raisins, and a balanced protein-rich breakfast.',
      'Take 7–8 hours of regular sleep and avoid heavy screens 30 minutes before bed.',
      'Practice 10 minutes of deep breathing (Anulom Vilom) daily to restore natural vitality.',
    ],
    reason: 'Supports daily stamina, nutritional balance, and natural energy recovery.',
    usageTip: 'Take daily after breakfast or dinner with warm milk/water as directed.',
    timing: 'Morning',
  },
];

function buildFallbackResponse(
  query: string,
  catalog: CatalogProduct[],
  lang: ConciergeLanguage
): ConciergeResponse {
  const matchedRule = SYMPTOM_RULES.find((rule) => rule.queryPatterns.test(query));

  if (matchedRule) {
    const matchingProducts = catalog
      .filter(
        (p) =>
          matchedRule.productMatchPatterns.test(`${p.name} ${p.category} ${p.description}`) &&
          !(
            matchedRule.excludeProductPatterns &&
            matchedRule.excludeProductPatterns.test(`${p.name} ${p.category}`)
          )
      )
      .slice(0, 3);

    if (matchingProducts.length > 0) {
      return {
        mode: 'smart_fallback',
        language: lang,
        understoodSymptom: matchedRule.label,
        summary: `Here are authentic in-stock Ayurvedic remedies for ${matchedRule.label}, along with practical daily care tips.`,
        followUpChips: matchedRule.followUpChips,
        routine: {
          morning: matchingProducts[0]?.name,
          night: matchingProducts[1]?.name || matchingProducts[0]?.name,
        },
        ayurvedicTips: matchedRule.tips,
        recommendations: matchingProducts.map((p, idx) => ({
          productId: p.id,
          reason: matchedRule.reason,
          usageTip: matchedRule.usageTip,
          timing: idx === 0 ? matchedRule.timing : idx === 1 ? 'Night' : 'As needed',
        })),
      };
    }

    return {
      mode: 'smart_fallback',
      language: lang,
      understoodSymptom: matchedRule.label,
      summary: `We currently do not have a dedicated in-stock remedy specifically for ${matchedRule.label}. Here is the best honest Ayurvedic home guidance you can follow safely.`,
      followUpChips: matchedRule.followUpChips,
      ayurvedicTips: matchedRule.tips,
      recommendations: [],
    };
  }

  return {
    mode: 'smart_fallback',
    language: lang,
    understoodSymptom: query,
    summary:
      'We could not find an exact in-stock remedy for this specific concern right now. Follow these gentle Ayurvedic wellness tips, or tap a follow-up option below for more accurate guidance.',
    followUpChips: ['Cough & Cold', 'Acidity & Gas', 'Joint Pain'],
    ayurvedicTips: [
      'Sip warm water throughout the day to support digestion (Agni) and natural detox.',
      'Prefer fresh, home-cooked warm meals and avoid very cold or heavily processed foods.',
      'If symptoms persist for more than 2–3 days or feel severe, please consult a qualified doctor.',
    ],
    recommendations: [],
  };
}

async function callFreeGeminiCascade(
  apiKey: string,
  parts: Array<Record<string, unknown>>
): Promise<string | null> {
  for (const model of GEMINI_FREE_MODELS) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
          apiKey
        )}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts }],
            generationConfig: {
              temperature: 0.15,
              responseMimeType: 'application/json',
            },
          }),
        }
      );

      if (!res.ok) continue;

      const json = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = json.candidates?.[0]?.content?.parts?.[0]?.text || '';
      if (text.trim()) return text;
    } catch {
      // Try next free model in cascade
    }
  }
  return null;
}

async function callFreeGroqFallback(prompt: string): Promise<string | null> {
  const groqKey = process.env.GROQ_API_KEY;
  if (!groqKey) return null;
  try {
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${groqKey}`,
      },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        temperature: 0.15,
        response_format: { type: 'json_object' },
        messages: [{ role: 'user', content: prompt }],
      }),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    return json.choices?.[0]?.message?.content || null;
  } catch {
    return null;
  }
}

export async function POST(request: NextRequest) {
  try {
    const ip = getTrustedClientIp(request);
    const rate = checkMemoryRateLimit(`ai_concierge:${ip}`, 25, 5 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many requests. Please wait a moment before asking Ayur AI again.' },
        { status: 429 }
      );
    }

    const body = (await request.json()) as {
      query?: string;
      imageBase64?: string;
      imageMimeType?: string;
    };

    const rawQuery = String(body.query || '').trim().slice(0, 400);
    const rawImage = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
    const imageMimeType =
      typeof body.imageMimeType === 'string' && ALLOWED_IMAGE_MIME_TYPES.has(body.imageMimeType)
        ? body.imageMimeType
        : 'image/jpeg';

    const hasImage = rawImage.length > 100 && rawImage.length <= MAX_IMAGE_BASE64_LENGTH;

    if (!hasImage && rawQuery.length < 2) {
      return NextResponse.json(
        { error: 'Please enter or speak your symptom, or upload a photo.' },
        { status: 400 }
      );
    }

    const effectiveQuery =
      rawQuery || 'Identify the Ayurvedic product(s) or handwritten medicine list in this photo.';
    const detectedLang = detectLanguage(rawQuery);

    // 1. Deterministic Typo-Tolerant Medical Emergency Shield (instant, zero latency)
    if (rawQuery) {
      const redFlagResponse = detectMedicalRedFlag(rawQuery, detectedLang);
      if (redFlagResponse) {
        return NextResponse.json(redFlagResponse);
      }
    }

    const catalog = await loadLiveInStockCatalog();
    const apiKey = process.env.GEMINI_API_KEY;

    const catalogLines = catalog
      .map(
        (p) =>
          `${p.id} | ${p.name} | ${p.brand} | ${p.category} | ₹${p.price} | ${p.packSize} | ${p.description}`
      )
      .join('\n');

    const prompt = `You are "AyurSwift Senior Ayurvedic Pharmacist AI" for AyurSwift, a trusted authentic Ayurvedic pharmacy in Bhavnagar, Gujarat, India.
You are capable of answering ANY health, wellness, Ayurveda, diet (Pathya/Apathya), lifestyle (Dinacharya), dosage, skincare, haircare, digestion, immunity, stress, sleep, or medical triage question with extreme accuracy, empathy, and clinical safety — even if the user writes with typos, slang, Hinglish, or Gujarati transliteration.

USER INPUT: "${effectiveQuery}"
${hasImage ? 'USER ALSO ATTACHED A PHOTO (could be an empty Ayurvedic bottle/pouch, product label, or handwritten list of remedies). Carefully read the photo and match exact in-stock items from the catalog below.' : ''}

LIVE IN-STOCK CATALOG (format: id | name | brand | category | price | packSize | description):
${catalogLines}

STRICT PHARMACIST RULES — NEVER VIOLATE:
1. AUTO-LANGUAGE MATCHING: Detect the user's language (Gujarati = "gu", Hindi/Hinglish = "hi", English = "en") and write summary, ayurvedicTips, reason, usageTip, safetyAlert, and followUpChips in THAT SAME language (keep product names as-is). If only a photo was sent, use "en".
2. CRITICAL / EMERGENCY TRIAGE FIRST: If the user's question (even with typos!) describes ANY serious or emergency medical condition (heart attack, chest pain, stroke, breathing difficulty, poisoning, snake/dog bite, severe bleeding, high fever >3 days, pregnancy/infant medication, mental health crisis, severe allergic reaction, unconsciousness, fracture), ALWAYS set "safetyAlert" with clear emergency action (e.g. Call 108 / 112 or consult a doctor immediately), give calm life-saving first-aid/next-step guidance in "ayurvedicTips", and return "recommendations": [] (NEVER sell products in an emergency).
3. ZERO WRONG PRODUCTS: ONLY recommend productIds from the catalog that GENUINELY and DIRECTLY help the user's concern OR directly match the scanned bottle/list. NEVER recommend unrelated items (e.g., never Henna, Soap, Deodorant, or Face Wash for cough, cold, fever, acidity, or joint pain).
4. HONEST NOT-IN-STOCK MODE: If NO product in the catalog genuinely fits (or if the user asked a general knowledge/diet/lifestyle question), return "recommendations": [] and give the best, most accurate, trustworthy Ayurvedic & wellness guidance.
5. SMART FOLLOW-UP CHIPS: Provide 2 to 3 short, tap-friendly refinement chips (max 4 words each) to help narrow the concern. Return [] if safetyAlert is set.
6. MORNING / NIGHT ROUTINE: When recommending products (max 3), assign "timing": "Morning" | "Night" | "As needed", and fill "routine": { "morning": "...", "night": "..." } when helpful.

Return ONLY valid JSON with this exact schema:
{
  "language": "gu" | "hi" | "en",
  "understoodSymptom": "Short clear label of what you understood or scanned",
  "summary": "2-3 concise, warm, trustworthy pharmacist sentences in the user's language",
  "safetyAlert": "Optional string ONLY if doctor-first or emergency caution is needed, else empty string",
  "followUpChips": ["Chip 1", "Chip 2", "Chip 3"],
  "routine": { "morning": "Short morning step if applicable", "night": "Short night step if applicable" },
  "ayurvedicTips": ["Practical tip 1", "Practical tip 2", "Practical tip 3"],
  "recommendations": [
    {
      "productId": "exact_id_from_catalog",
      "reason": "1 crisp pharmacist sentence on why this fits",
      "usageTip": "Practical safe dosage/application tip",
      "timing": "Morning"
    }
  ]
}`;

    const parts: Array<Record<string, unknown>> = [{ text: prompt }];
    if (hasImage) {
      parts.push({
        inline_data: {
          mime_type: imageMimeType,
          data: rawImage,
        },
      });
    }

    let rawText: string | null = null;
    if (apiKey) {
      rawText = await callFreeGeminiCascade(apiKey, parts);
    }
    if (!rawText && !hasImage) {
      rawText = await callFreeGroqFallback(prompt);
    }

    if (!rawText) {
      return NextResponse.json(buildFallbackResponse(effectiveQuery, catalog, detectedLang));
    }

    const parsed = JSON.parse(rawText) as Partial<ConciergeResponse>;

    const validIds = new Set(catalog.map((p) => p.id));
    const safetyAlert =
      typeof parsed.safetyAlert === 'string' && parsed.safetyAlert.trim().length > 0
        ? parsed.safetyAlert.trim()
        : undefined;

    const cleanRecs: ConciergeRecommendation[] = safetyAlert
      ? []
      : (parsed.recommendations || [])
          .filter((r) => r && typeof r.productId === 'string' && validIds.has(r.productId))
          .slice(0, 3)
          .map((r) => ({
            productId: r.productId,
            reason: String(r.reason || 'Matched to your Ayurvedic need.'),
            usageTip: String(r.usageTip || 'Follow label directions or consult a practitioner.'),
            timing:
              r.timing === 'Morning' || r.timing === 'Night' || r.timing === 'As needed'
                ? r.timing
                : 'As needed',
          }));

    const cleanTips = (parsed.ayurvedicTips || [])
      .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
      .slice(0, 4);

    const cleanChips = safetyAlert
      ? []
      : (parsed.followUpChips || [])
          .filter((c): c is string => typeof c === 'string' && c.trim().length > 0)
          .slice(0, 3);

    const lang: ConciergeLanguage =
      parsed.language === 'gu' || parsed.language === 'hi' || parsed.language === 'en'
        ? parsed.language
        : detectedLang;

    const cleanRoutine: ConciergeRoutine | undefined =
      parsed.routine && (parsed.routine.morning || parsed.routine.night)
        ? {
            morning: parsed.routine.morning ? String(parsed.routine.morning).trim() : undefined,
            night: parsed.routine.night ? String(parsed.routine.night).trim() : undefined,
          }
        : undefined;

    return NextResponse.json({
      mode: 'ai',
      language: lang,
      understoodSymptom: String(parsed.understoodSymptom || effectiveQuery),
      summary: String(
        parsed.summary ||
          'Here is your personalized Ayurvedic guidance based on your concern.'
      ),
      ...(safetyAlert ? { safetyAlert } : {}),
      followUpChips: cleanChips,
      ...(cleanRoutine ? { routine: cleanRoutine } : {}),
      ayurvedicTips:
        cleanTips.length > 0
          ? cleanTips
          : [
              'Drink warm water and eat fresh, light home-cooked meals.',
              'If symptoms persist beyond 2–3 days, consult a qualified doctor.',
            ],
      recommendations: cleanRecs,
    } satisfies ConciergeResponse);
  } catch {
    const catalog = await loadLiveInStockCatalog();
    return NextResponse.json(
      buildFallbackResponse('general ayurvedic wellness', catalog, 'en')
    );
  }
}
