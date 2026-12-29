import { revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiRole } from "@/lib/authorization";
import { toClock } from "@/lib/club-settings";
import { SETTINGS_TAG } from "@/lib/club-settings-server";
import type { Json } from "@/lib/database.types";
import { fetchAll } from "@/lib/fetch-all";
import { DAY_END_MINUTE, DAY_START_MINUTE, SLOT_MINUTES, getClubToday, slotTimestamp } from "@/lib/schedule";
import { getSupabaseAdmin } from "@/lib/supabase";

const slotMinute = z.number().int().multipleOf(SLOT_MINUTES).min(DAY_START_MINUTE).max(DAY_END_MINUTE);
const settingsSchema = z.object({
  ratePerMinute: z.number("Enter a rate.").int("Use a whole number of rupees.").min(1, "The rate must be at least PKR 1.").max(1000, "The rate can be at most PKR 1,000."),
  openingMinute: slotMinute,
  closingMinute: slotMinute,
}).strict().refine((value) => value.closingMinute - value.openingMinute >= 60, "Closing time must be at least an hour after opening.");

export async function PUT(request: NextRequest) {
  try {
    const access = await requireApiRole(["owner"]);
    if (!access.ok) return access.response;

    const parsed = settingsSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid settings." }, { status: 400 });
    }
    const settings = parsed.data;

    const supabase = getSupabaseAdmin();
    const { data: current, error: readError } = await supabase.from("settings").select("pricing_rules").eq("id", "club").maybeSingle();
    if (readError) throw readError;
    const { error } = await supabase.from("settings").upsert({
      id: "club",
      pricing_rules: { ...(current?.pricing_rules as Record<string, Json> | undefined), ratePerMinute: settings.ratePerMinute },
      opening_hours: { open: toClock(settings.openingMinute), close: toClock(settings.closingMinute) },
    }, { onConflict: "id" });
    if (error) throw error;
    revalidateTag(SETTINGS_TAG, { expire: 0 });

    // Existing bookings are kept, so tell the owner which ones the new hours miss.
    const upcoming = await fetchAll((from, to) => supabase
      .from("bookings")
      .select("start_time,end_time")
      .in("booking_status", ["confirmed", "pending"])
      .gt("start_time", new Date().toISOString())
      .order("id")
      .range(from, to));
    const outsideHours = upcoming.filter((booking) => {
      const start = Date.parse(booking.start_time);
      const day = getClubToday(start);
      return start < slotTimestamp(day, settings.openingMinute) || Date.parse(booking.end_time) > slotTimestamp(day, settings.closingMinute);
    }).length;

    return NextResponse.json({ settings, outsideHours });
  } catch (error) {
    console.error("[PUT /api/admin/settings] Failed", error);
    return NextResponse.json({ error: "Unable to save settings." }, { status: 500 });
  }
}
