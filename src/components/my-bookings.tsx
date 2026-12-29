"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore, type FormEvent } from "react";
import { useConfirm } from "@/components/confirm-dialog";
import { club } from "@/lib/club";
import {
  forgetBookings, lookUpBookings, parseSaved, readSaved, readSavedOnServer, saveBooking, subscribeSaved,
  type MyBooking, type MyBookingsData,
} from "@/lib/my-bookings";
import { formatPkr } from "@/lib/pricing";
import { formatClock, formatDate, getCalendarDate } from "@/lib/schedule";

const focusRing = "focus-visible:ring-2 focus-visible:ring-[#188447] focus-visible:ring-offset-2";
const panel = "rounded-[24px] border border-[#17201b]/8 bg-[#fbfefb]";
const primary = `inline-block rounded-full bg-[#17442c] px-6 py-3 text-sm font-bold text-white hover:bg-[#21643e] disabled:opacity-50 ${focusRing}`;
const secondary = `inline-block rounded-full border border-[#17442c]/25 px-6 py-3 text-sm font-bold text-[#17442c] hover:border-[#17442c] ${focusRing}`;

const day = (booking: MyBooking) => formatDate(getCalendarDate(booking.start), { weekday: "short", day: "numeric", month: "short", year: "numeric" });
const time = (booking: MyBooking) => `${formatClock(booking.start)} – ${formatClock(booking.end)}`;

function changeHref(booking: MyBooking) {
  const text = `Hello, I would like to change or cancel my booking ${booking.reference} (${day(booking)}, ${time(booking)}, ${booking.tableName}).`;
  return `${club.whatsappHref}?text=${encodeURIComponent(text)}`;
}

function UpcomingBooking({ booking, now }: { booking: MyBooking; now: number }) {
  return (
    <li className={`${panel} p-6 sm:p-7`}>
      <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-4">
        <div>
          {booking.start <= now && <p className="mb-1 text-sm font-semibold text-[#188447]">Playing now</p>}
          <h3 className="text-2xl font-black tracking-tight">{day(booking)}</h3>
          <p className="mt-1 text-lg font-semibold">{time(booking)}</p>
          <p className="mt-2 text-sm text-[#61705f]">{booking.tableName}, {booking.minutes} min</p>
          <p className="text-sm text-[#61705f]">Reference <b className="text-[#111c16]">{booking.reference}</b></p>
        </div>
        <div className="sm:text-right">
          <p className="text-2xl font-black tabular-nums tracking-tight">{formatPkr(booking.total)}</p>
          <p className={`mt-1 text-sm font-semibold ${booking.paid ? "text-emerald-800" : "text-[#8a4b08]"}`}>{booking.paid ? "Paid" : "Pay at the club"}</p>
        </div>
      </div>
      <div className="mt-6 flex flex-wrap gap-3">
        <a href={club.directionsHref} target="_blank" rel="noopener noreferrer" className={primary}>Get directions</a>
        <a href={changeHref(booking)} target="_blank" rel="noopener noreferrer" className={secondary}>Change or cancel on WhatsApp</a>
      </div>
    </li>
  );
}

