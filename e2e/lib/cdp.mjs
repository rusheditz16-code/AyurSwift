import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { detectBrowserPath, TIMEOUTS, VIEWPORTS } from './config.mjs';
import { createR4Router, createTracker } from './intercept.mjs';
import { killProcessTree } from './server.mjs';

export function delay(ms) {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    timer.unref?.();
  });
}

export function withTimeout(promise, ms, label = 'operation') {
  let timer;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`Timed out after ${ms}ms waiting for ${label}`));
    }, ms);
    timer.unref?.();
  });
  return Promise.race([promise, timeoutPromise]).finally(() => {
    clearTimeout(timer);
  });
}

async function waitForDevToolsActivePort(userDataDir, timeoutMs, procState) {
  const filePath = path.join(userDataDir, 'DevToolsActivePort');
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (procState.exited) {
      throw new Error(
        `Browser exited before DevToolsActivePort appeared (code ${procState.code}).\nStderr: ${procState.stderr}`
      );
    }
    if (fs.existsSync(filePath)) {
      try {
        const content = fs.readFileSync(filePath, 'utf8').trim();
        const lines = content.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
        if (lines.length >= 2 && /^\d+$/.test(lines[0])) {
          return { port: Number(lines[0]), wsPath: lines[1] };
        }
      } catch {
        // Windows may lock DevToolsActivePort briefly while Chrome writes it
      }
    }
    await delay(50);
  }
  throw new Error(`Timed out waiting for DevToolsActivePort in ${userDataDir}`);
}

const KEY_CODES = {
  Escape: { key: 'Escape', code: 'Escape', keyCode: 27 },
  Enter: { key: 'Enter', code: 'Enter', keyCode: 13, text: '\r' },
  Tab: { key: 'Tab', code: 'Tab', keyCode: 9 },
  '/': { key: '/', code: 'Slash', keyCode: 191, text: '/' },
  k: { key: 'k', code: 'KeyK', keyCode: 75, text: 'k' },
};

const PERF_INIT_SCRIPT = `
(() => {
  window.__e2ePerf = { fcp: null, lcp: null, lcpEntries: [] };
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (entry.name === 'first-contentful-paint' && window.__e2ePerf.fcp === null) {
          window.__e2ePerf.fcp = entry.startTime;
        }
      }
    }).observe({ type: 'paint', buffered: true });
  } catch {}
  try {
    new PerformanceObserver((list) => {
      const entries = list.getEntries();
      if (entries.length > 0) {
        const last = entries[entries.length - 1];
        window.__e2ePerf.lcp = last.startTime;
        window.__e2ePerf.lcpEntries.push(last.startTime);
      }
    }).observe({ type: 'largest-contentful-paint', buffered: true });
  } catch {}
})();
`;

