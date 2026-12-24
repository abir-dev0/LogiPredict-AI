import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Plus, Search, Trash2 } from "lucide-react";
import { api, ApiError } from "../api/client";
import { DeliveryStatusBadge } from "../components/StatusBadge";
import { ErrorBanner, LoadingState } from "../components/StateViews";
import { useAuth } from "../context/AuthContext";
import type { PaginatedShipments, Shipment } from "../types/api";

const SCHEDULED_BY_MODE: Record<Shipment["shipping_mode"], number> = {
  "Same Day": 0,
  "First Class": 1,
  "Second Class": 2,
  "Standard Class": 4,
};

export function ShipmentsPage() {
  const { user } = useAuth();
  const canEdit = user?.role === "admin" || user?.role === "operator";
  const canDelete = user?.role === "admin";

  const [searchParams] = useSearchParams();
  const [data, setData] = useState<PaginatedShipments | null>(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [modeFilter, setModeFilter] = useState("");
  const [marketFilter, setMarketFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showCreate, setShowCreate] = useState(false);
  const [newOrderId, setNewOrderId] = useState("");
  const [newMode, setNewMode] = useState<Shipment["shipping_mode"]>("First Class");
  const [newMarket, setNewMarket] = useState("Europe");
  const [newRegion, setNewRegion] = useState("Western Europe");
  const [newCountry, setNewCountry] = useState("France");
  const [newCity, setNewCity] = useState("Paris");
  const [newPrice, setNewPrice] = useState(150);
  const [newQty, setNewQty] = useState(2);

  const fetchShipments = useCallback(() => {
    setLoading(true);
    api
      .listShipments({
        page,
        page_size: 15,
        search: search || undefined,
        shipping_mode: modeFilter || undefined,
        market: marketFilter || undefined,
      })
      .then((res) => {
        setData(res);
        setError(null);
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : "Failed to load shipments."))
      .finally(() => setLoading(false));
  }, [page, search, modeFilter, marketFilter]);

  useEffect(() => {
    fetchShipments();
  }, [fetchShipments]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const sales = newPrice * newQty;
      await api.createShipment({
        external_order_id: newOrderId || undefined,
        shipping_mode: newMode,
        days_for_shipment_scheduled: SCHEDULED_BY_MODE[newMode],
        market: newMarket,
        order_region: newRegion,
        order_country: newCountry,
        order_city: newCity,
        product_price: newPrice,
        order_item_quantity: newQty,
        sales,
        sales_per_customer: sales * 0.95,
        benefit_per_order: sales * 0.15,
      });
      setShowCreate(false);
      setNewOrderId("");
      setPage(1);
      fetchShipments();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to create shipment.");
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await api.deleteShipment(id);
      fetchShipments();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to delete shipment.");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Shipment Management</h1>
          <p className="text-sm text-slate-400">
            Search, filter, create, and inspect operational shipments.
          </p>
        </div>
        {canEdit && (
          <button onClick={() => setShowCreate((v) => !v)} className="btn-primary">
            <Plus className="h-4 w-4" />
            New Shipment
          </button>
        )}
      </div>

      {error && <ErrorBanner message={error} />}

      {showCreate && canEdit && (
        <form
          onSubmit={handleCreate}
          className="card-surface animate-fade-up grid gap-4 p-6 sm:grid-cols-2 lg:grid-cols-4"
        >
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-400">
              Order Ref
            </label>
            <input
              value={newOrderId}
              onChange={(e) => setNewOrderId(e.target.value)}
              placeholder="ORD-2026-101"
              className="input-modern"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-400">
              Shipping Mode
            </label>
            <select
              value={newMode}
              onChange={(e) => setNewMode(e.target.value as Shipment["shipping_mode"])}
              className="input-modern"
            >
              <option value="First Class">First Class (1d)</option>
              <option value="Same Day">Same Day (0d)</option>
              <option value="Second Class">Second Class (2d)</option>
              <option value="Standard Class">Standard Class (4d)</option>
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-400">
              Market
            </label>
            <select
              value={newMarket}
              onChange={(e) => setNewMarket(e.target.value)}
              className="input-modern"
            >
              {["Europe", "LATAM", "USCA", "Pacific Asia", "Africa"].map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-400">
              Order Region
            </label>
            <input
              value={newRegion}
              onChange={(e) => setNewRegion(e.target.value)}
              required
              className="input-modern"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-400">
              Country
            </label>
            <input
              value={newCountry}
              onChange={(e) => setNewCountry(e.target.value)}
              required
              className="input-modern"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-400">
              City
            </label>
            <input
              value={newCity}
              onChange={(e) => setNewCity(e.target.value)}
              className="input-modern"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-400">
              Unit Price ($)
            </label>
            <input
              type="number"
              min={1}
              value={newPrice}
              onChange={(e) => setNewPrice(Number(e.target.value))}
              className="input-modern"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-400">
              Quantity
            </label>
            <input
              type="number"
              min={1}
              value={newQty}
              onChange={(e) => setNewQty(Number(e.target.value))}
              className="input-modern"
            />
          </div>
          <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-4">
            <button type="submit" className="btn-primary">
              Save Shipment
            </button>
            <button type="button" onClick={() => setShowCreate(false)} className="btn-secondary">
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Dark Pill Filter Bar */}
      <div className="card-surface flex flex-wrap items-center gap-3 p-4">
        <div className="relative min-w-[220px] flex-1">
          <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search order ID, country, city, category..."
            className="input-modern rounded-full pl-10"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {["", "First Class", "Second Class", "Standard Class", "Same Day"].map((m) => (
            <button
              key={m || "all"}
              type="button"
              onClick={() => {
                setModeFilter(m);
                setPage(1);
              }}
              className={`rounded-full px-3.5 py-2 text-xs font-semibold transition-all ${
                modeFilter === m
                  ? "bg-blue-600 text-white shadow-md shadow-blue-600/30"
                  : "border border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/[0.1] hover:text-white"
              }`}
            >
              {m || "All Modes"}
            </button>
          ))}
        </div>
        <select
          value={marketFilter}
          onChange={(e) => {
            setMarketFilter(e.target.value);
            setPage(1);
          }}
          className="input-modern w-auto min-w-[140px] rounded-full"
        >
          <option value="">All Markets</option>
          {["Europe", "LATAM", "USCA", "Pacific Asia", "Africa"].map((m) => (
            <option key={m} value={m}>{m}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <LoadingState />
      ) : (
        <div className="card-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-white/[0.08] bg-white/[0.03] text-xs font-semibold uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-5 py-3.5">ID / Order</th>
                  <th className="px-5 py-3.5">Destination</th>
                  <th className="px-5 py-3.5">Shipping Mode</th>
                  <th className="px-5 py-3.5">Scheduled / Real</th>
                  <th className="px-5 py-3.5">Sales</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {(data?.items ?? []).map((s) => (
                  <tr key={s.id} className="transition-colors hover:bg-white/[0.04]">
                    <td className="px-5 py-3.5">
                      <Link
                        to={`/shipments/${s.id}`}
                        className="font-bold text-blue-400 hover:text-blue-300 hover:underline tabular-nums"
                      >
                        #{s.id}
                      </Link>
                      <div className="font-mono text-xs text-slate-500">
                        {s.external_order_id || "Manual"}
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-white">{s.order_country}</div>
                      <div className="text-xs text-slate-400">
                        {s.market} · {s.order_region}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 font-medium text-slate-200">{s.shipping_mode}</td>
                    <td className="px-5 py-3.5 text-slate-300 tabular-nums">
                      {s.days_for_shipment_scheduled}d /{" "}
                      {s.days_for_shipping_real !== null ? `${s.days_for_shipping_real}d` : "—"}
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-white tabular-nums">
                      ${s.sales.toFixed(2)}
                    </td>
                    <td className="px-5 py-3.5">
                      <DeliveryStatusBadge status={s.delivery_status} />
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Link to={`/shipments/${s.id}`} className="btn-secondary px-3 py-1 text-xs">
                          Details
                        </Link>
                        {canDelete && (
                          <button
                            onClick={() => handleDelete(s.id)}
                            className="rounded-full p-2 text-red-400 transition hover:bg-red-500/15"
                            title="Delete shipment"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between border-t border-white/[0.07] bg-white/[0.02] px-5 py-3.5 text-xs font-medium text-slate-400">
            <span>
              Page {data?.page ?? 1} of {data?.pages ?? 1} ({data?.total ?? 0} shipments)
            </span>
            <div className="flex gap-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="btn-secondary px-3.5 py-1.5 text-xs disabled:opacity-40"
              >
                Previous
              </button>
              <button
                disabled={!data || page >= data.pages}
                onClick={() => setPage((p) => p + 1)}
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
