"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CalendarDays, Plus } from "lucide-react";
import { formatPkr } from "@/lib/pricing";

type Booking = { _id: string; bookingReference: string; startTime: string; endTime: string; totalPrice: number; bookingStatus: string; customerId?: { name?: string }; tableId?: { name?: string } };

export default function BookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/bookings")
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? "Unable to load bookings.");
        setBookings(data.bookings ?? []);
      })
      .catch((caught: unknown) => setError(caught instanceof Error ? caught.message : "Unable to load bookings."))
      .finally(() => setLoading(false));
  }, []);

  async function cancelBooking(booking: Booking) {
    if (!window.confirm(`Cancel booking ${booking.bookingReference}?`)) return;
    setBusyId(booking._id);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/admin/bookings/${booking._id}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Unable to cancel booking.");
      setBookings((current) => current.map((item) =>
        item._id === booking._id ? { ...item, bookingStatus: "cancelled" } : item,
      ));
      setMessage(`Booking ${booking.bookingReference} was cancelled.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to cancel booking.");
    } finally {
      setBusyId("");
    }
  }

  return (
    <div>
      <div className="mb-7 flex items-end justify-between"><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-[#16884b]">Reservations</p><h1 className="mt-2 font-sans text-3xl font-black tracking-tight">Bookings</h1></div><Link href="/booking" className="flex items-center gap-2 rounded-full bg-[#17442c] px-5 py-3 text-sm font-bold text-white"><Plus size={16} /> New booking</Link></div>
      {message && <p role="status" className="mb-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">{message}</p>}
      {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</p>}
      <div className="overflow-hidden rounded-2xl border border-[#17201b]/8 bg-white">
        <div className="grid grid-cols-[1fr_1fr_1fr_110px_110px_80px] border-b border-[#17201b]/8 px-5 py-4 text-xs font-bold uppercase tracking-[0.12em] text-[#8a918d]"><span>Reference</span><span>Customer / Table</span><span>Time</span><span>Total</span><span>Status</span><span>Action</span></div>
        {loading ? <div className="p-10 text-sm text-[#8a918d]">Loading bookings…</div> : bookings.length ? bookings.map((booking) => (
          <div key={booking._id} className="grid grid-cols-[1fr_1fr_1fr_110px_110px_80px] items-center border-b border-[#17201b]/6 px-5 py-4 text-sm last:border-0">
            <span className="font-semibold">{booking.bookingReference}</span>
            <span><b>{booking.customerId?.name ?? "Customer"}</b><small className="ml-2 text-[#8a918d]">{booking.tableId?.name}</small></span>
            <span>{new Date(booking.startTime).toLocaleTimeString("en-PK", { hour: "2-digit", minute: "2-digit" })} – {new Date(booking.endTime).toLocaleTimeString("en-PK", { hour: "2-digit", minute: "2-digit" })}</span>
            <span className="font-semibold">{formatPkr(booking.totalPrice)}</span>
            <span className="font-bold capitalize text-emerald-700">{booking.bookingStatus}</span>
            <button type="button" disabled={busyId === booking._id || ["cancelled", "completed"].includes(booking.bookingStatus)} onClick={() => void cancelBooking(booking)} className="text-xs font-bold text-red-700 disabled:opacity-40">Cancel</button>
          </div>
        )) : <div className="grid min-h-56 place-items-center text-center"><div><CalendarDays className="mx-auto text-[#aab1ad]" /><p className="mt-3 text-sm text-[#8a918d]">No bookings found</p></div></div>}
      </div>
    </div>
  );
}
