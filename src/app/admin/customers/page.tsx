import { AdminGate } from "@/components/admin-gate";
import { CustomersView } from "./customers-view";

export default function CustomersPage() {
  return <AdminGate roles={["owner"]} returnTo="/admin/customers"><CustomersView /></AdminGate>;
}
