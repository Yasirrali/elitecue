"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { Pause, Play, Printer, Square } from "lucide-react";
import { LoadError, PageHeader, card, focusRing, primaryButton, secondaryButton, textInput, useAdminData } from "@/components/admin-ui";
import { useConfirm } from "@/components/confirm-dialog";
import { useInvoicePrinter } from "@/components/invoice";
import { sendPayment, type Payable } from "@/lib/payments";
import { formatPkr } from "@/lib/pricing";
import { formatClock } from "@/lib/schedule";
import { formatPlayed, formatTimer, playedSeconds, runningBill, type FloorData, type FloorTable, type LiveSession } from "@/lib/sessions";

const REFRESH_MS = 30_000;
const SOON_MS = 30 * 60_000;
const small = "!px-4 !py-2.5";

async function send(url: string, method: "POST" | "PATCH", body: object) {
  const response = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? "Something went wrong. Please try again.");
  return data;
}

function Badge({ tone, children }: { tone: "live" | "paused" | "free" | "off"; children: string }) {
  const colors = { live: "bg-[#17442c] text-white", paused: "bg-amber-100 text-amber-900", free: "bg-emerald-50 text-emerald-800", off: "bg-[#eceeec] text-[#4c5c50]" };
  return <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${colors[tone]}`}>{children}</span>;
}

function BookingNote({ booking, now, live }: { booking: FloorTable["booking"]; now: number; live: boolean }) {
  if (!booking) return live ? null : <p className="mt-2 text-sm text-[#61705f]">No more bookings today</p>;
  const running = booking.start <= now;
  const text = running
    ? `${booking.customerName} has this table booked until ${formatClock(booking.end)}.${live ? "" : " That booking has its own bill, so it doesn’t need a session."}`
    : `Next booking ${formatClock(booking.start)}, ${booking.customerName}`;
  const urgent = running || booking.start - now <= SOON_MS;
  return <p className={`mt-2 text-sm leading-6 ${urgent ? "rounded-lg bg-amber-50 px-3 py-2 font-semibold text-amber-900" : "text-[#61705f]"}`}>{text}</p>;
}

export default function SessionsPanel() {
  const { data, failed, reload } = useAdminData<FloorData>("/api/sessions");
  const { printInvoice, invoiceSheet } = useInvoicePrinter();
  const { confirm, confirmDialog } = useConfirm();
  const [clock, setClock] = useState(0);
  const [startingId, setStartingId] = useState("");
  const [stoppingId, setStoppingId] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [stopped, setStopped] = useState<Payable | null>(null);

  // Timers follow the server's clock, so a wrong clock on this computer doesn't matter.
  useEffect(() => {
    if (!data) return;
    const offset = data.now - Date.now();
    const interval = setInterval(() => setClock(Date.now() + offset), 1000);
    return () => clearInterval(interval);
  }, [data]);

  useEffect(() => {
    const refresh = () => { if (document.visibilityState === "visible") reload(); };
    const interval = setInterval(refresh, REFRESH_MS);
    document.addEventListener("visibilitychange", refresh);
    return () => { clearInterval(interval); document.removeEventListener("visibilitychange", refresh); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reload only bumps a counter
  }, []);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
      reload();
    }
  }

  function openStart(tableId: string) {
    setStartingId(tableId);
    setName("");
    setPhone("");
  }

  function start(event: FormEvent, tableId: string) {
    event.preventDefault();
    void run(async () => {
      await send("/api/sessions", "POST", { tableId, customerName: name, ...(phone.trim() && { customerPhone: phone }) });
      setStartingId("");
    });
  }

  function stop(session: LiveSession) {
    void run(async () => {
      const { invoice } = await send(`/api/sessions/${session.id}`, "PATCH", { action: "end" }) as { invoice: Payable };
      setStoppingId("");
      setStopped(invoice);
      printInvoice(invoice);
    });
  }

  async function markPaid(item: Payable) {
    const agreed = await confirm({
      title: "Mark as paid?",
      description: "Confirm once you have the cash. It is added to today’s revenue.",
      details: [{ label: "Customer", value: item.customerName }, { label: "Table", value: item.tableName }, { label: "Cash received", value: formatPkr(item.amount) }],
      confirmLabel: "Mark paid",
    });
    if (!agreed) return;
    void run(() => sendPayment("pay", "session", item.id));
  }

  const now = Math.max(clock, data?.now ?? 0);
  const finished = data?.finished ?? [];
  // The refreshed copy knows whether it has been paid since.
  const latest = stopped && (finished.find((item) => item.id === stopped.id) ?? stopped);

  const invoiceActions = (item: Payable) => (
    <div className="flex flex-wrap items-center gap-2">
      {item.paidAt === null && item.amount > 0 && <button type="button" disabled={busy} onClick={() => void markPaid(item)} className={`${primaryButton} ${small}`}>Mark paid</button>}
      <button type="button" onClick={() => printInvoice(item)} className={`flex items-center gap-2 ${secondaryButton} ${small}`}><Printer size={15} /> Print invoice</button>
    </div>
  );

  function tableBody({ id, name: tableName, status, session, booking }: FloorTable) {
    if (session) {
      const paused = session.pausedAt !== null;
      return (
        <>
          <p className="mt-1 truncate text-sm font-semibold">{session.customerName}</p>
          <p className="text-xs leading-5 text-[#61705f]">Started {formatClock(session.start)}{paused && `, paused ${formatClock(session.pausedAt ?? 0)}`}</p>
          <div className="mt-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
            <p className={`text-4xl font-semibold tabular-nums tracking-tight ${paused ? "text-[#61705f]" : ""}`}>{formatTimer(playedSeconds(session, now))}</p>
            <p className="text-right"><span className="block text-xs text-[#61705f]">Bill so far</span><b className="text-xl tabular-nums">{formatPkr(runningBill(session, now))}</b></p>
          </div>
          <BookingNote booking={booking} now={now} live />
          {stoppingId === session.id ? (
            <div className="mt-4 rounded-xl bg-background p-4">
              <p className="text-sm font-semibold">Stop {tableName} and print the invoice?</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" autoFocus disabled={busy} onClick={() => stop(session)} className={`flex items-center gap-2 ${primaryButton} ${small}`}><Printer size={15} /> {busy ? "Stopping…" : "Stop and print"}</button>
                <button type="button" disabled={busy} onClick={() => setStoppingId("")} className={`${secondaryButton} ${small}`}>Keep playing</button>
              </div>
            </div>
          ) : (
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" disabled={busy} onClick={() => setStoppingId(session.id)} className={`flex items-center gap-2 ${primaryButton} ${small}`}><Square size={14} /> Stop</button>
              <button type="button" disabled={busy} onClick={() => void run(() => send(`/api/sessions/${session.id}`, "PATCH", { action: paused ? "resume" : "pause" }))} className={`flex items-center gap-2 ${secondaryButton} ${small}`}>{paused ? <><Play size={15} /> Resume</> : <><Pause size={15} /> Pause</>}</button>
            </div>
          )}
        </>
      );
    }

    if (status !== "available") {
      return (
        <>
          <p className="mt-2 text-sm leading-6 text-[#61705f]">{status === "maintenance" ? "Under maintenance." : `Marked as ${status}, but no session is running.`}</p>
          {status === "maintenance"
            ? <Link href="/admin/tables" className={`tap mt-4 inline-block rounded text-sm font-semibold text-[#17442c] underline underline-offset-2 ${focusRing}`}>Change in Tables</Link>
            : <button type="button" disabled={busy} onClick={() => void run(() => send(`/api/tables/${id}`, "PATCH", { status: "available" }))} className={`mt-4 ${secondaryButton} ${small}`}>Make available</button>}
        </>
      );
    }

    return (
      <>
        <BookingNote booking={booking} now={now} live={false} />
        {startingId === id ? (
          <form onSubmit={(event) => start(event, id)} className="mt-4 grid gap-3">
            <label className="text-sm font-semibold">Customer name<input autoFocus required minLength={2} value={name} onChange={(event) => setName(event.target.value)} className={`${textInput} mt-1 w-full font-normal`} /></label>
            <label className="text-sm font-semibold">Phone (optional)<input type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} className={`${textInput} mt-1 w-full font-normal`} /></label>
            <div className="flex flex-wrap gap-2">
              <button type="submit" disabled={busy} className={`${primaryButton} ${small}`}>{busy ? "Starting…" : "Start the clock"}</button>
              <button type="button" disabled={busy} onClick={() => setStartingId("")} className={`${secondaryButton} ${small}`}>Cancel</button>
            </div>
          </form>
        ) : <button type="button" disabled={busy} onClick={() => openStart(id)} className={`mt-4 flex items-center gap-2 ${secondaryButton} ${small}`}><Play size={15} /> Start session</button>}
      </>
    );
  }

  return (
    <div className="mx-auto max-w-[1100px]">
      <PageHeader title="Live sessions" description="Time walk-in games. When you stop a table, its invoice opens ready to print." />
      {failed && <LoadError message="Couldn’t refresh the tables." onRetry={reload} />}
      {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">{error}</p>}
      {latest && (
        <div role="status" className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-emerald-50 p-5 text-emerald-950">
          <p className="text-sm leading-6"><b className="block text-base">{latest.customerName} {latest.paidAt === null ? "owes" : "paid"} {formatPkr(latest.amount)}</b>{latest.tableName}, {formatPlayed(latest.seconds)}</p>
          <div className="flex flex-wrap items-center gap-2">{invoiceActions(latest)}<button type="button" onClick={() => setStopped(null)} className={`rounded px-2 text-sm font-semibold underline underline-offset-2 ${focusRing}`}>Close</button></div>
        </div>
      )}

      {!data ? !failed && <div role="status" className="grid gap-4 md:grid-cols-2"><span className="sr-only">Loading tables</span>{[1, 2, 3, 4].map((item) => <div key={item} className="h-52 animate-pulse rounded-2xl bg-white" />)}</div> : (
        <>
          <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2">
            {data.tables.map((table) => {
              const { session, status, booking } = table;
              const booked = booking !== null && booking.start <= now;
              return (
                <section key={table.id} aria-label={table.name} className={`${card} p-5 ${session ? "!border-[#188447]" : ""}`}>
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="font-bold">{table.name}</h2>
                    {session ? <Badge tone={session.pausedAt === null ? "live" : "paused"}>{session.pausedAt === null ? "Playing" : "Paused"}</Badge> : <Badge tone={status !== "available" ? "off" : booked ? "paused" : "free"}>{status !== "available" ? "Not available" : booked ? "Booked now" : "Free"}</Badge>}
                  </div>
                  {tableBody(table)}
                </section>
              );
            })}
          </div>
          <h2 className="mb-3 mt-8 text-lg font-bold">Finished today</h2>
          <section className={card}>
            {finished.length === 0 && <p className="px-5 py-8 text-center text-sm text-[#61705f]">No finished sessions yet.</p>}
            <ul className="divide-y divide-[#17201b]/6">
              {finished.map((item) => (
                <li key={item.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-4 text-sm">
                  <div className="min-w-0">
                    <p className="font-semibold">{item.customerName}</p>
                    <p className="text-xs leading-5 text-[#61705f]">{item.tableName} · {formatClock(item.start)} – {formatClock(item.end)} · {formatPlayed(item.seconds)}</p>
                  </div>
                  <div className="ml-auto flex flex-wrap items-center justify-end gap-x-5 gap-y-2">
                    <p className="text-right"><b className="tabular-nums">{formatPkr(item.amount)}</b><span className={`block text-xs font-semibold ${item.paidAt === null ? "text-[#8a4b08]" : "text-emerald-800"}`}>{item.paidAt === null ? "Not paid" : "Paid"}</span></p>
                    {invoiceActions(item)}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
      {invoiceSheet}
      {confirmDialog}
    </div>
  );
}
