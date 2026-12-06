'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Database,
  Activity,
  HardDrive,
  RefreshCw,
  Trash2,
  Download,
  FileSpreadsheet,
  Zap,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  Copy,
  Check,
  Terminal,
  ShieldCheck,
  Clock,
  Loader2,
  Settings,
} from 'lucide-react';
import { Product } from '@/types';
import { broadcastCatalogChange } from '@/lib/storefrontStore';
import type { SupabaseDiagnosticsPayload } from '@/app/api/admin/supabase/route';

interface AdminSupabaseTabProps {
  products: Product[];
  onJumpToSettings: () => void;
  showToast: (type: 'success' | 'error', msg: string) => void;
  dark: boolean;
}

const OPTIONAL_SQL_HARDENING = `-- Run once in Supabase SQL Editor (removes redundant policy warning & enables live table MB telemetry)
DROP POLICY IF EXISTS "Public can view live in-stock products" ON public.products;

CREATE OR REPLACE FUNCTION public.get_supabase_admin_diagnostics()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
BEGIN
  IF NOT private.is_ayurswift_server() THEN
    RAISE EXCEPTION 'Forbidden: server authorization required';
  END IF;

  RETURN jsonb_build_object(
    'db_bytes', pg_database_size(current_database()),
    'pg_version', current_setting('server_version'),
    'active_connections', (
      SELECT count(*)::int
      FROM pg_stat_activity
      WHERE datname = current_database()
    ),
    'tables', (
      SELECT COALESCE(
        jsonb_agg(
          jsonb_build_object(
            'table_name', relname,
            'est_rows', n_live_tup,
            'total_bytes', pg_total_relation_size(relid)
          )
          ORDER BY pg_total_relation_size(relid) DESC
        ),
        '[]'::jsonb
      )
      FROM pg_stat_user_tables
      WHERE schemaname = 'public'
    )
  );
END;
$function$;

GRANT EXECUTE ON FUNCTION public.get_supabase_admin_diagnostics() TO anon, authenticated;`;

