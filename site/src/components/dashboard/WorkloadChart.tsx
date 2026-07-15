import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";

import type { WorkloadDay } from "~/lib/dashboard-data";

interface Props {
  data: WorkloadDay[];
}

export default function WorkloadChart({ data }: Props) {
  const chartData = data.map((d) => ({
    ...d,
    dateLabel: new Date(d.date + "T00:00:00").toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    }),
  }));

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-950">
      <h3 className="text-base font-semibold text-gray-900 dark:text-white">
        28-Day Workload History
      </h3>
      <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
        Acute training load (daily) — matches shown in orange
      </p>
      <div className="mt-4 h-64">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="loadGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#6366f1" stopOpacity={0.25} />
                <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" className="stroke-gray-200 dark:stroke-gray-800" />
            <XAxis
              dataKey="dateLabel"
              tick={{ fontSize: 11 }}
              className="text-gray-400 dark:text-gray-500"
              interval="preserveStartEnd"
            />
            <YAxis
              tick={{ fontSize: 11 }}
              className="text-gray-400 dark:text-gray-500"
              unit=""
            />
            <Tooltip
              contentStyle={{
                borderRadius: "8px",
                border: "1px solid #e5e7eb",
                fontSize: "13px",
              }}
              labelStyle={{ fontWeight: 600 }}
              formatter={(value: number, name: string) => {
                if (name === "load") return [`${value} AU`, "Load"];
                return [value, name];
              }}
            />
            <Area
              type="monotone"
              dataKey="load"
              stroke="#6366f1"
              strokeWidth={2}
              fill="url(#loadGradient)"
              dot={(props: { cx: number; cy: number; payload: WorkloadDay }) => {
                const isMatch = props.payload.type === "match";
                return (
                  <circle
                    key={props.cx}
                    cx={props.cx}
                    cy={props.cy}
                    r={isMatch ? 4 : 2}
                    fill={isMatch ? "#f97316" : "#6366f1"}
                    stroke="white"
                    strokeWidth={1}
                  />
                );
              }}
              activeDot={{ r: 5, fill: "#6366f1", stroke: "white", strokeWidth: 2 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-3 flex items-center gap-4 text-xs text-gray-500 dark:text-gray-400">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-indigo-500" />
          Training
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-orange-500" />
          Match
        </span>
        <span className="flex items-center gap-1.5">
          AU = Arbitrary Units
        </span>
      </div>
    </div>
  );
}