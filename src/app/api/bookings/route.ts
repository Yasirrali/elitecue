import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { availabilityChanged } from "@/lib/availability-server";
import { fetchAll, fetchByIds } from "@/lib/fetch-all";
import { bookingSchema, createDateTime } from "@/lib/booking";
import { readClubSettings } from "@/lib/club-settings-server";
import { formatHours, isWithinOpeningHours } from "@/lib/schedule";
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
    const bookings = await fetchAll((from, to) => {
      const query = supabase.from("bookings").select("*").order("start_time", { ascending: false }).order("id").range(from, to);
      return date ? query.eq("booking_date", date) : query;
    });
    const [customers, tables] = await Promise.all([
      fetchByIds(bookings.map((booking) => booking.customer_id), (ids) => supabase.from("users").select("*").in("id", ids)),
      fetchByIds(bookings.map((booking) => booking.table_id), (ids) => supabase.from("tables").select("*").in("id", ids)),
    ]);

    const customersById = new Map(customers.map((customer) => [customer.id, customer]));
    const tablesById = new Map(tables.map((table) => [table.id, table]));
    return NextResponse.json({
      now: Date.now(),
      bookings: bookings.map((booking) =>
        toApiBooking(
          booking,
          customersById.get(booking.customer_id) ?? null,
          tablesById.get(booking.table_id) ?? null,
        ),
      ),
    });
  } catch (error) {
    console.error("[GET /api/bookings] Failed", error);
    return NextResponse.json({ error: "Unable to load bookings" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const parsed = bookingSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid booking" }, { status: 400 });
    }
    if (!z.string().uuid().safeParse(parsed.data.tableId).success) {
      return NextResponse.json({ error: "Invalid table ID" }, { status: 400 });
    }

    const data = parsed.data;
    const settings = await readClubSettings();
    if (!isWithinOpeningHours(data.startTime, data.durationMinutes, settings)) {
      return NextResponse.json({ error: `Choose a time within opening hours, ${formatHours(settings)}.` }, { status: 400 });
    }
    if (!(createDateTime(data.date, data.startTime).getTime() > Date.now())) {
      return NextResponse.json({ error: "That time has already passed. Please choose a later time." }, { status: 400 });
    }
    const supabase = getSupabaseAdmin();
    await syncTableRate(data.tableId, settings.ratePerMinute);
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
    // Also when it fails: a conflict means the customer was looking at times that are out of date.
    availabilityChanged();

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

    const [{ data: booking, error: bookingError }, tableResult] = await Promise.all([
      supabase.from("bookings").select("*").eq("id", bookingId).single(),
      supabase.from("tables").select("*").eq("id", data.tableId).single(),
    ]);
    if (bookingError) throw bookingError;
    if (tableResult.error) throw tableResult.error;

    return NextResponse.json(
      // Anyone can call this, so it says nothing about the account behind the email.
      { booking: toApiBooking(booking, null, tableResult.data) },
      { status: 201 },
    );
  } catch (error) {
    console.error("[POST /api/bookings] Failed", error);
    return NextResponse.json({ error: "Something went wrong. Please try again, or call the club." }, { status: 500 });
  }
}
