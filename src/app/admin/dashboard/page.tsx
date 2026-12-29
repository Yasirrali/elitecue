"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Phone, Plus, RefreshCw } from "lucide-react";
import { Stat, card, focusRing, fetchAdminJson } from "@/components/admin-ui";
import type { DashboardBooking, DashboardData, DashboardTable } from "@/lib/dashboard";
import { formatPkr } from "@/lib/pricing";
import { addDays, formatClock, formatDate, formatTime, slotTimestamp } from "@/lib/schedule";
import { WeekChart } from "./week-chart";

const REFRESH_MS = 60_000;

const states = {
  in_use: { label: "In use", dot: "bg-[#17442c]" },
  booked: { label: "Booked now", dot: "bg-[#188447]" },
  free: { label: "Free", dot: "border-2 border-[#188447] bg-white" },
  maintenance: { label: "Maintenance", dot: "bg-[#b7791f]" },
} as const;

function tableDetail(table: DashboardTable) {
  const next = table.nextStart === null ? "" : `Next booking ${formatClock(table.nextStart)}`;
  if (table.state === "in_use") return [`${table.customerName}, since ${formatClock(table.since ?? 0)}`, next];
  if (table.state === "booked") return [`${table.customerName}, until ${formatClock(table.until ?? 0)}`, next];
  if (table.state === "maintenance") return ["Closed to bookings", next];
  return [next || "No more bookings today", ""];
}

