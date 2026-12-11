import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import FacebookSettings from "@/components/FacebookSettings";
import PublishingWorkspace from "@/components/PublishingWorkspace";
import en from "../../messages/en.json";
import viMessages from "../../messages/vi.json";

const settings = {
  timezone: "Asia/Ho_Chi_Minh",
  time_slots: ["08:00", "10:00", "12:00", "15:00", "18:00", "19:00", "20:30"].map((time) => ({ time, enabled: true })),
  working_days: [0, 1, 2, 3, 4, 5, 6],
  daily_limit: 5,
  auto_schedule_enabled: false,
  publishing_paused: false,
};
const page = {
  id: "page-internal-1",
  external_id: "meta-page-1",
  name: "Authorized Page",
  picture_url: null,
  connection_status: "CONNECTED",
  is_selected: false,
  tasks: ["CREATE_CONTENT"],
  last_checked_at: null,
};
const fetchMock = vi.fn();
let autoScheduleEnabled = false;
let scheduleErrorMessage: string | null = null;

function response(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });
}

function renderIntl(locale: "vi" | "en", children: ReactNode) {
  return render(
    <NextIntlClientProvider locale={locale} messages={locale === "vi" ? viMessages : en}>
      {children}
    </NextIntlClientProvider>,
  );
}

beforeEach(() => {
  autoScheduleEnabled = false;
  scheduleErrorMessage = null;
  localStorage.setItem("content-hunter-token", "test-token");
  fetchMock.mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url === "/api/auth/me") return response({ role: "admin", timezone: "Asia/Ho_Chi_Minh" });
    if (url === "/api/facebook/status") return response({
      configured: true,
      connected: true,
      expires_at: null,
      permissions: [
        { name: "pages_show_list", granted: true },
        { name: "pages_read_engagement", granted: true },
        { name: "pages_manage_posts", granted: true },
      ],
      pages: [page],
      selected_page_id: null,
      publishing_enabled: false,
    });
    if (url === "/api/facebook/pages/select" && init?.method === "POST") {
      return response({ selected_page_id: page.id, name: page.name, connection_status: "CONNECTED" });
    }
    if (url === "/api/schedule/settings") return response({ ...settings, auto_schedule_enabled: autoScheduleEnabled });
    if (url.startsWith("/api/schedule?")) return response([]);
    if (url.startsWith("/api/posts?status=APPROVED")) {
      return response({ items: [{
        id: "approved-post",
        original_content: "Original caption",
        edited_content: "Approved caption",
        source_name: "Authorized source",
        status: "APPROVED",
      }] });
    }
    if (url === "/api/facebook/destination") return response({ selected_page_id: page.id });
    if (url === "/api/schedule/auto" && init?.method === "POST") return response({ scheduled: 1, items: [] }, 202);
    if (url === "/api/schedule/now" && init?.method === "POST") return response({ id: "scheduled-now", status: "QUEUED" }, 202);
    if (url === "/api/schedule" && init?.method === "POST") {
      if (scheduleErrorMessage) return response({ error: { code: "schedule_blocked", message: scheduleErrorMessage } }, 409);
      return response({ id: "scheduled-1", status: "QUEUED" }, 201);
    }
    return response({ items: [], total: 0, page: 1, page_size: 100, pages: 0 });
  });
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("confirm", vi.fn(() => true));
});

afterEach(() => cleanup());

describe("Phase 3 publishing screens", () => {
  it("shows bilingual Facebook status and selects an authorized Page", async () => {
    renderIntl("vi", <FacebookSettings locale="vi" />);
    expect(await screen.findByRole("heading", { name: "Kết nối Facebook Page" })).toBeInTheDocument();
    expect(screen.getAllByText("Đã kết nối").length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("radio", { name: /Authorized Page/ }));
    fireEvent.click(screen.getByRole("button", { name: "Chọn Page đích" }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([url, init]) =>
      url === "/api/facebook/pages/select" &&
      init?.method === "POST" &&
      String(init.body).includes(page.id),
    )).toBe(true));
  });

  it("switches the calendar view using translated controls", async () => {
    renderIntl("vi", <PublishingWorkspace locale="vi" mode="calendar" />);
    expect(await screen.findByRole("heading", { name: "Lịch xuất bản" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Ngày" }));
    fireEvent.click(screen.getByRole("button", { name: "Danh sách" }));
    expect(await screen.findByText("Không có bài viết nào trong khoảng thời gian này.")).toBeInTheDocument();
  });

  it("schedules only the approved post selected in the publishing interface", async () => {
    renderIntl("en", <PublishingWorkspace locale="en" mode="publishing" />);
    expect(await screen.findByRole("heading", { name: "Approved content" })).toBeInTheDocument();
    await screen.findByRole("option", { name: "Approved caption" });
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "approved-post" } });
    fireEvent.click(screen.getByRole("button", { name: "Schedule post" }));
    expect(window.confirm).toHaveBeenCalledWith(en.workspace.publishing.confirmSchedule);
    await waitFor(() => expect(fetchMock.mock.calls.some(([url, init]) => {
      if (url !== "/api/schedule" || init?.method !== "POST") return false;
      const body = JSON.parse(String(init.body));
      return body.post_id === "approved-post" && body.page_id === page.id;
    })).toBe(true));
  });

  it("shows the API reason when a schedule request is rejected", async () => {
    scheduleErrorMessage = "Approval snapshot is no longer valid.";
    renderIntl("en", <PublishingWorkspace locale="en" mode="publishing" />);
    await screen.findByRole("option", { name: "Approved caption" });
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "approved-post" } });
    fireEvent.click(screen.getByRole("button", { name: "Schedule post" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(scheduleErrorMessage);
  });

  it("confirms a real publish and reports it queued instead of successful", async () => {
    renderIntl("en", <PublishingWorkspace locale="en" mode="publishing" />);
    await screen.findByRole("option", { name: "Approved caption" });
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "approved-post" } });
    fireEvent.click(screen.getByRole("button", { name: "Publish now" }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([url, init]) => url === "/api/schedule/now" && init?.method === "POST")).toBe(true));
    expect(window.confirm).toHaveBeenCalledWith(en.workspace.publishing.confirmPublishNow);
    expect(await screen.findByRole("status")).toHaveTextContent(en.workspace.publishing.publishingQueued);
    expect(screen.getByRole("status")).not.toHaveTextContent(en.common.success);
  });

  it("sends only selected approved posts to automatic scheduling", async () => {
    autoScheduleEnabled = true;
    renderIntl("en", <PublishingWorkspace locale="en" mode="publishing" />);
    const selectPost = await screen.findByRole("checkbox", { name: /Approved caption/ });
    fireEvent.click(selectPost);
    fireEvent.click(screen.getByRole("button", { name: "Schedule approved posts" }));
    expect(window.confirm).toHaveBeenCalledWith(en.workspace.publishing.confirmAutoSchedule.replace("{count}", "1"));
    await waitFor(() => expect(fetchMock.mock.calls.some(([url, init]) => {
      if (url !== "/api/schedule/auto" || init?.method !== "POST") return false;
      return JSON.parse(String(init.body)).post_ids?.[0] === "approved-post";
    })).toBe(true));
  });
});
