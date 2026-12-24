import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Sparkles } from "lucide-react";
import { api, ApiError } from "../api/client";
import { DeliveryStatusBadge, RiskBadge } from "../components/StatusBadge";
import { ErrorBanner, LoadingState } from "../components/StateViews";
import type { Prediction, Shipment } from "../types/api";

export function ShipmentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const shipmentId = Number(id);

  const [shipment, setShipment] = useState<Shipment | null>(null);
  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [loading, setLoading] = useState(true);
  const [predicting, setPredicting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = () => {
    setLoading(true);
    Promise.all([
      api.getShipment(shipmentId),
      api.listPredictions({ shipment_id: shipmentId, page_size: 10 }),
    ])
      .then(([s, p]) => {
        setShipment(s);
        setPredictions(p.items);
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : "Failed to load shipment."))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, [shipmentId]);

  const handleRunPrediction = async () => {
    setPredicting(true);
    setError(null);
    try {
      await api.predictDelay({ shipment_id: shipmentId });
      loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Prediction failed.");
    } finally {
      setPredicting(false);
    }
  };

  if (loading) return <LoadingState />;
  if (error || !shipment) return <ErrorBanner message={error || "Shipment not found."} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link to="/shipments" className="btn-secondary p-2.5">
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">
              Shipment #{shipment.id}
            </h1>
            <p className="text-sm text-slate-400">
              Order Ref: <span className="font-mono text-slate-300">{shipment.external_order_id || "Manual"}</span>{" "}
              · {new Date(shipment.order_date).toLocaleString()}
            </p>
          </div>
        </div>

        <button onClick={handleRunPrediction} disabled={predicting} className="btn-primary">
          <Sparkles className="h-4 w-4" />
          {predicting ? "Scoring Model & SHAP..." : "Run Delay Prediction"}
        </button>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div className="card-surface animate-fade-up stagger-1 p-6">
          <h2 className="mb-4 text-xs font-bold uppercase tracking-widest text-blue-400">
            Transit &amp; Mode
          </h2>
          <dl className="space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <dt className="text-slate-400">Status</dt>
              <dd><DeliveryStatusBadge status={shipment.delivery_status} /></dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-400">Shipping Mode</dt>
              <dd className="font-semibold text-white">{shipment.shipping_mode}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-400">Scheduled Days</dt>
              <dd className="text-slate-200 tabular-nums">{shipment.days_for_shipment_scheduled} days</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-400">Actual Days</dt>
              <dd className="text-slate-200 tabular-nums">{shipment.days_for_shipping_real ?? "Pending"}</dd>
            </div>
          </dl>
        </div>

        <div className="card-surface animate-fade-up stagger-2 p-6">
          <h2 className="mb-4 text-xs font-bold uppercase tracking-widest text-sky-400">
            Geography
          </h2>
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-400">Market</dt>
              <dd className="font-semibold text-white">{shipment.market}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-400">Order Region</dt>
              <dd className="text-slate-200">{shipment.order_region}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-400">Country / City</dt>
              <dd className="text-slate-200">{shipment.order_country}{shipment.order_city ? ` (${shipment.order_city})` : ""}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-400">Customer Segment</dt>
              <dd className="text-slate-200">{shipment.customer_segment}</dd>
            </div>
          </dl>
        </div>

        <div className="card-surface animate-fade-up stagger-3 p-6">
          <h2 className="mb-4 text-xs font-bold uppercase tracking-widest text-indigo-400">
            Order Economics
          </h2>
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between gap-2">
              <dt className="text-slate-400">Dept / Category</dt>
              <dd className="text-right text-slate-200">{shipment.department_name} / {shipment.category_name}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-400">Quantity</dt>
              <dd className="text-slate-200 tabular-nums">{shipment.order_item_quantity}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-400">Sales</dt>
              <dd className="font-semibold text-white tabular-nums">${shipment.sales.toFixed(2)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-400">Benefit / Payment</dt>
              <dd className="text-slate-200 tabular-nums">${shipment.benefit_per_order.toFixed(2)} ({shipment.type})</dd>
            </div>
          </dl>
        </div>
      </div>

      <div className="card-surface p-6">
        <h2 className="mb-4 text-base font-bold text-white">
          Linked ML Predictions ({predictions.length})
        </h2>
        {predictions.length === 0 ? (
          <p className="text-sm text-slate-400">
            No predictions run yet for this shipment. Click &ldquo;Run Delay Prediction&rdquo; above.
          </p>
        ) : (
          <div className="space-y-3">
            {predictions.map((p) => (
              <div
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-4 transition hover:border-blue-500/30"
              >
                <div className="flex items-center gap-3">
                  <RiskBadge risk={p.risk_level} />
                  <div>
                    <p className="text-sm font-bold text-white tabular-nums">
                      {(p.late_probability * 100).toFixed(1)}% Late Probability
                    </p>
                    <p className="text-xs text-slate-400">
                      Est. Duration: {p.estimated_duration_days ?? "—"} days ·{" "}
                      {new Date(p.created_at).toLocaleString()}
                    </p>
                  </div>
                </div>
                <Link
                  to={`/explainability?predictionId=${p.id}`}
                  className="btn-secondary px-3.5 py-1.5 text-xs text-blue-300"
                >
                  Inspect SHAP Waterfall →
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
