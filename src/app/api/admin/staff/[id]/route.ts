import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiRole } from "@/lib/authorization";
import { getSupabaseAdmin } from "@/lib/supabase";

const updateStaffSchema = z.object({
  role: z.enum(["staff", "customer"]).optional(),
  isActive: z.boolean().optional(),
}).strict().refine((value) => Object.keys(value).length > 0, "Provide a role or account status.");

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

    const parsed = updateStaffSchema.safeParse(await request.json());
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
