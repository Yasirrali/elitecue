import "server-only";
import type { BookingRow, PaymentRow, SessionRow } from "@/lib/database.types";
import { fetchAll, fetchByIds } from "@/lib/fetch-all";
import type { Payable } from "@/lib/payments";
import { DAY_START_MINUTE, addDays, getClubToday, slotTimestamp } from "@/lib/schedule";
import { getSupabaseAdmin } from "@/lib/supabase";

/** One payment row per booking or session: the unique reference makes paying twice impossible. */
export function paymentReference(reference: string) {
  return `PAY-${reference}`;
}

const rate = (value: number) => Math.round(value * 100) / 100;

export async function describe(bookings: BookingRow[], sessions: SessionRow[]): Promise<Payable[]> {
  const supabase = getSupabaseAdmin();
  const [customers, tables] = await Promise.all([
    fetchByIds([...bookings, ...sessions].map((row) => row.customer_id), (ids) => supabase.from("users").select("id,name,phone").in("id", ids)),
    fetchAll((from, to) => supabase.from("tables").select("id,name").order("id").range(from, to)),
  ]);
  const customersById = new Map(customers.map((customer) => [customer.id, customer]));
  const tableNames = new Map(tables.map((table) => [table.id, table.name]));
  const shared = (row: BookingRow | SessionRow) => ({
    id: row.id,
    customerName: customersById.get(row.customer_id)?.name ?? "Customer",
    customerPhone: (customersById.get(row.customer_id)?.phone ?? "").replace(/^N\/A$/, ""),
    tableName: tableNames.get(row.table_id) ?? "Table",
    start: Date.parse(row.start_time),
    end: Date.parse(row.end_time ?? row.start_time),
    paidAt: null,
  });
  return [
    ...bookings.map((row): Payable => ({
      ...shared(row),
      customerName: row.customer_name || shared(row).customerName,
      customerPhone: row.customer_phone || shared(row).customerPhone,
      kind: "booking", reference: row.booking_reference, minutes: Math.round(Number(row.duration) * 60), seconds: Math.round(Number(row.duration) * 3600),
      ratePerMinute: rate(Number(row.total_price) / (Number(row.duration) * 60)), amount: Number(row.total_price),
    })),
    ...sessions.map((row): Payable => ({
      ...shared(row), kind: "session", reference: row.session_reference, minutes: Math.round(Number(row.total_duration)), seconds: Math.round(Number(row.total_duration) * 60),
      ratePerMinute: rate(Number(row.hourly_rate) / 60), amount: Number(row.total_amount),
    })),
  ];
}

/** Everything still owed for today and earlier. Future days are not due yet. */
export async function getToCollect(now: number): Promise<Payable[]> {
  const supabase = getSupabaseAdmin();
  const tomorrow = new Date(slotTimestamp(addDays(getClubToday(now), 1), DAY_START_MINUTE)).toISOString();
  const [bookings, sessions, paid] = await Promise.all([
    fetchAll((from, to) => supabase.from("bookings").select("*")
      .eq("payment_status", "unpaid").neq("booking_status", "cancelled").lt("start_time", tomorrow).order("id").range(from, to)),
    fetchAll((from, to) => supabase.from("sessions").select("*").eq("session_status", "ended").order("id").range(from, to)),
    fetchAll((from, to) => supabase.from("payments").select("session_id").eq("payment_status", "paid").order("id").range(from, to)),
  ]);
  const paidSessions = new Set(paid.map((payment) => payment.session_id));
  const owed = await describe(bookings, sessions.filter((session) => !paidSessions.has(session.id)));
  return owed.filter((item) => item.amount > 0).sort((a, b) => b.start - a.start);
}

/** Walk-in sessions stopped since a time, newest first, with whether they were paid. */
export async function getFinishedSessions(since: number): Promise<Payable[]> {
  const supabase = getSupabaseAdmin();
  const sessions = await fetchAll((from, to) => supabase.from("sessions").select("*")
    .eq("session_status", "ended").gte("end_time", new Date(since).toISOString()).order("id").range(from, to));
  return (await describeFinished(sessions)).sort((a, b) => b.end - a.end);
}

/** Stopped sessions as bills, with whether they were paid. */
export async function describeFinished(sessions: SessionRow[]): Promise<Payable[]> {
  const supabase = getSupabaseAdmin();
  const [items, payments] = await Promise.all([
    describe([], sessions),
    fetchByIds(sessions.map((session) => session.id), (ids) => supabase.from("payments").select("session_id,paid_at").eq("payment_status", "paid").in("session_id", ids)),
  ]);
  const paidAt = new Map(payments.map((payment) => [payment.session_id, payment.paid_at]));
  return items.map((item) => {
    const paid = paidAt.get(item.id);
    return { ...item, paidAt: paid ? Date.parse(paid) : null };
  });
}

export function getPaymentsSince(since: number): Promise<PaymentRow[]> {
  const supabase = getSupabaseAdmin();
  return fetchAll((from, to) => supabase.from("payments").select("*")
    .eq("payment_status", "paid").gte("paid_at", new Date(since).toISOString()).order("id").range(from, to));
}

export async function getReceived(since: number): Promise<Payable[]> {
  const supabase = getSupabaseAdmin();
  const payments = await getPaymentsSince(since);
  const [bookings, sessions] = await Promise.all([
    fetchByIds(payments.map((payment) => payment.booking_id), (ids) => supabase.from("bookings").select("*").in("id", ids)),
    fetchByIds(payments.map((payment) => payment.session_id), (ids) => supabase.from("sessions").select("*").in("id", ids)),
  ]);
  const items = new Map((await describe(bookings, sessions)).map((item) => [item.id, item]));
  return payments.flatMap((payment) => {
    const item = items.get(payment.booking_id ?? payment.session_id ?? "");
    return item && payment.paid_at ? [{ ...item, amount: Number(payment.amount), paidAt: Date.parse(payment.paid_at) }] : [];
  }).sort((a, b) => b.paidAt - a.paidAt);
}
