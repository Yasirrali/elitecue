"use client";

import { FormEvent, useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";

function safeNextPath(value: string | null) {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/login")) {
    return "/admin/dashboard";
  }
  return value;
}

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = safeNextPath(searchParams.get("next"));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await signIn("credentials", {
        email,
        password,
        redirect: false,
        callbackUrl: nextPath,
      });
      if (!result?.ok) {
        setError("Email or password is incorrect, or this account does not have admin access.");
        return;
      }
      router.replace(nextPath);
      router.refresh();
    } catch (caught) {
      console.error("Admin sign-in failed", caught);
      setError("Unable to sign in right now. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function requestOwnerSetup() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/auth/owner-invitation", { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Unable to send owner setup link.");
      setMessage(data.message);
    } catch (caught) {
      console.error("Owner setup link request failed", caught);
      setError(caught instanceof Error ? caught.message : "Unable to send owner setup link.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-[#eef4ef] px-5 py-12">
      <section className="w-full max-w-md rounded-3xl border border-[#17201b]/10 bg-white p-7 shadow-xl sm:p-9">
        <p className="text-xs font-black uppercase tracking-[.2em] text-[#16884b]">Elite Break · Admin</p>
        <h1 className="mt-3 text-3xl font-black tracking-tight text-[#111c16]">Sign in</h1>
        <p className="mt-2 text-sm leading-6 text-[#748178]">Use your owner or invited staff account to access club management.</p>
        <form onSubmit={submit} className="mt-7 grid gap-4">
          <label className="grid gap-2 text-xs font-bold text-[#31443a]">
            Email address
            <input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className="w-full min-w-0 rounded-xl border border-[#dfe8e0] px-4 py-3 text-sm font-medium outline-none focus:border-[#27ad5e]" />
          </label>
          <label className="grid gap-2 text-xs font-bold text-[#31443a]">
            Password
            <input required type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} className="w-full min-w-0 rounded-xl border border-[#dfe8e0] px-4 py-3 text-sm font-medium outline-none focus:border-[#27ad5e]" />
          </label>
          {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
          {message && <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{message}</p>}
          <button type="submit" disabled={busy} className="rounded-xl bg-[#17442c] px-5 py-3 text-sm font-extrabold text-white disabled:opacity-50">
            {busy ? "Please wait…" : "Sign in"}
          </button>
        </form>
        <div className="mt-7 border-t border-[#e8eee9] pt-5">
          <p className="text-xs leading-5 text-[#748178]">First-time owner? A one-time setup link can only be sent to the owner email configured on the server.</p>
          <button type="button" disabled={busy} onClick={requestOwnerSetup} className="tap mt-3 text-sm font-bold text-[#16884b] underline-offset-4 hover:underline disabled:opacity-50">
            Send owner setup link
          </button>
        </div>
      </section>
    </main>
  );
}
