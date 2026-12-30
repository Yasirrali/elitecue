"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { useEffect, useLayoutEffect, useState } from "react";
import { EliteBreakLogo } from "@/components/elite-break-logo";
import { container, primaryButton } from "@/components/site-ui";

const links = [
  { label: "Rates", href: "/pricing" },
  { label: "Contact", href: "/contact" },
  { label: "My bookings", href: "/account" },
];

export function WebsiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  // Next keeps a page in memory after you leave it, so its menu must not be left open.
  useLayoutEffect(() => () => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const navLink = (href: string) => ({
    href,
    "aria-current": pathname === href ? ("page" as const) : undefined,
    onClick: () => setOpen(false),
  });

  return (
    <header className="sticky top-0 z-50 border-b border-[#17201b]/10 bg-white">
      <div className={`${container} flex h-[72px] items-center justify-between gap-6`}>
        <Link href="/" aria-label="Elite Break home" className="rounded-xl"><EliteBreakLogo /></Link>

        <nav aria-label="Main" className="hidden items-center gap-2 md:flex">
          {links.map(({ label, href }) => (
            <Link key={href} {...navLink(href)} className="rounded-xl px-3 py-2 text-sm font-medium text-[#3d4b42] hover:text-baize aria-[current=page]:font-semibold aria-[current=page]:text-baize aria-[current=page]:underline aria-[current=page]:decoration-2 aria-[current=page]:underline-offset-8">{label}</Link>
          ))}
          <Link {...navLink("/booking")} className={`ml-3 ${primaryButton}`}>Book a table</Link>
        </nav>

        <button
          type="button"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          aria-controls="mobile-navigation"
          className="-mr-2 grid h-11 w-11 shrink-0 place-items-center rounded-xl md:hidden"
          onClick={() => setOpen((value) => !value)}
        >
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>

      {open && (
        <>
          <div aria-hidden="true" className="fixed inset-0 top-[73px] -z-10 bg-[#0d1f15]/40 md:hidden" onClick={() => setOpen(false)} />
          <nav id="mobile-navigation" aria-label="Main" className="absolute inset-x-0 top-full max-h-[calc(100dvh-73px)] overflow-y-auto border-b border-[#17201b]/10 bg-white px-5 pb-5 pt-2 md:hidden">
            {links.map(({ label, href }) => (
              <Link key={href} {...navLink(href)} className="block border-b border-[#17201b]/10 py-4 text-base font-medium aria-[current=page]:font-semibold aria-[current=page]:text-baize">{label}</Link>
            ))}
            <Link {...navLink("/booking")} className={`mt-5 w-full !py-3.5 !text-base ${primaryButton}`}>Book a table</Link>
          </nav>
        </>
      )}
    </header>
  );
}
