export type PayableKind = "booking" | "session";

/** A booking or finished walk-in session, with what is owed or was paid for it. */
export type Payable = {
  kind: PayableKind;
  id: string;
  reference: string;
  customerName: string;
  customerPhone: string;
  tableName: string;
  start: number;
  end: number;
  minutes: number;
  /** Time billed, to the second. */
  seconds: number;
  ratePerMinute: number;
  amount: number;
  /** When the money was received, or null while it is still owed. */
  paidAt: number | null;
};

export type PaymentsData = { now: number; toCollect: Payable[]; received: Payable[]; receivedDays: number };

/** Records or undoes a counter payment. The server works out the amount. */
export async function sendPayment(action: "pay" | "undo", kind: PayableKind, id: string) {
  const response = await fetch("/api/admin/payments", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, kind, id }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? "Unable to update the payment.");
}
