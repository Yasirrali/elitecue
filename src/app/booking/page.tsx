import type { Metadata } from "next";
import { Suspense } from "react";
import { BookingForm } from "@/components/booking-form";
import { getClubSettings } from "@/lib/club-settings-server";
import { formatPkr } from "@/lib/pricing";

export async function generateMetadata(): Promise<Metadata> {
  const { ratePerMinute } = await getClubSettings();
  return {
    title: "Book a table | Elite Break",
    description: `Reserve a snooker table at Elite Break, Karachi. ${formatPkr(ratePerMinute)} per minute, paid at the club.`,
  };
}

export default function BookingPage() {
  return (
    <Suspense fallback={<main className="grid min-h-screen place-items-center bg-[#eef4ef] p-5 text-[#61705f]">Loading booking form…</main>}>
      <BookingForm />
    </Suspense>
  );
}
