import type { Metadata } from "next";
import LegalDocumentPage from "@/components/LegalDocumentPage";
import { legalDocuments, type LegalLocale } from "@/lib/legal-content";

type Props = { params: Promise<{ locale: string }> };
const supported = (locale: string): LegalLocale => locale === "vi" ? "vi" : "en";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const document = legalDocuments[supported(locale)].privacy;
  return { title: document.title, description: document.description };
}

export default async function PrivacyPage({ params }: Props) {
  const { locale } = await params;
  return <LegalDocumentPage locale={supported(locale)} page="privacy" />;
}
