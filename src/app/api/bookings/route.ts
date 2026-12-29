import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import type { TableRow, UserRow } from "@/lib/database.types";
import { bookingSchema } from "@/lib/booking";
import { getSupabaseAdmin, syncTableRate, toApiBooking } from "@/lib/supabase";
import { requireApiRole } from "@/lib/authorization";

export async function GET(request: NextRequest) {
  try {
    const access = await requireApiRole(["owner", "staff"]);
    if (!access.ok) return access.response;

    const date = request.nextUrl.searchParams.get("date");
    if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return NextResponse.json({ error: "Invalid booking date" }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    let query = supabase.from("bookings").select("*").order("start_time", { ascending: true });
    if (date) query = query.eq("booking_date", date);

    const { data: bookings, error } = await query;
    if (error) throw error;

    const customerIds = [...new Set((bookings ?? []).map((booking) => booking.customer_id))];
    const tableIds = [...new Set((bookings ?? []).map((booking) => booking.table_id))];
    let customers: UserRow[] = [];
    let tables: TableRow[] = [];

    if (customerIds.length) {
      const result = await supabase.from("users").select("*").in("id", customerIds);
      if (result.error) throw result.error;
      customers = result.data ?? [];
    }
    if (tableIds.length) {
      const result = await supabase.from("tables").select("*").in("id", tableIds);
      if (result.error) throw result.error;
      tables = result.data ?? [];
    }

    const customersById = new Map(customers.map((customer) => [customer.id, customer]));
    const tablesById = new Map(tables.map((table) => [table.id, table]));
    return NextResponse.json({
      bookings: (bookings ?? []).map((booking) =>
        toApiBooking(
          booking,
          customersById.get(booking.customer_id) ?? null,
          tablesById.get(booking.table_id) ?? null,
        ),
      ),
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to load bookings" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const parsed = bookingSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid booking" }, { status: 400 });
    }
    if (!z.string().uuid().safeParse(parsed.data.tableId).success) {
      return NextResponse.json({ error: "Invalid table ID" }, { status: 400 });
    }

    const data = parsed.data;
    const supabase = getSupabaseAdmin();
    await syncTableRate(data.tableId);
    const { data: bookingId, error: createError } = await supabase.rpc("create_booking", {
      p_booking_reference: `GB-${randomUUID().slice(0, 8).toUpperCase()}`,
      p_table_id: data.tableId,
      p_date: data.date,
      p_start_time: data.startTime,
      p_duration: data.durationMinutes / 60,
      p_customer_name: data.customerName,
      p_customer_email: data.customerEmail.toLowerCase(),
      p_customer_phone: data.customerPhone,
    });

    if (createError) {
      if (createError.code === "P0001" && createError.message === "table_unavailable") {
        return NextResponse.json({ error: "This table is unavailable" }, { status: 409 });
      }
      if (
        (createError.code === "P0001" && createError.message === "booking_conflict")
        || createError.code === "23505"
      ) {
        return NextResponse.json({ error: "That table is already booked for the selected time" }, { status: 409 });
      }
      throw createError;
    }
    if (!bookingId) throw new Error("Booking was not created");

    const { data: booking, error: bookingError } = await supabase
      .from("bookings")
      .select("*")
      .eq("id", bookingId)
      .single();
    if (bookingError) throw bookingError;

    const [customerResult, tableResult] = await Promise.all([
      supabase.from("users").select("*").eq("id", booking.customer_id).single(),
      supabase.from("tables").select("*").eq("id", booking.table_id).single(),
    ]);
    if (customerResult.error) throw customerResult.error;
    if (tableResult.error) throw tableResult.error;

    return NextResponse.json(
      { booking: toApiBooking(booking, customerResult.data, tableResult.data) },
      { status: 201 },
    );
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to create booking" },
      { status: 500 },
    );
  }
}
