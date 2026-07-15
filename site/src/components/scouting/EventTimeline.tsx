import type { VideoEvent } from "~/lib/scouting-data";

interface Props {
  events: VideoEvent[];
  duration: number; // total video duration in seconds
  onSeek?: (time: number) => void;
  compact?: boolean;
}

const eventColors: Record<string, { bg: string; text: string; dot: string }> = {
  shot: { bg: "bg-red-500", text: "text-red-600 dark:text-red-400", dot: "bg-red-500" },
  pass: { bg: "bg-blue-500", text: "text-blue-600 dark:text-blue-400", dot: "bg-blue-500" },
  defense: { bg: "bg-amber-500", text: "text-amber-600 dark:text-amber-400", dot: "bg-amber-500" },
};

export default function EventTimeline({ events, duration, onSeek, compact = false }: Props) {
  const grouped = events.reduce<Record<string, VideoEvent[]>>((acc, e) => {
    const key = e.event_type;
    if (!acc[key]) acc[key] = [];
    acc[key].push(e);
    return acc;
  }, {});

  return (
    <div className={compact ? "" : "rounded-2xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-950"}>
      {!compact && (
        <h3 className="text-base font-semibold text-gray-900 dark:text-white">Event Timeline</h3>
      )}
      <div className={compact ? "mt-1" : "mt-4"}>
        {/* Timeline bar */}
        <div className="relative h-6 w-full rounded-full bg-gray-100 dark:bg-gray-800 overflow-hidden">
          {events.map((event, i) => {
            const left = (event.start_time / duration) * 100;
            const width = Math.max(((event.end_time - event.start_time) / duration) * 100, 0.5);
            return (
              <button
                key={i}
                title={`${event.event_type} at ${event.start_time.toFixed(1)}s (${Math.round(event.confidence * 100)}%)`}
                className={`absolute top-1 bottom-1 rounded-full ${eventColors[event.event_type]?.bg || "bg-gray-500"} transition-opacity hover:opacity-80 cursor-pointer`}
                style={{ left: `${left}%`, width: `${Math.max(width, 0.5)}%` }}
                onClick={() => onSeek?.(event.start_time)}
              />
            );
          })}
        </div>

        {/* Legend */}
        <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-gray-500 dark:text-gray-400">
          {Object.entries(grouped).map(([type, evts]) => {
            const c = eventColors[type] || { dot: "bg-gray-500", text: "text-gray-500" };
            return (
              <span key={type} className="flex items-center gap-1.5">
                <span className={`h-2.5 w-2.5 rounded-full ${c.dot}`} />
                {type.charAt(0).toUpperCase() + type.slice(1)} ({evts.length})
              </span>
            );
          })}
          <span className="ml-auto">{events.length} total events</span>
        </div>
      </div>
    </div>
  );
}

export { eventColors };