"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowDownRight, ArrowRight, Clock3, Mail, MapPin, MessageCircle, Phone, Trophy, Users } from "lucide-react";
import { useClubSettings } from "@/components/club-settings-provider";
import { WebsiteHeader } from "@/components/website-header";
import { club } from "@/lib/club";
import { formatPkr } from "@/lib/pricing";
import { formatHours } from "@/lib/schedule";

type Table = { _id: string; tableNumber: number; name: string; status: string; isActive: boolean };

const fallback: Table[] = [
  { _id: "1", tableNumber: 1, name: "Table 01", status: "available", isActive: true },
  { _id: "2", tableNumber: 2, name: "Table 02", status: "reserved", isActive: true },
  { _id: "3", tableNumber: 3, name: "Table 03", status: "occupied", isActive: true },
  { _id: "4", tableNumber: 4, name: "Table 04", status: "available", isActive: true },
];

export default function Home() {
  const settings = useClubSettings();
  const [tables, setTables] = useState<Table[]>(fallback);

  useEffect(() => {
    fetch("/api/tables")
      .then((response) => response.json())
      .then((data: { tables?: Table[] }) => { if (data.tables?.length) setTables(data.tables.filter((table) => table.isActive)); })
      .catch(() => undefined);
  }, []);

  return (
    <main className="min-h-screen bg-[#eef4ef] text-[#111c16]">
      <WebsiteHeader />
      <section className="hero-grid relative min-h-[720px] overflow-hidden pt-20 text-white">
        <div className="pointer-events-none absolute -right-32 top-28 h-[520px] w-[520px] rounded-full border border-white/5" />
        <div className="pointer-events-none absolute -right-16 top-44 h-[400px] w-[400px] rounded-full border border-white/5" />
        <div className="relative mx-auto grid min-h-[640px] max-w-[1440px] items-center gap-8 px-5 py-14 lg:grid-cols-[.95fr_1.05fr] lg:px-10">
          <div className="relative z-10 pb-6">
            <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-[#55ef91]/35 bg-[#55ef91]/10 px-4 py-2 text-[11px] font-bold uppercase tracking-[.16em] text-[#8dffb6] sm:tracking-[.25em]">
              <span className="h-2 w-2 rounded-full bg-[#55ef91] shadow-[0_0_12px_#55ef91]" />
              Karachi · Est. for players
            </div>
            <h1 className="max-w-2xl font-sans text-[clamp(3.6rem,8vw,7.2rem)] font-black uppercase leading-[.82] tracking-[-.075em]">
              The art
              <br />
              <span className="text-[#69f29d]">of the break.</span>
            </h1>
            <p className="mt-7 max-w-md text-base leading-7 text-[#d1ddd4]/75">
              Four tournament-grade tables. True-roll baize. A better place to find your rhythm and play your best.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-4">
              <Link href="/booking" className="group flex items-center gap-3 bg-[#55ef91] px-6 py-4 text-xs font-black uppercase tracking-[.14em] text-[#08120e] shadow-[0_9px_28px_rgba(85,239,145,.2)] hover:bg-[#8dffb6]">
                Book your table <ArrowRight size={16} className="transition-transform group-hover:translate-x-1" />
              </Link>
              <Link href="/pricing" className="flex items-center gap-2 px-4 py-3 text-xs font-bold uppercase tracking-[.12em] text-white/75 hover:text-[#8dffb6]">
                See the rates <ArrowDownRight size={15} />
              </Link>
            </div>
            <p className="mt-5 text-sm text-white/70"><b className="text-[#8dffb6]">{formatPkr(settings.ratePerMinute)} per minute</b> on every table · {formatPkr(settings.ratePerMinute * 60)} per hour</p>
            <div className="mt-12 flex items-center gap-5 border-t border-white/10 pt-5">
              <div className="flex -space-x-2">
                {["#d94135", "#f0ca30", "#e7e5d7", "#2c59ad"].map((color) => <span key={color} className="h-7 w-7 rounded-full border-2 border-[#0b2116] shadow-inner" style={{ background: color }} />)}
              </div>
              <p className="text-xs tracking-wide text-white/60">A proper club for the love of the game</p>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-[680px] px-2 pb-16 pt-6 sm:px-8 lg:mt-4">
            <div className="absolute inset-8 rounded-full bg-[#38db79]/20 blur-3xl" />
            <div className="snooker-table felt-noise">
              <span className="table-baulk-line" /><span className="table-d" />
              <span className="table-spot" style={{ left: "25%", top: "50%" }} />
              <span className="table-spot" style={{ left: "75%", top: "50%" }} />
              <span className="table-pocket" style={{ left: "-12px", top: "-12px" }} />
              <span className="table-pocket" style={{ right: "-12px", top: "-12px" }} />
              <span className="table-pocket" style={{ left: "-12px", bottom: "-12px" }} />
              <span className="table-pocket" style={{ right: "-12px", bottom: "-12px" }} />
              <span className="table-pocket" style={{ left: "50%", top: "-17px", transform: "translateX(-50%)" }} />
              <span className="table-pocket" style={{ left: "50%", bottom: "-17px", transform: "translateX(-50%)" }} />
              <span className="snooker-ball" style={{ left: "23%", top: "48%", background: "#f1c52e" }} />
              <span className="snooker-ball" style={{ left: "69%", top: "48%", background: "#cf302a" }} />
              <span className="snooker-ball" style={{ left: "73%", top: "55%", background: "#cf302a" }} />
              <span className="snooker-ball" style={{ left: "77%", top: "48%", background: "#cf302a" }} />
              <span className="snooker-ball" style={{ left: "77%", top: "55%", background: "#cf302a" }} />
              <span className="snooker-ball" style={{ left: "81%", top: "48%", background: "#cf302a" }} />
              <span className="snooker-ball" style={{ left: "81%", top: "55%", background: "#cf302a" }} />
              <span className="snooker-ball" style={{ left: "81%", top: "62%", background: "#cf302a" }} />
              <span className="snooker-ball" style={{ left: "43%", top: "31%", background: "#f4f0db" }} />
            </div>
            <div className="absolute bottom-1 left-0 flex items-center gap-3 border border-white/10 bg-[#08120e]/85 px-4 py-3 backdrop-blur-md">
              <span className="h-2 w-2 rounded-full bg-[#55ef91] shadow-[0_0_9px_#55ef91]" />
              <span className="text-[11px] font-bold uppercase tracking-[.08em] text-white/75 sm:tracking-[.2em]">Championship cloth · Ready when you are</span>
            </div>
            <div className="absolute right-0 top-0 hidden border border-[#55ef91]/30 bg-[#08120e]/80 px-4 py-3 text-right backdrop-blur-md sm:block">
              <p className="font-serif text-2xl text-[#69f29d]">147</p>
              <p className="text-[11px] uppercase tracking-[.22em] text-white/50">The perfect break</p>
            </div>
          </div>
        </div>
      </section>

      <section className="relative z-10 mx-auto -mt-1 max-w-[1440px] px-5 lg:px-10">
        <div className="grid border-x border-b border-[#17201b]/10 bg-[#fafffb] sm:grid-cols-2 lg:grid-cols-4">
          {tables.map((table, index) => (
            <div key={table._id} className={`group relative flex items-center justify-between overflow-hidden border-b border-[#17201b]/10 p-5 sm:border-r lg:border-b-0 ${index === 3 ? "lg:border-r-0" : ""}`}>
              <span className="absolute inset-y-0 left-0 w-1 bg-[#25b969] opacity-0 transition-opacity group-hover:opacity-100" />
              <div>
                <p className="text-[11px] font-black uppercase tracking-[.22em] text-[#77847a]">Baize / {String(table.tableNumber).padStart(2, "0")}</p>
                    <p className="mt-2 font-sans text-lg font-bold tracking-tight">{table.name}</p>
                <p className="mt-1 text-xs text-[#61675f]">{formatPkr(settings.ratePerMinute)} <span className="text-[#61675f]">per minute</span></p>
              </div>
              <div className="text-right">
                <span className={`inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-[.12em] ${table.status === "available" ? "text-[#187442]" : table.status === "occupied" ? "text-[#bf4237]" : "text-[#a77925]"}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${table.status === "available" ? "bg-[#1d9857]" : table.status === "occupied" ? "bg-[#d44d42]" : "bg-[#d3a13d]"}`} />
                  {table.status}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-[1440px] px-5 py-16 sm:py-24 lg:px-10 lg:py-32">
        <div className="grid gap-14 lg:grid-cols-[.8fr_1.2fr]">
          <div>
            <p className="text-[11px] font-black uppercase tracking-[.25em] text-[#16884b]">Not just a table. Your table.</p>
            <h2 className="mt-5 max-w-lg font-sans text-4xl font-black leading-[1.02] tracking-[-.055em] sm:text-5xl">Made for the long game.</h2>
            <p className="mt-6 max-w-md text-sm leading-7 text-[#61675f]">A serious snooker room, without the noise. True-roll cloth, tournament lighting and room to settle into the match. Walk in for a frame; stay for the session.</p>
            <Link href="/booking" className="mt-6 inline-flex min-h-11 items-center gap-3 border-b border-[#16884b] text-xs font-black uppercase tracking-[.16em] text-[#145b36]">
              Find your next frame <ArrowRight size={15} />
            </Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="relative flex min-h-56 flex-col justify-between overflow-hidden bg-[#0b291a] p-6 text-white sm:row-span-2 sm:min-h-[380px]">
              <div className="absolute -right-10 -top-10 h-48 w-48 rounded-full border border-[#55ef91]/25" />
              <Trophy className="text-[#55ef91]" size={23} />
              <div><p className="font-sans text-2xl font-bold tracking-tight">The craft of the game.</p><p className="mt-3 max-w-xs text-xs leading-5 text-white/55">A calm, considered space where every shot deserves your full attention.</p></div>
            </div>
            <div className="flex min-h-44 flex-col justify-between border border-[#17201b]/10 bg-[#e2ece4] p-6">
              <Clock3 size={21} className="text-[#16884b]" /><div><p className="font-sans text-xl font-bold tracking-tight">Open till late.</p><p className="mt-1 text-xs text-[#66736a]">Daily · {formatHours(settings)}</p></div>
            </div>
            <div className="flex min-h-44 flex-col justify-between border border-[#17201b]/10 bg-[#e2ece4] p-6">
              <Users size={21} className="text-[#16884b]" /><div><p className="font-sans text-xl font-bold tracking-tight">Bring your crew.</p><p className="mt-1 text-xs text-[#66736a]">Good games are better shared.</p></div>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-[#08120e] text-white">
        <div className="mx-auto flex max-w-[1440px] flex-col items-start justify-between gap-8 px-5 py-16 sm:flex-row sm:items-center lg:px-10">
          <div><p className="text-[11px] font-black uppercase tracking-[.25em] text-[#55ef91]">Rack &apos;em up</p><h2 className="mt-3 font-sans text-3xl font-black tracking-[-.045em] sm:text-4xl">Your table is waiting.</h2></div>
          <Link href="/booking" className="group flex items-center gap-4 bg-[#55ef91] px-6 py-4 text-xs font-black uppercase tracking-[.14em] text-[#08120e] hover:bg-[#8dffb6]">
            Make a reservation <ArrowRight size={16} className="transition-transform group-hover:translate-x-1" />
          </Link>
        </div>
      </section>

      <footer className="bg-[#050c08] text-white">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-8 px-5 py-10 md:flex-row md:items-end md:justify-between lg:px-10">
          <div><p className="font-sans text-lg font-black tracking-[.15em]">ELITE BREAK</p><p className="mt-2 text-[11px] uppercase tracking-[.23em] text-[#55ef91]">A club for the love of snooker</p></div>
          <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-white/65 sm:text-xs">
            <a href={club.directionsHref} target="_blank" rel="noopener noreferrer" className="tap flex items-center gap-2 hover:text-white"><MapPin size={14} className="shrink-0" /> {club.address}</a>
            <a href={club.phoneHref} className="tap flex items-center gap-2 hover:text-white"><Phone size={14} /> {club.phone}</a>
            <a href={club.whatsappHref} className="tap flex items-center gap-2 hover:text-white"><MessageCircle size={14} /> WhatsApp</a>
            <a href={club.emailHref} className="tap flex items-center gap-2 hover:text-white"><Mail size={14} /> {club.email}</a>
          </div>
        </div>
      </footer>
    </main>
  );
}
