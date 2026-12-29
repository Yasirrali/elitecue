import { AdminGate } from "@/components/admin-gate";
import { PaymentsView } from "./payments-view";

export default function PaymentsPage() {
  return <AdminGate roles={["owner", "staff"]} returnTo="/admin/payments"><PaymentsView /></AdminGate>;
}
