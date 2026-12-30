import type { Metadata } from "next";
import { MyBookings } from "@/components/my-bookings";
import { SitePage } from "@/components/site-page";
import { PageHeading, container } from "@/components/site-ui";

export const metadata: Metadata = {
  title: "My bookings | Elite Break",
  description: "See your upcoming and past table bookings at Elite Break, Karachi.",
};

export default function AccountPage() {
  return (
    <SitePage>
      <div className={`${container} pb-20 pt-10 sm:pt-14`}>
        <PageHeading title="My bookings">Check your times and what to pay at the club. No password needed.</PageHeading>
        <MyBookings />
      </div>
    </SitePage>
  );
}
