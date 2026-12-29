import type { Payable } from "@/lib/payments";

export type LiveSession = {
  id: string;
  reference: string;
  customerName: string;
  start: number;
  /** Set while the clock is stopped. */
  pausedAt: number | null;
  /** Earlier pauses that are already over. */
  pausedMs: number;
  ratePerMinute: number;
};

export type FloorTable = {
  id: string;
  name: string;
  status: "available" | "occupied" | "reserved" | "maintenance";
  session: LiveSession | null;
  /** The booking running now, or the next one tonight. */
  booking: { customerName: string; start: number; end: number } | null;
};

export type FloorData = { now: number; tables: FloorTable[]; finished: Payable[] };

export function playedSeconds(session: LiveSession, now: number) {
  const until = session.pausedAt ?? now;
  return Math.max(0, Math.floor((until - session.start - session.pausedMs) / 1000));
}

/** The same rule the database bills with: by the second, rounded up to a full rupee. */
export function runningBill(session: LiveSession, now: number) {
  return Math.ceil((playedSeconds(session, now) * session.ratePerMinute) / 60);
}

export function formatTimer(seconds: number) {
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map((part) => String(part).padStart(2, "0")).join(":");
}

/** For example "1 hr 5 min 20 sec". */
export function formatPlayed(seconds: number) {
  const parts = [
    [Math.floor(seconds / 3600), "hr"], [Math.floor(seconds / 60) % 60, "min"], [seconds % 60, "sec"],
  ] as const;
  return parts.filter(([value]) => value > 0).map(([value, unit]) => `${value} ${unit}`).join(" ") || "0 sec";
}
