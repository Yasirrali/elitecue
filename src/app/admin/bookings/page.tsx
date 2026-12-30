"use client";

import Link from "next/link";
import { useState } from "react";
import { Plus, Search } from "lucide-react";
import { LoadError, PageHeader, SegmentedControl, card, focusRing, primaryButton, secondaryButton, textInput, useAdminData, useLiveReload } from "@/components/admin-ui";
import { useConfirm, type ConfirmOptions } from "@/components/confirm-dialog";
import { sendPayment } from "@/lib/payments";
import { formatPkr } from "@/lib/pricing";
import { formatClock, formatDate, getCalendarDate, getClubToday } from "@/lib/schedule";

type Booking = {
  _id: string; bookingReference: string; startTime: string; endTime: string; totalPrice: number;
  bookingStatus: "confirmed" | "cancelled" | "completed" | "pending"; paymentStatus: "unpaid" | "partial" | "paid" | "refunded";
  customerId: { name: string; phone: string } | null; tableId: { name: string } | null;
};
type BookingsData = { now: number; bookings: Booking[] };

const PAGE_SIZE = 25;
const views = [
  { id: "today", label: "Today" },
  { id: "upcoming", label: "Upcoming" },
  { id: "past", label: "Past" },
  { id: "all", label: "All" },
] as const;
type View = (typeof views)[number]["id"];

