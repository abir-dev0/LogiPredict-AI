import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { API_BASE_URL, api, ApiError } from "../api/client";
import { ChartTooltip } from "../components/ChartTooltip";
import { ErrorBanner, LoadingState } from "../components/StateViews";
import type { MLOpsModelsOverview, Prediction, PredictionExplanation } from "../types/api";

export function ShapExplainabilityPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialId = Number(searchParams.get("predictionId")) || 0;

  const [modelsOverview, setModelsOverview] = useState<MLOpsModelsOverview | null>(null);
  const [recentPredictions, setRecentPredictions] = useState<Prediction[]>([]);
  const [selectedId, setSelectedId] = useState<number>(initialId);
  const [explanation, setExplanation] = useState<PredictionExplanation | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([api.getMlopsModels(), api.listPredictions({ page: 1, page_size: 20 })])
      .then(([m, preds]) => {
        setModelsOverview(m);
        setRecentPredictions(preds.items);
        if (!initialId && preds.items.length > 0) {
          setSelectedId(preds.items[0].id);
        }
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : "Failed to load SHAP data."))
      .finally(() => setLoading(false));
  }, [initialId]);

  useEffect(() => {
    if (!selectedId) return;
    api
      .getPredictionExplanation(selectedId)
      .then(setExplanation)
      .catch((err) =>
        setError(err instanceof ApiError ? err.message : "Failed to load prediction explanation.")
      );
  }, [selectedId]);

  if (loading) return <LoadingState label="Loading SHAP explanations..." />;
  if (error) return <ErrorBanner message={error} />;

  const globalTop = (modelsOverview?.global_shap?.top_business_features ?? []).slice(0, 12);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">SHAP Explainable AI</h1>
        <p className="text-sm text-slate-400">
          Global model feature importance, beeswarm distribution, and per-shipment SHAP attributions.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card-surface animate-fade-up p-6">
          <h2 className="mb-4 text-base font-bold text-white">
            Global Feature Importance (Mean |SHAP|)
          </h2>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={globalTop} layout="vertical" margin={{ left: 30, right: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.07)" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: "#94A3B8" }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="feature" width={150} tick={{ fontSize: 11, fill: "#CBD5E1" }} axisLine={false} tickLine={false} />
                <Tooltip content={<ChartTooltip />} cursor={{ fill: "rgba(255,255,255,0.04)" }} />
                <Bar dataKey="mean_abs_shap" name="Mean |SHAP|" fill="#38BDF8" radius={[0, 8, 8, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card-surface animate-fade-up stagger-1 p-6">
          <h2 className="mb-4 text-base font-bold text-white">
            SHAP Beeswarm Plot (Encoded Features)
          </h2>
          <div className="overflow-hidden rounded-2xl bg-white/95 p-3 ring-1 ring-white/15">
            <img
              src={`${API_BASE_URL}/reports-static/shap_beeswarm.png`}
              alt="SHAP Beeswarm Plot"
              className="max-h-80 w-full rounded-xl object-contain"
            />
          </div>
        </div>
      </div>

      <div className="card-surface animate-fade-up stagger-2 p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-white">
              Individual Shipment SHAP Breakdown
            </h2>
            {explanation && (
              <p className="mt-0.5 text-xs text-slate-400 tabular-nums">
                Base Value: {explanation.base_value.toFixed(4)} · Sum of SHAP:{" "}
                {explanation.shap_sum.toFixed(4)}
              </p>
            )}
          </div>
          <select
            value={selectedId || ""}
            onChange={(e) => {
              const nextId = Number(e.target.value);
              setSelectedId(nextId);
              setSearchParams({ predictionId: String(nextId) });
            }}
            className="input-modern w-auto min-w-[260px] rounded-full"
          >
            {recentPredictions.map((p) => (
              <option key={p.id} value={p.id}>
                Prediction #{p.id} ({(p.late_probability * 100).toFixed(1)}% - {p.risk_level})
              </option>
            ))}
          </select>
        </div>

        {explanation ? (
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={explanation.top_contributors}
                  layout="vertical"
                  margin={{ left: 30, right: 20 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.07)" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11, fill: "#94A3B8" }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="feature" width={145} tick={{ fontSize: 11, fill: "#CBD5E1" }} axisLine={false} tickLine={false} />
                  <Tooltip content={<ChartTooltip />} cursor={{ fill: "rgba(255,255,255,0.04)" }} />
                  <Bar dataKey="shap_value" name="SHAP Contribution" radius={[6, 6, 6, 6]}>
                    {explanation.top_contributors.map((entry, idx) => (
                      <Cell key={idx} fill={entry.shap_value >= 0 ? "#F87171" : "#34D399"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-white/[0.08]">
              <table className="w-full text-left text-xs">
                <thead className="bg-white/[0.04] uppercase text-slate-400">
                  <tr>
                    <th className="px-4 py-2.5">Feature</th>
                    <th className="px-4 py-2.5">Input Value</th>
                    <th className="px-4 py-2.5 text-right">SHAP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {explanation.top_contributors.map((c) => (
                    <tr key={c.feature} className="hover:bg-white/[0.04]">
                      <td className="px-4 py-2.5 font-semibold text-white">{c.feature}</td>
                      <td className="px-4 py-2.5 text-slate-300">{String(c.value ?? "—")}</td>
                      <td
                        className={`px-4 py-2.5 text-right font-bold tabular-nums ${
                          c.shap_value >= 0 ? "text-red-400" : "text-emerald-400"
                        }`}
                      >
                        {c.shap_value >= 0 ? `+${c.shap_value.toFixed(4)}` : c.shap_value.toFixed(4)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <p className="text-sm text-slate-400">No persisted predictions available yet.</p>
        )}
      </div>
    </div>
  );
}
