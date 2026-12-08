import SourceDetailWorkspace from "@/components/SourceDetailWorkspace";

export default async function SourceDetailPage({
  params,
}: {
  params: Promise<{ locale: "vi" | "en"; sourceId: string }>;
}) {
  const { locale, sourceId } = await params;
  return <SourceDetailWorkspace locale={locale} sourceId={sourceId} />;
}
