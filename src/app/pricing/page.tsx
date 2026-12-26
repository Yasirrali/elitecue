import Link from "next/link";
import { WebsiteHeader } from "@/components/website-header";

export default function PricingPage() {
  return (
    <main className="min-h-screen bg-[#eef4ef]">
      <WebsiteHeader />
      <div className="mx-auto max-w-[1200px] px-5 pb-20 pt-32 lg:px-8">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#16884b]">Table pricing</p>
        <h1 className="mt-4 font-sans text-4xl font-black tracking-[-.05em] sm:text-5xl">Simple, transparent rates.</h1>
        <p className="mt-4 max-w-xl text-sm leading-6 text-[#61675f]">Settle up with our team over the counter when you arrive. No online checkout or payment apps.</p>
        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {[["Standard", "PKR 2,200", "Tables 01, 02 & 04"], ["Premium", "PKR 2,600", "Table 03 Championship"], ["Group", "From PKR 6,600", "Three-hour sessions"]].map(([title, price, detail]) => (
            <div key={title} className="rounded-[24px] border border-[#17201b]/8 bg-[#fbfefb] p-7">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#16884b]">{title}</p><p className="mt-5 text-3xl font-semibold">{price}</p><p className="mt-2 text-sm text-[#737d77]">{detail}</p>
              <Link href="/booking" className="mt-8 block rounded-full bg-[#17442c] px-5 py-3 text-center text-sm font-bold text-white hover:bg-[#21643e]">Reserve now</Link>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
