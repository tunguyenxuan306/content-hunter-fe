import FacebookSettings from "@/components/FacebookSettings";

export default async function FacebookSettingsPage({
  params,
}: {
  params: Promise<{ locale: "vi" | "en" }>;
}) {
  const { locale } = await params;
  return <FacebookSettings locale={locale} />;
}
