import type { Player } from "~/lib/dashboard-data";
import InjuryRiskGauge from "./InjuryRiskGauge";

interface Props {
  player: Player;
  compact?: boolean;
}

const statusStyles: Record<string, string> = {
  active: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-300",
  injured: "bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300",
  resting: "bg-amber-100 text-amber-700 dark:bg-amber-900 dark:text-amber-300",
};

export default function PlayerCard({ player, compact = false }: Props) {
  if (compact) {
    return (
      <a
        href={`/dashboard/player/${player.id}`}
        className="group relative flex items-center gap-4 rounded-xl border border-gray-200 bg-white p-4 shadow-sm transition-all hover:shadow-md hover:border-indigo-300 dark:border-gray-800 dark:bg-gray-950 dark:hover:border-indigo-700"
      >
        {/* Jersey number */}
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-indigo-700 text-sm font-bold text-white shadow-sm">
          {player.jerseyNumber}
        </div>

        {/* Info */}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h4 className="text-sm font-semibold text-gray-900 group-hover:text-indigo-600 dark:text-white dark:group-hover:text-indigo-400">
              {player.name}
            </h4>
            <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${statusStyles[player.status]}`}>
              {player.status}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
            {player.position} &middot; #{player.jerseyNumber}
          </p>
          <p className="mt-1 text-xs text-gray-400 dark:text-gray-500">
            Workload: {player.workload} AU &middot; ACWR: {player.acuteChronicRatio.toFixed(2)}
          </p>
        </div>

        {/* Injury risk */}
        <div className="shrink-0">
          <InjuryRiskGauge value={player.injuryRisk} size="sm" showLabel={false} />
        </div>
      </a>
    );
  }

  return (
    <a
      href={`/dashboard/player/${player.id}`}
      className="group relative flex flex-col rounded-2xl border border-gray-200 bg-white p-6 shadow-sm transition-all hover:shadow-md hover:border-indigo-300 dark:border-gray-800 dark:bg-gray-950 dark:hover:border-indigo-700"
    >
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-indigo-700 text-lg font-bold text-white shadow-sm">
            {player.jerseyNumber}
          </div>
          <div>
            <h3 className="text-base font-bold text-gray-900 group-hover:text-indigo-600 dark:text-white dark:group-hover:text-indigo-400">
              {player.name}
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {player.position} &middot; #{player.jerseyNumber} &middot; {player.age} yrs
            </p>
          </div>
        </div>
        <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${statusStyles[player.status]}`}>
          {player.status}
        </span>
      </div>

      <div className="mt-5 flex items-center justify-center">
        <InjuryRiskGauge value={player.injuryRisk} size="md" />
      </div>

      <div className="mt-4 space-y-2 text-xs text-gray-500 dark:text-gray-400">
        <div className="flex justify-between">
          <span>Workload (acute)</span>
          <span className="font-medium text-gray-700 dark:text-gray-300">{player.workload} AU</span>
        </div>
        <div className="flex justify-between">
          <span>Chronic workload</span>
          <span className="font-medium text-gray-700 dark:text-gray-300">{player.chronicWorkload} AU</span>
        </div>
        <div className="flex justify-between">
          <span>ACWR</span>
          <span className={`font-medium ${player.acuteChronicRatio > 1.5 ? "text-red-500" : player.acuteChronicRatio < 0.8 ? "text-amber-500" : "text-emerald-500"}`}>
            {player.acuteChronicRatio.toFixed(2)}
          </span>
        </div>
      </div>

      <div className="mt-4 rounded-lg bg-gray-50 px-3 py-2 text-xs text-gray-600 dark:bg-gray-900 dark:text-gray-400">
        {player.trainingPlan}
      </div>

      <div className="mt-3 flex items-center justify-between text-[11px] text-gray-400 dark:text-gray-500">
        <span>Last: {player.lastSession}</span>
        <span>Next: {player.nextSession}</span>
      </div>
    </a>
  );
}