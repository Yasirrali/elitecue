import { NextResponse } from "next/server";
import { requireApiRole } from "@/lib/authorization";
import { getSupabaseAdmin } from "@/lib/supabase";

/** A small answer that differs whenever a booking, game, payment or table has changed. Admin pages ask for it often. */
export async function GET() {
  try {
    const access = await requireApiRole(["owner", "staff"]);
    if (!access.ok) return access.response;

    const supabase = getSupabaseAdmin();
    const latest = await Promise.all((["bookings", "sessions", "payments", "tables"] as const).map(async (table) => {
      const { data, error } = await supabase.from(table).select("id,updated_at").order("updated_at", { ascending: false }).limit(1);
      if (error) throw error;
      return data.map((row) => `${row.id}@${row.updated_at}`).join();
    }));
    return NextResponse.json({ version: latest.join("|") }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[GET /api/admin/changes] Failed", error);
    return NextResponse.json({ error: "Unable to check for changes." }, { status: 500 });
  }
}
