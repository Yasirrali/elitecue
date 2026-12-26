import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiRole } from "@/lib/authorization";
import { getSupabaseAdmin } from "@/lib/supabase";

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const access = await requireApiRole(["owner", "staff"]);
    if (!access.ok) return access.response;

    const { id } = await params;
    if (!z.string().uuid().safeParse(id).success) {
      return NextResponse.json({ error: "Invalid booking ID." }, { status: 400 });
    }

    const { data, error } = await getSupabaseAdmin().rpc("cancel_booking", {
      p_actor_id: access.user.id,
      p_booking_id: id,
    });
    if (error) {
      if (error.message === "booking_not_found") {
        return NextResponse.json({ error: "Booking not found." }, { status: 404 });
      }
      if (error.message === "completed_booking_cannot_be_cancelled") {
        return NextResponse.json({ error: "Completed bookings cannot be cancelled." }, { status: 409 });
      }
      if (error.code === "42501") return NextResponse.json({ error: "Staff access required." }, { status: 403 });
      throw error;
    }
    if (!data) throw new Error("Booking was not cancelled.");
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[DELETE /api/admin/bookings/:id] Failed", error);
    return NextResponse.json({ error: "Unable to cancel booking." }, { status: 500 });
  }
}
