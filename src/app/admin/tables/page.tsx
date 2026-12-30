"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { Plus, QrCode } from "lucide-react";
import { LoadError, PageHeader, card, focusRing, primaryButton, secondaryButton, textInput, useAdminData } from "@/components/admin-ui";
import { useAdminRole } from "@/components/admin-shell";
import { useClubSettings } from "@/components/club-settings-provider";
import { useConfirm } from "@/components/confirm-dialog";
import { formatPkr } from "@/lib/pricing";
import { formatClock, formatDate, getCalendarDate, getClubToday } from "@/lib/schedule";
import type { ManagedTable, TablesData } from "@/lib/tables";

const REFRESH_MS = 30_000;
const small = "!px-4 !py-2.5";
const linkButton = `tap rounded text-sm font-semibold text-[#17442c] underline-offset-2 hover:underline disabled:opacity-50 ${focusRing}`;

async function send(url: string, method: "POST" | "PATCH", body?: object) {
  const response = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body && JSON.stringify(body) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? "Something went wrong. Please try again.");
}

/** What the table is doing right now, most important first. */
function describe(table: ManagedTable, now: number) {
  const { booking, playing, status } = table;
  if (playing) return { label: "Playing", color: "bg-[#17442c] text-white", text: `${playing.customerName}, since ${formatClock(playing.start)}` };
  if (table.hidden) return { label: "Hidden", color: "bg-[#eceeec] text-[#4c5c50]", text: "Customers can’t see or book it." };
  if (status === "maintenance") return { label: "Maintenance", color: "bg-amber-100 text-amber-900", text: "Closed for new bookings and sessions." };
  if (booking && booking.start <= now) return { label: "Booked now", color: "bg-[#cfe9d8] text-[#17442c]", text: `${booking.customerName}, until ${formatClock(booking.end)}` };
  if (status !== "available") return { label: "On hold", color: "bg-amber-100 text-amber-900", text: `Marked as ${status}. Customers can still book it online, but you can’t start a session.` };
  return { label: "Free", color: "bg-emerald-50 text-emerald-800", text: "Open for bookings and sessions." };
}

function nextBooking({ booking }: ManagedTable, now: number) {
  if (!booking || booking.start <= now) return null;
  const today = getClubToday(booking.start) === getClubToday(now);
  const day = today ? "" : `${formatDate(getCalendarDate(booking.start), { weekday: "short", day: "numeric", month: "short" })}, `;
  return `Next: ${day}${formatClock(booking.start)}, ${booking.customerName}`;
}

