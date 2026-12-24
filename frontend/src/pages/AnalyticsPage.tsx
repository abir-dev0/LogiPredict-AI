import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api, ApiError } from "../api/client";
import { ChartTooltip } from "../components/ChartTooltip";
import { ErrorBanner, LoadingState } from "../components/StateViews";
import type { DelayAnalytics, RegionAnalytics, ShippingModeAnalytics } from "../types/api";

const PIE_COLORS = ["#38BDF8", "#3B82F6", "#FB923C", "#F87171", "#34D399"];

export function AnalyticsPage() {
  const [delays, setDelays] = useState<DelayAnalytics | null>(null);
  const [regions, setRegions] = useState<RegionAnalytics | null>(null);
  const [modes, setModes] = useState<ShippingModeAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      api.getDelayAnalytics(),
      api.getRegionAnalytics(),
      api.getShippingModeAnalytics(),
    ])
      .then(([d, r, m]) => {
        setDelays(d);
        setRegions(r);
        setModes(m);
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : "Failed to load analytics."))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingState label="Computing logistics analytics..." />;
  if (error) return <ErrorBanner message={error} />;

  const regionChart = (regions?.by_region ?? []).slice(0, 12).map((r) => ({
    ...r,
    late_pct: Number((r.late_rate * 100).toFixed(1)),
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">
          Logistics Performance Analytics
        </h1>
        <p className="text-sm text-slate-400">
          Regional delay hotspots, delivery status distribution, and shipping mode SLA benchmarks.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card-surface animate-fade-up p-6">
          <h2 className="mb-4 text-base font-bold text-white">
            Top Regions by Delay Rate (%)
          </h2>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={regionChart} layout="vertical" margin={{ left: 30, right: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.07)" horizontal={false} />
                <XAxis type="number" unit="%" domain={[0, 100]} tick={{ fontSize: 11, fill: "#94A3B8" }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="order_region" width={135} tick={{ fontSize: 11, fill: "#CBD5E1" }} axisLine={false} tickLine={false} />
                <Tooltip content={<ChartTooltip suffix="%" />} cursor={{ fill: "rgba(255,255,255,0.04)" }} />
                <Bar dataKey="late_pct" name="Late Rate" fill="#3B82F6" radius={[0, 8, 8, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card-surface animate-fade-up stagger-1 p-6">
          <h2 className="mb-4 text-base font-bold text-white">
            Delivery Status Distribution
          </h2>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={delays?.by_delivery_status ?? []}
                  dataKey="count"
                  nameKey="delivery_status"
                  cx="50%"
                  cy="50%"
                  innerRadius={58}
                  outerRadius={105}
                  paddingAngle={4}
                  stroke="rgba(6, 11, 24, 0.9)"
                  strokeWidth={2}
                >
                  {(delays?.by_delivery_status ?? []).map((_, idx) => (
                    <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip content={<ChartTooltip />} />
                <Legend wrapperStyle={{ fontSize: "12px", color: "#CBD5E1" }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="card-surface animate-fade-up stagger-2 overflow-hidden">
        <div className="border-b border-white/[0.08] px-6 py-4">
          <h2 className="text-base font-bold text-white">Shipping Mode SLA Performance</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-white/[0.08] bg-white/[0.03] text-xs font-semibold uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-6 py-3.5">Shipping Mode</th>
                <th className="px-6 py-3.5">Shipments</th>
                <th className="px-6 py-3.5">Delayed</th>
                <th className="px-6 py-3.5">Late Rate</th>
                <th className="px-6 py-3.5">Avg Scheduled</th>
                <th className="px-6 py-3.5">Avg Real Duration</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {(modes?.shipping_modes ?? []).map((m) => (
                <tr key={m.shipping_mode} className="transition-colors hover:bg-white/[0.04]">
                  <td className="px-6 py-3.5 font-bold text-white">{m.shipping_mode}</td>
                  <td className="px-6 py-3.5 text-slate-200 tabular-nums">{m.shipments}</td>
                  <td className="px-6 py-3.5 text-slate-200 tabular-nums">{m.delayed}</td>
                  <td className="px-6 py-3.5 font-bold text-red-400 tabular-nums">
                    {(m.late_rate * 100).toFixed(1)}%
                  </td>
                  <td className="px-6 py-3.5 text-slate-300 tabular-nums">{m.avg_scheduled_days} days</td>
                  <td className="px-6 py-3.5 text-slate-300 tabular-nums">{m.avg_real_days} days</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
