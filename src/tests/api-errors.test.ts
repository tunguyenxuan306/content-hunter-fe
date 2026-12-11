import { afterEach, describe, expect, it, vi } from "vitest";
import { apiRequest, ApiError } from "@/lib/api";

afterEach(() => vi.unstubAllGlobals());

describe("apiRequest error messages", () => {
  it("shows FastAPI structured HTTPException details and code", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      error: { code: "facebook_page_not_selected", message: { code: "facebook_page_not_selected", message: "Select a destination Page first." } },
    }), { status: 409, headers: { "Content-Type": "application/json" } })));

    await expect(apiRequest("/api/schedule", "test-token")).rejects.toMatchObject({
      status: 409,
      code: "facebook_page_not_selected",
      message: "Select a destination Page first.",
    });
  });

  it("formats validation errors without exposing rejected input values", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      error: { code: "validation_error", message: [
        { loc: ["body", "scheduled_at"], msg: "Input should be a valid datetime", input: "private-value" },
        { loc: ["body", "page_id"], msg: "Field required", input: "private-value" },
      ] },
    }), { status: 422, headers: { "Content-Type": "application/json" } })));

    try {
      await apiRequest("/api/schedule", "test-token");
      throw new Error("Expected request to fail");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).message).toBe("scheduled_at: Input should be a valid datetime; page_id: Field required");
      expect((error as ApiError).message).not.toContain("private-value");
    }
  });

  it("uses an HTTP fallback when the server returns no readable error body", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("", { status: 503, statusText: "Service Unavailable" })));
    await expect(apiRequest("/api/media", "test-token")).rejects.toMatchObject({
      status: 503,
      message: "Service Unavailable",
    });
  });
});
