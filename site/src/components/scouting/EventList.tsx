import type { VideoEvent } from "~/lib/scouting-data";
import { eventColors } from "./EventTimeline";

interface Props {
  events: VideoEvent[];
  onSeek?: (time: number) => void;
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export default function EventList({ events, onSeek }: Props) {
  const sorted = [...events].sort((a, b) => a.start_time - b.start_time);

  return (
    <div className="space-y-1.5">
      {sorted.map((event, i) => {
        const c = eventColors[event.event_type] || { dot: "bg-gray-500", text: "text-gray-500" };
        return (
          <button
            key={i}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors hover:bg-gray-50 dark:hover:bg-gray-800"
            onClick={() => onSeek?.(event.start_time)}
          >
            <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${c.dot}`} />
            <span className={`w-12 text-xs font-medium ${c.text}`}>
              {event.event_type.toUpperCase()}
            </span>
            <span className="w-14 text-xs text-gray-400">{formatTime(event.start_time)}</span>
            <span className="flex-1 text-xs text-gray-600 dark:text-gray-400 truncate">
              {event.description}
            </span>
            <span className="text-xs text-gray-400">
              {Math.round(event.confidence * 100)}%
            </span>
          </button>
        );
      })}
    </div>
  );
}