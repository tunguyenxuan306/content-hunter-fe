import { AuthPanel } from "@/components/ManagementWorkspace";

export default async function LoginPage({ params }: { params: Promise<{ locale: "vi" | "en" }> }) {
  const { locale } = await params;
  return <AuthPanel locale={locale} onAuthenticated={() => undefined} />;
}
