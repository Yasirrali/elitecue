import { z } from "zod";
import { isBookingDuration } from "@/lib/pricing";

export const bookingSchema = z.object({
  tableId: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  durationMinutes: z.number().refine(isBookingDuration, "Choose a duration of 30, 60, 90, 120, 150 or 180 minutes."),
  customerName: z.string().trim().min(2, "Enter your name.").max(100, "Use 100 characters or fewer for your name."),
  customerEmail: z.string().max(254).email("Enter a valid email address."),
  customerPhone: z.string().trim().min(7, "Enter your phone number.").max(30, "Enter a shorter phone number."),
  paymentMethod: z.literal("cash"),
});

export function createDateTime(date: string, time: string) {
  return new Date(`${date}T${time}:00+05:00`);
}

export function hasOverlap(startA: Date, endA: Date, startB: Date, endB: Date) {
  return startA < endB && endA > startB;
}
