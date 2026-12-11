"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import {
  Bell,
  CheckCircle2,
  ChevronDown,
  Library,
  Users,
  XCircle,
} from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthPanel } from "./ManagementWorkspace";
import { apiErrorMessage, apiRequest } from "@/lib/api";
import { FullPageLoading, SectionLoading } from "@/components/LoadingState";

type Summary = {
  collected_today: number;
  pending_review: number;
  editing: number;
  approved: number;
  scheduled: number;
  published: number;
  failed: number;
  active_sources: number;
  facebook_page_connected: boolean;
  upcoming: Array<{ id: string; content: string; source_name: string; scheduled_at: string }>;
};
type UserProfile = { email: string; full_name: string; role: string };

export default function Dashboard({ locale }: { locale: string }) {
  const t = useTranslations();
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [dataLoading, setDataLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    setToken(localStorage.getItem("content-hunter-token"));
    setReady(true);
  }, []);
  const loadDashboard = useCallback(async () => {
    if (!token) return;
    setDataLoading(true);
    setError("");
    try {
      const [dashboard, user] = await Promise.all([
      apiRequest<Summary>("/api/dashboard/summary", token),
      apiRequest<UserProfile>("/api/auth/me", token),
      ]);
      setSummary(dashboard);
      setProfile(user);
    } catch (reason) {
      setError(apiErrorMessage(reason, t("common.serverError")));
    } finally {
      setDataLoading(false);
    }
  }, [token, t]);

  useEffect(() => { void loadDashboard(); }, [loadDashboard]);

  function searchContent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = search.trim();
    router.push(`/${locale}/content${value ? `?search=${encodeURIComponent(value)}` : ""}`);
  }

  function logout() {
    localStorage.removeItem("content-hunter-token");
    setToken(null);
    setProfile(null);
    window.dispatchEvent(new Event("content-hunter-auth"));
  }
  const metrics = [
    ["collectedToday", summary?.collected_today ?? 0, "bg-blue-50 text-blue-700"],
    ["awaitingReview", summary?.pending_review ?? 0, "bg-amber-50 text-amber-700"],
    ["beingEdited", summary?.editing ?? 0, "bg-violet-50 text-violet-700"],
    ["approved", summary?.approved ?? 0, "bg-emerald-50 text-emerald-700"],
  ];

  if (!ready) return <FullPageLoading locale={locale} />;
  if (!token) return <AuthPanel locale={locale} onAuthenticated={setToken} />;

  return (
    <main className="min-h-screen bg-[#f4f7fb]">
      <section>
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-5 lg:px-8">
          <form onSubmit={searchContent} className="relative hidden w-full max-w-md md:block">
            <input value={search} onChange={(event) => setSearch(event.target.value)} aria-label={t("dashboard.search")} placeholder={t("dashboard.search")} className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-4 pr-20 text-sm outline-none focus:border-blue-400" />
            <button type="submit" className="absolute right-1 top-1 h-8 rounded-md bg-slate-900 px-3 text-xs font-medium text-white">{locale === "vi" ? "Tìm" : "Search"}</button>
          </form>
          <div className="flex items-center gap-3">
            <Link href={`/${locale === "vi" ? "en" : "vi"}/dashboard`} className="flex h-10 items-center gap-2 rounded-lg border border-slate-200 px-3 text-sm font-medium text-slate-700">
              {locale === "vi" ? "VI" : "EN"}<ChevronDown size={14} />
            </Link>
            <Link href={`/${locale}/notifications`} aria-label={t("nav.notifications")} className="grid h-10 w-10 place-items-center rounded-lg border border-slate-200 text-slate-600"><Bell size={18} /></Link>
            <details className="relative">
              <summary role="button" aria-label={locale === "vi" ? "Tài khoản" : "Account"} className="grid h-10 w-10 cursor-pointer list-none place-items-center rounded-full bg-slate-900 text-xs font-semibold text-white">{profile?.full_name.split(/\s+/).slice(-1)[0]?.slice(0, 2).toUpperCase() ?? "…"}</summary>
              <div className="absolute right-0 top-12 z-30 w-64 rounded-xl border border-slate-200 bg-white p-4 shadow-lg">
                <p className="truncate text-sm font-semibold text-slate-900">{profile?.full_name ?? t("common.loading")}</p>
                <p className="mt-1 truncate text-xs text-slate-500">{profile?.email}</p>
                <p className="mt-2 text-xs text-slate-500">{profile?.role}</p>
                <button type="button" onClick={logout} className="mt-4 w-full rounded-lg border px-3 py-2 text-left text-sm text-red-700">{locale === "vi" ? "Đăng xuất" : "Log out"}</button>
              </div>
            </details>
          </div>
        </header>

        <div className="p-5 lg:p-8">
          <div className="mb-6"><h1 className="text-2xl font-bold text-slate-900">{t("dashboard.title")}</h1><p className="mt-1 text-sm text-slate-500">{t("dashboard.subtitle")}</p></div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {metrics.map(([key, value, tone]) => (
              <article key={key} className="rounded-xl border border-slate-200 bg-white p-5">
                <p className="text-sm text-slate-500">{t(`dashboard.${key}`)}</p>
                <div className="mt-3 flex items-end justify-between">                <strong className="text-3xl text-slate-900">{summary ? value : "—"}</strong><span className={`grid h-9 w-9 place-items-center rounded-lg ${tone}`}><Library size={18} /></span></div>
              </article>
            ))}
          </div>
          <div className="mt-4 grid gap-4 xl:grid-cols-3">
            <article className="rounded-xl border border-slate-200 bg-white p-5 xl:col-span-2">
              <div className="mb-5 flex items-center justify-between"><h2 className="font-semibold text-slate-900">{t("dashboard.upcoming")}</h2><Link href={`/${locale}/calendar`} className="text-sm font-medium text-blue-600">{t("dashboard.viewCalendar")}</Link></div>
              {error && <div role="alert" className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-red-50 p-3 text-sm text-red-800"><span>{error}</span><button type="button" onClick={() => void loadDashboard()} disabled={dataLoading} aria-busy={dataLoading} className="rounded border border-red-300 px-3 py-1.5 font-medium">{t("common.retry")}</button></div>}
              {dataLoading && !summary ? <SectionLoading locale={locale} rows={4} /> : !summary?.upcoming.length ? <div className="rounded-lg border border-dashed border-slate-200 py-12 text-center text-sm text-slate-500">{t("dashboard.noPosts")}</div> :
                <div className="divide-y divide-slate-100">{summary.upcoming.map((item) => <div key={item.id} className="flex items-start justify-between gap-4 py-3">
                  <div className="min-w-0"><p className="truncate text-sm font-medium text-slate-800">{item.content}</p><p className="mt-1 text-xs text-slate-500">{item.source_name}</p></div>
                  <time className="shrink-0 text-xs text-slate-500">{new Date(item.scheduled_at).toLocaleString(locale)}</time>
                </div>)}</div>}
            </article>
            <div className="space-y-4">
              <article className="rounded-xl border border-slate-200 bg-white p-5"><p className="text-sm text-slate-500">{t("dashboard.facebookStatus")}</p>              <div className={`mt-3 flex items-center gap-2 text-sm font-semibold ${summary?.facebook_page_connected ? "text-emerald-700" : "text-amber-700"}`}>
                <CheckCircle2 size={18} />{summary ? t(summary.facebook_page_connected ? "dashboard.connected" : "dashboard.notConnected") : t("common.loading")}
              </div></article>
              <article className="rounded-xl border border-slate-200 bg-white p-5"><p className="text-sm text-slate-500">{t("dashboard.sourceStatus")}</p>              <div className="mt-3 flex items-center gap-2 text-sm font-semibold text-slate-800"><Users size={18} />{summary ? summary.active_sources : "—"} {t("dashboard.sourceCount")}</div></article>
              <article className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-slate-200 bg-white p-4"><p className="text-xs text-slate-500">{t("dashboard.published")}</p>                <strong className="mt-2 block text-xl text-slate-900">{summary?.published ?? "—"}</strong></div>
                <div className="rounded-xl border border-slate-200 bg-white p-4"><p className="text-xs text-slate-500">{t("dashboard.failed")}</p>                <strong className="mt-2 flex items-center gap-1 text-xl text-red-600">{summary?.failed ?? "—"}<XCircle size={16} /></strong></div>
              </article>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
