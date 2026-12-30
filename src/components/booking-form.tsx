"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Check } from "lucide-react";
import { useClubSettings } from "@/components/club-settings-provider";
import { PageHeading, container, panel, primaryButton, secondaryButton, textLink } from "@/components/site-ui";
import { loadAvailability, type Availability } from "@/lib/availability";
import { club } from "@/lib/club";
import { saveBooking } from "@/lib/my-bookings";
import {
  BOOKING_DURATIONS, DEFAULT_DURATION, calculateTotal, formatCalculation, formatPkr, isBookingDuration,
} from "@/lib/pricing";
import {
  SLOT_MINUTES, addDays, formatDate, formatHours, formatTime, getClubToday, getDayPeriods, slotTimestamp, slotToDateTime,
} from "@/lib/schedule";

type LoadedAvailability = { key: string; data: Availability | null };
type ConfirmedBooking = {
  reference: string; total: number; table: string; day: string; start: number; duration: number;
};

const DAYS_SHOWN = 7;

function optionClass(selected: boolean) {
  return `rounded-xl border ${
    selected
      ? "border-baize bg-baize text-white"
      : "border-[#17201b]/20 bg-white hover:border-baize disabled:cursor-not-allowed disabled:border-[#e8eee9] disabled:bg-[#f3f6f3] disabled:text-[#9aa69d]"
  }`;
}

function dayLabel(date: string) {
  return formatDate(date, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
}

function timeRange(start: number, duration: number) {
  return `${formatTime(start)} – ${formatTime(start + duration)}`;
}

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="border-t border-[#17201b]/10 p-5 first:border-t-0 sm:p-8">
      <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
      {note && <p className="mt-1 text-sm text-muted">{note}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-3 text-sm">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right font-semibold">{value}</dd>
    </div>
  );
}

