import { redirect } from "next/navigation";

export default async function LocaleHome({
  params,
}: {
  params: Promise<{ locale: "vi" | "en" }>;
}) {
  const { locale } = await params;
  redirect(`/${locale}/dashboard`);
}
