import { notFound } from "next/navigation";
import ManagementWorkspace from "@/components/ManagementWorkspace";
import PublishingWorkspace from "@/components/PublishingWorkspace";
import NotificationsWorkspace from "@/components/NotificationsWorkspace";
import AutomationWorkspace from "@/components/AutomationWorkspace";
import Link from "next/link";

const workspaceModules = ["brand", "sources", "content", "media", "editor", "approvals"] as const;
const translatedModules = ["calendar", "publishing", "history", "notifications", "settings", "automation"] as const;

export default async function ModulePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: "vi" | "en"; module: string }>;
  searchParams: Promise<{ id?: string; search?: string }>;
}) {
  const { locale, module } = await params;
  const { id, search } = await searchParams;
  if (module === "calendar" || module === "publishing" || module === "history") {
    return <PublishingWorkspace locale={locale} mode={module === "calendar" ? "calendar" : module === "history" ? "history" : "publishing"} />;
  }
  if (module === "notifications") return <NotificationsWorkspace locale={locale} />;
  if (module === "automation") return <AutomationWorkspace locale={locale} />;
  if ((workspaceModules as readonly string[]).includes(module)) {
    return <ManagementWorkspace locale={locale} moduleKey={module as (typeof workspaceModules)[number]} initialPostId={id ?? null} initialSearch={search ?? ""} />;
  }
  if (!(translatedModules as readonly string[]).includes(module)) notFound();

  const messages = (await import(`../../../../messages/${locale}.json`)).default;
  if (module === "settings") {
    return (
      <main className="min-h-screen bg-[#f4f7fb] p-6 lg:p-10">
        <Link href={`/${locale}/settings/facebook`} className="rounded-xl border bg-white p-6 text-blue-700">
          {messages.nav.facebookSettings}
        </Link>
      </main>
    );
  }
  return (
    <main className="min-h-screen bg-[#f4f7fb] p-6 lg:p-10">
      <a href={`/${locale}/dashboard`} className="mb-6 inline-block text-sm font-medium text-blue-600">← {messages.nav.dashboard}</a>
      <article className="rounded-xl border border-slate-200 bg-white p-8">
        <h1 className="text-2xl font-bold text-slate-900">{messages.nav[module as keyof typeof messages.nav]}</h1>
        <p className="mt-3 text-sm text-slate-500">{messages.common.empty}</p>
      </article>
    </main>
  );
}
