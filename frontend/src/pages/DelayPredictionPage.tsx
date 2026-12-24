import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Clock, Flame, Plane, Sparkles, Truck, Zap } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api, ApiError } from "../api/client";
import { ChartTooltip } from "../components/ChartTooltip";
import { CircularRing } from "../components/CircularRing";
import { RiskBadge } from "../components/StatusBadge";
import { ErrorBanner } from "../components/StateViews";
import type { Prediction } from "../types/api";

const MODES = [
  { id: "Same Day", days: 0, label: "Same Day", desc: "0d SLA", icon: Zap },
  { id: "First Class", days: 1, label: "First Class", desc: "1d SLA", icon: Flame },
  { id: "Second Class", days: 2, label: "Second Class", desc: "2d SLA", icon: Plane },
  { id: "Standard Class", days: 4, label: "Standard", desc: "4d SLA", icon: Truck },
] as const;

export function DelayPredictionPage() {
  const [shippingMode, setShippingMode] = useState("First Class");
  const [scheduledDays, setScheduledDays] = useState(1);
  const [txType, setTxType] = useState("DEBIT");
  const [market, setMarket] = useState("Europe");
  const [orderRegion, setOrderRegion] = useState("Western Europe");
  const [orderCountry, setOrderCountry] = useState("France");
  const [segment, setSegment] = useState("Consumer");
  const [department, setDepartment] = useState("Apparel");
  const [category, setCategory] = useState("Cleats");
  const [price, setPrice] = useState(120);
  const [quantity, setQuantity] = useState(2);
  const [discountRate, setDiscountRate] = useState(0.05);

  const [result, setResult] = useState<Prediction | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const applyPreset = (preset: "high_risk" | "low_risk") => {
    if (preset === "high_risk") {
      setShippingMode("First Class");
      setScheduledDays(1);
      setTxType("DEBIT");
      setMarket("Europe");
      setOrderRegion("Western Europe");
      setOrderCountry("France");
    } else {
      setShippingMode("Standard Class");
      setScheduledDays(4);
      setTxType("TRANSFER");
      setMarket("USCA");
      setOrderRegion("West of USA");
      setOrderCountry("Estados Unidos");
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const sales = price * quantity;
    const discount = sales * discountRate;
    try {
      const pred = await api.predictDelay({
        type: txType,
        shipping_mode: shippingMode,
        days_for_shipment_scheduled: scheduledDays,
        customer_segment: segment,
        market,
        order_region: orderRegion,
        order_country: orderCountry,
        department_name: department,
        category_name: category,
        product_price: price,
        order_item_quantity: quantity,
        order_item_discount: discount,
        order_item_discount_rate: discountRate,
        order_item_profit_ratio: 0.18,
        sales,
        sales_per_customer: sales - discount,
        benefit_per_order: (sales - discount) * 0.18,
      });
      setResult(pred);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Prediction request failed.");
    } finally {
      setLoading(false);
    }
  };

  const ringColor =
    result?.risk_level === "high"
      ? "#F87171"
      : result?.risk_level === "medium"
      ? "#FB923C"
      : "#34D399";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Delay Risk Studio</h1>
          <p className="mt-0.5 text-sm text-slate-400">
            Interactive simulator powered by the promoted Gradient Boosting classifier &amp; SHAP.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => applyPreset("high_risk")} className="btn-secondary text-xs">
            Preset: First Class EU
          </button>
          <button type="button" onClick={() => applyPreset("low_risk")} className="btn-secondary text-xs">
            Preset: Standard USCA
          </button>
        </div>
      </div>

      {error && <ErrorBanner message={error} />}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Interactive Simulator Form */}
        <form onSubmit={handleSubmit} className="card-surface animate-fade-up space-y-6 p-6 lg:col-span-6">
          {/* Visual Mode Cards */}
          <div>
            <label className="mb-2.5 block text-xs font-semibold text-slate-300">
              Select Shipping Tier
            </label>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {MODES.map((m) => {
                const Icon = m.icon;
                const active = shippingMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setShippingMode(m.id);
                      setScheduledDays(m.days);
                    }}
                    className={`flex flex-col items-start gap-1 rounded-2xl border p-3 text-left transition-all duration-200 ${
                      active
                        ? "border-blue-500/60 bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-600/30"
                        : "border-white/10 bg-[#081021]/80 text-slate-300 hover:border-white/20 hover:bg-white/[0.06]"
                    }`}
                  >
                    <Icon className={`h-4 w-4 ${active ? "text-sky-200" : "text-slate-400"}`} />
                    <span className="mt-1 text-xs font-bold">{m.label}</span>
                    <span className={`text-[11px] ${active ? "text-blue-100" : "text-slate-400"}`}>
                      {m.desc}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Payment Pills */}
          <div>
            <label className="mb-2 block text-xs font-semibold text-slate-300">Payment Type</label>
            <div className="grid grid-cols-4 gap-2">
              {["DEBIT", "TRANSFER", "CASH", "PAYMENT"].map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTxType(t)}
                  className={`rounded-xl border py-2 text-xs font-semibold transition-all ${
                    txType === t
                      ? "border-blue-500/60 bg-blue-500/20 text-blue-200"
                      : "border-white/10 bg-[#081021]/70 text-slate-400 hover:border-white/20 hover:text-white"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">Market</label>
              <select value={market} onChange={(e) => setMarket(e.target.value)} className="input-modern">
                {["Europe", "LATAM", "USCA", "Pacific Asia", "Africa"].map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">Customer Segment</label>
              <select value={segment} onChange={(e) => setSegment(e.target.value)} className="input-modern">
                <option value="Consumer">Consumer</option>
                <option value="Corporate">Corporate</option>
                <option value="Home Office">Home Office</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">Order Region</label>
              <input value={orderRegion} onChange={(e) => setOrderRegion(e.target.value)} className="input-modern" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">Order Country</label>
              <input value={orderCountry} onChange={(e) => setOrderCountry(e.target.value)} className="input-modern" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">Department</label>
              <input value={department} onChange={(e) => setDepartment(e.target.value)} className="input-modern" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">Category</label>
              <input value={category} onChange={(e) => setCategory(e.target.value)} className="input-modern" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">Unit Price ($)</label>
              <input
                type="number"
                min={1}
                value={price}
                onChange={(e) => setPrice(Number(e.target.value))}
                className="input-modern"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">Qty</label>
                <input
                  type="number"
                  min={1}
                  value={quantity}
                  onChange={(e) => setQuantity(Number(e.target.value))}
                  className="input-modern"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">Discount</label>
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  max={0.5}
                  value={discountRate}
                  onChange={(e) => setDiscountRate(Number(e.target.value))}
                  className="input-modern"
                />
              </div>
            </div>
          </div>

          <button type="submit" disabled={loading} className="btn-primary w-full py-3">
            <Sparkles className="h-4 w-4" />
            {loading ? "Scoring Shipment..." : "Run Live Prediction"}
          </button>
        </form>

        {/* Right Result Showcase */}
        <div className="animate-fade-up stagger-1 space-y-5 lg:col-span-6">
          {!result ? (
            <div className="card-dark relative flex h-full min-h-[420px] flex-col items-center justify-center overflow-hidden p-10 text-center">
              <div
                className="animate-orb-b pointer-events-none absolute -bottom-16 -right-16 h-60 w-60 rounded-full opacity-30 blur-3xl"
                style={{ background: "radial-gradient(circle, #38BDF8 0%, transparent 70%)" }}
              />
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10 text-sky-300 ring-1 ring-white/15">
                <Sparkles className="h-7 w-7" />
              </div>
              <h3 className="mt-4 text-lg font-bold text-white">Ready to Score</h3>
              <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-slate-300">
                Pick a shipping tier or click a preset on the left, then run live inference to see
                the delay probability ring, duration forecast, and SHAP attributions.
              </p>
            </div>
          ) : (
            <>
              <div className="card-dark animate-fade-up p-6">
                <div className="flex flex-wrap items-center gap-6">
                  <CircularRing
                    percentage={result.late_probability * 100}
                    size={136}
                    strokeWidth={11}
                    color={ringColor}
                    sublabel="Late Risk"
                  />
                  <div className="flex-1 space-y-2.5">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-slate-300">
                        Prediction #{result.id}
                      </span>
                      <RiskBadge risk={result.risk_level} />
                    </div>
                    <h3 className="text-xl font-bold text-white">
                      {result.predicted_late ? "High Delay Risk Detected" : "Expected On-Time"}
                    </h3>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-white">
                        <Clock className="h-3.5 w-3.5 text-sky-300" />
                        Scheduled {scheduledDays}d → Est. {result.estimated_duration_days ?? "—"}d
                      </span>
                      <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-slate-300">
                        Threshold {(result.decision_threshold * 100).toFixed(1)}%
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="card-surface animate-fade-up stagger-1 p-6">
                <div className="mb-4 flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white">
                    Top SHAP Drivers (Log-Odds Impact)
                  </h3>
                  <Link
                    to={`/explainability?predictionId=${result.id}`}
                    className="text-xs font-semibold text-blue-400 hover:text-blue-300"
                  >
                    Full Breakdown →
                  </Link>
                </div>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={result.top_contributors}
                      layout="vertical"
                      margin={{ left: 30, right: 20 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.07)" horizontal={false} />
                      <XAxis type="number" tick={{ fontSize: 11, fill: "#94A3B8" }} axisLine={false} tickLine={false} />
                      <YAxis type="category" dataKey="feature" width={140} tick={{ fontSize: 11, fill: "#CBD5E1" }} axisLine={false} tickLine={false} />
                      <Tooltip content={<ChartTooltip />} cursor={{ fill: "rgba(255,255,255,0.04)" }} />
                      <Bar dataKey="shap_value" name="SHAP Impact" radius={[6, 6, 6, 6]}>
                        {result.top_contributors.map((entry, idx) => (
                          <Cell
                            key={idx}
                            fill={entry.shap_value >= 0 ? "#F87171" : "#34D399"}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
