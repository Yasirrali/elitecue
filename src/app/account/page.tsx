import Link from "next/link";
import { CalendarDays, CircleDollarSign, UserRound } from "lucide-react";
import { WebsiteHeader } from "@/components/website-header";
import { RATE_PER_HOUR, RATE_PER_MINUTE, formatPkr } from "@/lib/pricing";

export default function AccountPage() {
  return (
    <main className="min-h-screen bg-[#eef4ef]">
      <WebsiteHeader />
      <div className="mx-auto max-w-[1100px] px-5 pb-20 pt-32 lg:px-8">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#16884b]">Customer account</p><h1 className="mt-4 font-sans text-4xl font-black tracking-[-.05em] sm:text-5xl">My club.</h1>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {[["My bookings", CalendarDays], ["Payment history", CircleDollarSign], ["Profile", UserRound]].map(([title, Icon]) => {
            const I = Icon as typeof CalendarDays;
            return <div key={String(title)} className="rounded-2xl border border-[#17201b]/8 bg-[#fbfefb] p-6"><I size={22} className="text-[#16884b]" /><p className="mt-5 font-semibold">{String(title)}</p><p className="mt-2 text-sm text-[#737d77]">View your account information.</p></div>;
          })}
        </div>
        <p className="mt-8 text-sm text-[#61675f]">Table rate: <b className="text-[#111c16]">{formatPkr(RATE_PER_MINUTE)} per minute</b> ({formatPkr(RATE_PER_HOUR)} per hour), paid at the club.</p>
        <Link href="/booking" className="mt-5 inline-flex rounded-full bg-[#17442c] px-6 py-3 text-sm font-bold text-white">Book another table</Link>
      </div>
    </main>
  );
}