function formatBytes(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined || !Number.isFinite(bytes)) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function escapeCsvCell(val: unknown): string {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function AdminSupabaseTab({
  products,
  onJumpToSettings,
  showToast,
  dark,
}: AdminSupabaseTabProps) {
  const [diag, setDiag] = useState<SupabaseDiagnosticsPayload | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  const loadDiagnostics = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/admin/supabase', { cache: 'no-store' });
      const data = (await res.json()) as {
        success?: boolean;
        diagnostics?: SupabaseDiagnosticsPayload;
        error?: string;
      };
      if (res.ok && data?.success && data.diagnostics) {
        setDiag(data.diagnostics);
      } else {
        setFeedback({ ok: false, message: data.error || 'Failed to load Supabase diagnostics.' });
      }
    } catch {
      setFeedback({ ok: false, message: 'Network error while reading Supabase status.' });
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) {
        void loadDiagnostics();
      }
    });
    return () => {
      active = false;
    };
  }, [loadDiagnostics]);

  const handleCopyText = async (key: string, value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      showToast('success', `${label} copied`);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      showToast('error', 'Copy blocked by browser');
    }
  };

  const runSupabaseAction = async (
    action: 'ping' | 'flush_cache' | 'purge_security' | 'cleanup_orphans' | 'export_backup'
  ) => {
    if (busyAction) return;
    setBusyAction(action);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/supabase', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const data = (await res.json()) as {
        success?: boolean;
        error?: string;
        message?: string;
        latencyMs?: number;
        diagnostics?: SupabaseDiagnosticsPayload;
        backup?: Record<string, unknown>;
      };

      if (!res.ok || !data.success) {
        const msg = data.error || `Operation "${action}" failed.`;
        setFeedback({ ok: false, message: msg });
        showToast('error', msg);
        return;
      }

      if (data.diagnostics) {
        setDiag(data.diagnostics);
      }

      if (action === 'ping') {
        const msg = `Supabase Postgres healthy (${data.latencyMs ?? 0}ms ping)`;
        setFeedback({ ok: true, message: msg });
        showToast('success', msg);
        if (diag && typeof data.latencyMs === 'number') {
          setDiag({ ...diag, latencyMs: data.latencyMs, checkedAt: new Date().toISOString() });
        }
      } else if (action === 'flush_cache') {
        broadcastCatalogChange();
        const msg = data.message || 'Storefront caches flushed.';
        setFeedback({ ok: true, message: msg });
        showToast('success', msg);
      } else if (action === 'export_backup' && data.backup) {
        const blob = new Blob([JSON.stringify(data.backup, null, 2)], {
          type: 'application/json',
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `ayurswift-supabase-backup-${new Date().toISOString().slice(0, 10)}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        const msg = 'Full Supabase JSON backup downloaded.';
        setFeedback({ ok: true, message: msg });
        showToast('success', msg);
      } else {
        const msg = data.message || 'Supabase task completed.';
        setFeedback({ ok: true, message: msg });
        showToast('success', msg);
      }
    } catch {
      const msg = 'Network error while running Supabase operation.';
      setFeedback({ ok: false, message: msg });
      showToast('error', msg);
    } finally {
      setBusyAction(null);
    }
  };

  const handleRunStorageOptimize = async () => {
    if (busyAction) return;
    setBusyAction('storage_optimize');
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/storage-optimize', { method: 'POST' });
      const data = (await res.json()) as {
        success?: boolean;
        error?: string;
        purged?: { rateLimitsDeleted: number; otpsDeleted: number };
        migratedCount?: number;
        migrationBlockedReason?: string | null;
      };
      if (!res.ok || !data.success) {
        const msg = data.error || 'Storage optimization failed.';
        setFeedback({ ok: false, message: msg });
        showToast('error', msg);
      } else {
        const purgedTotal =
          (data.purged?.rateLimitsDeleted || 0) + (data.purged?.otpsDeleted || 0);
        const parts = [`Purged ${purgedTotal} expired security rows`];
        if ((data.migratedCount || 0) > 0) {
          parts.push(`offloaded ${data.migratedCount} images to Storage bucket`);
        } else if (data.migrationBlockedReason) {
          parts.push(data.migrationBlockedReason);
        }
        const msg = parts.join(' • ');
        setFeedback({
          ok: !data.migrationBlockedReason || (data.migratedCount || 0) > 0,
          message: msg,
        });
        showToast('success', parts[0]);
        await loadDiagnostics();
      }
    } catch {
      setFeedback({ ok: false, message: 'Network error while optimizing storage.' });
    } finally {
      setBusyAction(null);
    }
  };

  const handleExportProductsCsv = () => {
    const headers = [
      'id',
      'name',
      'brand',
      'category',
      'packSize',
      'agencyCostPrice',
      'mrp',
      'sellingPrice',
      'stockQuantity',
      'isLive',
      'hsnCode',
      'gstRate',
    ];
    const rows = products.map((p) =>
      [
        p.id,
        p.name,
        p.brand,
        p.category,
        p.packSize,
        p.agencyCostPrice,
        p.mrp,
        p.sellingPrice,
        p.stockQuantity,
        p.isLive,
        p.hsnCode || '',
        p.gstRate ?? '',
      ]
        .map(escapeCsvCell)
        .join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ayurswift-inventory-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('success', `Exported ${products.length} SKUs to CSV`);
  };

  const cardBg = dark
    ? 'bg-[#111827] border-slate-800 text-slate-100'
    : 'bg-white border-slate-200/90 text-slate-900 shadow-2xs';
  const subCardBg = dark
    ? 'bg-slate-900/80 border-slate-800 text-slate-200'
    : 'bg-slate-50/90 border-slate-200/80 text-slate-800';
  const muted = dark ? 'text-slate-400' : 'text-slate-500';

  const freeTierLimitBytes = 500 * 1024 * 1024;
  const usedBytes = diag?.dbBytes ?? diag?.imageFootprint.dbImageBytes ?? 0;
  const usedPct = Math.min(100, Math.max(0.5, (usedBytes / freeTierLimitBytes) * 100));

  const projectRef = diag?.projectRef || 'hnsnfcbfwcosbfzozgxj';
  const dashboardBase = `https://supabase.com/dashboard/project/${projectRef}`;
  const healthEndpointUrl = 'https://www.ayurswift.in/api/health';

  const productsRowCount =
    diag?.tables.find((t) => t.tableName === 'products')?.estRows ?? products.length;
  const ordersRowCount =
    diag?.tables.find((t) => t.tableName === 'orders')?.estRows ?? 0;

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className={`rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${cardBg}`}>
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-500 border border-emerald-500/30 flex items-center justify-center shrink-0">
            <Database className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-extrabold text-sm sm:text-base">
                Supabase Postgres, Storage &amp; Uptime Command Center
              </h2>
              {diag?.projectRef && (
                <span className="text-[10.5px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25">
                  ref: {diag.projectRef}
                </span>
              )}
            </div>
            <p className={`text-xs mt-0.5 ${muted}`}>
              Inspect live database tables, clean orphaned image rows, flush CDN caches, export JSON backups, and track Vercel keep-alive health.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void loadDiagnostics()}
          disabled={isLoading}
          className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer shrink-0 ${
            dark
              ? 'border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200'
              : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800'
          }`}
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>{isLoading ? 'Syncing...' : 'Refresh Telemetry'}</span>
        </button>
      </div>

      {feedback && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-xs font-bold flex items-center gap-2 ${
            feedback.ok
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-300'
              : 'bg-amber-500/10 border-amber-500/30 text-amber-600 dark:text-amber-300'
          }`}
        >
          {feedback.ok ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {/* Card 1: Connection & Latency */}
        <div className={`rounded-2xl border p-4 space-y-2.5 ${cardBg}`}>
          <div className="flex items-center justify-between">
            <span className={`text-[11px] font-bold uppercase tracking-wider ${muted}`}>
              DB Connection
            </span>
            <Activity className={`w-4 h-4 ${diag?.connected ? 'text-emerald-500' : 'text-amber-500'}`} />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <div className="text-xl font-extrabold tabular-nums">
              {isLoading && !diag ? 'Checking...' : diag?.connected ? `${diag.latencyMs} ms` : 'Offline'}
            </div>
            <span
              className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                diag?.connected
                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                  : 'bg-red-500/15 text-red-500'
              }`}
            >
              {diag?.authMode === 'service_role'
                ? 'Service Role'
                : diag?.authMode === 'hmac_bridge'
                  ? 'HMAC Bridge'
                  : 'Unconfigured'}
            </span>
          </div>
          <div className="flex items-center justify-between text-[11px]">
            <span className={muted}>
              Region: <strong className={dark ? 'text-slate-200' : 'text-slate-700'}>{diag?.region || 'bom1'}</strong>
              {diag?.pgVersion ? ` • PG ${diag.pgVersion.split(' ')[0]}` : ''}
            </span>
            <button
              type="button"
              onClick={() => void runSupabaseAction('ping')}
              disabled={busyAction !== null}
              className="font-bold text-[#0C831F] hover:underline cursor-pointer"
            >
              {busyAction === 'ping' ? 'Pinging...' : 'Ping DB'}
            </button>
          </div>
        </div>

        {/* Card 2: Storage Footprint */}
        <div className={`rounded-2xl border p-4 space-y-2.5 ${cardBg}`}>
          <div className="flex items-center justify-between">
            <span className={`text-[11px] font-bold uppercase tracking-wider ${muted}`}>
              {diag?.dbBytes !== null && diag?.dbBytes !== undefined ? 'Postgres Usage' : 'DB Image Payload'}
            </span>
            <HardDrive className="w-4 h-4 text-sky-500" />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <div className="text-xl font-extrabold tabular-nums">
              {formatBytes(usedBytes)}
            </div>
            <span className={`text-[11px] font-bold tabular-nums ${muted}`}>
              / 500 MB Free Tier
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${
                usedPct > 80 ? 'bg-amber-500' : 'bg-[#0C831F]'
              }`}
              style={{ width: `${usedPct}%` }}
            />
          </div>
          <p className={`text-[11px] ${muted}`}>
            {diag?.imageFootprint.orphanImagesCount
              ? `${diag.imageFootprint.orphanImagesCount} orphan image rows (${formatBytes(diag.imageFootprint.orphanImageBytes)}) reclaimable`
              : `${diag?.imageFootprint.totalImages ?? 0} total image assets tracked`}
          </p>
        </div>

        {/* Card 3: Core Tables & Security Rows */}
        <div className={`rounded-2xl border p-4 space-y-2.5 ${cardBg}`}>
          <div className="flex items-center justify-between">
            <span className={`text-[11px] font-bold uppercase tracking-wider ${muted}`}>
              Core Storefront Data
            </span>
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-xl font-extrabold tabular-nums">
            {productsRowCount} SKUs <span className={`text-sm font-bold ${muted}`}>• {ordersRowCount} Orders</span>
          </div>
          <p className={`text-[11px] ${muted}`}>
            {diag
              ? `${diag.securityRows.expiredRateLimits} expired rate-limits • ${diag.securityRows.expiredOtps} expired OTPs`
              : 'Loading table counters...'}
          </p>
        </div>

        {/* Card 4: Automated Keep-Alive & Uptime */}
        <div className={`rounded-2xl border p-4 space-y-2.5 ${cardBg}`}>
          <div className="flex items-center justify-between">
            <span className={`text-[11px] font-bold uppercase tracking-wider ${muted}`}>
              Uptime &amp; Auto-Pause Guard
            </span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-sm font-extrabold">
            Daily Vercel Cron (0 4 * * *)
          </div>
          <p className={`text-[11px] leading-snug ${muted}`}>
            Pings <code className="font-mono">/api/health?keepalive=1</code> daily to prevent 7-day Supabase free-tier sleep.
          </p>
          <button
            type="button"
            onClick={() =>
              void handleCopyText('health', healthEndpointUrl, 'Health check URL')
            }
            className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#0C831F] hover:underline cursor-pointer"
          >
            {copiedKey === 'health' ? (
              <Check className="w-3.5 h-3.5" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span>Copy Health URL for UptimeRobot</span>
          </button>
        </div>
      </div>

      {/* 1-Click Supabase Operations */}
      <div className={`rounded-2xl border p-4 sm:p-5 space-y-3.5 ${cardBg}`}>
        <div>
          <h3 className="font-extrabold text-sm">1-Click Supabase &amp; Cache Maintenance Tools</h3>
          <p className={`text-xs mt-0.5 ${muted}`}>
            Instant administrative operations verified against your live session and logged to Security Audit Trail.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Action 1: Flush Storefront Cache */}
          <button
            type="button"
            onClick={() => void runSupabaseAction('flush_cache')}
            disabled={busyAction !== null}
            className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2 ${subCardBg} hover:border-[#0C831F]/50`}
          >
            <div className="flex items-center justify-between">
              <Zap className="w-4 h-4 text-[#0C831F]" />
              {busyAction === 'flush_cache' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            </div>
            <div>
              <div className="text-xs font-extrabold">Flush Storefront Cache</div>
              <p className={`text-[11px] mt-0.5 ${muted}`}>
                Expires Edge catalog &amp; store settings cache immediately.
              </p>
            </div>
          </button>

          {/* Action 2: Clean Orphaned Images */}
          <button
            type="button"
            onClick={() => void runSupabaseAction('cleanup_orphans')}
            disabled={busyAction !== null}
            className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2 ${subCardBg} hover:border-amber-500/50`}
          >
            <div className="flex items-center justify-between">
              <Trash2 className="w-4 h-4 text-amber-500" />
              {busyAction === 'cleanup_orphans' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-300 tabular-nums">
                  {diag?.imageFootprint.orphanImagesCount ?? 0} orphans
                </span>
              )}
            </div>
            <div>
              <div className="text-xs font-extrabold">Clean Orphaned Images</div>
              <p className={`text-[11px] mt-0.5 ${muted}`}>
                Deletes unreferenced <code className="font-mono">product_images</code> ({formatBytes(diag?.imageFootprint.orphanImageBytes ?? 0)}).
              </p>
            </div>
          </button>

          {/* Action 3: Optimize Storage & Purge Expired Rows */}
          <button
            type="button"
            onClick={() => void handleRunStorageOptimize()}
            disabled={busyAction !== null}
            className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2 ${subCardBg} hover:border-sky-500/50`}
          >
            <div className="flex items-center justify-between">
              <HardDrive className="w-4 h-4 text-sky-500" />
              {busyAction === 'storage_optimize' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            </div>
            <div>
              <div className="text-xs font-extrabold">Optimize Storage &amp; Purge</div>
              <p className={`text-[11px] mt-0.5 ${muted}`}>
                Purges expired OTPs/rate limits &amp; offloads images when Service Key is set.
              </p>
            </div>
          </button>

          {/* Action 4: Download Full JSON Backup */}
          <button
            type="button"
            onClick={() => void runSupabaseAction('export_backup')}
            disabled={busyAction !== null}
            className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2 ${subCardBg} hover:border-emerald-500/50`}
          >
            <div className="flex items-center justify-between">
              <Download className="w-4 h-4 text-emerald-500" />
              {busyAction === 'export_backup' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            </div>
            <div>
              <div className="text-xs font-extrabold">Download JSON Backup</div>
              <p className={`text-[11px] mt-0.5 ${muted}`}>
                Exports products, orders, store config &amp; UPI credits (no private vault keys).
              </p>
            </div>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-200/60 dark:border-slate-800/80">
          <div className={`text-[11px] ${muted}`}>
            Image Split: <strong>{diag?.imageFootprint.dbImagesCount ?? 0}</strong> in Postgres Base64 (
            {formatBytes(diag?.imageFootprint.dbBase64Bytes ?? 0)}) •{' '}
            <strong>{diag?.imageFootprint.bucketImagesCount ?? 0}</strong> in Storage Bucket
          </div>
          <button
            type="button"
            onClick={handleExportProductsCsv}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0C831F] hover:underline cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Export Inventory CSV ({products.length} SKUs)</span>
          </button>
        </div>
      </div>

      {/* Bottom 2 Columns: Live Table Inspector + Env & Console Links */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Live Table Inspector */}
        <div className={`lg:col-span-7 rounded-2xl border p-4 sm:p-5 space-y-3 ${cardBg}`}>
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-extrabold text-sm">Live Public Tables Inspector</h3>
              <p className={`text-xs ${muted}`}>
                Real-time row counts &amp; relation footprint in <code className="font-mono">public</code> schema
              </p>
            </div>
            {diag?.activeConnections !== null && diag?.activeConnections !== undefined && (
              <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${subCardBg}`}>
                {diag.activeConnections} active DB connections
              </span>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className={`border-b ${dark ? 'border-slate-800 text-slate-400' : 'border-slate-200 text-slate-500'}`}>
                  <th className="py-2 pr-3 font-bold">Table</th>
                  <th className="py-2 px-3 font-bold text-right">Rows</th>
                  <th className="py-2 pl-3 font-bold text-right">Total Size</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${dark ? 'divide-slate-800/70' : 'divide-slate-100'}`}>
                {(diag?.tables || []).map((t) => (
                  <tr key={t.tableName}>
                    <td className="py-2 pr-3 font-mono font-semibold">{t.tableName}</td>
                    <td className="py-2 px-3 text-right tabular-nums font-bold">
                      {t.estRows.toLocaleString('en-IN')}
                    </td>
                    <td className={`py-2 pl-3 text-right tabular-nums ${muted}`}>
                      {t.totalBytes !== null
                        ? formatBytes(t.totalBytes)
                        : t.tableName === 'product_images' && diag
                          ? `~${formatBytes(diag.imageFootprint.dbImageBytes)} payload`
                          : 'RPC needed'}
                    </td>
                  </tr>
                ))}
                {(!diag || diag.tables.length === 0) && (
                  <tr>
                    <td colSpan={3} className={`py-6 text-center ${muted}`}>
                      {isLoading ? 'Loading Supabase table telemetry...' : 'No table telemetry available.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Launch Env Checklist & Console Shortcuts */}
        <div className={`lg:col-span-5 rounded-2xl border p-4 sm:p-5 space-y-4 ${cardBg}`}>
          <div>
            <h3 className="font-extrabold text-sm">Production Env &amp; Store Readiness</h3>
            <p className={`text-xs mt-0.5 ${muted}`}>
              Only status flags are checked server-side — secrets never leave the server.
            </p>
          </div>

          <div className="space-y-2 text-xs">
            {[
              {
                label: 'Supabase URL & Anon Key',
                ok: Boolean(diag?.envReadiness.supabaseUrl && diag?.envReadiness.supabaseAnonKey),
                hint: 'Required for storefront catalog & orders',
              },
              {
                label: 'Admin Session Secret (HMAC Bridge)',
                ok: Boolean(diag?.envReadiness.adminSessionSecret),
                hint: 'Authenticates Next.js server against Postgres RLS',
              },
              {
                label: 'Service Role Key (Bucket Offload)',
                ok: Boolean(diag?.envReadiness.serviceRoleKey),
                hint: 'Optional: lets Optimize move images out of Postgres',
              },
              {
                label: 'Admin OTP Email (SMTP / Resend)',
                ok: Boolean(diag?.envReadiness.otpEmailConfigured),
                hint: 'Set SMTP_PASS or RESEND_API_KEY in Vercel Env Vars',
              },
              {
                label: 'Web Push Notifications (VAPID)',
                ok: Boolean(diag?.envReadiness.webPushConfigured),
                hint: 'PWA order status alerts',
              },
              {
                label: 'Store Street Address Updated',
                ok: Boolean(diag?.storeReadiness.hasCustomAddress),
                hint: diag?.storeReadiness.storeAddress || 'Set exact shop address in Settings',
              },
              {
                label: 'Proprietor / Authorized Name',
                ok: Boolean(diag?.storeReadiness.hasProprietorName),
                hint: diag?.storeReadiness.proprietorName || 'Blank — set for legal thermal bills',
              },
            ].map((item) => (
              <div
                key={item.label}
                className={`flex items-start justify-between gap-2 p-2.5 rounded-xl border ${subCardBg}`}
              >
                <div className="min-w-0">
                  <div className="font-bold truncate">{item.label}</div>
                  <div className={`text-[10.5px] truncate ${muted}`}>{item.hint}</div>
                </div>
                <span
                  className={`shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                    item.ok
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                      : 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                  }`}
                >
                  {item.ok ? <CheckCircle2 className="w-3 h-3" /> : <AlertTriangle className="w-3 h-3" />}
                  {item.ok ? 'READY' : 'CHECK'}
                </span>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={onJumpToSettings}
            className="w-full py-2.5 px-3 rounded-xl bg-[#0C831F] hover:bg-[#096B19] text-white font-extrabold text-xs inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Open Store Settings (Address / UPI / GST)</span>
          </button>

          {/* Direct Supabase Console Links */}
          <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800/80 space-y-2">
            <div className={`text-[11px] font-bold uppercase tracking-wider ${muted}`}>
              Open Supabase Console ({projectRef})
            </div>
            <div className="flex flex-wrap gap-2">
              {[
                { label: 'Table Editor', path: '/editor' },
                { label: 'SQL Editor', path: '/sql/new' },
                { label: 'Storage', path: '/storage/buckets' },
                { label: 'Database Usage', path: '/settings/billing/usage' },
                { label: 'Auth & Advisors', path: '/advisors/security' },
              ].map((lnk) => (
                <a
                  key={lnk.label}
                  href={`${dashboardBase}${lnk.path}`}
                  target="_blank"
                  rel="noreferrer"
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition-colors ${subCardBg} hover:border-[#0C831F]/50`}
                >
                  <span>{lnk.label}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Optional 1-Click SQL Hardening & Diagnostics Card (shown only if RPC not installed yet) */}
      {diag && diag.connected && !diag.diagnosticsRpcInstalled && (
        <div className={`rounded-2xl border p-4 sm:p-5 space-y-3 ${cardBg}`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <Terminal className="w-4 h-4 text-amber-500 mt-0.5 shrink-0" />
              <div>
                <h3 className="font-extrabold text-sm">
                  Optional 1-Time SQL Hardening &amp; Byte-Size Telemetry
                </h3>
                <p className={`text-xs mt-0.5 ${muted}`}>
                  Paste this snippet once in Supabase SQL Editor to remove the redundant <code className="font-mono">products</code> SELECT policy lint warning and unlock exact per-table MB size stats above.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() =>
                  void handleCopyText('sql', OPTIONAL_SQL_HARDENING, 'SQL hardening script')
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0C831F] hover:bg-[#096B19] text-white text-xs font-bold cursor-pointer"
              >
                {copiedKey === 'sql' ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedKey === 'sql' ? 'Copied SQL' : 'Copy SQL'}</span>
              </button>
              <a
                href={`${dashboardBase}/sql/new`}
                target="_blank"
                rel="noreferrer"
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border text-xs font-bold ${subCardBg}`}
              >
                <span>Open SQL Editor</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
          <pre
            className={`p-3 rounded-xl border text-[11px] font-mono overflow-x-auto max-h-44 ${
              dark
                ? 'bg-slate-950 border-slate-800 text-emerald-300'
                : 'bg-slate-900 border-slate-800 text-emerald-300'
            }`}
          >
            {OPTIONAL_SQL_HARDENING}
          </pre>
        </div>
      )}
    </div>
  );
}
