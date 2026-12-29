import { AdminGate } from "@/components/admin-gate";
import SessionsPanel from "./sessions-panel";

export default function SessionsPage() {
  return <AdminGate roles={["owner"]} returnTo="/admin/sessions"><SessionsPanel /></AdminGate>;
}
