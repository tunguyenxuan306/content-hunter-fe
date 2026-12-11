"use client";

import { useLocale } from "next-intl";
import { FullPageLoading } from "@/components/LoadingState";

export default function Loading() {
  const locale = useLocale();
  return <FullPageLoading locale={locale} />;
}
