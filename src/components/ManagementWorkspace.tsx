"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import Image from "next/image";
import { ApiError, apiErrorMessage, apiFetch, apiRequest, apiUpload, authenticatedFetch, consumeSessionExpiredNotice, postLoginDestination } from "@/lib/api";
import MediaImageEditor from "@/components/MediaImageEditor";
import { FullPageLoading, SectionLoading } from "@/components/LoadingState";

type ModuleKey = "brand" | "sources" | "content" | "media" | "editor" | "approvals";
type BrandProfile = {
  brand_name: string; business_description: string; industry: string; products_services: string[];
  target_audience: string; voice_tone: string; content_style: string; preferred_keywords: string[];
  prohibited_keywords: string[]; key_messages: string[]; default_cta: string; contact_info: Record<string, string>;
  content_rules: string; verified_facts: string[]; language: "vi" | "en";
};
type RewriteDraft = { title: string; body: string; cta: string; hashtags: string[]; image_suggestion: string; topic: string; marketing_goal: string; source_inspiration: string; missing_information: string[]; facts_to_confirm: string[]; warnings: string[] };
type Source = {
  id: string;
  name: string;
  source_url: string;
  external_id: string | null;
  source_type: string;
  access_method: string;
  status: string;
  enabled: boolean;
  collection_frequency_minutes: number;
  keywords: string[];
  last_successful_collection: string | null;
  error_message: string | null;
};
type Media = {
  id: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  width: number;
  height: number;
  usage_permissions: string;
  permission_status: string;
  rights_basis: string | null;
  rights_holder: string | null;
  rights_evidence_url: string | null;
  post_id: string | null;
  thumbnail_url: string;
  file_url: string;
  created_at: string;
};
type Post = {
  id: string;
  source_id: string;
  source_name: string;
  external_post_id: string;
  original_content: string;
  edited_content: string | null;
  source_url: string;
  original_publication_date: string;
  collected_at: string;
  status: string;
  media_asset_ids: string[];
  hashtags: string[];
  facebook_metrics: { shares: number | null; comments: number | null; reactions: number | null; observed_at?: string } | null;
  edit_version: number;
  media: Media[];
};
type Page<T> = { items: T[]; total: number; page: number; page_size: number; pages: number; storage_usage_bytes?: number };
type PostAnalytics = {
  period_days: number;
  posts: number;
  daily_frequency: Array<{ date: string; count: number }>;
  sources: Array<{ source_id: string; source_name: string; posts: number; posts_per_day: number }>;
  keywords: Array<{ term: string; count: number }>;
  hashtags: Array<{ term: string; count: number }>;
  topics: Array<{ term: string; count: number }>;
  engagement: {
    posts_with_metrics: number;
    totals: { shares: number; comments: number; reactions: number } | null;
    averages_per_measured_post: { shares: number | null; comments: number | null; reactions: number | null };
  };
};

export function AuthPanel({ locale, onAuthenticated }: { locale: string; onAuthenticated: (token: string) => void }) {
  const t = useTranslations("common");
  const [registering, setRegistering] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [error, setError] = useState("");
  const submittingRef = useRef(false);

  useEffect(() => {
    const showSessionNotice = () => {
      if (consumeSessionExpiredNotice()) setSessionExpired(true);
    };
    showSessionNotice();
    window.addEventListener("content-hunter-session-expired", showSessionNotice);
    return () => window.removeEventListener("content-hunter-session-expired", showSessionNotice);
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email"));
    const password = String(form.get("password"));
    try {
      if (registering) {
        const registration = await apiFetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email,
            password,
            full_name: String(form.get("full_name")),
            language: locale,
            timezone: "Asia/Ho_Chi_Minh",
            admin_bootstrap_code: String(form.get("admin_bootstrap_code") ?? "") || undefined,
          }),
        });
        if (!registration.ok) throw new Error("register");
      }
      const response = await apiFetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      if (!response.ok) throw new Error("login");
      const result = (await response.json()) as { access_token: string };
      localStorage.setItem("content-hunter-token", result.access_token);
      window.dispatchEvent(new Event("content-hunter-auth"));
      onAuthenticated(result.access_token);
      window.location.replace(postLoginDestination(locale));
    } catch (reason) {
      setError(reason instanceof Error && reason.message !== "register" && reason.message !== "login"
        ? reason.message
        : t("serverError"));
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-[#f4f7fb] p-5">
      <form onSubmit={submit} className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
        <div><h1 className="text-xl font-bold text-slate-900">Content Hunter</h1><p className="mt-1 text-sm text-slate-500">{registering ? t("register") : t("login")}</p></div>
        {sessionExpired && <p role="status" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{t("sessionExpired")}</p>}
        {registering && <label className="block text-sm">{t("fullName")}<input name="full_name" required className="mt-1 w-full rounded-lg border p-2.5" /></label>}
        {registering && <label className="block text-sm">{t("adminBootstrapCode")}<input name="admin_bootstrap_code" type="password" autoComplete="off" className="mt-1 w-full rounded-lg border p-2.5" /></label>}
        <label className="block text-sm">{t("email")}<input name="email" type="email" required autoComplete="email" className="mt-1 w-full rounded-lg border p-2.5" /></label>
        <label className="block text-sm">{t("password")}<input name="password" type="password" minLength={8} required autoComplete={registering ? "new-password" : "current-password"} className="mt-1 w-full rounded-lg border p-2.5" /></label>
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <button disabled={submitting} aria-busy={submitting} className="w-full rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{submitting ? t("loading") : registering ? t("register") : t("login")}</button>
        <button type="button" disabled={submitting} onClick={() => setRegistering(!registering)} className="w-full text-sm text-blue-700 disabled:opacity-50">{registering ? t("login") : t("register")}</button>
        {!registering && <a className="block w-full text-center text-sm text-slate-600 underline" href={`/${locale}/forgot-password`}>{locale === "vi" ? "Quên mật khẩu?" : "Forgot password?"}</a>}
      </form>
    </main>
  );
}

function AuthenticatedImage({ token, path, alt }: { token: string; path: string; alt: string }) {
  const [src, setSrc] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let objectUrl = "";
    const controller = new AbortController();
    setSrc("");
    setFailed(false);
    authenticatedFetch(path, token, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error("Image request failed");
        return response.blob();
      })
      .then((blob) => {
        if (!blob.type.startsWith("image/")) throw new Error("Response is not an image");
        objectUrl = URL.createObjectURL(blob);
        setSrc(objectUrl);
      })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [path, token]);
  return <div className="relative h-full w-full">{src ? <Image src={src} alt={alt} fill unoptimized className="object-contain bg-slate-50" /> : failed ? <div role="img" aria-label={`Không tải được ảnh: ${alt}`} className="absolute inset-0 grid place-items-center bg-slate-100 p-3 text-center text-xs text-slate-500">Không tải được ảnh<br />{alt}</div> : <div className="absolute inset-0 animate-pulse bg-slate-100" />}</div>;
}

function AuthenticatedVideo({ token, path }: { token: string; path: string }) {
  const [src, setSrc] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let objectUrl = "";
    const controller = new AbortController();
    setSrc("");
    setFailed(false);
    authenticatedFetch(path, token, { signal: controller.signal })
      .then((response) => { if (!response.ok) throw new Error("Video request failed"); return response.blob(); })
      .then((blob) => {
        if (!blob.type.startsWith("video/")) throw new Error("Response is not a video");
        objectUrl = URL.createObjectURL(blob);
        setSrc(objectUrl);
      })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => { controller.abort(); if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [path, token]);
  return src ? <video src={src} controls playsInline preload="metadata" className="h-full w-full bg-black object-contain" /> : <div role={failed ? "alert" : undefined} className="grid h-full w-full place-items-center bg-slate-100 p-3 text-center text-xs text-slate-500">{failed ? "Video unavailable" : "Loading video…"}</div>;
}

function VideoMediaTile({ asset, onOpen, locale }: { asset: Media; onOpen: () => void; locale: string }) {
  return <button type="button" onClick={onOpen} aria-label={`${locale === "vi" ? "Xem trước video" : "Preview video"}: ${asset.file_name}`} className="absolute inset-0 grid place-items-center bg-slate-950 text-white">
    <span className="grid h-12 w-12 place-items-center rounded-full bg-white/20 text-2xl">▶</span>
    <span className="absolute bottom-3 left-3 right-3 truncate text-left text-xs">{asset.file_name}</span>
  </button>;
}

