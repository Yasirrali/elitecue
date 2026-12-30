"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Printer } from "lucide-react";
import { LoadError, PageHeader, SegmentedControl, Stat, card, focusRing, primaryButton, secondaryButton, useAdminData } from "@/components/admin-ui";
import { useConfirm } from "@/components/confirm-dialog";
import { useInvoicePrinter } from "@/components/invoice";
import { useAdminRole } from "@/components/admin-shell";
import { sendPayment, type Payable, type PaymentsData } from "@/lib/payments";
import { formatPkr } from "@/lib/pricing";
import { formatClock, formatDate, getCalendarDate, getClubToday } from "@/lib/schedule";

const sum = (items: Payable[]) => items.reduce((total, item) => total + item.amount, 0);
const countText = (count: number) => `${count} ${count === 1 ? "payment" : "payments"}`;
const when = (timestamp: number) => `${formatDate(getCalendarDate(timestamp), { weekday: "short", day: "numeric", month: "short" })}, ${formatClock(timestamp)}`;

const REFRESH_MS = 20_000;

export function PaymentsView() {
  const role = useAdminRole();
  const { printInvoice, invoiceSheet } = useInvoicePrinter();
  const { confirm, confirmDialog } = useConfirm();
  const { data, failed, reload } = useAdminData<PaymentsData>("/api/admin/payments");
  const [tab, setTab] = useState<"collect" | "received">("collect");
  const [busyId, setBusyId] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  // Customers can stop their own game, so new bills arrive while this page is open.
  useEffect(() => {
    const interval = setInterval(() => { if (document.visibilityState === "visible") reload(); }, REFRESH_MS);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reload only bumps a counter
  }, []);

  async function update(action: "pay" | "undo", item: Payable) {
    const pay = action === "pay";
    const agreed = await confirm({
      title: pay ? "Mark as paid?" : "Undo this payment?",
      description: pay ? "Confirm once you have the cash. It is added to today’s revenue." : "The amount is taken off your revenue and goes back to “To collect”.",
      details: [
        { label: "Customer", value: item.customerName },
        { label: item.kind === "session" ? "Session" : "Booking", value: item.reference },
        { label: pay ? "Cash received" : "Amount", value: formatPkr(item.amount) },
      ],
      confirmLabel: pay ? "Mark paid" : "Undo payment",
      cancelLabel: pay ? "Cancel" : "Keep payment",
      danger: !pay,
    });
    if (!agreed) return;
    setBusyId(item.id);
    setNotice("");
    setError("");
    try {
      await sendPayment(action, item.kind, item.id);
      setNotice(action === "pay" ? `${formatPkr(item.amount)} received from ${item.customerName}.` : `Payment from ${item.customerName} undone.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to update the payment.");
    } finally {
      setBusyId("");
      reload();
    }
  }

  const today = data ? getClubToday(data.now) : "";
  const receivedToday = data?.received.filter((item) => item.paidAt !== null && getClubToday(item.paidAt) === today) ?? [];
  const items = (tab === "collect" ? data?.toCollect : data?.received) ?? [];

  return (
    <div className="mx-auto max-w-[1100px]">
      <PageHeader title="Payments" description="Mark a booking or walk-in as paid when you take the cash at the counter. Only paid amounts count as revenue." />
      {failed && <LoadError message="Couldn’t load payments." onRetry={reload} />}
      {notice && <p role="status" className="mb-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">{notice}</p>}
      {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">{error}</p>}

      {!data ? !failed && <div role="status" className="h-72 animate-pulse rounded-2xl bg-white"><span className="sr-only">Loading payments</span></div> : (
        <>
          <div className="mb-5 grid grid-cols-2 gap-3 max-sm:[&>:last-child]:col-span-2 sm:grid-cols-3 sm:gap-4">
            <Stat label="Revenue today" value={formatPkr(sum(receivedToday))} note={countText(receivedToday.length)} />
            <Stat label="Still to collect" value={formatPkr(sum(data.toCollect))} note={`${data.toCollect.length} unpaid, up to the end of today`} />
            <Stat label={`Last ${data.receivedDays} days`} value={formatPkr(sum(data.received))} note={countText(data.received.length)} />
          </div>
          <SegmentedControl label="Payments" value={tab} onChange={setTab} options={[
            { id: "collect", label: `To collect (${data.toCollect.length})` },
            { id: "received", label: `Received (${data.received.length})` },
          ]} />
          <section className={`${card} mt-4`}>
            {items.length === 0 && <p className="px-5 py-10 text-center text-sm text-[#61705f]">{tab === "collect" ? "Nothing to collect. Everything up to today is paid." : `No payments in the last ${data.receivedDays} days.`}</p>}
            <ul className="divide-y divide-[#17201b]/6">
              {items.map((item) => (
                <li key={item.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-4 text-sm">
                  <div className="min-w-0">
                    <p className="font-semibold">{item.customerName}{item.kind === "session" && <span className="ml-2 font-normal text-[#61705f]">Walk-in</span>}</p>
                    <p className="mt-0.5 text-xs leading-5 text-[#61705f]">{when(item.start)} · {item.tableName} · {item.minutes} min · {item.reference}</p>
                    {item.paidAt !== null && <p className="text-xs leading-5 text-[#61705f]">Paid {when(item.paidAt)}</p>}
                  </div>
                  <div className="flex w-full items-center gap-2 sm:ml-auto sm:w-auto sm:gap-4">
                    <b className="mr-auto whitespace-nowrap text-base tabular-nums sm:mr-0">{formatPkr(item.amount)}</b>
                    <button type="button" onClick={() => printInvoice(item)} aria-label={`Print invoice ${item.reference}`} title="Print invoice" className={`${secondaryButton} grid h-11 w-11 shrink-0 place-items-center !p-0`}><Printer size={16} /></button>
                    {item.paidAt === null
                      ? <button type="button" disabled={busyId !== ""} onClick={() => void update("pay", item)} className={`${primaryButton} whitespace-nowrap !px-4 !py-2.5`}>{busyId === item.id ? "Saving…" : "Mark paid"}</button>
                      : role === "owner" && <button type="button" disabled={busyId !== ""} onClick={() => void update("undo", item)} className={`rounded font-semibold text-red-700 underline-offset-2 hover:underline disabled:opacity-50 ${focusRing}`}>Undo</button>}
                  </div>
                </li>
              ))}
            </ul>
          </section>
          {tab === "collect" && <p className="mt-4 text-sm text-[#61705f]">Customer didn’t turn up? Cancel the booking in <Link href="/admin/bookings" className="font-semibold text-[#17442c] underline underline-offset-2">Bookings</Link> and it leaves this list.</p>}
        </>
      )}
      {invoiceSheet}
      {confirmDialog}
    </div>
  );
}
