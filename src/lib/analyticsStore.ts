import fs from 'fs';
import os from 'os';
import path from 'path';
import { getSupabaseAdminClient } from '@/lib/serverSecurity';

function getIstDateKeySafe(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

const ANALYTICS_ROW_ID = 'app_analytics_v1';
const ACTIVE_WINDOW_MS = 2 * 60 * 1000; // 2 minutes = "Live Active Now"
const PRUNE_ACTIVE_MS = 5 * 60 * 1000;
const MAX_DAILY_DAYS = 400; // > 1 full year
const MAX_INSTALLED_IDS = 5000;

export interface AnalyticsSummary {
  activeNow: number;
  activeInApp: number;
  activeInBrowser: number;
  todayVisitors: number;
  monthVisitors: number;
  yearVisitors: number;
  totalDownloads: number;
  todayDownloads: number;
  monthDownloads: number;
  yearDownloads: number;
  updatedAt: string;
}

interface ActiveDeviceRecord {
  lastSeen: number;
  installed: boolean;
  platform: string;
}

interface DailyStatRecord {
  visitors: number;
  installs: number;
  seenIds?: string[];
}

interface StoredAnalyticsState {
  activeDevices: Record<string, ActiveDeviceRecord>;
  installedDevices: Record<string, { installedAt: string; platform: string }>;
  installsOverflow: number;
  dailyStats: Record<string, DailyStatRecord>;
  updatedAt: string;
}

const DEFAULT_STATE: StoredAnalyticsState = {
  activeDevices: {},
  installedDevices: {},
  installsOverflow: 0,
  dailyStats: {},
  updatedAt: '',
};

let cachedState: { data: StoredAnalyticsState; expiresAt: number } | null = null;
const CACHE_TTL_MS = 3_000;

function getLocalFilePath(): string {
  return path.join(os.tmpdir(), 'ayurswift_analytics_v1.json');
}

function normalizeState(
  raw?: Partial<StoredAnalyticsState> | null,
  todayKey?: string
): StoredAnalyticsState {
  const now = Date.now();
  const activeDevices: Record<string, ActiveDeviceRecord> = {};
  if (raw?.activeDevices && typeof raw.activeDevices === 'object') {
    for (const [id, rec] of Object.entries(raw.activeDevices)) {
      if (rec && typeof rec.lastSeen === 'number' && now - rec.lastSeen <= PRUNE_ACTIVE_MS) {
        activeDevices[id] = {
          lastSeen: rec.lastSeen,
          installed: Boolean(rec.installed),
          platform: typeof rec.platform === 'string' ? rec.platform : 'unknown',
        };
      }
    }
  }

  const installedDevices: Record<string, { installedAt: string; platform: string }> = {};
  if (raw?.installedDevices && typeof raw.installedDevices === 'object') {
    for (const [id, rec] of Object.entries(raw.installedDevices)) {
      if (rec && typeof rec.installedAt === 'string') {
        installedDevices[id] = {
          installedAt: rec.installedAt,
          platform: typeof rec.platform === 'string' ? rec.platform : 'unknown',
        };
      }
    }
  }

  const dailyStats: Record<string, DailyStatRecord> = {};
  if (raw?.dailyStats && typeof raw.dailyStats === 'object') {
    const keys = Object.keys(raw.dailyStats).sort().slice(-MAX_DAILY_DAYS);
    for (const k of keys) {
      const rec = raw.dailyStats[k];
      if (!rec) continue;
      dailyStats[k] = {
        visitors: Math.max(0, Number(rec.visitors) || 0),
        installs: Math.max(0, Number(rec.installs) || 0),
        // Only retain seenIds for today's dateKey to keep JSON compact
        seenIds:
          todayKey && k === todayKey && Array.isArray(rec.seenIds)
            ? rec.seenIds.filter((s): s is string => typeof s === 'string')
            : undefined,
      };
    }
  }

  return {
    activeDevices,
    installedDevices,
    installsOverflow: Math.max(0, Number(raw?.installsOverflow) || 0),
    dailyStats,
    updatedAt: typeof raw?.updatedAt === 'string' ? raw.updatedAt : '',
  };
}

async function loadState(bypassCache = false): Promise<StoredAnalyticsState> {
  const now = Date.now();
  const todayKey = getIstDateKeySafe(new Date(now));
  if (!bypassCache && cachedState && cachedState.expiresAt > now) {
    return cachedState.data;
  }

  const supabase = getSupabaseAdminClient();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('store_settings')
        .select('config')
        .eq('id', ANALYTICS_ROW_ID)
        .maybeSingle();

      if (!error && data?.config && typeof data.config === 'object') {
        const norm = normalizeState(data.config as Partial<StoredAnalyticsState>, todayKey);
        cachedState = { data: norm, expiresAt: now + CACHE_TTL_MS };
        return norm;
      }
    } catch {}
  }

  try {
    const p = getLocalFilePath();
    if (fs.existsSync(p)) {
      const parsed = JSON.parse(fs.readFileSync(p, 'utf-8')) as Partial<StoredAnalyticsState>;
      const norm = normalizeState(parsed, todayKey);
      cachedState = { data: norm, expiresAt: now + CACHE_TTL_MS };
      return norm;
    }
  } catch {}

  return { ...DEFAULT_STATE };
}

