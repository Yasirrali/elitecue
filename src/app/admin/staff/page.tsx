import { AdminGate } from "@/components/admin-gate";
import { StaffManagement } from "./staff-management";

export default function StaffPage() {
  return <AdminGate roles={["owner"]} returnTo="/admin/staff"><StaffManagement /></AdminGate>;
}
