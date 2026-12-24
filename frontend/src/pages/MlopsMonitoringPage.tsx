import { useEffect, useState } from "react";
import { api, ApiError } from "../api/client";
import { RiskBadge } from "../components/StatusBadge";
import { ErrorBanner, LoadingState } from "../components/StateViews";
import type { MLOpsExperimentsOverview, MLOpsPipelinesOverview } from "../types/api";

export function MlopsMonitoringPage() {
  const [experiments, setExperiments] = useState<MLOpsExperimentsOverview | null>(null);
  const [pipelines, setPipelines] = useState<MLOpsPipelinesOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([api.getMlopsExperiments(), api.getMlopsPipelines()])
      .then(([e, p]) => {
        setExperiments(e);
        setPipelines(p);
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : "Failed to load MLOps data."))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingState label="Loading MLflow & Prefect telemetry..." />;
  if (error) return <ErrorBanner message={error} />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">
          MLOps Pipeline Monitoring
        </h1>
        <p className="text-sm text-slate-400">
          MLflow experiment runs, promotion gate status, and Prefect pipeline execution history.
        </p>
      </div>

      <div className="card-surface animate-fade-up overflow-hidden">
        <div className="border-b border-white/[0.08] px-6 py-4">
          <h2 className="text-base font-bold text-white">Prefect Pipeline Executions</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-white/[0.08] bg-white/[0.03] text-xs font-semibold uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-5 py-3.5">Pipeline</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Trigger</th>
                <th className="px-5 py-3.5">Model Ver</th>
                <th className="px-5 py-3.5">MLflow Run</th>
                <th className="px-5 py-3.5">Started At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {(pipelines?.pipeline_runs ?? []).map((r) => (
                <tr key={r.id} className="transition-colors hover:bg-white/[0.04]">
                  <td className="px-5 py-3.5 font-bold text-white">{r.pipeline_name}</td>
                  <td className="px-5 py-3.5"><RiskBadge risk={r.status} /></td>
                  <td className="px-5 py-3.5 text-slate-300">{r.trigger_source}</td>
                  <td className="px-5 py-3.5 font-mono text-xs text-slate-300">
                    {r.model_version ? `v${r.model_version}` : "—"}
                  </td>
                  <td className="px-5 py-3.5 font-mono text-xs text-slate-400">
                    {r.mlflow_run_id ? r.mlflow_run_id.slice(0, 12) : "—"}
                  </td>
                  <td className="px-5 py-3.5 text-xs text-slate-400">
                    {new Date(r.started_at).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card-surface animate-fade-up stagger-1 overflow-hidden">
        <div className="border-b border-white/[0.08] px-6 py-4">
          <h2 className="text-base font-bold text-white">MLflow Experiment History</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-white/[0.08] bg-white/[0.03] text-xs font-semibold uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-5 py-3.5">Run ID</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Best Classifier</th>
                <th className="px-5 py-3.5">ROC-AUC</th>
                <th className="px-5 py-3.5">F1-Score</th>
                <th className="px-5 py-3.5">Promoted</th>
                <th className="px-5 py-3.5">Started</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {(experiments?.experiment_history ?? []).map((run) => (
                <tr key={run.run_id} className="transition-colors hover:bg-white/[0.04]">
                  <td className="px-5 py-3.5 font-mono text-xs text-slate-300">
                    {run.run_id.slice(0, 12)}
                  </td>
                  <td className="px-5 py-3.5"><RiskBadge risk={run.status} /></td>
                  <td className="px-5 py-3.5 text-slate-200">{run.params?.best_classifier ?? "—"}</td>
                  <td className="px-5 py-3.5 font-bold text-sky-400 tabular-nums">
                    {run.metrics?.test_roc_auc?.toFixed(4) ?? "—"}
                  </td>
                  <td className="px-5 py-3.5 font-bold text-white tabular-nums">
                    {run.metrics?.test_f1_score?.toFixed(4) ?? "—"}
                  </td>
                  <td className="px-5 py-3.5 text-slate-300">{run.tags?.promoted ?? "—"}</td>
                  <td className="px-5 py-3.5 text-xs text-slate-400">
                    {new Date(run.start_time).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