async function saveState(state: StoredAnalyticsState): Promise<void> {
  const todayKey = getIstDateKeySafe(new Date());
  const clean = normalizeState(
    { ...state, updatedAt: new Date().toISOString() },
    todayKey
  );
  cachedState = { data: clean, expiresAt: Date.now() + CACHE_TTL_MS };

  const supabase = getSupabaseAdminClient();
  if (supabase) {
    try {
      await supabase.from('store_settings').upsert({
        id: ANALYTICS_ROW_ID,
        config: clean,
        updated_at: clean.updatedAt,
      });
    } catch {}
  }

  try {
    fs.writeFileSync(getLocalFilePath(), JSON.stringify(clean), 'utf-8');
  } catch {}
}

export async function recordAnalyticsEvent(params: {
  deviceId: string;
  event: 'heartbeat' | 'install';
  isStandalone: boolean;
  platform: string;
}): Promise<void> {
  const nowMs = Date.now();
  const dateKey = getIstDateKeySafe(new Date(nowMs));
  const state = await loadState(true);

  if (!state.dailyStats[dateKey]) {
    state.dailyStats[dateKey] = { visitors: 0, installs: 0, seenIds: [] };
  }
  const todayRec = state.dailyStats[dateKey];
  if (!Array.isArray(todayRec.seenIds)) todayRec.seenIds = [];

  if (!todayRec.seenIds.includes(params.deviceId)) {
    todayRec.seenIds.push(params.deviceId);
    todayRec.visitors += 1;
  }

  state.activeDevices[params.deviceId] = {
    lastSeen: nowMs,
    installed: params.isStandalone || params.event === 'install',
    platform: params.platform,
  };

  if (params.event === 'install' || params.isStandalone) {
    if (!state.installedDevices[params.deviceId]) {
      const keys = Object.keys(state.installedDevices);
      if (keys.length >= MAX_INSTALLED_IDS) {
        delete state.installedDevices[keys[0]];
        state.installsOverflow += 1;
      }
      state.installedDevices[params.deviceId] = {
        installedAt: new Date(nowMs).toISOString(),
        platform: params.platform,
      };
      todayRec.installs += 1;
    }
  }

  await saveState(state);
}

export async function getAnalyticsSummary(): Promise<AnalyticsSummary> {
  const nowMs = Date.now();
  const todayKey = getIstDateKeySafe(new Date(nowMs));
  const monthPrefix = todayKey.slice(0, 7); // YYYY-MM
  const yearPrefix = todayKey.slice(0, 4); // YYYY

  const state = await loadState(true);

  let activeNow = 0;
  let activeInApp = 0;
  let activeInBrowser = 0;
  for (const rec of Object.values(state.activeDevices)) {
    if (nowMs - rec.lastSeen <= ACTIVE_WINDOW_MS) {
      activeNow += 1;
      if (rec.installed) activeInApp += 1;
      else activeInBrowser += 1;
    }
  }

  let todayVisitors = 0;
  let monthVisitors = 0;
  let yearVisitors = 0;
  let todayDownloads = 0;
  let monthDownloads = 0;
  let yearDownloads = 0;

  for (const [dateKey, rec] of Object.entries(state.dailyStats)) {
    const v = rec.visitors || 0;
    const inst = rec.installs || 0;
    if (dateKey === todayKey) {
      todayVisitors += v;
      todayDownloads += inst;
    }
    if (dateKey.startsWith(monthPrefix)) {
      monthVisitors += v;
      monthDownloads += inst;
    }
    if (dateKey.startsWith(yearPrefix)) {
      yearVisitors += v;
      yearDownloads += inst;
    }
  }

  const totalDownloads =
    Object.keys(state.installedDevices).length + (state.installsOverflow || 0);

  return {
    activeNow,
    activeInApp,
    activeInBrowser,
    todayVisitors,
    monthVisitors,
    yearVisitors,
    totalDownloads,
    todayDownloads,
    monthDownloads,
    yearDownloads,
    updatedAt: state.updatedAt || new Date(nowMs).toISOString(),
  };
}
