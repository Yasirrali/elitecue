"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { useClubSettings } from "@/components/club-settings-provider";
import { BOOKING_DURATIONS, DEFAULT_DURATION, calculateTotal, formatCalculation, formatPkr } from "@/lib/pricing";

export function DurationCalculator() {
  const { ratePerMinute } = useClubSettings();
  const [minutes, setMinutes] = useState<number>(DEFAULT_DURATION);

  return (
    <div className="rounded-[24px] border border-[#17201b]/8 bg-[#fbfefb] p-7 sm:p-9">
      <h2 className="text-xl font-black tracking-tight">How long do you want to play?</h2>
      <div role="group" aria-label="Session duration" className="mt-5 grid grid-cols-3 gap-2.5">
        {BOOKING_DURATIONS.map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={minutes === value}
            onClick={() => setMinutes(value)}
            className={`rounded-xl border px-3 py-3 text-sm font-bold transition ${minutes === value ? "border-[#17442c] bg-[#17442c] text-white" : "border-[#dfe8e0] bg-white text-[#31443a] hover:border-[#9fd9b2]"}`}
          >
            {value} min
          </button>
        ))}
      </div>
      <div aria-live="polite" className="mt-7 border-t border-[#17201b]/8 pt-5">
        <p className="text-sm text-[#61675f]">{formatCalculation(minutes, ratePerMinute)}</p>
        <p className="mt-1 text-4xl font-black tracking-tight">{formatPkr(calculateTotal(minutes, ratePerMinute))}</p>
      </div>
      <Link href={`/booking?duration=${minutes}`} className="mt-7 flex items-center justify-center gap-2 rounded-full bg-[#17442c] px-5 py-4 text-sm font-bold text-white hover:bg-[#21643e]">
        Book a table <ArrowRight size={16} />
      </Link>
    </div>
  );
}
