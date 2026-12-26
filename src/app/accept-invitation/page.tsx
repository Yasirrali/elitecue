import { Suspense } from "react";
import { AcceptInvitationForm } from "@/components/accept-invitation-form";

export default function AcceptInvitationPage() {
  return (
    <Suspense fallback={<main className="grid min-h-screen place-items-center bg-[#eef4ef] p-5">Loading invitation…</main>}>
      <AcceptInvitationForm />
    </Suspense>
  );
}
