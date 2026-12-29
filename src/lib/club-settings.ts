/** Settings the owner can change in Admin > Settings. Stored in the `settings` table. */
export type ClubSettings = {
  /** PKR per minute, the same for every table. */
  ratePerMinute: number;
  /** Minutes from midnight of the club day. Closing passes 1440 when it is after midnight. */
  openingMinute: number;
  closingMinute: number;
};

export type OpeningHours = Pick<ClubSettings, "openingMinute" | "closingMinute">;

/** Used only until the owner saves settings for the first time. */
export const DEFAULT_SETTINGS: ClubSettings = {
  ratePerMinute: 7,
  openingMinute: 10 * 60,
  closingMinute: 26 * 60,
};

const DAY_MINUTES = 24 * 60;

export function toClock(minute: number) {
  const clock = minute % DAY_MINUTES;
  return `${String(Math.floor(clock / 60)).padStart(2, "0")}:${String(clock % 60).padStart(2, "0")}`;
}

function fromClock(value: unknown) {
  if (typeof value !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return null;
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

export function parseSettings(row: { pricing_rules: unknown; opening_hours: unknown } | null): ClubSettings {
  const pricing = (row?.pricing_rules ?? {}) as { ratePerMinute?: unknown };
  const hours = (row?.opening_hours ?? {}) as { open?: unknown; close?: unknown };
  const rate = pricing.ratePerMinute;
  const open = fromClock(hours.open);
  const close = fromClock(hours.close);
  return {
    ratePerMinute: typeof rate === "number" && Number.isInteger(rate) && rate > 0 ? rate : DEFAULT_SETTINGS.ratePerMinute,
    ...(open === null || close === null
      ? { openingMinute: DEFAULT_SETTINGS.openingMinute, closingMinute: DEFAULT_SETTINGS.closingMinute }
      : { openingMinute: open, closingMinute: close <= open ? close + DAY_MINUTES : close }),
  };
}
