import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import FacebookSettings from "@/components/FacebookSettings";
import en from "../../messages/en.json";

const { apiRequestMock } = vi.hoisted(() => ({ apiRequestMock: vi.fn() }));

vi.mock("@/lib/api", () => ({
  ApiError: class ApiError extends Error {
    status: number;
    code: string;
    constructor(status: number, code: string, message: string) {
      super(message);
      this.status = status;
      this.code = code;
    }
  },
  apiRequest: apiRequestMock,
}));

beforeEach(() => {
  localStorage.setItem("content-hunter-token", "session-token");
  apiRequestMock.mockImplementation((path: string) => {
    if (path === "/api/auth/me") return Promise.resolve({ role: "admin" });
    if (path === "/api/facebook/status") return Promise.resolve({
      configured: true,
      connected: false,
      expires_at: null,
      permissions: [],
      pages: [],
      selected_page_id: null,
      publishing_enabled: false,
    });
    if (path.startsWith("/api/facebook/oauth/start")) return new Promise(() => {});
    return Promise.resolve({});
  });
});

afterEach(() => {
  cleanup();
  apiRequestMock.mockReset();
});

describe("Facebook settings OAuth", () => {
  it("starts OAuth through the same-origin frontend proxy", async () => {
    render(
      <NextIntlClientProvider locale="en" messages={en}>
        <FacebookSettings locale="en" />
      </NextIntlClientProvider>,
    );

    fireEvent.click(await screen.findByRole("button", { name: "Connect Facebook account" }));

    await waitFor(() => expect(apiRequestMock).toHaveBeenCalledWith(
      "/api/facebook/oauth/start?locale=en",
      "session-token",
      { method: "POST" },
      { useFrontendProxy: true },
    ));
  });
});
