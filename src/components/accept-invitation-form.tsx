"use client";

import { FormEvent, useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { primaryButton } from "@/components/site-ui";

export function AcceptInvitationForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/invitations/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, name, phone, password }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Invitation could not be accepted.");

      const result = await signIn("credentials", {
        email: data.email,
        password,
        redirect: false,
        callbackUrl: "/admin/dashboard",
      });
      if (!result?.ok) throw new Error("Account created, but automatic sign-in failed. Sign in with your new password.");
      router.replace("/admin/dashboard");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Invitation could not be accepted.");
    } finally {
      setBusy(false);
    }
  }

  if (!token) return <p role="alert" className="mt-6 rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">This link is incomplete. Open it again from your invitation email.</p>;

  return (
    <form onSubmit={submit} className="mt-7 grid gap-4">
      <label className="grid gap-2 text-sm font-semibold">
        Full name
        <input required minLength={2} maxLength={100} autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} className="booking-input" />
      </label>
      <label className="grid gap-2 text-sm font-semibold">
        Phone number
        <input required type="tel" minLength={7} maxLength={30} autoComplete="tel" value={phone} onChange={(event) => setPhone(event.target.value)} className="booking-input" />
      </label>
      <label className="grid gap-2 text-sm font-semibold">
        Password
        <input required type="password" minLength={12} maxLength={72} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} className="booking-input" />
        <span className="font-normal text-muted">Use at least 12 characters.</span>
      </label>
      {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">{error}</p>}
      <button type="submit" disabled={busy} className={primaryButton}>
        {busy ? "Activating…" : "Accept invitation"}
      </button>
    </form>
  );
}
