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
      <main className="min-h-screen bg-[#f4f7fb] p-5 md:p-8 lg:p-10">
        <div className="mx-auto max-w-4xl space-y-5">
          <header>
            <h1 className="text-2xl font-bold text-slate-900">{messages.nav.settings}</h1>
            <p className="mt-2 text-sm text-slate-600">
              {locale === "vi" ? "Quản lý kết nối và cấu hình tài khoản Content Hunter." : "Manage Content Hunter account connections and configuration."}
            </p>
          </header>
          <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5">
            <div>
              <h2 className="font-semibold text-slate-900">{messages.nav.facebookSettings}</h2>
              <p className="mt-1 text-sm text-slate-600">
                {locale === "vi" ? "Kết nối Facebook và chọn Page đích được phép sử dụng." : "Connect Facebook and choose an authorized destination Page."}
              </p>
            </div>
            <Link href={`/${locale}/settings/facebook`} className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white">
              {messages.nav.facebookSettings}
            </Link>
          </section>
        </div>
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
