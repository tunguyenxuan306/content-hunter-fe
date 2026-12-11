const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "";
const AUTH_TOKEN_KEY = "content-hunter-token";
const RETURN_TO_KEY = "content-hunter-return-to";
const SESSION_NOTICE_KEY = "content-hunter-session-notice";
const REQUEST_TIMEOUT_MS = 30_000;
let expirationRedirectStarted = false;

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function apiErrorMessage(reason: unknown, fallback: string): string {
  return reason instanceof ApiError && reason.message.trim() ? reason.message : fallback;
}

export type ApiRequestOptions = {
  /** Route through the frontend's same-origin /api rewrite, even when a public API URL is configured. */
  useFrontendProxy?: boolean;
};

type ApiErrorPayload = {
  error?: { code?: unknown; message?: unknown };
  detail?: unknown;
};

function messageFromApiValue(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) return value;
  if (Array.isArray(value)) {
    const messages = value.flatMap((item) => {
      if (!item || typeof item !== "object") return [];
      const entry = item as { loc?: unknown; msg?: unknown };
      if (typeof entry.msg !== "string") return [];
      const location = Array.isArray(entry.loc)
        ? entry.loc.filter((part): part is string | number => typeof part === "string" || typeof part === "number")
          .filter((part) => part !== "body")
          .join(" → ")
        : "";
      return [location ? `${location}: ${entry.msg}` : entry.msg];
    });
    return messages.length ? messages.join("; ") : null;
  }
  if (value && typeof value === "object") {
    const detail = value as { message?: unknown; detail?: unknown };
    return messageFromApiValue(detail.message) ?? messageFromApiValue(detail.detail);
  }
  return null;
}

function apiErrorFromPayload(status: number, payload: unknown, fallback: string): ApiError {
  const locale = typeof window !== "undefined" && window.location.pathname.split("/")[1] === "en" ? "en" : "vi";
  if (status === 401) {
    return new ApiError(status, "session_expired", locale === "vi"
      ? "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại để tiếp tục sử dụng Content Hunter."
      : "Your session has expired. Sign in again to continue using Content Hunter.");
  }
  if (status === 403) {
    return new ApiError(status, "forbidden", locale === "vi"
      ? "Bạn không có quyền thực hiện thao tác này."
      : "You do not have permission to perform this action.");
  }
  if (status >= 500) {
    return new ApiError(status, "server_error", locale === "vi"
      ? "Máy chủ đang gặp sự cố. Vui lòng thử lại sau."
      : "The server encountered a problem. Please try again later.");
  }
  const body = payload && typeof payload === "object" ? payload as ApiErrorPayload : undefined;
  const code = typeof body?.error?.code === "string" ? body.error.code : "http_error";
  const message = messageFromApiValue(body?.error?.message)
    ?? messageFromApiValue(body?.detail)
    ?? (fallback.trim() || `Request failed (${status})`);
  return new ApiError(status, code, message);
}

function currentLocale(): "vi" | "en" {
  return typeof window !== "undefined" && window.location.pathname.split("/")[1] === "en" ? "en" : "vi";
}

function isSafeInternalReturnPath(value: string, locale: "vi" | "en"): string | null {
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\") || /[\r\n]/.test(value)) return null;
  try {
    const parsed = new URL(value, window.location.origin);
    if (parsed.origin !== window.location.origin) return null;
    const segments = parsed.pathname.split("/").filter(Boolean);
    if (segments[0] !== locale || segments[1] === "login") return null;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return null;
  }
}

export function handleSessionExpired(): void {
  if (typeof window === "undefined") return;
  if (expirationRedirectStarted) return;
  expirationRedirectStarted = true;
  const locale = currentLocale();
  const pathname = window.location.pathname;
  const isLoginPage = pathname === `/${locale}/login` || pathname === `/${locale}/login/`;

  try {
    if (!isLoginPage) {
      const currentPath = `${pathname}${window.location.search}${window.location.hash}`;
      const returnPath = isSafeInternalReturnPath(currentPath, locale);
      if (returnPath) window.sessionStorage.setItem(RETURN_TO_KEY, returnPath);
    }
    window.sessionStorage.setItem(SESSION_NOTICE_KEY, "expired");
  } catch {
    // The authentication state must still be cleared when sessionStorage is unavailable.
  }
  try {
    window.localStorage.removeItem(AUTH_TOKEN_KEY);
  } catch {
    // Continue to the login screen even if the browser blocks localStorage access.
  }

  window.dispatchEvent(new Event("content-hunter-auth"));
  window.dispatchEvent(new Event("content-hunter-session-expired"));
  if (isLoginPage) return;
  window.location.replace(`/${locale}/login`);
}

export function consumeSessionExpiredNotice(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const hasNotice = window.sessionStorage.getItem(SESSION_NOTICE_KEY) === "expired";
    if (hasNotice) window.sessionStorage.removeItem(SESSION_NOTICE_KEY);
    return hasNotice;
  } catch {
    return false;
  }
}

