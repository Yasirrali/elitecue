"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { CalendarDays, Play, Printer, Square } from "lucide-react";
import { useConfirm } from "@/components/confirm-dialog";
import { useInvoicePrinter } from "@/components/invoice";
import { panel, primaryButton, secondaryButton } from "@/components/site-ui";
import { club } from "@/lib/club";
import type { Payable } from "@/lib/payments";
import { formatPkr } from "@/lib/pricing";
import { formatClock } from "@/lib/schedule";
import { formatPlayed, formatTimer, playedSeconds, runningBill, type LiveSession } from "@/lib/sessions";
import type { TableVisit } from "@/lib/table-visit";

const REFRESH_MS = 20_000;
/** Bookings further away than this don't matter to someone starting now. */
const NEXT_BOOKING_MS = 4 * 60 * 60_000;
const card = `${panel} p-6 sm:p-8`;
const large = "w-full !py-4 !text-base";
const primary = `${primaryButton} ${large}`;
const secondary = `${secondaryButton} ${large}`;

async function request(url: string, body?: object): Promise<TableVisit> {
  const response = await fetch(url, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : { cache: "no-store" });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? "Something went wrong. Please try again.");
  return data;
}

function Row({ label, value }: { label: string; value: string }) {
  return <div className="flex justify-between gap-4 py-3 text-sm"><dt className="text-muted">{label}</dt><dd className="text-right font-semibold tabular-nums">{value}</dd></div>;
}

