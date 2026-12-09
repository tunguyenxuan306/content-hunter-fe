import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import AutomationWorkspace from "@/components/AutomationWorkspace";

describe("Automation Center", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it("requires confirmation and sends a backend emergency-stop request", async () => {
    localStorage.setItem("content-hunter-token", "test-only-token");
    vi.stubGlobal("confirm", vi.fn(() => true));
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const path = String(_input);
      if (path.includes("/api/auth/me")) return Response.json({ role: "admin" });
      if (path.includes("/api/auth/activity")) return Response.json([]);
      if (path.includes("/api/automation/control")) return Response.json({ available: true, emergency_stop: false, publishing_enabled: false, updated_at: null });
      if (path.includes("/api/sources/jobs")) return Response.json([]);
      if (path.includes("/api/approvals")) return Response.json([]);
      if (path.includes("/api/schedule")) return Response.json([]);
      if (path.includes("/api/publishing/logs")) return Response.json([]);
      if (path.includes("/api/automation/emergency-stop") && init?.method === "PUT") return Response.json({ available: true, emergency_stop: true, publishing_enabled: false, updated_at: null, in_flight_requests_may_complete: true });
      throw new Error("Unexpected request in unit test");
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<AutomationWorkspace locale="en" />);
    const stopButton = await screen.findByRole("button", { name: "Enable emergency stop" });
    fireEvent.click(stopButton);

    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith("/api/automation/emergency-stop", expect.objectContaining({ method: "PUT" })));
    const stopRequest = fetchMock.mock.calls.find(([url, init]) => String(url).includes("emergency-stop") && init?.method === "PUT");
    expect(JSON.parse(String(stopRequest?.[1]?.body))).toEqual({ enabled: true });
    expect(await screen.findByText(/Already admitted requests may complete/)).toBeInTheDocument();
  });
});