function Schedule({ data }: { data: DashboardData }) {
  const { openingMinute, closingMinute } = data.hours;
  const opens = slotTimestamp(data.today, openingMinute);
  const closes = slotTimestamp(data.today, closingMinute);
  const hourMarks = Array.from({ length: Math.floor((closingMinute - openingMinute) / 120) + 1 }, (_, index) => openingMinute + index * 120);
  const position = (timestamp: number) => (Math.min(Math.max(timestamp, opens), closes) - opens) / (closes - opens) * 100;
  const showNow = data.now >= opens && data.now <= closes;

  // On narrow screens, open the schedule at the current time instead of 10 AM.
  const scroller = useRef<HTMLDivElement>(null);
  const initialPosition = useRef(position(data.now));
  useEffect(() => {
    const element = scroller.current;
    if (element) {
      // 80px of table names on the left stay in view, plus 24px of space on the right.
      element.scrollLeft = ((element.scrollWidth - 104) * initialPosition.current) / 100 - (element.clientWidth - 80) / 3;
    }
  }, []);

  return (
    <section className={`${card} p-5`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-bold">Today’s schedule <span className="ml-1 text-sm font-normal text-[#61705f]">{Math.round(data.bookedShare * 100)}% of table time booked</span></h2>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#61705f]">
          <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded bg-[#cfe9d7]" />Booking</span>
          <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded bg-[#e6ebe7]" />Finished</span>
          <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded bg-[#17442c]" />Live session</span>
        </div>
      </div>
      <div ref={scroller} className="mt-5 overflow-x-auto pb-1">
        <div className="min-w-[760px]">
          <div className="mr-6 flex h-5 text-xs text-[#61705f]">
            <span className="sticky left-0 z-10 mr-6 w-14 shrink-0 bg-white sm:w-[72px]" />
            <div className="relative w-full">
              {hourMarks.map((minute) => (
                <span key={minute} className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${position(slotTimestamp(data.today, minute))}%` }}>{formatTime(minute).replace(":00", "")}</span>
              ))}
            </div>
          </div>
          {data.tables.map((table) => (
            <div key={table.id} className="flex items-center border-t border-[#17201b]/6 py-2">
              <p className="sticky left-0 z-10 -my-2 flex w-20 shrink-0 items-center self-stretch bg-white pr-2 text-sm font-semibold sm:w-24"><span className="min-w-0 break-words">{table.name}</span></p>
              <div className={`relative mr-6 h-11 flex-1 rounded-lg ${table.state === "maintenance" ? "bg-[#f7f1e6]" : "bg-[#f5f8f5]"}`}>
                {hourMarks.map((minute) => <i key={minute} className="absolute inset-y-0 w-px bg-[#17201b]/6" style={{ left: `${position(slotTimestamp(data.today, minute))}%` }} />)}
                {table.state === "maintenance" && <span className="absolute inset-y-0 left-3 flex items-center text-xs text-[#7a5316]">Maintenance</span>}
                {data.todayBookings.filter((booking) => booking.tableId === table.id).map((booking) => (
                  <div
                    key={booking.id}
                    title={`${booking.customerName}, ${formatClock(booking.start)} – ${formatClock(booking.end)}, ${formatPkr(booking.total)}`}
                    className={`absolute inset-y-1 overflow-hidden rounded-md border border-white px-1.5 py-0.5 text-xs leading-4 font-semibold ${booking.end <= data.now ? "bg-[#e6ebe7] text-[#56635a]" : "bg-[#cfe9d7] text-[#123a25]"}`}
                    style={{ left: `${position(booking.start)}%`, width: `${position(booking.end) - position(booking.start)}%` }}
                  >
                    <span className="line-clamp-2">{booking.customerName}</span>
                  </div>
                ))}
                {table.state === "in_use" && table.since !== null && (
                  <div title={`${table.customerName}, live since ${formatClock(table.since)}`} className="absolute inset-y-1 min-w-1.5 overflow-hidden rounded-md border border-white bg-[#17442c] px-1.5 py-0.5 text-xs leading-4 font-semibold text-white" style={{ left: `${position(table.since)}%`, width: `${position(data.now) - position(table.since)}%` }}>
                    <span className="line-clamp-2">{table.customerName}</span>
                  </div>
                )}
                {showNow && <i className="absolute -inset-y-2 w-0.5 bg-[#c2410c]" style={{ left: `${position(data.now)}%` }} />}
              </div>
            </div>
          ))}
          {showNow && (
            <div className="mr-6 flex"><span className="sticky left-0 z-10 mr-6 w-14 shrink-0 bg-white sm:w-[72px]" /><div className="relative h-5 w-full">
              <span className="absolute -translate-x-1/2 whitespace-nowrap text-xs font-semibold text-[#c2410c]" style={{ left: `${position(data.now)}%` }}>Now {formatClock(data.now)}</span>
            </div></div>
          )}
        </div>
      </div>
    </section>
  );
}

function Upcoming({ bookings, today }: { bookings: DashboardBooking[]; today: string }) {
  const dayName = ({ day, start }: DashboardBooking) => {
    // Early-hours bookings belong to the night before, so say so.
    const afterMidnight = start >= slotTimestamp(day, 24 * 60);
    if (afterMidnight && day === today) return "Tonight";
    const name = day === today ? "Today" : day === addDays(today, 1) ? "Tomorrow" : formatDate(day, { weekday: "short", day: "numeric", month: "short" });
    return afterMidnight ? `${name}, late` : name;
  };

  return (
    <section className={`${card} p-5`}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-bold">Coming up</h2>
        <Link href="/admin/bookings" className={`tap rounded text-xs font-semibold text-[#17442c] underline-offset-2 hover:underline ${focusRing}`}>All bookings</Link>
      </div>
      {bookings.length ? (
        <ul className="mt-3 divide-y divide-[#17201b]/6">
          {bookings.map((booking) => (
            <li key={booking.id} className="flex items-center gap-4 py-3 text-sm">
              <div className="w-20 shrink-0 sm:w-24">
                <p className="font-bold tabular-nums">{formatClock(booking.start)}</p>
                <p className="text-xs text-[#61705f]">{dayName(booking)}</p>
              </div>
              <div className="min-w-0 flex-1">
                <p className="break-words font-semibold">{booking.customerName}</p>
                <p className="text-xs text-[#61705f]">{booking.tableName} · {Math.round((booking.end - booking.start) / 60_000)} min · {formatPkr(booking.total)}</p>
              </div>
              {booking.customerPhone && (
                <a href={`tel:${booking.customerPhone.replace(/[^\d+]/g, "")}`} aria-label={`Call ${booking.customerName}`} title={booking.customerPhone} className={`grid h-11 w-11 shrink-0 place-items-center rounded-full border border-[#17201b]/10 text-[#17442c] hover:border-[#188447] ${focusRing}`}><Phone size={16} /></a>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 rounded-xl bg-[#f5f8f5] p-5 text-sm text-[#61705f]">No reservations in the next 7 days.</p>
      )}
    </section>
  );
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const load = () => fetchAdminJson<DashboardData>("/api/dashboard", controller.signal)
      .then((result) => { setData(result); setError(false); })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return;
        console.error("Unable to load dashboard", caught);
        setError(true);
      });
    void load();
    const interval = setInterval(load, REFRESH_MS);
    return () => { controller.abort(); clearInterval(interval); };
  }, [reload]);

  const refresh = () => setReload((value) => value + 1);
  const openTables = data?.tables.filter((table) => table.state !== "maintenance") ?? [];
  const inUse = openTables.filter((table) => table.state !== "free").length;
  const toCome = data?.todayBookings.filter((booking) => booking.start > data.now).length ?? 0;
  const todayValue = data?.todayBookings.reduce((sum, booking) => sum + booking.total, 0) ?? 0;

  return (
    <div className="mx-auto max-w-[1400px]">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black tracking-tight">{data ? formatDate(data.today, { weekday: "long", day: "numeric", month: "long" }) : "Dashboard"}</h1>
          <p className="mt-1 text-sm text-[#61705f]">{data ? `Updated ${formatClock(data.now)}. Refreshes every minute.` : "Loading today’s figures…"}</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={refresh} className={`flex items-center gap-2 rounded-full border border-[#17201b]/12 bg-white px-4 py-3 text-sm font-semibold hover:border-[#188447] ${focusRing}`}><RefreshCw size={15} /> Refresh</button>
          <Link href="/booking" className={`flex items-center gap-2 rounded-full bg-[#17442c] px-5 py-3 text-sm font-bold text-white hover:bg-[#21643e] ${focusRing}`}><Plus size={16} /> New booking</Link>
        </div>
      </div>

      {error && (
        <p role="alert" className="mb-5 rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">
          {data ? "Couldn’t refresh. These figures may be out of date." : "Couldn’t load the dashboard."} <button type="button" onClick={refresh} className="tap underline">Try again</button>
        </p>
      )}

      {!data ? !error && (
        <div role="status" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <span className="sr-only">Loading dashboard</span>
          {[1, 2, 3, 4].map((item) => <div key={item} className="h-36 animate-pulse rounded-2xl bg-white" />)}
          <div className="h-72 animate-pulse rounded-2xl bg-white sm:col-span-2 xl:col-span-4" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5">
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            <Stat label="Tables in use now" value={`${inUse} of ${openTables.length}`} note={data.tables.length > openTables.length ? `${data.tables.length - openTables.length} under maintenance` : "All tables open"} />
            <Stat label="Bookings today" value={String(data.todayBookings.length)} note={`${toCome} still to come${data.cancelledToday ? `, ${data.cancelledToday} cancelled` : ""}. Worth ${formatPkr(todayValue)}`} />
            <Stat label="Revenue today" value={formatPkr(data.revenue.total)} note={`${data.revenue.count} ${data.revenue.count === 1 ? "payment" : "payments"} received at the counter`} />
            <Link href="/admin/payments" className={`rounded-2xl ${focusRing}`}><Stat label="Still to collect" value={formatPkr(data.toCollect.total)} note={data.toCollect.count ? `${data.toCollect.count} unpaid. Open Payments` : "Everything is paid"} /></Link>
          </div>

          <Schedule data={data} />

          <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-2">
            <Upcoming bookings={data.upcoming} today={data.today} />
            <div className="grid grid-cols-1 gap-5">
              <section className={`${card} p-5`}>
                <div className="flex items-baseline justify-between gap-3">
                  <h2 className="font-bold">Tables right now</h2>
                  <Link href="/admin/tables" className={`tap rounded text-xs font-semibold text-[#17442c] underline-offset-2 hover:underline ${focusRing}`}>Manage tables</Link>
                </div>
                <ul className="mt-3 divide-y divide-[#17201b]/6">
                  {data.tables.map((table) => {
                    const [detail, next] = tableDetail(table);
                    return (
                      <li key={table.id} className="flex items-center justify-between gap-4 py-3 text-sm">
                        <div className="min-w-0"><p className="font-semibold">{table.name}</p><p className="break-words text-xs leading-5 text-[#61705f]">{[detail, next].filter(Boolean).join(" · ")}</p></div>
                        <span className="flex shrink-0 items-center gap-2 text-xs font-semibold"><i className={`h-2.5 w-2.5 rounded-full ${states[table.state].dot}`} />{states[table.state].label}</span>
                      </li>
                    );
                  })}
                </ul>
              </section>
              <WeekChart days={data.days} today={data.today} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
