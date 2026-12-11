"use client";

import { DragEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import Image from "next/image";
import { ApiError, apiErrorMessage, apiRequest, authenticatedFetch } from "@/lib/api";
import { AuthPanel } from "./ManagementWorkspace";
import { FullPageLoading, SectionLoading } from "@/components/LoadingState";

type Slot = { time: string; enabled: boolean };
type ScheduleSettings = {
  timezone: string;
  time_slots: Slot[];
  working_days: number[];
  daily_limit: number;
  auto_schedule_enabled: boolean;
  publishing_paused: boolean;
};
type Schedule = {
  id: string;
  post_id: string;
  page_id: string;
  page_name: string | null;
  post_caption: string;
  scheduled_at: string;
  status: string;
  attempt_count: number;
};
type ApprovedPost = {
  id: string;
  edited_content: string | null;
  original_content: string;
  source_name: string;
  status: string;
};
type HistoryItem = {
  attempt_id: string;
  scheduled_post_id: string;
  post_id: string;
  page_name: string;
  page_id: string;
  caption: string;
  media_snapshot: Array<{ id: string }>;
  scheduled_at: string;
  actual_published_at: string | null;
  facebook_post_id: string | null;
  status: string;
  error_code: string | null;
  error_message: string | null;
  retry_count: number;
  created_at: string;
};
type UserInfo = { role: string; timezone: string };
type ViewMode = "day" | "week" | "month" | "list";

const DEFAULT_SETTINGS: ScheduleSettings = {
  timezone: "Asia/Ho_Chi_Minh",
  time_slots: ["08:00", "10:00", "12:00", "15:00", "18:00", "19:00", "20:30"].map((time) => ({ time, enabled: true })),
  working_days: [0, 1, 2, 3, 4, 5, 6],
  daily_limit: 5,
  auto_schedule_enabled: false,
  publishing_paused: false,
};

function localDateKey(value: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(value);
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "01";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function addDays(dateKey: string, count: number) {
  const [year, month, day] = dateKey.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + count));
  return date.toISOString().slice(0, 10);
}

function dateInTimezone(dateKey: string, clock: string, timeZone: string) {
  const [year, month, day] = dateKey.split("-").map(Number);
  const [hour, minute] = clock.split(":").map(Number);
  const target = Date.UTC(year, month - 1, day, hour, minute);
  let guess = target;
  for (let iteration = 0; iteration < 3; iteration += 1) {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date(guess));
    const part = (type: string) => Number(parts.find((item) => item.type === type)?.value ?? 0);
    const represented = Date.UTC(part("year"), part("month") - 1, part("day"), part("hour"), part("minute"));
    guess = target - (represented - guess);
  }
  return new Date(guess);
}

function calendarDays(view: ViewMode, cursor: string) {
  if (view === "day") return [cursor];
  if (view === "week") {
    const date = new Date(`${cursor}T00:00:00Z`);
    const mondayOffset = (date.getUTCDay() + 6) % 7;
    const first = addDays(cursor, -mondayOffset);
    return Array.from({ length: 7 }, (_, index) => addDays(first, index));
  }
  const monthDate = new Date(`${cursor.slice(0, 7)}-01T00:00:00Z`);
  const monthFirst = monthDate.toISOString().slice(0, 10);
  const offset = (monthDate.getUTCDay() + 6) % 7;
  const first = addDays(monthFirst, -offset);
  return Array.from({ length: 42 }, (_, index) => addDays(first, index));
}

function dateRange(view: ViewMode, cursor: string, timeZone: string) {
  const days = calendarDays(view === "list" ? "month" : view, cursor);
  const first = days[0];
  const last = addDays(days[days.length - 1], 1);
  return {
    start: dateInTimezone(first, "00:00", timeZone).toISOString(),
    end: dateInTimezone(last, "00:00", timeZone).toISOString(),
    days,
  };
}

function formatDay(dateKey: string, locale: string, options: Intl.DateTimeFormatOptions = {}) {
  return new Date(`${dateKey}T12:00:00Z`).toLocaleDateString(locale, { timeZone: "UTC", ...options });
}

