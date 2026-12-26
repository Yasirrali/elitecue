import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiRole } from "@/lib/authorization";
import { getSupabaseAdmin } from "@/lib/supabase";

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const access = await requireApiRole(["owner"]);
    if (!access.ok) return access.response;

    const { id } = await params;
    if (!z.string().uuid().safeParse(id).success) {
      return NextResponse.json({ error: "Invalid invitation ID." }, { status: 400 });
    }

    const { data, error } = await getSupabaseAdmin().rpc("revoke_staff_invitation", {
      p_actor_id: access.user.id,
      p_invitation_id: id,
    });
    if (error) {
      if (error.message === "pending_invitation_not_found") {
        return NextResponse.json({ error: "Pending invitation not found." }, { status: 404 });
      }
      if (error.code === "42501") return NextResponse.json({ error: "Owner access required." }, { status: 403 });
      throw error;
    }
    if (!data) throw new Error("Invitation was not revoked.");
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[DELETE /api/admin/staff/invitations/:id] Failed", error);
    return NextResponse.json({ error: "Unable to revoke invitation." }, { status: 500 });
  }
}
