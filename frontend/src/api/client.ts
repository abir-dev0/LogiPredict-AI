import type {
  DashboardKpis,
  DelayAnalytics,
  MLOpsExperimentsOverview,
  MLOpsModelsOverview,
  MLOpsPipelinesOverview,
  NotificationItem,
  PaginatedPredictions,
  PaginatedShipments,
  Prediction,
  PredictionExplanation,
  RegionAnalytics,
  Shipment,
  ShippingModeAnalytics,
  TokenResponse,
  User,
  UserRole,
} from "../types/api";

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, "") || "http://localhost:8000";

const TOKEN_STORAGE_KEY = "logipredict_access_token";

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(init.headers);
  if (!headers.has("Content-Type") && init.body) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE_URL}${path}`, { ...init, headers });
  if (res.status === 204) {
    return undefined as T;
  }

  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const detail =
      data && typeof data.detail === "string"
        ? data.detail
        : `Request failed with status ${res.status}`;
    throw new ApiError(res.status, detail);
  }
  return data as T;
}

export const api = {
  // Auth & Users
  login: (email: string, password: string) =>
    request<TokenResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  register: (email: string, full_name: string, password: string) =>
    request<TokenResponse>("/auth/register", {
      method: "POST",
      body: JSON.stringify({ email, full_name, password }),
    }),
  me: () => request<User>("/auth/me"),
  listUsers: () => request<User[]>("/users"),
  updateUserRole: (userId: number, role: UserRole, is_active?: boolean) =>
    request<User>(`/users/${userId}/role`, {
      method: "PUT",
      body: JSON.stringify({ role, is_active }),
    }),

  // Shipments
  listShipments: (params: Record<string, string | number | undefined>) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== "") qs.set(k, String(v));
    });
    return request<PaginatedShipments>(`/shipments?${qs.toString()}`);
  },
  getShipment: (id: number) => request<Shipment>(`/shipments/${id}`),
  createShipment: (payload: Partial<Shipment>) =>
    request<Shipment>("/shipments", { method: "POST", body: JSON.stringify(payload) }),
  updateShipment: (id: number, payload: Partial<Shipment>) =>
    request<Shipment>(`/shipments/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
  deleteShipment: (id: number) =>
    request<void>(`/shipments/${id}`, { method: "DELETE" }),

  // Predictions & SHAP
  predictDelay: (payload: Record<string, unknown>) =>
    request<Prediction>("/predict/delay", { method: "POST", body: JSON.stringify(payload) }),
  listPredictions: (params: Record<string, string | number | undefined>) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== "") qs.set(k, String(v));
    });
    return request<PaginatedPredictions>(`/predictions?${qs.toString()}`);
  },
  getPredictionExplanation: (predictionId: number) =>
    request<PredictionExplanation>(`/predictions/${predictionId}/explanation`),

  // Analytics
  getDashboardKpis: () => request<DashboardKpis>("/analytics/dashboard"),
  getDelayAnalytics: () => request<DelayAnalytics>("/analytics/delays"),
  getRegionAnalytics: () => request<RegionAnalytics>("/analytics/regions"),
  getShippingModeAnalytics: () => request<ShippingModeAnalytics>("/analytics/shipping-modes"),

  // MLOps
  getMlopsModels: () => request<MLOpsModelsOverview>("/mlops/models"),
  getMlopsExperiments: () => request<MLOpsExperimentsOverview>("/mlops/experiments"),
  getMlopsPipelines: () => request<MLOpsPipelinesOverview>("/mlops/pipelines"),

  // Notifications
  listNotifications: (unreadOnly = false, severity = "") => {
    const qs = new URLSearchParams();
    if (unreadOnly) qs.set("unread_only", "true");
    if (severity) qs.set("severity", severity);
    return request<NotificationItem[]>(`/notifications?${qs.toString()}`);
  },
  markNotificationRead: (id: number) =>
    request<NotificationItem>(`/notifications/${id}/read`, { method: "PUT" }),
};