function formatDateTime(value: string, locale: string, timeZone: string) {
  return new Date(value).toLocaleString(locale, {
    timeZone,
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function localClock(value: string, timeZone: string) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(value));
}

function StatusBadge({ status, label }: { status: string; label: string }) {
  const color = status === "PUBLISHED" ? "bg-emerald-100 text-emerald-800"
    : status === "FAILED" || status === "UNKNOWN" || status === "NEEDS_RECONCILIATION" ? "bg-red-100 text-red-800"
      : status === "MISSED" ? "bg-amber-100 text-amber-900"
      : status === "PUBLISHING" ? "bg-blue-100 text-blue-800"
        : status === "CANCELLED" ? "bg-slate-100 text-slate-600"
          : "bg-amber-100 text-amber-800";
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${color}`}>{label}</span>;
}

function ProtectedMediaImage({ token, assetId, alt }: { token: string; assetId: string; alt: string }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    let objectUrl = "";
    const controller = new AbortController();
    authenticatedFetch(`/api/media/${assetId}/thumbnail`, token, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error("Image request failed");
        return response.blob();
      })
      .then((blob) => {
        objectUrl = URL.createObjectURL(blob);
        setSrc(objectUrl);
      })
      .catch(() => setSrc(""));
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [assetId, token]);
  return src ? <Image src={src} alt={alt} width={64} height={64} unoptimized className="h-16 w-16 rounded-lg object-cover" /> : null;
}

export default function PublishingWorkspace({
  locale,
  mode,
}: {
  locale: "vi" | "en";
  mode: "calendar" | "publishing" | "history";
}) {
  const t = useTranslations("workspace.publishing");
  const common = useTranslations("common");
  const [token, setToken] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<UserInfo | null>(null);
  const [settings, setSettings] = useState<ScheduleSettings>(DEFAULT_SETTINGS);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [approved, setApproved] = useState<ApprovedPost[]>([]);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [view, setView] = useState<ViewMode>("week");
  const [cursor, setCursor] = useState("");
  const [selectedPost, setSelectedPost] = useState("");
  const [autoSelectedPostIds, setAutoSelectedPostIds] = useState<string[]>([]);
  const [scheduleInput, setScheduleInput] = useState("");
  const [overrideRules, setOverrideRules] = useState(false);
  const [search, setSearch] = useState("");
  const [historyStatus, setHistoryStatus] = useState("");
  const [reconcileConfirmation, setReconcileConfirmation] = useState(false);
  const [facebookPostId, setFacebookPostId] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const operationLock = useRef(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    setCursor(localDateKey(new Date(), "Asia/Ho_Chi_Minh"));
    setToken(localStorage.getItem("content-hunter-token"));
    setReady(true);
  }, []);

  const request = useCallback(async <T,>(path: string, init?: RequestInit) => {
    if (!token) throw new ApiError(401, "unauthorized", "Authentication required");
    return apiRequest<T>(path, token, init);
  }, [token]);

  const load = useCallback(async () => {
    if (!token) return;
    setBusy(true);
    setError("");
    try {
      const currentUser = await request<UserInfo>("/api/auth/me");
      setUser(currentUser);
      const resolvedZone = settings.timezone || currentUser.timezone || "Asia/Ho_Chi_Minh";
      if (mode === "history") {
        const query = new URLSearchParams({ page: "1", page_size: "100" });
        if (search.trim()) query.set("search", search.trim());
        if (historyStatus) query.set("status", historyStatus);
        const result = await request<{ items: HistoryItem[] }>(`/api/publishing/history?${query}`);
        setHistory(result.items);
        return;
      }
      const currentSettings = await request<ScheduleSettings>("/api/schedule/settings");
      setSettings(currentSettings);
      const range = dateRange(view, cursor || localDateKey(new Date(), resolvedZone), currentSettings.timezone);
      const scheduleQuery = new URLSearchParams({ start: range.start, end: range.end });
      const items = await request<Schedule[]>(`/api/schedule?${scheduleQuery}`);
      setSchedules(items);
      if (mode === "publishing") {
        const posts = await request<{ items: ApprovedPost[] }>("/api/posts?status=APPROVED&page=1&page_size=100");
        setApproved(posts.items);
      }
      if (!scheduleInput && currentSettings.time_slots.length) {
        const dateKey = cursor || localDateKey(new Date(), currentSettings.timezone);
        const firstSlot = currentSettings.time_slots.find((slot) => slot.enabled)?.time ?? "08:00";
        setScheduleInput(`${dateKey}T${firstSlot}`);
      }
    } catch (reason) {
      setError(apiErrorMessage(reason, common("serverError")));
    } finally {
      setBusy(false);
    }
  }, [token, request, mode, view, cursor, settings.timezone, search, historyStatus, scheduleInput, common]);

  useEffect(() => {
    if (token && cursor) void load();
  }, [token, cursor, load]);

  const calendar = useMemo(() => dateRange(view, cursor || "2026-01-01", settings.timezone), [view, cursor, settings.timezone]);
  const localeWeekdays = t.raw("weekdays") as string[];
  const displayedSchedules = useMemo(() => {
    const keys = new Set(calendar.days);
    return schedules.filter((item) => keys.has(localDateKey(new Date(item.scheduled_at), settings.timezone)));
  }, [schedules, calendar.days, settings.timezone]);

  function showFailure(reason?: unknown) {
    setError(apiErrorMessage(reason, t("requestError")));
    setNotice("");
  }

  function beginOperation() {
    if (busy || operationLock.current) return false;
    operationLock.current = true;
    setBusy(true);
    return true;
  }

  function endOperation() {
    operationLock.current = false;
    setBusy(false);
  }

  async function saveSettings() {
    if (!beginOperation()) return;
    setError("");
    try {
      const updated = await request<ScheduleSettings>("/api/schedule/settings", {
        method: "PUT",
        body: JSON.stringify(settings),
      });
      setSettings(updated);
      setNotice(t("settingsSaved"));
    } catch (reason) {
      showFailure(reason);
    } finally {
      endOperation();
    }
  }

  async function scheduleSelected(publishNow = false) {
    if (!selectedPost) return;
    if (publishNow && !window.confirm(t("confirmPublishNow"))) return;
    if (!publishNow && !window.confirm(t("confirmSchedule"))) return;
    if (!beginOperation()) return;
    setError("");
    try {
      if (publishNow) {
        await request("/api/schedule/now", { method: "POST", body: JSON.stringify({ post_id: selectedPost }) });
      } else {
        const [dateKey, clock] = scheduleInput.split("T");
        const scheduledAt = dateInTimezone(dateKey, clock, settings.timezone);
        await request("/api/schedule", {
          method: "POST",
          body: JSON.stringify({
            post_id: selectedPost,
            page_id: (await request<{ selected_page_id: string }>("/api/facebook/destination")).selected_page_id,
            scheduled_at: scheduledAt.toISOString(),
            override_rules: overrideRules,
          }),
        });
      }
      setNotice(publishNow ? t("publishingQueued") : t("manualScheduleResult"));
      setSelectedPost("");
      await load();
    } catch (reason) {
      showFailure(reason);
    } finally {
      endOperation();
    }
  }

  async function scheduleAutomatically() {
    if (!autoSelectedPostIds.length) return;
    if (!window.confirm(t("confirmAutoSchedule", { count: autoSelectedPostIds.length }))) return;
    if (!beginOperation()) return;
    try {
      const result = await request<{ scheduled: number }>("/api/schedule/auto", {
        method: "POST",
        body: JSON.stringify({ post_ids: autoSelectedPostIds }),
      });
      setNotice(t("autoScheduleResult", { count: result.scheduled }));
      await load();
    } catch (reason) {
      showFailure(reason);
    } finally {
      endOperation();
    }
  }

  async function cancelSchedule(item: Schedule) {
    if (!window.confirm(t("confirmCancel"))) return;
    if (!beginOperation()) return;
    try {
      await request(`/api/schedule/${item.id}`, { method: "DELETE" });
      setNotice(t("scheduleCancelled"));
      await load();
    } catch (reason) {
      showFailure(reason);
    } finally {
      endOperation();
    }
  }

  async function dropOnDay(event: DragEvent<HTMLDivElement>, dateKey: string) {
    event.preventDefault();
    const scheduleId = event.dataTransfer.getData("text/plain");
    const item = schedules.find((schedule) => schedule.id === scheduleId);
    if (!item || item.status !== "QUEUED") return;
    const clock = localClock(item.scheduled_at, settings.timezone);
    if (!window.confirm(t("confirmReschedule"))) return;
    if (!beginOperation()) return;
    try {
      await request(`/api/schedule/${scheduleId}`, {
        method: "PATCH",
        body: JSON.stringify({
          scheduled_at: dateInTimezone(dateKey, clock, settings.timezone).toISOString(),
          override_rules: true,
        }),
      });
      setNotice(t("manualScheduleResult"));
      await load();
    } catch (reason) {
      showFailure(reason);
    } finally {
      endOperation();
    }
  }

  async function publishNow(item: Schedule) {
    if (!window.confirm(t("confirmPublishNow"))) return;
    if (!beginOperation()) return;
    try {
      await request(`/api/schedule/${item.id}/publish-now`, { method: "POST" });
      setNotice(t("publishingQueued"));
      await load();
    } catch (reason) {
      showFailure(reason);
    } finally {
      endOperation();
    }
  }

  async function retry(item: HistoryItem) {
    if (!window.confirm(t("confirmRetry"))) return;
    if (!beginOperation()) return;
    try {
      await request(`/api/schedule/${item.scheduled_post_id}/retry`, { method: "POST" });
      setNotice(t("retryQueued"));
      await load();
    } catch (reason) {
      showFailure(reason);
    } finally {
      endOperation();
    }
  }

  async function reconcile(item: HistoryItem, outcome: "published" | "not_published") {
    const postId = facebookPostId[item.scheduled_post_id] ?? "";
    if (!beginOperation()) return;
    try {
      await request(`/api/schedule/${item.scheduled_post_id}/reconcile`, {
        method: "POST",
        body: JSON.stringify({
          outcome,
          facebook_post_id: outcome === "published" ? postId : null,
          confirmation: reconcileConfirmation,
        }),
      });
      setNotice(t("reconciliationSaved"));
      setReconcileConfirmation(false);
      await load();
    } catch (reason) {
      showFailure(reason);
    } finally {
      endOperation();
    }
  }

  function navigateDate(amount: number) {
    if (view === "month") {
      const [year, month] = cursor.split("-").map(Number);
      const changed = new Date(Date.UTC(year, month - 1 + amount, 1));
      setCursor(changed.toISOString().slice(0, 10));
      return;
    }
    const delta = view === "day" ? amount : 7 * amount;
    setCursor(addDays(cursor, delta));
  }

  if (!ready) return <FullPageLoading locale={locale} />;
  if (!token) return <AuthPanel locale={locale} onAuthenticated={setToken} />;

  if (mode === "history") {
    return (
      <main className="min-h-screen bg-slate-50 p-5 lg:p-8">
        <div className="mx-auto max-w-7xl">
          <nav className="mb-5 flex gap-4 text-sm">
            <Link href={`/${locale}/calendar`} className="text-blue-700">{t("title")}</Link>
            <Link href={`/${locale}/publishing`} className="text-blue-700">{t("schedule")}</Link>
          </nav>
          <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div><h1 className="text-2xl font-bold text-slate-900">{t("historyTitle")}</h1></div>
            <div className="flex flex-wrap gap-2">
              <input value={search} onChange={(event) => setSearch(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") void load(); }} placeholder={t("searchHistory")} className="rounded-lg border bg-white px-3 py-2 text-sm" />
              <select value={historyStatus} onChange={(event) => setHistoryStatus(event.target.value)} className="rounded-lg border bg-white px-3 py-2 text-sm">
                <option value="">{t("allStatuses")}</option>
                {["PUBLISHING", "PUBLISHED", "FAILED", "CANCELLED", "UNKNOWN", "NEEDS_RECONCILIATION", "MISSED"].map((state) => <option key={state} value={state}>{t(`states.${state}`)}</option>)}
              </select>
                <button onClick={() => void load()} disabled={busy} aria-busy={busy} className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{common("search")}</button>
            </div>
          </header>
          {error && <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-red-50 p-3 text-sm text-red-800"><span>{error}</span><button type="button" onClick={() => void load()} disabled={busy} aria-busy={busy} className="rounded border border-red-300 px-3 py-1.5 font-medium">{common("retry")}</button></div>}
          {notice && <p role="status" className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
          <div className="space-y-3">
            {busy && !history.length && <section className="rounded-xl border bg-white p-4"><SectionLoading locale={locale} rows={5} /></section>}
            {history.map((item) => (
              <article key={item.attempt_id} className="rounded-xl border bg-white p-4 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    {item.media_snapshot[0]?.id && <ProtectedMediaImage token={token} assetId={item.media_snapshot[0].id} alt="" />}
                    <div className="min-w-0">
                      <p className="whitespace-pre-wrap text-sm text-slate-900">{item.caption}</p>
                      <p className="mt-2 text-xs text-slate-500">{item.page_name} · {formatDateTime(item.scheduled_at, locale, settings.timezone)}</p>
                    </div>
                  </div>
                  <StatusBadge status={item.status} label={t(`states.${item.status}`)} />
                </div>
                <div className="mt-3 grid gap-2 text-xs text-slate-600 sm:grid-cols-3">
                  <p>{t("attempt")}: {item.attempt_id.slice(0, 8)}</p>
                  <p>{t("publishedTime")}: {item.actual_published_at ? formatDateTime(item.actual_published_at, locale, settings.timezone) : "—"}</p>
                  <p>{t("retryCount")}: {item.retry_count}</p>
                  {item.facebook_post_id && <p>{t("facebookPostId")}: {item.facebook_post_id}</p>}
                  {item.error_code && <p>{t("errorDetails")}: {item.error_code} {item.error_message}</p>}
                </div>
                {["UNKNOWN", "NEEDS_RECONCILIATION"].includes(item.status) && (
                  <div className="mt-4 flex flex-wrap items-center gap-3 border-t pt-3">
                    <input value={facebookPostId[item.scheduled_post_id] ?? ""} onChange={(event) => setFacebookPostId((current) => ({ ...current, [item.scheduled_post_id]: event.target.value }))} placeholder={t("facebookPostIdRequired")} className="rounded border px-3 py-2 text-sm" />
                    <button onClick={() => void reconcile(item, "published")} disabled={!facebookPostId[item.scheduled_post_id] || busy} aria-busy={busy} className="rounded bg-emerald-700 px-3 py-2 text-sm text-white disabled:opacity-50">{t("confirmPublished")}</button>
                    <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={reconcileConfirmation} onChange={(event) => setReconcileConfirmation(event.target.checked)} />{t("confirmNotPublished")}</label>
                    <button onClick={() => void reconcile(item, "not_published")} disabled={!reconcileConfirmation || busy} aria-busy={busy} className="rounded border px-3 py-2 text-sm disabled:opacity-50">{t("reconcile")}</button>
                  </div>
                )}
                {item.status === "FAILED" && (
                  <div className="mt-3"><button disabled={busy} aria-busy={busy} onClick={() => void retry(item)} className="rounded border border-blue-700 px-3 py-2 text-sm font-medium text-blue-700 disabled:opacity-50">{t("retry")}</button></div>
                )}
              </article>
            ))}
            {!history.length && !busy && !error && <p className="rounded-xl border border-dashed bg-white p-10 text-center text-sm text-slate-500">{t("historyEmpty")}</p>}
          </div>
        </div>
      </main>
    );
  }

  const dayView = view === "day";
  const gridDays = calendar.days;
  const approvedLabel = (post: ApprovedPost) => post.edited_content || post.original_content;
  return (
    <main className="min-h-screen bg-slate-50 p-5 lg:p-8">
      <div className="mx-auto max-w-7xl">
        <nav className="mb-5 flex flex-wrap gap-4 text-sm">
          <Link href={`/${locale}/calendar`} className="text-blue-700">{t("title")}</Link>
          <Link href={`/${locale}/publishing`} className="text-blue-700">{t("schedule")}</Link>
          <Link href={`/${locale}/publishing/history`} className="text-blue-700">{t("historyTitle")}</Link>
          <Link href={`/${locale}/settings/facebook`} className="text-blue-700">{t("facebookPage")}</Link>
        </nav>
        <header className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div><h1 className="text-2xl font-bold text-slate-900">{mode === "calendar" ? t("title") : t("schedule")}</h1><p className="mt-1 text-sm text-slate-600">{t("description")}</p></div>
          <Link href={`/${locale}/publishing/history`} className="rounded-lg border bg-white px-4 py-2 text-sm font-semibold">{t("historyTitle")}</Link>
        </header>
        {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        {notice && <p role="status" className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}

        {mode === "publishing" && (
          <section className="mb-5 grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
            <form onSubmit={(event) => { event.preventDefault(); void scheduleSelected(false); }} className="space-y-3 rounded-xl border bg-white p-5 shadow-sm">
              <h2 className="font-semibold">{t("approvedPosts")}</h2>
              <select required value={selectedPost} onChange={(event) => setSelectedPost(event.target.value)} className="w-full rounded-lg border p-2.5 text-sm">
                <option value="">{t("selectPost")}</option>
                {approved.map((post) => <option key={post.id} value={post.id}>{approvedLabel(post).slice(0, 100)}</option>)}
              </select>
              {!approved.length && <p className="text-xs text-slate-500">{t("emptyApproved")}</p>}
              <label className="block text-sm">{t("scheduleAt")} ({settings.timezone})
                <input required type="datetime-local" value={scheduleInput} onChange={(event) => setScheduleInput(event.target.value)} className="mt-1 w-full rounded-lg border p-2.5" />
              </label>
              <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={overrideRules} onChange={(event) => setOverrideRules(event.target.checked)} />{t("overrideRules")}</label>
              <div className="flex flex-wrap gap-2">
                <button disabled={!selectedPost || busy} aria-busy={busy} className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{t("schedule")}</button>
                <button type="button" disabled={!selectedPost || busy} aria-busy={busy} onClick={() => void scheduleSelected(true)} className="rounded-lg border px-4 py-2 text-sm font-semibold disabled:opacity-50">{t("publishNow")}</button>
              </div>
            </form>

            <section className="space-y-4 rounded-xl border bg-white p-5 shadow-sm">
              <h2 className="font-semibold">{t("settings")}</h2>
              <label className="block text-sm">{t("timezone")}
                <input value={settings.timezone} onChange={(event) => setSettings({ ...settings, timezone: event.target.value })} className="mt-1 w-full rounded-lg border p-2" />
              </label>
              <label className="block text-sm">{t("dailyLimit")}
                <input type="number" min={1} max={10} value={settings.daily_limit} onChange={(event) => setSettings({ ...settings, daily_limit: Number(event.target.value) })} className="mt-1 w-24 rounded-lg border p-2" />
              </label>
              <div><p className="mb-2 text-sm font-medium">{t("timeSlots")}</p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {settings.time_slots.map((slot, index) => <label key={`${slot.time}-${index}`} className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={slot.enabled} onChange={(event) => setSettings({
                      ...settings,
                      time_slots: settings.time_slots.map((item, position) => position === index ? { ...item, enabled: event.target.checked } : item),
                    })} />
                    <input type="time" value={slot.time} onChange={(event) => setSettings({
                      ...settings,
                      time_slots: settings.time_slots.map((item, position) => position === index ? { ...item, time: event.target.value } : item),
                    })} className="rounded border px-2 py-1" />
                  </label>)}
                </div>
              </div>
              <div><p className="mb-2 text-sm font-medium">{t("workingDays")}</p>
                <div className="flex flex-wrap gap-3">
                  {localeWeekdays.map((day, index) => <label key={day} className="flex items-center gap-1 text-xs">
                    <input type="checkbox" checked={settings.working_days.includes(index)} onChange={(event) => setSettings({
                      ...settings,
                      working_days: event.target.checked ? [...settings.working_days, index].sort() : settings.working_days.filter((item) => item !== index),
                    })} />{day}
                  </label>)}
                </div>
              </div>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={settings.auto_schedule_enabled} onChange={(event) => setSettings({ ...settings, auto_schedule_enabled: event.target.checked })} />{t("autoSchedule")}</label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={settings.publishing_paused} onChange={(event) => setSettings({ ...settings, publishing_paused: event.target.checked })} />{t("publishingPaused")}</label>
              <fieldset className="max-h-44 space-y-2 overflow-auto rounded-lg border p-3">
                <legend className="px-1 text-sm font-medium">{t("autoSelectPosts")}</legend>
                {!approved.length && <p className="text-xs text-slate-500">{t("emptyApproved")}</p>}
                {approved.map((post) => <label key={post.id} className="flex items-start gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={autoSelectedPostIds.includes(post.id)}
                    onChange={(event) => setAutoSelectedPostIds((current) => event.target.checked
                      ? [...current, post.id]
                      : current.filter((id) => id !== post.id))}
                  />
                  <span className="line-clamp-2">{approvedLabel(post)}</span>
                </label>)}
              </fieldset>
              <div className="flex flex-wrap gap-2">
                <button onClick={() => void saveSettings()} disabled={busy || user?.role !== "admin"} aria-busy={busy} className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{t("saveSettings")}</button>
                <button onClick={() => void scheduleAutomatically()} disabled={busy || user?.role !== "admin" || !settings.auto_schedule_enabled || !autoSelectedPostIds.length} aria-busy={busy} className="rounded-lg border px-4 py-2 text-sm font-semibold disabled:opacity-50">{t("runAutoSchedule")}</button>
              </div>
            </section>
          </section>
        )}

        <section className="rounded-xl border bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4">
            <div className="flex items-center gap-2">
              <button onClick={() => navigateDate(-1)} className="rounded border px-3 py-2 text-sm">{t("previous")}</button>
              <button onClick={() => setCursor(localDateKey(new Date(), settings.timezone))} className="rounded border px-3 py-2 text-sm">{t("today")}</button>
              <button onClick={() => navigateDate(1)} className="rounded border px-3 py-2 text-sm">{t("next")}</button>
              <strong className="ml-2 text-sm">{formatDay(cursor, locale, { month: "long", year: "numeric" })}</strong>
            </div>
            <div className="flex rounded-lg border p-1">
              {(["day", "week", "month", "list"] as const).map((item) => <button key={item} onClick={() => setView(item)} className={`rounded px-3 py-1.5 text-sm ${view === item ? "bg-blue-700 text-white" : "text-slate-600"}`}>{t(item)}</button>)}
            </div>
          </div>
          {busy && !schedules.length ? <div className="border-b p-4"><SectionLoading locale={locale} rows={5} /></div> : view === "list" ? (
            <div className="divide-y">
              {displayedSchedules.map((item) => <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div><p className="max-w-3xl whitespace-pre-wrap text-sm">{item.post_caption}</p><p className="mt-1 text-xs text-slate-500">{item.page_name} · {formatDateTime(item.scheduled_at, locale, settings.timezone)}</p></div>
                <div className="flex items-center gap-2"><StatusBadge status={item.status} label={t(`states.${item.status}`)} />
                  {item.status === "QUEUED" && <button onClick={() => void cancelSchedule(item)} className="rounded border px-3 py-1.5 text-xs">{t("cancelSchedule")}</button>}
                </div>
              </div>)}
              {!displayedSchedules.length && <p className="p-10 text-center text-sm text-slate-500">{t("noSchedules")}</p>}
            </div>
          ) : (
            <div className={`grid ${dayView ? "grid-cols-1" : "grid-cols-7"} ${view === "month" ? "grid-rows-6" : ""}`}>
              {!dayView && localeWeekdays.map((name) => <div key={name} className="border-b p-2 text-center text-xs font-semibold text-slate-500">{name}</div>)}
              {gridDays.map((dateKey) => {
                const dayItems = displayedSchedules.filter((item) => localDateKey(new Date(item.scheduled_at), settings.timezone) === dateKey);
                const isCurrentMonth = dateKey.slice(0, 7) === cursor.slice(0, 7);
                return <div key={dateKey} onDragOver={(event) => event.preventDefault()} onDrop={(event) => void dropOnDay(event, dateKey)} className={`min-h-36 border-b border-r p-2 ${view === "month" && !isCurrentMonth ? "bg-slate-50 text-slate-400" : ""}`}>
                  <div className="mb-2 flex items-center justify-between text-xs font-semibold">
                    <span>{formatDay(dateKey, locale, { day: "numeric", ...(view === "month" ? {} : { month: "short" }) })}</span>
                  </div>
                  <div className="space-y-1.5">
                    {dayItems.map((item) => <article key={item.id} draggable={item.status === "QUEUED"} onDragStart={(event) => event.dataTransfer.setData("text/plain", item.id)} className="cursor-move rounded-md border border-blue-100 bg-blue-50 p-2 text-xs text-slate-800">
                      <div className="flex justify-between gap-1"><time className="font-semibold">{localClock(item.scheduled_at, settings.timezone)}</time><StatusBadge status={item.status} label={t(`states.${item.status}`)} /></div>
                      <p className="mt-1 line-clamp-3">{item.post_caption}</p>
                      <p className="mt-1 truncate text-slate-500">{item.page_name}</p>
                      {item.status === "QUEUED" && <div className="mt-2 flex gap-2">
                        <button onClick={() => void publishNow(item)} className="text-blue-700 underline">{t("publishNow")}</button>
                        <button onClick={() => void cancelSchedule(item)} className="text-slate-600 underline">{t("cancelSchedule")}</button>
                      </div>}
                    </article>)}
                  </div>
                </div>;
              })}
            </div>
          )}
          {view !== "list" && <p className="border-t p-3 text-xs text-slate-500">{t("dragHint")}</p>}
        </section>
      </div>
    </main>
  );
}
