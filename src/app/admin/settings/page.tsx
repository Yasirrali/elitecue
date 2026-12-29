import { AdminGate } from "@/components/admin-gate";
import { readClubSettings } from "@/lib/club-settings-server";
import { SettingsForm } from "./settings-form";

async function SavedSettings() {
  return <SettingsForm saved={await readClubSettings()} />;
}

export default function SettingsPage() {
  return <AdminGate roles={["owner"]} returnTo="/admin/settings"><SavedSettings /></AdminGate>;
}
