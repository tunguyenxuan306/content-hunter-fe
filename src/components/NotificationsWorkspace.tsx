"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { apiRequest, ApiError } from "@/lib/api";
import { AuthPanel } from "./ManagementWorkspace";

type NotificationItem = {
  id: string;
  type: string;
  message_key: string;
  details: Record<string, string>;
  entity_id: string | null;
  read_at: string | null;
  created_at: string;
};

export default function NotificationsWorkspace({ locale }: { locale: "vi" | "en" }) {
  const t = useTranslations();
  const notifications = useTranslations("workspace.notifications");
  const [token, setToken] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const query = unreadOnly ? "?unread_only=true&page_size=100" : "?page_size=100";
      const result = await apiRequest<{ items: NotificationItem[] }>(`/api/notifications${query}`, token);
      setItems(result.items);
      setError("");
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) {
        localStorage.removeItem("content-hunter-token");
        setToken(null);
      } else {
        setError(t("common.serverError"));
      }
    }
  }, [token, unreadOnly, t]);

  useEffect(() => {
    setToken(localStorage.getItem("content-hunter-token"));
    setReady(true);
  }, []);
  useEffect(() => {
    if (token) void load();
  }, [token, load]);

  async function markRead(id: string) {
    if (!token) return;
    try {
      await apiRequest(`/api/notifications/${id}/read`, token, { method: "POST" });
      await load();
    } catch {
      setError(t("common.serverError"));
    }
  }

  if (!ready) return <main className="p-8">{t("common.loading")}</main>;
  if (!token) return <AuthPanel locale={locale} onAuthenticated={setToken} />;
  return (
    <main className="min-h-screen bg-slate-50 p-5 lg:p-8">
      <div className="mx-auto max-w-4xl">
        <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold text-slate-900">{notifications("title")}</h1>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={unreadOnly} onChange={(event) => setUnreadOnly(event.target.checked)} />{notifications("unread")}</label>
        </header>
        {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        <div className="space-y-3">
          {items.map((item) => {
            const messageKey = item.message_key.startsWith("publishing.")
              ? `workspace.${item.message_key}`
              : item.message_key;
            const message = t(messageKey as never, item.details as never);
            return <article key={item.id} className={`rounded-xl border bg-white p-4 ${item.read_at ? "opacity-70" : "border-blue-200"}`}>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm text-slate-900">{message}</p>
                  <time className="mt-2 block text-xs text-slate-500">{new Date(item.created_at).toLocaleString(locale)}</time>
                </div>
                {!item.read_at && <button onClick={() => void markRead(item.id)} className="shrink-0 rounded border px-3 py-1.5 text-xs">{notifications("markRead")}</button>}
              </div>
            </article>;
          })}
          {!items.length && <p className="rounded-xl border border-dashed bg-white p-10 text-center text-sm text-slate-500">{notifications("empty")}</p>}
        </div>
      </div>
    </main>
  );
}
