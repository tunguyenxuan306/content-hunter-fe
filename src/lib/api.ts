const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "";

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export type ApiRequestOptions = {
  /** Route through the frontend's same-origin /api rewrite, even when a public API URL is configured. */
  useFrontendProxy?: boolean;
};

export async function apiRequest<T>(
  path: string,
  token: string,
  init: RequestInit = {},
  options: ApiRequestOptions = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);
  if (!(init.body instanceof FormData) && init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const requestBase = options.useFrontendProxy ? "" : API_BASE;
  const response = await fetch(`${requestBase}${path}`, { ...init, headers });
  if (!response.ok) {
    let code = "http_error";
    let message = response.statusText;
    try {
      const body = await response.json();
      code = body.error?.code ?? code;
      message = typeof body.error?.message === "string" ? body.error.message : message;
    } catch {
      message = response.statusText;
    }
    throw new ApiError(response.status, code, message);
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
    xhr.onerror = () => reject(new ApiError(0, "network_error", "Upload request failed"));
    xhr.ontimeout = () => reject(new ApiError(0, "upload_timeout", "Upload timed out"));
    xhr.onabort = () => reject(new ApiError(0, "upload_aborted", "Upload was cancelled"));
    xhr.onload = () => {
      let payload: unknown;
      try { payload = JSON.parse(xhr.responseText); } catch { payload = undefined; }
      if (xhr.status < 200 || xhr.status >= 300) {
        const body = payload as { error?: { code?: string; message?: unknown } } | undefined;
        const message = typeof body?.error?.message === "string" ? body.error.message : xhr.statusText;
        reject(new ApiError(xhr.status, body?.error?.code ?? "http_error", message));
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
