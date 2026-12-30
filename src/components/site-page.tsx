import type { ReactNode } from "react";
import { WebsiteFooter } from "@/components/website-footer";
import { WebsiteHeader } from "@/components/website-header";

/** The header and footer around every page customers see. */
export function SitePage({ children }: { children: ReactNode }) {
  return (
    <>
      <WebsiteHeader />
      <main className="flex-1">{children}</main>
      <WebsiteFooter />
    </>
  );
}
