export type CustomerSummary = {
  id: string;
  name: string;
  email: string;
  phone: string;
  walkIn: boolean;
  /** Bookings that have started plus finished walk-in sessions. Cancellations are not visits. */
  visits: number;
  cancelled: number;
  value: number;
  lastVisit: number | null;
  nextVisit: number | null;
};

export type CustomerVisit = {
  id: string;
  kind: "booking" | "session";
  reference: string;
  tableName: string;
  start: number;
  minutes: number;
  total: number;
  status: string;
};
