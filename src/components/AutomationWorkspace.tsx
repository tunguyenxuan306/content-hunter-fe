"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { apiRequest } from "@/lib/api";

type Control = { available: boolean; emergency_stop: boolean; publishing_enabled?: boolean; updated_at: string | null };
type ScanJob = { id: string; source_id: string; source_name: string; status: string; items_found: number; error_message: string | null; started_at: string; completed_at: string | null };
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
        apiRequest<PublishLog[]>("/api/publishing/logs", accessToken),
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
    setBusy(true);
    setError("");
    try {
      await apiRequest(`/api/sources/${job.source_id}/scan`, token, { method: "POST" });
      setNotice(vi ? "Đã đưa yêu cầu quét vào hàng đợi." : "Scan request queued.");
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
      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
      <section className={`${section} flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between`}>
        <div>
          <h2 className={heading}>{vi ? "Emergency stop toàn cục" : "Global emergency stop"}</h2>
          {!control?.available
            ? <p className="mt-1 text-sm text-amber-800">{vi ? "Đang dừng an toàn; cần migration automation control." : "Fail-closed: automation-control migration is required."}</p>
            : <p className="mt-1 text-sm text-slate-600">{control.emergency_stop ? (vi ? "Đang bật — worker không nhận request đăng mới." : "On — workers will not admit new publish requests.") : control.publishing_enabled ? (vi ? "Đang tắt — Meta publishing đang bật theo cấu hình ứng dụng." : "Off — Meta publishing is enabled by application configuration.") : (vi ? "Đã gỡ emergency stop; Meta publishing vẫn bị tắt bởi feature flag riêng." : "Cleared — Meta publishing remains disabled by its separate feature flag.")}</p>}
          <p className="mt-1 text-xs text-slate-500">{vi ? "Request đã được worker nhận vào giai đoạn gửi có thể hoàn tất; hệ thống không thể thu hồi request Meta đã gửi." : "A request admitted to the sending stage may finish; the system cannot recall a Meta request already sent."}</p>
        </div>
        {admin && control?.available && <button type="button" disabled={busy || loading} onClick={() => void changeEmergencyStop(!control.emergency_stop)} className={`rounded-xl px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50 ${control.emergency_stop ? "bg-emerald-700 hover:bg-emerald-800" : "bg-red-700 hover:bg-red-800"}`}>
          {control.emergency_stop ? (vi ? "Xác nhận bật lại" : "Confirm resume") : (vi ? "Bật emergency stop" : "Enable emergency stop")}
        </button>}
      </section>
      {loading ? <p className="text-sm text-slate-600">{vi ? "Đang tải…" : "Loading…"}</p> : <>
        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[[vi ? "Job quét nguồn" : "Source scans", scans.length], [vi ? "Bài chờ duyệt" : "Awaiting approval", approvals.length], [vi ? "Lịch đăng" : "Schedules", schedules.length], [vi ? "Lịch sử đăng" : "Publishing attempts", logs.length]].map(([label, count]) => <div key={String(label)} className={section}><p className="text-sm text-slate-500">{label}</p><p className="mt-2 text-2xl font-bold text-slate-900">{count}</p></div>)}
        </section>
        <div className="grid gap-5 lg:grid-cols-2">
          <section className={section}>
            <div className="mb-4 flex items-center justify-between"><h2 className={heading}>{vi ? "Job quét nguồn gần đây" : "Recent source scans"}</h2><Link className="text-sm text-blue-700" href={`/${locale}/sources`}>{vi ? "Nguồn" : "Sources"}</Link></div>
            {scans.length === 0 ? <p className="text-sm text-slate-500">{vi ? "Chưa có lần quét nào." : "No scan runs yet."}</p> : <ul className="divide-y divide-slate-100">{scans.slice(0, 10).map((job) => <li key={job.id} className="flex items-start justify-between gap-3 py-3"><div className="min-w-0"><p className="truncate text-sm font-medium">{job.source_name} · {job.status}</p><p className="text-xs text-slate-500">{new Date(job.started_at).toLocaleString(locale)} · {job.items_found} {vi ? "bài" : "items"}</p>{job.error_message && <p className="mt-1 break-words text-xs text-red-700">{job.error_message}</p>}</div>{["FAILED", "ERROR"].includes(job.status) && <button disabled={busy || control?.emergency_stop} onClick={() => void retryScan(job)} className="shrink-0 text-xs font-semibold text-blue-700 disabled:text-slate-400">{vi ? "Thử lại" : "Retry"}</button>}</li>)}</ul>}
          </section>
          <section className={section}>
            <div className="mb-4 flex items-center justify-between"><h2 className={heading}>{vi ? "Lịch đăng" : "Publishing schedules"}</h2><Link className="text-sm text-blue-700" href={`/${locale}/publishing`}>{vi ? "Mở lịch" : "Open calendar"}</Link></div>
            {schedules.length === 0 ? <p className="text-sm text-slate-500">{vi ? "Chưa có lịch đăng." : "No scheduled jobs."}</p> : <ul className="divide-y divide-slate-100">{schedules.slice(0, 10).map((item) => <li key={item.id} className="py-3"><p className="text-sm font-medium">{item.status} · {new Date(item.scheduled_at).toLocaleString(locale)}</p>{item.last_error_code && <p className="mt-1 text-xs text-red-700">{item.last_error_code}: {item.last_error_message}</p>}</li>)}</ul>}
          </section>
          <section className={`${section} lg:col-span-2`}>
            <div className="mb-4 flex items-center justify-between"><h2 className={heading}>{vi ? "Run history và lỗi đăng" : "Publishing run history and errors"}</h2><Link className="text-sm text-blue-700" href={`/${locale}/history`}>{vi ? "Lịch sử đầy đủ" : "Full history"}</Link></div>
            {logs.length === 0 ? <p className="text-sm text-slate-500">{vi ? "Chưa có lần thử đăng." : "No publishing attempts yet."}</p> : <ul className="divide-y divide-slate-100">{logs.slice(0, 15).map((log) => <li key={log.attempt_id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-sm font-medium">{log.status} · {new Date(log.created_at).toLocaleString(locale)}</p>{log.error_code && <p className="text-xs text-red-700">{log.error_code}: {log.error_message}</p>}</div>{log.status === "FAILED" && log.scheduled_post_id && <button disabled={busy || control?.emergency_stop} onClick={() => void retryPublish(log.scheduled_post_id!)} className="text-left text-xs font-semibold text-blue-700 disabled:text-slate-400">{vi ? "Thử lại lỗi xác định" : "Retry definite failure"}</button>}</li>)}</ul>}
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
