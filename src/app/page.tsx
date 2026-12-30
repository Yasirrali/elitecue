import Link from "next/link";
import type { ReactNode } from "react";
import { LiveTables } from "@/components/live-tables";
import { SitePage } from "@/components/site-page";
import { container, primaryButton, textLink } from "@/components/site-ui";
import { TODAY_URL } from "@/lib/availability";
import { club } from "@/lib/club";
import { getClubSettings } from "@/lib/club-settings-server";
import { calculateTotal, formatPkr } from "@/lib/pricing";
import { formatHours, formatTime } from "@/lib/schedule";

/** Numbered like the balls: red is worth 1, yellow 2 and green 3. */
const steps = [
  { ball: "bg-[#c5352c] text-white", title: "Choose a time", text: "Pick a day, a start time and how long you want to play, from 30 minutes to 3 hours." },
  { ball: "bg-[#f0c232] text-[#2b2205]", title: "Get your reference", text: "There is no account to create. Leave your name, phone and email, and your booking is confirmed straight away." },
  { ball: "bg-[#14683f] text-white", title: "Pay at the counter", text: "Give your reference when you arrive and pay in cash. Nothing is charged online." },
];

function Detail({ label, title, text, children }: { label: string; title: string; text: string; children?: ReactNode }) {
  return (
    <div className="grid gap-x-8 gap-y-2 py-7 md:grid-cols-[200px_minmax(0,1fr)_auto] md:items-baseline">
      <dt className="font-semibold text-muted">{label}</dt>
      <dd><p className="text-xl font-semibold tracking-tight">{title}</p><p className="mt-1 leading-7 text-muted">{text}</p></dd>
      {children && <dd>{children}</dd>}
    </div>
  );
}

export default async function Home() {
  const settings = await getClubSettings();
  const { ratePerMinute, closingMinute } = settings;
  const closing = formatTime(closingMinute).replace(":00", "").replace(" ", "\u00a0");
  const price = (minutes: number) => formatPkr(calculateTotal(minutes, ratePerMinute));

  return (
    <SitePage>
      <link rel="preload" as="fetch" href={TODAY_URL} crossOrigin="anonymous" />
      <section className="on-dark bg-baize text-white">
        <div className={`${container} grid items-center gap-12 py-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-16 lg:py-20`}>
          <div>
            <h1 className="font-display text-[2.6rem] font-semibold leading-[1.08] tracking-tight sm:text-6xl lg:text-5xl xl:text-6xl">Snooker in Karachi, open daily until {closing}</h1>
            <p className="mt-6 max-w-md text-lg leading-8 text-white/80">Book a table online and pay at the counter when you arrive. Every table is {formatPkr(ratePerMinute)} per minute.</p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link href="/booking" className="inline-flex items-center rounded-xl bg-white px-6 py-3.5 font-semibold text-baize hover:bg-[#e3efe7]">Book a table</Link>
              <Link href="/pricing" className="inline-flex items-center rounded-xl border border-white/35 px-6 py-3.5 font-semibold hover:border-white">See rates</Link>
            </div>
          </div>
          <LiveTables />
        </div>
      </section>

      <section className="bg-white">
        <div className={`${container} py-16 lg:py-24`}>
          <h2 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">How booking works</h2>
          <ol className="mt-10 grid gap-10 md:grid-cols-3">
            {steps.map(({ ball, title, text }, index) => (
              <li key={title}>
                <span aria-hidden="true" className={`grid h-11 w-11 place-items-center rounded-full text-lg font-semibold ${ball}`}>{index + 1}</span>
                <h3 className="mt-5 text-lg font-semibold tracking-tight">{title}</h3>
                <p className="mt-2 max-w-sm leading-7 text-muted">{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section>
        <div className={`${container} py-16 lg:py-24`}>
          <h2 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">Plan your visit</h2>
          <dl className="mt-8 divide-y divide-[#17201b]/12 border-y border-[#17201b]/12">
            <Detail label="Rate" title={`${formatPkr(ratePerMinute)} per minute`} text={`The same on every table. An hour is ${price(60)} and 90 minutes is ${price(90)}.`}>
              <Link href="/pricing" className={textLink}>See all rates</Link>
            </Detail>
            <Detail label="Opening hours" title={formatHours(settings)} text="Every day of the week." />
            <Detail label="Walk-ins" title="Welcome whenever a table is free" text="You pay only for the time you play." />
            <Detail label="Address" title={club.address} text={`Can’t find us? Call or WhatsApp ${club.phone.replace(" ", "\u00a0")} and we’ll guide you in.`}>
              <a href={club.directionsHref} target="_blank" rel="noopener noreferrer" className={textLink}>Get directions</a>
            </Detail>
          </dl>
          <Link href="/booking" className={`mt-10 !px-6 !py-3.5 !text-base ${primaryButton}`}>Book a table</Link>
        </div>
      </section>
    </SitePage>
  );
}
