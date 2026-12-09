import { afterEach, describe, expect, it, vi } from "vitest";
import { apiRequest } from "@/lib/api";

describe("Facebook OAuth start proxy", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("keeps OAuth start on the frontend origin so its state cookie is available to the callback rewrite", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(
      JSON.stringify({ authorization_url: "https://www.facebook.com/dialog/oauth?state=opaque" }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    ));
    vi.stubGlobal("fetch", fetchMock);

    const result = await apiRequest<{ authorization_url: string }>(
      "/api/facebook/oauth/start?locale=vi",
      "session-token",
      { method: "POST" },
      { useFrontendProxy: true },
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [RequestInfo | URL, RequestInit];
    expect(url).toBe("/api/facebook/oauth/start?locale=vi");
    expect(init.method).toBe("POST");
    expect(new Headers(init.headers).get("Authorization")).toBe("Bearer session-token");
    expect(result.authorization_url).toContain("facebook.com");
  });
});