export default function BookingsPage() {
  const { data, failed, reload } = useAdminData<BookingsData>("/api/bookings");
  useLiveReload(reload);
  const [view, setView] = useState<View>("today");
  const [search, setSearch] = useState("");
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [busyId, setBusyId] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const { confirm, confirmDialog } = useConfirm();

  async function run(booking: Booking, question: ConfirmOptions, action: () => Promise<void>, success: string) {
    if (!(await confirm(question))) return;
    setBusyId(booking._id);
    setNotice("");
    setError("");
    try {
      await action();
      setNotice(success);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong. Please try again.");
    } finally {
      setBusyId("");
      reload();
    }
  }

  function markPaid(booking: Booking) {
    const customer = booking.customerId?.name ?? "the customer";
    void run(booking, {
      title: "Mark this booking as paid?",
      description: "Confirm once you have the cash. It is added to today’s revenue.",
      details: [{ label: "Customer", value: customer }, { label: "Booking", value: booking.bookingReference }, { label: "Cash received", value: formatPkr(booking.totalPrice) }],
      confirmLabel: "Mark paid",
    },
      () => sendPayment("pay", "booking", booking._id), `${formatPkr(booking.totalPrice)} received from ${customer}.`);
  }

  function cancel(booking: Booking) {
    const start = Date.parse(booking.startTime);
    void run(booking, {
      title: "Cancel this booking?",
      description: "The table becomes free for others to book. This can’t be undone.",
      details: [
        { label: "Customer", value: booking.customerId?.name ?? "Customer" },
        { label: "Time", value: `${formatDate(getCalendarDate(start), { weekday: "short", day: "numeric", month: "short" })}, ${formatClock(start)}` },
        { label: "Booking", value: booking.bookingReference },
      ],
      confirmLabel: "Cancel booking",
      cancelLabel: "Keep booking",
      danger: true,
    }, async () => {
      const response = await fetch(`/api/admin/bookings/${booking._id}`, { method: "DELETE" });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "Unable to cancel booking.");
    }, `Booking ${booking.bookingReference} was cancelled.`);
  }

  const today = data ? getClubToday(data.now) : "";
  const term = search.trim().toLowerCase();
  const digits = term.replace(/\D/g, "");
  const matches = (data?.bookings ?? []).filter((booking) => {
    const day = getClubToday(Date.parse(booking.startTime));
    if (view === "today" && day !== today) return false;
    if (view === "upcoming" && day <= today) return false;
    if (view === "past" && day >= today) return false;
    return !term
      || booking.bookingReference.toLowerCase().includes(term)
      || (booking.customerId?.name.toLowerCase().includes(term) ?? false)
      || (digits.length >= 3 && (booking.customerId?.phone.replace(/\D/g, "").includes(digits) ?? false));
  }).sort((a, b) => (view === "today" || view === "upcoming" ? 1 : -1) * (Date.parse(a.startTime) - Date.parse(b.startTime)));

  return (
    <div className="mx-auto max-w-[1100px]">
      <PageHeader title="Bookings" description="Bookings are confirmed as soon as they’re made. Mark one as paid when you take the cash at the counter.">
        <Link href="/booking" className={`flex items-center gap-2 ${primaryButton}`}><Plus size={16} /> New booking</Link>
      </PageHeader>
      {failed && <LoadError message="Couldn’t load bookings." onRetry={reload} />}
      {notice && <p role="status" className="mb-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">{notice}</p>}
      {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">{error}</p>}

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SegmentedControl label="Show" options={views} value={view} onChange={(id) => { setView(id); setLimit(PAGE_SIZE); }} />
        <label className="relative min-w-full flex-1 sm:min-w-[220px]">
          <span className="sr-only">Search by name, phone or reference</span>
          <Search size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#61705f]" />
          <input type="search" value={search} onChange={(event) => { setSearch(event.target.value); setLimit(PAGE_SIZE); }} placeholder="Search name, phone or reference" className={`${textInput} w-full pl-10`} />
        </label>
      </div>

      {!data ? !failed && <div role="status" className="h-72 animate-pulse rounded-2xl bg-white"><span className="sr-only">Loading bookings</span></div> : (
        <section className={card}>
          {matches.length === 0 && <p className="px-5 py-10 text-center text-sm text-[#61705f]">{term ? "No bookings match your search." : view === "today" ? "No bookings today." : "No bookings here."}</p>}
          <ul className="divide-y divide-[#17201b]/6">
            {matches.slice(0, limit).map((booking) => {
              const start = Date.parse(booking.startTime);
              const end = Date.parse(booking.endTime);
              const cancelled = booking.bookingStatus === "cancelled";
              const paid = booking.paymentStatus === "paid";
              return (
                <li key={booking._id} className="grid grid-cols-1 items-center gap-x-6 gap-y-2 px-5 py-4 text-sm sm:grid-cols-2 xl:grid-cols-[170px_minmax(0,1fr)_150px_190px]">
                  <div><p className="font-semibold">{formatDate(getCalendarDate(start), { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</p><p className="text-xs leading-5 text-[#61705f]">{formatClock(start)} – {formatClock(end)}</p></div>
                  <div className="min-w-0"><p className="break-words font-semibold">{booking.customerId?.name ?? "Customer"}</p><p className="break-words text-xs leading-5 text-[#61705f]">{[booking.tableId?.name, booking.customerId?.phone, booking.bookingReference].filter(Boolean).join(" · ")}</p></div>
                  <div className="flex items-baseline gap-3 xl:block"><p className={`font-semibold tabular-nums ${cancelled ? "text-[#61705f] line-through" : ""}`}>{formatPkr(booking.totalPrice)}</p><p className={`text-xs font-semibold leading-5 ${cancelled ? "text-[#61705f]" : paid ? "text-emerald-800" : "text-[#8a4b08]"}`}>{cancelled ? "Cancelled" : paid ? "Confirmed, paid" : "Confirmed, not paid"}</p></div>
                  <div className="flex items-center gap-4 xl:justify-end">
                    {!cancelled && !paid && (
                      <>
                        <button type="button" disabled={busyId !== ""} onClick={() => markPaid(booking)} className={`${primaryButton} !px-4 !py-2.5`}>{busyId === booking._id ? "Saving…" : "Mark paid"}</button>
                        {booking.bookingStatus !== "completed" && <button type="button" disabled={busyId !== ""} onClick={() => cancel(booking)} className={`tap rounded px-2 font-semibold text-red-700 underline-offset-2 hover:underline disabled:opacity-50 ${focusRing}`}>Cancel</button>}
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          {matches.length > limit && <div className="border-t border-[#17201b]/6 p-4 text-center"><button type="button" onClick={() => setLimit((value) => value + PAGE_SIZE)} className={secondaryButton}>Show more</button></div>}
        </section>
      )}
      {confirmDialog}
    </div>
  );
}
