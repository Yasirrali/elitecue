"use client";

import Link from "next/link";
import { ArrowUpRight, CircleUserRound, Menu, X } from "lucide-react";
import { useEffect, useState } from "react";
import { EliteBreakLogo } from "@/components/elite-break-logo";

const links = [
  ["Club", "/"],
  ["Reserve", "/booking"],
  ["Rates", "/pricing"],
  ["Visit", "/contact"],
] as const;

export function WebsiteHeader() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <header className="fixed inset-x-0 top-3 z-50 px-3">
      <div className="relative mx-auto flex h-[68px] max-w-[1320px] items-center justify-between rounded-2xl border border-white/10 bg-[#07120d]/90 px-4 text-white shadow-[0_12px_42px_rgba(0,0,0,.24)] backdrop-blur-2xl sm:px-6">
        <Link href="/" className="flex items-center" aria-label="Elite Break home">
          <EliteBreakLogo />
        </Link>

        <nav aria-label="Main navigation" className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-1 rounded-xl border border-white/[.06] bg-white/[.035] p-1 lg:flex">
          {links.map(([label, href]) => {
            return (
              <Link
                key={href}
                href={href}
                className="rounded-lg px-4 py-2 text-[12px] font-semibold text-white/60 transition-colors hover:bg-white/[.07] hover:text-[#7af4a5]"
              >
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          <Link
            href="/account"
            aria-label="My bookings"
            title="My bookings"
            className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 text-white/75 transition hover:border-[#55ef91]/40 hover:text-[#7af4a5]"
          >
            <CircleUserRound size={18} />
          </Link>
          <Link
            href="/booking"
            className="group inline-flex items-center gap-2 rounded-xl bg-[#55ef91] px-4 py-3 text-[11px] font-black uppercase tracking-[.08em] text-[#07120d] transition hover:bg-[#8dffb6]"
          >
            Book a frame <ArrowUpRight size={15} className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </Link>
        </div>

        <button
          type="button"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          aria-controls="mobile-navigation"
          className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-white/10 text-white lg:hidden"
          onClick={() => setOpen((value) => !value)}
        >
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>

        {open && <div aria-hidden="true" className="fixed inset-0 -z-10 h-dvh lg:hidden" onClick={() => setOpen(false)} />}
        {open && (
          <nav
            id="mobile-navigation"
            aria-label="Mobile navigation"
            className="absolute left-0 right-0 top-[76px] max-h-[calc(100dvh-100px)] overflow-y-auto rounded-2xl border border-white/10 bg-[#07120d] p-3 shadow-2xl backdrop-blur-2xl lg:hidden"
          >
            {links.map(([label, href]) => {
              return (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setOpen(false)}
                  className="mb-1 flex items-center justify-between rounded-xl px-4 py-3.5 text-base font-semibold text-white/75 transition hover:bg-white/[.06] hover:text-[#7af4a5] last:mb-0"
                >
                  {label}
                </Link>
              );
            })}
            <Link href="/account" onClick={() => setOpen(false)} className="mt-2 flex items-center gap-2 border-t border-white/10 px-4 py-4 text-base text-white/75">
              <CircleUserRound size={18} /> My bookings
            </Link>
            <Link href="/booking" onClick={() => setOpen(false)} className="flex items-center justify-center gap-2 rounded-xl bg-[#55ef91] px-4 py-3.5 text-sm font-bold text-[#07120d]">
              Book a frame <ArrowUpRight size={16} />
            </Link>
          </nav>
        )}
      </div>
    </header>
  );
}
