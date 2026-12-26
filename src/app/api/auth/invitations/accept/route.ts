import { hash } from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createHash } from "node:crypto";
import { getConfiguredOwnerEmail } from "@/lib/invitation-token";
import { getSupabaseAdmin } from "@/lib/supabase";

const acceptInvitationSchema = z.object({
  token: z.string().min(40).max(100),
  name: z.string().trim().min(2).max(100),
  phone: z.string().trim().min(7).max(30),
  password: z.string().min(12).max(72),
}).strict();

export async function POST(request: NextRequest) {
  const parsed = acceptInvitationSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid invitation details." }, { status: 400 });
  }

  try {
    const tokenHash = createHash("sha256").update(parsed.data.token).digest("hex");
    const passwordHash = await hash(parsed.data.password, 12);
    const { data, error } = await getSupabaseAdmin().rpc("accept_admin_invitation", {
      p_token_hash: tokenHash,
      p_owner_email: getConfiguredOwnerEmail(),
      p_name: parsed.data.name,
      p_phone: parsed.data.phone,
      p_password_hash: passwordHash,
    });

    if (error) {
      if (error.message.includes("invitation_invalid_or_expired")) {
        return NextResponse.json({ error: "This invitation is invalid, expired, or already used." }, { status: 400 });
      }
      if (error.message.includes("owner_already_configured")) {
        return NextResponse.json({ error: "Owner setup is already assigned to another account." }, { status: 409 });
      }
      throw error;
    }

    const user = data?.[0];
    if (!user) throw new Error("Invitation acceptance did not return an account.");
    return NextResponse.json({ email: user.user_email });
  } catch (error) {
    console.error("[POST /api/auth/invitations/accept] Failed", error);
    return NextResponse.json({ error: "Unable to accept this invitation." }, { status: 500 });
  }
}
