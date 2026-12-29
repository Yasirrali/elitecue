import type { Metadata } from "next";
import { Suspense } from "react";
import { BookingForm } from "@/components/booking-form";
import { RATE_PER_MINUTE, formatPkr } from "@/lib/pricing";

export const metadata: Metadata = {
  title: "Book a table | Elite Break",
  description: `Reserve a snooker table at Elite Break, Karachi. ${formatPkr(RATE_PER_MINUTE)} per minute, paid at the club.`,
};

export default function BookingPage() {
  return (
    <Suspense fallback={<main className="grid min-h-screen place-items-center bg-[#07120d] p-5 text-white/70">Loading booking form…</main>}>
      <BookingForm />
    </Suspense>
  );
}
