import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import EventTimeline from "~/components/scouting/EventTimeline";
import EventList from "~/components/scouting/EventList";
import { getVideoById } from "~/lib/scouting-data";

export const Route = createFileRoute("/scouting/video/$id")({
  loader: async ({ params }) => {
    const video = await getVideoById({ data: { id: Number(params.id) } });
    return { video };
  },
  component: VideoPlayer,
  notFoundComponent: () => (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 dark:bg-gray-900">
      <div className="text-center">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Video Not Found</h1>
        <Link to="/scouting" className="mt-4 inline-block rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">
          Back to Library
        </Link>
      </div>
    </div>
  ),
});

function VideoPlayer() {
  const { video } = Route.useLoaderData();
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  if (!video) return null;

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${m}:${sec.toString().padStart(2, "0")}`;
  };

  const eventCounts = video.events.reduce<Record<string, number>>((acc, e) => {
    acc[e.event_type] = (acc[e.event_type] || 0) + 1;
    return acc;
  }, {});

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <header className="border-b border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-950">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <Link to="/scouting" className="flex items-center gap-2 text-sm font-medium text-gray-500 hover:text-indigo-600 dark:text-gray-400 dark:hover:text-indigo-400">
              <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
              </svg>
              Scouting
            </Link>
            <span className="text-gray-300 dark:text-gray-600">/</span>
            <h1 className="text-lg font-bold text-gray-900 dark:text-white">{video.title}</h1>
          </div>
          <Link to={`/scouting/report/${video.id}`} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">
            View Report
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-8">
        <div className="grid gap-8 lg:grid-cols-3">
          {/* Video Player Area */}
          <div className="lg:col-span-2 space-y-6">
            {/* Video placeholder */}
            <div className="relative overflow-hidden rounded-2xl bg-black shadow-lg" style={{ aspectRatio: "16/9" }}>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-white">
                <svg className="h-20 w-20 text-white/60" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M8 5v14l11-7z" />
                </svg>
                <p className="mt-4 text-sm font-medium text-white/80">Demo Video Player</p>
                <p className="mt-1 text-xs text-white/60">{video.title}</p>
                <div className="mt-6 flex items-center gap-4 text-xs text-white/40">
                  <span>{formatTime(video.duration)}</span>
                  <span>{video.opponent}</span>
                  <span>{video.date}</span>
                </div>
              </div>
              {/* Timestamp indicator */}
              <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent p-4">
                <div className="flex items-center gap-2 text-xs text-white/80">
                  <button
                    className="rounded bg-white/20 px-2 py-1 hover:bg-white/30"
                    onClick={() => setIsPlaying(!isPlaying)}
                  >
                    {isPlaying ? "⏸" : "▶"}
                  </button>
                  <span>{formatTime(currentTime)}</span>
                  <div className="flex-1 h-1 rounded-full bg-white/20 overflow-hidden">
                    <div
                      className="h-full bg-indigo-500 rounded-full transition-all"
                      style={{ width: `${(currentTime / video.duration) * 100}%` }}
                    />
                  </div>
                  <span>{formatTime(video.duration)}</span>
                </div>
              </div>
            </div>

            {/* Event Timeline */}
            <EventTimeline
              events={video.events}
              duration={video.duration}
              onSeek={(t) => {
                setCurrentTime(t);
                setIsPlaying(false);
              }}
            />

            {/* Event List */}
            <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-950">
              <h3 className="text-base font-semibold text-gray-900 dark:text-white">
                All Events ({video.events.length})
              </h3>
              <div className="mt-4">
                <EventList events={video.events} onSeek={(t) => { setCurrentTime(t); setIsPlaying(false); }} />
              </div>
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Video Info */}
            <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-950">
              <h3 className="text-base font-semibold text-gray-900 dark:text-white">Game Info</h3>
              <div className="mt-4 space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-500 dark:text-gray-400">Opponent</span>
                  <span className="font-medium text-gray-900 dark:text-white">{video.opponent}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500 dark:text-gray-400">Date</span>
                  <span className="font-medium text-gray-900 dark:text-white">{video.date}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500 dark:text-gray-400">Duration</span>
                  <span className="font-medium text-gray-900 dark:text-white">{formatTime(video.duration)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500 dark:text-gray-400">Status</span>
                  <span className="font-medium capitalize text-gray-900 dark:text-white">{video.status}</span>
                </div>
              </div>
            </div>

            {/* Event Breakdown */}
            <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-950">
              <h3 className="text-base font-semibold text-gray-900 dark:text-white">Event Breakdown</h3>
              <div className="mt-4 space-y-3">
                {Object.entries(eventCounts).map(([type, count]) => {
                  const colors: Record<string, string> = {
                    shot: "bg-red-500",
                    pass: "bg-blue-500",
                    defense: "bg-amber-500",
                  };
                  return (
                    <div key={type} className="flex items-center gap-3">
                      <span className={`h-2.5 w-2.5 rounded-full ${colors[type] || "bg-gray-500"}`} />
                      <span className="flex-1 text-sm capitalize text-gray-700 dark:text-gray-300">{type}</span>
                      <span className="text-sm font-semibold text-gray-900 dark:text-white">{count}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Quick Actions */}
            <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-950">
              <h3 className="text-base font-semibold text-gray-900 dark:text-white">Actions</h3>
              <div className="mt-4 space-y-2">
                <Link to={`/scouting/report/${video.id}`} className="flex items-center gap-2 rounded-lg bg-indigo-50 px-4 py-3 text-sm font-medium text-indigo-700 transition-colors hover:bg-indigo-100 dark:bg-indigo-950 dark:text-indigo-300 dark:hover:bg-indigo-900">
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
                  </svg>
                  View Scouting Report
                </Link>
                <button className="flex w-full items-center gap-2 rounded-lg bg-gray-50 px-4 py-3 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-100 dark:bg-gray-900 dark:text-gray-300 dark:hover:bg-gray-800">
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
                  </svg>
                  Export Events
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}