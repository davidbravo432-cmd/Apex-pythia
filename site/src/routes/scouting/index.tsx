import { createFileRoute, Link } from "@tanstack/react-router";
import VideoCard from "~/components/scouting/VideoCard";
import { getVideoLibrary } from "~/lib/scouting-data";

export const Route = createFileRoute("/scouting/")({
  loader: () => getVideoLibrary(),
  component: ScoutingHome,
});

function ScoutingHome() {
  const videos = Route.useLoaderData();

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <header className="border-b border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-950">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <Link to="/" className="flex items-center gap-2 text-sm font-medium text-gray-500 hover:text-indigo-600 dark:text-gray-400 dark:hover:text-indigo-400">
              <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
              </svg>
              Home
            </Link>
            <span className="text-gray-300 dark:text-gray-600">/</span>
            <h1 className="text-lg font-bold text-gray-900 dark:text-white">Video Scouting</h1>
          </div>
          <div className="flex items-center gap-3">
            <Link to="/scouting/reports" className="text-sm font-medium text-gray-500 hover:text-indigo-600 dark:text-gray-400 dark:hover:text-indigo-400">
              Reports
            </Link>
            <span className="text-xs text-gray-400">Updated: Jul 14, 2026</span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-8">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">Game Library</h2>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              {videos.length} games &middot; Browse tagged film and scouting reports
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Processed
            </span>
            <span className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
              <span className="h-2 w-2 rounded-full bg-amber-500" />
              Processing
            </span>
            <span className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
              <span className="h-2 w-2 rounded-full bg-red-500" />
              Failed
            </span>
          </div>
        </div>

        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {videos.map((video) => (
            <VideoCard key={video.id} video={video} />
          ))}
        </div>
      </main>
    </div>
  );
}