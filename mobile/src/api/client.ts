import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import type {
  DashboardKpis,
  NotificationItem,
  PaginatedShipments,
  Prediction,
  Shipment,
  TokenResponse,
  User,
} from "../types/api";

function resolveApiBaseUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_BASE_URL?.trim();
  if (configured) {
    return configured.replace(/\/$/, "");
  }

  // On physical devices in Expo Go, localhost/127.0.0.1 points to the phone itself.
  // Automatically reuse the Metro host LAN IP (e.g. 192.168.x.x) when available.
  const hostUri = Constants?.expoConfig?.hostUri;
  if (typeof hostUri === "string" && hostUri.includes(":")) {
    const host = hostUri.split(":")[0];
    if (
      host &&
      host !== "localhost" &&
      host !== "127.0.0.1" &&
      !host.includes("exp.direct")
    ) {
      return `http://${host}:8000`;
    }
  }

  return "http://127.0.0.1:8000";
}

export const API_BASE_URL = resolveApiBaseUrl();

const TOKEN_KEY = "logipredict_mobile_token";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function getStoredToken(): Promise<string | null> {
  return AsyncStorage.getItem(TOKEN_KEY);
}

export async function setStoredToken(token: string | null): Promise<void> {
  if (token) {
    await AsyncStorage.setItem(TOKEN_KEY, token);
  } else {
    await AsyncStorage.removeItem(TOKEN_KEY);
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await getStoredToken();
  const headers: Record<string, string> = {
    ...(init.headers as Record<string, string> | undefined),
  };
  if (init.body && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, { ...init, headers });
  } catch {
    throw new ApiError(
      0,
      `Cannot reach backend at ${API_BASE_URL}. Make sure FastAPI is running and CORS allows this origin.`
    );
  }

  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      throw new ApiError(
        res.status,
        `Unexpected non-JSON response (${res.status}) from ${API_BASE_URL}${path}`
      );
    }
  }

  if (!res.ok) {
    const detail =
      data && typeof data === "object" && "detail" in data
        ? (data as { detail?: unknown }).detail
        : undefined;
    const msg =
      typeof detail === "string" ? detail : `Request failed (${res.status})`;
    throw new ApiError(res.status, msg);
  }
  return data as T;
}

export const mobileApi = {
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

  getDashboardKpis: () => request<DashboardKpis>("/analytics/dashboard"),

  listShipments: (params: { page?: number; page_size?: number; search?: string; shipping_mode?: string }) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== "") qs.set(k, String(v));
    });
    return request<PaginatedShipments>(`/shipments?${qs.toString()}`);
  },
  getShipment: (id: number) => request<Shipment>(`/shipments/${id}`),

  predictDelay: (payload: Record<string, unknown>) =>
    request<Prediction>("/predict/delay", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  listPredictions: (riskLevel?: string, pageSize = 5) => {
    const qs = new URLSearchParams({ page: "1", page_size: String(pageSize) });
    if (riskLevel) qs.set("risk_level", riskLevel);
    return request<{ items: Prediction[]; total: number }>(`/predictions?${qs.toString()}`);
  },

  listNotifications: (unreadOnly = false) =>
    request<NotificationItem[]>(`/notifications${unreadOnly ? "?unread_only=true" : ""}`),
  markNotificationRead: (id: number) =>
    request<NotificationItem>(`/notifications/${id}/read`, { method: "PUT" }),
};
