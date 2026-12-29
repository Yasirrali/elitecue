import type { Metadata } from "next";
import { MyBookings } from "@/components/my-bookings";
import { WebsiteHeader } from "@/components/website-header";
import { getClubSettings } from "@/lib/club-settings-server";
import { formatPkr } from "@/lib/pricing";

export const metadata: Metadata = {
  title: "My bookings | Elite Break",
  description: "See your upcoming and past table bookings at Elite Break, Karachi.",
};

export default async function AccountPage() {
  const { ratePerMinute } = await getClubSettings();
  return (
    <main className="min-h-screen bg-[#eef4ef] text-[#111c16]">
      <WebsiteHeader />
      <div className="mx-auto max-w-[1100px] px-4 pb-20 pt-28 sm:px-6 sm:pt-32 lg:px-8">
        <h1 className="text-4xl font-black tracking-[-.05em] sm:text-5xl">My bookings</h1>
        <p className="mt-3 text-sm leading-6 text-[#61705f]">Check your times and what to pay at the club. No password needed. Every table is {formatPkr(ratePerMinute)} per minute.</p>
        <MyBookings />
      </div>
    </main>
  );
}