export function TableVisitView() {
  const params = useSearchParams();
  const n = Number(params.get("n"));
  const k = params.get("k") ?? "";
  const url = `/api/table-visit?n=${n}&k=${encodeURIComponent(k)}`;
  const { confirm, confirmDialog } = useConfirm();
  const { printInvoice, invoiceSheet } = useInvoicePrinter();
  const [visit, setVisit] = useState<TableVisit | null>(null);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [clock, setClock] = useState(0);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  /** The bill the customer has finished with, so the start form shows again. */
  const [closedBill, setClosedBill] = useState("");

  const load = useCallback(async () => {
    try {
      const next = await request(url);
      // Two answers can arrive out of order; keep the newest.
      setVisit((current) => (current && current.now > next.now ? current : next));
      setLoadError("");
    } catch (caught) {
      setLoadError(caught instanceof Error ? caught.message : "We couldn’t load this table. Please try again.");
    }
  }, [url]);

  useEffect(() => {
    const refresh = () => { if (document.visibilityState === "visible") void load(); };
    const first = setTimeout(refresh, 0);
    const interval = setInterval(refresh, REFRESH_MS);
    document.addEventListener("visibilitychange", refresh);
    return () => { clearTimeout(first); clearInterval(interval); document.removeEventListener("visibilitychange", refresh); };
  }, [load]);

  // The timer follows the club's clock, so a wrong clock on the phone doesn't matter.
  useEffect(() => {
    if (!visit) return;
    const offset = visit.now - Date.now();
    const interval = setInterval(() => setClock(Date.now() + offset), 1000);
    return () => clearInterval(interval);
  }, [visit]);

  async function run(body: object) {
    setBusy(true);
    setError("");
    try {
      setVisit(await request("/api/table-visit", { n, k, ...body }));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong. Please try again.");
      void load();
    } finally {
      setBusy(false);
    }
  }

  function start(event: FormEvent) {
    event.preventDefault();
    void run({ action: "start", name, ...(phone.trim() && { phone }) });
  }

  async function stop(session: LiveSession) {
    if (!(await confirm({
      title: "Finished playing?",
      description: "This stops the clock and makes your bill. You can’t restart it afterwards.",
      details: [{ label: "Table", value: visit?.table.name ?? "" }, { label: "Started", value: formatClock(session.start) }],
      confirmLabel: "Stop the clock",
      cancelLabel: "Keep playing",
    }))) return;
    await run({ action: "stop" });
  }

  if (!visit) {
    return loadError ? (
      <section className={card}>
        <h1 className="font-display text-2xl font-semibold tracking-tight">We couldn’t open this table</h1>
        <p role="alert" className="mt-3 text-sm leading-6 text-muted">{loadError}</p>
        <button type="button" onClick={() => void load()} className={`mt-6 ${secondary}`}>Try again</button>
        <a href={club.phoneHref} className={`mt-3 ${secondary}`}>Call the club</a>
      </section>
    ) : <div role="status" className="h-96 animate-pulse rounded-2xl bg-white"><span className="sr-only">Loading your table</span></div>;
  }

  const now = Math.max(clock, visit.now);
  const { table, session, bill, state, booking } = visit;
  const bookLink = <Link href={`/booking?table=${table.id}`} className={`mt-3 ${secondary}`}><CalendarDays size={18} /> Book for later</Link>;

  function playing(own: LiveSession) {
    const paused = own.pausedAt !== null;
    return (
      <section className={card}>
        <p className="text-sm font-semibold text-[#188447]">{paused ? "Paused by the counter" : "Game on"}</p>
        <h1 className="mt-1 break-words font-display text-3xl font-semibold tracking-tight">{table.name}</h1>
        <p role="timer" aria-label="Time played" className="mt-6 text-center text-6xl font-semibold tabular-nums tracking-tight">{formatTimer(playedSeconds(own, now))}</p>
        <p className="mt-2 text-center text-lg">Bill so far <b className="tabular-nums">{formatPkr(runningBill(own, now))}</b></p>
        <dl className="mt-6 divide-y divide-[#17201b]/8 border-y border-[#17201b]/8">
          <Row label="Player" value={own.customerName} />
          <Row label="Started" value={formatClock(own.start)} />
          <Row label="Rate" value={`${formatPkr(own.ratePerMinute)} per minute`} />
        </dl>
        {booking && booking.start > now && booking.start - now < NEXT_BOOKING_MS && <p className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm font-semibold leading-6 text-amber-900">This table is booked from {formatClock(booking.start)}. Please finish before then.</p>}
        <button type="button" disabled={busy} onClick={() => void stop(own)} className={`mt-6 ${primary}`}><Square size={16} /> {busy ? "Stopping…" : "Stop and get my bill"}</button>
        <p className="mt-4 text-center text-sm leading-6 text-muted">You can close this page. The clock keeps running, and scanning the code again on this phone brings you back.</p>
      </section>
    );
  }

  function finished(item: Payable) {
    const paid = item.paidAt !== null;
    return (
      <section className={card}>
        <p className="text-sm font-semibold text-[#188447]">{paid ? "Paid, thank you" : "Clock stopped"}</p>
        <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight">{paid ? `You paid ${formatPkr(item.amount)}` : `Pay ${formatPkr(item.amount)} at the counter`}</h1>
        {!paid && <p className="mt-2 text-sm leading-6 text-muted">The counter already has your bill. Give your name or table.</p>}
        <dl className="mt-5 divide-y divide-[#17201b]/8 border-y border-[#17201b]/8">
          <Row label="Player" value={item.customerName} />
          <Row label="Table" value={item.tableName} />
          <Row label="Started" value={formatClock(item.start)} />
          <Row label="Finished" value={formatClock(item.end)} />
          <Row label="Time played" value={formatPlayed(item.seconds)} />
          <Row label="Rate" value={`${formatPkr(item.ratePerMinute)} per minute`} />
          <Row label="Invoice no." value={item.reference} />
        </dl>
        <button type="button" onClick={() => printInvoice(item)} className={`mt-6 ${primary}`}><Printer size={18} /> Print or save invoice</button>
        <button type="button" onClick={() => { setClosedBill(item.id); void load(); }} className={`mt-3 ${secondary}`}>Play or book again</button>
      </section>
    );
  }

  function starting() {
    const blocked = {
      playing: ["In use", "Someone is playing on this table. If it’s your game, use the phone that started it or ask at the counter."],
      booked: ["Booked", booking ? `This table is booked from ${formatClock(booking.start)} to ${formatClock(booking.end)}. If that’s your booking, just start playing at your time. You don’t need to start the clock here.` : ""],
      closed: ["Closed", "The club is closed right now, but you can book a table for later."],
      unavailable: ["Not available", "This table can’t be used right now. Please ask at the counter."],
    } as const;
    return (
      <section className={card}>
        <p className="text-sm font-semibold text-[#188447]">{state === "free" ? "Free now" : blocked[state][0]}</p>
        <h1 className="mt-1 break-words font-display text-3xl font-semibold tracking-tight">{table.name}</h1>
        {state === "free" ? (
          <>
            <p className="mt-2 text-sm leading-6 text-muted">{formatPkr(visit!.ratePerMinute)} per minute. Pay cash at the counter when you finish.</p>
            {booking && booking.start - now < NEXT_BOOKING_MS && <p className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm font-semibold leading-6 text-amber-900">Free until {formatClock(booking.start)}, when it’s booked.</p>}
            <form onSubmit={start} className="mt-6 grid gap-4">
              <label className="grid gap-2 text-sm font-semibold">Your name<input value={name} onChange={(event) => setName(event.target.value)} required minLength={2} maxLength={60} autoComplete="name" className="booking-input" /></label>
              <label className="grid gap-2 text-sm font-semibold">Phone number (optional)<input value={phone} onChange={(event) => setPhone(event.target.value)} type="tel" maxLength={30} autoComplete="tel" className="booking-input" /></label>
              <button type="submit" disabled={busy} className={primary}><Play size={18} /> {busy ? "Starting…" : "Start the clock"}</button>
            </form>
          </>
        ) : <p className="mt-3 text-sm leading-6 text-muted">{blocked[state][1]}</p>}
        {bookLink}
      </section>
    );
  }

  return (
    <>
      {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold leading-6 text-red-800">{error}</p>}
      {loadError && <p role="status" className="mb-4 rounded-xl bg-amber-50 px-4 py-3 text-sm font-semibold leading-6 text-amber-900">No connection right now. {session ? "Your clock is still running." : "This page may be out of date."}</p>}
      {session ? playing(session) : bill && bill.id !== closedBill ? finished(bill) : starting()}
      {invoiceSheet}
      {confirmDialog}
    </>
  );
}
