import PublishingWorkspace from "@/components/PublishingWorkspace";

export default async function PublishingHistoryPage({
  params,
}: {
  params: Promise<{ locale: "vi" | "en" }>;
}) {
  const { locale } = await params;
  return <PublishingWorkspace locale={locale} mode="history" />;
}
