"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell, CalendarDays, CheckCircle2, Clock3, Image as ImageIcon, BriefcaseBusiness, Workflow,
  LayoutDashboard, Library, Link2, PenSquare, Settings, Share2,
} from "lucide-react";
import { FullPageLoading } from "@/components/LoadingState";

const items = [
  ["dashboard", "dashboard", LayoutDashboard],
  ["brand", "brand", BriefcaseBusiness],
  ["sources", "sources", Link2],
  ["content", "content", Library],
  ["media", "media", ImageIcon],
  ["editor", "editor", PenSquare],
  ["approvals", "approvals", CheckCircle2],
  ["calendar", "calendar", CalendarDays],
  ["publishing", "publishing", CalendarDays],
  ["history", "history", Clock3],
  ["automation", "automation", Workflow],
  ["notifications", "notifications", Bell],
  ["facebookSettings", "settings/facebook", Link2],
  ["settings", "settings", Settings],
] as const;

export default function WorkspaceShell({ locale, children }: { locale: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const [clientReady, setClientReady] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [navigating, setNavigating] = useState(false);
  const navigationTimeout = useRef<number | null>(null);
  useEffect(() => {
    const sync = () => {
      try { setAuthenticated(Boolean(localStorage.getItem("content-hunter-token"))); }
      catch { setAuthenticated(false); }
    };
    sync();
    setClientReady(true);
    window.addEventListener("content-hunter-auth", sync);
    window.addEventListener("storage", sync);
    const beginNavigation = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (!(event.target instanceof Element)) return;
      const anchor = event.target.closest<HTMLAnchorElement>("a[href]");
      if (!anchor || anchor.target || anchor.hasAttribute("download")) return;
      const destination = new URL(anchor.href, window.location.href);
      if (destination.origin !== window.location.origin || destination.pathname.split("/")[1] !== locale) return;
      if (destination.pathname === window.location.pathname && destination.search === window.location.search) return;
      setNavigating(true);
      if (navigationTimeout.current !== null) window.clearTimeout(navigationTimeout.current);
      navigationTimeout.current = window.setTimeout(() => setNavigating(false), 15_000);
    };
    document.addEventListener("click", beginNavigation, true);
    return () => {
      window.removeEventListener("content-hunter-auth", sync);
      window.removeEventListener("storage", sync);
      document.removeEventListener("click", beginNavigation, true);
      if (navigationTimeout.current !== null) window.clearTimeout(navigationTimeout.current);
    };
  }, [locale]);
  useEffect(() => {
    setNavigating(false);
    if (navigationTimeout.current !== null) window.clearTimeout(navigationTimeout.current);
  }, [pathname]);

  if (!clientReady) return <FullPageLoading locale={locale} />;

  if (!authenticated) return <>{children}</>;
  const label = (key: string) => ({
    brand: locale === "vi" ? "Thương hiệu" : "Brand Profile",
    dashboard: locale === "vi" ? "Tổng quan" : "Dashboard",
    sources: locale === "vi" ? "Nguồn nội dung" : "Sources",
    content: locale === "vi" ? "Thư viện nội dung" : "Content library",
    media: locale === "vi" ? "Thư viện media" : "Media library",
    editor: locale === "vi" ? "Biên tập" : "Editor",
    approvals: locale === "vi" ? "Duyệt nội dung" : "Approvals",
    calendar: locale === "vi" ? "Lịch" : "Calendar",
    publishing: locale === "vi" ? "Lên lịch đăng" : "Scheduling",
    history: locale === "vi" ? "Lịch sử đăng" : "History",
    automation: locale === "vi" ? "Tự động hóa" : "Automation Center",
    notifications: locale === "vi" ? "Thông báo" : "Notifications",
    facebookSettings: "Facebook",
    settings: locale === "vi" ? "Cài đặt" : "Settings",
  } as Record<string, string>)[key] ?? key;
  const active = (route: string) => {
    const target = `/${locale}/${route}`;
    if (route === "dashboard") return pathname === target;
    if (route === "settings" || route === "publishing") return pathname === target;
    if (route === "history") return pathname === target || pathname === `/${locale}/publishing/history`;
    return pathname === target || pathname.startsWith(`${target}/`);
  };

  return <>
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-slate-200 bg-white px-3 py-5 lg:flex">
      <Link href={`/${locale}/dashboard`} className="mb-5 flex items-center gap-3 px-2">
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-600 text-white"><Share2 size={20} /></span>
        <span><strong className="block text-sm text-slate-900">Content Hunter</strong><small className="text-xs text-slate-500">Social Workspace</small></span>
      </Link>
      <nav aria-label={locale === "vi" ? "Điều hướng chính" : "Main navigation"} className="min-h-0 flex-1 space-y-1 overflow-y-auto">
        {items.map(([key, route, Icon]) => <Link key={key} href={`/${locale}/${route}`} aria-current={active(route) ? "page" : undefined}
          className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition ${active(route) ? "bg-blue-50 font-semibold text-blue-700" : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"}`}>
          <Icon size={18} />{label(key)}
        </Link>)}
      </nav>
      <Link href={`/${locale === "vi" ? "en" : "vi"}${pathname.replace(`/${locale}`, "")}`} className="mt-3 rounded-lg border px-3 py-2 text-center text-sm font-medium text-slate-700">
        {locale === "vi" ? "English" : "Tiếng Việt"}
      </Link>
    </aside>
    <nav aria-label={locale === "vi" ? "Điều hướng chính" : "Main navigation"} className="fixed inset-x-0 bottom-0 z-40 flex gap-1 overflow-x-auto border-t border-slate-200 bg-white/95 p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur lg:hidden">
      {items.map(([key, route, Icon]) => <Link key={key} href={`/${locale}/${route}`} aria-current={active(route) ? "page" : undefined} title={label(key)}
        className={`flex min-w-[4.5rem] shrink-0 flex-col items-center gap-1 rounded-lg px-2 py-1.5 text-[10px] ${active(route) ? "bg-blue-50 font-semibold text-blue-700" : "text-slate-600"}`}>
        <Icon size={18} /><span>{label(key)}</span>
      </Link>)}
    </nav>
    <div className="min-h-screen pb-16 lg:pb-0 lg:pl-64">{children}</div>
    {navigating && <FullPageLoading locale={locale} overlay />}
  </>;
}
