"use client";

import Link from "next/link";
import { useState } from "react";
import { useClubSettings } from "@/components/club-settings-provider";
import { panel, primaryButton } from "@/components/site-ui";
import { BOOKING_DURATIONS, DEFAULT_DURATION, calculateTotal, formatCalculation, formatPkr } from "@/lib/pricing";

export function DurationCalculator() {
  const { ratePerMinute } = useClubSettings();
  const [minutes, setMinutes] = useState<number>(DEFAULT_DURATION);

  return (
    <div className={`${panel} flex flex-col p-6 sm:p-9`}>
      <h2 className="text-xl font-semibold tracking-tight">How long do you want to play?</h2>
      <div role="group" aria-label="Session duration" className="mt-5 grid grid-cols-3 gap-2.5">
        {BOOKING_DURATIONS.map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={minutes === value}
            onClick={() => setMinutes(value)}
            className={`rounded-xl border px-3 py-3 text-sm font-semibold ${minutes === value ? "border-baize bg-baize text-white" : "border-[#17201b]/20 bg-white hover:border-baize"}`}
          >
            {value} min
          </button>
        ))}
      </div>
      <div aria-live="polite" className="mb-7 mt-7">
        <p className="text-sm text-muted">{formatCalculation(minutes, ratePerMinute)}</p>
        <p className="mt-1 text-4xl font-semibold tabular-nums tracking-tight">{formatPkr(calculateTotal(minutes, ratePerMinute))}</p>
      </div>
      <Link href={`/booking?duration=${minutes}`} className={`mt-auto w-full !py-3.5 ${primaryButton}`}>
        Book {minutes} minutes
      </Link>
    </div>
  );
}
