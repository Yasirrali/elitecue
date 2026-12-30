"use client";

import { useEffect, useEffectEvent, useState, type ReactNode } from "react";

export const card = "rounded-2xl border border-[#17201b]/8 bg-white";
export const focusRing = "focus-visible:ring-2 focus-visible:ring-[#188447] focus-visible:ring-offset-2";
export const primaryButton = `rounded-xl bg-baize px-5 py-3 text-sm font-semibold text-white hover:bg-baize-light disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`;
export const secondaryButton = `rounded-xl border border-[#17201b]/20 bg-white px-4 py-3 text-sm font-semibold hover:border-baize disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`;
export const textInput = "rounded-xl border border-[#17201b]/12 bg-white px-4 py-3 text-sm focus:border-[#188447] focus:ring-2 focus:ring-[#188447]/20";

export function PageHeader({ title, description, children }: { title: string; description: string; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-1 max-w-2xl text-sm leading-6 text-[#61705f]">{description}</p>
      </div>
      {children}
    </div>
  );
}

export function Stat({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className={`${card} h-full p-4 sm:p-5`}>
      <p className="text-sm text-[#61705f]">{label}</p>
      <p className="mt-2 text-[clamp(1.125rem,6.2vw,1.5rem)] font-semibold leading-8 tracking-tight sm:text-3xl">{value}</p>
      <p className="mt-2 text-xs leading-5 text-[#61705f]">{note}</p>
    </div>
  );
}

export function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <p role="alert" className="mb-5 rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">
      {message} <button type="button" onClick={onRetry} className="tap underline">Try again</button>
    </p>
  );
}

export function SegmentedControl<Id extends string>({ label, options, value, onChange }: {
  label: string; options: readonly { id: Id; label: string }[]; value: Id | null; onChange: (id: Id) => void;
}) {
  // Four long labels don't fit on one phone line, so they sit two by two.
  const twoByTwo = options.length === 4 && options.some((option) => option.label.length > 10);
  return (
    <div role="group" aria-label={label} className="flex w-full flex-wrap gap-1 rounded-xl bg-[#e3ebe4] p-1 sm:w-fit">
      {options.map((option) => (
        <button key={option.id} type="button" aria-pressed={value === option.id} onClick={() => onChange(option.id)} className={`min-h-11 flex-1 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-semibold focus-visible:ring-2 focus-visible:ring-[#188447] sm:min-h-9 sm:flex-none ${twoByTwo ? "basis-[45%] sm:basis-auto" : ""} ${value === option.id ? "bg-white shadow-sm" : "text-[#4c5c50] hover:text-[#111c16]"}`}>{option.label}</button>
      ))}
    </div>
  );
}

/** When the sign-in has ended, goes to the sign-in page and comes back here afterwards. */
export async function fetchAdminJson<Data>(url: string, signal: AbortSignal): Promise<Data> {
  const response = await fetch(url, { signal, cache: "no-store" });
  if (response.status === 401) {
    window.location.replace(`/login?next=${encodeURIComponent(window.location.pathname)}`);
    return new Promise<Data>(() => {});
  }
  if (!response.ok) throw new Error(`${url} failed (${response.status})`);
  return response.json();
}

const CHECK_MS = 5_000;
const FULL_REFRESH_MS = 60_000;

/**
 * Calls `reload` within seconds of a booking, game, payment or table changing, such as when a
 * customer books on the website. Also reloads every minute, because times move on by themselves.
 */
export function useLiveReload(reload: () => void) {
  const onChange = useEffectEvent(reload);

  useEffect(() => {
    const controller = new AbortController();
    let checking = false;
    /** Empty after a failed check, so the page catches up once the connection is back. */
    let version: string | null = null;
    const check = async () => {
      if (checking || document.visibilityState !== "visible") return;
      checking = true;
      try {
        const next = (await fetchAdminJson<{ version: string }>("/api/admin/changes", controller.signal)).version;
        if (controller.signal.aborted) return;
        if (version !== null && version !== next) onChange();
        version = next;
      } catch {
        version = "";
      } finally {
        checking = false;
      }
    };
    void check();
    const checks = setInterval(check, CHECK_MS);
    const refreshes = setInterval(() => { if (document.visibilityState === "visible") onChange(); }, FULL_REFRESH_MS);
    document.addEventListener("visibilitychange", check);
    return () => { controller.abort(); clearInterval(checks); clearInterval(refreshes); document.removeEventListener("visibilitychange", check); };
  }, []);
}

/** Loads JSON from an admin API. Keeps the last good data while reloading. */
export function useAdminData<Data>(url: string) {
  const [reloads, setReloads] = useState(0);
  const [state, setState] = useState<{ key: string; data: Data | null; failed: boolean }>({ key: "", data: null, failed: false });
  const key = `${url}#${reloads}`;

  useEffect(() => {
    const controller = new AbortController();
    fetchAdminJson<Data>(url, controller.signal)
      .then((data) => setState({ key, data, failed: false }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        console.error("Unable to load admin data", error);
        setState((current) => ({ ...current, key, failed: true }));
      });
    return () => controller.abort();
  }, [url, key]);

  return {
    data: state.data,
    failed: state.failed && state.key === key,
    loading: state.key !== key,
    reload: () => setReloads((value) => value + 1),
  };
}
