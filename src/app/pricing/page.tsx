import type { Metadata } from "next";
import { DurationCalculator } from "@/components/duration-calculator";
import { SitePage } from "@/components/site-page";
import { PageHeading, container } from "@/components/site-ui";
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
const charging = [
  { title: "Booked online", text: "You pay for the time you book, at the price shown when you book it." },
  { title: "Walk-ins", text: "You pay for the time you play, counted by the second and rounded up to a full rupee." },
  { title: "Payment", text: "Cash at the counter. Nothing is charged online." },
];

export default async function PricingPage() {
  const { ratePerMinute } = await getClubSettings();
  return (
    <SitePage>
      <div className={`${container} pb-20 pt-10 sm:pt-14`}>
        <PageHeading title="One rate for every table">The same price at any time of day. Book online and pay at the counter when you arrive.</PageHeading>
        <div className="mt-9 grid gap-5 lg:grid-cols-2">
          <div className="rounded-2xl bg-baize p-6 text-white sm:p-9">
            <p className="font-display text-4xl font-semibold tracking-tight">{formatPkr(ratePerMinute)} per minute</p>
            <p className="mt-2 text-lg text-white/75">{formatPkr(ratePerMinute * 60)} per hour</p>
            <dl className="mt-8 divide-y divide-white/15 border-y border-white/15">
              {examples.map((minutes) => (
                <div key={minutes} className="flex items-center justify-between py-4">
                  <dt className="text-white/80">{minutes} min</dt>
                  <dd className="font-semibold tabular-nums">{formatPkr(calculateTotal(minutes, ratePerMinute))}</dd>
                </div>
              ))}
            </dl>
          </div>
          <DurationCalculator />
        </div>
        <h2 className="mt-16 font-display text-2xl font-semibold tracking-tight">How you’re charged</h2>
        <dl className="mt-6 grid gap-8 md:grid-cols-3">
          {charging.map(({ title, text }) => <div key={title}><dt className="font-semibold">{title}</dt><dd className="mt-1.5 leading-7 text-muted">{text}</dd></div>)}
        </dl>
      </div>
    </SitePage>
  );
}