export default function ManagementWorkspace({ locale, moduleKey, initialPostId, initialSearch = "" }: { locale: string; moduleKey: ModuleKey; initialPostId?: string | null; initialSearch?: string }) {
  const t = useTranslations();
  const [token, setToken] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [sources, setSources] = useState<Source[]>([]);
  const [brandProfile, setBrandProfile] = useState<BrandProfile | null>(null);
  const [brandReady, setBrandReady] = useState(false);
  const [posts, setPosts] = useState<Post[]>([]);
  const [analytics, setAnalytics] = useState<PostAnalytics | null>(null);
  const [media, setMedia] = useState<Media[]>([]);
  const [mediaSearch, setMediaSearch] = useState("");
  const [mediaFilter, setMediaFilter] = useState("all");
  const [mediaSort, setMediaSort] = useState("newest");
  const [mediaSelection, setMediaSelection] = useState<string[]>([]);
  const [previewMedia, setPreviewMedia] = useState<Media | null>(null);
  const [editingMedia, setEditingMedia] = useState<Media | null>(null);
  const [rightsMedia, setRightsMedia] = useState<Media | null>(null);
  const [renamingMedia, setRenamingMedia] = useState<Media | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [uploadProgress, setUploadProgress] = useState("");
  const [storageUsage, setStorageUsage] = useState(0);
  const [mediaPage, setMediaPage] = useState(1);
  const [mediaPages, setMediaPages] = useState(1);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [selected, setSelected] = useState<string[]>([]);
  const [view, setView] = useState<"grid" | "list">("grid");
  const [selectedPost, setSelectedPost] = useState<Post | null>(null);
  const [selectedMedia, setSelectedMedia] = useState<string[]>([]);
  const [, setEditorRevision] = useState(0);
  const [approvalNotes, setApprovalNotes] = useState<Record<string, string>>({});
  const [approvalHistory, setApprovalHistory] = useState<Record<string, Array<{ decision: string; note: string | null; user_name: string; created_at: string }>>>({});
  const editVersion = useRef(0);
  const saving = useRef(false);
  const savePromise = useRef<Promise<void> | null>(null);
  const dirty = useRef(false);
  const conflicted = useRef(false);
  const selectedMediaRef = useRef<string[]>([]);

  useEffect(() => {
    setToken(localStorage.getItem("content-hunter-token"));
    setReady(true);
  }, []);

  const request = useCallback(async <T,>(path: string, init?: RequestInit) => {
    if (!token) throw new ApiError(401, "unauthorized", "Authentication required");
    return apiRequest<T>(path, token, init);
  }, [token]);

  const loadSources = useCallback(async () => {
    const data = await request<Source[]>("/api/sources");
    setSources(data);
  }, [request]);
  const loadAnalytics = useCallback(async () => {
    const result = await request<Partial<PostAnalytics>>("/api/posts/analytics?days=30");
    setAnalytics({
      period_days: result.period_days ?? 30,
      posts: result.posts ?? 0,
      daily_frequency: result.daily_frequency ?? [],
      sources: result.sources ?? [],
      keywords: result.keywords ?? [],
      hashtags: result.hashtags ?? [],
      topics: result.topics ?? [],
      engagement: result.engagement ?? {
        posts_with_metrics: 0,
        totals: null,
        averages_per_measured_post: { shares: null, comments: null, reactions: null },
      },
    });
  }, [request]);
  const loadPosts = useCallback(async (targetPage = page) => {
    const search = (document.querySelector<HTMLInputElement>("[name='content-search']")?.value ?? "").trim();
    const sourceId = document.querySelector<HTMLSelectElement>("[name='content-source']")?.value ?? "";
    const status = document.querySelector<HTMLSelectElement>("[name='content-status']")?.value ?? "";
    const sort = document.querySelector<HTMLSelectElement>("[name='content-sort']")?.value ?? "desc";
    const params = new URLSearchParams({ page: String(targetPage), page_size: "20", sort });
    const keyword = document.querySelector<HTMLInputElement>("[name='content-keyword']")?.value ?? "";
    const dateFrom = document.querySelector<HTMLInputElement>("[name='content-from']")?.value ?? "";
    const dateTo = document.querySelector<HTMLInputElement>("[name='content-to']")?.value ?? "";
    if (search) params.set("search", search);
    if (sourceId) params.set("source_id", sourceId);
    if (status) params.set("status", status);
    if (keyword) params.set("keyword", keyword);
    if (dateFrom) params.set("date_from", new Date(dateFrom).toISOString());
    if (dateTo) params.set("date_to", new Date(`${dateTo}T23:59:59`).toISOString());
    const result = await request<Page<Post>>(`/api/posts?${params}`);
    setPosts(result.items);
    setPage(result.page);
    setPages(Math.max(result.pages, 1));
    setTotal(result.total);
  }, [page, request]);
  const loadMedia = useCallback(async (targetPage = 1, search = "") => {
    const params = new URLSearchParams({
      page: String(targetPage),
      page_size: "30",
      media_type: mediaFilter,
      sort: mediaSort,
    });
    if (search.trim()) params.set("search", search.trim());
    const result = await request<Page<Media>>(`/api/media?${params}`);
    setMedia(result.items);
    setMediaSelection([]);
    setStorageUsage(result.storage_usage_bytes ?? 0);
    setMediaPage(result.page);
    setMediaPages(Math.max(result.pages, 1));
  }, [mediaFilter, mediaSort, request]);

  const refresh = useCallback(async () => {
    setError("");
    setBusy(true);
    try {
      if (moduleKey === "sources") await loadSources();
      if (moduleKey === "brand") {
        const result = await request<{ profile: BrandProfile | null }>("/api/brands/me");
        setBrandProfile(result.profile);
        setBrandReady(true);
      }
      if (moduleKey === "content") {
        await Promise.all([loadSources(), loadPosts(), loadAnalytics()]);
      }
      if (moduleKey === "media") await loadMedia();
      if (moduleKey === "editor") {
        const [result, assets] = await Promise.all([
          request<Page<Post>>("/api/posts?page=1&page_size=100"),
          request<Page<Media>>("/api/media?page=1&page_size=100"),
        ]);
        setPosts(result.items);
        setMedia(assets.items);
        setSelectedPost(null);
      }
      if (moduleKey === "approvals") {
        const result = await request<Post[]>("/api/approvals");
        setPosts(result);
      }
    } catch (reason) {
      setError(apiErrorMessage(reason, t("common.serverError")));
    } finally {
      setBusy(false);
    }
  }, [loadAnalytics, loadMedia, loadPosts, loadSources, moduleKey, request, t]);

  useEffect(() => {
    if (token) void refresh();
  }, [refresh, token]);

  const visibleMedia = media;

  useEffect(() => {
    if (moduleKey !== "media" || !token) return;
    const timer = window.setTimeout(() => { void loadMedia(1, mediaSearch); }, 250);
    return () => window.clearTimeout(timer);
  }, [loadMedia, mediaFilter, mediaSearch, mediaSort, moduleKey, token]);

  useEffect(() => {
    if (moduleKey !== "editor" || !posts.length) return;
    const post = posts.find((item) => item.id === initialPostId);
    if (post) selectPost(post);
  }, [initialPostId, moduleKey, posts]);

  function selectPost(post: Post) {
    setSelectedPost(post);
    setSelectedMedia(post.media_asset_ids ?? []);
    selectedMediaRef.current = post.media_asset_ids ?? [];
    editVersion.current = post.edit_version;
    dirty.current = false;
    conflicted.current = false;
  }

  function changeSelectedMedia(ids: string[]) {
    selectedMediaRef.current = ids;
    setSelectedMedia(ids);
  }

  async function action(path: string, method = "POST", body?: unknown, successMessage?: string) {
    setError("");
    setNotice("");
    setBusy(true);
    try {
      await request(path, { method, body: body === undefined ? undefined : JSON.stringify(body) });
      if (successMessage) setNotice(successMessage);
      await refresh();
      return true;
    } catch (reason) {
      setError(reason instanceof ApiError && reason.code === "duplicate_media" ? t("workspace.media.duplicate") : apiErrorMessage(reason, t("common.serverError")));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function submitSource(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const sourceId = String(data.get("source_id") ?? "");
    const body = {
      name: String(data.get("name")),
      source_url: String(data.get("source_url")),
      external_id: String(data.get("external_id")) || null,
      source_type: String(data.get("source_type")),
      access_method: String(data.get("access_method")),
      collection_frequency_minutes: Number(data.get("frequency")),
      keywords: String(data.get("keywords")).split(",").map((item) => item.trim()).filter(Boolean),
    };
    const ok = await action(sourceId ? `/api/sources/${sourceId}` : "/api/sources", sourceId ? "PATCH" : "POST", body, t("common.success"));
    if (ok) form.reset();
  }

  async function importPost(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const file = data.get("import_media");
    const mediaIds: string[] = [];
    try {
      setBusy(true);
      if (file instanceof File && file.size > 0) {
        if (data.get("confirm_import_rights") !== "on") {
          setError(t("workspace.media.rightsRequired"));
          return;
        }
        const upload = new FormData();
        upload.set("file", file);
        upload.set("usage_permissions", String(data.get("import_permission_note") || "User confirms they have rights to use this media."));
        upload.set("confirm_rights", "true");
        const asset = await request<Media>("/api/media/upload", { method: "POST", body: upload });
        mediaIds.push(asset.id);
      }
      const externalId = String(data.get("external_post_id") || `manual-${crypto.randomUUID()}`);
      await request("/api/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source_id: data.get("source_id"),
          external_post_id: externalId,
          original_content: data.get("original_content"),
          source_url: String(data.get("source_url") || "").trim() || null,
          original_publication_date: new Date(String(data.get("publication_date") || new Date().toISOString())).toISOString(),
          media_asset_ids: mediaIds,
        }),
      });
      setNotice(t("common.success"));
      setError("");
      form.reset();
      await Promise.all([loadPosts(1), loadMedia()]);
    } catch (reason) {
      setError(reason instanceof ApiError && reason.status === 415 ? t("workspace.media.invalidMedia") :
        reason instanceof ApiError && reason.code === "duplicate_media" ? t("workspace.media.duplicate") :
          reason instanceof ApiError && reason.status === 503
            ? (locale === "vi" ? "Chưa cấu hình kho lưu trữ media bền vững trên máy chủ." : "Persistent media storage is not configured on the server.")
            : apiErrorMessage(reason, t("common.serverError")));
    } finally {
      setBusy(false);
    }
  }

  async function uploadImage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const files = data.getAll("files").filter((item): item is File => item instanceof File && item.size > 0);
    if (!files.length) {
      setError(locale === "vi" ? "Vui lòng chọn ít nhất một tệp ảnh hoặc video." : "Choose at least one image or video.");
      return;
    }
    const oversized = files.filter((file) => file.size > 10 * 1024 * 1024);
    if (oversized.length) {
      setError(locale === "vi"
        ? `Mỗi tệp tối đa 10 MB: ${oversized.map((file) => file.name).join(", ")}`
        : `Each file must be 10 MB or less: ${oversized.map((file) => file.name).join(", ")}`);
      return;
    }
    if (files.length > 20) {
      setError(locale === "vi" ? "Mỗi lần chỉ tải tối đa 20 tệp." : "Upload up to 20 files at a time.");
      return;
    }
    const permissionNote = String(data.get("usage_permissions") || "").trim();
    try {
      setBusy(true);
      setError("");
      setNotice("");
      let uploaded = 0;
      const failed: string[] = [];
      // Upload sequentially to avoid overloading a local server with large files.
      for (const [index, file] of files.entries()) {
        setUploadProgress(`${index + 1}/${files.length}: ${file.name} · 0%`);
        const upload = new FormData();
        upload.set("file", file);
        upload.set("usage_permissions", permissionNote);
        upload.set("confirm_rights", "true");
        try {
          await apiUpload<Media>("/api/media/upload", token!, upload, (loaded, total) => {
            const percent = total ? Math.floor(loaded / total * 100) : 0;
            setUploadProgress(`${index + 1}/${files.length}: ${file.name} · ${percent}%`);
          });
          uploaded += 1;
        } catch (reason) {
          if (reason instanceof ApiError && reason.code === "duplicate_media") failed.push(`${file.name}: ${t("workspace.media.duplicate")}`);
          else if (reason instanceof ApiError && reason.status === 415) failed.push(`${file.name}: ${t("workspace.media.invalidMedia")}`);
          else if (reason instanceof ApiError && reason.status === 413) failed.push(`${file.name}: ${locale === "vi" ? "Tệp vượt quá giới hạn 10 MB." : "File exceeds the 10 MB upload limit."}`);
          else if (reason instanceof ApiError && reason.status === 503) failed.push(`${file.name}: ${locale === "vi" ? "Chưa cấu hình kho lưu trữ media bền vững trên máy chủ." : "Persistent media storage is not configured on the server."}`);
          else failed.push(`${file.name}: ${apiErrorMessage(reason, locale === "vi" ? "Tải lên thất bại" : "Upload failed")}`);
        }
      }
      if (uploaded) {
        setNotice(locale === "vi" ? `Đã tải lên ${uploaded}/${files.length} tệp.` : `Uploaded ${uploaded}/${files.length} files.`);
        form.reset();
        await loadMedia(1, mediaSearch);
      }
      if (failed.length) setError(failed.join("\n"));
    } catch (reason) {
      setError(apiErrorMessage(reason, t("common.serverError")));
    } finally {
      setBusy(false);
      setUploadProgress("");
    }
  }

  async function saveEditedMedia(file: File, usagePermissions: string) {
    const upload = new FormData();
    upload.set("file", file);
    upload.set("usage_permissions", usagePermissions);
    upload.set("confirm_rights", "true");
    setBusy(true);
    setError("");
    try {
      await request<Media>("/api/media/upload", { method: "POST", body: upload });
      setNotice(locale === "vi" ? "Đã lưu ảnh chỉnh sửa thành một tệp mới." : "Saved the edited image as a new file.");
      setEditingMedia(null);
      await loadMedia(1, mediaSearch);
    } catch (reason) {
      setError(reason instanceof ApiError && reason.code === "duplicate_media"
        ? t("workspace.media.duplicate")
        : reason instanceof ApiError && reason.status === 503
          ? (locale === "vi" ? "Chưa cấu hình kho lưu trữ media bền vững trên máy chủ." : "Persistent media storage is not configured on the server.")
          : apiErrorMessage(reason, t("common.serverError")));
      throw reason;
    } finally {
      setBusy(false);
    }
  }

  async function renameMedia() {
    if (!renamingMedia) return;
    const fileName = renameValue.trim();
    if (!fileName) {
      setError(locale === "vi" ? "Tên tệp không được để trống." : "File name cannot be empty.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await request<Media>(`/api/media/${renamingMedia.id}`, {
        method: "PATCH",
        body: JSON.stringify({ file_name: fileName }),
      });
      setRenamingMedia(null);
      setNotice(locale === "vi" ? "Đã đổi tên tệp." : "File renamed.");
      await loadMedia(mediaPage, mediaSearch);
    } catch (reason) {
      setError(apiErrorMessage(reason, t("common.serverError")));
    } finally {
      setBusy(false);
    }
  }

  async function saveEditor(showNotice = true) {
    const post = selectedPost;
    if (!post || conflicted.current) return;
    if (saving.current) {
      await savePromise.current;
      if (dirty.current && !conflicted.current) await saveEditor(showNotice);
      return;
    }
    if (!dirty.current) return;
    const textarea = document.querySelector<HTMLTextAreaElement>("[name='edited_content']");
    const hashtags = document.querySelector<HTMLInputElement>("[name='hashtags']");
    if (!textarea || !hashtags) return;
    saving.current = true;
    const operation = async () => {
      while (dirty.current && !conflicted.current) {
        const contentSnapshot = textarea.value;
        const hashtagSnapshot = hashtags.value.split(",").map((tag) => tag.trim().replace(/^#/, "")).filter(Boolean);
        const mediaSnapshot = [...selectedMediaRef.current];
        dirty.current = false;
        try {
          const updated = await request<Post>(`/api/posts/${post.id}`, {
            method: "PATCH",
            body: JSON.stringify({
              edited_content: contentSnapshot,
              hashtags: hashtagSnapshot,
              media_asset_ids: mediaSnapshot,
              expected_version: editVersion.current,
            }),
          });
          editVersion.current = updated.edit_version;
          setSelectedPost(updated);
          if (textarea.value !== contentSnapshot ||
              hashtags.value.split(",").map((tag) => tag.trim().replace(/^#/, "")).filter(Boolean).join(",") !== hashtagSnapshot.join(",") ||
              JSON.stringify(selectedMediaRef.current) !== JSON.stringify(mediaSnapshot)) {
            dirty.current = true;
          }
        } catch (reason) {
          dirty.current = false;
          if (reason instanceof ApiError && reason.status === 409) {
            conflicted.current = true;
            setError(t("workspace.editor.conflict"));
          } else {
            setError(apiErrorMessage(reason, t("common.serverError")));
          }
        }
      }
      if (showNotice && !dirty.current && !conflicted.current) setNotice(t("workspace.editor.saved"));
    };
    const pending = operation();
    savePromise.current = pending;
    try {
      await pending;
    } finally {
      saving.current = false;
      savePromise.current = null;
    }
  }

  useEffect(() => {
    if (moduleKey !== "editor" || !selectedPost || !dirty.current) return;
    const timeout = window.setTimeout(() => void saveEditor(false), 900);
    return () => window.clearTimeout(timeout);
  });

  async function approval(post: Post, actionName: string) {
    if (!window.confirm(t("common.confirm"))) return;
    const endpoint = actionName === "approve" ? "approve" : actionName === "reject" ? "reject" : "return-for-editing";
    await action(`/api/approvals/${post.id}/${endpoint}`, "POST", { note: approvalNotes[post.id] ?? "" }, t(`workspace.approvals.${actionName === "approve" ? "approved" : "rejected"}`));
  }

  async function saveBrandProfile(profile: BrandProfile) {
    setBusy(true);
    setError("");
    try {
      const saved = await request<BrandProfile>("/api/brands/me", {
        method: "PUT",
        body: JSON.stringify(profile),
      });
      setBrandProfile(saved);
      setNotice(locale === "vi" ? "Đã lưu hồ sơ thương hiệu." : "Brand Profile saved.");
    } catch (reason) {
      setError(apiErrorMessage(reason, t("common.serverError")));
    } finally {
      setBusy(false);
    }
  }

  function title() {
    return t(`workspace.${moduleKey}.title`);
  }

  if (!ready) return <FullPageLoading locale={locale} />;
  if (!token) return <AuthPanel locale={locale} onAuthenticated={setToken} />;

  return (
    <main className="min-h-screen bg-[#f4f7fb]">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-4">
        <div><div className="mb-2 flex flex-wrap gap-2"><Link href={`/${locale}/dashboard`} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">← {locale === "vi" ? "Quay lại" : "Back"}</Link><Link href={`/${locale}/dashboard`} className="rounded-lg bg-blue-50 px-3 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-100">⌂ {locale === "vi" ? "Trang chủ" : "Home"}</Link></div><h1 className="text-xl font-bold text-slate-900">{title()}</h1></div>
        <div className="flex items-center gap-2">
          <Link href={`/${locale === "vi" ? "en" : "vi"}/${moduleKey}`} className="rounded-lg border border-slate-200 px-3 py-2 text-sm">{locale.toUpperCase()}</Link>
          <button onClick={() => { localStorage.removeItem("content-hunter-token"); setToken(null); window.dispatchEvent(new Event("content-hunter-auth")); }} className="rounded-lg border border-slate-200 px-3 py-2 text-sm">{t("common.logout")}</button>
        </div>
      </header>
      <div className="mx-auto max-w-7xl space-y-5 p-4 md:p-7">
        {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-red-50 p-3 text-sm text-red-700"><span>{error}</span><button type="button" disabled={busy} aria-busy={busy} onClick={() => void refresh()} className="rounded border border-red-300 px-3 py-1.5 font-medium">{t("common.retry")}</button></div>}
        {notice && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{notice}</p>}
        {busy && <p aria-live="polite" className="flex items-center gap-2 text-xs text-slate-500"><span className="ch-spinner h-3.5 w-3.5 rounded-full border-2 border-slate-400 border-r-transparent" />{t("common.loadingData")}</p>}

        {moduleKey === "brand" && <BrandProfilePanel profile={brandProfile} ready={brandReady} busy={busy} locale={locale} onSave={saveBrandProfile} />}

        {moduleKey === "sources" && (
          <SourcesPanel
            sources={sources}
            loading={busy && !sources.length}
            busy={busy}
            locale={locale}
            onSubmit={submitSource}
            onAction={action}
            t={t}
          />
        )}

        {moduleKey === "content" && (
          <>
            {analytics && <section aria-label={t("workspace.content.analyticsTitle")} className="grid gap-4 rounded-xl border border-slate-200 bg-white p-4 md:grid-cols-3">
              <div className="md:col-span-3"><h2 className="font-semibold text-slate-900">{t("workspace.content.analyticsTitle")}</h2><p className="mt-1 text-xs text-slate-500">{t("workspace.content.analyticsBasis")}</p></div>
              <div className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">{t("workspace.content.apiPosts")}</p><p className="mt-1 text-2xl font-semibold">{analytics.posts}</p><p className="text-xs text-slate-500">{t("workspace.content.lastDays", { days: analytics.period_days })}</p></div>
              <div className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">{t("workspace.content.measuredPosts")}</p><p className="mt-1 text-2xl font-semibold">{analytics.engagement.posts_with_metrics}</p><p className="text-xs text-slate-500">{analytics.engagement.totals ? `${t("workspace.content.reactions")}: ${analytics.engagement.totals.reactions} · ${t("workspace.content.comments")}: ${analytics.engagement.totals.comments} · ${t("workspace.content.shares")}: ${analytics.engagement.totals.shares}` : t("workspace.content.metricsUnavailable")}</p></div>
              <div className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">{t("workspace.content.avgPostsPerDay")}</p><p className="mt-1 text-2xl font-semibold">{analytics.daily_frequency.length ? (analytics.posts / analytics.period_days).toFixed(1) : "0.0"}</p><p className="text-xs text-slate-500">{t("workspace.content.dailyFrequency")}</p></div>
              <div><p className="mb-2 text-xs font-semibold uppercase text-slate-500">{t("workspace.content.topKeywords")}</p><div className="flex flex-wrap gap-2">{analytics.keywords.slice(0, 6).map((item) => <span key={item.term} className="rounded-full bg-blue-50 px-2.5 py-1 text-xs text-blue-800">{item.term} · {item.count}</span>)}{analytics.keywords.length === 0 && <span className="text-xs text-slate-400">—</span>}</div></div>
              <div><p className="mb-2 text-xs font-semibold uppercase text-slate-500">{t("workspace.content.topTopics")}</p><div className="flex flex-wrap gap-2">{analytics.topics.slice(0, 6).map((item) => <span key={item.term} className="rounded-full bg-violet-50 px-2.5 py-1 text-xs text-violet-800">{item.term} · {item.count}</span>)}{analytics.topics.length === 0 && <span className="text-xs text-slate-400">—</span>}</div></div>
              <div><p className="mb-2 text-xs font-semibold uppercase text-slate-500">{t("workspace.content.topHashtags")}</p><div className="flex flex-wrap gap-2">{analytics.hashtags.slice(0, 6).map((item) => <span key={item.term} className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs text-emerald-800">#{item.term} · {item.count}</span>)}{analytics.hashtags.length === 0 && <span className="text-xs text-slate-400">—</span>}</div></div>
            </section>}
            <section className="rounded-xl border border-slate-200 bg-white p-4">
              <form onSubmit={(event) => { event.preventDefault(); void loadPosts(1); }} className="grid gap-3 md:grid-cols-3 lg:grid-cols-6">
                <input name="content-search" defaultValue={initialSearch} placeholder={t("workspace.content.search")} className="rounded-lg border p-2 text-sm" />
                <select name="content-source" className="rounded-lg border p-2 text-sm"><option value="">{t("workspace.content.allSources")}</option>{sources.map((source) => <option key={source.id} value={source.id}>{source.name}</option>)}</select>
                <select name="content-status" className="rounded-lg border p-2 text-sm"><option value="">{t("workspace.content.allStatuses")}</option>{["COLLECTED", "PENDING_REVIEW", "EDITING", "APPROVED", "REJECTED", "ARCHIVED"].map((item) => <option key={item} value={item}>{t(`workspace.content.${statusKey(item)}`)}</option>)}</select>
                <input name="content-keyword" placeholder={t("workspace.content.keyword")} className="rounded-lg border p-2 text-sm" />
                <input name="content-from" type="date" aria-label={t("workspace.content.from")} className="rounded-lg border p-2 text-sm" />
                <input name="content-to" type="date" aria-label={t("workspace.content.to")} className="rounded-lg border p-2 text-sm" />
                <select name="content-sort" aria-label={t("workspace.content.sort")} className="rounded-lg border p-2 text-sm">
                  <option value="desc">{t("workspace.content.newest")}</option><option value="asc">{t("workspace.content.oldest")}</option>
                </select>
                <button className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white md:col-span-3 lg:col-span-6">{t("common.search")} · {total}</button>
              </form>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button onClick={() => setView("grid")} className={`rounded border px-3 py-1.5 text-xs ${view === "grid" ? "bg-blue-50 text-blue-700" : ""}`}>{t("workspace.content.grid")}</button>
                <button onClick={() => setView("list")} className={`rounded border px-3 py-1.5 text-xs ${view === "list" ? "bg-blue-50 text-blue-700" : ""}`}>{t("workspace.content.list")}</button>
                <button onClick={() => void action("/api/posts/bulk", "POST", { post_ids: selected, action: "archive" }, t("common.success"))} disabled={!selected.length || busy} aria-busy={busy} className="rounded border px-3 py-1.5 text-xs disabled:opacity-40">{t("workspace.content.archive")} ({selected.length})</button>
                <button onClick={() => void action("/api/posts/bulk", "POST", { post_ids: selected, action: "submit_review" }, t("common.success"))} disabled={!selected.length || busy} aria-busy={busy} className="rounded border px-3 py-1.5 text-xs disabled:opacity-40">{t("workspace.content.submitReview")}</button>
                <button onClick={() => window.confirm(t("common.confirm")) && void action("/api/posts/bulk", "POST", { post_ids: selected, action: "delete" }, t("common.success"))} disabled={!selected.length || busy} aria-busy={busy} className="rounded border px-3 py-1.5 text-xs disabled:opacity-40">{t("workspace.content.delete")}</button>
              </div>
            </section>
            <details className="rounded-xl border border-slate-200 bg-white p-4">
              <summary className="cursor-pointer font-semibold">{t("workspace.content.newPost")}</summary>
              <form onSubmit={importPost} className="mt-4 grid gap-3 md:grid-cols-2">
                <select name="source_id" required className="rounded-lg border p-2.5"><option value="">{t("workspace.content.source")}</option>{sources.map((source) => <option key={source.id} value={source.id}>{source.name}</option>)}</select>
                <input name="external_post_id" placeholder={t("workspace.content.externalIdOptional")} className="rounded-lg border p-2.5" />
                <input name="source_url" type="url" placeholder={t("workspace.content.sourceUrlOptional")} className="rounded-lg border p-2.5" />
                <input name="publication_date" type="datetime-local" aria-label={t("workspace.content.publicationDate")} className="rounded-lg border p-2.5" />
                <textarea name="original_content" required placeholder={t("workspace.content.originalText")} className="min-h-28 rounded-lg border p-2.5 md:col-span-2" />
                <div className="grid gap-2 rounded-lg border border-dashed p-3 md:col-span-2">
                  <p className="text-sm font-medium">{t("workspace.content.optionalMedia")}</p>
                  <input name="import_media" type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm" className="rounded-lg border p-2.5 text-sm" />
                  <input name="import_permission_note" placeholder={t("workspace.media.permissionNote")} className="rounded-lg border p-2.5 text-sm" />
                  <label className="flex items-center gap-2 text-sm"><input name="confirm_import_rights" type="checkbox" />{t("workspace.media.rights")}</label>
                </div>
                <button disabled={busy} aria-busy={busy} className="rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50 md:col-span-2">{t("workspace.content.createPost")}</button>
              </form>
            </details>
            {busy && !posts.length ? <SectionLoading locale={locale} rows={5} /> : posts.length ? <div className={view === "grid" ? "grid gap-4 md:grid-cols-2 xl:grid-cols-3" : "space-y-3"}>
              {posts.map((post) => <PostCard key={post.id} post={post} selected={selected.includes(post.id)} onSelect={() => setSelected((items) => items.includes(post.id) ? items.filter((id) => id !== post.id) : [...items, post.id])} locale={locale} t={t} />)}
            </div> : <EmptyState text={t("workspace.content.noContent")} />}
            <Pagination page={page} pages={pages} onPage={(value) => void loadPosts(value)} t={t} />
          </>
        )}

        {moduleKey === "media" && (
          <>
            <section className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="mb-3 text-sm text-slate-600">{t("workspace.media.storage")}: {(storageUsage / 1024 / 1024).toFixed(2)} MB</p>
              <form onSubmit={uploadImage} onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
                event.preventDefault();
                const input = event.currentTarget.querySelector<HTMLInputElement>('input[name="files"]');
                if (input && event.dataTransfer.files.length) {
                  input.files = event.dataTransfer.files;
                  input.dispatchEvent(new Event("change", { bubbles: true }));
                }
              }} className="grid gap-3 md:grid-cols-2">
                <input name="files" type="file" multiple accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm" required className="rounded-lg border p-2.5" />
                <input name="usage_permissions" required placeholder={t("workspace.media.permissionNote")} className="rounded-lg border p-2.5" />
                <label className="flex items-center gap-2 text-sm md:col-span-2"><input name="confirm_rights" type="checkbox" required />{t("workspace.media.rights")}</label>
                {uploadProgress && <p role="status" className="text-sm text-blue-700 md:col-span-2">{uploadProgress}</p>}
                <button disabled={busy} aria-busy={busy} className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50 md:col-span-2">{busy ? t("common.loading") : t("workspace.media.upload")}</button>
              </form>
            </section>
            <section className="flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-white p-3">
              <input value={mediaSearch} onChange={(event) => setMediaSearch(event.target.value)} placeholder={locale === "vi" ? "Tìm tệp" : "Search files"} className="min-w-48 flex-1 rounded-lg border p-2 text-sm" />
              <select value={mediaFilter} onChange={(event) => setMediaFilter(event.target.value)} className="rounded-lg border p-2 text-sm"><option value="all">{locale === "vi" ? "Tất cả tệp" : "All files"}</option><option value="image">{locale === "vi" ? "Hình ảnh" : "Images"}</option><option value="video">{locale === "vi" ? "Video" : "Videos"}</option></select>
              <select value={mediaSort} onChange={(event) => setMediaSort(event.target.value)} aria-label={locale === "vi" ? "Sắp xếp thư viện" : "Sort media library"} className="rounded-lg border p-2 text-sm"><option value="newest">{locale === "vi" ? "Mới nhất" : "Newest"}</option><option value="oldest">{locale === "vi" ? "Cũ nhất" : "Oldest"}</option><option value="name">{locale === "vi" ? "Tên tệp" : "File name"}</option></select>
              <div className="flex rounded-lg border p-1" role="group" aria-label={locale === "vi" ? "Kiểu hiển thị" : "Display mode"}>
                <button type="button" aria-pressed={view === "grid"} onClick={() => setView("grid")} className={`rounded px-2 py-1 text-xs ${view === "grid" ? "bg-slate-900 text-white" : ""}`}>{locale === "vi" ? "Lưới" : "Grid"}</button>
                <button type="button" aria-pressed={view === "list"} onClick={() => setView("list")} className={`rounded px-2 py-1 text-xs ${view === "list" ? "bg-slate-900 text-white" : ""}`}>{locale === "vi" ? "Danh sách" : "List"}</button>
              </div>
              <button disabled={!mediaSelection.length || busy} aria-busy={busy} onClick={async () => {
                const removable = media.filter((asset) => mediaSelection.includes(asset.id) && !asset.post_id);
                if (!removable.length || !window.confirm(t("common.confirm"))) return;
                setBusy(true);
                try {
                  for (const asset of removable) await request(`/api/media/${asset.id}`, { method: "DELETE" });
                  setMediaSelection([]);
                  setNotice(locale === "vi" ? `Đã xóa ${removable.length} tệp.` : `Deleted ${removable.length} files.`);
                  await loadMedia(mediaPage, mediaSearch);
                } catch (reason) { setError(apiErrorMessage(reason, t("common.serverError"))); await loadMedia(); }
                finally { setBusy(false); }
              }} className="rounded border px-3 py-2 text-xs text-red-700 disabled:opacity-40">{locale === "vi" ? "Xóa mục đã chọn" : "Delete selected"} ({mediaSelection.length})</button>
            </section>
            {busy && !visibleMedia.length ? <SectionLoading locale={locale} rows={5} /> : visibleMedia.length ? <div className={view === "grid" ? "grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" : "space-y-3"}>
              {visibleMedia.map((asset) => <article key={asset.id} className={`overflow-hidden rounded-xl border border-slate-200 bg-white ${view === "list" ? "flex flex-col sm:flex-row" : ""}`}>
                <div className={`relative ${view === "grid" ? "aspect-square" : "h-48 sm:h-36 sm:w-56 sm:shrink-0"}`}><label className="absolute left-2 top-2 z-10 rounded bg-white/90 p-1"><input type="checkbox" checked={mediaSelection.includes(asset.id)} onChange={() => setMediaSelection((current) => current.includes(asset.id) ? current.filter((id) => id !== asset.id) : [...current, asset.id])} aria-label={`${locale === "vi" ? "Chọn" : "Select"} ${asset.file_name}`} /></label>{asset.mime_type.startsWith("video/") ? <VideoMediaTile asset={asset} onOpen={() => setPreviewMedia(asset)} locale={locale} /> : <button type="button" onClick={() => setPreviewMedia(asset)} className="absolute inset-0 h-full w-full"><AuthenticatedImage token={token} path={asset.thumbnail_url} alt={asset.file_name} /></button>}</div>
                <div className={`min-w-0 space-y-2 p-3 ${view === "list" ? "flex-1" : ""}`}><div><p className="truncate text-sm font-medium">{asset.file_name}</p><p className="text-xs text-slate-500">{asset.width && asset.height ? `${asset.width} × ${asset.height} · ` : ""}{(asset.size_bytes / 1024 / 1024).toFixed(2)} MB · {new Date(asset.created_at).toLocaleDateString(locale)}</p></div><p className="line-clamp-2 text-xs text-slate-500">{asset.usage_permissions}</p>
                  <p className={`text-xs font-medium ${asset.permission_status === "PERMITTED" ? "text-emerald-700" : asset.permission_status === "UNVERIFIED" ? "text-amber-700" : "text-red-700"}`}>{locale === "vi" ? "Quyền ảnh" : "Image rights"}: {asset.permission_status} · {asset.rights_basis ?? (locale === "vi" ? "Chưa ghi nhận căn cứ" : "No basis recorded")}</p>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => setRightsMedia(asset)} className="rounded border px-2 py-1 text-xs">{locale === "vi" ? "Cập nhật quyền" : "Update rights"}</button>
                    {!asset.mime_type.startsWith("video/") && <button type="button" onClick={() => setEditingMedia(asset)} className="rounded border px-2 py-1 text-xs">{locale === "vi" ? "Chỉnh ảnh" : "Edit image"}</button>}
                    <button type="button" onClick={() => { setRenamingMedia(asset); setRenameValue(asset.file_name); setError(""); }} className="rounded border px-2 py-1 text-xs">{locale === "vi" ? "Đổi tên" : "Rename"}</button>
                    <button type="button" disabled={Boolean(asset.post_id) || busy} aria-busy={busy} onClick={() => window.confirm(t("common.confirm")) && void action(`/api/media/${asset.id}`, "DELETE")} className="rounded border px-2 py-1 text-xs disabled:opacity-40">{t("workspace.media.delete")}</button>
                  </div>
                </div>
              </article>)}
            </div> : <EmptyState text={media.length ? (locale === "vi" ? "Không có tệp phù hợp với bộ lọc." : "No files match these filters.") : t("workspace.media.noMedia")} />}
            <Pagination page={mediaPage} pages={mediaPages} onPage={(value) => void loadMedia(value, mediaSearch)} t={t} />
            {previewMedia && <div role="dialog" aria-modal="true" aria-label={previewMedia.file_name} onClick={() => setPreviewMedia(null)} className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-5"><button className="absolute right-5 top-5 rounded bg-white px-3 py-2 text-sm">{locale === "vi" ? "Đóng" : "Close"}</button><div onClick={(event) => event.stopPropagation()} className="h-[75vh] w-[85vw] max-w-5xl rounded bg-black">{previewMedia.mime_type.startsWith("video/") ? <AuthenticatedVideo token={token} path={previewMedia.file_url} /> : <AuthenticatedImage token={token} path={previewMedia.file_url} alt={previewMedia.file_name} />}</div></div>}
            {editingMedia && <MediaImageEditor asset={editingMedia} token={token} locale={locale} onClose={() => setEditingMedia(null)} onSave={saveEditedMedia} />}
            {renamingMedia && <div role="dialog" aria-modal="true" aria-label={locale === "vi" ? "Đổi tên tệp" : "Rename file"} onClick={() => setRenamingMedia(null)} className="fixed inset-0 z-[60] grid place-items-center bg-slate-950/60 p-4"><form onSubmit={(event) => { event.preventDefault(); void renameMedia(); }} onClick={(event) => event.stopPropagation()} className="w-full max-w-md space-y-4 rounded-xl bg-white p-5 shadow-xl"><h2 className="font-semibold">{locale === "vi" ? "Đổi tên tệp" : "Rename file"}</h2><input autoFocus value={renameValue} onChange={(event) => setRenameValue(event.target.value)} maxLength={255} required className="w-full rounded-lg border p-2.5" /><div className="flex justify-end gap-2"><button type="button" onClick={() => setRenamingMedia(null)} className="rounded border px-3 py-2 text-sm">{t("common.cancel")}</button><button disabled={busy} className="rounded bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{t("common.save")}</button></div></form></div>}
            {rightsMedia && <RightsEditor asset={rightsMedia} locale={locale} busy={busy} onClose={() => setRightsMedia(null)} onSave={async (payload) => {
              setBusy(true); setError("");
              try {
                await request(`/api/media/${rightsMedia.id}`, { method: "PATCH", body: JSON.stringify(payload) });
                setRightsMedia(null); setNotice(locale === "vi" ? "Đã cập nhật thông tin quyền ảnh." : "Image rights updated.");
                await loadMedia(mediaPage, mediaSearch);
              } catch (reason) { setError(apiErrorMessage(reason, t("common.serverError"))); }
              finally { setBusy(false); }
            }} />}
          </>
        )}

        {moduleKey === "editor" && (
          busy && !posts.length ? <SectionLoading locale={locale} rows={5} /> : <EditorPanel
            posts={posts}
            media={media}
            token={token}
            selectedPost={selectedPost}
            selectedMedia={selectedMedia}
            onSelect={async (post) => {
              await saveEditor(false);
              if (!conflicted.current) selectPost(post);
            }}
            onSelectedMedia={changeSelectedMedia}
            onDirty={() => { dirty.current = true; setEditorRevision((value) => value + 1); }}
            onSave={() => saveEditor(true)}
            onSubmitReview={async () => {
              if (!selectedPost) return;
              await saveEditor(false);
              if (conflicted.current) return;
              await action(`/api/posts/${selectedPost.id}/submit-review`, "POST", undefined, t("common.success"));
            }}
            onRewrite={(postId, goal, confirmed) => request<RewriteDraft>(`/api/posts/${postId}/rewrite`, {
              method: "POST", body: JSON.stringify({ goal, confirm_external_processing: confirmed }),
            })}
          />
        )}

        {moduleKey === "approvals" && (
          busy && !posts.length ? <SectionLoading locale={locale} rows={5} /> : posts.length ? <div className="space-y-4">{posts.map((post) => <article key={post.id} className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><strong>{post.source_name}</strong><span className="text-xs text-slate-500">{new Date(post.collected_at).toLocaleString(locale)}</span></div>
            <p className="whitespace-pre-wrap text-sm text-slate-700">{post.edited_content ?? post.original_content}</p>
            <p className="mt-3 text-xs text-slate-500">{t("workspace.editor.original")}: {post.original_content}</p>
            <textarea value={approvalNotes[post.id] ?? ""} onChange={(event) => setApprovalNotes((items) => ({ ...items, [post.id]: event.target.value }))} placeholder={t("workspace.approvals.note")} className="mt-4 w-full rounded-lg border p-2.5 text-sm" />
            <div className="mt-3 flex flex-wrap gap-2">
              <button disabled={busy} aria-busy={busy} onClick={() => void approval(post, "approve")} className="rounded-lg bg-emerald-600 px-3 py-2 text-sm text-white disabled:opacity-50">{t("workspace.approvals.approve")}</button>
              <button disabled={busy} aria-busy={busy} onClick={() => void approval(post, "reject")} className="rounded-lg bg-red-600 px-3 py-2 text-sm text-white disabled:opacity-50">{t("workspace.approvals.reject")}</button>
              <button disabled={busy} aria-busy={busy} onClick={() => void approval(post, "return")} className="rounded-lg border px-3 py-2 text-sm disabled:opacity-50">{t("workspace.approvals.return")}</button>
              <button onClick={async () => {
                try {
                  const history = await request<Array<{ decision: string; note: string | null; user_name: string; created_at: string }>>(`/api/approvals/${post.id}/history`);
                  setApprovalHistory((items) => ({ ...items, [post.id]: history }));
                } catch (reason) { setError(apiErrorMessage(reason, t("common.serverError"))); }
              }} className="rounded-lg border px-3 py-2 text-sm">{t("workspace.approvals.history")}</button>
            </div>
            {(approvalHistory[post.id] ?? []).map((entry, index) => <p key={`${entry.created_at}-${index}`} className="mt-2 text-xs text-slate-500">{entry.user_name} · {entry.decision} · {new Date(entry.created_at).toLocaleString(locale)} {entry.note}</p>)}
          </article>)}</div> : <EmptyState text={t("workspace.approvals.noApprovals")} />
        )}
      </div>
    </main>
  );
}

function RightsEditor({ asset, locale, busy, onClose, onSave }: {
  asset: Media; locale: string; busy: boolean; onClose: () => void;
  onSave: (payload: { permission_status: string; rights_basis?: string; rights_holder?: string; rights_evidence_url?: string; usage_permissions: string; confirm_rights: boolean }) => void;
}) {
  const vi = locale === "vi";
  const [status, setStatus] = useState(asset.permission_status);
  const [confirmed, setConfirmed] = useState(false);
  return <div role="dialog" aria-modal="true" aria-label={vi ? "Cập nhật quyền hình ảnh" : "Update image rights"} onClick={onClose} className="fixed inset-0 z-[70] grid place-items-center bg-slate-950/60 p-4">
    <form onSubmit={(event) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      const evidence = String(form.get("rights_evidence_url") ?? "").trim();
      onSave({ permission_status: status, rights_basis: String(form.get("rights_basis")), rights_holder: String(form.get("rights_holder") ?? ""), ...(evidence ? { rights_evidence_url: evidence } : {}), usage_permissions: String(form.get("usage_permissions")), confirm_rights: confirmed });
    }} onClick={(event) => event.stopPropagation()} className="w-full max-w-lg space-y-4 rounded-xl bg-white p-5 shadow-xl">
      <h2 className="font-semibold">{vi ? "Quyền sử dụng hình ảnh" : "Image usage rights"} · {asset.file_name}</h2>
      <label className="block text-sm">{vi ? "Trạng thái" : "Status"}<select value={status} onChange={(event) => setStatus(event.target.value)} className="mt-1 w-full rounded-lg border p-2.5"><option value="UNVERIFIED">UNVERIFIED</option><option value="PERMITTED">PERMITTED</option><option value="NOT_PERMITTED">NOT_PERMITTED</option></select></label>
      <label className="block text-sm">{vi ? "Căn cứ quyền" : "Rights basis"}<select name="rights_basis" defaultValue={asset.rights_basis ?? "USER_UPLOAD"} className="mt-1 w-full rounded-lg border p-2.5"><option value="USER_UPLOAD">{vi ? "Ảnh người dùng tải lên" : "User upload"}</option><option value="LICENSED">{vi ? "Được cấp phép" : "Licensed"}</option><option value="OWNER_PERMISSION">{vi ? "Chủ sở hữu cho phép" : "Owner permission"}</option><option value="AI_GENERATED">{vi ? "Ảnh tự tạo" : "AI generated"}</option></select></label>
      <label className="block text-sm">{vi ? "Chủ sở hữu" : "Rights holder"}<input name="rights_holder" defaultValue={asset.rights_holder ?? ""} maxLength={255} className="mt-1 w-full rounded-lg border p-2.5" /></label>
      <label className="block text-sm">{vi ? "Liên kết bằng chứng (HTTPS)" : "Evidence link (HTTPS)"}<input name="rights_evidence_url" type="url" defaultValue={asset.rights_evidence_url ?? ""} className="mt-1 w-full rounded-lg border p-2.5" /></label>
      <label className="block text-sm">{vi ? "Ghi chú quyền sử dụng" : "Rights notes"}<textarea name="usage_permissions" required defaultValue={asset.usage_permissions} maxLength={2000} className="mt-1 min-h-20 w-full rounded-lg border p-2.5" /></label>
      {status === "PERMITTED" && <label className="flex items-start gap-2 text-sm"><input type="checkbox" required checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} className="mt-1" />{vi ? "Tôi xác nhận căn cứ và thông tin quyền sử dụng này là chính xác." : "I confirm this rights basis and usage information is accurate."}</label>}
      <div className="flex justify-end gap-2"><button type="button" onClick={onClose} className="rounded border px-3 py-2 text-sm">{vi ? "Hủy" : "Cancel"}</button><button disabled={busy} aria-busy={busy} className="rounded bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{vi ? "Lưu quyền ảnh" : "Save rights"}</button></div>
    </form>
  </div>;
}

function BrandProfilePanel({ profile, ready, busy, locale, onSave }: {
  profile: BrandProfile | null; ready: boolean; busy: boolean; locale: string; onSave: (profile: BrandProfile) => void;
}) {
  const vi = locale === "vi";
  const blank: BrandProfile = {
    brand_name: "", business_description: "", industry: "", products_services: [], target_audience: "",
    voice_tone: "", content_style: "", preferred_keywords: [], prohibited_keywords: [], key_messages: [],
    default_cta: "", contact_info: {}, content_rules: "", verified_facts: [], language: vi ? "vi" : "en",
  };
  const current = profile ?? blank;
  const listText = (values: string[]) => values.join("\n");
  const list = (value: FormDataEntryValue | null) => String(value ?? "").split("\n").map((item) => item.trim()).filter(Boolean);
  return <form onSubmit={(event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    let contact: Record<string, string>;
    try { contact = JSON.parse(String(form.get("contact_info") || "{}")) as Record<string, string>; }
    catch { event.currentTarget.querySelector<HTMLTextAreaElement>("[name='contact_info']")?.setCustomValidity(vi ? "Thông tin liên hệ phải là JSON hợp lệ." : "Contact information must be valid JSON."); event.currentTarget.reportValidity(); return; }
    const text = (name: string) => String(form.get(name) ?? "");
    onSave({
      brand_name: text("brand_name"), business_description: text("business_description"), industry: text("industry"),
      products_services: list(form.get("products_services")), target_audience: text("target_audience"),
      voice_tone: text("voice_tone"), content_style: text("content_style"),
      preferred_keywords: list(form.get("preferred_keywords")), prohibited_keywords: list(form.get("prohibited_keywords")),
      key_messages: list(form.get("key_messages")), default_cta: text("default_cta"), contact_info: contact,
      content_rules: text("content_rules"), verified_facts: list(form.get("verified_facts")), language: text("language") as "vi" | "en",
    });
  }} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
    <p className="text-sm text-slate-600">{vi ? "AI chỉ được dùng dữ kiện đã xác minh trong hồ sơ. Thông tin còn thiếu phải được đánh dấu để bạn xác nhận." : "AI uses verified facts from this profile. Missing details must be flagged for your confirmation."}</p>
    {!ready ? <SectionLoading locale={locale} rows={5} /> : <>
      <label className="block text-sm font-medium">{vi ? "Tên thương hiệu" : "Brand name"}<input name="brand_name" required maxLength={255} defaultValue={current.brand_name} className="mt-1 w-full rounded-lg border p-2.5" /></label>
      <div className="grid gap-3 md:grid-cols-2">
        <Field label={vi ? "Mô tả doanh nghiệp" : "Business description"} name="business_description" value={current.business_description} />
        <Field label={vi ? "Ngành hàng" : "Industry"} name="industry" value={current.industry} />
        <Field label={vi ? "Sản phẩm / dịch vụ (mỗi dòng một mục)" : "Products / services (one per line)"} name="products_services" value={listText(current.products_services)} multiline />
        <Field label={vi ? "Khách hàng mục tiêu" : "Target audience"} name="target_audience" value={current.target_audience} multiline />
        <Field label={vi ? "Giọng văn" : "Voice and tone"} name="voice_tone" value={current.voice_tone} multiline />
        <Field label={vi ? "Phong cách nội dung" : "Content style"} name="content_style" value={current.content_style} multiline />
        <Field label={vi ? "Từ khóa ưu tiên (mỗi dòng một từ)" : "Preferred keywords (one per line)"} name="preferred_keywords" value={listText(current.preferred_keywords)} multiline />
        <Field label={vi ? "Từ khóa cấm (mỗi dòng một từ)" : "Prohibited keywords (one per line)"} name="prohibited_keywords" value={listText(current.prohibited_keywords)} multiline />
        <Field label={vi ? "Thông điệp chính (mỗi dòng một ý)" : "Key messages (one per line)"} name="key_messages" value={listText(current.key_messages)} multiline />
        <Field label={vi ? "Thông tin đã xác minh (mỗi dòng một dữ kiện)" : "Verified facts (one per line)"} name="verified_facts" value={listText(current.verified_facts)} multiline />
        <Field label={vi ? "CTA mặc định" : "Default CTA"} name="default_cta" value={current.default_cta} multiline />
        <Field label={vi ? "Quy định nội dung" : "Content rules"} name="content_rules" value={current.content_rules} multiline />
        <label className="block text-sm font-medium">{vi ? "Thông tin liên hệ (JSON)" : "Contact information (JSON)"}<textarea name="contact_info" defaultValue={JSON.stringify(current.contact_info, null, 2)} onChange={(event) => event.currentTarget.setCustomValidity("")} className="mt-1 min-h-28 w-full rounded-lg border p-2.5 font-mono text-xs" /></label>
        <label className="block text-sm font-medium">{vi ? "Ngôn ngữ" : "Language"}<select name="language" defaultValue={current.language} className="mt-1 w-full rounded-lg border p-2.5"><option value="vi">Tiếng Việt</option><option value="en">English</option></select></label>
      </div>
      <button disabled={busy} aria-busy={busy} className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{vi ? "Lưu hồ sơ thương hiệu" : "Save Brand Profile"}</button>
    </>}
  </form>;
}

function Field({ label, name, value, multiline = false }: { label: string; name: string; value: string; multiline?: boolean }) {
  return <label className="block text-sm font-medium">{label}{multiline
    ? <textarea name={name} defaultValue={value} className="mt-1 min-h-20 w-full rounded-lg border p-2.5" />
    : <input name={name} defaultValue={value} className="mt-1 w-full rounded-lg border p-2.5" />}</label>;
}

function statusKey(status: string) {
  return ({
    COLLECTED: "collected",
    PENDING_REVIEW: "pendingReview",
    EDITING: "editing",
    APPROVED: "approved",
    REJECTED: "rejected",
    ARCHIVED: "archived",
  } as Record<string, string>)[status] ?? status;
}

function EmptyState({ text }: { text: string }) {
  return <div className="rounded-xl border border-dashed border-slate-300 bg-white py-14 text-center text-sm text-slate-500">{text}</div>;
}

function Pagination({ page, pages, onPage, t }: { page: number; pages: number; onPage: (page: number) => void; t: ReturnType<typeof useTranslations> }) {
  return <div className="flex items-center justify-center gap-3 py-2 text-sm">
    <button disabled={page <= 1} onClick={() => onPage(page - 1)} className="rounded border bg-white px-3 py-2 disabled:opacity-40">{t("common.previous")}</button>
    <span>{t("common.page")} {page} {t("common.of")} {pages}</span>
    <button disabled={page >= pages} onClick={() => onPage(page + 1)} className="rounded border bg-white px-3 py-2 disabled:opacity-40">{t("common.next")}</button>
  </div>;
}

function PostCard({ post, selected, onSelect, locale, t }: { post: Post; selected: boolean; onSelect: () => void; locale: string; t: ReturnType<typeof useTranslations> }) {
  return <article className="rounded-xl border border-slate-200 bg-white p-4">
    <div className="mb-3 flex items-start justify-between gap-2">
      <label className="flex items-center gap-2 text-xs text-slate-600"><input type="checkbox" checked={selected} onChange={onSelect} />{t("workspace.content.select")}</label>
      <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs text-blue-700">{t(`workspace.content.${statusKey(post.status)}`)}</span>
    </div>
    <p className="mb-1 text-sm font-semibold text-slate-800">{post.source_name}</p>
    <p className="line-clamp-5 whitespace-pre-wrap text-sm text-slate-600">{post.edited_content ?? post.original_content}</p>
    <p className="mt-3 text-xs text-slate-400">{t("workspace.content.published")}: {new Date(post.original_publication_date).toLocaleString(locale)}</p>
    {post.facebook_metrics && <p className="mt-1 text-xs text-slate-500">{t("workspace.content.engagement")}: {t("workspace.content.reactions")} {post.facebook_metrics.reactions ?? "—"} · {t("workspace.content.comments")} {post.facebook_metrics.comments ?? "—"} · {t("workspace.content.shares")} {post.facebook_metrics.shares ?? "—"}</p>}
    <div className="mt-3 flex flex-wrap gap-2">
      <Link href={`/${locale}/editor?id=${post.id}`} className="rounded border px-3 py-1.5 text-xs text-blue-700">{t("workspace.content.edit")}</Link>
      <a href={post.source_url} target="_blank" rel="noreferrer" className="rounded border px-3 py-1.5 text-xs">{t("workspace.editor.sourceLink")}</a>
    </div>
  </article>;
}

function SourcesPanel({ sources, loading, busy, locale, onSubmit, onAction, t }: {
  sources: Source[];
  loading: boolean;
  busy: boolean;
  locale: string;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onAction: (path: string, method?: string, body?: unknown, message?: string) => Promise<boolean>;
  t: ReturnType<typeof useTranslations>;
}) {
  const [editSource, setEditSource] = useState<Source | null>(null);
  const w = useTranslations("workspace.sources");
  const accessKey = (status: string) => ({
    CONNECTED: "connected",
    PENDING_AUTHORIZATION: "pendingAuthorization",
    PENDING_PPCA: "pendingPpca",
    UNSUPPORTED: "unsupported",
    DISCONNECTED: "disconnected",
    ERROR: "error",
  }[status] ?? "error");
  return <>
    <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">{w("facebookNotice")}</p>
    <form onSubmit={onSubmit} className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 md:grid-cols-2 lg:grid-cols-4">
      {editSource && <input type="hidden" name="source_id" value={editSource.id} />}
      <input key={editSource?.id ?? "new-name"} name="name" required defaultValue={editSource?.name ?? ""} placeholder={w("name")} className="rounded-lg border p-2.5 text-sm" />
      <input key={editSource?.id ?? "new-url"} name="source_url" type="url" required defaultValue={editSource?.source_url ?? ""} placeholder={w("url")} className="rounded-lg border p-2.5 text-sm" />
      <input key={editSource?.id ?? "new-external-id"} name="external_id" defaultValue={editSource?.external_id ?? ""} placeholder={w("externalId")} className="rounded-lg border p-2.5 text-sm" />
      <select key={editSource?.id ?? "new-type"} name="source_type" defaultValue={editSource?.source_type ?? "facebook_page"} className="rounded-lg border p-2.5 text-sm">
        <option value="facebook_page">{w("page")}</option><option value="facebook_group">{w("group")}</option><option value="external">{w("external")}</option>
      </select>
      <select key={editSource?.id ?? "new-method"} name="access_method" defaultValue={editSource?.access_method ?? "meta_graph_api"} className="rounded-lg border p-2.5 text-sm">
        <option value="manual_import">{w("manual")}</option><option value="meta_graph_api">{w("meta")}</option>
      </select>
      <input key={editSource?.id ?? "new-frequency"} name="frequency" type="number" min="30" max="1440" defaultValue={editSource?.collection_frequency_minutes ?? 60} aria-label={w("frequency")} className="rounded-lg border p-2.5 text-sm" />
      <input key={editSource?.id ?? "new-keywords"} name="keywords" defaultValue={editSource?.keywords.join(", ") ?? ""} placeholder={w("keywords")} className="rounded-lg border p-2.5 text-sm" />
      <div className="flex gap-2">
        <button disabled={busy} aria-busy={busy} className="flex-1 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{editSource ? w("edit") : w("create")}</button>
        {editSource && <button type="button" onClick={() => setEditSource(null)} className="rounded-lg border px-3">{t("common.cancel")}</button>}
      </div>
    </form>
    {loading ? <SectionLoading locale={locale} rows={4} /> : sources.length ? <div className="space-y-3">{sources.map((source) => <article key={source.id} className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2"><h2 className="font-semibold">{source.name}</h2><span className={`rounded-full px-2 py-1 text-xs ${source.status === "CONNECTED" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>{w(accessKey(source.status))}</span></div>
          <a href={source.source_url} target="_blank" rel="noreferrer" className="mt-1 block max-w-xl truncate text-xs text-blue-600">{source.source_url}</a>
          <p className="mt-2 text-xs text-slate-500">{w(source.source_type === "facebook_page" ? "page" : source.source_type === "facebook_group" ? "group" : "external")} · {source.collection_frequency_minutes} {w("minutes")} · {source.enabled ? w("enabled") : w("disabled")}</p>
          <p className="mt-1 text-xs text-slate-500">{w("lastCollected")}: {source.last_successful_collection ? new Date(source.last_successful_collection).toLocaleString() : "—"}</p>
          {source.error_message && <p className="mt-1 text-xs text-amber-800">{source.error_message}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setEditSource(source)} className="rounded border px-3 py-1.5 text-xs">{w("edit")}</button>
          <button disabled={busy} aria-busy={busy} onClick={() => void onAction(`/api/sources/${source.id}`, "PATCH", { enabled: !source.enabled })} className="rounded border px-3 py-1.5 text-xs disabled:opacity-50">{source.enabled ? w("disable") : w("enable")}</button>
          <button disabled={busy} aria-busy={busy} onClick={() => void onAction(`/api/sources/${source.id}/scan`, "POST")} className="rounded border px-3 py-1.5 text-xs disabled:opacity-50">{w("scan")}</button>
          <button disabled={busy} aria-busy={busy} onClick={() => window.confirm(t("common.confirm")) && void onAction(`/api/sources/${source.id}`, "DELETE")} className="rounded border px-3 py-1.5 text-xs text-red-600 disabled:opacity-50">{w("delete")}</button>
          <Link href={`/${locale}/sources/${source.id}`} className="rounded border px-3 py-1.5 text-xs">{w("detail")}</Link>
        </div>
      </div>
    </article>)}</div> : <EmptyState text={w("noSources")} />}
  </>;
}

function EditorPanel({ posts, media, token, selectedPost, selectedMedia, onSelect, onSelectedMedia, onDirty, onSave, onSubmitReview, onRewrite }: {
  posts: Post[];
  media: Media[];
  token: string;
  selectedPost: Post | null;
  selectedMedia: string[];
  onSelect: (post: Post) => void;
  onSelectedMedia: (ids: string[]) => void;
  onDirty: () => void;
  onSave: () => void;
  onSubmitReview: () => void;
  onRewrite: (postId: string, goal: string, confirmed: boolean) => Promise<RewriteDraft>;
}) {
  const w = useTranslations("workspace.editor");
  const [preview, setPreview] = useState(false);
  const [goal, setGoal] = useState("");
  const [confirmExternal, setConfirmExternal] = useState(false);
  const [rewrite, setRewrite] = useState<RewriteDraft | null>(null);
  const [rewriteBusy, setRewriteBusy] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [submittingReview, setSubmittingReview] = useState(false);
  const editorActionLock = useRef(false);
  const [rewriteError, setRewriteError] = useState("");
  if (!selectedPost) return <section className="rounded-xl border border-slate-200 bg-white p-5">
    <label className="block text-sm font-medium">{w("choosePost")}<select onChange={(event) => {
      const post = posts.find((item) => item.id === event.target.value);
      if (post) onSelect(post);
    }} className="mt-2 w-full rounded-lg border p-2.5"><option value="">{w("noPost")}</option>    {posts.map((post) => <option key={post.id} value={post.id}>{post.source_name} · {post.original_content.slice(0, 60)}</option>)}</select></label>
  </section>;

  function move(id: string, direction: -1 | 1) {
    const index = selectedMedia.indexOf(id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= selectedMedia.length) return;
    const items = [...selectedMedia];
    [items[index], items[target]] = [items[target], items[index]];
    onSelectedMedia(items);
    onDirty();
  }

  async function saveDraft() {
    if (editorActionLock.current) return;
    editorActionLock.current = true;
    setSavingDraft(true);
    try { await onSave(); }
    finally { editorActionLock.current = false; setSavingDraft(false); }
  }

  async function submitForReview() {
    if (editorActionLock.current) return;
    editorActionLock.current = true;
    setSubmittingReview(true);
    try { await onSubmitReview(); }
    finally { editorActionLock.current = false; setSubmittingReview(false); }
  }

  return <div className="grid items-start gap-5 lg:grid-cols-2">
    <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between"><h2 className="font-semibold">{w("original")}</h2><select value={selectedPost.id} onChange={(event) => {
        const post = posts.find((item) => item.id === event.target.value);
        if (post) onSelect(post);
      }} className="max-w-56 rounded border p-2 text-xs">{posts.map((post) => <option key={post.id} value={post.id}>{post.source_name} · {post.external_post_id}</option>)}</select></div>
      <p className="whitespace-pre-wrap text-sm text-slate-700">{selectedPost.original_content}</p>
      <div className="text-xs text-slate-500">{w("source")}: {selectedPost.source_name} · {selectedPost.external_post_id}<br /><a className="text-blue-600" href={selectedPost.source_url} target="_blank" rel="noreferrer">{w("sourceLink")}</a></div>
      {selectedPost.media.length > 0 && <div className="grid grid-cols-2 gap-2">{selectedPost.media.map((asset) => <div key={asset.id} className="aspect-square overflow-hidden rounded-lg">{asset.mime_type.startsWith("video/") ? <div className="grid h-full place-items-center bg-slate-950 text-white">▶ Video</div> : <AuthenticatedImage token={token} path={asset.thumbnail_url} alt={asset.file_name} />}</div>)}</div>}
    </section>
    <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="font-semibold">{w("edited")}</h2>
      <div className="space-y-2 rounded-lg border border-blue-100 bg-blue-50/60 p-3">
        <label className="block text-sm font-medium">{w("rewriteGoal")}<input value={goal} onChange={(event) => setGoal(event.target.value)} maxLength={500} className="mt-1 w-full rounded-lg border p-2.5" /></label>
        <label className="flex items-start gap-2 text-xs text-slate-700"><input type="checkbox" checked={confirmExternal} onChange={(event) => setConfirmExternal(event.target.checked)} className="mt-0.5" />{w("rewriteConsent")}</label>
        <button type="button" disabled={rewriteBusy || !goal.trim() || !confirmExternal} aria-busy={rewriteBusy} onClick={async () => {
          setRewriteBusy(true); setRewriteError(""); setRewrite(null);
          try { setRewrite(await onRewrite(selectedPost.id, goal, confirmExternal)); }
          catch { setRewriteError(w("rewriteUnavailable")); }
          finally { setRewriteBusy(false); }
        }} className="rounded-lg border border-blue-300 bg-white px-3 py-2 text-sm font-medium text-blue-800 disabled:opacity-50">{rewriteBusy ? w("rewriteLoading") : w("rewrite")}</button>
        {rewriteError && <p role="alert" className="text-sm text-red-700">{rewriteError}</p>}
        {rewrite && <div className="space-y-2 rounded-lg bg-white p-3 text-sm">
          <p className="font-semibold">{rewrite.title}</p><p className="whitespace-pre-wrap">{rewrite.body}</p>
          {rewrite.cta && <p><strong>CTA:</strong> {rewrite.cta}</p>}{rewrite.hashtags.length > 0 && <p>#{rewrite.hashtags.join(" #")}</p>}
          {rewrite.image_suggestion && <p><strong>{w("imageSuggestion")}:</strong> {rewrite.image_suggestion}</p>}
          {rewrite.warnings.length > 0 && <p className="text-amber-800">{w("warnings")}: {rewrite.warnings.join("; ")}</p>}
          {rewrite.missing_information.length > 0 && <p className="text-amber-800">{w("missingInformation")}: {rewrite.missing_information.join("; ")}</p>}
          {rewrite.facts_to_confirm.length > 0 && <p className="text-amber-800">{w("factsToConfirm")}: {rewrite.facts_to_confirm.join("; ")}</p>}
          <button type="button" onClick={() => {
            const textarea = document.querySelector<HTMLTextAreaElement>("[name='edited_content']");
            const hashtags = document.querySelector<HTMLInputElement>("[name='hashtags']");
            if (textarea) textarea.value = [rewrite.body, rewrite.cta].filter(Boolean).join("\n\n");
            if (hashtags) hashtags.value = rewrite.hashtags.join(", ");
            setRewrite(null); onDirty();
          }} className="rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white">{w("applyRewrite")}</button>
        </div>}
      </div>
      <textarea key={selectedPost.id} name="edited_content" defaultValue={selectedPost.edited_content ?? selectedPost.original_content} onChange={onDirty} className="min-h-56 w-full rounded-lg border p-3 text-sm leading-6" />
      <input key={`${selectedPost.id}-hashtags`} name="hashtags" defaultValue={selectedPost.hashtags.join(", ")} onChange={onDirty} placeholder={w("hashtags")} className="w-full rounded-lg border p-2.5 text-sm" />
      <div>
        <p className="mb-2 text-sm font-medium">{w("images")}</p>
        <div className="grid max-h-60 grid-cols-3 gap-2 overflow-auto sm:grid-cols-4">
          {media.map((asset) => {
            const checked = selectedMedia.includes(asset.id);
            return <label key={asset.id} className={`relative aspect-square cursor-pointer overflow-hidden rounded-lg border-2 ${checked ? "border-blue-600" : "border-transparent"}`}>
              {asset.mime_type.startsWith("video/") ? <div className="grid h-full place-items-center bg-slate-950 text-white">▶ Video</div> : <AuthenticatedImage token={token} path={asset.thumbnail_url} alt={asset.file_name} />}
              <input type="checkbox" checked={checked} onChange={() => {
                onSelectedMedia(checked ? selectedMedia.filter((id) => id !== asset.id) : [...selectedMedia, asset.id]);
                onDirty();
              }} className="absolute left-2 top-2" />
            </label>;
          })}
        </div>
        <div className="mt-2 flex flex-wrap gap-2">{selectedMedia.map((id) => <span key={id} className="flex items-center gap-1 rounded bg-slate-100 px-2 py-1 text-xs">{media.find((asset) => asset.id === id)?.file_name}<button onClick={() => move(id, -1)} aria-label={w("moveEarlier")}>↑</button><button onClick={() => move(id, 1)} aria-label={w("moveLater")}>↓</button></span>)}</div>
      </div>
      {preview && <div className="rounded-lg border bg-slate-50 p-3 text-sm"><p className="whitespace-pre-wrap">{(document.querySelector<HTMLTextAreaElement>("[name='edited_content']")?.value ?? selectedPost.original_content)}</p><p className="mt-2 text-blue-700">{document.querySelector<HTMLInputElement>("[name='hashtags']")?.value}</p></div>}
      <div className="flex flex-wrap gap-2">
        <button disabled={savingDraft || submittingReview} aria-busy={savingDraft} onClick={() => void saveDraft()} className="rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{savingDraft ? w("saving") : w("saveDraft")}</button>
        <button onClick={() => setPreview(!preview)} className="rounded-lg border px-4 py-2.5 text-sm">{w("preview")}</button>
        <button disabled={savingDraft || submittingReview} aria-busy={submittingReview} onClick={() => void submitForReview()} className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{submittingReview ? w("submittingReview") : w("submitReview")}</button>
      </div>
    </section>
  </div>;
}
