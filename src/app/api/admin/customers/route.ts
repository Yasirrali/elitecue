import { NextResponse } from "next/server";
import { requireApiRole } from "@/lib/authorization";
import type { CustomerSummary } from "@/lib/customers";
import { fetchAll } from "@/lib/fetch-all";
import { getSupabaseAdmin } from "@/lib/supabase";

export async function GET() {
  const access = await requireApiRole(["owner"]);
  if (!access.ok) return access.response;

  try {
    const supabase = getSupabaseAdmin();
    const [users, bookings, sessions] = await Promise.all([
      fetchAll((from, to) => supabase.from("users").select("id,name,email,phone,role").order("id").range(from, to)),
      fetchAll((from, to) => supabase.from("bookings").select("customer_id,start_time,total_price,booking_status").order("id").range(from, to)),
      fetchAll((from, to) => supabase.from("sessions").select("customer_id,start_time,total_amount,session_status").order("id").range(from, to)),
    ]);

    const now = Date.now();
    // Owners and staff are listed only if they have booked themselves.
    const customerIds = new Set(users.filter((user) => user.role === "customer").map((user) => user.id));
    const customers = new Map<string, CustomerSummary>(users.map((user) => {
      const walkIn = user.email.startsWith("walkin-") && user.email.endsWith("@local.club");
      return [user.id, {
        id: user.id,
        name: user.name,
        email: walkIn ? "" : user.email,
        phone: walkIn && user.phone === "N/A" ? "" : user.phone,
        walkIn,
        visits: 0,
        cancelled: 0,
        value: 0,
        lastVisit: null,
        nextVisit: null,
      }];
    }));

    function addVisit(customer: CustomerSummary, start: number, value: number) {
      customer.visits += 1;
      customer.value += value;
      customer.lastVisit = Math.max(customer.lastVisit ?? 0, start);
    }
    for (const booking of bookings) {
      const customer = customers.get(booking.customer_id);
      if (!customer) continue;
      customerIds.add(customer.id);
      const start = Date.parse(booking.start_time);
      if (booking.booking_status === "cancelled") customer.cancelled += 1;
      else if (start <= now) addVisit(customer, start, Number(booking.total_price));
      else customer.nextVisit = Math.min(customer.nextVisit ?? Infinity, start);
    }
    for (const session of sessions) {
      const customer = customers.get(session.customer_id);
      if (!customer) continue;
      customerIds.add(customer.id);
      if (session.session_status === "ended") addVisit(customer, Date.parse(session.start_time), Number(session.total_amount));
    }

    return NextResponse.json({
      customers: [...customers.values()].filter((customer) => customerIds.has(customer.id)),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[GET /api/admin/customers] Failed", error);
    return NextResponse.json({ error: "Unable to load customers." }, { status: 500 });
  }
}
