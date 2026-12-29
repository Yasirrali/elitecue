"use client";

import { useEffect, useState } from "react";
import { RefreshCw, Wrench } from "lucide-react";
import { useAdminRole } from "@/components/admin-shell";
import { RATE_PER_HOUR, RATE_PER_MINUTE, formatPkr } from "@/lib/pricing";

type Table = { _id: string; tableNumber: number; name: string; status: string; isActive: boolean };

export default function TablesPage() {
  const role = useAdminRole();
  const [tables, setTables] = useState<Table[]>([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    const response = await fetch("/api/tables");
    const data = await response.json();
    setTables(data.tables ?? []);
    setLoading(false);
  }

  useEffect(() => {
    let active = true;
    fetch("/api/tables")
      .then((response) => {
        if (!response.ok) throw new Error("Unable to load tables");
        return response.json();
      })
      .then((data) => {
        if (!active) return;
        setTables(data.tables ?? []);
        setLoading(false);
      })
      .catch((error: unknown) => {
        console.error("Unable to load tables", error);
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  async function seed() {
    await fetch("/api/seed", { method: "POST" });
    await load();
  }

  async function updateStatus(table: Table, status: string) {
    const response = await fetch(`/api/tables/${table._id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (response.ok) await load();
  }

  return (
    <div>
      <div className="mb-7 flex items-end justify-between"><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-[#16884b]">Club inventory</p><h1 className="mt-2 font-sans text-3xl font-black tracking-tight">Table Management</h1></div>{role === "owner" && <button onClick={seed} className="flex items-center gap-2 rounded-full border border-[#17201b]/10 bg-white px-5 py-3 text-sm font-semibold"><RefreshCw size={15} /> Seed tables</button>}</div>
      {loading ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[1,2,3,4].map((n) => <div key={n} className="h-52 animate-pulse rounded-2xl bg-white" />)}</div> : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {tables.map((table) => (
            <div key={table._id} className="rounded-2xl border border-[#17201b]/8 bg-white p-5">
              <div className="flex items-start justify-between"><div className="grid h-12 w-12 place-items-center rounded-xl bg-[#17442c] text-lg font-bold text-[#55ef91]">{table.tableNumber}</div><Wrench size={17} className="text-[#16884b]" /></div>
              <h2 className="mt-5 font-semibold">{table.name}</h2>
              <p className="mt-1 text-sm text-[#737d77]">{formatPkr(RATE_PER_MINUTE)} / min · {formatPkr(RATE_PER_HOUR)} / hour</p>
              {role === "owner" && <div className="mt-5 flex gap-2">
                {["available", "maintenance"].map((status) => (
                  <button key={status} onClick={() => updateStatus(table, status)} className={`rounded-full px-3 py-2 text-xs font-bold capitalize ${table.status === status ? "bg-[#17442c] text-[#8dffb6]" : "bg-[#eef4ef] text-[#68736d]"}`}>{status}</button>
                ))}
              </div>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
