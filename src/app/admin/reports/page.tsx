import { AdminGate } from "@/components/admin-gate";
import { ReportsView } from "./reports-view";

export default function ReportsPage() {
  return <AdminGate roles={["owner"]} returnTo="/admin/reports"><ReportsView /></AdminGate>;
}
