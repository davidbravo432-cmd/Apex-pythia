interface TeamStatsData {
  totalPlayers: number;
  avgRisk: number;
  avgWorkload: number;
  highRisk: number;
  injured: number;
  active: number;
}

interface Props {
  stats: TeamStatsData;
}

const statCards = [
  { key: "totalPlayers", label: "Total Players", color: "text-indigo-600 dark:text-indigo-400", bg: "bg-indigo-50 dark:bg-indigo-950/50" },
  { key: "avgRisk", label: "Avg Injury Risk", color: "text-emerald-600 dark:text-emerald-400", bg: "bg-emerald-50 dark:bg-emerald-950/50", suffix: "" },
  { key: "avgWorkload", label: "Avg Workload (AU)", color: "text-cyan-600 dark:text-cyan-400", bg: "bg-cyan-50 dark:bg-cyan-950/50", suffix: "" },
  { key: "active", label: "Active Players", color: "text-emerald-600 dark:text-emerald-400", bg: "bg-emerald-50 dark:bg-emerald-950/50" },
  { key: "highRisk", label: "High Risk", color: "text-red-600 dark:text-red-400", bg: "bg-red-50 dark:bg-red-950/50" },
  { key: "injured", label: "Injured", color: "text-orange-600 dark:text-orange-400", bg: "bg-orange-50 dark:bg-orange-950/50" },
];

export default function TeamStats({ stats }: Props) {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
      {statCards.map((card) => {
        const val = stats[card.key as keyof TeamStatsData];
        return (
          <div
            key={card.key}
            className={`rounded-xl border border-gray-200 p-4 shadow-sm dark:border-gray-800 ${card.bg}`}
          >
            <p className="text-xs font-medium text-gray-500 dark:text-gray-400">
              {card.label}
            </p>
            <p className={`mt-1 text-2xl font-bold ${card.color}`}>
              {val}
              {"suffix" in card ? card.suffix : ""}
            </p>
          </div>
        );
      })}
    </div>
  );
}

export type { TeamStatsData };