export function postLoginDestination(locale: string): string {
  if (typeof window === "undefined") return `/${locale}/dashboard`;
  try {
    const storedPath = window.sessionStorage.getItem(RETURN_TO_KEY);
    window.sessionStorage.removeItem(RETURN_TO_KEY);
    window.sessionStorage.removeItem(SESSION_NOTICE_KEY);
    const safeLocale = locale === "en" ? "en" : "vi";
    return storedPath ? isSafeInternalReturnPath(storedPath, safeLocale) ?? `/${safeLocale}/dashboard` : `/${safeLocale}/dashboard`;
  } catch {
    return `/${locale === "en" ? "en" : "vi"}/dashboard`;
  }
}

async function fetchWithTimeout(url: string, init: RequestInit): Promise<Response> {
  const externalSignal = init.signal;
  const timeoutSignal = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  const signal = externalSignal ? AbortSignal.any([externalSignal, timeoutSignal]) : timeoutSignal;
  try {
    return await fetch(url, { ...init, signal });
  } catch (reason) {
    if (externalSignal?.aborted) throw reason;
    const locale = currentLocale();
    if (timeoutSignal.aborted) {
      throw new ApiError(0, "request_timeout", locale === "vi"
        ? "Yêu cầu mất quá nhiều thời gian. Vui lòng thử lại."
        : "The request timed out. Please try again.");
    }
    throw new ApiError(0, "network_error", locale === "vi"
      ? "Không thể kết nối máy chủ. Vui lòng kiểm tra kết nối và thử lại."
      : "Could not connect to the server. Check your connection and try again.");
  }
}

export function apiFetch(path: string, init: RequestInit = {}, options: ApiRequestOptions = {}): Promise<Response> {
  const requestBase = options.useFrontendProxy ? "" : API_BASE;
  const url = /^https?:\/\//i.test(path) ? path : `${requestBase}${path}`;
  return fetchWithTimeout(url, init);
}

function isTrustedApiUrl(path: string, options: ApiRequestOptions): boolean {
  if (typeof window === "undefined") return false;
  try {
    const target = new URL(path, options.useFrontendProxy || !API_BASE ? window.location.origin : API_BASE);
    const trustedOrigins = new Set([window.location.origin]);
    if (API_BASE) trustedOrigins.add(new URL(API_BASE, window.location.origin).origin);
    return trustedOrigins.has(target.origin);
  } catch {
    return false;
  }
}

export async function authenticatedFetch(
  path: string,
  token: string,
  init: RequestInit = {},
  options: ApiRequestOptions = {},
): Promise<Response> {
  const headers = new Headers(init.headers);
  const trustedApiRequest = isTrustedApiUrl(path, options);
  if (trustedApiRequest) headers.set("Authorization", `Bearer ${token}`);
  const response = await apiFetch(path, { ...init, headers }, options);
  if (trustedApiRequest && response.status === 401) handleSessionExpired();
  return response;
}

export async function apiRequest<T>(
  path: string,
  token: string,
  init: RequestInit = {},
  options: ApiRequestOptions = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  if (!(init.body instanceof FormData) && init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const response = await authenticatedFetch(path, token, { ...init, headers }, options);
  if (!response.ok) {
    let payload: unknown;
    try {
      payload = await response.json();
    } catch { /* Non-JSON errors use the HTTP status text below. */ }
    throw apiErrorFromPayload(response.status, payload, response.statusText);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export function apiUpload<T>(
  path: string,
  token: string,
  body: FormData,
  onProgress: (loaded: number, total: number) => void,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${API_BASE}${path}`);
    xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.timeout = 120_000;
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(event.loaded, event.total);
    };
    xhr.onerror = () => reject(new ApiError(0, "network_error", currentLocale() === "vi" ? "Không thể kết nối máy chủ. Vui lòng thử lại." : "Could not connect to the server. Please try again."));
    xhr.ontimeout = () => reject(new ApiError(0, "upload_timeout", currentLocale() === "vi" ? "Tải tệp lên quá thời gian chờ. Vui lòng thử lại." : "The upload timed out. Please try again."));
    xhr.onabort = () => reject(new ApiError(0, "upload_aborted", "Upload was cancelled"));
    xhr.onload = () => {
      let payload: unknown;
      try { payload = JSON.parse(xhr.responseText); } catch { payload = undefined; }
      if (xhr.status < 200 || xhr.status >= 300) {
        if (xhr.status === 401) handleSessionExpired();
        reject(apiErrorFromPayload(xhr.status, payload, xhr.statusText));
        return;
      }
      resolve(payload as T);
    };
    xhr.send(body);
  });
}

export function apiUrl(path: string) {
  return `${API_BASE}${path}`;
}
