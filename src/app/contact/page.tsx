import { MapPin, Phone, Mail, Clock3 } from "lucide-react";
import { WebsiteHeader } from "@/components/website-header";

export default function ContactPage() {
  return (
    <main className="min-h-screen bg-[#eef4ef]">
      <WebsiteHeader />
      <div className="mx-auto max-w-[1100px] px-5 pb-20 pt-32 lg:px-8">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#16884b]">Get in touch</p><h1 className="mt-4 font-sans text-4xl font-black tracking-[-.05em] sm:text-5xl">Visit Elite Break.</h1>
        <div className="mt-12 grid gap-5 md:grid-cols-2">
          {[["Address", "DHA, Karachi", MapPin], ["Phone", "+92 300 1234567", Phone], ["Email", "hello@elitebreak.pk", Mail], ["Hours", "Daily 10:00 – 02:00", Clock3]].map(([title, detail, Icon]) => {
            const I = Icon as typeof MapPin;
            return <div key={String(title)} className="rounded-2xl border border-[#17201b]/8 bg-[#fbfefb] p-6"><I size={20} className="text-[#16884b]" /><p className="mt-5 text-xs font-bold uppercase tracking-[0.14em] text-[#737d77]">{String(title)}</p><p className="mt-2 font-semibold">{String(detail)}</p></div>;
          })}
        </div>
      </div>
    </main>
  );
}
