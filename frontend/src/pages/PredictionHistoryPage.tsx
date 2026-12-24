import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, ApiError } from "../api/client";
import { RiskBadge } from "../components/StatusBadge";
import { ErrorBanner, LoadingState } from "../components/StateViews";
import type { PaginatedPredictions } from "../types/api";

export function PredictionHistoryPage() {
  const [data, setData] = useState<PaginatedPredictions | null>(null);
  const [page, setPage] = useState(1);
  const [riskFilter, setRiskFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    api
      .listPredictions({ page, page_size: 15, risk_level: riskFilter || undefined })
      .then((res) => {
        setData(res);
        setError(null);
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : "Failed to load predictions."))
      .finally(() => setLoading(false));
  }, [page, riskFilter]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Prediction History</h1>
          <p className="text-sm text-slate-400">
            Audit trail of persisted ML delay risk scores and SHAP explanations.
          </p>
        </div>
        <select
          value={riskFilter}
          onChange={(e) => {
            setRiskFilter(e.target.value);
            setPage(1);
          }}
          className="input-modern w-auto min-w-[160px] rounded-full"
        >
          <option value="">All Risk Levels</option>
          <option value="high">High Risk</option>
          <option value="medium">Medium Risk</option>
          <option value="low">Low Risk</option>
        </select>
      </div>

      {error && <ErrorBanner message={error} />}
      {loading ? (
        <LoadingState />
      ) : (
        <div className="card-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-white/[0.08] bg-white/[0.03] text-xs font-semibold uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-5 py-3.5">Prediction</th>
                  <th className="px-5 py-3.5">Shipment</th>
                  <th className="px-5 py-3.5">Late Probability</th>
                  <th className="px-5 py-3.5">Risk Level</th>
                  <th className="px-5 py-3.5">Est. Duration</th>
                  <th className="px-5 py-3.5">Timestamp</th>
                  <th className="px-5 py-3.5 text-right">Explainability</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {(data?.items ?? []).map((p) => (
                  <tr key={p.id} className="transition-colors hover:bg-white/[0.04]">
                    <td className="px-5 py-3.5 font-bold text-white tabular-nums">#{p.id}</td>
                    <td className="px-5 py-3.5">
                      {p.shipment_id ? (
                        <Link
                          to={`/shipments/${p.shipment_id}`}
                          className="font-semibold text-blue-400 hover:text-blue-300 hover:underline"
                        >
                          Shipment #{p.shipment_id}
                        </Link>
                      ) : (
                        <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs text-slate-300">
                          Ad-hoc
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 font-bold text-white tabular-nums">
                      {(p.late_probability * 100).toFixed(1)}%
                    </td>
                    <td className="px-5 py-3.5">
                      <RiskBadge risk={p.risk_level} />
                    </td>
                    <td className="px-5 py-3.5 text-slate-300 tabular-nums">
                      {p.estimated_duration_days !== null ? `${p.estimated_duration_days}d` : "—"}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-400">
                      {new Date(p.created_at).toLocaleString()}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Link
                        to={`/explainability?predictionId=${p.id}`}
                        className="btn-secondary px-3 py-1 text-xs text-blue-300"
                      >
                        View SHAP
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between border-t border-white/[0.07] bg-white/[0.02] px-5 py-3.5 text-xs font-medium text-slate-400">
            <span>Total logged predictions: {data?.total ?? 0}</span>
            <div className="flex gap-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage((x) => x - 1)}
                className="btn-secondary px-3.5 py-1.5 text-xs disabled:opacity-40"
              >
                Previous
              </button>
              <button
                disabled={!data || page * 15 >= data.total}
                onClick={() => setPage((x) => x + 1)}
                className="btn-secondary px-3.5 py-1.5 text-xs disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
