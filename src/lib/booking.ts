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

export function hasOverlap(startA: Date, endA: Date, startB: Date, endB: Date) {
  return startA < endB && endA > startB;
}
