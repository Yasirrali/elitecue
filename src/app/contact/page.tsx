import type { Metadata } from "next";
import { Clock3, Mail, MapPin, MessageCircle, Navigation, Phone } from "lucide-react";
import { WebsiteHeader } from "@/components/website-header";
import { club } from "@/lib/club";

export const metadata: Metadata = {
  title: "Visit | Elite Break",
  description: `Visit Elite Break at ${club.address}. Call or WhatsApp ${club.phone}. Open daily 10:00 AM – 2:00 AM.`,
};

const details = [
  { title: "Address", detail: club.address, Icon: MapPin },
  { title: "Phone", detail: club.phone, href: club.phoneHref, Icon: Phone },
  { title: "WhatsApp", detail: club.phone, href: club.whatsappHref, Icon: MessageCircle },
  { title: "Email", detail: club.email, href: club.emailHref, Icon: Mail },
  { title: "Hours", detail: "Daily 10:00 – 02:00", Icon: Clock3 },
];

export default function ContactPage() {
  return (
    <main className="min-h-screen bg-[#eef4ef]">
      <WebsiteHeader />
      <div className="mx-auto max-w-[1100px] px-5 pb-20 pt-32 lg:px-8">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#16884b]">Get in touch</p><h1 className="mt-4 font-sans text-4xl font-black tracking-[-.05em] sm:text-5xl">Visit Elite Break.</h1>
        <div className="mt-12 grid gap-5 md:grid-cols-2">
          {details.map(({ title, detail, href, Icon }) => (
            <div key={title} className="rounded-2xl border border-[#17201b]/8 bg-[#fbfefb] p-6">
              <Icon size={20} className="text-[#16884b]" />
              <p className="mt-5 text-xs font-bold uppercase tracking-[0.14em] text-[#737d77]">{title}</p>
              <p className="mt-2 break-words font-semibold">
                {href ? <a href={href} className="underline-offset-4 hover:underline">{detail}</a> : detail}
              </p>
            </div>
          ))}
          {/* TODO: embed a map here once the Google Maps pin is set in src/lib/club.ts. */}
          <div className="flex flex-col items-start justify-between gap-5 rounded-2xl bg-[#10251a] p-6 text-white">
            <p className="text-sm leading-6 text-white/75">Need help finding us? Call or WhatsApp and we’ll guide you in.</p>
            <a href={club.directionsHref} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full bg-[#55ef91] px-5 py-3 text-sm font-bold text-[#08120e] hover:bg-[#8dffb6]">
              <Navigation size={16} /> Get directions
            </a>
          </div>
        </div>
      </div>
    </main>
  );
}
