import type { OpeningHours } from "@/lib/club-settings";

export type DashboardBooking = {
  id: string;
  reference: string;
  tableId: string;
  tableName: string;
  customerName: string;
  customerPhone: string;
  /** The club day it belongs to; 1 AM counts as the night before. */
  day: string;
  start: number;
  end: number;
  total: number;
};

export type DashboardTable = {
  id: string;
  name: string;
  state: "in_use" | "booked" | "free" | "maintenance";
  /** Who is on the table now, when a session or booking is running. */
  customerName: string | null;
  /** Session start for "in_use", booking end for "booked". */
  since: number | null;
  until: number | null;
  nextStart: number | null;
};

export type DashboardDay = { date: string; bookings: number; value: number };

export type DashboardData = {
  now: number;
  hours: OpeningHours;
  today: string;
  tables: DashboardTable[];
  todayBookings: DashboardBooking[];
  upcoming: DashboardBooking[];
  cancelledToday: number;
  /** Cash marked as received today. */
  revenue: { count: number; total: number };
  /** Unpaid bookings and walk-ins up to the end of today. */
  toCollect: { count: number; total: number };
  /** Share of today's opening hours that is booked, 0 to 1. */
  bookedShare: number;
  /** Six days back to six days ahead, with today in the middle. */
  days: DashboardDay[];
};
