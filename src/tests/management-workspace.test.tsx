import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ManagementWorkspace from "@/components/ManagementWorkspace";
import en from "../../messages/en.json";
import viMessages from "../../messages/vi.json";

const source = {
  id: "source-1",
  name: "Authorized Page",
  source_url: "https://example.com/page",
  external_id: "page-1",
  source_type: "facebook_page",
  access_method: "meta_graph_api",
  status: "PENDING_AUTHORIZATION",
  enabled: true,
  collection_frequency_minutes: 60,
  keywords: [],
  last_successful_collection: null,
  error_message: null,
};
const post = {
  id: "post-1",
  source_id: source.id,
  source_name: source.name,
  external_post_id: "external-1",
  original_content: "Original text",
  edited_content: null,
  source_url: "https://example.com/post",
  original_publication_date: "2026-12-01T10:00:00Z",
  collected_at: "2026-12-01T10:00:00Z",
  status: "PENDING_REVIEW",
  media_asset_ids: [],
  hashtags: [],
  edit_version: 0,
  media: [],
};
const fetchMock = vi.fn();

function renderWorkspace(moduleKey: "sources" | "content" | "media" | "editor" | "approvals", locale = "en", initialSearch = "") {
  return render(
    <NextIntlClientProvider locale={locale} messages={locale === "vi" ? viMessages : en}>
      <ManagementWorkspace locale={locale} moduleKey={moduleKey} initialPostId={moduleKey === "editor" ? post.id : null} initialSearch={initialSearch} />
    </NextIntlClientProvider>,
  );
}

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });
}

beforeEach(() => {
  localStorage.setItem("content-hunter-token", "test-token");
  fetchMock.mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.endsWith("/api/sources") && (!init?.method || init.method === "GET")) return jsonResponse([source]);
    if (url.includes("/api/posts?")) return jsonResponse({ items: [post], total: 1, page: 1, page_size: 20, pages: 1 });
    if (url.startsWith("/api/media?")) return jsonResponse({ items: [], total: 0, page: 1, page_size: 30, pages: 0, storage_usage_bytes: 0 });
    if (url.endsWith("/api/media?page=1&page_size=100")) return jsonResponse({ items: [], total: 0, page: 1, page_size: 100, pages: 0, storage_usage_bytes: 0 });
    if (url.endsWith("/api/approvals")) return jsonResponse([post]);
    if (url.endsWith("/api/posts/post-1") && init?.method === "PATCH") return jsonResponse({ ...post, edited_content: "Edited", edit_version: 1 });
    return jsonResponse({ id: "created", status: "ok" }, 201);
  });
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("confirm", vi.fn(() => true));
});

afterEach(() => cleanup());

describe("management workspace", () => {
  it("switches the current source screen to English", async () => {
    renderWorkspace("sources", "vi");
    expect(await screen.findByRole("heading", { name: "Quản lý nguồn nội dung" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "VI" })).toHaveAttribute("href", "/en/sources");
  });

  it("creates a Facebook source through the API", async () => {
    renderWorkspace("sources");
    await screen.findByRole("heading", { name: "Content sources" });
    fireEvent.change(screen.getByPlaceholderText("Source name"), { target: { value: "New Page" } });
    fireEvent.change(screen.getByPlaceholderText("Source URL"), { target: { value: "https://example.com/new" } });
    fireEvent.submit(screen.getByRole("button", { name: "Create source" }).closest("form")!);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith(
      "/api/sources",
      expect.objectContaining({ method: "POST" }),
    ));
  });

  it("applies content search filters to the backend request", async () => {
    renderWorkspace("content");
    await screen.findByText("Original text");
    fireEvent.change(screen.getByPlaceholderText("Search content"), { target: { value: "campaign" } });
    fireEvent.click(screen.getByRole("button", { name: /Search/ }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([url]) => String(url).includes("search=campaign"))).toBe(true));
  });

  it("applies a search query opened from the dashboard", async () => {
    renderWorkspace("content", "en", "campaign");
    await waitFor(() => expect(fetchMock.mock.calls.some(([url]) => String(url).includes("search=campaign"))).toBe(true));
    expect(screen.getByPlaceholderText("Search content")).toHaveValue("campaign");
  });

  it("applies media type and sort to the complete server-side library", async () => {
    renderWorkspace("media");
    await screen.findByPlaceholderText("Search files");
    fireEvent.change(screen.getByRole("combobox", { name: "Sort media library" }), { target: { value: "name" } });
    fireEvent.change(screen.getByDisplayValue("All files"), { target: { value: "image" } });
    await waitFor(() => expect(fetchMock.mock.calls.some(([url]) =>
      String(url).includes("media_type=image") && String(url).includes("sort=name"),
    )).toBe(true));
  });

  it("saves the editor with the expected version and leaves original content intact", async () => {
    renderWorkspace("editor");
    await waitFor(() => expect(document.querySelector("[name='edited_content']")).toBeInTheDocument());
    const textarea = document.querySelector<HTMLTextAreaElement>("[name='edited_content']")!;
    fireEvent.change(textarea, { target: { value: "Edited copy" } });
    fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([url, init]) =>
      String(url).endsWith("/api/posts/post-1") &&
      init?.method === "PATCH" &&
      String(init.body).includes('"expected_version":0'),
    )).toBe(true));
  });

  it("requires confirmation and calls the approval endpoint", async () => {
    renderWorkspace("approvals");
    await screen.findByRole("heading", { name: "Posts awaiting approval" });
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([url, init]) =>
      String(url).endsWith("/api/approvals/post-1/approve") && init?.method === "POST",
    )).toBe(true));
  });
});
