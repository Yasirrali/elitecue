import SessionsPanel from "./sessions-panel";
import { requirePageRole } from "@/lib/authorization";

export default async function SessionsPage() {
  await requirePageRole(["owner"], "/admin/sessions");
  return <SessionsPanel />;
}
