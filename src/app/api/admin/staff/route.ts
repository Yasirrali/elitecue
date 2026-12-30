import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiRole } from "@/lib/authorization";
import { getInvitationEmailConfig, sendInvitationEmail } from "@/lib/invitation-email";
import { createInvitationToken, getConfiguredOwnerEmail } from "@/lib/invitation-token";
import { getSupabaseAdmin } from "@/lib/supabase";

const inviteSchema = z.object({
  email: z.string().trim().email().max(254),
}).strict();

export async function GET() {
  try {
    const access = await requireApiRole(["owner"]);
    if (!access.ok) return access.response;

    const supabase = getSupabaseAdmin();
    const [usersResult, invitationsResult] = await Promise.all([
      supabase
        .from("users")
        .select("id,email,name,phone,role,is_active,created_at")
        .in("role", ["owner", "staff"])
        .order("created_at", { ascending: false }),
      supabase
        .from("staff_invitations")
        .select("id,email,status,created_at,expires_at,accepted_at,revoked_at")
        .eq("status", "pending")
        .gt("expires_at", new Date().toISOString())
        .order("created_at", { ascending: false }),
    ]);

    if (usersResult.error) throw usersResult.error;
    if (invitationsResult.error) throw invitationsResult.error;
    return NextResponse.json({
      users: usersResult.data ?? [],
      invitations: invitationsResult.data ?? [],
      emailReady: getInvitationEmailConfig() !== null,
    });
  } catch (error) {
    console.error("[GET /api/admin/staff] Failed", error);
    return NextResponse.json({ error: "Unable to load staff management data." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const access = await requireApiRole(["owner"]);
    if (!access.ok) return access.response;

    const parsed = inviteSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid invitation email." }, { status: 400 });
    }

    if (!getInvitationEmailConfig()) {
      return NextResponse.json(
        { error: "SMTP email is not configured. Set the SMTP and NEXTAUTH_URL variables in .env.local, then restart the server." },
        { status: 503 },
      );
    }

    const email = parsed.data.email.toLowerCase();
    if (email === access.user.email.toLowerCase() || email === getConfiguredOwnerEmail()) {
      return NextResponse.json({ error: "The owner account cannot be invited as staff." }, { status: 400 });
    }

    const { token, tokenHash } = createInvitationToken();
    const { data: invitationId, error } = await getSupabaseAdmin().rpc("create_staff_invitation", {
      p_email: email,
      p_invited_by: access.user.id,
      p_token_hash: tokenHash,
    });

    if (error) {
      if (error.message === "staff_already_active") {
        return NextResponse.json({ error: "This account already has active staff access." }, { status: 409 });
      }
      if (error.message === "invitation_already_pending") {
        return NextResponse.json({ error: "An invitation is already pending for this email." }, { status: 409 });
      }
      if (error.message === "rate_limited") {
        return NextResponse.json({ error: "Invitation limit reached. Try again later." }, { status: 429 });
      }
      if (error.code === "42501") {
        return NextResponse.json({ error: "Only the owner can invite staff." }, { status: 403 });
      }
      throw error;
    }
    if (!invitationId) throw new Error("Invitation was not created.");

    try {
      await sendInvitationEmail(email, token, "staff");
    } catch (error) {
      const { error: revokeError } = await getSupabaseAdmin().rpc("revoke_staff_invitation", {
        p_actor_id: access.user.id,
        p_invitation_id: invitationId,
      });
      if (revokeError) console.error("[POST /api/admin/staff] Failed to revoke undelivered invitation", revokeError);
      throw error;
    }

    return NextResponse.json({ message: "Staff invitation sent." }, { status: 201 });
  } catch (error) {
    console.error("[POST /api/admin/staff] Failed", error);
    return NextResponse.json({ error: "Unable to create the staff invitation." }, { status: 500 });
  }
}
