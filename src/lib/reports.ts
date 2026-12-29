export type ReportTotals = {
  /** Cash marked as received, counted on the day it was paid. */
  revenue: number;
  payments: number;
  value: number;
  bookings: number;
  cancelled: number;
  minutes: number;
  walkIns: number;
  walkInValue: number;
};

export type ReportData = {
  from: string;
  to: string;
  totals: ReportTotals;
  /** The same number of days immediately before `from`. */
  previous: ReportTotals;
  days: { date: string; bookings: number; cancelled: number; minutes: number; value: number; walkInValue: number; revenue: number }[];
  /** How full the club was in each hour, 0 to 1. `hour` passes 24 after midnight. */
  hours: { hour: number; share: number }[];
  tables: { id: string; name: string; bookings: number; minutes: number; value: number; share: number }[];
};

export const MAX_REPORT_DAYS = 366;
