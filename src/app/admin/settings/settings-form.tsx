"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { PageHeader, card, primaryButton, secondaryButton, textInput } from "@/components/admin-ui";
import { club } from "@/lib/club";
import type { ClubSettings } from "@/lib/club-settings";
import { calculateTotal, formatPkr } from "@/lib/pricing";
import { DAY_END_MINUTE, DAY_START_MINUTE, SLOT_MINUTES, formatTime } from "@/lib/schedule";

function timeOptions(from: number, to: number) {
  return Array.from({ length: Math.floor((to - from) / SLOT_MINUTES) + 1 }, (_, index) => from + index * SLOT_MINUTES);
}

export function SettingsForm({ saved: initial }: { saved: ClubSettings }) {
  const router = useRouter();
  const [saved, setSaved] = useState(initial);
  const [rate, setRate] = useState(String(initial.ratePerMinute));
  const [openingMinute, setOpeningMinute] = useState(initial.openingMinute);
  const [closingMinute, setClosingMinute] = useState(initial.closingMinute);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const ratePerMinute = Number(rate);
  const rateIsValid = rate.trim() !== "" && Number.isInteger(ratePerMinute) && ratePerMinute >= 1 && ratePerMinute <= 1000;
  const changed = rate !== String(saved.ratePerMinute) || openingMinute !== saved.openingMinute || closingMinute !== saved.closingMinute;

  function changeOpening(value: number) {
    setOpeningMinute(value);
    setClosingMinute((closing) => Math.max(closing, value + 60));
  }

  function reset() {
    setRate(String(saved.ratePerMinute));
    setOpeningMinute(saved.openingMinute);
    setClosingMinute(saved.closingMinute);
    setError("");
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setNotice("");
    setError("");
    try {
      const response = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ratePerMinute, openingMinute, closingMinute }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Unable to save settings.");
      setSaved(data.settings);
      setRate(String(data.settings.ratePerMinute));
      const count: number = data.outsideHours;
      setNotice(`Saved. The website now shows these details.${count ? ` ${count} upcoming ${count === 1 ? "booking is" : "bookings are"} outside the new hours and ${count === 1 ? "has" : "have"} been kept, so please contact ${count === 1 ? "that customer" : "those customers"}.` : ""}`);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to save settings.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-[860px]">
      <PageHeader title="Settings" description="Changes appear on the website and in new bookings straight away. Bookings already made keep their price." />
      <form onSubmit={save} className="grid gap-5">
        <section className={`${card} p-5 sm:p-6`}>
          <h2 className="font-bold">Table rate</h2>
          <p className="mt-1 text-sm text-[#61705f]">One rate for every table.</p>
          <label className="mt-5 block text-sm font-semibold" htmlFor="rate">PKR per minute</label>
          <input id="rate" type="number" inputMode="numeric" required min={1} max={1000} step={1} value={rate} onChange={(event) => setRate(event.target.value)} className={`${textInput} mt-2 w-36`} />
          <p aria-live="polite" className="mt-3 text-sm text-[#61705f]">
            {rateIsValid
              ? [30, 60, 90].map((minutes) => `${minutes} min = ${formatPkr(calculateTotal(minutes, ratePerMinute))}`).join(" · ")
              : "Enter a whole number from 1 to 1,000."}
          </p>
        </section>

        <section className={`${card} p-5 sm:p-6`}>
          <h2 className="font-bold">Opening hours</h2>
          <p className="mt-1 text-sm text-[#61705f]">The same every day. Customers can only book sessions that finish by closing time.</p>
          <div className="mt-5 flex flex-wrap gap-4">
            <label className="grid gap-2 text-sm font-semibold">
              Opens
              <select value={openingMinute} onChange={(event) => changeOpening(Number(event.target.value))} className={`${textInput} w-56`}>
                {timeOptions(DAY_START_MINUTE, 23 * 60).map((minute) => <option key={minute} value={minute}>{formatTime(minute)}</option>)}
              </select>
            </label>
            <label className="grid gap-2 text-sm font-semibold">
              Closes
              <select value={closingMinute} onChange={(event) => setClosingMinute(Number(event.target.value))} className={`${textInput} w-56`}>
                {timeOptions(openingMinute + 60, DAY_END_MINUTE).map((minute) => <option key={minute} value={minute}>{formatTime(minute)}{minute >= 24 * 60 ? " (next day)" : ""}</option>)}
              </select>
            </label>
          </div>
        </section>

        {notice && <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">{notice}</p>}
        {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">{error}</p>}
        <div className="flex gap-2">
          <button type="submit" disabled={!changed || !rateIsValid || saving} className={primaryButton}>{saving ? "Saving…" : "Save changes"}</button>
          {changed && !saving && <button type="button" onClick={reset} className={secondaryButton}>Undo</button>}
        </div>
      </form>

      <section className={`${card} mt-8 p-5 sm:p-6`}>
        <h2 className="font-bold">Contact details</h2>
        <p className="mt-1 text-sm text-[#61705f]">Shown on the website. These can’t be edited here yet.</p>
        <dl className="mt-4 divide-y divide-[#17201b]/6 text-sm">
          {[["Address", club.address], ["Phone and WhatsApp", club.phone], ["Email", club.email]].map(([label, value]) => (
            <div key={label} className="flex flex-wrap justify-between gap-x-6 gap-y-1 py-3"><dt className="text-[#61705f]">{label}</dt><dd className="font-semibold">{value}</dd></div>
          ))}
        </dl>
      </section>
    </div>
  );
}
