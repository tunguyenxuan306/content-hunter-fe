"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";

export default function PasswordRecoveryForm({ locale, token = "" }: { locale: string; token?: string }) {
  const vi = locale === "vi";
  const [recoveryToken, setRecoveryToken] = useState(token);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const submittingRef = useRef(false);
  const completing = Boolean(recoveryToken);

  useEffect(() => {
    if (token || typeof window === "undefined") return;
    const hash = window.location.hash.replace(/^#/, "");
    const fragmentToken = new URLSearchParams(hash).get("token");
    if (fragmentToken) setRecoveryToken(fragmentToken);
  }, [token]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current) return;
    submittingRef.current = true;
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await apiFetch(completing ? "/api/auth/password-recovery/complete" : "/api/auth/password-recovery", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(completing
          ? { token: recoveryToken, new_password: String(form.get("new_password") ?? "") }
          : { email: String(form.get("email") ?? "") }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        const detail = body?.error?.message;
        throw new Error(typeof detail === "string" ? detail : (vi ? "Không thể hoàn tất yêu cầu." : "The request could not be completed."));
      }
      setMessage(completing
        ? (vi ? "Mật khẩu đã được đổi. Hãy đăng nhập lại trên các thiết bị." : "Password updated. Sign in again on your devices.")
        : (vi ? "Đã nhận yêu cầu. Nếu email thuộc tài khoản đang hoạt động và gửi thư thành công, hướng dẫn sẽ đến qua email." : "Request received. If this email belongs to an active account and delivery succeeds, instructions will arrive by email."));
      formElement.reset();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Request failed");
    } finally {
      submittingRef.current = false;
      setBusy(false);
    }
  }

  return <main className="grid min-h-screen place-items-center bg-[#f4f7fb] p-5">
    <form onSubmit={submit} className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
      <div><h1 className="text-xl font-bold text-slate-900">{completing ? (vi ? "Đặt mật khẩu mới" : "Set a new password") : (vi ? "Khôi phục mật khẩu" : "Password recovery")}</h1><p className="mt-1 text-sm text-slate-500">{vi ? "Liên kết chỉ dùng một lần và hết hạn sau 30 phút." : "The link is single-use and expires after 30 minutes."}</p></div>
      {completing
        ? <label className="block text-sm">{vi ? "Mật khẩu mới" : "New password"}<input name="new_password" type="password" minLength={12} maxLength={128} autoComplete="new-password" required className="mt-1 w-full rounded-lg border p-2.5" /></label>
        : <label className="block text-sm">Email<input name="email" type="email" autoComplete="email" required className="mt-1 w-full rounded-lg border p-2.5" /></label>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {message && <p role="status" className="text-sm text-emerald-700">{message}</p>}
      <button disabled={busy} aria-busy={busy} className="w-full rounded-lg bg-blue-700 px-4 py-2.5 font-semibold text-white disabled:opacity-50">{busy ? (vi ? "Đang gửi…" : "Submitting…") : (completing ? (vi ? "Đổi mật khẩu" : "Change password") : (vi ? "Gửi hướng dẫn" : "Send instructions"))}</button>
      <Link className="block text-center text-sm text-blue-700 underline" href={`/${locale}/dashboard`}>{vi ? "Quay lại đăng nhập" : "Back to sign in"}</Link>
    </form>
  </main>;
}
