import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiRole } from "@/lib/authorization";
import { getSupabaseAdmin } from "@/lib/supabase";

const accessSchema = z.object({
  role: z.enum(["staff", "customer"]).optional(),
  isActive: z.boolean().optional(),
}).strict().refine((value) => Object.keys(value).length > 0, "Provide a role or account status.");
const detailsSchema = z.object({
  name: z.string().trim().min(2, "Enter their name.").max(100, "Use 100 characters or fewer for the name."),
  phone: z.string().trim().min(7, "Enter their phone number.").max(30, "Enter a shorter phone number."),
}).strict();

/** An unused invitation would stay listed with a dead link and block inviting them again. */
async function cancelInvitations(actorId: string, email: string) {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.from("staff_invitations").select("id").eq("status", "pending").eq("email", email.toLowerCase());
  const results = await Promise.all((data ?? []).map(({ id }) => supabase.rpc("revoke_staff_invitation", { p_actor_id: actorId, p_invitation_id: id })));
  const failure = error ?? results.find((result) => result.error)?.error;
  // Their access has already ended by now, so this is not a reason to report a failure.
  if (failure) console.error("[PATCH /api/admin/staff/:id] Unable to cancel an unused invitation", failure);
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const access = await requireApiRole(["owner"]);
    if (!access.ok) return access.response;

    const { id } = await params;
    if (!z.string().uuid().safeParse(id).success) {
      return NextResponse.json({ error: "Invalid user ID." }, { status: 400 });
    }
    if (id === access.user.id) {
      return NextResponse.json({ error: "You cannot change your own role or access." }, { status: 403 });
    }

    const body: unknown = await request.json().catch(() => null);
    if (typeof body === "object" && body !== null && "name" in body) {
      const details = detailsSchema.safeParse(body);
      if (!details.success) return NextResponse.json({ error: details.error.issues[0]?.message ?? "Invalid details." }, { status: 400 });
      const { data: updated, error: updateError } = await getSupabaseAdmin()
        .from("users").update(details.data).eq("id", id).eq("role", "staff").select("id");
      if (updateError) throw updateError;
      if (!updated.length) return NextResponse.json({ error: "User not found or cannot be managed." }, { status: 404 });
      return NextResponse.json({ ok: true });
    }

    const parsed = accessSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid account update." }, { status: 400 });
    }

    const { data, error } = await getSupabaseAdmin().rpc("update_staff_access", {
      p_actor_id: access.user.id,
      p_target_id: id,
      p_role: parsed.data.role ?? null,
      p_is_active: parsed.data.isActive ?? null,
    });

    if (error) {
      if (error.message === "cannot_change_own_access") {
        return NextResponse.json({ error: "You cannot change your own role or access." }, { status: 403 });
      }
      if (error.message === "staff_user_not_found") {
        return NextResponse.json({ error: "User not found or cannot be managed." }, { status: 404 });
      }
      if (error.code === "42501") return NextResponse.json({ error: "Owner access required." }, { status: 403 });
      throw error;
    }

    const user = data?.[0];
    if (!user) throw new Error("Staff access update did not return a user.");
    if (!user.active || user.user_role !== "staff") await cancelInvitations(access.user.id, user.user_email);
    return NextResponse.json({
      user: {
        _id: user.user_id,
        email: user.user_email,
        name: user.display_name,
        role: user.user_role,
        isActive: user.active,
      },
    });
  } catch (error) {
    console.error("[PATCH /api/admin/staff/:id] Failed", error);
    return NextResponse.json({ error: "Unable to update staff access." }, { status: 500 });
  }
}
