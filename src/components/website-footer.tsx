import Link from "next/link";
import { EliteBreakLogo } from "@/components/elite-break-logo";
import { container } from "@/components/site-ui";
import { club } from "@/lib/club";
import { getClubSettings } from "@/lib/club-settings-server";
import { formatHours } from "@/lib/schedule";

const pages = [
  { label: "Book a table", href: "/booking" },
  { label: "Rates", href: "/pricing" },
  { label: "My bookings", href: "/account" },
  { label: "Contact", href: "/contact" },
];
const link = "tap text-white/80 underline-offset-4 hover:text-white hover:underline";

export async function WebsiteFooter() {
  const settings = await getClubSettings();
  return (
    <footer className="on-dark bg-baize-dark text-sm leading-6 text-white">
      <div className={`${container} grid grid-cols-[auto_1fr] gap-x-6 gap-y-9 py-12 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr] lg:gap-x-10 lg:py-16`}>
        <div className="col-span-2 sm:col-span-1">
          <EliteBreakLogo onDark />
          <p className="mt-5 max-w-xs text-white/70">Book your table online and pay at the counter.</p>
        </div>
        <div className="col-span-2 sm:col-span-1">
          <h2 className="font-semibold">Visit</h2>
          <address className="mt-3 not-italic text-white/80">{club.address}</address>
          <p className="text-white/80">Every day, {formatHours(settings)}</p>
          <a href={club.directionsHref} target="_blank" rel="noopener noreferrer" className={`mt-1 inline-block ${link}`}>Get directions</a>
        </div>
        <div>
          <h2 className="font-semibold">Contact</h2>
          <ul className="mt-3 space-y-1">
            <li><a href={club.phoneHref} className={link}>Call {club.phone}</a></li>
            <li><a href={club.whatsappHref} target="_blank" rel="noopener noreferrer" className={link}>Message on WhatsApp</a></li>
            <li><a href={club.emailHref} className={`${link} break-all`}>{club.email}</a></li>
          </ul>
        </div>
        <nav aria-label="Footer">
          <h2 className="font-semibold">Website</h2>
          <ul className="mt-3 space-y-1">
            {pages.map(({ label, href }) => <li key={href}><Link href={href} className={link}>{label}</Link></li>)}
          </ul>
        </nav>
      </div>
    </footer>
  );
}
