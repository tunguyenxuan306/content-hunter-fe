"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { AuthPanel } from "./ManagementWorkspace";
import { apiRequest, apiErrorMessage } from "@/lib/api";
import { FullPageLoading, SectionLoading } from "@/components/LoadingState";

type Detail = {
  source: {
    id: string;
    name: string;
    source_url: string;
    external_id: string | null;
    source_type: string;
    access_method: string;
    status: string;
    enabled: boolean;
    collection_frequency_minutes: number;
    keywords: string[];
    last_successful_collection: string | null;
  };
  permissions: Array<{ permission: string; granted: boolean; granted_at: string | null }>;
  scan_jobs: Array<{ id: string; status: string; items_found: number; error_message: string | null; started_at: string }>;
};

export default function SourceDetailWorkspace({ locale, sourceId }: { locale: string; sourceId: string }) {
  const t = useTranslations();
  const [token, setToken] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [data, setData] = useState<Detail | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setToken(localStorage.getItem("content-hunter-token"));
    setReady(true);
  }, []);

  async function load(accessToken: string) {
    setBusy(true);
    try {
      setData(await apiRequest<Detail>(`/api/sources/${sourceId}`, accessToken));
      setError("");
    } catch (reason) {
      setError(apiErrorMessage(reason, t("common.serverError")));
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (token) void load(token);
    // Load once per source or token change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceId, token]);

  if (!ready) return <FullPageLoading locale={locale} />;
  if (!token) return <AuthPanel locale={locale} onAuthenticated={setToken} />;

  return <main className="min-h-screen bg-[#f4f7fb] p-5 md:p-8">
    <div className="mx-auto max-w-4xl space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-5">
        <div><div className="mb-2 flex flex-wrap gap-2"><Link href={`/${locale}/sources`} className="rounded-lg border px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">← {locale === "vi" ? "Quay lại nguồn" : "Back to sources"}</Link><Link href={`/${locale}/dashboard`} className="rounded-lg bg-blue-50 px-3 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-100">⌂ {locale === "vi" ? "Trang chủ" : "Home"}</Link></div><h1 className="text-xl font-bold md:text-2xl">{data?.source.name ?? t("workspace.sources.detail")}</h1></div>
        <Link href={`/${locale === "vi" ? "en" : "vi"}/sources/${sourceId}`} className="rounded border px-3 py-2 text-sm">{locale.toUpperCase()}</Link>
      </header>
      {busy && !data && <section className="rounded-xl border bg-white p-5"><SectionLoading locale={locale} rows={4} /></section>}
      {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-red-50 p-3 text-sm text-red-700"><span>{error}</span><button type="button" onClick={() => token && void load(token)} disabled={busy} aria-busy={busy} className="rounded border border-red-300 px-3 py-1.5 font-medium">{t("common.retry")}</button></div>}
      {data && <>
        <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="font-semibold">{t("workspace.sources.detail")}</h2>
          <a href={data.source.source_url} target="_blank" rel="noreferrer" className="block break-all text-sm text-blue-600">{data.source.source_url}</a>
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div><dt className="text-slate-500">{t("workspace.sources.externalId")}</dt><dd>{data.source.external_id ?? "—"}</dd></div>
            <div><dt className="text-slate-500">{t("workspace.sources.status")}</dt><dd>{t(`workspace.sources.${statusKey(data.source.status)}`)}</dd></div>
            <div><dt className="text-slate-500">{t("workspace.sources.frequency")}</dt><dd>{data.source.collection_frequency_minutes} {t("workspace.sources.minutes")}</dd></div>
            <div><dt className="text-slate-500">{t("workspace.sources.lastCollected")}</dt><dd>{data.source.last_successful_collection ? new Date(data.source.last_successful_collection).toLocaleString(locale) : "—"}</dd></div>
            <div className="sm:col-span-2"><dt className="text-slate-500">{t("workspace.sources.keywords")}</dt><dd>{data.source.keywords.join(", ") || "—"}</dd></div>
          </dl>
        </section>
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="font-semibold">{t("workspace.sources.permissions")}</h2>
          {data.permissions.length ? <div className="mt-3 divide-y">{data.permissions.map((item) =>           <div key={item.permission} className="flex items-center justify-between gap-3 py-3">
            <div><p className="text-sm">{item.permission}</p><p className="text-xs text-slate-500">{t(item.granted ? "workspace.sources.granted" : "workspace.sources.notGranted")}</p></div>
          </div>)}</div> : <p className="mt-2 text-sm text-slate-500">{t("workspace.sources.noPermissions")}</p>}
        </section>
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="font-semibold">{t("workspace.sources.scanJobs")}</h2>
          {data.scan_jobs.length ? <div className="mt-3 divide-y">{data.scan_jobs.map((job) => <div key={job.id} className="py-3 text-sm">
            <p>{t(job.status === "QUEUED" ? "workspace.sources.scanQueued" : job.status === "RUNNING" ? "workspace.sources.scanRunning" : job.status === "NEEDS_REVIEW" ? "workspace.sources.scanNeedsReview" : job.status === "BLOCKED" ? "workspace.sources.scanBlocked" : job.status === "COMPLETED" ? "workspace.sources.scanCompleted" : job.status === "PARTIAL" ? "workspace.sources.scanPartial" : job.status === "RATE_LIMITED" ? "workspace.sources.scanRateLimited" : "workspace.sources.scanFailed")} · {new Date(job.started_at).toLocaleString(locale)}</p>
            {["COMPLETED", "PARTIAL"].includes(job.status) && <p className="mt-1 text-xs text-slate-500">{job.items_found} {t("workspace.sources.postsCollected")}</p>}
            {job.error_message && <p className="mt-1 text-xs text-amber-700">{job.error_message}</p>}
          </div>)}</div> : <p className="mt-2 text-sm text-slate-500">{t("workspace.sources.noScanJobs")}</p>}
        </section>
      </>}
    </div>
  </main>;
}

function statusKey(status: string) {
  return ({
    CONNECTED: "connected",
    PENDING_AUTHORIZATION: "pendingAuthorization",
    UNSUPPORTED: "unsupported",
    DISCONNECTED: "disconnected",
    ERROR: "error",
  } as Record<string, string>)[status] ?? "error";
}
