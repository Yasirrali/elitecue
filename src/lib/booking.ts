import { z } from "zod";
import { isBookingDuration } from "@/lib/pricing";

export const bookingSchema = z.object({
  tableId: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  durationMinutes: z.number().refine(isBookingDuration, "Choose a duration of 30, 60, 90, 120, 150 or 180 minutes."),
  customerName: z.string().trim().min(2),
  customerEmail: z.string().email(),
  customerPhone: z.string().trim().min(7),
  paymentMethod: z.literal("cash"),
});

export function createDateTime(date: string, time: string) {
  return new Date(`${date}T${time}:00+05:00`);
}

export function getClubDayRange(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Karachi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const part = (type: "year" | "month" | "day") => {
    const value = parts.find((item) => item.type === type)?.value;
    if (!value) throw new Error(`Could not determine club date ${type}`);
    return value;
  };
  const date = `${part("year")}-${part("month")}-${part("day")}`;
  const nextDateValue = new Date(`${date}T00:00:00.000Z`);
  nextDateValue.setUTCDate(nextDateValue.getUTCDate() + 1);
  const nextDate = nextDateValue.toISOString().slice(0, 10);

  return {
    date,
    start: createDateTime(date, "00:00"),
    end: createDateTime(nextDate, "00:00"),
  };
}

export function hasOverlap(startA: Date, endA: Date, startB: Date, endB: Date) {
  return startA < endB && endA > startB;
}
