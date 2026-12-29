"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3, CalendarDays, CircleDollarSign, LayoutDashboard, Menu,
  Settings, TableProperties, Timer, Users, UserRoundCog, X,
} from "lucide-react";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { signOut } from "next-auth/react";
import type { UserRole } from "@/lib/database.types";
import { EliteBreakLogo } from "@/components/elite-break-logo";

type AdminRole = Extract<UserRole, "owner" | "staff">;

const nav = [
  { label: "Dashboard", href: "/admin/dashboard", icon: LayoutDashboard, ownerOnly: false },
  { label: "Tables", href: "/admin/tables", icon: TableProperties, ownerOnly: false },
  { label: "Bookings", href: "/admin/bookings", icon: CalendarDays, ownerOnly: false },
  { label: "Live Sessions", href: "/admin/sessions", icon: Timer, ownerOnly: true },
  { label: "Customers", href: "/admin/customers", icon: Users, ownerOnly: true },
  { label: "Payments", href: "/admin/payments", icon: CircleDollarSign, ownerOnly: false },
  { label: "Reports", href: "/admin/reports", icon: BarChart3, ownerOnly: true },
  { label: "Staff", href: "/admin/staff", icon: UserRoundCog, ownerOnly: true },
  { label: "Settings", href: "/admin/settings", icon: Settings, ownerOnly: true },
];

const AdminRoleContext = createContext<AdminRole>("staff");

export function useAdminRole() {
  return useContext(AdminRoleContext);
}

export function AdminShell({ children, role, email }: { children: React.ReactNode; role: AdminRole; email: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const openButton = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!open) return;
    const opener = openButton.current;
    menu.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      opener?.focus();
    };
  }, [open]);

  return (
    <AdminRoleContext.Provider value={role}>
    <div className="min-h-screen bg-[#eef4ef] text-[#111c16]">
      {open && <div aria-hidden="true" onClick={() => setOpen(false)} className="fixed inset-0 z-50 bg-[#08120e]/50 lg:hidden" />}
      <aside ref={menu} tabIndex={-1} aria-label="Admin menu" id="admin-menu" data-drawer={open ? "open" : "closed"} className={`fixed left-0 top-0 z-50 flex h-dvh w-[280px] max-w-[85vw] flex-col overflow-y-auto overscroll-contain bg-[#08120e] outline-none text-white lg:visible lg:w-[260px] lg:translate-x-0 ${open ? "translate-x-0 transition-transform" : "invisible -translate-x-full transition-[transform,visibility]"}`}>
        <div className="flex h-20 shrink-0 items-center justify-between px-6">
          <Link href="/admin/dashboard" className="flex items-center">
            <EliteBreakLogo />
          </Link>
          <button type="button" aria-label="Close menu" className="-mr-3 grid h-11 w-11 shrink-0 place-items-center rounded-xl focus-visible:ring-2 focus-visible:ring-[#55ef91] lg:hidden" onClick={() => setOpen(false)}><X size={20} /></button>
        </div>
        <nav aria-label="Admin" className="mt-2 px-3 lg:mt-5">
          {nav.filter((item) => !item.ownerOnly || role === "owner").map(({ label, href, icon: Icon }) => (
            <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined} onClick={() => setOpen(false)} className={`mb-1 flex items-center gap-3 rounded-xl px-4 py-3 text-sm ${pathname === href ? "bg-[#17442c] text-[#55ef91]" : "text-white/60 hover:bg-white/5 hover:text-white"}`}>
              <Icon size={18} /><span>{label}</span>
            </Link>
          ))}
        </nav>
        <div className="mx-3 mb-5 mt-auto rounded-xl border border-white/8 p-4">
          <p className="text-xs text-white/45">Signed in as</p>
          <p className="mt-1 truncate text-sm font-semibold">{email}</p>
          <Link href="/" className="tap mt-3 block w-full text-xs text-[#55ef91]">View customer website</Link>
          <button type="button" onClick={() => void signOut({ callbackUrl: "/login" })} className="tap mt-3 w-full text-left text-xs font-semibold text-white/70 hover:text-white max-sm:mt-0">Sign out</button>
        </div>
      </aside>
      <div className="lg:pl-[260px]">
        <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-[#17201b]/8 bg-white/95 px-4 backdrop-blur-xl sm:px-5 lg:h-20 lg:px-8">
          <button type="button" ref={openButton} aria-label="Open menu" aria-expanded={open} aria-controls="admin-menu" className="-ml-2 grid h-11 w-11 place-items-center rounded-xl focus-visible:ring-2 focus-visible:ring-[#188447] lg:hidden" onClick={() => setOpen(true)}><Menu /></button>
          <div className="hidden lg:block">
            <p className="text-xs text-[#8a918d] capitalize">{role} access</p>
            <p className="mt-1 text-sm font-semibold">Club operations</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block"><p className="text-sm font-semibold">{email}</p><p className="text-xs capitalize text-[#8a918d]">{role}</p></div>
            <div className="grid h-10 w-10 place-items-center rounded-full bg-[#17442c] text-sm font-bold uppercase text-[#55ef91]">{email.slice(0, 2)}</div>
            <button type="button" onClick={() => void signOut({ callbackUrl: "/login" })} className="hidden min-h-10 rounded-lg border border-[#17201b]/10 px-3 py-2 text-xs font-bold sm:block">Sign out</button>
          </div>
        </header>
        <main className="px-4 py-5 sm:px-5 lg:p-8">{children}</main>
      </div>
    </div>
    </AdminRoleContext.Provider>
  );
}
