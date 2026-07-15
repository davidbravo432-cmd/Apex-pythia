// Injury Risk Gauge — a 0-100 semi-circular gauge component

interface Props {
  value: number; // 0-100
  size?: "sm" | "md" | "lg";
  showLabel?: boolean;
}

function riskColor(value: number): string {
  if (value < 25) return "text-emerald-500";
  if (value < 50) return "text-amber-500";
  if (value < 75) return "text-orange-500";
  return "text-red-500";
}

function riskBg(value: number): string {
  if (value < 25) return "stroke-emerald-200 dark:stroke-emerald-900";
  if (value < 50) return "stroke-amber-200 dark:stroke-amber-900";
  if (value < 75) return "stroke-orange-200 dark:stroke-orange-900";
  return "stroke-red-200 dark:stroke-red-900";
}

function riskFill(value: number): string {
  if (value < 25) return "stroke-emerald-500";
  if (value < 50) return "stroke-amber-500";
  if (value < 75) return "stroke-orange-500";
  return "stroke-red-500";
}

function riskLabel(value: number): string {
  if (value < 25) return "Low";
  if (value < 50) return "Moderate";
  if (value < 75) return "Elevated";
  return "High";
}

const sizes = {
  sm: { size: 80, stroke: 8, fontSize: "text-lg", labelSize: "text-[10px]" },
  md: { size: 120, stroke: 12, fontSize: "text-2xl", labelSize: "text-xs" },
  lg: { size: 160, stroke: 16, fontSize: "text-3xl", labelSize: "text-sm" },
};

export default function InjuryRiskGauge({ value, size = "md", showLabel = true }: Props) {
  const cfg = sizes[size];
  const radius = (cfg.size - cfg.stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const arcLength = circumference * 0.75; // 270° arc
  const offset = circumference * 0.25;     // start at bottom
  const progress = Math.min(value / 100, 1);
  const dashOffset = offset + arcLength * (1 - progress);
  const cx = cfg.size / 2;
  const cy = cfg.size / 2;

  return (
    <div className="flex flex-col items-center gap-1">
      <svg
        width={cfg.size}
        height={cfg.size}
        viewBox={`0 0 ${cfg.size} ${cfg.size}`}
        className="transform -rotate-90"
      >
        {/* Background track (270° arc) */}
        <circle
          cx={cx}
          cy={cy}
          r={radius}
          fill="none"
          className={riskBg(value)}
          strokeWidth={cfg.stroke}
          strokeDasharray={`${arcLength} ${circumference - arcLength}`}
          strokeLinecap="round"
          strokeDashoffset={offset}
        />
        {/* Progress fill */}
        <circle
          cx={cx}
          cy={cy}
          r={radius}
          fill="none"
          className={riskFill(value)}
          strokeWidth={cfg.stroke}
          strokeDasharray={`${arcLength} ${circumference - arcLength}`}
          strokeLinecap="round"
          strokeDashoffset={dashOffset}
          style={{ transition: "stroke-dashoffset 0.6s ease" }}
        />
      </svg>
      {/* Value label */}
      <div className={`flex flex-col items-center ${showLabel ? "-mt-2" : "-mt-4"}`}>
        <span className={`font-bold ${riskColor(value)} ${cfg.fontSize}`}>
          {value}
        </span>
        {showLabel && (
          <span className={`font-medium uppercase tracking-wider ${riskColor(value)} ${cfg.labelSize}`}>
            {riskLabel(value)}
          </span>
        )}
      </div>
    </div>
  );
}