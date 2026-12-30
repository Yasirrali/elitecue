import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { availabilityChanged } from "@/lib/availability-server";
import { readClubSettings } from "@/lib/club-settings-server";
import { getSupabaseAdmin, syncTableRate } from "@/lib/supabase";
import { findOwnSession, findScannedTable, getTableVisit, visitCookieName, visitCookieValue } from "@/lib/table-visit-server";

const actionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("start"),
    n: z.number(),
    k: z.string().max(100),
    name: z.string().trim().min(2, "Enter your name.").max(60, "Use 60 characters or fewer for your name."),
    phone: z.string().trim().max(30, "Enter a shorter phone number.").optional(),
  }).strict(),
  z.object({ action: z.literal("stop"), n: z.number(), k: z.string().max(100) }).strict(),
]);

const noStore = { headers: { "Cache-Control": "no-store" } };
const fail = (error: string, status: number) => NextResponse.json({ error }, { status, ...noStore });
const BAD_CODE = "This QR code isn’t valid. Please scan the code on your table again, or ask at the counter.";

/** Public: what the phone that scanned a table's QR code can do there. */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl;
    const table = await findScannedTable(Number(searchParams.get("n")), searchParams.get("k") ?? "");
    if (!table) return fail(BAD_CODE, 404);
    const own = await findOwnSession(table, request.cookies.get(visitCookieName(table))?.value);
    return NextResponse.json(await getTableVisit(table, own), noStore);
  } catch (error) {
    console.error("[GET /api/table-visit] Failed", error);
    return fail("We couldn’t load this table. Please try again.", 500);
  }
}

/** Public: starts the clock, or stops the one this phone started. */
export async function POST(request: NextRequest) {
  try {
    const parsed = actionSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Please try again.", 400);
    const data = parsed.data;
    const table = await findScannedTable(data.n, data.k);
    if (!table) return fail(BAD_CODE, 404);
    const supabase = getSupabaseAdmin();
    const own = await findOwnSession(table, request.cookies.get(visitCookieName(table))?.value);
    const running = own !== null && own.session_status !== "ended";

    if (data.action === "stop") {
      if (!own) return fail("Only the phone that started this game can stop it. Please ask at the counter.", 403);
      if (running) {
        const { error } = await supabase.rpc("transition_session", { p_session_id: own.id, p_action: "end" });
        availabilityChanged();
        // The counter may have stopped it a moment earlier. Either way there is a bill to show.
        if (error && error.message !== "invalid_session_transition") throw error;
      }
    } else if (!running) {
      const { state } = await getTableVisit(table, null);
      if (state !== "free") return fail("This table isn’t free any more. Please choose another table or ask at the counter.", 409);
      await syncTableRate(table.id, (await readClubSettings()).ratePerMinute);
      const { data: sessionId, error } = await supabase.rpc("start_session", {
        p_session_reference: `SES-${randomUUID().slice(0, 8).toUpperCase()}`,
        p_table_id: table.id,
        p_customer_name: data.name,
        p_customer_email: `walkin-${randomUUID()}@local.club`,
        p_customer_phone: data.phone || "N/A",
      });
      availabilityChanged();
      if (error?.message === "table_unavailable") return fail("Someone just started a game on this table.", 409);
      if (error) throw error;
      if (!sessionId) throw new Error("Session was not created");
      const cookie = visitCookieValue(sessionId);
      const response = NextResponse.json(await getTableVisit(table, await findOwnSession(table, cookie)), { status: 201, ...noStore });
      response.cookies.set(visitCookieName(table), cookie, {
        httpOnly: true, sameSite: "lax", secure: request.nextUrl.protocol === "https:", path: "/", maxAge: 60 * 60 * 24,
      });
      return response;
    }
    return NextResponse.json(await getTableVisit(table, await findOwnSession(table, request.cookies.get(visitCookieName(table))?.value)), noStore);
  } catch (error) {
    console.error("[POST /api/table-visit] Failed", error);
    return fail("Something went wrong. Please try again, or ask at the counter.", 500);
  }
}
