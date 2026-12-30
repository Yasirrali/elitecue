import "server-only";
import { getServerSession } from "next-auth";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { cache } from "react";
import type { UserRole } from "@/lib/database.types";
import { authOptions } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase";

export type AdminRole = Extract<UserRole, "owner" | "staff">;
export type AdminUser = {
  id: string;
  email: string;
  name: string;
  role: AdminRole;
  is_active: boolean;
};

type ApiAuthorization =
  | { ok: true; user: AdminUser }
  | { ok: false; response: NextResponse };

/** Always read from the database, so removing access works at once. Asked once per page, not once per check. */
const findActiveAdminUser = cache(async (userId: string): Promise<AdminUser | null> => {
  const { data, error } = await getSupabaseAdmin()
    .from("users")
    .select("id,email,name,role,is_active")
    .eq("id", userId)
    .maybeSingle();

  if (error) throw error;
  if (!data || !data.is_active) return null;
  const role = data.role === "owner" ? "owner" : data.role === "staff" ? "staff" : null;
  if (!role) return null;
  return { ...data, role };
});

export async function requireApiRole(roles: readonly AdminRole[]): Promise<ApiAuthorization> {
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id;
  if (!userId) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Authentication required" }, { status: 401 }),
    };
  }

  const user = await findActiveAdminUser(userId);
  if (!user || !roles.includes(user.role)) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    };
  }
  return { ok: true, user };
}

export async function requirePageRole(
  roles: readonly AdminRole[],
  returnTo = "/admin/dashboard",
): Promise<AdminUser> {
  // next-auth reads the clock, which Next.js doesn't allow while prerendering.
  await io();
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id;
  if (!userId) {
    redirect(`/login?next=${encodeURIComponent(returnTo)}`);
  }

  const user = await findActiveAdminUser(userId);
  if (!user || !roles.includes(user.role)) redirect("/403");
  return user;
}
