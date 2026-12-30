import Link from "next/link";
import type { ReactNode } from "react";
import { EliteBreakLogo } from "@/components/elite-break-logo";
import { panel, textLink } from "@/components/site-ui";

/** One short form or message under the logo: sign in, invitations and no access. */
export function CardPage({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return (
    <main className="grid flex-1 place-items-center px-5 py-12">
      <div className="w-full max-w-md">
        <Link href="/" aria-label="Elite Break home" className="inline-block rounded-xl"><EliteBreakLogo /></Link>
        <section className={`${panel} mt-6 p-6 sm:p-9`}>
          <h1 className="font-display text-3xl font-semibold tracking-tight">{title}</h1>
          <p className="mt-2 text-sm leading-6 text-muted">{intro}</p>
          {children}
        </section>
        <p className="mt-6 text-sm"><Link href="/" className={`tap ${textLink}`}>Back to the website</Link></p>
      </div>
    </main>
  );
}
