import { AdminShell } from "@/components/admin-shell";
import { requirePageRole } from "@/lib/authorization";

export const instant = false;

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePageRole(["owner", "staff"]);
  return <AdminShell role={user.role} email={user.email}>{children}</AdminShell>;
}
