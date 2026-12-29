import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { fetchByIds } from "@/lib/fetch-all";
import { MAX_SAVED, type MyBookingsData } from "@/lib/my-bookings";
import { getSupabaseAdmin } from "@/lib/supabase";

const lookupSchema = z.object({
  bookings: z.array(z.object({
    reference: z.string().trim().min(1).max(40).toUpperCase(),
    email: z.string().trim().max(254).toLowerCase().pipe(z.string().email("Enter a valid email address.")),
  }).strict()).min(1).max(MAX_SAVED),
}).strict();

/**
 * Public: bookings whose reference and email both match. Anything else is left
 * out without saying which part was wrong. Never returns names or phone numbers.
 */
export async function POST(request: NextRequest) {
  try {
    const parsed = lookupSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid request." }, { status: 400 });
    }
    const emails = new Map(parsed.data.bookings.map((item) => [item.reference, item.email]));
    const supabase = getSupabaseAdmin();
    const [bookingsResult, tablesResult] = await Promise.all([
      supabase.from("bookings").select("*").in("booking_reference", [...emails.keys()]),
      supabase.from("tables").select("id,name"),
    ]);
    if (bookingsResult.error) throw bookingsResult.error;
    if (tablesResult.error) throw tablesResult.error;
    const customers = await fetchByIds(bookingsResult.data.map((row) => row.customer_id), (ids) => supabase.from("users").select("id,email").in("id", ids));
    const customerEmails = new Map(customers.map((customer) => [customer.id, customer.email.toLowerCase()]));
    const tableNames = new Map(tablesResult.data.map((table) => [table.id, table.name]));

    const data: MyBookingsData = {
      now: Date.now(),
      bookings: bookingsResult.data
        .filter((row) => customerEmails.get(row.customer_id) === emails.get(row.booking_reference))
        .map((row) => ({
          reference: row.booking_reference,
          tableName: tableNames.get(row.table_id) ?? "Table",
          start: Date.parse(row.start_time),
          end: Date.parse(row.end_time),
          minutes: Math.round(Number(row.duration) * 60),
          total: Number(row.total_price),
          cancelled: row.booking_status === "cancelled",
          paid: row.payment_status === "paid",
        })),
    };
    return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[POST /api/my-bookings] Failed", error);
    return NextResponse.json({ error: "We couldn’t load your bookings. Please try again." }, { status: 500 });
  }
}
