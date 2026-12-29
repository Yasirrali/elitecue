"use client";

import { useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { club } from "@/lib/club";
import type { Payable } from "@/lib/payments";
import { formatPkr } from "@/lib/pricing";
import { formatClock, formatDate, getCalendarDate } from "@/lib/schedule";
import { formatPlayed } from "@/lib/sessions";

const day = (timestamp: number) => formatDate(getCalendarDate(timestamp), { day: "numeric", month: "short", year: "numeric" });

function Row({ label, value }: { label: string; value: string }) {
  return <div className="flex justify-between gap-3"><dt>{label}</dt><dd className="text-right font-semibold">{value}</dd></div>;
}

/** Plain black on white and narrow, so it suits receipt printers as well as A4. */
function Invoice({ item }: { item: Payable }) {
  const session = item.kind === "session";
  const pausedSeconds = Math.round((item.end - item.start) / 1000) - item.seconds;
  return (
    <div className="mx-auto w-full max-w-[72mm] text-[12px] leading-5 text-black">
      <div className="text-center">
        <p className="text-lg font-black uppercase tracking-wide">{club.name}</p>
        <p>Snooker Club</p>
        <p>{club.address}</p>
        <p>{club.phone}</p>
      </div>
      <p className="mt-3 border-y border-black py-1 text-center text-sm font-bold">{item.paidAt === null ? "Invoice" : "Invoice, paid"}</p>
      <dl className="mt-2">
        <Row label="Invoice no." value={item.reference} />
        <Row label="Date" value={day(item.start)} />
        <Row label="Customer" value={item.customerName} />
        {item.customerPhone && <Row label="Phone" value={item.customerPhone} />}
        <Row label="Table" value={item.tableName} />
      </dl>
      <dl className="mt-2 border-t border-dashed border-black pt-2">
        <Row label={session ? "Started" : "Booked from"} value={formatClock(item.start)} />
        <Row label={session ? "Stopped" : "Booked until"} value={formatClock(item.end)} />
        {session && pausedSeconds >= 5 && <Row label="Paused" value={formatPlayed(pausedSeconds)} />}
        <Row label={session ? "Time played" : "Time booked"} value={formatPlayed(item.seconds)} />
        <Row label="Rate" value={`${formatPkr(item.ratePerMinute)} per minute`} />
      </dl>
      <div className="mt-2 flex justify-between border-y border-black py-1.5 text-base font-black"><span>Total</span><span>{formatPkr(item.amount)}</span></div>
      {session && <p className="mt-1 text-[10px] leading-4">Charged by the second, rounded up to a full rupee.</p>}
      <p className="mt-2 text-center font-semibold">{item.paidAt === null ? "Not paid yet. Please pay cash at the counter." : `Paid in cash, ${day(item.paidAt)}, ${formatClock(item.paidAt)}`}</p>
      <p className="mt-3 text-center">Thank you for playing at {club.name}</p>
    </div>
  );
}

/**
 * Opens the browser's print window with one invoice. Render `invoiceSheet`
 * anywhere on the page; it is hidden on screen (see .invoice-print in globals.css).
 */
export function useInvoicePrinter() {
  const [item, setItem] = useState<Payable | null>(null);
  return {
    printInvoice(next: Payable) {
      // The invoice has to be on the page before the print window opens.
      flushSync(() => setItem(next));
      window.print();
    },
    invoiceSheet: item && createPortal(<div className="invoice-print"><Invoice item={item} /></div>, document.body),
  };
}
