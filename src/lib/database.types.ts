export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

type TableDefinition<Row, Insert, Update = Partial<Insert>> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

type Timestamped = {
  created_at: string;
  updated_at: string;
};

export type UserRole = "owner" | "staff" | "customer";

export type UserRow = Timestamped & {
  id: string;
  name: string;
  email: string;
  phone: string;
  password_hash: string;
  role: UserRole;
  is_active: boolean;
};

export type TableRow = Timestamped & {
  id: string;
  table_number: number;
  name: string;
  hourly_rate: number;
  status: "available" | "occupied" | "reserved" | "maintenance";
  is_active: boolean;
};

export type BookingRow = Timestamped & {
  id: string;
  booking_reference: string;
  customer_id: string;
  table_id: string;
  booking_date: string;
  start_time: string;
  end_time: string;
  duration: number;
  total_price: number;
  booking_status: "confirmed" | "cancelled" | "completed" | "pending";
  payment_status: "unpaid" | "partial" | "paid" | "refunded";
  payment_method: "cash";
  notes: string;
  /** Typed for this booking. Missing on older bookings. */
  customer_name?: string | null;
  customer_phone?: string | null;
};

export type BookingSlotRow = {
  id: string;
  table_id: string;
  booking_id: string;
  slot_start: string;
  slot_end: string;
  created_at: string;
};

export type SessionRow = Timestamped & {
  id: string;
  session_reference: string;
  customer_id: string;
  table_id: string;
  booking_id: string | null;
  start_time: string;
  end_time: string | null;
  paused_duration: number;
  paused_at: string | null;
  hourly_rate: number;
  total_duration: number;
  total_amount: number;
  session_status: "active" | "paused" | "ended";
};

export type PaymentRow = Timestamped & {
  id: string;
  transaction_reference: string;
  customer_id: string;
  booking_id: string | null;
  session_id: string | null;
  amount: number;
  payment_method: "cash";
  payment_status: "pending" | "paid" | "refunded" | "failed";
  paid_at: string | null;
};

export type SettingsRow = Timestamped & {
  id: string;
  club_name: string;
  currency: string;
  timezone: string;
  opening_hours: Json;
  pricing_rules: Json;
  cancellation_policy: string;
};

export type AuditLogRow = {
  id: string;
  user_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  created_at: string;
};

export type StaffInvitationRow = {
  id: string;
  email: string;
  invited_by: string;
  status: "pending" | "accepted" | "revoked" | "expired";
  created_at: string;
  expires_at: string;
  accepted_at: string | null;
  revoked_at: string | null;
};

type InsertRow<Row, Required extends keyof Row> =
  Pick<Row, Required> & Partial<Omit<Row, Required | "id" | "created_at" | "updated_at">>;

export type Database = {
  public: {
    Tables: {
      users: TableDefinition<UserRow, InsertRow<UserRow, "name" | "email" | "phone">>;
      tables: TableDefinition<TableRow, InsertRow<TableRow, "table_number" | "name" | "hourly_rate">>;
      bookings: TableDefinition<BookingRow, InsertRow<BookingRow,
        | "booking_reference"
        | "customer_id"
        | "table_id"
        | "booking_date"
        | "start_time"
        | "end_time"
        | "duration"
        | "total_price"
      >>;
      booking_slots: TableDefinition<BookingSlotRow, InsertRow<BookingSlotRow, "table_id" | "booking_id" | "slot_start" | "slot_end">>;
      sessions: TableDefinition<SessionRow, InsertRow<SessionRow,
        | "session_reference"
        | "customer_id"
        | "table_id"
        | "start_time"
        | "hourly_rate"
      >>;
      payments: TableDefinition<PaymentRow, InsertRow<PaymentRow,
        | "transaction_reference"
        | "customer_id"
        | "amount"
        | "payment_method"
      >>;
      settings: TableDefinition<SettingsRow, InsertRow<SettingsRow, "id">>;
      audit_logs: TableDefinition<AuditLogRow, InsertRow<AuditLogRow, "action" | "entity_type">>;
      staff_invitations: TableDefinition<StaffInvitationRow, InsertRow<StaffInvitationRow, "email" | "invited_by">>;
    };
    Views: { [_ in never]: never };
    Functions: {
      create_booking: {
        Args: {
          p_booking_reference: string;
          p_table_id: string;
          p_date: string;
          p_start_time: string;
          p_duration: number;
          p_customer_name: string;
          p_customer_email: string;
          p_customer_phone: string;
        };
        Returns: string;
      };
      start_session: {
        Args: {
          p_session_reference: string;
          p_table_id: string;
          p_customer_name: string;
          p_customer_email: string;
          p_customer_phone: string;
        };
        Returns: string;
      };
      transition_session: {
        Args: { p_session_id: string; p_action: string };
        Returns: string;
      };
      create_owner_invitation: {
        Args: { p_email: string; p_token_hash: string };
        Returns: undefined;
      };
      create_staff_invitation: {
        Args: { p_email: string; p_invited_by: string; p_token_hash: string };
        Returns: string;
      };
      accept_admin_invitation: {
        Args: {
          p_token_hash: string;
          p_owner_email: string;
          p_name: string;
          p_phone: string;
          p_password_hash: string;
        };
        Returns: { user_id: string; user_email: string; display_name: string; user_role: string }[];
      };
      update_staff_access: {
        Args: { p_actor_id: string; p_target_id: string; p_role: string | null; p_is_active: boolean | null };
        Returns: { user_id: string; user_email: string; display_name: string; user_role: string; active: boolean }[];
      };
      revoke_staff_invitation: {
        Args: { p_actor_id: string; p_invitation_id: string };
        Returns: boolean;
      };
      cancel_booking: {
        Args: { p_actor_id: string; p_booking_id: string };
        Returns: boolean;
      };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};

