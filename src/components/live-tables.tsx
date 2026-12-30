"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useClubSettings } from "@/components/club-settings-provider";
import { SnookerTable } from "@/components/snooker-table";
import { describeTables, loadAvailability, type Availability } from "@/lib/availability";
import { club } from "@/lib/club";
import { formatClock, formatTime } from "@/lib/schedule";

const REFRESH_MS = 60_000;
const grid = "mt-5 grid grid-cols-2 gap-x-4 gap-y-6 sm:gap-x-6";

/** Every table in the club and whether it is free, from today's bookings and running games. */
export function LiveTables() {
  const settings = useClubSettings();
  const [data, setData] = useState<Availability | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const load = () => {
      if (document.visibilityState !== "visible") return;
      loadAvailability(null, controller.signal)
        .then((result) => { setData(result); setFailed(false); })
        .catch((error: unknown) => {
          if (controller.signal.aborted) return;
          console.error("Unable to load the tables", error);
          setFailed(true);
        });
    };
    load();
    const interval = setInterval(load, REFRESH_MS);
    document.addEventListener("visibilitychange", load);
    return () => { controller.abort(); clearInterval(interval); document.removeEventListener("visibilitychange", load); };
  }, []);

  // An old status is worse than none, so a failed refresh hides it.
  const live = data && !failed ? describeTables(data, settings) : null;

  if (failed || live?.tables.length === 0) {
    return (
      <div>
        <SnookerTable state="ready" />
        <p role="status" className="mt-5 text-sm leading-6 text-white/80">To check which tables are free right now, call <a href={club.phoneHref} className="whitespace-nowrap font-semibold text-white underline underline-offset-2">{club.phone}</a>.</p>
      </div>
    );
  }

  return (
    <section aria-labelledby="tables-now">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="tables-now" className="text-lg font-semibold">Tables right now</h2>
        <p className="text-sm text-white/70">{!live ? "Checking…" : live.clubOpen ? `Updated ${formatClock(data!.now)}` : `Closed now, opens at ${formatTime(settings.openingMinute)}`}</p>
      </div>
      {!live ? (
        <div role="status" className={grid}>
          <span className="sr-only">Checking which tables are free</span>
          {[1, 2, 3, 4].map((item) => <div key={item}><SnookerTable state="empty" /><div className="mt-3 h-6 w-24 rounded bg-white/10" /></div>)}
        </div>
      ) : (
        <ul className={grid}>
          {live.tables.map(({ id, name, free, text }) => (
            <li key={id}>
              <Link href={`/booking?table=${id}`} aria-label={`Book ${name}${live.clubOpen ? `. ${text}` : ""}`} className="group block rounded-xl">
                <SnookerTable state={free || !live.clubOpen ? "ready" : "playing"} className="rounded-md transition-transform duration-200 motion-safe:group-hover:-translate-y-1" />
                <span className="mt-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                  <span className="font-semibold underline-offset-4 group-hover:underline">{name}</span>
                  {live.clubOpen && (
                    <span className="flex items-center gap-2 text-sm text-white/85">
                      <i aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${free ? "bg-[#7ddba2]" : "bg-[#f0c232]"}`} />{text}
                    </span>
                  )}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
