import Dashboard from "@/components/Dashboard";

export default async function DashboardPage({ params }: { params: Promise<{ locale: "vi" | "en" }> }) {
  const { locale } = await params;
  return <Dashboard locale={locale} />;
}
