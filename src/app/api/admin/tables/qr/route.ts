import { NextResponse } from "next/server";
import { renderSVG } from "uqr";
import { requireApiRole } from "@/lib/authorization";
import { getSiteUrl } from "@/lib/site-url";
import { getSupabaseAdmin } from "@/lib/supabase";
import type { TableQrData } from "@/lib/table-visit";
import { tableQrPath } from "@/lib/table-visit-server";

export async function GET() {
  const access = await requireApiRole(["owner", "staff"]);
  if (!access.ok) return access.response;

  try {
    const site = getSiteUrl();
    if (!site) return NextResponse.json({ error: "Set NEXTAUTH_URL to the website’s address first." }, { status: 503 });
    const { data: tables, error } = await getSupabaseAdmin().from("tables").select("*").order("table_number");
    if (error) throw error;
    const data: TableQrData = {
      testAddress: new URL(site).protocol !== "https:",
      codes: tables.map((table) => {
        const url = new URL(tableQrPath(table), site).toString();
        return { id: table.id, name: table.name, hidden: !table.is_active, url, svg: renderSVG(url, { ecc: "M", border: 2 }) };
      }),
    };
    return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[GET /api/admin/tables/qr] Failed", error);
    return NextResponse.json({ error: "Unable to make the QR codes." }, { status: 500 });
  }
}
