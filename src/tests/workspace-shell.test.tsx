import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import WorkspaceShell from "@/components/WorkspaceShell";

const routeState = vi.hoisted(() => ({ pathname: "/vi/settings/facebook" }));

vi.mock("next/navigation", () => ({
  usePathname: () => routeState.pathname,
}));

beforeEach(() => {
  localStorage.setItem("content-hunter-token", "local-test-session");
});

afterEach(() => cleanup());

describe("workspace navigation state", () => {
  it("highlights only Facebook settings on the Facebook settings route", async () => {
    routeState.pathname = "/vi/settings/facebook";
    render(<WorkspaceShell locale="vi"><main>Page</main></WorkspaceShell>);

    await screen.findAllByRole("link", { name: "Facebook" });
    const facebookLinks = screen.getAllByRole("link", { name: "Facebook" });
    const settingsLinks = screen.getAllByRole("link", { name: "Cài đặt" });
    expect(facebookLinks.every((link) => link.getAttribute("aria-current") === "page")).toBe(true);
    expect(settingsLinks.every((link) => link.getAttribute("aria-current") === null)).toBe(true);
  });

  it("highlights History instead of Scheduling on the nested history route", async () => {
    routeState.pathname = "/vi/publishing/history";
    render(<WorkspaceShell locale="vi"><main>Page</main></WorkspaceShell>);

    await screen.findAllByRole("link", { name: "Lịch sử đăng" });
    const historyLinks = screen.getAllByRole("link", { name: "Lịch sử đăng" });
    const publishingLinks = screen.getAllByRole("link", { name: "Lên lịch đăng" });
    expect(historyLinks.every((link) => link.getAttribute("aria-current") === "page")).toBe(true);
    expect(publishingLinks.every((link) => link.getAttribute("aria-current") === null)).toBe(true);
  });
});
