"use client";

import { useEffect, useState } from "react";
import { CalendarCheck, CircleDollarSign, Timer, TableProperties } from "lucide-react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type Dashboard = {
  revenue: number;
  todayBookings: number;
  activeSessions: number;
  tables: { _id: string; name: string; status: string; hourlyRate: number }[];
  bookings: unknown[];
};

export default function DashboardPage() {
  const [data, setData] = useState<Dashboard | null>(null);
  useEffect(() => {
    fetch("/api/dashboard").then((r) => r.json()).then(setData).catch(() => setData(null));
  }, []);

  const cards = [
    ["Today&apos;s revenue", `PKR ${(data?.revenue ?? 0).toLocaleString()}`, CircleDollarSign, "text-[#16884b]"],
    ["Today&apos;s bookings", data?.todayBookings ?? 0, CalendarCheck, "text-blue-700"],
    ["Active sessions", data?.activeSessions ?? 0, Timer, "text-amber-700"],
    ["Available tables", data?.tables.filter((t) => t.status === "available").length ?? 0, TableProperties, "text-violet-700"],
  ] as const;

  const revenueData = [
    { name: "Mon", value: 18500 }, { name: "Tue", value: 22400 }, { name: "Wed", value: 19800 },
    { name: "Thu", value: 27600 }, { name: "Fri", value: 32100 }, { name: "Sat", value: 36800 }, { name: "Sun", value: 29400 },
  ];
  const bookingData = [
    { name: "Mon", value: 9 }, { name: "Tue", value: 14 }, { name: "Wed", value: 11 }, { name: "Thu", value: 18 },
    { name: "Fri", value: 22 }, { name: "Sat", value: 28 }, { name: "Sun", value: 19 },
  ];

  return (
    <div>
      <div className="mb-7 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div><p className="text-xs font-bold uppercase tracking-[0.18em] text-[#16884b]">Overview</p><h1 className="mt-2 font-sans text-3xl font-black tracking-tight">Good evening, Admin</h1></div>
        <button className="rounded-full bg-[#17442c] px-5 py-3 text-sm font-bold text-white">Create booking</button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(([label, value, Icon, color]) => (
          <div key={String(label)} className="rounded-2xl border border-[#17201b]/8 bg-white p-5">
            <div className="flex items-start justify-between">
              <p className="text-sm text-[#737d77]">{String(label)}</p>
              <div className={`grid h-9 w-9 place-items-center rounded-xl bg-[#f2f4f1] ${color}`}><Icon size={18} /></div>
            </div>
            <p className="mt-5 text-2xl font-semibold">{value}</p>
          </div>
        ))}
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.35fr_1fr]">
        <div className="rounded-2xl border border-[#17201b]/8 bg-white p-5">
          <div className="flex items-center justify-between"><div><p className="font-semibold">Revenue</p><p className="mt-1 text-xs text-[#8a918d]">Last 7 days</p></div><span className="text-sm font-bold text-emerald-700">+18.2%</span></div>
          <div className="mt-5 h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={revenueData}>
                <defs><linearGradient id="revenue" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#25b969" stopOpacity={0.28}/><stop offset="95%" stopColor="#25b969" stopOpacity={0}/></linearGradient></defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#edf0ec" /><XAxis dataKey="name" axisLine={false} tickLine={false} /><YAxis axisLine={false} tickLine={false} /><Tooltip />
                <Area type="monotone" dataKey="value" stroke="#25b969" strokeWidth={3} fill="url(#revenue)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="rounded-2xl border border-[#17201b]/8 bg-white p-5">
          <p className="font-semibold">Booking activity</p><p className="mt-1 text-xs text-[#8a918d]">Reservations this week</p>
          <div className="mt-5 h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={bookingData}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#edf0ec" /><XAxis dataKey="name" axisLine={false} tickLine={false} /><YAxis axisLine={false} tickLine={false} /><Tooltip /><Bar dataKey="value" fill="#55ef91" radius={[8,8,0,0]} /></BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#17201b]/8 bg-white p-5">
          <p className="font-semibold">Table status</p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            {(data?.tables ?? []).map((table) => (
              <div key={table._id} className="flex items-center justify-between rounded-xl bg-[#f7f8f5] p-4">
                <span className="text-sm font-semibold">{table.name}</span>
                <span className={`text-xs font-bold capitalize ${table.status === "available" ? "text-emerald-700" : table.status === "occupied" ? "text-red-600" : "text-amber-600"}`}>{table.status}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-2xl border border-[#17201b]/8 bg-white p-5">
          <p className="font-semibold">Upcoming reservations</p>
          <div className="mt-4 text-sm text-[#8a918d]">{data?.todayBookings ? `${data.todayBookings} reservations scheduled today` : "No reservations scheduled today"}</div>
        </div>
      </div>
    </div>
  );
}
