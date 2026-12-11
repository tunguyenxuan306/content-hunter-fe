import Link from "next/link";
import { legalDocuments, legalPageLinks, type LegalLocale, type LegalPageKey } from "@/lib/legal-content";

const pageOrder: LegalPageKey[] = ["privacy", "terms", "data-deletion"];

export default function LegalDocumentPage({ locale, page }: { locale: LegalLocale; page: LegalPageKey }) {
  const document = legalDocuments[locale][page];
  const otherLocale = locale === "vi" ? "en" : "vi";

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 text-slate-800 sm:px-6 sm:py-12">
      <div className="mx-auto max-w-4xl">
        <header className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <Link href={`/${locale}`} className="text-sm font-bold tracking-tight text-blue-700">Content Hunter</Link>
            <Link href={`/${otherLocale}/${page}`} hrefLang={otherLocale} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
              {locale === "vi" ? "English" : "Tiếng Việt"}
            </Link>
          </div>
          <h1 className="text-3xl font-bold leading-tight tracking-tight text-slate-950 sm:text-4xl">{document.title}</h1>
          <p className="mt-3 max-w-3xl text-base leading-7 text-slate-600">{document.description}</p>
          <p className="mt-5 text-sm text-slate-500">
            {document.updatedLabel}: <time dateTime={document.updatedDate}>{locale === "vi" ? "12/12/2026" : "December 12, 2026"}</time>
          </p>
        </header>

        <nav aria-label={locale === "vi" ? "Các tài liệu pháp lý" : "Legal documents"} className="mb-6 flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
          {pageOrder.map((key) => (
            <Link key={key} href={`/${locale}/${key}`} aria-current={key === page ? "page" : undefined}
              className={`rounded-lg px-3 py-2 text-sm font-medium ${key === page ? "bg-blue-50 text-blue-800" : "text-slate-600 hover:bg-slate-50 hover:text-slate-950"}`}>
              {legalPageLinks[key][locale]}
            </Link>
          ))}
        </nav>

        <article className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
          {document.sections.map((section) => (
            <section key={section.title} className="border-b border-slate-100 pb-5 last:border-0 last:pb-0">
              <h2 className="text-lg font-semibold text-slate-950 sm:text-xl">{section.title}</h2>
              {section.paragraphs?.map((paragraph, index) => <p key={index} className="mt-3 whitespace-pre-line text-sm leading-7 text-slate-700 sm:text-base">{paragraph}</p>)}
              {section.items && <ul className="mt-3 list-disc space-y-2 ps-6 text-sm leading-7 text-slate-700 sm:text-base">{section.items.map((item) => <li key={item}>{item}</li>)}</ul>}
              {section.steps && <ol className="mt-3 list-decimal space-y-2 ps-6 text-sm leading-7 text-slate-700 sm:text-base">{section.steps.map((step) => <li key={step}>{step}</li>)}</ol>}
              {section.link && <p className="mt-3 text-sm leading-7 sm:text-base"><Link href={section.link.href} className="break-all font-medium text-blue-700 underline">{section.link.label}</Link></p>}
              {section.placeholder && <p className="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm font-semibold leading-6 text-amber-950">{section.placeholder}</p>}
              {section.callout && <p className="mt-4 rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm leading-6 text-blue-950">{section.callout}</p>}
            </section>
          ))}
        </article>

        <footer className="mt-6 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <span>© Content Hunter</span>
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            {pageOrder.filter((key) => key !== page).map((key) => <Link key={key} href={`/${locale}/${key}`} className="font-medium text-blue-700 hover:underline">{legalPageLinks[key][locale]}</Link>)}
          </div>
        </footer>
      </div>
    </main>
  );
}
