"use client";

import { useState } from "react";
import { ChevronDown, Search } from "lucide-react";
import { LoadError, PageHeader, SegmentedControl, card, focusRing, secondaryButton, textInput, useAdminData } from "@/components/admin-ui";
import type { CustomerSummary, CustomerVisit } from "@/lib/customers";
import { formatPkr } from "@/lib/pricing";
import { formatClock, formatDate, getCalendarDate } from "@/lib/schedule";

const PAGE_SIZE = 25;
const groups = [
  { id: "all", label: "Everyone" },
  { id: "online", label: "Booked online" },
  { id: "walkin", label: "Walk-ins" },
] as const;
const sorts = {
  recent: { label: "Most recent visit", compare: (a: CustomerSummary, b: CustomerSummary) => (b.lastVisit ?? 0) - (a.lastVisit ?? 0) },
  visits: { label: "Most visits", compare: (a: CustomerSummary, b: CustomerSummary) => b.visits - a.visits },
  value: { label: "Highest value", compare: (a: CustomerSummary, b: CustomerSummary) => b.value - a.value },
  name: { label: "Name", compare: (a: CustomerSummary, b: CustomerSummary) => a.name.localeCompare(b.name) },
};

const shortDate = (timestamp: number) => formatDate(getCalendarDate(timestamp), { day: "numeric", month: "short", year: "numeric" });

function History({ id }: { id: string }) {
  const { data, failed, reload } = useAdminData<{ visits: CustomerVisit[] }>(`/api/admin/customers/${id}`);
  if (failed) return <LoadError message="Couldn’t load the history." onRetry={reload} />;
  if (!data) return <p role="status" className="text-sm text-[#61705f]">Loading history…</p>;
  if (!data.visits.length) return <p className="text-sm text-[#61705f]">No bookings or sessions yet.</p>;
  return (
    <ul className="divide-y divide-[#17201b]/8 text-sm">
      {data.visits.map((visit) => (
        <li key={visit.id} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-2.5">
          <span><b className="font-semibold">{shortDate(visit.start)}</b>, {formatClock(visit.start)} · {visit.tableName} · {visit.kind === "session" && visit.status !== "ended" ? "on the table now" : `${visit.minutes} min`}</span>
          <span className="text-[#61705f]">{visit.kind === "session" ? "Walk-in" : visit.reference} · {visit.status === "cancelled" ? "Cancelled" : formatPkr(visit.total)}</span>
        </li>
      ))}
    </ul>
  );
}

export function CustomersView() {
  const { data, failed, reload } = useAdminData<{ customers: CustomerSummary[] }>("/api/admin/customers");
  const [search, setSearch] = useState("");
  const [group, setGroup] = useState<(typeof groups)[number]["id"]>("all");
  const [sort, setSort] = useState<keyof typeof sorts>("recent");
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [openId, setOpenId] = useState("");

  const term = search.trim().toLowerCase();
  const digits = term.replace(/\D/g, "");
  const matches = (data?.customers ?? [])
    .filter((customer) => group === "all" || customer.walkIn === (group === "walkin"))
    .filter((customer) => !term
      || customer.name.toLowerCase().includes(term)
      || customer.email.toLowerCase().includes(term)
      || (digits.length >= 3 && customer.phone.replace(/\D/g, "").includes(digits)))
    .sort(sorts[sort].compare);

  return (
    <div className="mx-auto max-w-[1200px]">
      <PageHeader title="Customers" description="Everyone who has booked or played. Value is what their bookings and sessions came to, not payments received." />
      {failed && <LoadError message="Couldn’t load customers." onRetry={reload} />}

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <label className="relative min-w-full flex-1 sm:min-w-[220px]">
          <span className="sr-only">Search by name, phone or email</span>
          <Search size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#61705f]" />
          <input type="search" value={search} onChange={(event) => { setSearch(event.target.value); setLimit(PAGE_SIZE); }} placeholder="Search name, phone or email" className={`${textInput} w-full pl-10`} />
        </label>
        <SegmentedControl label="Customer type" options={groups} value={group} onChange={(id) => { setGroup(id); setLimit(PAGE_SIZE); }} />
        <label className="flex w-full items-center gap-2 whitespace-nowrap text-sm text-[#61705f] sm:w-auto">
          Sort by
          <select value={sort} onChange={(event) => setSort(event.target.value as keyof typeof sorts)} className={`${textInput} min-w-0 flex-1 text-[#111c16]`}>
            {Object.entries(sorts).map(([id, option]) => <option key={id} value={id}>{option.label}</option>)}
          </select>
        </label>
      </div>

      {!data ? !failed && <div role="status" className="h-72 animate-pulse rounded-2xl bg-white"><span className="sr-only">Loading customers</span></div> : (
        <section className={card}>
          <p role="status" className="px-5 py-4 text-sm text-[#61705f]">{matches.length} {matches.length === 1 ? "customer" : "customers"}</p>
          {matches.length === 0 && (
            <p className="border-t border-[#17201b]/6 px-5 py-10 text-center text-sm text-[#61705f]">{data.customers.length ? "No customers match. Try a different search or filter." : "Customers appear here after their first booking."}</p>
          )}
          <ul>
            {matches.slice(0, limit).map((customer) => {
              const open = openId === customer.id;
              return (
                <li key={customer.id} className="border-t border-[#17201b]/6">
                  <button type="button" aria-expanded={open} onClick={() => setOpenId(open ? "" : customer.id)} className={`grid w-full grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 px-5 py-4 text-left text-sm hover:bg-[#f7f9f7] md:grid-cols-[minmax(0,2fr)_1fr_1fr_1fr_20px] ${focusRing}`}>
                    <span className="min-w-0">
                      <b className="block break-words font-semibold">{customer.name}</b>
                      <span className="block break-words text-xs leading-5 text-[#61705f]">{customer.walkIn ? "Walk-in" : [customer.phone, customer.email].filter(Boolean).join(" · ")}</span>
                    </span>
                    <span className="text-right md:text-left"><b className="block font-semibold tabular-nums">{formatPkr(customer.value)}</b><span className="text-xs text-[#61705f]">{customer.visits} {customer.visits === 1 ? "visit" : "visits"}{customer.cancelled ? `, ${customer.cancelled} cancelled` : ""}</span></span>
                    <span><span className="text-xs text-[#61705f] md:block">Last visit </span>{customer.lastVisit ? shortDate(customer.lastVisit) : "None yet"}</span>
                    <span className="text-right md:text-left"><span className="text-xs text-[#61705f] md:block">Next </span>{customer.nextVisit ? shortDate(customer.nextVisit) : "–"}</span>
                    <ChevronDown size={18} className={`hidden text-[#61705f] transition md:block ${open ? "rotate-180" : ""}`} />
                  </button>
                  {open && (
                    <div className="bg-[#f7f9f7] px-5 py-4">
                      {customer.phone && <a href={`tel:${customer.phone.replace(/[^\d+]/g, "")}`} className="tap mb-3 mr-5 inline-block text-sm font-semibold text-[#17442c] underline underline-offset-2">Call {customer.phone}</a>}
                      {customer.email && <a href={`mailto:${customer.email}`} className="tap mb-3 inline-block break-all text-sm font-semibold text-[#17442c] underline underline-offset-2">Email {customer.email}</a>}
                      <History id={customer.id} />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          {matches.length > limit && <div className="border-t border-[#17201b]/6 p-4 text-center"><button type="button" onClick={() => setLimit((value) => value + PAGE_SIZE)} className={secondaryButton}>Show more</button></div>}
        </section>
      )}
    </div>
  );
}
