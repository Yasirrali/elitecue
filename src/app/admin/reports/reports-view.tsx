"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { AdminBarChart, type BarPoint } from "@/components/admin-bar-chart";
import { LoadError, PageHeader, SegmentedControl, Stat, card, secondaryButton, textInput, useAdminData } from "@/components/admin-ui";
import { formatPkr } from "@/lib/pricing";
import { MAX_REPORT_DAYS, type ReportData } from "@/lib/reports";
import { addDays, formatDate, formatTime, getClubToday } from "@/lib/schedule";

const presets = [
  { id: "7", label: "Last 7 days" },
  { id: "30", label: "Last 30 days" },
  { id: "90", label: "Last 90 days" },
  { id: "month", label: "This month" },
] as const;
type Preset = (typeof presets)[number]["id"];
const metrics = [
  { id: "revenue", label: "Revenue" },
  { id: "value", label: "Booking value" },
] as const;
type Metric = (typeof metrics)[number]["id"];

const percent = (share: number) => (share > 0 && share < 0.005 ? "<1%" : `${Math.round(share * 100)}%`);
const hoursText = (minutes: number) => `${(minutes / 60).toLocaleString("en-US", { maximumFractionDigits: 1 })} h`;
const countText = (count: number) => `${count} ${count === 1 ? "booking" : "bookings"}`;
const dayText = (date: string) => formatDate(date, { weekday: "short", day: "numeric", month: "short" });
const shortDay = (date: string) => formatDate(date, { day: "numeric", month: "short" });

function presetRange(preset: Preset, today: string) {
  return { from: preset === "month" ? `${today.slice(0, 8)}01` : addDays(today, 1 - Number(preset)), to: today };
}

/** Daily bars up to about a month, weekly bars beyond that. */
function valuePoints(days: ReportData["days"], metric: Metric): BarPoint[] {
  const size = days.length > 35 ? 7 : 1;
  const points: BarPoint[] = [];
  for (let index = 0; index < days.length; index += size) {
    const group = days.slice(index, index + size);
    const value = group.reduce((sum, day) => sum + day[metric], 0);
    const bookings = group.reduce((sum, day) => sum + day.bookings, 0);
    const first = group[0].date;
    const last = group[group.length - 1].date;
    points.push({
      key: first,
      label: shortDay(first),
      value,
      valueText: formatPkr(value),
      detail: `${first === last ? dayText(first) : `${shortDay(first)} – ${shortDay(last)}`} ${metric === "value" ? ` · ${countText(bookings)}` : ""}`,
    });
  }
  return points;
}

function compare(current: number, previous: number, format: (value: number) => string) {
  if (!previous) return current ? "Nothing in the period before" : "Same as the period before";
  const change = Math.round(((current - previous) / previous) * 100);
  return `${change === 0 ? "Same as" : `${Math.abs(change)}% ${change > 0 ? "up on" : "down on"}`} ${format(previous)} in the period before`;
}

