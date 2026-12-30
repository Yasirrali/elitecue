"use client";

import { FormEvent, useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { primaryButton, textLink } from "@/components/site-ui";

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
    <>
      <form onSubmit={submit} className="mt-7 grid gap-4">
        <label className="grid gap-2 text-sm font-semibold">
          Email address
          <input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className="booking-input" />
        </label>
        <label className="grid gap-2 text-sm font-semibold">
          Password
          <input required type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} className="booking-input" />
        </label>
        {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">{error}</p>}
        {message && <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">{message}</p>}
        <button type="submit" disabled={busy} className={primaryButton}>
          {busy ? "Please wait…" : "Sign in"}
        </button>
      </form>
      <div className="mt-7 border-t border-[#17201b]/10 pt-5 text-sm">
        <p className="leading-6 text-muted">First-time owner, or forgot the owner password? Get a one-time link to choose a new one. It only goes to the club owner’s email.</p>
        <button type="button" disabled={busy} onClick={requestOwnerSetup} className={`tap mt-3 disabled:opacity-50 ${textLink}`}>
          Send owner setup link
        </button>
      </div>
    </>
  );
}
