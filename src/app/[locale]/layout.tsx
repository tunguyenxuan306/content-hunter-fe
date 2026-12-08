import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import type { ReactNode } from "react";
import WorkspaceShell from "@/components/WorkspaceShell";

export default async function LocaleLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const messages = await getMessages();

  return (
    <body>
      <NextIntlClientProvider locale={locale} messages={messages}>
        <WorkspaceShell locale={locale}>{children}</WorkspaceShell>
      </NextIntlClientProvider>
    </body>
  );
}
