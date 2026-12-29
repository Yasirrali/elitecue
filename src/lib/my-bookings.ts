/**
 * Customers have no login. This device remembers the reference and email of
 * each booking, and the server only shows a booking when both match.
 */
export type SavedBooking = { reference: string; email: string };

export type MyBooking = {
  reference: string;
  tableName: string;
  start: number;
  end: number;
  minutes: number;
  total: number;
  cancelled: boolean;
  paid: boolean;
};

export type MyBookingsData = { now: number; bookings: MyBooking[] };

/** The most a device remembers and the server looks up at once. */
export const MAX_SAVED = 30;

const KEY = "elite-break-bookings";
const EMPTY = "[]";
const listeners = new Set<() => void>();
// Used when the browser blocks storage, so the page still works until it is closed.
let fallback = EMPTY;

export function readSaved() {
  try {
    return window.localStorage.getItem(KEY) ?? fallback;
  } catch {
    return fallback;
  }
}

export const readSavedOnServer = () => EMPTY;

export function parseSaved(raw: string): SavedBooking[] {
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    return value.filter((item): item is SavedBooking => typeof item?.reference === "string" && typeof item?.email === "string").slice(0, MAX_SAVED);
  } catch {
    return [];
  }
}

function write(items: SavedBooking[]) {
  fallback = JSON.stringify(items.slice(0, MAX_SAVED));
  try {
    window.localStorage.setItem(KEY, fallback);
  } catch {
    // Kept in memory instead.
  }
  listeners.forEach((listener) => listener());
}

export function saveBooking(booking: SavedBooking) {
  write([booking, ...parseSaved(readSaved()).filter((item) => item.reference !== booking.reference)]);
}

export function forgetBookings() {
  write([]);
}

export function subscribeSaved(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export async function lookUpBookings(bookings: SavedBooking[], signal?: AbortSignal): Promise<MyBookingsData> {
  const response = await fetch("/api/my-bookings", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ bookings }),
    signal,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? "We couldn’t load your bookings. Please try again.");
  return data;
}