export default function TablesPage() {
  const owner = useAdminRole() === "owner";
  const { ratePerMinute } = useClubSettings();
  const { data, failed, reload } = useAdminData<TablesData>("/api/admin/tables");
  const { confirm, confirmDialog } = useConfirm();
  /** A table ID while renaming it, or "new" while adding one. */
  const [editing, setEditing] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const interval = setInterval(() => { if (document.visibilityState === "visible") reload(); }, REFRESH_MS);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reload only bumps a counter
  }, []);

  async function run(action: () => Promise<void>, success: string) {
    setBusy(true);
    setNotice("");
    setError("");
    try {
      await action();
      setEditing("");
      setNotice(success);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
      reload();
    }
  }

  function edit(id: string, current: string) {
    setEditing(id);
    setName(current);
    setNotice("");
    setError("");
  }

  function saveName(event: FormEvent) {
    event.preventDefault();
    const value = name.trim();
    void (editing === "new"
      ? run(() => send("/api/admin/tables", "POST", { name: value }), `${value} added. Customers can book it now.`)
      : run(() => send(`/api/tables/${editing}`, "PATCH", { name: value }), `Renamed to ${value}.`));
  }

  const update = (table: ManagedTable, change: object, success: string) => run(() => send(`/api/tables/${table.id}`, "PATCH", change), success);

  function keptBookings({ upcoming }: ManagedTable) {
    return upcoming === 0 ? "" : ` It has ${upcoming} upcoming ${upcoming === 1 ? "booking, which stays" : "bookings, which stay"} booked. Call ${upcoming === 1 ? "that customer" : "those customers"}, or cancel in Bookings.`;
  }

  async function closeForMaintenance(table: ManagedTable) {
    if (table.upcoming > 0 && !(await confirm({
      title: `Close ${table.name} for maintenance?`,
      description: `Nobody can make a new booking for it until you reopen it.${keptBookings(table)}`,
      confirmLabel: "Close table",
      danger: true,
    }))) return;
    await update(table, { status: "maintenance" }, `${table.name} is closed for maintenance.`);
  }

  async function hide(table: ManagedTable) {
    if (!(await confirm({
      title: `Hide ${table.name}?`,
      description: `It disappears from the website, dashboard and live sessions. Its past bookings stay in your reports, and you can show it again at any time.${keptBookings(table)}`,
      confirmLabel: "Hide table",
      danger: true,
    }))) return;
    await update(table, { isActive: false }, `${table.name} is hidden.`);
  }

  const nameForm = (label: string, button: string) => (
    <form onSubmit={saveName} className="flex flex-wrap items-end gap-2">
      <label className="min-w-[180px] flex-1 text-sm font-semibold sm:max-w-xs">{label}<input autoFocus required maxLength={30} value={name} onChange={(event) => setName(event.target.value)} className={`${textInput} mt-1 w-full font-normal`} /></label>
      <button type="submit" disabled={busy || !name.trim()} className={primaryButton}>{busy ? "Saving…" : button}</button>
      <button type="button" disabled={busy} onClick={() => setEditing("")} className={secondaryButton}>Cancel</button>
    </form>
  );

  const tables = data?.tables ?? [];
  const suggested = `Table ${String(Math.max(0, ...tables.map((table) => table.number)) + 1).padStart(2, "0")}`;

  return (
    <div className="mx-auto max-w-[1100px]">
      <PageHeader title="Tables" description={`Every table is ${formatPkr(ratePerMinute)} per minute (${formatPkr(ratePerMinute * 60)} per hour).${owner ? " You can change the rate in Settings." : ""}`}>
        {data && tables.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <Link href="/admin/tables/qr" className={`flex items-center gap-2 ${secondaryButton}`}><QrCode size={16} /> QR codes</Link>
            {owner && <button type="button" disabled={busy} onClick={() => edit("new", suggested)} className={`flex items-center gap-2 ${primaryButton}`}><Plus size={16} /> Add table</button>}
          </div>
        )}
      </PageHeader>
      {failed && <LoadError message="Couldn’t load the tables." onRetry={reload} />}
      {notice && <p role="status" className="mb-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">{notice}</p>}
      {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">{error}</p>}
      {editing === "new" && <section className={`${card} mb-4 p-5`}>{nameForm("Name of the new table", "Add table")}</section>}

      {!data ? !failed && <div role="status" className="h-80 animate-pulse rounded-2xl bg-white"><span className="sr-only">Loading tables</span></div> : tables.length === 0 ? (
        <section className={`${card} p-8 text-center`}>
          <p className="font-semibold">No tables yet</p>
          {owner && <button type="button" disabled={busy} onClick={() => void run(() => send("/api/seed", "POST"), "Four tables created.")} className={`mt-4 ${primaryButton}`}>{busy ? "Creating…" : "Create 4 tables"}</button>}
        </section>
      ) : (
        <ul className={`${card} divide-y divide-[#17201b]/6`}>
          {tables.map((table) => {
            const state = describe(table, data.now);
            const next = nextBooking(table, data.now);
            const canChange = owner && !table.playing;
            return (
              <li key={table.id} aria-label={table.name} className="px-5 py-5">
                {editing === table.id ? nameForm("Table name", "Save name") : (
                  <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
                    <div className={`flex min-w-0 flex-1 basis-[300px] items-start gap-4 ${table.hidden ? "opacity-70" : ""}`}>
                      <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-baize font-semibold text-white">{table.number}</span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1"><h2 className="font-bold">{table.name}</h2><span className={`rounded-full px-3 py-1 text-xs font-semibold ${state.color}`}>{state.label}</span></div>
                        <p className="mt-1 text-sm leading-6">{state.text}</p>
                        <p className="text-sm leading-6 text-[#61705f]">{[`${table.bookingsToday || "No"} ${table.bookingsToday === 1 ? "booking" : "bookings"} today`, next].filter(Boolean).join(" · ")}</p>
                      </div>
                    </div>
                    {owner && (
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-3 sm:gap-x-5">
                        {canChange && !table.hidden && (table.status === "available"
                          ? <button type="button" disabled={busy} onClick={() => void closeForMaintenance(table)} className={`${secondaryButton} ${small}`}>Close for maintenance</button>
                          : <button type="button" disabled={busy} onClick={() => void update(table, { status: "available" }, `${table.name} is open again.`)} className={`${primaryButton} ${small}`}>{table.status === "maintenance" ? "Reopen table" : "Make available"}</button>)}
                        {canChange && table.hidden && <button type="button" disabled={busy} onClick={() => void update(table, { isActive: true }, `${table.name} is showing again.`)} className={`${primaryButton} ${small}`}>Show table</button>}
                        <button type="button" disabled={busy} onClick={() => edit(table.id, table.name)} className={linkButton}>Rename</button>
                        {canChange && !table.hidden && <button type="button" disabled={busy} onClick={() => void hide(table)} className={linkButton}>Hide</button>}
                      </div>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {confirmDialog}
    </div>
  );
}
