import type { Metadata } from "next";
import { DurationCalculator } from "@/components/duration-calculator";
import { WebsiteHeader } from "@/components/website-header";
import { getClubSettings } from "@/lib/club-settings-server";
import { calculateTotal, formatPkr } from "@/lib/pricing";

export async function generateMetadata(): Promise<Metadata> {
  const { ratePerMinute } = await getClubSettings();
  return {
    title: "Rates | Elite Break",
    description: `Every table is ${formatPkr(ratePerMinute)} per minute (${formatPkr(ratePerMinute * 60)} per hour). Book online, pay at the club.`,
  };
}

const examples = [30, 60, 90, 120];

export default async function PricingPage() {
  const { ratePerMinute } = await getClubSettings();
  return (
    <main className="min-h-screen bg-[#eef4ef]">
      <WebsiteHeader />
      <div className="mx-auto max-w-[1200px] px-5 pb-20 pt-32 lg:px-8">
        <h1 className="font-sans text-4xl font-black tracking-[-.05em] sm:text-5xl">One rate for every table.</h1>
        <p className="mt-4 max-w-xl text-sm leading-6 text-[#61675f]">Book online and pay over the counter when you arrive.</p>
        <div className="mt-12 grid items-start gap-5 lg:grid-cols-2">
          <div className="rounded-[24px] bg-[#10251a] p-7 text-white sm:p-9">
            <p className="text-4xl font-black tracking-[-.04em] text-[#69f29d] sm:text-5xl">{formatPkr(ratePerMinute)} per minute</p>
            <p className="mt-3 text-lg text-white/75">{formatPkr(ratePerMinute * 60)} per hour</p>
            <dl className="mt-8 divide-y divide-white/10 border-t border-white/10">
              {examples.map((minutes) => (
                <div key={minutes} className="flex items-center justify-between py-3.5 text-sm">
                  <dt className="text-white/70">{minutes} min</dt>
                  <dd className="font-bold">{formatPkr(calculateTotal(minutes, ratePerMinute))}</dd>
                </div>
              ))}
            </dl>
          </div>
          <DurationCalculator />
        </div>
      </div>
    </main>
  );
}
