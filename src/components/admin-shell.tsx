"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3, CalendarDays, CircleDollarSign, LayoutDashboard, Menu,
  Settings, TableProperties, Timer, Users, UserRoundCog, X,
} from "lucide-react";
import { createContext, useContext, useState } from "react";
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

  return (
    <AdminRoleContext.Provider value={role}>
    <div className="min-h-screen bg-[#eef4ef] text-[#111c16]">
      <aside className={`fixed bottom-0 left-0 top-0 z-50 w-[260px] bg-[#08120e] text-white transition-transform lg:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex h-20 items-center justify-between px-6">
          <Link href="/admin/dashboard" className="flex items-center">
            <EliteBreakLogo />
          </Link>
          <button type="button" aria-label="Close menu" className="lg:hidden" onClick={() => setOpen(false)}><X size={18} /></button>
        </div>
        <nav className="mt-5 px-3">
          {nav.filter((item) => !item.ownerOnly || role === "owner").map(({ label, href, icon: Icon }) => (
            <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined} onClick={() => setOpen(false)} className={`mb-1 flex items-center gap-3 rounded-xl px-4 py-3 text-sm ${pathname === href ? "bg-[#17442c] text-[#55ef91]" : "text-white/60 hover:bg-white/5 hover:text-white"}`}>
              <Icon size={18} /><span>{label}</span>
            </Link>
          ))}
        </nav>
        <div className="absolute bottom-5 left-3 right-3 rounded-xl border border-white/8 p-4">
          <p className="text-xs text-white/45">Signed in as</p>
          <p className="mt-1 truncate text-sm font-semibold">{email}</p>
          <Link href="/" className="mt-3 block text-xs text-[#55ef91]">View customer website</Link>
          <button type="button" onClick={() => void signOut({ callbackUrl: "/login" })} className="mt-3 text-xs font-semibold text-white/70 hover:text-white">Sign out</button>
        </div>
      </aside>
      <div className="lg:pl-[260px]">
        <header className="sticky top-0 z-40 flex h-20 items-center justify-between border-b border-[#17201b]/8 bg-white/95 px-5 backdrop-blur-xl lg:px-8">
          <button type="button" aria-label="Open menu" className="lg:hidden" onClick={() => setOpen(true)}><Menu /></button>
          <div className="hidden lg:block">
            <p className="text-xs text-[#8a918d] capitalize">{role} access</p>
            <p className="mt-1 text-sm font-semibold">Club operations</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block"><p className="text-sm font-semibold">{email}</p><p className="text-xs capitalize text-[#8a918d]">{role}</p></div>
            <div className="grid h-10 w-10 place-items-center rounded-full bg-[#17442c] text-sm font-bold uppercase text-[#55ef91]">{email.slice(0, 2)}</div>
            <button type="button" onClick={() => void signOut({ callbackUrl: "/login" })} className="hidden rounded-lg border border-[#17201b]/10 px-3 py-2 text-xs font-bold sm:block">Sign out</button>
          </div>
        </header>
        <main className="p-5 lg:p-8">{children}</main>
      </div>
    </div>
    </AdminRoleContext.Provider>
  );
}
