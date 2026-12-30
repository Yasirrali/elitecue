import type { Metadata } from "next";
import Link from "next/link";
import { CardPage } from "@/components/card-page";
import { primaryButton } from "@/components/site-ui";

export const metadata: Metadata = { title: "No access | Elite Break", robots: { index: false } };

export default function ForbiddenPage() {
  return (
    <CardPage title="You don’t have access" intro="This account is not authorized for that admin feature. Contact the owner if you need access.">
      <Link href="/admin/dashboard" className={`mt-6 ${primaryButton}`}>Go to dashboard</Link>
    </CardPage>
  );
}