export function BookingForm() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { bfcacheId } = useRouter();
  const linkedDuration = Number(searchParams.get("duration"));
  const linkedTable = searchParams.get("table") ?? "";
  const settings = useClubSettings();
  const { ratePerMinute, closingMinute } = settings;
  const [today] = useState(() => {
    const clubDay = getClubToday();
    return slotTimestamp(clubDay, closingMinute) > Date.now() ? clubDay : addDays(clubDay, 1);
  });
  const [day, setDay] = useState(today);
  const [duration, setDuration] = useState<number>(
    isBookingDuration(linkedDuration) ? linkedDuration : DEFAULT_DURATION,
  );
  const [chosenPeriod, setChosenPeriod] = useState<string | null>(null);
  const [chosenStart, setChosenStart] = useState<number | null>(null);
  const [chosenTableId, setChosenTableId] = useState(linkedTable);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState<ConfirmedBooking | null>(null);
  const [reload, setReload] = useState(0);
  const [loaded, setLoaded] = useState<LoadedAvailability | null>(null);

  // Next keeps this page in memory after the customer leaves it. Coming back through a link uses
  // that link's table and length, and clears an old confirmation. Going back changes nothing.
  const arrival = `${bfcacheId}?${searchParams}`;
  const [lastArrival, setLastArrival] = useState(arrival);
  if (pathname === "/booking" && arrival !== lastArrival) {
    setLastArrival(arrival);
    if (confirmed && !searchParams.has("booked")) bookAnother();
    if (isBookingDuration(linkedDuration)) setDuration(linkedDuration);
    if (linkedTable) setChosenTableId(linkedTable);
  }

  const requestKey = `${day}|${reload}`;
  useEffect(() => {
    const controller = new AbortController();
    loadAvailability(day, controller.signal)
      .then((data) => setLoaded({ key: requestKey, data }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        console.error("Unable to load availability", error);
        setLoaded({ key: requestKey, data: null });
      });
    return () => controller.abort();
  }, [day, requestKey]);

  const loading = loaded?.key !== requestKey;
  const availability = loading ? null : loaded.data;
  const openTables = availability?.tables.filter((table) => table.open) ?? [];

  function freeTables(start: number) {
    if (!availability || start + duration > closingMinute) return [];
    const from = slotTimestamp(day, start);
    const to = slotTimestamp(day, start + duration);
    if (from <= availability.now) return [];
    return openTables.filter((table) =>
      !availability.busy.some((slot) => slot.tableId === table.id && slot.start < to && slot.end > from),
    );
  }

  const periods = getDayPeriods(settings).map((period) => {
    const slots = [];
    for (let start = period.from; start < period.to; start += SLOT_MINUTES) {
      if (start + duration <= closingMinute) slots.push({ start, free: freeTables(start).length > 0 });
    }
    return { label: period.label, slots, open: slots.some((slot) => slot.free) };
  });
  const period = periods.find((item) => item.label === chosenPeriod)
    ?? periods.find((item) => item.open)
    ?? periods[0];
  const dayIsFull = Boolean(availability) && !periods.some((item) => item.open);

  const tablesAtStart = chosenStart === null ? [] : freeTables(chosenStart);
  const start = tablesAtStart.length ? chosenStart : null;
  const table = chosenTableId
    ? tablesAtStart.find((item) => item.id === chosenTableId)
    : tablesAtStart[0];

  const days = Array.from({ length: DAYS_SHOWN }, (_, index) => addDays(today, index));
  const missing = start === null ? "Choose a start time to continue." : !table ? "Choose a table to continue." : "";

  function changeDay(value: string) {
    if (!value || value < today) return;
    setDay(value);
    setChosenPeriod(null);
    setChosenStart(null);
    setMessage("");
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (start === null || !table || submitting) return;
    setSubmitting(true);
    setMessage("");
    try {
      const response = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tableId: table.id,
          ...slotToDateTime(day, start),
          durationMinutes: duration,
          customerName: name,
          customerEmail: email,
          customerPhone: phone,
          paymentMethod: "cash",
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setMessage(data.error ?? "Booking could not be completed.");
        if (response.status === 409) setReload((value) => value + 1);
        return;
      }
      saveBooking({ reference: data.booking.bookingReference, email: email.trim().toLowerCase() });
      setConfirmed({
        reference: data.booking.bookingReference,
        total: data.booking.totalPrice,
        table: table.name,
        day,
        start,
        duration,
      });
      // Its own address, so that "Book a table" in the header leads to a new form from here.
      window.history.replaceState(null, "", "/booking?booked=1");
      window.scrollTo({ top: 0 });
    } catch (error) {
      console.error("Booking request failed", error);
      setMessage("We couldn’t reach the booking system. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  function bookAnother() {
    setConfirmed(null);
    setChosenStart(null);
    setChosenTableId("");
    setReload((value) => value + 1);
  }

  if (confirmed) {
    return (
      <div className="mx-auto w-full max-w-[600px] px-5 pb-20 pt-10 sm:pt-14">
        <div role="status" className={`${panel} p-6 sm:p-9`}>
          <span className="grid h-12 w-12 place-items-center rounded-full bg-baize text-white"><Check size={24} /></span>
          <h1 className="mt-6 font-display text-3xl font-semibold tracking-tight">Your table is booked</h1>
          <p className="mt-3 text-sm leading-6 text-muted">Give the reference below at the counter. You pay when you arrive. It’s also saved in <Link href="/account" className={textLink}>My bookings</Link> on this device.</p>
          <dl className="mt-6 divide-y divide-[#17201b]/10 border-y border-[#17201b]/10">
            <SummaryRow label="Reference" value={confirmed.reference} />
            <SummaryRow label="Date" value={dayLabel(slotToDateTime(confirmed.day, confirmed.start).date)} />
            <SummaryRow label="Time" value={timeRange(confirmed.start, confirmed.duration)} />
            <SummaryRow label="Duration" value={`${confirmed.duration} min`} />
            <SummaryRow label="Table" value={confirmed.table} />
            <SummaryRow label="Total to pay at the club" value={formatPkr(confirmed.total)} />
          </dl>
          <div className="mt-7 flex flex-wrap gap-3">
            <a href={club.directionsHref} target="_blank" rel="noopener noreferrer" className={primaryButton}>Get directions</a>
            <button type="button" onClick={bookAnother} className={secondaryButton}>Book another table</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`${container} pb-20 pt-10 sm:pt-14`}>
      <PageHeading title="Book a table">
        Open daily, {formatHours(settings)}. {formatPkr(ratePerMinute)} per minute ({formatPkr(ratePerMinute * 60)} per hour) on every table.
      </PageHeading>

      <form onSubmit={submit} className="mt-9 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_350px]">
        <div className={`${panel} min-w-0`}>
          <Section title="Date">
            <div role="group" aria-label="Date" className="grid grid-cols-7 gap-1 max-[359px]:grid-cols-[1.4fr_repeat(6,1fr)] sm:gap-2">
              {days.map((value, index) => (
                <button key={value} type="button" aria-pressed={day === value} aria-label={dayLabel(value)} onClick={() => changeDay(value)} className={`${optionClass(day === value)} py-3 text-center`}>
                  <span className="block text-xs opacity-75">{index === 0 ? "Today" : formatDate(value, { weekday: "short" })}</span>
                  <span className="mt-0.5 block text-lg font-semibold sm:text-xl">{formatDate(value, { day: "numeric" })}</span>
                  <span className="block text-xs opacity-75">{formatDate(value, { month: "short" })}</span>
                </button>
              ))}
            </div>
            <label className="mt-4 flex flex-wrap items-center gap-3 text-sm text-muted">
              Or pick a later date
              <input id="booking-date" type="date" value={day} min={today} onChange={(event) => changeDay(event.target.value)} className="booking-input !min-h-0 !w-auto !py-2" />
            </label>
          </Section>

          <Section title="Duration">
            <div role="group" aria-label="Duration" className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {BOOKING_DURATIONS.map((value) => (
                <button key={value} type="button" aria-pressed={duration === value} onClick={() => setDuration(value)} className={`${optionClass(duration === value)} py-3 text-center`}>
                  <span className="block text-sm font-semibold">{value} min</span>
                  <span className="mt-0.5 block text-xs opacity-75">{formatPkr(calculateTotal(value, ratePerMinute))}</span>
                </button>
              ))}
            </div>
          </Section>

          <Section title="Start time" note={availability && !dayIsFull ? "Crossed-out times are already booked or have passed." : undefined}>
            {loading ? (
              <div role="status" className="h-[172px] animate-pulse rounded-xl bg-[#edf3ee]"><span className="sr-only">Loading times…</span></div>
            ) : !availability ? (
              <div role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800">
                We couldn’t load the available times. <button type="button" onClick={() => setReload((value) => value + 1)} className="rounded font-semibold underline">Try again</button>
              </div>
            ) : dayIsFull ? (
              <p className="rounded-xl bg-[#edf3ee] p-4 text-sm leading-6">
                {openTables.length
                  ? "No tables are free for this long on this day. Try a shorter session or another date."
                  : <>Online booking is closed right now. Call us on <a href={club.phoneHref} className="whitespace-nowrap font-semibold underline">{club.phone}</a>.</>}
              </p>
            ) : (
              <>
                <div role="group" aria-label="Time of day" className="grid grid-cols-2 gap-1 rounded-xl bg-[#e8ede9] p-1 sm:grid-cols-4">
                  {periods.map((item) => (
                    <button key={item.label} type="button" disabled={!item.open} aria-pressed={item.label === period.label} onClick={() => setChosenPeriod(item.label)} className={`rounded-lg px-3 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:text-[#9aa69d] ${item.label === period.label ? "bg-white shadow-sm" : "text-muted hover:text-foreground"}`}>
                      {item.label}
                    </button>
                  ))}
                </div>
                <div role="group" aria-label={`${period.label} start times`} className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-5">
                  {period.slots.map((slot) => (
                    <button key={slot.start} type="button" disabled={!slot.free} aria-pressed={start === slot.start} onClick={() => { setChosenStart(slot.start); setMessage(""); }} className={`${optionClass(start === slot.start)} py-3 text-sm font-semibold tabular-nums disabled:line-through`}>
                      {formatTime(slot.start)}
                    </button>
                  ))}
                </div>
                {period.slots.some((slot) => slot.start >= 24 * 60) && (
                  <p className="mt-4 text-sm text-muted">Times from 12:00 AM are after midnight, on {dayLabel(addDays(day, 1))}.</p>
                )}
                {chosenStart !== null && start === null && (
                  <p role="status" className="mt-4 text-sm font-semibold text-[#9a5b10]">{formatTime(chosenStart)} isn’t free for {duration} min. Please choose another time.</p>
                )}
              </>
            )}
          </Section>

          {start !== null && (
            <Section title="Table" note={`Free from ${formatTime(start)} to ${formatTime(start + duration)}.`}>
              <div role="group" aria-label="Table" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {openTables.map((item) => {
                  const free = tablesAtStart.some((candidate) => candidate.id === item.id);
                  return (
                    <button key={item.id} type="button" disabled={!free} aria-pressed={table?.id === item.id} onClick={() => setChosenTableId(item.id)} className={`${optionClass(table?.id === item.id)} px-4 py-3.5 text-left`}>
                      <span className="block text-sm font-semibold">{item.name}</span>
                      <span className="mt-0.5 block text-xs opacity-75">{free ? "Available" : "Booked"}</span>
                    </button>
                  );
                })}
              </div>
            </Section>
          )}

          <Section title="Your details">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="grid gap-2 text-sm font-semibold sm:col-span-2">
                Full name
                <input value={name} onChange={(event) => setName(event.target.value)} required minLength={2} autoComplete="name" className="booking-input" />
              </label>
              <label className="grid gap-2 text-sm font-semibold">
                Phone number
                <input value={phone} onChange={(event) => setPhone(event.target.value)} required minLength={7} type="tel" placeholder="03XX XXXXXXX" autoComplete="tel" className="booking-input" />
              </label>
              <label className="grid gap-2 text-sm font-semibold">
                Email address
                <input value={email} onChange={(event) => setEmail(event.target.value)} required type="email" autoComplete="email" className="booking-input" />
              </label>
            </div>
          </Section>
        </div>

        <aside aria-label="Your booking" className={`${panel} p-6 lg:sticky lg:top-24`}>
          <h2 className="text-lg font-semibold tracking-tight">Your booking</h2>
          <dl className="mt-3 divide-y divide-[#17201b]/10">
            <SummaryRow label="Date" value={dayLabel(start === null ? day : slotToDateTime(day, start).date)} />
            <SummaryRow label="Time" value={start === null ? "Not chosen" : timeRange(start, duration)} />
            <SummaryRow label="Table" value={table?.name ?? "Not chosen"} />
            <SummaryRow label="Duration" value={`${duration} min`} />
          </dl>
          <div aria-live="polite" className="border-t border-[#17201b]/10 pt-4">
            <p className="flex items-baseline justify-between gap-4"><span className="font-semibold">Total</span><b className="text-2xl font-semibold tabular-nums tracking-tight">{formatPkr(calculateTotal(duration, ratePerMinute))}</b></p>
            <p className="mt-1 text-right text-sm text-muted">{formatCalculation(duration, ratePerMinute)}</p>
          </div>
          {message && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">{message}</p>}
          <button type="submit" disabled={Boolean(missing) || submitting} className={`mt-6 w-full !py-3.5 ${primaryButton}`}>
            {submitting ? "Booking…" : "Confirm booking"}
          </button>
          <p className="mt-3 text-center text-sm text-muted">{missing || "No online payment. Pay at the club."}</p>
          <p className="mt-5 border-t border-[#17201b]/10 pt-4 text-center text-sm text-muted">
            Need help? <Link href="/contact" className={textLink}>Contact the club</Link>
          </p>
        </aside>
      </form>
    </div>
  );
}
