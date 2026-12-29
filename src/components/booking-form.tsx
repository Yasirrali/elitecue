"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft, ArrowRight, BadgeCheck, CalendarDays, Check, Clock3,
  Coins, ShieldCheck, Sparkles, Table2, Timer, UserRound,
} from "lucide-react";
import { WebsiteHeader } from "@/components/website-header";
import {
  BOOKING_DURATIONS, DEFAULT_DURATION, RATE_PER_MINUTE, calculateTotal, formatCalculation, formatPkr, isBookingDuration,
} from "@/lib/pricing";

type Table = { _id: string; tableNumber: number; name: string; status: string; isActive: boolean };
type ConfirmedBooking = { bookingReference: string; totalPrice: number };

const steps = [
  ["Date", CalendarDays],
  ["Start time", Clock3],
  ["Table", Table2],
  ["Duration", Timer],
  ["Your details", UserRound],
  ["Review", BadgeCheck],
] as const;

function StepIntro({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return (
    <div className="mb-7">
      <p className="text-[10px] font-extrabold uppercase tracking-[.2em] text-[#188447]">{eyebrow}</p>
      <h2 className="mt-2 text-2xl font-black tracking-[-.04em] text-[#111c16] sm:text-[28px]">{title}</h2>
      <p className="mt-2 text-sm leading-6 text-[#748178]">{description}</p>
    </div>
  );
}

export function BookingForm() {
  const requestedDuration = Number(useSearchParams().get("duration"));
  const [step, setStep] = useState(1);
  const [tables, setTables] = useState<Table[]>([]);
  const [tablesLoading, setTablesLoading] = useState(true);
  const [tablesError, setTablesError] = useState("");
  const [date, setDate] = useState("");
  const [minDate, setMinDate] = useState("");
  const [time, setTime] = useState("");
  const [tableId, setTableId] = useState("");
  const [duration, setDuration] = useState<number>(isBookingDuration(requestedDuration) ? requestedDuration : DEFAULT_DURATION);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [confirmed, setConfirmed] = useState<ConfirmedBooking | null>(null);

  useEffect(() => {
    const todayText = new Date().toISOString().slice(0, 10);
    let active = true;
    fetch("/api/tables")
      .then((response) => {
        if (!response.ok) throw new Error("Unable to load table availability");
        return response.json();
      })
      .then((data) => {
        if (!active) return;
        setTables(data.tables ?? []);
        setDate(todayText);
        setMinDate(todayText);
      })
      .catch((error: unknown) => {
        console.error("Unable to initialize the booking form", error);
        if (active) {
          setDate(todayText);
          setMinDate(todayText);
          setTablesError("Unable to load table availability. Please refresh and try again.");
        }
      })
      .finally(() => {
        if (active) setTablesLoading(false);
      });
    return () => { active = false; };
  }, []);

  const selectedTable = tables.find((table) => table._id === tableId);
  const total = calculateTotal(duration);
  const times = ["10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00", "17:00", "18:00", "19:00", "20:00", "21:00", "22:00", "23:00"];

  async function submitBooking() {
    if (!selectedTable) {
      setMessage("Please select a valid table before confirming.");
      return;
    }

    setLoading(true);
    setMessage("");
    try {
      const response = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tableId: selectedTable._id,
          date,
          startTime: time,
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
        return;
      }
      setConfirmed(data.booking);
      setStep(7);
    } catch (error) {
      console.error("Booking request failed", error);
      setMessage("We couldn’t reach the club booking system. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  const canContinue = useMemo(() => {
    if (step === 1) return Boolean(date);
    if (step === 2) return Boolean(time);
    if (step === 3) return Boolean(selectedTable);
    if (step === 4) return Boolean(duration);
    if (step === 5) return name.trim().length >= 2 && email.includes("@") && phone.trim().length >= 7;
    return true;
  }, [step, date, time, selectedTable, duration, name, email, phone]);

  return (
    <main className="min-h-screen bg-[#07120d] text-[#111c16]">
      <WebsiteHeader />
      <div className="booking-backdrop min-h-screen px-4 pb-16 pt-28 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-[1240px]">
          <Link href="/" className="mb-6 inline-flex items-center gap-2 text-xs font-bold text-white/55 transition hover:text-[#7af4a5]">
            <ArrowLeft size={15} /> Back to Elite Break
          </Link>

          <div className="mb-7 flex flex-col justify-between gap-5 md:flex-row md:items-end">
            <div>
              <p className="mb-3 inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-[.24em] text-[#7af4a5]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#55ef91]" /> Reservations · Karachi
              </p>
              <h1 className="max-w-3xl text-4xl font-black leading-[.98] tracking-[-.06em] text-white sm:text-5xl lg:text-6xl">
                Your next frame<span className="text-[#55ef91]"> starts here.</span>
              </h1>
              <p className="mt-4 max-w-xl text-sm leading-6 text-white/55">
                Choose your session. We’ll have the table ready.
              </p>
            </div>
            <div className="hidden items-center gap-3 rounded-xl border border-white/10 bg-white/[.04] px-4 py-3 text-white/75 md:flex">
              <ShieldCheck size={18} className="text-[#55ef91]" />
              <span className="text-xs font-semibold">Reserve now · Pay at the club</span>
            </div>
          </div>

          <section className="overflow-hidden rounded-[24px] border border-white/10 bg-[#fbfdfb] shadow-[0_30px_90px_rgba(0,0,0,.32)]">
            {step < 7 && (
              <div className="border-b border-white/[.07] bg-[#10251a] px-5 py-5 text-white sm:px-8">
                <div className="mb-4 flex items-center justify-between">
                  <p className="text-[10px] font-extrabold uppercase tracking-[.19em] text-white/50">Reservation progress</p>
                  <p className="text-xs font-bold text-[#8dffb6]">0{step} <span className="text-white/35">/ 06</span></p>
                </div>
                <div className="grid grid-cols-6 gap-2">
                  {steps.map(([label, Icon], index) => {
                    const itemStep = index + 1;
                    const completed = itemStep < step;
                    const current = itemStep === step;
                    return (
                      <button
                        key={label}
                        type="button"
                        disabled={!completed}
                        onClick={() => setStep(itemStep)}
                        aria-current={current ? "step" : undefined}
                        className={`group flex min-w-0 items-center gap-2 border-t-2 pt-3 text-left transition ${
                          current ? "border-[#55ef91] text-[#8dffb6]" : completed ? "border-[#55ef91]/50 text-white/70 hover:text-white" : "border-white/10 text-white/30"
                        }`}
                      >
                        <Icon size={15} className="hidden shrink-0 sm:block" />
                        <span className="truncate text-[10px] font-bold sm:text-xs">{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {step < 7 ? (
              <>
                <div className="grid lg:grid-cols-[minmax(0,1fr)_340px]">
                  <div className="min-h-[480px] p-5 sm:p-8 lg:p-10">
                    {step === 1 && (
                      <div>
                        <StepIntro eyebrow="01 · Choose a day" title="When are you coming in?" description="Pick the date for your session. All times are shown in Karachi local time." />
                        <label htmlFor="booking-date" className="mb-2 block text-xs font-bold text-[#31443a]">Booking date</label>
                        <div className="relative max-w-sm">
                          <CalendarDays size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#188447]" />
                          <input id="booking-date" type="date" value={date} min={minDate} onChange={(event) => setDate(event.target.value)} className="booking-input pl-12" />
                        </div>
                        <div className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#edf6ef] px-3 py-2 text-[11px] font-semibold text-[#54705d]">
                          <Clock3 size={14} className="text-[#188447]" /> Open daily · 10:00 AM – 2:00 AM
                        </div>
                      </div>
                    )}

                    {step === 2 && (
                      <div>
                        <StepIntro eyebrow="02 · Start time" title="Choose your arrival time." description={`Select a start time for ${date || "your chosen day"}.`} />
                        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4">
                          {times.map((slot) => {
                            const selected = time === slot;
                            return (
                              <button key={slot} type="button" onClick={() => setTime(slot)} aria-pressed={selected} className={`booking-choice ${selected ? "booking-choice-active" : ""}`}>
                                <span className="font-bold">{slot}</span>
                                <span className={`text-[9px] font-bold uppercase tracking-[.1em] ${selected ? "text-[#a9ffc5]" : "text-[#87938a]"}`}>Choose</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {step === 3 && (
                      <div>
                        <StepIntro eyebrow="03 · Pick your table" title="Find your perfect baize." description="Championship-spec tables, set up and ready for your break." />
                        <div className="grid gap-3 sm:grid-cols-2">
                          {tablesLoading ? (
                            <p className="rounded-2xl border border-[#e1e9e2] bg-white p-5 text-sm text-[#748178]">Loading available tables…</p>
                          ) : tablesError ? (
                            <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">{tablesError}</p>
                          ) : tables.length === 0 ? (
                            <p className="rounded-2xl border border-[#e1e9e2] bg-white p-5 text-sm leading-6 text-[#748178]">
                              No tables are set up for online booking yet. Please contact the club to complete your reservation.
                            </p>
                          ) : tables.map((table) => {
                            const selected = tableId === table._id;
                            const unavailable = !table.isActive || table.status === "maintenance";
                            return (
                              <button key={table._id} type="button" disabled={unavailable} onClick={() => setTableId(table._id)} aria-pressed={selected} className={`group relative overflow-hidden rounded-2xl border p-5 text-left transition ${selected ? "border-[#27ad5e] bg-[#effaf2] ring-2 ring-[#55ef91]/20" : "border-[#e1e9e2] bg-white hover:border-[#9fd9b2] hover:shadow-[0_8px_24px_rgba(17,70,37,.08)]"} disabled:cursor-not-allowed disabled:opacity-45`}>
                                <div className="flex items-start justify-between">
                                  <span className={`grid h-11 w-11 place-items-center rounded-xl text-sm font-black ${selected ? "bg-[#17442c] text-[#8dffb6]" : "bg-[#eaf5ed] text-[#167341]"}`}>0{table.tableNumber}</span>
                                  {selected ? <Check size={19} className="text-[#16884b]" /> : <span className="rounded-full bg-[#eef4ef] px-2.5 py-1 text-[9px] font-bold uppercase tracking-[.1em] text-[#54705d]">Ready</span>}
                                </div>
                                <p className="mt-5 text-sm font-extrabold text-[#17271d]">{table.name}</p>
                                <div className="mt-2 flex items-center justify-between">
                                  <span className="text-[11px] text-[#79867d]">Championship cloth</span>
                                  <span className="text-xs font-extrabold text-[#188447]">{formatPkr(RATE_PER_MINUTE)}<span className="font-medium text-[#87938a]"> / min</span></span>
                                </div>
                                <span className="absolute -bottom-10 -right-7 h-24 w-24 rounded-full border border-[#55ef91]/20 transition group-hover:scale-125" />
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {step === 4 && (
                      <div>
                        <StepIntro eyebrow="04 · Time on the table" title="How long is your session?" description="Every table is the same price, so your total depends only on how long you play." />
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                          {BOOKING_DURATIONS.map((value) => {
                            const selected = duration === value;
                            return (
                              <button key={value} type="button" onClick={() => setDuration(value)} aria-pressed={selected} className={`rounded-2xl border p-5 text-left transition ${selected ? "border-[#27ad5e] bg-[#effaf2] ring-2 ring-[#55ef91]/20" : "border-[#e1e9e2] bg-white hover:border-[#9fd9b2]"}`}>
                                <span className={`grid h-9 w-9 place-items-center rounded-lg ${selected ? "bg-[#17442c] text-[#8dffb6]" : "bg-[#edf6ef] text-[#188447]"}`}><Timer size={17} /></span>
                                <span className="mt-4 block text-sm font-extrabold text-[#17271d]">{value} min</span>
                                <span className="mt-1 block text-[10px] text-[#79867d]">{formatPkr(calculateTotal(value))}</span>
                              </button>
                            );
                          })}
                        </div>
                        <p aria-live="polite" className="mt-6 text-lg font-extrabold text-[#17271d]">{formatCalculation(duration)}</p>
                      </div>
                    )}

                    {step === 5 && (
                      <div>
                        <StepIntro eyebrow="05 · Player details" title="Who’s joining us?" description="We’ll use these details to attach your reservation to your visit." />
                        <div className="grid max-w-xl gap-4">
                          <label className="grid gap-2 text-xs font-bold text-[#31443a]">
                            Full name
                            <input value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Alex Morgan" autoComplete="name" className="booking-input" />
                          </label>
                          <label className="grid gap-2 text-xs font-bold text-[#31443a]">
                            Email address
                            <input value={email} onChange={(event) => setEmail(event.target.value)} type="email" placeholder="you@example.com" autoComplete="email" className="booking-input" />
                          </label>
                          <label className="grid gap-2 text-xs font-bold text-[#31443a]">
                            Phone number
                            <input value={phone} onChange={(event) => setPhone(event.target.value)} type="tel" placeholder="03XX XXXXXXX" autoComplete="tel" className="booking-input" />
                          </label>
                        </div>
                      </div>
                    )}

                    {step === 6 && (
                      <div>
                        <StepIntro eyebrow="06 · Review" title="Ready for your next break?" description="Check your reservation details before you lock in the table." />
                        <div className="max-w-xl divide-y divide-[#e0e9e1] rounded-2xl border border-[#e0e9e1] bg-white px-5">
                          {[
                            ["Date", date],
                            ["Start time", time],
                            ["Table", selectedTable?.name ?? "Selected table"],
                            ["Duration", `${duration} min`],
                            ["Player", name],
                            ["Total", formatCalculation(duration)],
                          ].map(([label, value]) => (
                            <div key={label} className="flex items-center justify-between gap-4 py-4 text-sm">
                              <span className="text-[#7a887e]">{label}</span><span className="text-right font-bold text-[#1b2b20]">{value}</span>
                            </div>
                          ))}
                        </div>
                        <div className="mt-4 flex max-w-xl items-start gap-3 rounded-2xl border border-[#c6ebd0] bg-[#effaf2] p-4">
                          <Coins size={19} className="mt-0.5 shrink-0 text-[#188447]" />
                          <div><p className="text-sm font-extrabold text-[#173c25]">Pay at the club</p><p className="mt-1 text-xs leading-5 text-[#5f7766]">Your reservation is free to place. Settle the bill over the counter when you arrive.</p></div>
                        </div>
                        {message && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{message}</p>}
                      </div>
                    )}
                  </div>

                  <aside className="border-t border-[#e6ece7] bg-[#f1f6f2] p-5 sm:p-7 lg:border-l lg:border-t-0">
                    <div className="flex items-center justify-between">
                      <p className="text-[10px] font-black uppercase tracking-[.18em] text-[#54705d]">Session summary</p>
                      <span className="rounded-md bg-white px-2 py-1 text-[9px] font-extrabold uppercase tracking-[.1em] text-[#188447]">Elite Break</span>
                    </div>
                    <div className="mt-5 overflow-hidden rounded-2xl bg-[#103923] p-4 text-white">
                      <div className="mb-4 flex items-center gap-3">
                        <span className="grid h-10 w-10 place-items-center rounded-xl bg-white/10 text-[#8dffb6]"><Table2 size={19} /></span>
                        <div><p className="text-[9px] font-bold uppercase tracking-[.13em] text-white/45">Your table</p><p className="mt-1 text-sm font-extrabold">{selectedTable?.name ?? "Choose a table"}</p></div>
                      </div>
                      <div className="h-px bg-white/10" />
                      <div className="mt-4 grid grid-cols-2 gap-y-4 text-xs">
                        <div><p className="text-white/45">Date</p><p className="mt-1.5 font-bold">{date || "—"}</p></div>
                        <div><p className="text-white/45">Start</p><p className="mt-1.5 font-bold">{time || "—"}</p></div>
                        <div><p className="text-white/45">Duration</p><p className="mt-1.5 font-bold">{duration} min</p></div>
                        <div><p className="text-white/45">Payment</p><p className="mt-1.5 font-bold">At the club</p></div>
                      </div>
                    </div>
                    <div className="mt-5 rounded-2xl border border-[#dfe8e0] bg-white p-4">
                      <div className="flex items-center justify-between text-xs text-[#78867d]"><span>Table rate</span><span>{formatPkr(RATE_PER_MINUTE)} / min</span></div>
                      <p className="mt-3 text-xs text-[#78867d]">{formatCalculation(duration)}</p>
                      <div className="mt-3 flex items-center justify-between border-t border-[#eef2ee] pt-3"><span className="text-xs font-bold text-[#31443a]">Total</span><span className="text-lg font-black tracking-tight text-[#12251a]">{formatPkr(total)}</span></div>
                    </div>
                    <p className="mt-4 flex items-start gap-2 text-[10px] leading-5 text-[#7b887e]"><ShieldCheck size={14} className="mt-0.5 shrink-0 text-[#188447]" /> No payment is taken online. Pay over the counter at the club.</p>
                  </aside>
                </div>

                <div className="flex items-center justify-between border-t border-[#e4ebe5] bg-white px-5 py-4 sm:px-8">
                  <button type="button" disabled={step === 1} onClick={() => setStep((value) => value - 1)} className="inline-flex items-center gap-2 rounded-xl border border-[#dfe8e0] px-4 py-3 text-xs font-bold text-[#506258] transition hover:border-[#b6cabc] hover:text-[#163d25] disabled:cursor-not-allowed disabled:opacity-35">
                    <ArrowLeft size={15} /> <span className="hidden sm:inline">Back</span>
                  </button>
                  <p className="hidden text-[10px] font-semibold text-[#88948c] sm:block">Step {step} of 6</p>
                  {step < 6 ? (
                    <button type="button" disabled={!canContinue} onClick={() => setStep((value) => value + 1)} className="inline-flex items-center gap-2 rounded-xl bg-[#17442c] px-5 py-3 text-xs font-extrabold text-white transition hover:bg-[#21643e] disabled:cursor-not-allowed disabled:opacity-40">
                      Continue <ArrowRight size={15} />
                    </button>
                  ) : (
                    <button type="button" disabled={!canContinue || loading} onClick={submitBooking} className="inline-flex items-center gap-2 rounded-xl bg-[#55ef91] px-5 py-3 text-xs font-black text-[#08120e] transition hover:bg-[#8dffb6] disabled:cursor-not-allowed disabled:opacity-40">
                      {loading ? "Reserving…" : "Confirm reservation"} <Check size={15} />
                    </button>
                  )}
                </div>
              </>
            ) : (
              <div className="grid min-h-[480px] place-items-center px-6 py-14 text-center">
                <div className="max-w-md">
                  <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-[#e0f7e9] text-[#16884b]"><Check size={28} /></div>
                  <p className="mt-6 text-[10px] font-black uppercase tracking-[.2em] text-[#188447]">You’re on the roster</p>
                  <h2 className="mt-3 text-3xl font-black tracking-[-.05em] text-[#12251a]">Table reserved.</h2>
                  <p className="mt-3 text-sm leading-6 text-[#708077]">Your session is set. Pay over the counter when you arrive at Elite Break.</p>
                  {confirmed && (
                    <dl className="mt-6 divide-y divide-[#e0e9e1] rounded-2xl border border-[#e0e9e1] bg-white px-5 text-left text-sm">
                      {[
                        ["Reference", confirmed.bookingReference],
                        ["Table", selectedTable?.name],
                        ["Start", `${date}, ${time}`],
                        ["Duration", `${duration} min`],
                        ["Total to pay at the club", formatPkr(confirmed.totalPrice)],
                      ].map(([label, value]) => (
                        <div key={label} className="flex items-center justify-between gap-4 py-3">
                          <dt className="text-[#7a887e]">{label}</dt><dd className="text-right font-bold text-[#1b2b20]">{value}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                  <Link href="/account" className="mt-7 inline-flex items-center gap-2 rounded-xl bg-[#17442c] px-5 py-3 text-xs font-extrabold text-white hover:bg-[#21643e]">View my bookings <ArrowRight size={15} /></Link>
                </div>
              </div>
            )}
          </section>

          <p className="mt-5 flex items-center justify-center gap-2 text-center text-[10px] text-white/40">
            <Sparkles size={13} className="text-[#55ef91]" /> Good games start with a great table.
          </p>
        </div>
      </div>
    </main>
  );
}
