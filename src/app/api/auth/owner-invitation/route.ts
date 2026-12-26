import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { getInvitationEmailConfig, sendInvitationEmail } from "@/lib/invitation-email";
import { createInvitationToken, getConfiguredOwnerEmail } from "@/lib/invitation-token";

export async function POST() {
  try {
    if (!getInvitationEmailConfig()) {
      return NextResponse.json(
        {
          error: "SMTP email is not configured. Set EMAIL_SERVER_HOST, EMAIL_SERVER_PORT, EMAIL_SERVER_USER, EMAIL_SERVER_PASSWORD, and EMAIL_FROM in .env.local, then restart the server.",
        },
        { status: 503 },
      );
    }
    const email = getConfiguredOwnerEmail();
    const { token, tokenHash } = createInvitationToken();
    const { error } = await getSupabaseAdmin().rpc("create_owner_invitation", {
      p_email: email,
      p_token_hash: tokenHash,
    });

    if (error) {
      if (error.message === "owner_already_configured") {
        return NextResponse.json({ error: "An owner account already exists for a different email." }, { status: 409 });
      }
      if (error.message === "rate_limited") {
        return NextResponse.json({ error: "Owner setup link limit reached. Try again later." }, { status: 429 });
      }
      if (error.code === "PGRST202" || error.code === "42883") {
        console.error("[POST /api/auth/owner-invitation] Admin auth migration is missing", error);
        return NextResponse.json(
          { error: "The admin authentication migration has not been applied to Supabase yet." },
          { status: 503 },
        );
      }
      throw error;
    }

    await sendInvitationEmail(email, token, "owner");
    return NextResponse.json({
      message: "If owner setup is available, a one-time link was sent to the configured owner email.",
    }, { status: 202 });
  } catch (error) {
    console.error("[POST /api/auth/owner-invitation] Failed", error);
    if (error instanceof Error && error.message === "Set OWNER_EMAIL to the designated owner account email.") {
      return NextResponse.json({ error: "Set OWNER_EMAIL in .env.local, then restart the server." }, { status: 503 });
    }
    return NextResponse.json(
      { error: "Unable to send the owner setup link. Check the server log for details." },
      { status: 500 },
    );
  }
}
