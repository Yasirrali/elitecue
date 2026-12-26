"use client";

import { useEffect, useState } from "react";
import { Pause, Play, Square, Timer } from "lucide-react";

type Session = { _id: string; sessionReference: string; startTime: string; hourlyRate: number; pausedDuration?: number; pausedAt?: string; sessionStatus: string; customerId?: { name?: string }; tableId?: { name?: string } };
type Table = { _id: string; name: string; status: string; hourlyRate: number };

export default function SessionsPanel() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [tables, setTables] = useState<Table[]>([]);
  const [now, setNow] = useState(Date.now());
  const [tableId, setTableId] = useState("");
  const [customerName, setCustomerName] = useState("");

  async function load() {
    const [sessionResponse, tableResponse] = await Promise.all([fetch("/api/sessions"), fetch("/api/tables")]);
    setSessions((await sessionResponse.json()).sessions ?? []);
    setTables((await tableResponse.json()).tables ?? []);
  }

  useEffect(() => { load(); const interval = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(interval); }, []);

  async function start() {
    if (!tableId || !customerName) return;
    await fetch("/api/sessions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tableId, customerName }) });
    setCustomerName("");
    await load();
  }

  async function action(id: string, action: string) {
    await fetch(`/api/sessions/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action }) });
    await load();
  }

  function elapsed(session: Session) {
    const pausedMs = (session.pausedDuration ?? 0) * 60000;
    const pauseStartMs = session.pausedAt ? new Date(session.pausedAt).getTime() : 0;
    const pausedNowMs = session.sessionStatus === "paused" && pauseStartMs ? now - pauseStartMs : 0;
    const elapsedMs = now - new Date(session.startTime).getTime() - pausedMs - pausedNowMs;
    const seconds = Math.max(0, Math.floor(elapsedMs / 1000));
    const h = String(Math.floor(seconds / 3600)).padStart(2, "0");
    const m = String(Math.floor((seconds % 3600) / 60)).padStart(2, "0");
    const s = String(seconds % 60).padStart(2, "0");
    return `${h}:${m}:${s}`;
  }

  return (
    <div>
      <div className="mb-7"><p className="text-xs font-bold uppercase tracking-[0.18em] text-[#16884b]">Floor control</p><h1 className="mt-2 font-sans text-3xl font-black tracking-tight">Live Sessions</h1></div>
      <div className="mb-5 grid gap-3 rounded-2xl border border-[#17201b]/8 bg-white p-5 md:grid-cols-[1fr_1fr_auto]">
        <select value={tableId} onChange={(e) => setTableId(e.target.value)} className="rounded-xl border border-[#17201b]/10 px-4 py-3"><option value="">Select table</option>{tables.filter((t) => t.status === "available").map((table) => <option key={table._id} value={table._id}>{table.name}</option>)}</select>
        <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Walk-in customer name" className="rounded-xl border border-[#17201b]/10 px-4 py-3" />
        <button onClick={start} className="rounded-xl bg-[#17442c] px-5 py-3 text-sm font-bold text-white">Start session</button>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {sessions.map((session) => (
          <div key={session._id} className="rounded-2xl border border-[#17201b]/8 bg-white p-5">
            <div className="flex items-start justify-between"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[#16884b]">{session.tableId?.name ?? "Table"}</p><p className="mt-1 font-semibold">{session.customerId?.name ?? "Walk-in customer"}</p></div><span className={`rounded-full px-3 py-1 text-xs font-bold capitalize ${session.sessionStatus === "active" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>{session.sessionStatus}</span></div>
            <div className="mt-6 flex items-center gap-3"><Timer size={22} className="text-[#16884b]" /><span className="font-mono text-3xl font-semibold">{elapsed(session)}</span></div>
            <div className="mt-6 flex gap-2">
              {session.sessionStatus === "active" ? <button onClick={() => action(session._id, "pause")} className="flex items-center gap-2 rounded-full border border-[#17201b]/10 px-4 py-2 text-sm"><Pause size={15} /> Pause</button> : <button onClick={() => action(session._id, "resume")} className="flex items-center gap-2 rounded-full border border-[#17201b]/10 px-4 py-2 text-sm"><Play size={15} /> Resume</button>}
              <button onClick={() => action(session._id, "end")} className="flex items-center gap-2 rounded-full bg-red-50 px-4 py-2 text-sm font-semibold text-red-700"><Square size={14} /> End & bill</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
