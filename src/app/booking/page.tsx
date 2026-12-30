import type { Metadata } from "next";
import { Suspense } from "react";
import { BookingForm } from "@/components/booking-form";
import { SitePage } from "@/components/site-page";
import { container } from "@/components/site-ui";
import { TODAY_URL } from "@/lib/availability";
import { getClubSettings } from "@/lib/club-settings-server";
import { formatPkr } from "@/lib/pricing";

export async function generateMetadata(): Promise<Metadata> {
  const { ratePerMinute } = await getClubSettings();
  return {
    title: "Book a table | Elite Break",
    description: `Book a snooker table at Elite Break, Karachi. ${formatPkr(ratePerMinute)} per minute, paid at the club.`,
  };
}

export default function BookingPage() {
  return (
    <SitePage>
      <link rel="preload" as="fetch" href={TODAY_URL} crossOrigin="anonymous" />
      <Suspense fallback={<div role="status" className={`${container} pb-20 pt-10 sm:pt-14`}><span className="sr-only">Loading booking form</span><div className="h-[1100px] animate-pulse rounded-2xl bg-white" /></div>}>
        <BookingForm />
      </Suspense>
    </SitePage>
  );
}
