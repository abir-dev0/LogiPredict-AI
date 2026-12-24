import { describe, expect, it, vi } from "vitest";

vi.mock("expo-constants", () => ({
  default: { expoConfig: { hostUri: "localhost:8081" } },
}));

vi.mock("@react-native-async-storage/async-storage", () => {
  const store = new Map<string, string>();
  return {
    default: {
      getItem: vi.fn(async (k: string) => store.get(k) ?? null),
      setItem: vi.fn(async (k: string, v: string) => {
        store.set(k, v);
      }),
      removeItem: vi.fn(async (k: string) => {
        store.delete(k);
      }),
    },
  };
});

import { API_BASE_URL, ApiError, getStoredToken, setStoredToken } from "./client";

describe("Mobile API client helpers", () => {
  it("exposes valid default FastAPI base URL", () => {
    expect(API_BASE_URL).toMatch(/^https?:\/\//);
  });

  it("persists and clears AsyncStorage auth token", async () => {
    expect(await getStoredToken()).toBeNull();
    await setStoredToken("mobile-jwt-123");
    expect(await getStoredToken()).toBe("mobile-jwt-123");
    await setStoredToken(null);
    expect(await getStoredToken()).toBeNull();
  });

  it("preserves HTTP status in ApiError", () => {
    const err = new ApiError(401, "Unauthorized");
    expect(err.status).toBe(401);
    expect(err.message).toBe("Unauthorized");
  });
});
