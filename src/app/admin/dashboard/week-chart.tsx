"use client";

import { useState } from "react";
import { AdminBarChart } from "@/components/admin-bar-chart";
import { SegmentedControl, card } from "@/components/admin-ui";
import type { DashboardDay } from "@/lib/dashboard";
import { formatPkr } from "@/lib/pricing";
import { formatDate } from "@/lib/schedule";

const views = [
  { id: "past", label: "Last 7 days" },
  { id: "next", label: "Next 7 days" },
] as const;

const countLabel = (count: number) => `${count} ${count === 1 ? "booking" : "bookings"}`;
const dayLabel = (date: string) => formatDate(date, { weekday: "short", day: "numeric", month: "short" });

export function WeekChart({ days, today }: { days: DashboardDay[]; today: string }) {
  const [view, setView] = useState<(typeof views)[number]["id"]>("past");
  const shown = days.filter((day) => (view === "past" ? day.date <= today : day.date >= today));
  const total = shown.reduce((sum, day) => sum + day.value, 0);
  const count = shown.reduce((sum, day) => sum + day.bookings, 0);

  return (
    <section className={`${card} p-5`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-bold">Booking value</h2>
          <p className="mt-1 text-sm text-[#61705f]">{formatPkr(total)} from {countLabel(count)}, not counting cancellations</p>
        </div>
        <SegmentedControl label="Period" options={views} value={view} onChange={setView} />
      </div>
      {count === 0 ? (
        <p className="mt-5 grid h-[220px] place-items-center rounded-xl bg-[#f5f8f5] text-sm text-[#61705f]">No bookings in this period.</p>
      ) : (
        <>
          <div className="mt-5">
            <AdminBarChart points={shown.map((day) => ({
              key: day.date,
              label: day.date === today ? "Today" : formatDate(day.date, { weekday: "short" }),
              value: day.value,
              valueText: formatPkr(day.value),
              detail: `${dayLabel(day.date)} · ${countLabel(day.bookings)}`,
            }))} />
          </div>
          <details className="mt-3 text-sm">
            <summary className="cursor-pointer text-xs font-semibold text-[#17442c]">Show as table</summary>
            <table className="mt-3 w-full text-left">
              <thead className="text-xs text-[#61705f]"><tr><th className="py-1 font-medium">Day</th><th className="py-1 text-right font-medium">Bookings</th><th className="py-1 text-right font-medium">Value</th></tr></thead>
              <tbody>{shown.map((day) => (
                <tr key={day.date} className="border-t border-[#17201b]/6"><td className="py-1.5">{dayLabel(day.date)}</td><td className="py-1.5 text-right tabular-nums">{day.bookings}</td><td className="py-1.5 text-right tabular-nums">{formatPkr(day.value)}</td></tr>
              ))}</tbody>
            </table>
          </details>
        </>
      )}
    </section>
  );
}
