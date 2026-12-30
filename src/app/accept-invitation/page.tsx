import type { Metadata } from "next";
import { Suspense } from "react";
import { AcceptInvitationForm } from "@/components/accept-invitation-form";
import { CardPage } from "@/components/card-page";

export const metadata: Metadata = { title: "Accept your invitation | Elite Break", robots: { index: false } };

export default function AcceptInvitationPage() {
  return (
    <CardPage title="Create your account" intro="Choose your own password to activate this one-time invitation.">
      <Suspense fallback={<div role="status" className="mt-7 h-80 animate-pulse rounded-xl bg-[#edf3ee]"><span className="sr-only">Loading invitation</span></div>}>
        <AcceptInvitationForm />
      </Suspense>
    </CardPage>
  );
}
