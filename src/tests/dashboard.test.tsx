import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Dashboard from "@/components/Dashboard";
import en from "../../messages/en.json";

const { pushMock, apiRequestMock } = vi.hoisted(() => ({ pushMock: vi.fn(), apiRequestMock: vi.fn() }));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: pushMock }) }));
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
  apiErrorMessage: (reason: unknown, fallback: string) => reason instanceof Error ? reason.message : fallback,
  apiRequest: apiRequestMock,
}));

beforeEach(() => {
  localStorage.setItem("content-hunter-token", "test-token");
  pushMock.mockReset();
  apiRequestMock.mockImplementation((path: string) => Promise.resolve(
    path.includes("dashboard")
      ? { upcoming: [], collected_today: 0, pending_review: 0, editing: 0, approved: 0, scheduled: 0, published: 0, failed: 0, active_sources: 0, facebook_page_connected: false }
      : { email: "user@example.com", full_name: "Content User", role: "admin" },
  ));
});

afterEach(() => cleanup());

describe("dashboard interactions", () => {
  it("routes global search to the content library with the query", async () => {
    render(<NextIntlClientProvider locale="en" messages={en}><Dashboard locale="en" /></NextIntlClientProvider>);
    const search = await screen.findByPlaceholderText("Search");
    fireEvent.change(search, { target: { value: "campaign ideas" } });
    fireEvent.submit(search.closest("form")!);
    expect(pushMock).toHaveBeenCalledWith("/en/content?search=campaign%20ideas");
  });

  it("loads the current account and clears the session on logout", async () => {
    render(<NextIntlClientProvider locale="en" messages={en}><Dashboard locale="en" /></NextIntlClientProvider>);
    fireEvent.click(await screen.findByRole("button", { name: "Account" }));
    expect(await screen.findByText("user@example.com")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Log out" }));
    await waitFor(() => expect(localStorage.getItem("content-hunter-token")).toBeNull());
    expect(await screen.findByRole("button", { name: "Sign in" })).toBeInTheDocument();
  });
});
