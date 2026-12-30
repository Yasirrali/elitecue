import { NextRequest, NextResponse } from "next/server";
import type { Availability } from "@/lib/availability";
import { getAvailability } from "@/lib/availability-server";
import { getClubToday, slotTimestamp } from "@/lib/schedule";

/** Public: which tables are booked and when, today unless a date is given. Never returns customer details. */
export async function GET(request: NextRequest) {
  const date = request.nextUrl.searchParams.get("date") ?? getClubToday();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(slotTimestamp(date, 0))) {
    return NextResponse.json({ error: "Invalid date" }, { status: 400 });
  }

  try {
    // The time is added here so that it is never a cached one.
    const data: Availability = { ...(await getAvailability(date)), now: Date.now() };
    return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[GET /api/availability] Failed", error);
    return NextResponse.json({ error: "Unable to load availability" }, { status: 500 });
  }
}
