import { AdminGate } from "@/components/admin-gate";
import { QrCodesView } from "./qr-codes-view";

export default function QrCodesPage() {
  return <AdminGate roles={["owner", "staff"]} returnTo="/admin/tables/qr"><QrCodesView /></AdminGate>;
}
