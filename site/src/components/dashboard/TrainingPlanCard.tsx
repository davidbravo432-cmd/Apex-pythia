import type { TrainingRecommendation } from "~/lib/dashboard-data";

interface Props {
  plan: TrainingRecommendation;
}

const intensityColors: Record<string, string> = {
  low: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-300",
  moderate: "bg-amber-100 text-amber-700 dark:bg-amber-900 dark:text-amber-300",
  high: "bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300",
};

export default function TrainingPlanCard({ plan }: Props) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm transition-all hover:shadow-md dark:border-gray-800 dark:bg-gray-950">
      <div className="flex items-start justify-between gap-3">
        <h4 className="text-sm font-semibold text-gray-900 dark:text-white">
          {plan.focus}
        </h4>
        <span
          className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider ${intensityColors[plan.intensity]}`}
        >
          {plan.intensity}
        </span>
      </div>
      <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
        {plan.duration} &middot; {plan.details}
      </p>
    </div>
  );
}