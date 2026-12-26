import { NextResponse } from "next/server";
import { getSupabaseAdmin, toApiTable } from "@/lib/supabase";

function getErrorDetails(error: unknown) {
  const fields = typeof error === "object" && error !== null
    ? error as { code?: unknown; details?: unknown; hint?: unknown; message?: unknown; status?: unknown; statusCode?: unknown }
    : {};

  return {
    name: error instanceof Error ? error.name : undefined,
    message: typeof fields.message === "string"
      ? fields.message
      : error instanceof Error
        ? error.message
        : String(error),
    code: fields.code,
    details: fields.details,
    hint: fields.hint,
    status: fields.status ?? fields.statusCode,
  };
}

export async function GET() {
  try {
    const { data, error } = await getSupabaseAdmin()
      .from("tables")
      .select("id,table_number,name,hourly_rate,status,is_active,created_at,updated_at")
      .order("table_number", { ascending: true });

    if (error) throw error;
    return NextResponse.json({ tables: (data ?? []).map(toApiTable) });
  } catch (error) {
    console.error("[GET /api/tables] Failed to load tables", getErrorDetails(error));
    return NextResponse.json({ error: "Unable to load tables" }, { status: 500 });
  }
}