function downloadCsv(data: ReportData) {
  const rows = [
    ["Date", "Bookings", "Cancelled", "Minutes booked", "Booking value (PKR)", "Walk-in billed (PKR)", "Revenue received (PKR)"],
    ...data.days.map((day) => [day.date, day.bookings, day.cancelled, day.minutes, day.value, day.walkInValue, day.revenue]),
  ];
  const url = URL.createObjectURL(new Blob([rows.map((row) => row.join(",")).join("\r\n")], { type: "text/csv" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `elite-break-report-${data.from}-to-${data.to}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export function ReportsView() {
  const [today] = useState(() => getClubToday());
  const [metric, setMetric] = useState<Metric>("revenue");
  const [preset, setPreset] = useState<Preset | null>("30");
  const [range, setRange] = useState(() => presetRange("30", today));
  const { data, failed, loading, reload } = useAdminData<ReportData>(`/api/admin/reports?from=${range.from}&to=${range.to}`);

  function choosePreset(id: Preset) {
    setPreset(id);
    setRange(presetRange(id, today));
  }
  function chooseDate(edge: "from" | "to", value: string) {
    if (!value || value > today) return;
    setPreset(null);
    setRange((current) => {
      const next = { ...current, [edge]: value };
      if (next.from > next.to) next[edge === "from" ? "to" : "from"] = value;
      // Keep the period within what one report can cover.
      if (addDays(next.from, MAX_REPORT_DAYS - 1) < next.to) {
        if (edge === "from") next.to = addDays(value, MAX_REPORT_DAYS - 1);
        else next.from = addDays(value, 1 - MAX_REPORT_DAYS);
      }
      return next;
    });
  }

  const totals = data?.totals;
  const made = totals ? totals.bookings + totals.cancelled : 0;
  const busiest = data?.hours.reduce((best, hour) => (hour.share > best.share ? hour : best), data.hours[0]);
  const weekly = (data?.days.length ?? 0) > 35;

  return (
    <div className="mx-auto max-w-[1200px]">
      <PageHeader title="Reports" description="Revenue is cash marked as paid, on the day you received it. Booking value is what bookings came to, paid or not.">
        <button type="button" disabled={!data || loading} onClick={() => data && downloadCsv(data)} className={`flex items-center gap-2 ${secondaryButton}`}><Download size={15} /> Download CSV</button>
      </PageHeader>

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <SegmentedControl label="Period" options={presets} value={preset} onChange={choosePreset} />
        <div className="flex w-full flex-wrap items-center gap-2 text-sm text-[#61705f] sm:w-auto">
          <input type="date" aria-label="From" value={range.from} max={today} onChange={(event) => chooseDate("from", event.target.value)} className={`${textInput} min-w-[150px] flex-1 !px-3 !py-2 text-[#111c16] sm:flex-none`} />
          to
          <input type="date" aria-label="To" value={range.to} max={today} onChange={(event) => chooseDate("to", event.target.value)} className={`${textInput} min-w-[150px] flex-1 !px-3 !py-2 text-[#111c16] sm:flex-none`} />
        </div>
      </div>

      {failed && <LoadError message={data ? "Couldn’t load that period. The figures below are for the last period that loaded." : "Couldn’t load the report."} onRetry={reload} />}

      {!data || !totals ? !failed && (
        <div role="status" className="grid grid-cols-2 gap-4 xl:grid-cols-4"><span className="sr-only">Loading report</span>{[1, 2, 3, 4].map((item) => <div key={item} className="h-36 animate-pulse rounded-2xl bg-white" />)}</div>
      ) : (
        <div aria-busy={loading} className={`grid grid-cols-1 gap-5 transition-opacity ${loading ? "opacity-50" : ""}`}>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            <Stat label="Revenue received" value={formatPkr(totals.revenue)} note={compare(totals.revenue, data.previous.revenue, formatPkr)} />
            <Stat label="Booking value" value={formatPkr(totals.value)} note={compare(totals.value, data.previous.value, formatPkr)} />
            <Stat label="Bookings" value={totals.bookings.toLocaleString("en-US")} note={`${compare(totals.bookings, data.previous.bookings, String)}. ${totals.cancelled} of ${made} cancelled (${made ? percent(totals.cancelled / made) : "0%"})`} />
            <Stat label="Walk-ins billed" value={formatPkr(totals.walkInValue)} note={`${totals.walkIns} finished ${totals.walkIns === 1 ? "session" : "sessions"}`} />
          </div>

          {totals.bookings === 0 && totals.revenue === 0 ? (
            <p className={`${card} p-10 text-center text-sm text-[#61705f]`}>No bookings or payments in this period. Try a longer one.</p>
          ) : (
            <>
              <section className={`${card} p-5`}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-bold">{metric === "revenue" ? "Revenue" : "Booking value"} by {weekly ? "week" : "day"}</h2>
                  <SegmentedControl label="Chart" options={metrics} value={metric} onChange={setMetric} />
                </div>
                <div className="mt-5"><AdminBarChart points={valuePoints(data.days, metric)} /></div>
                <details className="mt-3 text-sm">
                  <summary className="cursor-pointer text-xs font-semibold text-[#17442c]">Show every day as a table</summary>
                  <div className="mt-3 max-h-80 overflow-auto">
                    <table className="w-full min-w-[520px] text-left">
                      <thead className="text-xs text-[#61705f]"><tr><th className="py-1 font-medium">Day</th><th className="py-1 text-right font-medium">Bookings</th><th className="py-1 text-right font-medium">Time booked</th><th className="py-1 text-right font-medium">Value</th><th className="py-1 text-right font-medium">Revenue</th></tr></thead>
                      <tbody>{data.days.map((day) => <tr key={day.date} className="border-t border-[#17201b]/6"><td className="py-1.5">{dayText(day.date)}</td><td className="py-1.5 text-right tabular-nums">{day.bookings}</td><td className="py-1.5 text-right tabular-nums">{hoursText(day.minutes)}</td><td className="py-1.5 text-right tabular-nums">{formatPkr(day.value)}</td><td className="py-1.5 text-right tabular-nums">{formatPkr(day.revenue)}</td></tr>)}</tbody>
                    </table>
                  </div>
                </details>
              </section>

              <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-2">
                <section className={`${card} p-5`}>
                  <h2 className="font-bold">Busiest hours</h2>
                  <p className="mt-1 text-sm text-[#61705f]">Share of tables booked in each hour, on average.{busiest && busiest.share > 0 ? ` Busiest from ${formatTime(busiest.hour * 60)}.` : ""}</p>
                  <div className="mt-5">
                    <AdminBarChart formatAxis={(value) => `${value}%`} points={data.hours.map(({ hour, share }) => ({
                      key: String(hour),
                      label: formatTime(hour * 60).replace(":00", ""),
                      value: Math.round(share * 1000) / 10,
                      valueText: percent(share),
                      detail: `${formatTime(hour * 60)} – ${formatTime((hour + 1) * 60)}`,
                    }))} />
                  </div>
                  <details className="mt-3 text-sm">
                    <summary className="cursor-pointer text-xs font-semibold text-[#17442c]">Show as table</summary>
                    <table className="mt-3 w-full text-left"><tbody>{data.hours.map(({ hour, share }) => <tr key={hour} className="border-t border-[#17201b]/6"><td className="py-1.5">{formatTime(hour * 60)}</td><td className="py-1.5 text-right tabular-nums">{percent(share)}</td></tr>)}</tbody></table>
                  </details>
                </section>

                <section className={`${card} p-5`}>
                  <h2 className="font-bold">Tables</h2>
                  <p className="mt-1 text-sm text-[#61705f]">“Booked” is the share of opening hours covered by bookings.</p>
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="text-xs text-[#61705f]"><tr><th className="py-2 font-medium">Table</th><th className="py-2 text-right font-medium">Bookings</th><th className="hidden py-2 text-right font-medium sm:table-cell">Time</th><th className="py-2 pl-2 text-right font-medium">Booked</th><th className="py-2 text-right font-medium">Value</th></tr></thead>
                      <tbody>{data.tables.map((table) => <tr key={table.id} className="border-t border-[#17201b]/6"><td className="py-3 font-semibold">{table.name}<span className="block text-xs font-normal text-[#61705f] sm:hidden">{hoursText(table.minutes)}</span></td><td className="py-3 text-right tabular-nums">{table.bookings}</td><td className="hidden py-3 text-right tabular-nums sm:table-cell">{hoursText(table.minutes)}</td><td className="py-3 text-right tabular-nums">{percent(table.share)}</td><td className="whitespace-nowrap py-3 pl-2 text-right tabular-nums">{formatPkr(table.value)}</td></tr>)}</tbody>
                    </table>
                  </div>
                </section>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
