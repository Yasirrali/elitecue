import type { Metadata } from "next";
import { Suspense } from "react";
import { SitePage } from "@/components/site-page";
import { TableVisitView } from "@/components/table-visit";

export const metadata: Metadata = {
  title: "Your table | Elite Break",
  description: "Start or stop your game, or book this table for later.",
  robots: { index: false },
  // The address holds the table's private code, so don't pass it on to other sites.
  referrer: "same-origin",
};

export default function TablePage() {
  return (
    <SitePage>
      <div className="mx-auto w-full max-w-[520px] px-4 pb-16 pt-6 sm:pt-12">
        <Suspense fallback={<div role="status" className="h-96 animate-pulse rounded-2xl bg-white"><span className="sr-only">Loading your table</span></div>}>
          <TableVisitView />
        </Suspense>
      </div>
    </SitePage>
  );
}
