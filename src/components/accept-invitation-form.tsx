"use client";

import { FormEvent, useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";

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

  return (
    <main className="grid min-h-screen place-items-center bg-[#eef4ef] px-5 py-12">
      <section className="w-full max-w-md rounded-3xl border border-[#17201b]/10 bg-white p-7 shadow-xl sm:p-9">
        <p className="text-xs font-black uppercase tracking-[.2em] text-[#16884b]">Elite Break · Invitation</p>
        <h1 className="mt-3 text-3xl font-black tracking-tight text-[#111c16]">Create your account</h1>
        <p className="mt-2 text-sm leading-6 text-[#748178]">Choose your own password to activate this one-time invitation.</p>
        {!token ? (
          <p role="alert" className="mt-6 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">This invitation link is missing its token.</p>
        ) : (
          <form onSubmit={submit} className="mt-7 grid gap-4">
            <label className="grid gap-2 text-xs font-bold text-[#31443a]">
              Full name
              <input required minLength={2} maxLength={100} autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} className="w-full min-w-0 rounded-xl border border-[#dfe8e0] px-4 py-3 text-sm outline-none focus:border-[#27ad5e]" />
            </label>
            <label className="grid gap-2 text-xs font-bold text-[#31443a]">
              Phone number
              <input required minLength={7} maxLength={30} autoComplete="tel" value={phone} onChange={(event) => setPhone(event.target.value)} className="w-full min-w-0 rounded-xl border border-[#dfe8e0] px-4 py-3 text-sm outline-none focus:border-[#27ad5e]" />
            </label>
            <label className="grid gap-2 text-xs font-bold text-[#31443a]">
              Password
              <input required type="password" minLength={12} maxLength={72} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} className="w-full min-w-0 rounded-xl border border-[#dfe8e0] px-4 py-3 text-sm outline-none focus:border-[#27ad5e]" />
              <span className="font-normal text-[#748178]">Use at least 12 characters.</span>
            </label>
            {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
            <button type="submit" disabled={busy} className="rounded-xl bg-[#17442c] px-5 py-3 text-sm font-extrabold text-white disabled:opacity-50">
              {busy ? "Activating…" : "Accept invitation"}
            </button>
          </form>
        )}
      </section>
    </main>
  );
}
