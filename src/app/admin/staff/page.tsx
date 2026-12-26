import { StaffManagement } from "./staff-management";
import { requirePageRole } from "@/lib/authorization";

export default async function StaffPage() {
  await requirePageRole(["owner"], "/admin/staff");
  return <StaffManagement />;
}
