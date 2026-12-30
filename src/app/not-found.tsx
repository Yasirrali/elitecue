import type { Metadata } from "next";
import Link from "next/link";
import { SitePage } from "@/components/site-page";
import { PageHeading, container, primaryButton, secondaryButton } from "@/components/site-ui";
import { SnookerTable } from "@/components/snooker-table";

export const metadata: Metadata = { title: "Page not found | Elite Break" };

export default function NotFound() {
  return (
    <SitePage>
      <div className={`${container} grid items-center gap-12 pb-20 pt-10 sm:pt-14 lg:grid-cols-2 lg:gap-16`}>
        <div>
          <PageHeading title="Page not found">The address may have a typo, or the page may have moved.</PageHeading>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/booking" className={primaryButton}>Book a table</Link>
            <Link href="/" className={secondaryButton}>Go to the home page</Link>
          </div>
        </div>
        <SnookerTable state="empty" />
      </div>
    </SitePage>
  );
}
