"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { apiRequest } from "@/lib/api";
import { SectionLoading } from "@/components/LoadingState";

type Heartbeat = { status: "online" | "stale" | "offline"; last_seen_at: string | null };
type Control = { available: boolean; emergency_stop: boolean; publishing_enabled?: boolean; updated_at: string | null; worker?: Heartbeat; beat?: Heartbeat };
type ScanJob = { id: string; source_id: string; source_name: string; status: string; items_found: number; error_message: string | null; started_at: string; queued_at?: string; attempt_count?: number; next_retry_at?: string | null; completed_at: string | null };
type Schedule = { id: string; post_id: string; status: string; scheduled_at: string; attempt_count: number; last_error_code?: string | null; last_error_message?: string | null };
type PublishLog = { attempt_id: string; scheduled_post_id: string | null; status: string; error_code: string | null; error_message: string | null; created_at: string };
type Approval = { id: string; status: string; source_name?: string; edited_content?: string | null; original_content?: string };
type Activity = { id: string; action: string; entity_type: string; created_at: string };

const RESUME_CONFIRMATION = "RESUME PUBLISHING";

export default function AutomationWorkspace({ locale }: { locale: string }) {
  const vi = locale === "vi";
  const [token, setToken] = useState("");
  const [admin, setAdmin] = useState(false);
  const [control, setControl] = useState<Control | null>(null);
  const [scans, setScans] = useState<ScanJob[]>([]);
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [logs, setLogs] = useState<PublishLog[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async (accessToken: string) => {
    setLoading(true);
    setError("");
    try {
      const [who, stop, scanRows, approvalRows, scheduleRows, logRows, activityRows] = await Promise.all([
        apiRequest<{ role: string }>("/api/auth/me", accessToken),
        apiRequest<Control>("/api/automation/control", accessToken),
        apiRequest<ScanJob[]>("/api/sources/jobs?limit=30", accessToken),
        apiRequest<Approval[]>("/api/approvals", accessToken),
        apiRequest<Schedule[]>("/api/schedule", accessToken),
        apiRequest<PublishLog[]>("/api/schedule/logs", accessToken),
        apiRequest<Activity[]>("/api/auth/activity?limit=50", accessToken),
      ]);
      setAdmin(who.role === "admin");
      setControl(stop);
      setScans(scanRows);
      setApprovals(approvalRows);
      setSchedules(scheduleRows);
      setLogs(logRows);
      setActivities(activityRows);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : (vi ? "Không tải được dữ liệu tự động hóa." : "Could not load automation data."));
    } finally {
      setLoading(false);
    }
  }, [vi]);

  useEffect(() => {
    const accessToken = localStorage.getItem("content-hunter-token") ?? "";
    setToken(accessToken);
    if (accessToken) void load(accessToken);
    else setLoading(false);
  }, [load]);

  useEffect(() => {
    if (!token) return;
    const timer = window.setInterval(() => {
      void apiRequest<Control>("/api/automation/control", token).then(setControl).catch(() => {
        setControl((current) => current ? {
          ...current,
          worker: current.worker ? { ...current.worker, status: current.worker.status === "offline" ? "offline" : "stale" } : { status: "stale", last_seen_at: null },
          beat: current.beat ? { ...current.beat, status: current.beat.status === "offline" ? "offline" : "stale" } : { status: "stale", last_seen_at: null },
        } : current);
      });
    }, 15000);
    return () => window.clearInterval(timer);
  }, [token]);

  async function changeEmergencyStop(enabled: boolean) {
    if (!token || !control?.available || !admin) return;
    const confirmation = enabled
      ? window.confirm(vi ? "Dừng toàn bộ tác vụ đăng mới? Request đã gửi tới Meta không thể thu hồi." : "Stop new publishing work? Requests already sent to Meta cannot be recalled.")
      : window.confirm(vi ? "Bạn sẽ bật lại publishing. Tiếp tục?" : "Resume publishing? Continue?");
    if (!confirmation) return;
    let resume_confirmation: string | undefined;
    if (!enabled) {
      const phrase = window.prompt(vi ? `Nhập ${RESUME_CONFIRMATION} để bật lại.` : `Enter ${RESUME_CONFIRMATION} to resume.`);
      if (phrase !== RESUME_CONFIRMATION) return;
      resume_confirmation = phrase;
    }
    setBusy(true);
    setError("");
    try {
      const next = await apiRequest<Control & { in_flight_requests_may_complete?: boolean }>("/api/automation/emergency-stop", token, {
        method: "PUT",
        body: JSON.stringify({ enabled, resume_confirmation }),
      });
      setControl(next);
      setNotice(enabled
        ? (vi ? "Emergency stop đã bật. Tác vụ đang chạy có thể hoàn tất." : "Emergency stop is on. Already admitted requests may complete.")
        : (vi ? "Đã gỡ emergency stop; trạng thái Meta publishing vẫn theo cấu hình riêng." : "Emergency stop cleared; Meta publishing remains governed by its separate feature flag."));
      await load(token);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Request failed");
    } finally {
      setBusy(false);
    }
  }

  async function retryScan(job: ScanJob) {
    if (!token || busy) return;
    if (job.status === "NEEDS_REVIEW" && !window.confirm(vi
      ? "Xác nhận Worker cũ đã dừng hẳn trước khi đưa lại job này vào hàng đợi?"
      : "Confirm the previous Worker has fully stopped before requeueing this scan?")) return;
    setBusy(true);
    setError("");
    try {
      if (job.status === "NEEDS_REVIEW") {
        await apiRequest(`/api/sources/jobs/${job.id}/recover`, token, {
          method: "POST", body: JSON.stringify({ confirm_worker_stopped: true }),
        });
      } else {
        await apiRequest(`/api/sources/${job.source_id}/scan`, token, { method: "POST" });
      }
      setNotice(vi ? "Đã ghi nhận yêu cầu quét; trạng thái job được cập nhật từ backend." : "Scan request recorded; the backend remains the source of job status.");
      await load(token);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Request failed");
    } finally {
      setBusy(false);
    }
  }

  async function retryPublish(scheduleId: string) {
    if (!token || busy) return;
    setBusy(true);
    setError("");
    try {
      await apiRequest(`/api/schedule/${scheduleId}/retry`, token, { method: "POST" });
      setNotice(vi ? "Đã gửi yêu cầu retry; backend chỉ chấp nhận lỗi xác định." : "Retry requested; the backend accepts only definite failures.");
      await load(token);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Request failed");
    } finally {
      setBusy(false);
    }
  }

  const section = "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";
  const heading = "text-lg font-semibold text-slate-900";
  return <main className="min-h-screen bg-[#f4f7fb] p-4 pb-24 sm:p-6 lg:p-10">
    <div className="mx-auto max-w-6xl space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-slate-950">{vi ? "Trung tâm tự động hóa" : "Automation Center"}</h1>
        <p className="mt-2 text-sm text-slate-600">{vi ? "Theo dõi nguồn, hàng duyệt, lịch đăng và lịch sử tác vụ. Duyệt nội dung vẫn luôn cần con người." : "Monitor sources, approvals, schedules, and job history. Human approval remains required."}</p>
      </header>
      {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800"><span>{error}</span><button type="button" onClick={() => token && void load(token)} disabled={loading} aria-busy={loading} className="rounded border border-red-300 px-3 py-1.5 font-medium">{vi ? "Thử lại" : "Try again"}</button></div>}
      {notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
      <section className={`${section} flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between`}>
        <div>
          <h2 className={heading}>{vi ? "Emergency stop toàn cục" : "Global emergency stop"}</h2>
          {!control?.available
            ? <p className="mt-1 text-sm text-amber-800">{vi ? "Đang dừng an toàn; cần migration automation control." : "Fail-closed: automation-control migration is required."}</p>
            : <p className="mt-1 text-sm text-slate-600">{control.emergency_stop ? (vi ? "Đang bật — worker không nhận request đăng mới." : "On — workers will not admit new publish requests.") : control.publishing_enabled ? (vi ? "Đang tắt — Meta publishing đang bật theo cấu hình ứng dụng." : "Off — Meta publishing is enabled by application configuration.") : (vi ? "Đã gỡ emergency stop; Meta publishing vẫn bị tắt bởi feature flag riêng." : "Cleared — Meta publishing remains disabled by its separate feature flag.")}</p>}
          <p className="mt-1 text-xs text-slate-500">{vi ? "Request đã được worker nhận vào giai đoạn gửi có thể hoàn tất; hệ thống không thể thu hồi request Meta đã gửi." : "A request admitted to the sending stage may finish; the system cannot recall a Meta request already sent."}</p>
        </div>
        {admin && control?.available && <button type="button" disabled={busy || loading} aria-busy={busy} onClick={() => void changeEmergencyStop(!control.emergency_stop)} className={`rounded-xl px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50 ${control.emergency_stop ? "bg-emerald-700 hover:bg-emerald-800" : "bg-red-700 hover:bg-red-800"}`}>
          {control.emergency_stop ? (vi ? "Xác nhận bật lại" : "Confirm resume") : (vi ? "Bật emergency stop" : "Enable emergency stop")}
        </button>}
      </section>
      {loading ? <section className={section}><SectionLoading locale={locale} rows={6} /></section> : <>
        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[[vi ? "Job quét nguồn" : "Source scans", scans.length], [vi ? "Bài chờ duyệt" : "Awaiting approval", approvals.length], [vi ? "Lịch đăng" : "Schedules", schedules.length], [vi ? "Lịch sử đăng" : "Publishing attempts", logs.length]].map(([label, count]) => <div key={String(label)} className={section}><p className="text-sm text-slate-500">{label}</p><p className="mt-2 text-2xl font-bold text-slate-900">{count}</p></div>)}
        </section>
        <section className={`${section} grid gap-3 sm:grid-cols-2`} aria-label={vi ? "Trạng thái tiến trình nền" : "Background process status"}>
          {([ ["worker", control?.worker], ["beat", control?.beat] ] as const).map(([role, state]) => <div key={role} className="flex items-center justify-between rounded-lg bg-slate-50 p-3">
            <span className="text-sm font-medium">{role === "worker" ? "Celery Worker" : "Celery Beat"}</span>
            <span className={`text-sm font-semibold ${state?.status === "online" ? "text-emerald-700" : state?.status === "stale" ? "text-amber-700" : state?.status === "offline" ? "text-red-700" : "text-slate-500"}`}>
              <span className="block">{state?.status === "online" ? (vi ? "Đang hoạt động" : "Online") : state?.status === "stale" ? (vi ? "Không xác nhận được — tín hiệu cũ" : "Unconfirmed — stale heartbeat") : state?.status === "offline" ? (vi ? "Ngoại tuyến — tác vụ chưa xử lý" : "Offline — jobs remain pending") : (vi ? "Chưa có dữ liệu heartbeat" : "Heartbeat unavailable")}</span>
              <span className="block text-xs font-normal text-slate-500">{state?.last_seen_at ? (vi ? "Heartbeat cuối: " : "Last heartbeat: ") + new Date(state.last_seen_at).toLocaleString(locale) : state?.status === "offline" ? (vi ? "Chưa nhận heartbeat" : "No heartbeat received") : (vi ? "Chưa xác nhận được thời điểm" : "Heartbeat time not confirmed")}</span>
            </span>
          </div>)}
        </section>
        <div className="grid gap-5 lg:grid-cols-2">
          <section className={section}>
            <div className="mb-4 flex items-center justify-between"><h2 className={heading}>{vi ? "Job quét nguồn gần đây" : "Recent source scans"}</h2><Link className="text-sm text-blue-700" href={`/${locale}/sources`}>{vi ? "Nguồn" : "Sources"}</Link></div>
            {scans.length === 0 ? <p className="text-sm text-slate-500">{vi ? "Chưa có lần quét nào." : "No scan runs yet."}</p> : <ul className="divide-y divide-slate-100">{scans.slice(0, 10).map((job) => <li key={job.id} className="flex items-start justify-between gap-3 py-3"><div className="min-w-0"><p className="truncate text-sm font-medium">{job.source_name} · {job.status === "QUEUED" && control?.worker?.status === "offline" ? (vi ? "Đang chờ — Worker ngoại tuyến" : "Queued — Worker offline") : job.status === "QUEUED" && control?.worker?.status === "stale" ? (vi ? "Đang chờ — heartbeat Worker cũ" : "Queued — Worker heartbeat stale") : job.status === "NEEDS_REVIEW" ? (vi ? "Cần xác nhận — chưa tự đưa vào hàng đợi" : "Needs confirmation — not auto-queued") : job.status}</p><p className="text-xs text-slate-500">{new Date(job.started_at).toLocaleString(locale)} · {job.items_found} {vi ? "bài" : "items"} · {vi ? "lần thử" : "attempt"} {job.attempt_count ?? 0}</p>{job.error_message && <p className="mt-1 break-words text-xs text-red-700">{job.error_message}</p>}</div>{["FAILED", "ERROR", "RATE_LIMITED", "NEEDS_REVIEW"].includes(job.status) && <button disabled={busy || control?.emergency_stop} aria-busy={busy} onClick={() => void retryScan(job)} className="shrink-0 text-xs font-semibold text-blue-700 disabled:text-slate-400">{job.status === "NEEDS_REVIEW" ? (vi ? "Xác nhận Worker đã dừng" : "Confirm Worker stopped") : (vi ? "Thử lại" : "Retry")}</button>}</li>)}</ul>}
          </section>
          <section className={section}>
            <div className="mb-4 flex items-center justify-between"><h2 className={heading}>{vi ? "Lịch đăng" : "Publishing schedules"}</h2><Link className="text-sm text-blue-700" href={`/${locale}/publishing`}>{vi ? "Mở lịch" : "Open calendar"}</Link></div>
            {schedules.length === 0 ? <p className="text-sm text-slate-500">{vi ? "Chưa có lịch đăng." : "No scheduled jobs."}</p> : <ul className="divide-y divide-slate-100">{schedules.slice(0, 10).map((item) => <li key={item.id} className="py-3"><p className="text-sm font-medium">{item.status} · {new Date(item.scheduled_at).toLocaleString(locale)}</p>{item.last_error_code && <p className="mt-1 text-xs text-red-700">{item.last_error_code}: {item.last_error_message}</p>}</li>)}</ul>}
          </section>
          <section className={`${section} lg:col-span-2`}>
            <div className="mb-4 flex items-center justify-between"><h2 className={heading}>{vi ? "Run history và lỗi đăng" : "Publishing run history and errors"}</h2><Link className="text-sm text-blue-700" href={`/${locale}/history`}>{vi ? "Lịch sử đầy đủ" : "Full history"}</Link></div>
            {logs.length === 0 ? <p className="text-sm text-slate-500">{vi ? "Chưa có lần thử đăng." : "No publishing attempts yet."}</p> : <ul className="divide-y divide-slate-100">{logs.slice(0, 15).map((log) => <li key={log.attempt_id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-sm font-medium">{log.status} · {new Date(log.created_at).toLocaleString(locale)}</p>{log.error_code && <p className="text-xs text-red-700">{log.error_code}: {log.error_message}</p>}</div>{log.status === "FAILED" && log.scheduled_post_id && <button disabled={busy || control?.emergency_stop} aria-busy={busy} onClick={() => void retryPublish(log.scheduled_post_id!)} className="text-left text-xs font-semibold text-blue-700 disabled:text-slate-400">{vi ? "Thử lại lỗi xác định" : "Retry definite failure"}</button>}</li>)}</ul>}
          </section>
          <section className={`${section} lg:col-span-2`}>
            <h2 className={`${heading} mb-4`}>{vi ? "Hoạt động AI và duyệt gần đây" : "Recent AI and approval activity"}</h2>
            {activities.filter((item) => item.action.startsWith("ai_") || item.action.includes("review") || item.action.includes("approval")).length === 0
              ? <p className="text-sm text-slate-500">{vi ? "Chưa có hoạt động trong nhật ký." : "No matching activity has been logged."}</p>
              : <ul className="divide-y divide-slate-100">{activities.filter((item) => item.action.startsWith("ai_") || item.action.includes("review") || item.action.includes("approval")).slice(0, 10).map((item) => <li key={item.id} className="py-2 text-sm"><span className="font-medium">{item.action}</span><span className="ml-2 text-slate-500">{new Date(item.created_at).toLocaleString(locale)}</span></li>)}</ul>}
          </section>
        </div>
        <p className="text-sm text-slate-600"><Link href={`/${locale}/approvals`} className="font-semibold text-blue-700">{vi ? `Mở hàng duyệt (${approvals.length})` : `Open approval queue (${approvals.length})`}</Link>. {vi ? "Không có thao tác tự động nào duyệt bài." : "No automation action approves content."}</p>
      </>}
    </div>
  </main>;
}
