import { createFileRoute, Link } from "@tanstack/react-router";
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, BarChart, Bar } from "recharts";

import InjuryRiskGauge from "~/components/dashboard/InjuryRiskGauge";
import { getPlayerById, getWorkloadHistory } from "~/lib/dashboard-data";
import type { WorkloadDay } from "~/lib/dashboard-data";

export const Route = createFileRoute("/dashboard/player/$id")({
  loader: async ({ params }) => {
    const id = Number(params.id);
    const [player, workload] = await Promise.all([
      getPlayerById({ data: { id } }),
      getWorkloadHistory(),
    ]);
    return { player, workload };
  },
  component: PlayerProfile,
  notFoundComponent: () => (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 dark:bg-gray-900">
      <div className="text-center">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Player Not Found</h1>
        <p className="mt-2 text-gray-600 dark:text-gray-400">The player you're looking for doesn't exist.</p>
        <Link
          to="/dashboard"
          className="mt-4 inline-block rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          Back to Dashboard
        </Link>
      </div>
    </div>
  ),
});

function PlayerProfile() {
  const { player, workload } = Route.useLoaderData();

  if (!player) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 dark:bg-gray-900">
        <p className="text-gray-600 dark:text-gray-400">Loading...</p>
      </div>
    );
  }

  const statusColors: Record<string, string> = {
    active: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-300",
    injured: "bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300",
    resting: "bg-amber-100 text-amber-700 dark:bg-amber-900 dark:text-amber-300",
  };

  // Weekly workload breakdown
  const weeklyData = workload.slice(-21).reduce<Record<string, { week: string; training: number; match: number; rest: number }>>((acc, day) => {
    const date = new Date(day.date + "T00:00:00");
    const weekStart = new Date(date);
    weekStart.setDate(date.getDate() - date.getDay());
    const weekKey = weekStart.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    if (!acc[weekKey]) acc[weekKey] = { week: weekKey, training: 0, match: 0, rest: 0 };
    if (day.type === "training") acc[weekKey].training += day.load;
    else if (day.type === "match") acc[weekKey].match += day.load;
    else acc[weekKey].rest += 1;
    return acc;
  }, {});

  const weeklyChartData = Object.values(weeklyData);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Header */}
      <header className="border-b border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-950">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <Link
              to="/dashboard"
              className="flex items-center gap-2 text-sm font-medium text-gray-500 transition-colors hover:text-indigo-600 dark:text-gray-400 dark:hover:text-indigo-400"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
              </svg>
              Dashboard
            </Link>
            <span className="text-gray-300 dark:text-gray-600">/</span>
            <h1 className="text-lg font-bold text-gray-900 dark:text-white">
              {player.name}
            </h1>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-8">
        {/* Player Hero */}
        <div className="rounded-2xl border border-gray-200 bg-white p-8 shadow-sm dark:border-gray-800 dark:bg-gray-950">
          <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start">
            {/* Jersey Badge */}
            <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-indigo-700 text-3xl font-bold text-white shadow-lg">
              {player.jerseyNumber}
            </div>

            {/* Info */}
            <div className="flex-1 text-center sm:text-left">
              <div className="flex flex-col items-center gap-2 sm:flex-row sm:items-center">
                <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                  {player.name}
                </h2>
                <span className={`rounded-full px-3 py-0.5 text-xs font-semibold uppercase ${statusColors[player.status]}`}>
                  {player.status}
                </span>
              </div>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                {player.position} &middot; #{player.jerseyNumber} &middot; {player.age} years old &middot; {player.height} &middot; {player.weight} lbs
              </p>

              <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div className="rounded-lg bg-gray-50 p-3 dark:bg-gray-900">
                  <p className="text-xs text-gray-500 dark:text-gray-400">Workload (acute)</p>
                  <p className="text-lg font-bold text-gray-900 dark:text-white">{player.workload} AU</p>
                </div>
                <div className="rounded-lg bg-gray-50 p-3 dark:bg-gray-900">
                  <p className="text-xs text-gray-500 dark:text-gray-400">Chronic Workload</p>
                  <p className="text-lg font-bold text-gray-900 dark:text-white">{player.chronicWorkload} AU</p>
                </div>
                <div className="rounded-lg bg-gray-50 p-3 dark:bg-gray-900">
                  <p className="text-xs text-gray-500 dark:text-gray-400">ACWR</p>
                  <p className={`text-lg font-bold ${player.acuteChronicRatio > 1.5 ? "text-red-500" : player.acuteChronicRatio < 0.8 ? "text-amber-500" : "text-emerald-500"}`}>
                    {player.acuteChronicRatio.toFixed(2)}
                  </p>
                </div>
                <div className="rounded-lg bg-gray-50 p-3 dark:bg-gray-900">
                  <p className="text-xs text-gray-500 dark:text-gray-400">Training Plan</p>
                  <p className="text-sm font-semibold text-gray-900 dark:text-white">{player.trainingPlan}</p>
                </div>
              </div>
            </div>

            {/* Injury Risk Gauge */}
            <div className="shrink-0">
              <InjuryRiskGauge value={player.injuryRisk} size="lg" />
            </div>
          </div>
        </div>

        {/* Two-column layout */}
        <div className="mt-8 grid gap-8 lg:grid-cols-2">
          {/* Workload History */}
          <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-950">
            <h3 className="text-base font-semibold text-gray-900 dark:text-white">
              28-Day Workload
            </h3>
            <div className="mt-4 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={workload.map((d) => ({ ...d, dateLabel: new Date(d.date + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" }) }))} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="playerLoadGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366f1" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-gray-200 dark:stroke-gray-800" />
                  <XAxis dataKey="dateLabel" tick={{ fontSize: 11 }} className="text-gray-400" interval="preserveStartEnd" />
                  <YAxis tick={{ fontSize: 11 }} className="text-gray-400" />
                  <Tooltip contentStyle={{ borderRadius: "8px", border: "1px solid #e5e7eb", fontSize: "13px" }} />
                  <Area type="monotone" dataKey="load" stroke="#6366f1" strokeWidth={2} fill="url(#playerLoadGradient)" dot={{ r: 2, fill: "#6366f1" }} activeDot={{ r: 5 }} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Weekly Type Breakdown */}
          <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-950">
            <h3 className="text-base font-semibold text-gray-900 dark:text-white">
              Weekly Load Breakdown
            </h3>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              Training vs match load by week
            </p>
            <div className="mt-4 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklyChartData} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-gray-200 dark:stroke-gray-800" />
                  <XAxis dataKey="week" tick={{ fontSize: 11 }} className="text-gray-400" />
                  <YAxis tick={{ fontSize: 11 }} className="text-gray-400" />
                  <Tooltip contentStyle={{ borderRadius: "8px", border: "1px solid #e5e7eb", fontSize: "13px" }} />
                  <Bar dataKey="training" name="Training" fill="#6366f1" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="match" name="Match" fill="#f97316" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Schedule & Notes */}
        <div className="mt-8 grid gap-8 lg:grid-cols-2">
          <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-950">
            <h3 className="text-base font-semibold text-gray-900 dark:text-white">
              Session Schedule
            </h3>
            <div className="mt-4 space-y-3">
              <div className="flex items-center justify-between rounded-lg border border-gray-100 bg-gray-50 p-4 dark:border-gray-800 dark:bg-gray-900">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-100 text-indigo-600 dark:bg-indigo-900 dark:text-indigo-400">
                    <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-900 dark:text-white">Last Session</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">{player.lastSession}</p>
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-gray-100 bg-gray-50 p-4 dark:border-gray-800 dark:bg-gray-900">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-cyan-100 text-cyan-600 dark:bg-cyan-900 dark:text-cyan-400">
                    <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-900 dark:text-white">Next Session</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">{player.nextSession}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-950">
            <h3 className="text-base font-semibold text-gray-900 dark:text-white">
              Current Plan
            </h3>
            <div className="mt-4 rounded-lg bg-indigo-50 p-4 dark:bg-indigo-950/50">
              <p className="text-sm font-medium text-indigo-800 dark:text-indigo-300">
                {player.trainingPlan}
              </p>
              <p className="mt-2 text-xs text-indigo-600 dark:text-indigo-400">
                Plan based on current ACWR of {player.acuteChronicRatio.toFixed(2)} and workload of {player.workload} AU
              </p>
            </div>
            <div className="mt-4 space-y-2 text-xs text-gray-500 dark:text-gray-400">
              <div className="flex justify-between">
                <span>Injury Risk Score</span>
                <span className="font-medium text-gray-900 dark:text-white">{player.injuryRisk}/100</span>
              </div>
              <div className="flex justify-between">
                <span>Acute:Chronic Workload Ratio</span>
                <span className="font-medium text-gray-900 dark:text-white">{player.acuteChronicRatio.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span>Status</span>
                <span className="font-medium capitalize text-gray-900 dark:text-white">{player.status}</span>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}