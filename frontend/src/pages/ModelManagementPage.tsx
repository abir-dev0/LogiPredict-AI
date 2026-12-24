import { useEffect, useState } from "react";
import { API_BASE_URL, api, ApiError } from "../api/client";
import { RiskBadge } from "../components/StatusBadge";
import { ErrorBanner, LoadingState } from "../components/StateViews";
import type { MLOpsModelsOverview } from "../types/api";

export function ModelManagementPage() {
  const [data, setData] = useState<MLOpsModelsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getMlopsModels()
      .then(setData)
      .catch((err) => setError(err instanceof ApiError ? err.message : "Failed to load models."))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingState label="Loading model registry..." />;
  if (error || !data) return <ErrorBanner message={error || "No model data."} />;

  const clfModels = data.model_comparison?.classification?.models ?? {};
  const regModels = data.model_comparison?.regression?.models ?? {};

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">
          Model Management &amp; Evaluation
        </h1>
        <p className="text-sm text-slate-400">
          Registered Scikit-learn models, promotion gate metrics, and diagnostic curves.
        </p>
      </div>

      <div className="card-surface animate-fade-up overflow-hidden">
        <div className="border-b border-white/[0.08] px-6 py-4">
          <h2 className="text-base font-bold text-white">Registered Model Versions</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-white/[0.08] bg-white/[0.03] text-xs font-semibold uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-5 py-3.5">Model</th>
                <th className="px-5 py-3.5">Version</th>
                <th className="px-5 py-3.5">Algorithm</th>
                <th className="px-5 py-3.5">Threshold</th>
                <th className="px-5 py-3.5">ROC-AUC</th>
                <th className="px-5 py-3.5">F1-Score</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Trained At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {data.models.map((m) => (
                <tr key={m.id} className="transition-colors hover:bg-white/[0.04]">
                  <td className="px-5 py-3.5 font-bold text-white">{m.model_name}</td>
                  <td className="px-5 py-3.5 font-mono text-xs text-slate-300">v{m.version}</td>
                  <td className="px-5 py-3.5 text-slate-200">{m.algorithm}</td>
                  <td className="px-5 py-3.5 text-slate-300 tabular-nums">{m.decision_threshold.toFixed(4)}</td>
                  <td className="px-5 py-3.5 font-bold text-sky-400 tabular-nums">
                    {typeof m.metrics?.roc_auc === "number" ? m.metrics.roc_auc.toFixed(4) : "—"}
                  </td>
                  <td className="px-5 py-3.5 font-bold text-white tabular-nums">
                    {typeof m.metrics?.f1_score === "number" ? m.metrics.f1_score.toFixed(4) : "—"}
                  </td>
                  <td className="px-5 py-3.5"><RiskBadge risk={m.status} /></td>
                  <td className="px-5 py-3.5 text-xs text-slate-400">
                    {new Date(m.trained_at).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card-surface animate-fade-up stagger-1 overflow-hidden">
          <div className="border-b border-white/[0.08] px-6 py-4">
            <h2 className="text-base font-bold text-white">
              Classification Benchmark (Test Set)
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-white/[0.03] uppercase text-slate-400">
                <tr>
                  <th className="px-4 py-3">Model</th>
                  <th className="px-4 py-3">Acc</th>
                  <th className="px-4 py-3">Prec</th>
                  <th className="px-4 py-3">Rec</th>
                  <th className="px-4 py-3">F1</th>
                  <th className="px-4 py-3">ROC-AUC</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {Object.entries(clfModels).map(([name, val]) => {
                  const t = val.test as Record<string, number>;
                  return (
                    <tr key={name} className="hover:bg-white/[0.04]">
                      <td className="px-4 py-3 font-bold text-white">{name}</td>
                      <td className="px-4 py-3 text-slate-300 tabular-nums">{t.accuracy?.toFixed(4)}</td>
                      <td className="px-4 py-3 text-slate-300 tabular-nums">{t.precision?.toFixed(4)}</td>
                      <td className="px-4 py-3 text-slate-300 tabular-nums">{t.recall?.toFixed(4)}</td>
                      <td className="px-4 py-3 text-slate-300 tabular-nums">{t.f1_score?.toFixed(4)}</td>
                      <td className="px-4 py-3 font-extrabold text-sky-400 tabular-nums">
                        {t.roc_auc?.toFixed(4)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card-surface animate-fade-up stagger-2 overflow-hidden">
          <div className="border-b border-white/[0.08] px-6 py-4">
            <h2 className="text-base font-bold text-white">
              Duration Regression Benchmark (Test Set)
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-white/[0.03] uppercase text-slate-400">
                <tr>
                  <th className="px-4 py-3">Model</th>
                  <th className="px-4 py-3">MAE (days)</th>
                  <th className="px-4 py-3">RMSE (days)</th>
                  <th className="px-4 py-3">R²</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {Object.entries(regModels).map(([name, val]) => (
                  <tr key={name} className="hover:bg-white/[0.04]">
                    <td className="px-4 py-3 font-bold text-white">{name}</td>
                    <td className="px-4 py-3 text-slate-300 tabular-nums">{val.test.mae?.toFixed(4)}</td>
                    <td className="px-4 py-3 text-slate-300 tabular-nums">{val.test.rmse?.toFixed(4)}</td>
                    <td className="px-4 py-3 text-sky-400 font-bold tabular-nums">{val.test.r2?.toFixed(4)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card-surface animate-fade-up stagger-2 p-6">
          <h3 className="mb-3 text-sm font-bold text-white">ROC &amp; Precision-Recall Curves</h3>
          <div className="overflow-hidden rounded-2xl bg-white/95 p-3 ring-1 ring-white/15">
            <img
              src={`${API_BASE_URL}/reports-static/classification_roc_pr_curves.png`}
              alt="ROC and PR Curves"
              className="w-full rounded-xl object-contain"
            />
          </div>
        </div>
        <div className="card-surface animate-fade-up stagger-3 p-6">
          <h3 className="mb-3 text-sm font-bold text-white">Best Model Confusion Matrix</h3>
          <div className="overflow-hidden rounded-2xl bg-white/95 p-3 ring-1 ring-white/15">
            <img
              src={`${API_BASE_URL}/reports-static/best_model_confusion_matrix.png`}
              alt="Confusion Matrix"
              className="mx-auto max-h-72 rounded-xl object-contain"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
