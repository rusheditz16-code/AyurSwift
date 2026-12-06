import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import {
  E2E_BASE_URL,
  E2E_HOST,
  E2E_PORT,
  EFFECTIVE_BASE_URL,
  PROJECT_ROOT,
  TIMEOUTS,
} from './config.mjs';

function delay(ms) {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    timer.unref?.();
  });
}

export async function isPortInUse(port, host = '127.0.0.1') {
  return new Promise((resolve) => {
    const socket = net.createConnection({ port, host });
    const timer = setTimeout(() => {
      socket.destroy();
      resolve(false);
    }, 500);
    timer.unref?.();
    socket.once('connect', () => {
      clearTimeout(timer);
      socket.destroy();
      resolve(true);
    });
    socket.once('error', () => {
      clearTimeout(timer);
      resolve(false);
    });
  });
}

export function killProcessTree(pid) {
  if (!pid) return;
  if (process.platform === 'win32') {
    spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], {
      stdio: 'ignore',
      windowsHide: true,
    });
  } else {
    try {
      process.kill(-pid, 'SIGKILL');
    } catch {
      try {
        process.kill(pid, 'SIGKILL');
      } catch {}
    }
  }
}

async function waitForHttpReady(baseUrl, timeoutMs, procState) {
  const deadline = Date.now() + timeoutMs;
  let lastErr = '';
  while (Date.now() < deadline) {
    if (procState && procState.exited) {
      throw new Error(
        `Next.js server exited prematurely with code ${procState.code}.\nStdout:\n${procState.stdout}\nStderr:\n${procState.stderr}`
      );
    }
    try {
      const res = await fetch(`${baseUrl}/api/health`, {
        signal: AbortSignal.timeout(2500),
      });
      if (res.ok) return;
      lastErr = `HTTP ${res.status}`;
    } catch (err) {
      lastErr = err instanceof Error ? err.message : String(err);
    }
    await delay(200);
  }
  throw new Error(
    `Timed out waiting for ${baseUrl}/api/health after ${timeoutMs}ms (last error: ${lastErr}).`
  );
}

export async function ensureServer() {
  if (E2E_BASE_URL) {
    await waitForHttpReady(EFFECTIVE_BASE_URL, 10000, null);
    return {
      baseUrl: EFFECTIVE_BASE_URL,
      managed: false,
      close: async () => {},
    };
  }

  if (E2E_PORT === 3099) {
    throw new Error('Refusing to start E2E server on reserved port 3099.');
  }

  const buildIdPath = path.join(PROJECT_ROOT, '.next', 'BUILD_ID');
  if (!fs.existsSync(buildIdPath)) {
    throw new Error(
      `Missing ${buildIdPath}. Run a local production build before running E2E tests.`
    );
  }

  const nextBin = path.join(PROJECT_ROOT, 'node_modules', 'next', 'dist', 'bin', 'next');
  if (!fs.existsSync(nextBin)) {
    throw new Error(`Missing Next.js binary at ${nextBin}`);
  }

  if (await isPortInUse(E2E_PORT, E2E_HOST)) {
    throw new Error(
      `Port ${E2E_PORT} on ${E2E_HOST} is already in use. Stop the conflicting process or pass E2E_PORT / E2E_BASE_URL.`
    );
  }

  const procState = { exited: false, code: null, stdout: '', stderr: '' };
  const child = spawn(
    process.execPath,
    [nextBin, 'start', '-p', String(E2E_PORT), '-H', E2E_HOST],
    {
      cwd: PROJECT_ROOT,
      env: { ...process.env, NODE_ENV: 'production' },
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    }
  );

  child.stdout?.on('data', (chunk) => {
    procState.stdout = (procState.stdout + chunk.toString()).slice(-8000);
  });
  child.stderr?.on('data', (chunk) => {
    procState.stderr = (procState.stderr + chunk.toString()).slice(-8000);
  });
  child.once('exit', (code) => {
    procState.exited = true;
    procState.code = code;
  });

  let closed = false;
  const close = async () => {
    if (closed) return;
    closed = true;
    if (!procState.exited && child.pid) {
      killProcessTree(child.pid);
      await delay(150);
    }
  };

  try {
    await waitForHttpReady(EFFECTIVE_BASE_URL, TIMEOUTS.serverStartMs, procState);
  } catch (err) {
    await close();
    throw err;
  }

  return {
    baseUrl: EFFECTIVE_BASE_URL,
    managed: true,
    pid: child.pid,
    close,
  };
}
