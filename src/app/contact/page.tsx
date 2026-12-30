import type { Metadata } from "next";
import { SitePage } from "@/components/site-page";
import { PageHeading, container, panel, textLink } from "@/components/site-ui";
import { club } from "@/lib/club";
import { getClubSettings } from "@/lib/club-settings-server";
import { formatHours } from "@/lib/schedule";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getClubSettings();
  return {
    title: "Contact | Elite Break",
    description: `Visit Elite Break at ${club.address}. Call or WhatsApp ${club.phone}. Open daily ${formatHours(settings)}.`,
  };
}

const external = { target: "_blank", rel: "noopener noreferrer" };

export default async function ContactPage() {
  const settings = await getClubSettings();
  const details = [
    { title: "Phone", detail: club.phone, action: { label: "Call", href: club.phoneHref } },
    { title: "WhatsApp", detail: club.phone, action: { label: "Send a message", href: club.whatsappHref, ...external } },
    { title: "Email", detail: club.email, action: { label: "Send an email", href: club.emailHref } },
    { title: "Address", detail: club.address, action: { label: "Get directions", href: club.directionsHref, ...external } },
    { title: "Opening hours", detail: `Every day, ${formatHours(settings)}` },
  ];
  return (
    <SitePage>
      <div className={`${container} pb-20 pt-10 sm:pt-14`}>
        <PageHeading title="Contact the club">Call or message us to ask a question, or to change or cancel a booking.</PageHeading>
        <div className="mt-9 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_350px]">
          <dl className={`${panel} divide-y divide-[#17201b]/10 px-6 sm:px-8`}>
            {details.map(({ title, detail, action }) => (
              <div key={title} className="grid gap-x-6 gap-y-1 py-5 sm:grid-cols-[140px_minmax(0,1fr)_auto] sm:items-baseline">
                <dt className="text-sm text-muted">{title}</dt>
                <dd className="break-words font-semibold">{detail}</dd>
                {action && <dd className="text-sm"><a href={action.href} target={"target" in action ? action.target : undefined} rel={"rel" in action ? action.rel : undefined} className={`tap ${textLink}`}>{action.label}</a></dd>}
              </div>
            ))}
          </dl>
          {/* TODO: embed a map here once the Google Maps pin is set in src/lib/club.ts. */}
          <div className="on-dark rounded-2xl bg-baize p-6 text-white sm:p-8">
            <h2 className="font-display text-xl font-semibold tracking-tight">Can’t find us?</h2>
            <p className="mt-2 text-balance leading-7 text-white/80">Call or WhatsApp and we’ll guide you in.</p>
            <a href={club.phoneHref} className="mt-6 inline-flex rounded-xl bg-white px-5 py-3 text-sm font-semibold text-baize hover:bg-[#e3efe7]">Call {club.phone}</a>
          </div>
        </div>
      </div>
    </SitePage>
  );
}
