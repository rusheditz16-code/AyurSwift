import path from 'node:path';
import { run } from 'node:test';
import { spec } from 'node:test/reporters';
import { E2E_ROOT } from './lib/config.mjs';
import { ensureServer } from './lib/server.mjs';

const SUITES = [
  { tier: '1', name: 'tier1-features', label: 'Tier 1 — Core Features (E1–E10)', file: 'suites/tier1-features.test.mjs' },
  { tier: '2', name: 'tier2-boundaries', label: 'Tier 2 — Boundaries & Regressions (E1–E10)', file: 'suites/tier2-boundaries.test.mjs' },
  { tier: '3', name: 'tier3-pairwise', label: 'Tier 3 — Cross-Feature Pairwise', file: 'suites/tier3-pairwise.test.mjs' },
  { tier: '4', name: 'tier4-scenarios', label: 'Tier 4 — Real-World Scenarios', file: 'suites/tier4-scenarios.test.mjs' },
];

function parseArgs(argv) {
  let tier = 'all';
  let suite = '';
  for (const arg of argv) {
    if (arg.startsWith('--tier=')) {
      tier = arg.slice('--tier='.length).trim().toLowerCase();
    } else if (arg.startsWith('--suite=')) {
      suite = arg.slice('--suite='.length).trim().toLowerCase();
    }
  }
  return { tier, suite };
}

function selectSuites({ tier, suite }) {
  if (suite) {
    const matched = SUITES.filter(
      (s) => s.name.toLowerCase() === suite || s.name.toLowerCase().includes(suite)
    );
    if (matched.length === 0) {
      throw new Error(`Unknown --suite=${suite}. Valid suites: ${SUITES.map((s) => s.name).join(', ')}`);
    }
    return matched;
  }
  if (tier === 'all') return SUITES;
  const matched = SUITES.filter((s) => s.tier === tier);
  if (matched.length === 0) {
    throw new Error(`Unknown --tier=${tier}. Valid tiers: 1, 2, 3, 4, all`);
  }
  return matched;
}

async function runSuite(suiteMeta) {
  const filePath = path.join(E2E_ROOT, suiteMeta.file);
  console.log(`\n=== ${suiteMeta.label} ===`);

  const stats = {
    name: suiteMeta.name,
    label: suiteMeta.label,
    passed: 0,
    failed: 0,
    skipped: 0,
    total: 0,
    hookFailed: false,
  };

  const stream = run({
    files: [filePath],
    isolation: 'process',
    concurrency: false,
  });

  stream.on('data', (event) => {
    if (event.type === 'test:pass') {
      if (event.data?.nesting === 1) {
        stats.passed += 1;
        stats.total += 1;
      }
    } else if (event.type === 'test:fail') {
      if (event.data?.nesting === 1) {
        stats.failed += 1;
        stats.total += 1;
      } else if (event.data?.nesting === 0) {
        stats.hookFailed = true;
      }
    } else if (event.type === 'test:skip' && event.data?.nesting === 1) {
      stats.skipped += 1;
      stats.total += 1;
    }
  });

  const reporter = spec();
  stream.pipe(reporter).pipe(process.stdout, { end: false });

  await new Promise((resolve, reject) => {
    stream.once('end', resolve);
    stream.once('error', reject);
  });

  return stats;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const selected = selectSuites(opts);
  const server = await ensureServer();

  // Ensure child test processes attach to the managed/resolved server URL
  process.env.E2E_BASE_URL = server.baseUrl;

  const cleanup = async () => {
    await server.close();
  };

  const onSignal = async (sig) => {
    console.error(`\nReceived ${sig}, cleaning up E2E server...`);
    await cleanup();
    process.exit(1);
  };
  process.once('SIGINT', onSignal);
  process.once('SIGTERM', onSignal);

  const summary = [];
  try {
    console.log(`AyurSwift E2E Runner — Target: ${server.baseUrl} (${server.managed ? 'managed next start' : 'attached'})`);
    for (const suiteMeta of selected) {
      const stats = await runSuite(suiteMeta);
      summary.push(stats);
    }
  } finally {
    process.removeListener('SIGINT', onSignal);
    process.removeListener('SIGTERM', onSignal);
    await cleanup();
  }

  console.log('\n==================== E2E SUMMARY ====================');
  let totalPassed = 0;
  let totalFailed = 0;
  let totalCount = 0;
  let anyHookFailure = false;

  for (const s of summary) {
    totalPassed += s.passed;
    totalFailed += s.failed;
    totalCount += s.total;
    if (s.hookFailed && s.failed === 0) anyHookFailure = true;
    console.log(
      `${s.label}: ${s.passed}/${s.total} passed, ${s.failed} failed${s.skipped ? `, ${s.skipped} skipped` : ''}${s.hookFailed ? ' (hook error)' : ''}`
    );
  }
  console.log(`TOTAL: ${totalPassed}/${totalCount} passed, ${totalFailed} failed`);
  console.log('=====================================================\n');

  process.exitCode = totalFailed === 0 && !anyHookFailure && totalCount > 0 ? 0 : 1;
}

main().catch((err) => {
  console.error('E2E runner fatal error:', err);
  process.exit(1);
});