function FindBooking() {
  const [reference, setReference] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function find(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage(null);
    try {
      const { bookings: [found] } = await lookUpBookings([{ reference, email }]);
      if (found) {
        saveBooking({ reference: found.reference, email: email.trim().toLowerCase() });
        setReference("");
        setMessage({ ok: true, text: `Booking ${found.reference} added.` });
      } else {
        setMessage({ ok: false, text: "No booking matches that reference and email. Check both and try again." });
      }
    } catch (error) {
      setMessage({ ok: false, text: error instanceof Error ? error.message : "Something went wrong. Please try again." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={`${panel} p-6`}>
      <h2 className="text-lg font-bold tracking-tight">Find a booking</h2>
      <p className="mt-1 text-sm leading-6 text-[#61705f]">Booked on another phone or computer? Enter the details from that booking.</p>
      <form onSubmit={find} className="mt-5 grid gap-4">
        <label className="grid gap-2 text-sm font-semibold">Booking reference<input value={reference} onChange={(event) => setReference(event.target.value)} required maxLength={40} placeholder="GB-1A2B3C4D" autoCapitalize="characters" autoComplete="off" className="booking-input" /></label>
        <label className="grid gap-2 text-sm font-semibold">Email used to book<input value={email} onChange={(event) => setEmail(event.target.value)} required type="email" autoComplete="email" className="booking-input" /></label>
        {message && <p role={message.ok ? "status" : "alert"} className={`rounded-xl px-4 py-3 text-sm font-semibold ${message.ok ? "bg-emerald-50 text-emerald-900" : "bg-red-50 text-red-800"}`}>{message.text}</p>}
        <button type="submit" disabled={busy} className={primary}>{busy ? "Looking…" : "Find booking"}</button>
      </form>
      <p className="mt-5 border-t border-[#e3eae4] pt-4 text-sm leading-6 text-[#61705f]">Lost your reference? Call <a href={club.phoneHref} className="font-semibold text-[#17442c] underline underline-offset-2">{club.phone}</a>.</p>
    </section>
  );
}

export function MyBookings() {
  const saved = useSyncExternalStore(subscribeSaved, readSaved, readSavedOnServer);
  const [reload, setReload] = useState(0);
  const { confirm, confirmDialog } = useConfirm();
  const [loaded, setLoaded] = useState<{ key: string; data: MyBookingsData | null } | null>(null);
  const items = parseSaved(saved);
  const empty = items.length === 0;
  const key = `${saved}|${reload}`;

  useEffect(() => {
    const bookings = parseSaved(saved);
    if (!bookings.length) return;
    const controller = new AbortController();
    lookUpBookings(bookings, controller.signal)
      .then((data) => setLoaded({ key, data }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        console.error("Unable to load bookings", error);
        setLoaded({ key, data: null });
      });
    return () => controller.abort();
  }, [saved, key]);

  async function forget() {
    const agreed = await confirm({
      title: "Remove these bookings from this device?",
      description: "They stay booked at the club. To see them here again, you’ll need each reference and the email used.",
      confirmLabel: "Remove from here",
      cancelLabel: "Keep them",
    });
    if (agreed) forgetBookings();
  }

  const loading = !empty && loaded?.key !== key;
  const data = empty || loading ? null : loaded?.data ?? null;
  const active = data?.bookings.filter((booking) => !booking.cancelled && booking.end > data.now) ?? [];
  const upcoming = [...active].sort((a, b) => a.start - b.start);
  const past = (data?.bookings ?? []).filter((booking) => !active.includes(booking)).sort((a, b) => b.start - a.start);

  return (
    <div className="mt-8 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0">
        {loading ? (
          <div role="status" className="h-56 animate-pulse rounded-[24px] bg-white"><span className="sr-only">Loading your bookings</span></div>
        ) : !empty && !data ? (
          <p role="alert" className="rounded-2xl bg-red-50 p-5 text-sm font-semibold text-red-800">We couldn’t load your bookings. <button type="button" onClick={() => setReload((value) => value + 1)} className={`rounded underline ${focusRing}`}>Try again</button></p>
        ) : (
          <>
            <h2 className="mb-3 text-lg font-bold tracking-tight">Upcoming</h2>
            {data && upcoming.length > 0 ? (
              <ul className="grid gap-4">{upcoming.map((booking) => <UpcomingBooking key={booking.reference} booking={booking} now={data.now} />)}</ul>
            ) : (
              <div className={`${panel} p-7`}>
                <p className="font-semibold">No upcoming bookings</p>
                <p className="mt-1 text-sm leading-6 text-[#61705f]">When you book a table on this device, it appears here.</p>
                <Link href="/booking" className={`mt-5 ${primary}`}>Book a table</Link>
              </div>
            )}
            {past.length > 0 && (
              <>
                <h2 className="mb-3 mt-9 text-lg font-bold tracking-tight">Past and cancelled</h2>
                <ul className={`${panel} divide-y divide-[#e3eae4]`}>
                  {past.map((booking) => (
                    <li key={booking.reference} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 px-6 py-4 text-sm">
                      <div><p className="font-semibold">{day(booking)}, {time(booking)}</p><p className="text-xs leading-5 text-[#61705f]">{booking.tableName}, {booking.minutes} min · {booking.reference}</p></div>
                      <p className="sm:text-right"><b className={`tabular-nums ${booking.cancelled ? "font-normal text-[#61705f] line-through" : ""}`}>{formatPkr(booking.total)}</b><span className="ml-3 text-xs text-[#61705f] sm:ml-0 sm:block">{booking.cancelled ? "Cancelled" : booking.paid ? "Paid" : "Not marked as paid"}</span></p>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </>
        )}
        {!empty && !loading && (
          <p className="mt-5 text-sm leading-6 text-[#61705f]">Your bookings are remembered on this device only. Using a shared one? <button type="button" onClick={() => void forget()} className={`tap rounded font-semibold text-[#17442c] underline underline-offset-2 ${focusRing}`}>Remove them from here</button></p>
        )}
      </div>
      <FindBooking />
      {confirmDialog}
    </div>
  );
}
