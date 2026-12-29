import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { BookingRow, Database, SessionRow, TableRow, UserRow } from "@/lib/database.types";

let adminClient: SupabaseClient<Database> | undefined;

export function getSupabaseAdmin() {
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const adminKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url) throw new Error("Missing SUPABASE_URL (or NEXT_PUBLIC_SUPABASE_URL).");
  if (!adminKey) {
    throw new Error(
      "Missing SUPABASE_SERVICE_ROLE_KEY. Set it to a Supabase secret key (sb_secret_...) or legacy service_role key.",
    );
  }
  if (adminKey.startsWith("sb_publishable_")) {
    throw new Error(
      "SUPABASE_SERVICE_ROLE_KEY must be a server-side secret key, not a publishable key.",
    );
  }
  if (!adminClient) {
    adminClient = createClient<Database>(url, adminKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
  }
  return adminClient;
}

/**
 * The database prices bookings and sessions from `tables.hourly_rate`, so copy
 * the club's current rate there first. Saved bookings keep their own total_price.
 */
export async function syncTableRate(tableId: string, ratePerMinute: number) {
  const hourlyRate = ratePerMinute * 60;
  const { error } = await getSupabaseAdmin()
    .from("tables")
    .update({ hourly_rate: hourlyRate })
    .eq("id", tableId)
    .neq("hourly_rate", hourlyRate);
  if (error) throw error;
}

export function toApiTable(row: TableRow) {
  return {
    _id: row.id,
    id: row.id,
    tableNumber: row.table_number,
    name: row.name,
    status: row.status,
    isActive: row.is_active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function toApiUser(row: UserRow) {
  return {
    _id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    role: row.role,
    isActive: row.is_active,
  };
}

export function toApiBooking(row: BookingRow, customer: UserRow | null, table: TableRow | null) {
  return {
    _id: row.id,
    bookingReference: row.booking_reference,
    customerId: customer ? { ...toApiUser(customer), name: row.customer_name || customer.name, phone: row.customer_phone || customer.phone } : null,
    tableId: table ? toApiTable(table) : null,
    bookingDate: row.booking_date,
    startTime: row.start_time,
    endTime: row.end_time,
    duration: Number(row.duration),
    totalPrice: Number(row.total_price),
    bookingStatus: row.booking_status,
    paymentStatus: row.payment_status,
    paymentMethod: row.payment_method,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function toApiSession(row: SessionRow, customer: UserRow | null, table: TableRow | null) {
  return {
    _id: row.id,
    sessionReference: row.session_reference,
    customerId: customer ? toApiUser(customer) : null,
    tableId: table ? toApiTable(table) : null,
    bookingId: row.booking_id,
    startTime: row.start_time,
    endTime: row.end_time,
    pausedDuration: Number(row.paused_duration),
    pausedAt: row.paused_at,
    hourlyRate: Number(row.hourly_rate),
    totalDuration: Number(row.total_duration),
    totalAmount: Number(row.total_amount),
    sessionStatus: row.session_status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
