'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { loadZeroResultSearches } from '@/lib/customerPrefs';
import {
  TrendingUp,
  Zap,
  Package,
  AlertTriangle,
  ArrowRight,
  Receipt,
  Plus,
  IndianRupee,
  ShoppingBag,
  Users,
  Smartphone,
  CalendarDays,
  Download,
} from 'lucide-react';
import { Order, Product } from '@/types';
import { AdminTab } from '@/components/admin/AdminSidebar';
import { getIstDateKey } from '@/lib/adminStore';
import type { AnalyticsSummary } from '@/lib/analyticsStore';

interface AdminOverviewTabProps {
  products: Product[];
  orders: Order[];
  onQuickRestock: (productId: string, delta: number) => void;
  onJumpToDispatch: (statusFilter?: 'ALL' | Order['orderStatus']) => void;
  onJumpToTab: (tab: AdminTab) => void;
  onOpenBill: (order: Order, format?: 'A4' | 'THERMAL') => void;
  dark: boolean;
}

export function AdminOverviewTab({
  products,
  orders,
  onQuickRestock,
  onJumpToDispatch,
  onJumpToTab,
  onOpenBill,
  dark,
}: AdminOverviewTabProps) {
  const [chartMetric, setChartMetric] = useState<'REVENUE' | 'ORDERS'>('REVENUE');
  const [hoveredDayIdx, setHoveredDayIdx] = useState<number | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);

  useEffect(() => {
    let active = true;
    const loadAnalytics = async () => {
      try {
        const res = await fetch('/api/analytics', { cache: 'no-store' });
        const data = await res.json().catch(() => ({}));
        if (active && res.ok && data?.success && data.analytics) {
          setAnalytics(data.analytics as AnalyticsSummary);
        }
      } catch {}
    };
    Promise.resolve().then(() => {
      if (active) void loadAnalytics();
    });
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        void loadAnalytics();
      }
    }, 25_000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  // Core KPIs (strictly IST calendar days so midnight-to-5:30AM orders count on Today)
  const metrics = useMemo(() => {
    const todayKey = getIstDateKey(new Date());
    const validOrders = orders.filter((o) => o.orderStatus !== 'CANCELLED');
    const todayOrders = validOrders.filter((o) => getIstDateKey(o.createdAt || '') === todayKey);

    const todayRevenue = todayOrders.reduce((s, o) => s + o.totalAmount, 0);
    const totalRevenue = validOrders.reduce((s, o) => s + o.totalAmount, 0);
    const codTotal = validOrders
      .filter((o) => o.paymentMethod === 'COD')
      .reduce((s, o) => s + o.totalAmount, 0);
    const upiTotal = validOrders
      .filter((o) => o.paymentMethod === 'UPI')
      .reduce((s, o) => s + o.totalAmount, 0);

    const newCount = orders.filter((o) => o.orderStatus === 'NEW').length;
    const packedCount = orders.filter((o) => o.orderStatus === 'PACKED').length;
    const dispatchedCount = orders.filter((o) => o.orderStatus === 'DISPATCHED').length;
    const deliveredCount = orders.filter((o) => o.orderStatus === 'DELIVERED').length;
    const cancelledCount = orders.filter((o) => o.orderStatus === 'CANCELLED').length;

    const totalCostVal = products.reduce((s, p) => s + p.agencyCostPrice * p.stockQuantity, 0);
    const totalSellVal = products.reduce((s, p) => s + p.sellingPrice * p.stockQuantity, 0);
    const estProfit = totalSellVal - totalCostVal;
    const marginPct = totalSellVal > 0 ? Math.round((estProfit / totalSellVal) * 100) : 0;

    const liveSkus = products.filter((p) => p.isLive && p.stockQuantity > 0).length;
    const lowStockSkus = products
      .filter((p) => p.stockQuantity <= 5)
      .sort((a, b) => a.stockQuantity - b.stockQuantity);

    return {
      todayRevenue,
      todayCount: todayOrders.length,
      totalRevenue,
      codTotal,
      upiTotal,
      newCount,
      packedCount,
      dispatchedCount,
      deliveredCount,
      cancelledCount,
      estProfit,
      marginPct,
      liveSkus,
      lowStockSkus,
    };
  }, [orders, products]);

  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);

  // 7-day rolling chart series
  const last7Days = useMemo(() => {
    const days: {
      dateKey: string;
      label: string;
      revenue: number;
      count: number;
    }[] = [];

    for (let i = 6; i >= 0; i--) {
      const d = new Date(nowMs - i * 24 * 60 * 60 * 1000);
      const dateKey = getIstDateKey(d);
      const label =
        i === 0
          ? 'Today'
          : d.toLocaleDateString('en-IN', { weekday: 'short', timeZone: 'Asia/Kolkata' });
      const dayOrders = orders.filter(
        (o) => o.orderStatus !== 'CANCELLED' && getIstDateKey(o.createdAt || '') === dateKey
      );
      days.push({
        dateKey,
        label,
        revenue: dayOrders.reduce((s, o) => s + o.totalAmount, 0),
        count: dayOrders.length,
      });
    }
    return days;
  }, [orders, nowMs]);

  const maxChartVal = Math.max(
    1,
    ...last7Days.map((d) => (chartMetric === 'REVENUE' ? d.revenue : d.count))
  );

  const cardBg = dark
    ? 'bg-[#111827] border-slate-800 text-slate-100'
    : 'bg-white border-slate-200/90 text-slate-900 shadow-2xs';
  const mutedText = dark ? 'text-slate-400' : 'text-slate-500';

  const pipelineStages: {
    status: Order['orderStatus'];
    label: string;
    count: number;
    color: string;
  }[] = [
    { status: 'NEW', label: 'New', count: metrics.newCount, color: 'bg-rose-500' },
    { status: 'PACKED', label: 'Packed', count: metrics.packedCount, color: 'bg-amber-500' },
    { status: 'DISPATCHED', label: 'Dispatched', count: metrics.dispatchedCount, color: 'bg-blue-500' },
    { status: 'DELIVERED', label: 'Delivered', count: metrics.deliveredCount, color: 'bg-emerald-500' },
  ];

  const totalPipeline = Math.max(
    1,
    metrics.newCount + metrics.packedCount + metrics.dispatchedCount + metrics.deliveredCount
  );

  return (
    <div className="space-y-5">
      {/* 1. Executive KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div className={`rounded-2xl border p-4 space-y-2 ${cardBg}`}>
          <div className="flex items-center justify-between">
            <span className={`text-[11px] font-bold uppercase tracking-wider ${mutedText}`}>
              Total Revenue
            </span>
            <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center">
              <IndianRupee className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-extrabold tabular-nums">
            ₹{metrics.totalRevenue.toLocaleString('en-IN')}
          </div>
          <div className={`text-[11px] font-semibold flex items-center justify-between ${mutedText}`}>
            <span>Today: ₹{metrics.todayRevenue.toLocaleString('en-IN')}</span>
            <span className="text-emerald-500 font-bold">
              UPI ₹{metrics.upiTotal.toLocaleString('en-IN')}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onJumpToDispatch('NEW')}
          className={`rounded-2xl border p-4 space-y-2 text-left transition-all hover:border-rose-500/50 cursor-pointer ${cardBg}`}
        >
          <div className="flex items-center justify-between">
            <span className={`text-[11px] font-bold uppercase tracking-wider ${mutedText}`}>
              Awaiting Dispatch
            </span>
            <div className="w-8 h-8 rounded-xl bg-rose-500/15 text-rose-500 flex items-center justify-center">
              <Zap className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-extrabold tabular-nums">
            {metrics.newCount + metrics.packedCount}
          </div>
          <div className="text-[11px] font-bold flex items-center justify-between">
            <span className="text-rose-500">{metrics.newCount} New</span>
            <span className="text-amber-500">{metrics.packedCount} Packed</span>
          </div>
        </button>

        <div className={`rounded-2xl border p-4 space-y-2 ${cardBg}`}>
          <div className="flex items-center justify-between">
            <span className={`text-[11px] font-bold uppercase tracking-wider ${mutedText}`}>
              Realized Margin
            </span>
            <div className="w-8 h-8 rounded-xl bg-blue-500/15 text-blue-500 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-extrabold tabular-nums text-emerald-500">
            {metrics.marginPct}%
          </div>
          <div className={`text-[11px] font-semibold ${mutedText}`}>
            Est. shelf profit: <strong className={dark ? 'text-white' : 'text-slate-900'}>+₹{metrics.estProfit.toLocaleString('en-IN')}</strong>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onJumpToTab('INVENTORY')}
          className={`rounded-2xl border p-4 space-y-2 text-left transition-all hover:border-amber-500/50 cursor-pointer ${cardBg}`}
        >
          <div className="flex items-center justify-between">
            <span className={`text-[11px] font-bold uppercase tracking-wider ${mutedText}`}>
              Catalog Health
            </span>
            <div className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center">
              <Package className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-extrabold tabular-nums">
            {metrics.liveSkus} <span className={`text-sm font-bold ${mutedText}`}>/ {products.length} Live</span>
          </div>
          <div className="text-[11px] font-bold text-amber-500">
            {metrics.lowStockSkus.length} SKU{metrics.lowStockSkus.length === 1 ? '' : 's'} at low/zero stock
          </div>
        </button>
      </div>

      {/* 1b. Live Store Traffic & App Downloads */}
      <div className={`rounded-2xl border p-4 sm:p-5 space-y-3 ${cardBg}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
            </span>
            <h3 className="font-extrabold text-sm">Live Customer Traffic &amp; App Installs</h3>
          </div>
          <span className={`text-[11px] font-semibold ${mutedText}`}>
            IST Calendar • Updates every 25s
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <div
            className={`rounded-xl border p-3 ${
              dark ? 'bg-slate-900/70 border-slate-800' : 'bg-emerald-50/60 border-emerald-200/80'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className={`text-[10.5px] font-bold uppercase tracking-wider ${mutedText}`}>
                Active Now
              </span>
              <Users className="w-3.5 h-3.5 text-[#0C831F]" />
            </div>
            <div className="text-xl font-extrabold tabular-nums mt-1 text-[#0C831F]">
              {analytics ? analytics.activeNow.toLocaleString('en-IN') : '—'}
            </div>
            <div className={`text-[10.5px] font-semibold mt-0.5 ${mutedText}`}>
              {analytics
                ? `${analytics.activeInApp} in App • ${analytics.activeInBrowser} Browser`
                : 'Loading...'}
            </div>
          </div>

          <div
            className={`rounded-xl border p-3 ${
              dark ? 'bg-slate-900/70 border-slate-800' : 'bg-slate-50/80 border-slate-200/80'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className={`text-[10.5px] font-bold uppercase tracking-wider ${mutedText}`}>
                Today Visitors
              </span>
              <CalendarDays className="w-3.5 h-3.5 text-blue-500" />
            </div>
            <div className="text-xl font-extrabold tabular-nums mt-1">
              {analytics ? analytics.todayVisitors.toLocaleString('en-IN') : '—'}
            </div>
            <div className={`text-[10.5px] font-semibold mt-0.5 ${mutedText}`}>
              Unique devices today
            </div>
          </div>

          <div
            className={`rounded-xl border p-3 ${
              dark ? 'bg-slate-900/70 border-slate-800' : 'bg-slate-50/80 border-slate-200/80'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className={`text-[10.5px] font-bold uppercase tracking-wider ${mutedText}`}>
                Month Visitors
              </span>
              <CalendarDays className="w-3.5 h-3.5 text-indigo-500" />
            </div>
            <div className="text-xl font-extrabold tabular-nums mt-1">
              {analytics ? analytics.monthVisitors.toLocaleString('en-IN') : '—'}
            </div>
            <div className={`text-[10.5px] font-semibold mt-0.5 ${mutedText}`}>
              This calendar month
            </div>
          </div>

          <div
            className={`rounded-xl border p-3 ${
              dark ? 'bg-slate-900/70 border-slate-800' : 'bg-slate-50/80 border-slate-200/80'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className={`text-[10.5px] font-bold uppercase tracking-wider ${mutedText}`}>
                Year Visitors
              </span>
              <CalendarDays className="w-3.5 h-3.5 text-purple-500" />
            </div>
            <div className="text-xl font-extrabold tabular-nums mt-1">
              {analytics ? analytics.yearVisitors.toLocaleString('en-IN') : '—'}
            </div>
            <div className={`text-[10.5px] font-semibold mt-0.5 ${mutedText}`}>
              Current year total
            </div>
          </div>

          <div
            className={`rounded-xl border p-3 col-span-2 sm:col-span-1 ${
              dark ? 'bg-slate-900/70 border-slate-800' : 'bg-amber-50/70 border-amber-200/80'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className={`text-[10.5px] font-bold uppercase tracking-wider ${mutedText}`}>
                App Downloads
              </span>
              <Download className="w-3.5 h-3.5 text-amber-600" />
            </div>
            <div className="text-xl font-extrabold tabular-nums mt-1 text-amber-600 flex items-center gap-1.5">
              <span>{analytics ? analytics.totalDownloads.toLocaleString('en-IN') : '—'}</span>
              <Smartphone className="w-4 h-4 opacity-75" />
            </div>
            <div className={`text-[10.5px] font-semibold mt-0.5 ${mutedText}`}>
              {analytics
                ? `+${analytics.todayDownloads} today • +${analytics.monthDownloads} this mo`
                : 'PWA installs'}
            </div>
          </div>
        </div>
      </div>

      {/* 2. Chart + Fulfillment Pipeline */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Interactive 7-Day Bar Chart */}
        <div className={`lg:col-span-2 rounded-2xl border p-5 space-y-4 ${cardBg}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-extrabold text-sm">7-Day Performance</h3>
              <p className={`text-[11px] ${mutedText}`}>
                Hover any bar to inspect daily store volume
              </p>
            </div>
            <div
              className={`p-1 rounded-xl flex items-center text-[11px] font-bold ${
                dark ? 'bg-slate-900 border border-slate-800' : 'bg-slate-100'
              }`}
            >
              <button
                type="button"
                onClick={() => setChartMetric('REVENUE')}
                className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                  chartMetric === 'REVENUE'
                    ? dark
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-white text-slate-950 shadow-2xs'
                    : mutedText
                }`}
              >
                Revenue (₹)
              </button>
              <button
                type="button"
                onClick={() => setChartMetric('ORDERS')}
                className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                  chartMetric === 'ORDERS'
                    ? dark
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-white text-slate-950 shadow-2xs'
                    : mutedText
                }`}
              >
                Orders
              </button>
            </div>
          </div>

          {/* Interactive SVG/Flex Bar Chart */}
          <div className="h-52 pt-6 flex items-end justify-between gap-2 sm:gap-4 relative">
            {last7Days.map((day, idx) => {
              const val = chartMetric === 'REVENUE' ? day.revenue : day.count;
              const pct = Math.max(val > 0 ? 12 : 4, Math.round((val / maxChartVal) * 100));
              const isHovered = hoveredDayIdx === idx;

              return (
                <div
                  key={day.dateKey}
                  onMouseEnter={() => setHoveredDayIdx(idx)}
                  onMouseLeave={() => setHoveredDayIdx(null)}
                  className="flex-1 h-full flex flex-col items-center justify-end gap-2 group relative cursor-pointer"
                >
                  {/* Floating Tooltip */}
                  {isHovered && (
                    <div
                      className={`absolute -top-5 z-10 px-2.5 py-1 rounded-lg text-[10.5px] font-extrabold whitespace-nowrap shadow-lg pointer-events-none tabular-nums ${
                        dark
                          ? 'bg-white text-slate-950'
                          : 'bg-slate-950 text-white'
                      }`}
                    >
                      {chartMetric === 'REVENUE'
                        ? `₹${day.revenue.toLocaleString('en-IN')}`
                        : `${day.count} order${day.count === 1 ? '' : 's'}`}
                    </div>
                  )}

                  <div className="w-full max-w-[44px] flex-1 flex items-end">
                    <div
                      style={{ height: `${pct}%` }}
                      className={`w-full rounded-t-xl transition-all duration-300 ${
                        val === 0
                          ? dark
                            ? 'bg-slate-800/80'
                            : 'bg-slate-100'
                          : idx === 6
                          ? 'bg-gradient-to-t from-[#0C831F] to-emerald-400 shadow-md shadow-emerald-500/20'
                          : isHovered
                          ? 'bg-[#0C831F]'
                          : dark
                          ? 'bg-emerald-500/45 group-hover:bg-emerald-500'
                          : 'bg-emerald-500/35 group-hover:bg-[#0C831F]'
                      }`}
                    />
                  </div>
                  <span
                    className={`text-[11px] font-bold ${
                      idx === 6
                        ? 'text-emerald-500'
                        : mutedText
                    }`}
                  >
                    {day.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Fulfillment Pipeline Breakdown */}
        <div className={`rounded-2xl border p-5 flex flex-col justify-between space-y-4 ${cardBg}`}>
          <div>
            <h3 className="font-extrabold text-sm">Fulfillment Funnel</h3>
            <p className={`text-[11px] ${mutedText}`}>
              Click any stage to jump straight into dispatch
            </p>
          </div>

          {/* Stacked Progress Bar */}
          <div className="h-3 rounded-full overflow-hidden flex gap-0.5 bg-slate-200/40">
            {pipelineStages.map((st) => (
              <div
                key={st.status}
                style={{ width: `${Math.round((st.count / totalPipeline) * 100)}%` }}
                className={`${st.color} transition-all duration-300`}
                title={`${st.label}: ${st.count}`}
              />
            ))}
          </div>

          <div className="space-y-2">
            {pipelineStages.map((st) => (
              <button
                key={st.status}
                type="button"
                onClick={() => onJumpToDispatch(st.status)}
                className={`w-full px-3 py-2 rounded-xl border flex items-center justify-between text-xs font-bold transition-all cursor-pointer ${
                  dark
                    ? 'bg-slate-900/70 border-slate-800 hover:border-slate-700'
                    : 'bg-slate-50 border-slate-100 hover:border-slate-300'
                }`}
              >
                <span className="flex items-center gap-2">
                  <span className={`w-2.5 h-2.5 rounded-full ${st.color}`} />
                  <span>{st.label}</span>
                </span>
                <span className="tabular-nums font-extrabold">{st.count}</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onJumpToDispatch('ALL')}
            className="w-full py-2.5 rounded-xl bg-[#0C831F] hover:bg-[#096B19] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all active:scale-98 cursor-pointer"
          >
            <span>Open Live Dispatch Board</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 3. Low-Stock Quick-Restock + Recent Orders */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Low Stock Alert & Quick Restock */}
        <div className={`rounded-2xl border p-5 space-y-3.5 ${cardBg}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              <h3 className="font-extrabold text-sm">Low-Stock Quick Restock</h3>
            </div>
            <button
              type="button"
              onClick={() => onJumpToTab('INVENTORY')}
              className="text-xs font-bold text-emerald-500 hover:underline cursor-pointer"
            >
              Manage All
            </button>
          </div>

          {metrics.lowStockSkus.length === 0 ? (
            <div className={`p-6 rounded-xl text-center text-xs ${dark ? 'bg-slate-900' : 'bg-slate-50'}`}>
              <span className="font-bold text-emerald-500 block">All shelf stock is healthy!</span>
              <span className={mutedText}>Every SKU has more than 5 units in stock.</span>
            </div>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto thin-scrollbar pr-1">
              {metrics.lowStockSkus.slice(0, 6).map((sku) => (
                <div
                  key={sku.id}
                  className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${
                    dark ? 'bg-slate-900/70 border-slate-800' : 'bg-slate-50/80 border-slate-200/70'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate">{sku.name}</div>
                    <div className="text-[11px] flex items-center gap-1.5 mt-0.5">
                      <span
                        className={`font-extrabold tabular-nums ${
                          sku.stockQuantity === 0 ? 'text-rose-500' : 'text-amber-500'
                        }`}
                      >
                        {sku.stockQuantity === 0
                          ? 'OUT OF STOCK'
                          : `${sku.stockQuantity} left`}
                      </span>
                      <span className={mutedText}>• {sku.packSize}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onQuickRestock(sku.id, 5)}
                      className="px-2.5 py-1 rounded-lg bg-[#ECFDF3] hover:bg-[#DCFCE7] text-[#0C831F] border border-[#BBF7D0] text-[11px] font-extrabold flex items-center gap-0.5 cursor-pointer active:scale-95"
                    >
                      <Plus className="w-3 h-3" />
                      <span>5</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onQuickRestock(sku.id, 10)}
                      className="px-2.5 py-1 rounded-lg bg-[#0C831F] hover:bg-[#096B19] text-white text-[11px] font-extrabold flex items-center gap-0.5 cursor-pointer active:scale-95"
                    >
                      <Plus className="w-3 h-3" />
                      <span>10</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Incoming Orders */}
        <div className={`rounded-2xl border p-5 space-y-3.5 ${cardBg}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-emerald-500" />
              <h3 className="font-extrabold text-sm">Recent Orders</h3>
            </div>
            <button
              type="button"
              onClick={() => onJumpToDispatch('ALL')}
              className="text-xs font-bold text-emerald-500 hover:underline cursor-pointer"
            >
              View All ({orders.length})
            </button>
          </div>

          {orders.length === 0 ? (
            <div className={`p-6 rounded-xl text-center text-xs ${dark ? 'bg-slate-900' : 'bg-slate-50'}`}>
              <span className={`font-semibold ${mutedText}`}>
                No orders yet. Storefront orders appear here live every 10 seconds.
              </span>
            </div>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto thin-scrollbar pr-1">
              {orders.slice(0, 5).map((order) => (
                <div
                  key={order.id}
                  className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${
                    dark ? 'bg-slate-900/70 border-slate-800' : 'bg-slate-50/80 border-slate-200/70'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-xs font-extrabold text-emerald-500">
                        {order.id}
                      </span>
                      <span className="text-xs font-bold truncate">{order.customerName}</span>
                    </div>
                    <div className={`text-[11px] mt-0.5 ${mutedText}`}>
                      {order.items.length} item{order.items.length === 1 ? '' : 's'} •{' '}
                      <strong className={dark ? 'text-white' : 'text-slate-900'}>
                        ₹{order.totalAmount}
                      </strong>{' '}
                      ({order.paymentMethod})
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                        order.orderStatus === 'NEW'
                          ? 'bg-rose-500/15 text-rose-500'
                          : order.orderStatus === 'DELIVERED'
                          ? 'bg-emerald-500/15 text-emerald-500'
                          : 'bg-amber-500/15 text-amber-500'
                      }`}
                    >
                      {order.orderStatus}
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenBill(order, 'THERMAL')}
                      className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                        dark
                          ? 'border-slate-700 hover:bg-slate-800 text-slate-300'
                          : 'border-slate-200 bg-white hover:bg-slate-100 text-slate-700'
                      }`}
                      title="Open Epson TM-T88IV / Tax Bill"
                    >
                      <Receipt className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Profit & Margin Analytics + Customer CRM & LTV */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-gray-200 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-gray-900">Profit &amp; Margin Analytics</h3>
            <span className="text-[11px] font-bold text-[#0C831F] bg-[#ECFDF5] px-2 py-0.5 rounded-full">
              Est. 22% Net Margin
            </span>
          </div>
          {(() => {
            const validOrders = orders.filter((o) => o.orderStatus !== 'CANCELLED');
            const latestOrderMs = validOrders.reduce((max, o) => {
              const t = new Date(o.createdAt).getTime();
              return t > max ? t : max;
            }, 0);
            const sumInDays = (days: number) =>
              validOrders
                .filter((o) => latestOrderMs - new Date(o.createdAt).getTime() <= days * 86400000)
                .reduce((acc, o) => acc + o.totalAmount, 0);
            const dailyRev = sumInDays(1);
            const weeklyRev = sumInDays(7);
            const monthlyRev = sumInDays(30);

            const skuMap = new Map<string, { name: string; qty: number; rev: number }>();
            for (const o of validOrders) {
              for (const item of o.items || []) {
                const prev = skuMap.get(item.productId) || { name: item.name, qty: 0, rev: 0 };
                prev.qty += item.quantity;
                prev.rev += item.unitPrice * item.quantity;
                skuMap.set(item.productId, prev);
              }
            }
            const topSkus = Array.from(skuMap.values()).sort((a, b) => b.rev - a.rev).slice(0, 4);

            return (
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="p-2.5 rounded-xl bg-gray-50 border border-gray-100">
                    <div className="text-[10px] font-semibold text-gray-500">24h Profit</div>
                    <div className="text-sm font-extrabold text-gray-900 tabular-nums">
                      ₹{Math.round(dailyRev * 0.22)}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-gray-50 border border-gray-100">
                    <div className="text-[10px] font-semibold text-gray-500">7d Profit</div>
                    <div className="text-sm font-extrabold text-gray-900 tabular-nums">
                      ₹{Math.round(weeklyRev * 0.22)}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-gray-50 border border-gray-100">
                    <div className="text-[10px] font-semibold text-gray-500">30d Profit</div>
                    <div className="text-sm font-extrabold text-[#0C831F] tabular-nums">
                      ₹{Math.round(monthlyRev * 0.22)}
                    </div>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold text-gray-700">Top-Selling SKUs</div>
                  {topSkus.length === 0 ? (
                    <p className="text-xs text-gray-500">No SKU sales yet.</p>
                  ) : (
                    topSkus.map((sku) => (
                      <div key={sku.name} className="flex items-center justify-between text-xs py-1 border-b border-gray-100 last:border-0">
                        <span className="truncate font-medium text-gray-800 pr-2">{sku.name}</span>
                        <span className="font-bold text-gray-900 shrink-0 tabular-nums">
                          {sku.qty} sold • ₹{sku.rev}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })()}
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-gray-900">Customer CRM &amp; Lifetime Value (LTV)</h3>
            <span className="text-[11px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full">
              VIP Retention
            </span>
          </div>
          {(() => {
            const crmMap = new Map<string, { name: string; phone: string; orders: number; ltv: number }>();
            for (const o of orders) {
              if (o.orderStatus === 'CANCELLED') continue;
              const key = o.customerPhone.replace(/\D/g, '').slice(-10) || o.customerName;
              const prev = crmMap.get(key) || { name: o.customerName, phone: o.customerPhone, orders: 0, ltv: 0 };
              prev.orders += 1;
              prev.ltv += o.totalAmount;
              crmMap.set(key, prev);
            }
            const topCustomers = Array.from(crmMap.values()).sort((a, b) => b.ltv - a.ltv).slice(0, 5);
            return topCustomers.length === 0 ? (
              <p className="text-xs text-gray-500">No repeat customer data yet.</p>
            ) : (
              <div className="space-y-2">
                {topCustomers.map((c) => {
                  const cleanWa = c.phone.replace(/\D/g, '').slice(-10);
                  const vipMsg = `Namaste ${c.name}! Thank you for being a valued AyurSwift customer. Use VIP code AYURVIP10 for extra 10% OFF on your next order: https://www.ayurswift.in`;
                  return (
                    <div key={c.phone + c.name} className="flex items-center justify-between gap-2 p-2 rounded-xl bg-gray-50 border border-gray-100">
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-gray-900 truncate">{c.name}</div>
                        <div className="text-[10.5px] text-gray-500">
                          {c.orders} orders • LTV <strong className="text-gray-900">₹{Math.round(c.ltv)}</strong>
                        </div>
                      </div>
                      <a
                        href={`https://wa.me/${cleanWa.length === 10 ? `91${cleanWa}` : cleanWa}?text=${encodeURIComponent(vipMsg)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1.5 rounded-lg bg-[#0C831F] text-white text-[10.5px] font-bold hover:bg-[#096B18] transition shrink-0"
                      >
                        Send VIP Coupon
                      </a>
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </div>
      </div>

      {/* Low-Stock Alerts & Unmet Search Demand (Zero-Result Log) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-gray-200 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-gray-900">Low-Stock &amp; Restock Alerts</h3>
            <span className="text-[11px] font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-full">
              Stock ≤ 5 Units
            </span>
          </div>
          {(() => {
            const lowStock = products
              .filter((p) => p.isLive && p.stockQuantity <= 5)
              .sort((a, b) => a.stockQuantity - b.stockQuantity)
              .slice(0, 6);
            if (lowStock.length === 0) {
              return <p className="text-xs text-gray-500">All live SKUs have healthy stock (&gt; 5 units).</p>;
            }
            const restockText = `AyurSwift Restock Needed:\n${lowStock
              .map((p) => `• ${p.name} (${p.stockQuantity} left)`)
              .join('\n')}`;
            return (
              <div className="space-y-2">
                {lowStock.map((p) => (
                  <div key={p.id} className="flex items-center justify-between gap-2 p-2 rounded-xl bg-rose-50/60 border border-rose-100 text-xs">
                    <span className="font-semibold text-gray-900 truncate">{p.name}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full font-extrabold shrink-0 text-[10.5px] ${
                        p.stockQuantity === 0 ? 'bg-rose-600 text-white' : 'bg-amber-100 text-amber-900'
                      }`}
                    >
                      {p.stockQuantity === 0 ? 'OUT OF STOCK' : `${p.stockQuantity} left`}
                    </span>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => navigator.clipboard?.writeText(restockText).catch(() => {})}
                  className="w-full py-1.5 rounded-xl bg-gray-900 text-white text-[11px] font-bold hover:bg-gray-800 cursor-pointer"
                >
                  📋 Copy Supplier Restock List
                </button>
              </div>
            );
          })()}
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-gray-900">Unmet Customer Searches &amp; AI Vector Search</h3>
            <button
              type="button"
              onClick={async (e) => {
                const btn = e.currentTarget;
                btn.disabled = true;
                const orig = btn.textContent;
                btn.textContent = 'Syncing AI Vectors...';
                try {
                  const res = await fetch('/api/admin/reindex-vectors', { method: 'POST' });
                  const data = await res.json().catch(() => ({}));
                  if (res.ok) {
                    btn.textContent = `Synced ${data.indexed ?? 0}/${data.total ?? 0} SKUs ✓`;
                  } else {
                    btn.textContent = data.error || 'Sync failed';
                  }
                } catch {
                  btn.textContent = 'Network error';
                } finally {
                  window.setTimeout(() => {
                    btn.disabled = false;
                    if (orig) btn.textContent = orig;
                  }, 4500);
                }
              }}
              className="px-2.5 py-1 rounded-full bg-[#134E3A] hover:bg-[#0D3A2B] text-white text-[10.5px] font-extrabold transition cursor-pointer disabled:opacity-60"
            >
              Sync AI Vector Search
            </button>
          </div>
          {(() => {
            const zeroSearches = loadZeroResultSearches().slice(0, 6);
            if (zeroSearches.length === 0) {
              return (
                <p className="text-xs text-gray-500">
                  No 0-result searches logged on this device yet. Queries returning 0 products appear here automatically.
                </p>
              );
            }
            return (
              <div className="space-y-1.5">
                {zeroSearches.map((entry) => (
                  <div key={entry.query} className="flex items-center justify-between text-xs p-2 rounded-xl bg-gray-50 border border-gray-100">
                    <span className="font-bold text-gray-900">&ldquo;{entry.query}&rdquo;</span>
                    <span className="text-[11px] font-extrabold text-indigo-700">
                      {entry.count} search{entry.count > 1 ? 'es' : ''}
                    </span>
                  </div>
                ))}
              </div>
            );
          })()}
        </div>
      </div>

      {/* Automated Grievance Officer Queue */}
      <GrievanceAdminQueue />
    </div>
  );
}

interface AdminGrievanceRow {
  id: string;
  order_id: string | null;
  customer_name: string;
  customer_phone: string;
  issue_type: string;
  description: string;
  status: string;
  created_at: string;
}

function GrievanceAdminQueue() {
  const [tickets, setTickets] = useState<AdminGrievanceRow[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/admin/grievances')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!active) return;
        setTickets(Array.isArray(d?.grievances) ? d.grievances : []);
        setLoaded(true);
      })
      .catch(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const markResolved = async (id: string) => {
    const res = await fetch('/api/admin/grievances', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id,
        status: 'RESOLVED',
        resolutionNote: 'Resolved by AyurSwift Grievance Officer.',
      }),
    });
    if (res.ok) {
      setTickets((prev) => prev.map((t) => (t.id === id ? { ...t, status: 'RESOLVED' } : t)));
    }
  };

  if (!loaded) return null;

  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-extrabold text-gray-900">
          Automated Grievance Officer Queue ({tickets.filter((t) => t.status !== 'RESOLVED').length} Open)
        </h3>
        <a
          href="/grievance"
          target="_blank"
          rel="noopener noreferrer"
          className="text-[11px] font-bold text-[#134E3A] hover:underline"
        >
          Open Public Portal →
        </a>
      </div>
      {tickets.length === 0 ? (
        <p className="text-xs text-gray-500">No grievance tickets filed yet. All customer complaints auto-acknowledge with a Ticket ID.</p>
      ) : (
        <div className="space-y-2">
          {tickets.slice(0, 8).map((t) => (
            <div key={t.id} className="p-2.5 rounded-xl bg-gray-50 border border-gray-100 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="min-w-0">
                <div className="font-bold text-gray-900">
                  <span className="font-mono text-[#134E3A]">{t.id}</span> • {t.customer_name} ({t.issue_type})
                </div>
                <p className="text-[11px] text-gray-600 truncate max-w-md">{t.description}</p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <a
                  href={`https://wa.me/91${t.customer_phone.replace(/\D/g, '').slice(-10)}?text=${encodeURIComponent(
                    `Namaste ${t.customer_name}, regarding your AyurSwift Grievance Ticket #${t.id}: `
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1 rounded-lg bg-white border border-gray-200 text-gray-800 text-[10.5px] font-bold hover:bg-gray-100"
                >
                  WhatsApp
                </a>
                {t.status !== 'RESOLVED' ? (
                  <button
                    type="button"
                    onClick={() => markResolved(t.id)}
                    className="px-2.5 py-1 rounded-lg bg-[#134E3A] text-white text-[10.5px] font-bold hover:bg-[#0D3A2B] cursor-pointer"
                  >
                    Mark Resolved
                  </button>
                ) : (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold">
                    RESOLVED
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
