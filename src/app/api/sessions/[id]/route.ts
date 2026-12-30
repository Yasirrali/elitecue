import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { availabilityChanged } from "@/lib/availability-server";
import { getSupabaseAdmin, toApiSession } from "@/lib/supabase";
import { describe } from "@/lib/payments-server";
import { requireApiRole } from "@/lib/authorization";

const sessionActionSchema = z.object({
  action: z.enum(["pause", "resume", "end"]),
}).strict();

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const access = await requireApiRole(["owner"]);
    if (!access.ok) return access.response;

    const { id } = await params;
    if (!z.string().uuid().safeParse(id).success) {
      return NextResponse.json({ error: "Invalid session ID" }, { status: 400 });
    }

    const parsed = sessionActionSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid session action" }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const { data: sessionId, error: transitionError } = await supabase.rpc("transition_session", {
      p_session_id: id,
      p_action: parsed.data.action,
    });
    availabilityChanged();

    if (transitionError) {
      if (transitionError.code === "P0001" && transitionError.message === "session_not_found") {
        return NextResponse.json({ error: "Session not found" }, { status: 404 });
      }
      if (transitionError.code === "P0001" && transitionError.message === "invalid_session_transition") {
        return NextResponse.json({ error: "This session was already changed on another screen. The page now shows the latest." }, { status: 409 });
      }
      throw transitionError;
    }
    if (!sessionId) throw new Error("Session update did not return an ID");

    const { data: session, error: sessionError } = await supabase
      .from("sessions")
      .select("*")
      .eq("id", sessionId)
      .single();
    if (sessionError) throw sessionError;

    const [customerResult, tableResult] = await Promise.all([
      supabase.from("users").select("*").eq("id", session.customer_id).single(),
      supabase.from("tables").select("*").eq("id", session.table_id).single(),
    ]);
    if (customerResult.error) throw customerResult.error;
    if (tableResult.error) throw tableResult.error;

    return NextResponse.json({
      session: toApiSession(session, customerResult.data, tableResult.data),
      // What to print when the table is stopped.
      invoice: session.session_status === "ended" ? (await describe([], [session]))[0] : null,
    });
  } catch (error) {
    console.error("[PATCH /api/sessions/:id] Failed", error);
    return NextResponse.json({ error: "Unable to update the session. Please try again." }, { status: 500 });
  }
}
