export function LoadingSpinner({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={`ch-spinner ${className}`}
      viewBox="0 0 24 24"
      fill="none"
    >
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.2" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function FullPageLoading({ locale = "vi", overlay = false }: { locale?: string; overlay?: boolean }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={overlay ? "ch-loading-overlay" : "ch-loading-page"}
    >
      <LoadingSpinner className="h-9 w-9 text-blue-700" />
      <span className="text-sm font-medium text-slate-700">
        {locale === "vi" ? "Đang tải dữ liệu..." : "Loading data..."}
      </span>
    </div>
  );
}

export function SectionLoading({ locale = "vi", rows = 3 }: { locale?: string; rows?: number }) {
  return (
    <div role="status" aria-live="polite" className="space-y-3 rounded-lg p-2">
      <span className="sr-only">{locale === "vi" ? "Đang tải dữ liệu..." : "Loading data..."}</span>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="ch-skeleton h-4 rounded-md bg-slate-200" style={{ width: `${92 - (index % 3) * 13}%` }} />
      ))}
    </div>
  );
}
