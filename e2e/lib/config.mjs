import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const PROJECT_ROOT = path.resolve(__dirname, '..', '..');
export const E2E_ROOT = path.resolve(__dirname, '..');

export const E2E_HOST = process.env.E2E_HOST || '127.0.0.1';
export const E2E_PORT = Number(process.env.E2E_PORT || '3101');
export const E2E_BASE_URL = (process.env.E2E_BASE_URL || '').replace(/\/+$/, '');
export const EFFECTIVE_BASE_URL = E2E_BASE_URL || `http://${E2E_HOST}:${E2E_PORT}`;

export const TIMEOUTS = {
  serverStartMs: Number(process.env.E2E_SERVER_TIMEOUT_MS || '30000'),
  browserLaunchMs: 15000,
  cdpCommandMs: 12000,
  navigationMs: 15000,
  waitMs: 10000,
  testMs: Number(process.env.E2E_TEST_TIMEOUT_MS || '45000'),
};

export const BUDGETS = {
  coldLoadMs: 3000,
  fcpDesktopMs: 1500,
  lcpDesktopMs: 2500,
  fcpMobile3gMs: 1800,
  lcpMobile3gMs: 2800,
  brandAssetsCombinedBytes: 40 * 1024,
  adminInitialJsBytes: 250 * 1024,
  imageAspectTolerance: 0.02,
  rowHeightVariancePx: 2,
  minSquareNaturalPx: 300,
  minApiSquareNaturalPx: 400,
};

export const VIEWPORTS = {
  desktop: { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false },
  mobile: { width: 390, height: 844, deviceScaleFactor: 2, mobile: true },
};

export const NETWORK_PROFILES = {
  fast3g: {
    offline: false,
    latency: 150,
    downloadThroughput: Math.floor((1.6 * 1024 * 1024) / 8), // 204,800 B/s
    uploadThroughput: Math.floor((750 * 1024) / 8), // 96,000 B/s
  },
  broadband: {
    offline: false,
    latency: 15,
    downloadThroughput: 5 * 1024 * 1024,
    uploadThroughput: 2 * 1024 * 1024,
  },
};

export function detectBrowserPath() {
  const override = process.env.E2E_BROWSER_PATH;
  if (override && fs.existsSync(override)) {
    return override;
  }

  const candidates = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    process.env.LOCALAPPDATA
      ? path.join(process.env.LOCALAPPDATA, 'Google\\Chrome\\Application\\chrome.exe')
      : '',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter(Boolean);

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }

  throw new Error(
    `No Chromium/Chrome/Edge executable found. Checked: ${candidates.join(', ')}. Set E2E_BROWSER_PATH.`
  );
}
