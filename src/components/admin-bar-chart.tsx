"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export type BarPoint = { key: string; label: string; value: number; valueText: string; detail: string };

function PointTooltip({ active, payload }: { active?: boolean; payload?: readonly { payload?: BarPoint }[] }) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  return (
    <div className="rounded-lg border border-[#17201b]/10 bg-white px-3 py-2 text-xs shadow-lg">
      <p className="text-sm font-bold">{point.valueText}</p>
      <p className="mt-0.5 text-[#61705f]">{point.detail}</p>
    </div>
  );
}

/** One series of bars, with hover details. Pair it with a table of the same data. */
export function AdminBarChart({ points, formatAxis = (value) => value.toLocaleString("en-US") }: {
  points: BarPoint[]; formatAxis?: (value: number) => string;
}) {
  const labels = new Map(points.map((point) => [point.key, point.label]));
  return (
    <div className="h-[220px]">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={points} margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="#e8eee9" />
          <XAxis dataKey="key" axisLine={{ stroke: "#cfd9d1" }} tickLine={false} minTickGap={12} tick={{ fill: "#61705f", fontSize: 12 }} tickFormatter={(key: string) => labels.get(key) ?? ""} />
          <YAxis width={52} allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: "#61705f", fontSize: 12 }} tickFormatter={formatAxis} />
          <Tooltip cursor={{ fill: "#edf3ee" }} content={<PointTooltip />} />
          <Bar dataKey="value" fill="#188447" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
