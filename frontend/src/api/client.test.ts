import { beforeEach, describe, expect, it, vi } from "vitest";
import { API_BASE_URL, ApiError, getStoredToken, setStoredToken } from "./client";

describe("API client helpers", () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
      removeItem: (k: string) => store.delete(k),
    });
  });

  it("defaults API_BASE_URL cleanly", () => {
    expect(API_BASE_URL).toMatch(/^https?:\/\//);
  });

  it("stores and clears bearer tokens", () => {
    expect(getStoredToken()).toBeNull();
    setStoredToken("jwt-token-123");
    expect(getStoredToken()).toBe("jwt-token-123");
    setStoredToken(null);
    expect(getStoredToken()).toBeNull();
  });

  it("captures HTTP status in ApiError", () => {
    const err = new ApiError(403, "Forbidden");
    expect(err.status).toBe(403);
    expect(err.message).toBe("Forbidden");
  });
});
