"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import Image from "next/image";
import { ApiError, apiErrorMessage, apiRequest } from "@/lib/api";
import { AuthPanel } from "./ManagementWorkspace";
import { FullPageLoading, SectionLoading } from "@/components/LoadingState";

type FacebookPage = {
  id: string;
  external_id: string;
  name: string;
  picture_url: string | null;
  connection_status: string;
  is_selected: boolean;
  tasks: string[];
  last_checked_at: string | null;
};
type FacebookStatus = {
  configured: boolean;
  connected: boolean;
  expires_at: string | null;
  permissions: Array<{ name: string; granted: boolean }>;
  pages: FacebookPage[];
  selected_page_id: string | null;
  publishing_enabled: boolean;
};

export default function FacebookSettings({ locale }: { locale: "vi" | "en" }) {
  const t = useTranslations("workspace.facebook");
  const common = useTranslations("common");
  const nav = useTranslations("nav");
  const [token, setToken] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [status, setStatus] = useState<FacebookStatus | null>(null);
  const [selectedId, setSelectedId] = useState("");
  const [oauthNotice, setOauthNotice] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const request = useCallback(async <T,>(path: string, init?: RequestInit, options?: { useFrontendProxy?: boolean }) => {
    if (!token) throw new ApiError(401, "unauthorized", "Authentication required");
    return apiRequest<T>(path, token, init, options);
  }, [token]);

  const load = useCallback(async () => {
    if (!token) return;
    setBusy(true);
    setError("");
    try {
      const current = await request<{ role: string }>("/api/auth/me");
      const admin = current.role === "admin";
      setIsAdmin(admin);
      if (!admin) return;
      const result = await request<FacebookStatus>("/api/facebook/status");
      setStatus(result);
      setSelectedId(result.selected_page_id ?? "");
    } catch (reason) {
      setError(reason instanceof ApiError && reason.status === 403 ? t("notAdmin") : apiErrorMessage(reason, common("serverError")));
    } finally {
      setBusy(false);
    }
  }, [token, request, t, common]);

  useEffect(() => {
    setToken(localStorage.getItem("content-hunter-token"));
    setReady(true);
    const outcome = new URLSearchParams(window.location.search);
    const oauth = outcome.get("status");
    if (oauth === "connected") setOauthNotice(t("connected"));
    else if (oauth === "missing_permissions") setOauthNotice(t("missingPermissions"));
    else if (oauth === "denied") setOauthNotice(t("denied"));
    else if (oauth === "error") setOauthNotice(`${t("oauthError")} (${outcome.get("reason") ?? "unknown"})`);
  }, [t]);

  useEffect(() => {
    if (token) void load();
  }, [token, load]);

  async function connect() {
    setBusy(true);
    setError("");
    try {
      const result = await request<{ authorization_url: string }>(`/api/facebook/oauth/start?locale=${locale}`, {
        method: "POST",
      }, { useFrontendProxy: true });
      window.location.assign(result.authorization_url);
    } catch (reason) {
      setBusy(false);
      setError(apiErrorMessage(reason, t("oauthError")));
    }
  }

  async function checkConnection() {
    setBusy(true);
    try {
      await request("/api/facebook/connection/check", { method: "POST" });
      setNotice(t("connected"));
      await load();
    } catch (reason) {
      setError(apiErrorMessage(reason, t("oauthError")));
    } finally {
      setBusy(false);
    }
  }

  async function selectPage() {
    if (!selectedId) return;
    setBusy(true);
    try {
      await request("/api/facebook/pages/select", {
        method: "POST",
        body: JSON.stringify({ page_id: selectedId }),
      });
      setNotice(t("selectSaved"));
      await load();
    } catch (reason) {
      setError(apiErrorMessage(reason, t("missingPermissions")));
    } finally {
      setBusy(false);
    }
  }

  async function disconnect() {
    if (!window.confirm(common("confirm"))) return;
    setBusy(true);
    try {
      await request("/api/facebook/connection", { method: "DELETE" });
      setNotice(t("disconnected"));
      await load();
    } catch (reason) {
      setError(apiErrorMessage(reason, common("serverError")));
    } finally {
      setBusy(false);
    }
  }

  if (!ready) return <FullPageLoading locale={locale} />;
  if (!token) return <AuthPanel locale={locale} onAuthenticated={setToken} />;

  return (
    <main className="min-h-screen bg-slate-50 p-5 lg:p-8">
      <div className="mx-auto max-w-4xl">
        <nav className="mb-5 flex gap-4 text-sm">
          <Link href={`/${locale}/calendar`} className="text-blue-700">{nav("calendar")}</Link>
          <Link href={`/${locale}/publishing`} className="text-blue-700">{nav("publishing")}</Link>
        </nav>
        <header className="mb-6">
          <h1 className="text-2xl font-bold text-slate-900">{t("title")}</h1>
          <p className="mt-1 text-sm text-slate-600">{t("description")}</p>
        </header>
        {error && <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-red-50 p-3 text-sm text-red-800"><span>{error}</span><button type="button" onClick={() => void load()} disabled={busy} aria-busy={busy} className="rounded border border-red-300 px-3 py-1.5 font-medium">{common("retry")}</button></div>}
        {notice && <p role="status" className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
        {oauthNotice && <p role="status" className="mb-4 rounded-lg bg-blue-50 p-3 text-sm text-blue-900">{oauthNotice}</p>}
        {busy && !status ? <section className="rounded-xl border bg-white p-5"><SectionLoading locale={locale} rows={4} /></section> : !isAdmin ? (
          <section className="rounded-xl border bg-white p-6 text-sm text-slate-700">{t("notAdmin")}</section>
        ) : status && (
          <div className="space-y-5">
            {!status.configured && <section className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">{t("configurationMissing")} <span className="font-mono">META_APP_ID, META_APP_SECRET, META_REDIRECT_URI, CREDENTIAL_ENCRYPTION_KEY</span></section>}
            <section className="rounded-xl border bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="font-semibold">{t("status")}</p>
                  <p className="mt-1 text-sm text-slate-600">{status.connected ? t("statusConnected") : t("statusDisconnected")}</p>
                  {status.expires_at && <p className="mt-1 text-xs text-slate-500">{t("tokenExpires")}: {new Date(status.expires_at).toLocaleString(locale)}</p>}
                </div>
                <div className="flex flex-wrap gap-2">
                  {!status.connected && <button onClick={() => void connect()} disabled={busy || !status.configured} aria-busy={busy} className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? t("connecting") : t("connect")}</button>}
                  {status.connected && <button onClick={() => void checkConnection()} disabled={busy} aria-busy={busy} className="rounded-lg border px-4 py-2 text-sm font-semibold">{t("check")}</button>}
                  {status.connected && <button onClick={() => void disconnect()} disabled={busy} aria-busy={busy} className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-700">{t("disconnect")}</button>}
                </div>
              </div>
              <p className="mt-4 text-sm text-slate-600">{t(status.publishing_enabled ? "publishEnabled" : "publishDisabled")}</p>
            </section>

            <section className="rounded-xl border bg-white p-5 shadow-sm">
              <h2 className="font-semibold">{t("permissionHelp")}</h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                {status.permissions.map((permission) => <div key={permission.name} className="rounded-lg border p-3">
                  <p className="font-mono text-xs">{permission.name}</p>
                  <p className={`mt-2 text-sm font-semibold ${permission.granted ? "text-emerald-700" : "text-amber-700"}`}>{permission.granted ? t("permissionGranted") : t("permissionMissing")}</p>
                </div>)}
              </div>
              {status.connected && status.permissions.some((permission) => !permission.granted) && <p className="mt-3 text-sm text-amber-800">{t("missingPermissions")}</p>}
              <p className="mt-3 text-xs text-slate-500">{t("appReview")}</p>
            </section>

            <section className="rounded-xl border bg-white p-5 shadow-sm">
              <h2 className="font-semibold">{t("select")}</h2>
              {!status.pages.length ? <p className="mt-3 text-sm text-slate-500">{t("noPages")}</p> : (
                <div className="mt-4 space-y-3">
                  {status.pages.map((page) => <label key={page.id} className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 ${page.is_selected ? "border-blue-500 bg-blue-50" : ""}`}>
                    <input type="radio" name="facebook-page" value={page.id} checked={selectedId === page.id} onChange={(event) => setSelectedId(event.target.value)} />
                    {page.picture_url
                      ? <Image src={page.picture_url} alt="" width={40} height={40} unoptimized className="h-10 w-10 shrink-0 rounded-full object-cover" />
                      : <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-blue-100 font-bold text-blue-800">{page.name.slice(0, 1).toUpperCase()}</span>}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{page.name}</span>
                        <span className="block text-xs text-slate-500">{page.connection_status === "CONNECTED" ? t("statusConnected") : page.connection_status === "EXPIRED" ? t("statusExpired") : page.connection_status === "ERROR" ? t("statusError") : t("statusDisconnected")} · {t("tasks")}: {page.tasks.join(", ") || "—"}</span>
                      {page.last_checked_at && <span className="block text-xs text-slate-500">{t("lastChecked")}: {new Date(page.last_checked_at).toLocaleString(locale)}</span>}
                    </span>
                    {page.is_selected && <span className="text-xs font-semibold text-blue-700">{t("selected")}</span>}
                  </label>)}
                  <button onClick={() => void selectPage()} disabled={busy || !selectedId} aria-busy={busy} className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{t("select")}</button>
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </main>
  );
}