export async function launchBrowser(options = {}) {
  const browserPath = detectBrowserPath();
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ayur-e2e-'));
  const headless = options.headless !== false;

  const args = [
    ...(headless ? ['--headless=new'] : []),
    '--remote-debugging-port=0',
    `--user-data-dir=${userDataDir}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-background-networking',
    '--disable-component-update',
    '--disable-sync',
    '--disable-features=Translate,OptimizationHints',
    '--disable-gpu',
    '--mute-audio',
    '--window-size=1280,800',
    'about:blank',
  ];

  const procState = { exited: false, code: null, stderr: '' };
  const child = spawn(browserPath, args, {
    stdio: ['ignore', 'ignore', 'pipe'],
    windowsHide: true,
  });
  child.stderr?.on('data', (d) => {
    procState.stderr = (procState.stderr + d.toString()).slice(-4000);
  });
  child.once('exit', (code) => {
    procState.exited = true;
    procState.code = code;
  });

  let ws;
  let nextId = 1;
  const pending = new Map();
  const listeners = new Map(); // sessionId -> Map(method -> Set<fn>)

  function emitEvent(sessionId, method, params) {
    const map = listeners.get(sessionId || '');
    if (!map) return;
    const set = map.get(method);
    if (!set) return;
    for (const fn of [...set]) {
      try {
        fn(params, sessionId);
      } catch {}
    }
  }

  function onEvent(method, fn, sessionId = '') {
    const key = sessionId || '';
    let map = listeners.get(key);
    if (!map) {
      map = new Map();
      listeners.set(key, map);
    }
    let set = map.get(method);
    if (!set) {
      set = new Set();
      map.set(method, set);
    }
    set.add(fn);
    return () => {
      set.delete(fn);
    };
  }

  function send(method, params = {}, sessionId = undefined, timeoutMs = TIMEOUTS.cdpCommandMs) {
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      return Promise.reject(new Error(`CDP WebSocket closed before ${method}`));
    }
    const id = nextId++;
    const payload = sessionId ? { id, method, params, sessionId } : { id, method, params };
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error(`CDP command ${method} timed out after ${timeoutMs}ms`));
      }, timeoutMs);
      timer.unref?.();
      pending.set(id, { resolve, reject, timer, method });
      try {
        ws.send(JSON.stringify(payload));
      } catch (err) {
        clearTimeout(timer);
        pending.delete(id);
        reject(err);
      }
    });
  }

  let closed = false;
  async function close() {
    if (closed) return;
    closed = true;
    try {
      if (ws && ws.readyState === WebSocket.OPEN) {
        await withTimeout(send('Browser.close', {}, undefined, 1500), 1500, 'Browser.close').catch(
          () => {}
        );
      }
    } catch {}
    try {
      ws?.close();
    } catch {}
    for (const [, p] of pending) {
      clearTimeout(p.timer);
      p.reject(new Error('Browser closed'));
    }
    pending.clear();
    listeners.clear();
    if (!procState.exited && child.pid) {
      killProcessTree(child.pid);
      await delay(150);
    }
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true, maxRetries: 6, retryDelay: 100 });
    } catch {}
  }

  try {
    const { port, wsPath } = await waitForDevToolsActivePort(
      userDataDir,
      TIMEOUTS.browserLaunchMs,
      procState
    );
    const wsUrl = `ws://127.0.0.1:${port}${wsPath}`;
    ws = new WebSocket(wsUrl);
    await withTimeout(
      new Promise((resolve, reject) => {
        ws.addEventListener('open', resolve, { once: true });
        ws.addEventListener('error', (e) => reject(e.error || new Error('CDP WebSocket error')), {
          once: true,
        });
      }),
      TIMEOUTS.browserLaunchMs,
      'CDP WebSocket connect'
    );

    ws.addEventListener('message', (event) => {
      let msg;
      try {
        msg = JSON.parse(String(event.data));
      } catch {
        return;
      }
      if (msg.id !== undefined) {
        const entry = pending.get(msg.id);
        if (!entry) return;
        pending.delete(msg.id);
        clearTimeout(entry.timer);
        if (msg.error) {
          entry.reject(new Error(`CDP ${entry.method} failed: ${msg.error.message}`));
        } else {
          entry.resolve(msg.result || {});
        }
      } else if (msg.method) {
        emitEvent(msg.sessionId || '', msg.method, msg.params || {});
      }
    });

    ws.addEventListener('close', () => {
      for (const [, p] of pending) {
        clearTimeout(p.timer);
        p.reject(new Error('CDP WebSocket closed'));
      }
      pending.clear();
    });
  } catch (err) {
    await close();
    throw err;
  }

  async function newPage(pageOpts = {}) {
    const baseUrl = pageOpts.baseUrl;
    if (!baseUrl) {
      throw new Error('newPage requires { baseUrl }');
    }

    const { browserContextId } = await send('Target.createBrowserContext');
    const { targetId } = await send('Target.createTarget', {
      url: 'about:blank',
      browserContextId,
    });
    const { sessionId } = await send('Target.attachToTarget', {
      targetId,
      flatten: true,
    });

    const tracker = createTracker();
    const router = createR4Router({
      baseUrl,
      initialConsentAccepted: pageOpts.consentAccepted ?? true,
      tracker,
    });

    const errors = [];
    const consoleErrors = [];
    const dialogs = [];
    const networkRequests = new Map();
    const networkTimeline = [];
    let dialogQueue = [];
    let dialogHandler = null;
    const childSessions = new Set();
    const unsubs = [];

    await Promise.all([
      send('Page.enable', {}, sessionId),
      send('Network.enable', {}, sessionId),
      send('Runtime.enable', {}, sessionId),
      send('Log.enable', {}, sessionId),
      send('DOM.enable', {}, sessionId),
    ]);

    const vp = pageOpts.viewport || VIEWPORTS.desktop;
    await send(
      'Emulation.setDeviceMetricsOverride',
      {
        width: vp.width,
        height: vp.height,
        deviceScaleFactor: vp.deviceScaleFactor ?? 1,
        mobile: Boolean(vp.mobile),
      },
      sessionId
    );

    if (pageOpts.networkProfile) {
      await send('Network.emulateNetworkConditions', pageOpts.networkProfile, sessionId);
    }

    if (pageOpts.cacheDisabled) {
      await send('Network.setCacheDisabled', { cacheDisabled: true }, sessionId);
    }

    await send(
      'Page.addScriptToEvaluateOnNewDocument',
      {
        source: `${PERF_INIT_SCRIPT}\n${pageOpts.initScript || ''}`,
      },
      sessionId
    );

    // Enable Fetch R4 interception on main session + auto-attach popups/workers
    await send(
      'Fetch.enable',
      { patterns: [{ urlPattern: '*', requestStage: 'Request' }] },
      sessionId
    );

    unsubs.push(
      onEvent(
        'Fetch.requestPaused',
        (ev) => {
          router.onRequestPaused(send, sessionId, ev);
        },
        sessionId
      )
    );

    unsubs.push(
      onEvent(
        'Target.attachedToTarget',
        async (ev) => {
          const childSessionId = ev.sessionId;
          const targetType = ev.targetInfo?.type;
          childSessions.add(childSessionId);
          try {
            if (targetType === 'page' || targetType === 'iframe') {
              await send(
                'Fetch.enable',
                { patterns: [{ urlPattern: '*', requestStage: 'Request' }] },
                childSessionId
              );
              const u = onEvent(
                'Fetch.requestPaused',
                (reqEv) => {
                  router.onRequestPaused(send, childSessionId, reqEv);
                },
                childSessionId
              );
              unsubs.push(u);
            }
          } catch {}
          await send('Runtime.runIfWaitingForDebugger', {}, childSessionId).catch(() => {});
        },
        sessionId
      )
    );

    await send(
      'Target.setAutoAttach',
      { autoAttach: true, waitForDebuggerOnStart: true, flatten: true },
      sessionId
    ).catch(() => {});

    unsubs.push(
      onEvent(
        'Runtime.exceptionThrown',
        (ev) => {
          const text =
            ev.exceptionDetails?.exception?.description ||
            ev.exceptionDetails?.text ||
            'Uncaught Runtime exception';
          errors.push(text);
        },
        sessionId
      )
    );

    unsubs.push(
      onEvent(
        'Runtime.consoleAPICalled',
        (ev) => {
          if (ev.type === 'error') {
            const msg = (ev.args || [])
              .map((a) => a.value ?? a.description ?? '')
              .join(' ')
              .trim();
            if (msg) consoleErrors.push(msg);
          }
        },
        sessionId
      )
    );

    unsubs.push(
      onEvent(
        'Log.entryAdded',
        (ev) => {
          if (ev.entry?.level === 'error') {
            consoleErrors.push(ev.entry.text || 'Log error');
          }
        },
        sessionId
      )
    );

    unsubs.push(
      onEvent(
        'Page.javascriptDialogOpening',
        async (ev) => {
          dialogs.push({ type: ev.type, message: ev.message, defaultPrompt: ev.defaultPrompt });
          let decision = { accept: ev.type !== 'prompt', promptText: '' };
          if (dialogHandler) {
            decision = (await dialogHandler(ev)) || decision;
          } else if (dialogQueue.length > 0) {
            decision = dialogQueue.shift();
          }
          await send(
            'Page.handleJavaScriptDialog',
            {
              accept: decision.accept !== false,
              ...(decision.promptText !== undefined ? { promptText: String(decision.promptText) } : {}),
            },
            sessionId
          ).catch(() => {});
        },
        sessionId
      )
    );

    unsubs.push(
      onEvent(
        'Network.requestWillBeSent',
        (ev) => {
          const rec = {
            requestId: ev.requestId,
            url: ev.request?.url || '',
            method: ev.request?.method || 'GET',
            type: ev.type || '',
            timestamp: ev.timestamp,
            wallTime: ev.wallTime,
            status: null,
            mimeType: null,
            encodedDataLength: 0,
            failed: false,
          };
          networkRequests.set(ev.requestId, rec);
          networkTimeline.push(rec);
        },
        sessionId
      )
    );

    unsubs.push(
      onEvent(
        'Network.responseReceived',
        (ev) => {
          const rec = networkRequests.get(ev.requestId);
          if (rec) {
            rec.status = ev.response?.status ?? null;
            rec.mimeType = ev.response?.mimeType ?? null;
          }
        },
        sessionId
      )
    );

    unsubs.push(
      onEvent(
        'Network.loadingFinished',
        (ev) => {
          const rec = networkRequests.get(ev.requestId);
          if (rec) {
            rec.encodedDataLength = ev.encodedDataLength ?? 0;
          }
        },
        sessionId
      )
    );

    unsubs.push(
      onEvent(
        'Network.loadingFailed',
        (ev) => {
          const rec = networkRequests.get(ev.requestId);
          if (rec) {
            rec.failed = true;
            rec.errorText = ev.errorText || '';
          }
        },
        sessionId
      )
    );

    async function evaluate(fn, ...args) {
      const serializedArgs = args.map((a) => JSON.stringify(a)).join(', ');
      const expression =
        typeof fn === 'function'
          ? `(${fn.toString()})(${serializedArgs})`
          : String(fn);

      const res = await send(
        'Runtime.evaluate',
        {
          expression,
          awaitPromise: true,
          returnByValue: true,
        },
        sessionId
      );
      if (res.exceptionDetails) {
        const msg =
          res.exceptionDetails.exception?.description ||
          res.exceptionDetails.text ||
          'Evaluation threw';
        throw new Error(`Browser evaluate error: ${msg}`);
      }
      return res.result?.value;
    }

    async function waitFor(fn, arg = undefined, opts = {}) {
      const timeout = opts.timeout ?? TIMEOUTS.waitMs;
      const interval = opts.interval ?? 50;
      const label = opts.label || 'condition';
      const deadline = Date.now() + timeout;
      let lastError = null;
      while (Date.now() < deadline) {
        try {
          const val = await evaluate(fn, arg);
          if (val) return val;
          lastError = null;
        } catch (err) {
          lastError = err;
        }
        await delay(interval);
      }
      throw new Error(
        `Timed out after ${timeout}ms waiting for ${label}${
          lastError ? ` (last error: ${lastError.message})` : ''
        }`
      );
    }

    async function waitForSelector(selector, opts = {}) {
      const visible = opts.visible !== false;
      return waitFor(
        ({ sel, mustBeVisible }) => {
          const el = document.querySelector(sel);
          if (!el) return false;
          if (!mustBeVisible) return true;
          const style = getComputedStyle(el);
          if (style.display === 'none' || style.visibility === 'hidden') return false;
          const rect = el.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0;
        },
        { sel: selector, mustBeVisible: visible },
        { timeout: opts.timeout ?? TIMEOUTS.waitMs, label: `selector ${selector}` }
      );
    }

    async function waitForHidden(selector, opts = {}) {
      return waitFor(
        (sel) => {
          const el = document.querySelector(sel);
          if (!el) return true;
          const style = getComputedStyle(el);
          if (style.display === 'none' || style.visibility === 'hidden') return true;
          const rect = el.getBoundingClientRect();
          return rect.width === 0 || rect.height === 0;
        },
        selector,
        { timeout: opts.timeout ?? TIMEOUTS.waitMs, label: `hidden ${selector}` }
      );
    }

    async function goto(pathOrUrl, opts = {}) {
      const targetUrl = pathOrUrl.startsWith('http')
        ? pathOrUrl
        : `${baseUrl}${pathOrUrl.startsWith('/') ? '' : '/'}${pathOrUrl}`;
      const timeout = opts.timeout ?? TIMEOUTS.navigationMs;

      const loadPromise = new Promise((resolve) => {
        const unsub = onEvent(
          'Page.loadEventFired',
          () => {
            unsub();
            resolve();
          },
          sessionId
        );
      });

      await send('Page.navigate', { url: targetUrl }, sessionId, timeout);
      await withTimeout(loadPromise, timeout, `Page.loadEventFired (${targetUrl})`);
      // Wait for React hydration root to attach (__reactProps$ / __reactFiber$)
      await waitFor(
        () => {
          if (document.readyState !== 'complete' || !document.body || document.body.children.length === 0) {
            return false;
          }
          const els = document.querySelectorAll('button, input, a, header, main');
          for (const el of els) {
            for (const k of Object.keys(el)) {
              if (k.startsWith('__reactProps$') || k.startsWith('__reactFiber$')) {
                return true;
              }
            }
          }
          return false;
        },
        undefined,
        { timeout, label: `React hydration (${targetUrl})` }
      );
    }

    async function reload(opts = {}) {
      const timeout = opts.timeout ?? TIMEOUTS.navigationMs;
      const loadPromise = new Promise((resolve) => {
        const unsub = onEvent(
          'Page.loadEventFired',
          () => {
            unsub();
            resolve();
          },
          sessionId
        );
      });
      await send('Page.reload', { ignoreCache: Boolean(opts.ignoreCache) }, sessionId, timeout);
      await withTimeout(loadPromise, timeout, 'Page.reload');
      await waitFor(
        () => {
          if (document.readyState !== 'complete' || !document.body || document.body.children.length === 0) {
            return false;
          }
          const els = document.querySelectorAll('button, input, a, header, main');
          for (const el of els) {
            for (const k of Object.keys(el)) {
              if (k.startsWith('__reactProps$') || k.startsWith('__reactFiber$')) {
                return true;
              }
            }
          }
          return false;
        },
        undefined,
        { timeout, label: 'React hydration after reload' }
      );
    }

    async function click(selector, opts = {}) {
      await waitForSelector(selector, opts);
      const clicked = await evaluate((sel) => {
        const el = document.querySelector(sel);
        if (!el) return false;
        el.scrollIntoView({ block: 'center', inline: 'center' });
        el.click();
        return true;
      }, selector);
      if (!clicked) throw new Error(`Could not click ${selector}`);
    }

    async function clickByText(selector, textOrPattern, opts = {}) {
      const isRegex = textOrPattern instanceof RegExp;
      const pattern = isRegex ? textOrPattern.source : String(textOrPattern);
      const flags = isRegex ? textOrPattern.flags : '';
      const timeout = opts.timeout ?? TIMEOUTS.waitMs;
      await waitFor(
        ({ sel, pat, flg, exact, regexMode }) => {
          const els = [...document.querySelectorAll(sel)];
          const re = regexMode ? new RegExp(pat, flg) : null;
          for (const el of els) {
            const style = getComputedStyle(el);
            const rect = el.getBoundingClientRect();
            if (
              style.display === 'none' ||
              style.visibility === 'hidden' ||
              rect.width === 0 ||
              rect.height === 0
            ) {
              continue;
            }
            const txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
            const matched = re ? re.test(txt) : exact ? txt === pat : txt.includes(pat);
            if (matched) {
              el.scrollIntoView({ block: 'center', inline: 'center' });
              el.click();
              return true;
            }
          }
          return false;
        },
        {
          sel: selector,
          pat: pattern,
          flg: flags,
          exact: Boolean(opts.exact),
          regexMode: isRegex,
        },
        { timeout, label: `clickByText(${selector}, ${String(textOrPattern)})` }
      );
    }

    async function fill(selector, value, opts = {}) {
      await waitForSelector(selector, opts);
      await evaluate(
        ({ sel, val }) => {
          const el = document.querySelector(sel);
          if (!el) throw new Error(`Missing input ${sel}`);
          el.scrollIntoView({ block: 'center' });
          el.focus();
          const proto =
            el.tagName === 'TEXTAREA'
              ? window.HTMLTextAreaElement.prototype
              : window.HTMLInputElement.prototype;
          const desc = Object.getOwnPropertyDescriptor(proto, 'value');
          if (desc && desc.set) {
            desc.set.call(el, val);
          } else {
            el.value = val;
          }
          el.dispatchEvent(new Event('input', { bubbles: true }));
          el.dispatchEvent(new Event('change', { bubbles: true }));
        },
        { sel: selector, val: String(value) }
      );
    }

    async function select(selector, value, opts = {}) {
      await waitForSelector(selector, opts);
      await evaluate(
        ({ sel, val }) => {
          const el = document.querySelector(sel);
          if (!el) throw new Error(`Missing select ${sel}`);
          el.scrollIntoView({ block: 'center' });
          const desc = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value');
          if (desc && desc.set) {
            desc.set.call(el, val);
          } else {
            el.value = val;
          }
          el.dispatchEvent(new Event('input', { bubbles: true }));
          el.dispatchEvent(new Event('change', { bubbles: true }));
        },
        { sel: selector, val: String(value) }
      );
    }

    async function pressKey(keyName, modifiers = 0) {
      const def = KEY_CODES[keyName] || {
        key: keyName,
        code: keyName,
        keyCode: keyName.charCodeAt(0),
        text: keyName.length === 1 ? keyName : undefined,
      };
      await send(
        'Input.dispatchKeyEvent',
        {
          type: 'keyDown',
          key: def.key,
          code: def.code,
          windowsVirtualKeyCode: def.keyCode,
          nativeVirtualKeyCode: def.keyCode,
          modifiers,
          ...(def.text ? { text: def.text, unmodifiedText: def.text } : {}),
        },
        sessionId
      );
      await send(
        'Input.dispatchKeyEvent',
        {
          type: 'keyUp',
          key: def.key,
          code: def.code,
          windowsVirtualKeyCode: def.keyCode,
          nativeVirtualKeyCode: def.keyCode,
          modifiers,
        },
        sessionId
      );
    }

    async function setViewport(vpSpec) {
      await send(
        'Emulation.setDeviceMetricsOverride',
        {
          width: vpSpec.width,
          height: vpSpec.height,
          deviceScaleFactor: vpSpec.deviceScaleFactor ?? 1,
          mobile: Boolean(vpSpec.mobile),
        },
        sessionId
      );
    }

    async function closePage() {
      for (const unsub of unsubs) unsub();
      unsubs.length = 0;
      listeners.delete(sessionId);
      for (const cs of childSessions) listeners.delete(cs);
      await send('Target.disposeBrowserContext', { browserContextId }).catch(() => {});
    }

    return {
      baseUrl,
      sessionId,
      targetId,
      browserContextId,
      router,
      tracker,
      errors,
      consoleErrors,
      dialogs,
      networkTimeline,
      route: (matcher, handler) => router.addRoute(matcher, handler),
      clearRoutes: () => router.clearRoutes(),
      setDialogQueue: (items) => {
        dialogQueue = [...items];
      },
      setDialogHandler: (fn) => {
        dialogHandler = fn;
      },
      goto,
      reload,
      evaluate,
      waitFor,
      waitForSelector,
      waitForHidden,
      click,
      clickByText,
      fill,
      select,
      pressKey,
      setViewport,
      send: (method, params) => send(method, params, sessionId),
      exists: (sel) => evaluate((s) => Boolean(document.querySelector(s)), sel),
      isVisible: (sel) =>
        evaluate((s) => {
          const el = document.querySelector(s);
          if (!el) return false;
          const st = getComputedStyle(el);
          const r = el.getBoundingClientRect();
          return st.display !== 'none' && st.visibility !== 'hidden' && r.width > 0 && r.height > 0;
        }, sel),
      count: (sel) => evaluate((s) => document.querySelectorAll(s).length, sel),
      textContent: (sel) =>
        evaluate((s) => document.querySelector(s)?.textContent?.trim() ?? null, sel),
      value: (sel) => evaluate((s) => document.querySelector(s)?.value ?? null, sel),
      getAttribute: (sel, attr) =>
        evaluate((s, a) => document.querySelector(s)?.getAttribute(a) ?? null, sel, attr),
      setLocalStorage: (obj) =>
        evaluate((entries) => {
          for (const [k, v] of Object.entries(entries)) {
            localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
          }
        }, obj),
      setSessionStorage: (obj) =>
        evaluate((entries) => {
          for (const [k, v] of Object.entries(entries)) {
            sessionStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
          }
        }, obj),
      getLocalStorage: (key) => evaluate((k) => localStorage.getItem(k), key),
      getSessionStorage: (key) => evaluate((k) => sessionStorage.getItem(k), key),
      close: closePage,
    };
  }

  return {
    send,
    onEvent,
    newPage,
    close,
  };
}

