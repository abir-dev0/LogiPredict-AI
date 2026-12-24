import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertOctagon,
  ArrowRight,
  ArrowUpRight,
  Clock,
  Package,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "../api/client";
import { ChartTooltip } from "../components/ChartTooltip";
import { CircularRing } from "../components/CircularRing";
import { RiskBadge } from "../components/StatusBadge";
import { ErrorBanner, LoadingState } from "../components/StateViews";
import type {
  DashboardKpis,
  DelayAnalytics,
  Prediction,
  RegionAnalytics,
  ShippingModeAnalytics,
} from "../types/api";

type ChartTab = "trend" | "modes" | "markets";
type RightTab = "queue" | "corridors";

export function DashboardPage() {
  const [kpis, setKpis] = useState<DashboardKpis | null>(null);
  const [delays, setDelays] = useState<DelayAnalytics | null>(null);
  const [regions, setRegions] = useState<RegionAnalytics | null>(null);
  const [modes, setModes] = useState<ShippingModeAnalytics | null>(null);
  const [highRiskFeed, setHighRiskFeed] = useState<Prediction[]>([]);
  const [chartTab, setChartTab] = useState<ChartTab>("modes");
  const [rightTab, setRightTab] = useState<RightTab>("queue");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      api.getDashboardKpis(),
      api.getDelayAnalytics(),
      api.getRegionAnalytics(),
      api.getShippingModeAnalytics(),
      api.listPredictions({ risk_level: "high", page: 1, page_size: 5 }),
    ])
      .then(([k, d, r, m, preds]) => {
        setKpis(k);
        setDelays(d);
        setRegions(r);
        setModes(m);
        setHighRiskFeed(preds.items);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load dashboard."))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingState label="Loading live logistics telemetry..." />;
  if (error || !kpis) return <ErrorBanner message={error || "No dashboard data."} />;

  const modeChartData = (modes?.shipping_modes ?? []).map((m) => ({
    ...m,
    late_pct: Number((m.late_rate * 100).toFixed(1)),
  }));

  const marketChartData = (regions?.by_market ?? []).map((m) => ({
    ...m,
    late_pct: Number((m.late_rate * 100).toFixed(1)),
  }));

  const trendData = (delays?.monthly_trend ?? []).map((t) => ({
    ...t,
    late_pct: Number((t.late_rate * 100).toFixed(1)),
  }));

  const topRiskRegions = [...(regions?.by_region ?? [])]
    .sort((a, b) => b.late_rate - a.late_rate)
    .slice(0, 5);

  const onTimePct = kpis.on_time_delivery_rate * 100;
  const delayedPct =
    kpis.total_shipments > 0 ? (kpis.delayed_shipments / kpis.total_shipments) * 100 : 0;

  return (
    <div className="space-y-6">
      {/* Row 1: Asymmetric Dark Bento Spotlight */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* SLA Spotlight Hero Card (5 cols) */}
        <div className="card-dark animate-fade-up relative overflow-hidden p-7 lg:col-span-5">
          <div
            className="animate-orb-a pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full opacity-35 blur-3xl"
            style={{ background: "radial-gradient(circle, #38BDF8 0%, transparent 70%)" }}
          />
          <div className="relative flex h-full flex-col justify-between gap-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-sky-300">
                  Delivery Performance
                </p>
                <h1 className="mt-1 text-2xl font-bold tracking-tight text-white">
                  On-Time SLA Health
                </h1>
              </div>
              <Link
                to="/predict"
                className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white ring-1 ring-white/15 backdrop-blur-sm transition hover:bg-white/20"
              >
                <Sparkles className="h-3.5 w-3.5 text-sky-300" />
                Score Order
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-6">
              <CircularRing
                percentage={onTimePct}
                size={140}
                strokeWidth={11}
                color="#38BDF8"
                sublabel="On-Time"
              />
              <div className="flex-1 space-y-3">
                <div className="rounded-2xl border border-white/10 bg-white/[0.06] px-4 py-3">
                  <p className="text-xs text-slate-300">Delivered Shipments</p>
                  <p className="mt-0.5 text-xl font-bold text-white tabular-nums">
                    {kpis.delivered_shipments.toLocaleString()}
                  </p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-white/[0.06] px-4 py-3">
                  <p className="text-xs text-slate-300">Delayed Shipments</p>
                  <p className="mt-0.5 text-xl font-bold text-orange-300 tabular-nums">
                    {kpis.delayed_shipments.toLocaleString()}
                    <span className="ml-2 text-xs font-medium text-slate-400">
                      ({delayedPct.toFixed(1)}%)
                    </span>
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right 2x2 Dark Bento Metric Tiles (7 cols) */}
        <div className="grid gap-5 sm:grid-cols-2 lg:col-span-7">
          <div className="card-surface animate-fade-up stagger-1 flex flex-col justify-between p-6 hover:-translate-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-400">Total Shipments</span>
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-blue-500/15 text-blue-400">
                <Package className="h-5 w-5" />
              </span>
            </div>
            <div className="mt-4">
              <p className="text-3xl font-bold tracking-tight text-white tabular-nums">
                {kpis.total_shipments.toLocaleString()}
              </p>
              <div className="mt-2 flex items-center justify-between text-xs">
                <span className="text-slate-400">
                  {kpis.total_predictions.toLocaleString()} ML predictions
                </span>
                <Link to="/shipments" className="font-semibold text-blue-400 hover:text-blue-300">
                  Manage →
                </Link>
              </div>
            </div>
          </div>

          <div className="card-surface animate-fade-up stagger-2 flex flex-col justify-between p-6 hover:-translate-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-400">Predicted High-Risk</span>
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-red-500/15 text-red-400">
                <ShieldAlert className="h-5 w-5" />
              </span>
            </div>
            <div className="mt-4">
              <p className="text-3xl font-bold tracking-tight text-red-400 tabular-nums">
                {kpis.predicted_high_risk_shipments.toLocaleString()}
              </p>
              <div className="mt-2 flex items-center justify-between text-xs">
                <span className="text-slate-400">{kpis.unread_notifications} unread alerts</span>
                <Link to="/notifications" className="font-semibold text-red-400 hover:text-red-300">
                  Review →
                </Link>
              </div>
            </div>
          </div>

          <div className="card-surface animate-fade-up stagger-3 flex flex-col justify-between p-6 hover:-translate-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-400">Avg Shipping Duration</span>
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-sky-500/15 text-sky-400">
                <Clock className="h-5 w-5" />
              </span>
            </div>
            <div className="mt-4">
              <p className="text-3xl font-bold tracking-tight text-white tabular-nums">
                {kpis.average_shipping_duration.toFixed(2)}
                <span className="ml-1.5 text-sm font-medium text-slate-400">days</span>
              </p>
              <p className="mt-2 text-xs text-slate-400">Observed transit duration across orders</p>
            </div>
          </div>

          <div className="card-surface animate-fade-up stagger-4 flex flex-col justify-between p-6 hover:-translate-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-400">Delay Ratio</span>
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-orange-500/15 text-orange-400">
                <AlertOctagon className="h-5 w-5" />
              </span>
            </div>
            <div className="mt-4">
              <p className="text-3xl font-bold tracking-tight text-white tabular-nums">
                {delayedPct.toFixed(1)}%
              </p>
              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-orange-400 to-red-500 transition-all duration-700"
                  style={{ width: `${Math.min(100, delayedPct)}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Row 2: Interactive Multi-View Analytics + Live Operations Panel */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Multi-Tab Interactive Chart Card (7 cols) */}
        <div className="card-surface animate-fade-up stagger-2 p-6 lg:col-span-7">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-white">Logistics Analytics</h2>
              <p className="text-xs text-slate-400">
                Switch views to inspect shipping tiers, markets, and monthly delay trends
              </p>
            </div>

            <div className="inline-flex rounded-full border border-white/10 bg-[#060B18]/80 p-1 text-xs font-semibold">
              {(
                [
                  { id: "modes", label: "Shipping Modes" },
                  { id: "markets", label: "Markets" },
                  { id: "trend", label: "Monthly Trend" },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  onClick={() => setChartTab(t.id)}
                  className={`rounded-full px-3.5 py-1.5 transition-all ${
                    chartTab === t.id
                      ? "bg-blue-600 text-white shadow-md shadow-blue-600/30"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              {chartTab === "modes" ? (
                <BarChart data={modeChartData}>
                  <defs>
                    <linearGradient id="modernBar" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#38BDF8" />
                      <stop offset="100%" stopColor="#2563EB" />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.07)" vertical={false} />
                  <XAxis dataKey="shipping_mode" tick={{ fontSize: 12, fill: "#94A3B8" }} axisLine={false} tickLine={false} />
                  <YAxis unit="%" domain={[0, 100]} tick={{ fontSize: 12, fill: "#94A3B8" }} axisLine={false} tickLine={false} />
                  <Tooltip content={<ChartTooltip suffix="%" />} cursor={{ fill: "rgba(255,255,255,0.04)" }} />
                  <Bar dataKey="late_pct" name="Late Rate" fill="url(#modernBar)" radius={[12, 12, 4, 4]} barSize={46} />
                </BarChart>
              ) : chartTab === "markets" ? (
                <BarChart data={marketChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.07)" vertical={false} />
                  <XAxis dataKey="market" tick={{ fontSize: 12, fill: "#94A3B8" }} axisLine={false} tickLine={false} />
                  <YAxis yAxisId="left" tick={{ fontSize: 12, fill: "#94A3B8" }} axisLine={false} tickLine={false} />
                  <YAxis yAxisId="right" orientation="right" unit="%" domain={[0, 100]} tick={{ fontSize: 12, fill: "#94A3B8" }} axisLine={false} tickLine={false} />
                  <Tooltip content={<ChartTooltip />} cursor={{ fill: "rgba(255,255,255,0.04)" }} />
                  <Legend wrapperStyle={{ fontSize: "12px", color: "#CBD5E1" }} />
                  <Bar yAxisId="left" dataKey="shipments" name="Shipments" fill="#3B82F6" radius={[10, 10, 4, 4]} />
                  <Bar yAxisId="right" dataKey="late_pct" name="Late Rate (%)" fill="#FB923C" radius={[10, 10, 4, 4]} />
                </BarChart>
              ) : (
                <AreaChart data={trendData}>
                  <defs>
                    <linearGradient id="modernArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#38BDF8" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#38BDF8" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.07)" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: "#94A3B8" }} axisLine={false} tickLine={false} />
                  <YAxis unit="%" domain={[0, 100]} tick={{ fontSize: 12, fill: "#94A3B8" }} axisLine={false} tickLine={false} />
                  <Tooltip content={<ChartTooltip suffix="%" />} />
                  <Area
                    type="monotone"
                    dataKey="late_pct"
                    name="Late Rate"
                    stroke="#38BDF8"
                    strokeWidth={2.5}
                    fill="url(#modernArea)"
                  />
                </AreaChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>

        {/* Right Interactive Feed / Corridors Bento (5 cols) */}
        <div className="card-surface animate-fade-up stagger-3 flex flex-col p-6 lg:col-span-5">
          <div className="mb-5 flex items-center justify-between gap-2">
            <div className="inline-flex rounded-full border border-white/10 bg-[#060B18]/80 p-1 text-xs font-semibold">
              <button
                onClick={() => setRightTab("queue")}
                className={`rounded-full px-3.5 py-1.5 transition-all ${
                  rightTab === "queue"
                    ? "bg-blue-600 text-white shadow-md shadow-blue-600/30"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                High-Risk Queue
              </button>
              <button
                onClick={() => setRightTab("corridors")}
                className={`rounded-full px-3.5 py-1.5 transition-all ${
                  rightTab === "corridors"
                    ? "bg-blue-600 text-white shadow-md shadow-blue-600/30"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                Risk Corridors
              </button>
            </div>
            <Link
              to={rightTab === "queue" ? "/predictions" : "/analytics"}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-400 hover:text-blue-300"
            >
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {rightTab === "queue" ? (
            <div className="flex-1 space-y-3">
              {highRiskFeed.length === 0 ? (
                <div className="flex h-full items-center justify-center rounded-2xl border border-white/[0.06] bg-white/[0.03] p-6 text-xs text-slate-400">
                  No high-risk predictions logged yet.
                </div>
              ) : (
                highRiskFeed.map((p) => (
                  <Link
                    key={p.id}
                    to={`/explainability?predictionId=${p.id}`}
                    className="group flex items-center justify-between gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.03] p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-500/35 hover:bg-blue-500/[0.08]"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-white">
                          {p.shipment_id ? `Shipment #${p.shipment_id}` : `Prediction #${p.id}`}
                        </span>
                        <RiskBadge risk={p.risk_level} />
                      </div>
                      <p className="mt-1 text-xs text-slate-400">
                        Est. transit: {p.estimated_duration_days ?? "—"} days ·{" "}
                        {new Date(p.created_at).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-base font-bold text-red-400 tabular-nums">
                        {(p.late_probability * 100).toFixed(0)}%
                      </span>
                      <ArrowUpRight className="h-4 w-4 text-slate-500 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-blue-400" />
                    </div>
                  </Link>
                ))
              )}
            </div>
          ) : (
            <div className="flex-1 space-y-3">
              {topRiskRegions.map((reg) => {
                const pct = Math.round(reg.late_rate * 100);
                return (
                  <div
                    key={reg.order_region}
                    className="rounded-2xl border border-white/[0.07] bg-white/[0.03] p-3.5"
                  >
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="text-slate-200">{reg.order_region}</span>
                      <span className="text-red-400 tabular-nums">{pct}% late</span>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-orange-400 to-red-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <p className="mt-1.5 text-[11px] text-slate-400">
                      {reg.shipments} shipments · {reg.avg_shipping_days}d avg transit
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
