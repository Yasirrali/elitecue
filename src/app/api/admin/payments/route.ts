import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiRole } from "@/lib/authorization";
import type { PaymentsData } from "@/lib/payments";
import { getReceived, getToCollect, paymentReference } from "@/lib/payments-server";
import { DAY_START_MINUTE, addDays, getClubToday, slotTimestamp } from "@/lib/schedule";
import { getSupabaseAdmin } from "@/lib/supabase";

const RECEIVED_DAYS = 30;
const paymentSchema = z.object({
  action: z.enum(["pay", "undo"]),
  kind: z.enum(["booking", "session"]),
  id: z.string().uuid(),
}).strict();

export async function GET() {
  const access = await requireApiRole(["owner", "staff"]);
  if (!access.ok) return access.response;

  try {
    const now = Date.now();
    const since = slotTimestamp(addDays(getClubToday(now), 1 - RECEIVED_DAYS), DAY_START_MINUTE);
    const [toCollect, received] = await Promise.all([getToCollect(now), getReceived(since)]);
    const data: PaymentsData = { now, toCollect, received, receivedDays: RECEIVED_DAYS };
    return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[GET /api/admin/payments] Failed", error);
    return NextResponse.json({ error: "Unable to load payments." }, { status: 500 });
  }
}

/** Finds what is being paid for. The amount always comes from the saved record. */
async function findPayable(kind: "booking" | "session", id: string) {
  const supabase = getSupabaseAdmin();
  if (kind === "booking") {
    const { data, error } = await supabase.from("bookings").select("*").eq("id", id).maybeSingle();
    if (error) throw error;
    return data && {
      reference: data.booking_reference, customerId: data.customer_id, amount: Number(data.total_price),
      problem: data.booking_status === "cancelled" ? "This booking was cancelled, so it can’t be paid." : null,
    };
  }
  const { data, error } = await supabase.from("sessions").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data && {
    reference: data.session_reference, customerId: data.customer_id, amount: Number(data.total_amount),
    problem: data.session_status === "ended" ? null : "End this session before taking payment.",
  };
}

export async function POST(request: NextRequest) {
  const access = await requireApiRole(["owner", "staff"]);
  if (!access.ok) return access.response;

  try {
    const parsed = paymentSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "Invalid payment." }, { status: 400 });
    const { action, kind, id } = parsed.data;
    if (action === "undo" && access.user.role !== "owner") {
      return NextResponse.json({ error: "Only the owner can undo a payment." }, { status: 403 });
    }

    const payable = await findPayable(kind, id);
    if (!payable) return NextResponse.json({ error: "Booking or session not found." }, { status: 404 });
    if (action === "pay" && payable.problem) return NextResponse.json({ error: payable.problem }, { status: 409 });

    const supabase = getSupabaseAdmin();
    const reference = paymentReference(payable.reference);
    let changed = false;
    if (action === "pay") {
      const payment = { amount: payable.amount, payment_status: "paid" as const, paid_at: new Date().toISOString() };
      const { error } = await supabase.from("payments").insert({
        ...payment,
        transaction_reference: reference,
        customer_id: payable.customerId,
        booking_id: kind === "booking" ? id : null,
        session_id: kind === "session" ? id : null,
        payment_method: "cash",
      });
      if (error && error.code !== "23505") throw error;
      changed = !error;
      if (error) {
        // A row exists already: either it is paid, or an earlier payment was undone.
        const { data, error: updateError } = await supabase.from("payments").update(payment)
          .eq("transaction_reference", reference).neq("payment_status", "paid").select("id");
        if (updateError) throw updateError;
        changed = (data ?? []).length > 0;
      }
    } else {
      const { data, error } = await supabase.from("payments").update({ payment_status: "pending", paid_at: null })
        .eq("transaction_reference", reference).eq("payment_status", "paid").select("id");
      if (error) throw error;
      changed = (data ?? []).length > 0;
    }

    if (kind === "booking") {
      const { error } = await supabase.from("bookings").update({ payment_status: action === "pay" ? "paid" : "unpaid" }).eq("id", id);
      if (error) throw error;
    }
    if (changed) {
      const { error } = await supabase.from("audit_logs").insert({
        user_id: access.user.id, action: action === "pay" ? "payment_received" : "payment_undone", entity_type: kind, entity_id: id,
      });
      if (error) console.error("[POST /api/admin/payments] Unable to write the audit log", error);
    }
    return NextResponse.json({ ok: true, amount: payable.amount });
  } catch (error) {
    console.error("[POST /api/admin/payments] Failed", error);
    return NextResponse.json({ error: "Unable to update the payment. Please try again." }, { status: 500 });
  }
}
