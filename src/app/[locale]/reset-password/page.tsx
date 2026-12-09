import PasswordRecoveryForm from "@/components/PasswordRecoveryForm";

export default async function ResetPasswordPage({
  params,
}: {
  params: Promise<{ locale: "vi" | "en" }>;
}) {
  const { locale } = await params;
  return <PasswordRecoveryForm locale={locale} />;
}