export async function runColdLoadSession({
  baseUrl,
  routePath = '/',
  viewport = VIEWPORTS.desktop,
  networkProfile = null,
  consentAccepted = true,
  timeoutMs = TIMEOUTS.navigationMs,
  afterLoadAction = null,
}) {
  const browser = await launchBrowser({ headless: true });
  try {
    const page = await browser.newPage({
      baseUrl,
      viewport,
      networkProfile,
      cacheDisabled: true,
      consentAccepted,
    });
    const targetUrl = `${baseUrl}${routePath.startsWith('/') ? '' : '/'}${routePath}`;
    const startWallMs = Date.now();
    await page.goto(targetUrl, { timeout: timeoutMs });

    // Wait briefly for LCP/paint observer + visible above-fold images on storefront pages
    await page
      .waitFor(
        () => {
          const imgs = [...document.querySelectorAll('img')].filter((img) => {
            const rect = img.getBoundingClientRect();
            return (
              rect.width > 0 &&
              rect.height > 0 &&
              rect.top < window.innerHeight &&
              rect.bottom > 0
            );
          });
          if (imgs.length === 0) return true;
          return imgs.every((img) => img.complete && img.naturalWidth > 0);
        },
        undefined,
        { timeout: Math.max(4000, timeoutMs), label: 'above-fold images complete' }
      )
      .catch(() => {});

    const aboveFoldImagesReadyMs = Date.now() - startWallMs;

    let actionResult = null;
    if (typeof afterLoadAction === 'function') {
      actionResult = await afterLoadAction(page, startWallMs);
    }

    // Small yield to allow LCP entry buffer flush
    await delay(100);

    const metrics = await page.evaluate(() => {
      const nav = performance.getEntriesByType('navigation')[0];
      const perf = window.__e2ePerf || { fcp: null, lcp: null };
      const aboveFoldImgs = [...document.querySelectorAll('img')]
        .filter((img) => {
          const r = img.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && r.top < window.innerHeight && r.bottom > 0;
        })
        .map((img) => ({
          src: img.getAttribute('src') || '',
          complete: img.complete,
          naturalWidth: img.naturalWidth,
          naturalHeight: img.naturalHeight,
        }));

      const resources = performance.getEntriesByType('resource').map((r) => ({
        name: r.name,
        initiatorType: r.initiatorType,
        startTime: r.startTime,
        responseEnd: r.responseEnd,
        transferSize: r.transferSize,
        encodedBodySize: r.encodedBodySize,
      }));

      return {
        fcpMs: perf.fcp,
        lcpMs: perf.lcp,
        domContentLoadedMs: nav ? nav.domContentLoadedEventEnd - nav.startTime : null,
        loadEventEndMs: nav ? nav.loadEventEnd - nav.startTime : null,
        ttfbMs: nav ? nav.responseStart - nav.startTime : null,
        aboveFoldImgs,
        resources,
        activeElementId: document.activeElement?.id || '',
      };
    });

    return {
      ...metrics,
      aboveFoldImagesReadyMs,
      totalElapsedMs: Date.now() - startWallMs,
      networkTimeline: [...page.networkTimeline],
      errors: [...page.errors],
      consoleErrors: [...page.consoleErrors],
      tracker: page.tracker,
      actionResult,
    };
  } finally {
    await browser.close();
  }
}
