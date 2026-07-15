import { createFileRoute, Link } from "@tanstack/react-router";
import { getProspectById, getProspects } from "~/lib/recruiting-data";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";

export const Route = createFileRoute("/recruiting/prospect/$id")({
  loader: async ({ params }) => {
    const id = Number(params.id);
    const [prospect, allProspects] = await Promise.all([getProspectById({ data: { id } }), getProspects()]);
    return { prospect, allProspects };
  },
  component: ProspectDetail,
  notFoundComponent: () => (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 dark:bg-gray-900">
      <div className="text-center">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Prospect Not Found</h1>
        <Link to="/recruiting" className="mt-4 inline-block rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">Back to Rankings</Link>
      </div>
    </div>
  ),
});

function ProspectDetail() {
  const { prospect, allProspects } = Route.useLoaderData();
  if (!prospect) return null;

  const positionAvg = allProspects
    .filter((p) => p.position === prospect.position)
    .reduce((s, p, _, a) => s + p.compositeScore / a.length, 0);

  const compData = [
    { name: "Composite", prospect: prospect.compositeScore, avg: Math.round(positionAvg * 10) / 10 },
    { name: "Size (adj.)", prospect: (prospect.weight / 2.2), avg: 85 },
    { name: "Athleticism", prospect: Math.min(100, prospect.compositeScore + 5), avg: Math.round(positionAvg) },
    { name: "Production", prospect: Math.min(100, prospect.compositeScore + 3), avg: Math.round(positionAvg) - 2 },
  ];

  const starDisplay = (rating: number) => {
    return "\u2605".repeat(rating) + "\u2606".repeat(5 - rating);
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <header className="border-b border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-950">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <Link to="/recruiting" className="flex items-center gap-2 text-sm font-medium text-gray-500 hover:text-indigo-600 dark:text-gray-400 dark:hover:text-indigo-400">
              <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
              </svg>
              Rankings
            </Link>
            <span className="text-gray-300 dark:text-gray-600">/</span>
            <h1 className="text-lg font-bold text-gray-900 dark:text-white">{prospect.name}</h1>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-8">
        {/* Hero Section */}
        <div className="rounded-2xl border border-gray-200 bg-white p-8 shadow-sm dark:border-gray-800 dark:bg-gray-950">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-center gap-5">
              {/* Rank badge */}
              <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-indigo-700 text-2xl font-bold text-white shadow-lg">
                #{prospect.rank}
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-2xl font-bold text-gray-900 dark:text-white">{prospect.name}</h2>
                  <span className="rounded-full bg-gray-100 px-3 py-0.5 text-xs font-semibold text-gray-700 dark:bg-gray-800 dark:text-gray-300">{prospect.position}</span>
                  <span className="text-amber-500 text-sm tracking-wider">{starDisplay(prospect.starRating)}</span>
                </div>
                <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                  {prospect.school} &middot; {prospect.state} &middot; Class of {prospect.graduationYear}
                </p>
                <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                  {prospect.height} &middot; {prospect.weight} lbs
                </p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-sm text-gray-500 dark:text-gray-400">Composite Score</p>
              <p className={`text-3xl font-bold ${prospect.compositeScore >= 95 ? "text-emerald-600" : prospect.compositeScore >= 85 ? "text-indigo-600" : "text-gray-600"}`}>
                {prospect.compositeScore.toFixed(1)}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-3">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-8">
            {/* AI Summary */}
            <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-950">
              <div className="flex items-center gap-2">
                <svg className="h-5 w-5 text-indigo-500" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.455 2.456L21.75 6l-1.036.259a3.375 3.375 0 00-2.455 2.456zM16.894 20.567L16.5 21.75l-.394-1.183a2.25 2.25 0 00-1.423-1.423L13.5 18.75l1.183-.394a2.25 2.25 0 001.423-1.423l.394-1.183.394 1.183a2.25 2.25 0 001.423 1.423l1.183.394-1.183.394a2.25 2.25 0 00-1.423 1.423z" />
                </svg>
                <h3 className="text-base font-semibold text-gray-900 dark:text-white">AI-Generated Scouting Summary</h3>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-gray-600 dark:text-gray-400">{prospect.aiSummary}</p>
            </div>

            {/* Strengths & Weaknesses */}
            <div className="grid gap-6 sm:grid-cols-2">
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 dark:border-emerald-900 dark:bg-emerald-950/30">
                <h3 className="flex items-center gap-2 text-sm font-bold text-emerald-800 dark:text-emerald-300">
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  Strengths
                </h3>
                <ul className="mt-3 space-y-2">
                  {prospect.strengths.map((s, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-emerald-700 dark:text-emerald-400">
                      <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />{s}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-2xl border border-red-200 bg-red-50 p-6 dark:border-red-900 dark:bg-red-950/30">
                <h3 className="flex items-center gap-2 text-sm font-bold text-red-800 dark:text-red-300">
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
                  </svg>
                  Areas for Improvement
                </h3>
                <ul className="mt-3 space-y-2">
                  {prospect.weaknesses.map((w, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-red-700 dark:text-red-400">
                      <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-red-500" />{w}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Comparison chart */}
            <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-950">
              <h3 className="text-base font-semibold text-gray-900 dark:text-white">Prospect vs. Position Average</h3>
              <div className="mt-4 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={compData} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-gray-200 dark:stroke-gray-800" />
                    <XAxis dataKey="name" tick={{ fontSize: 12 }} className="text-gray-400" />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} className="text-gray-400" />
                    <Tooltip contentStyle={{ borderRadius: "8px", border: "1px solid #e5e7eb", fontSize: "13px" }} />
                    <Bar dataKey="prospect" name={prospect.name} fill="#6366f1" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="avg" name="Position Avg" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Stats */}
            <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-950">
              <h3 className="text-base font-semibold text-gray-900 dark:text-white">Key Stats</h3>
              <div className="mt-4 space-y-2">
                {prospect.stats.map((stat) => (
                  <div key={stat.label} className="flex items-center justify-between rounded-lg bg-gray-50 px-4 py-2.5 dark:bg-gray-900">
                    <span className="text-xs text-gray-500 dark:text-gray-400">{stat.label}</span>
                    <span className="text-sm font-bold text-gray-900 dark:text-white">{stat.value}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Comparable Players */}
            <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-950">
              <h3 className="text-base font-semibold text-gray-900 dark:text-white">Comparable To</h3>
              <div className="mt-4 space-y-2">
                {prospect.comparablePlayers.map((player) => (
                  <div key={player} className="flex items-center gap-3 rounded-lg bg-indigo-50 px-4 py-3 dark:bg-indigo-950/50">
                    <svg className="h-4 w-4 text-indigo-500" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
                    </svg>
                    <span className="text-sm font-medium text-indigo-700 dark:text-indigo-300">{player}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Video Highlights */}
            <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-950">
              <h3 className="text-base font-semibold text-gray-900 dark:text-white">Video Highlights</h3>
              <div className="mt-4 space-y-2">
                {prospect.videoHighlights.map((video) => (
                  <a key={video.title} href={video.url} className="flex items-center gap-3 rounded-lg bg-gray-50 px-4 py-3 text-sm transition-colors hover:bg-gray-100 dark:bg-gray-900 dark:hover:bg-gray-800">
                    <svg className="h-5 w-5 shrink-0 text-indigo-500" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M8 5v14l11-7z" />
                    </svg>
                    <span className="text-gray-700 dark:text-gray-300">{video.title}</span>
                  </a>
                ))}
              </div>
            </div>

            {/* Quick Info */}
            <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-950">
              <h3 className="text-base font-semibold text-gray-900 dark:text-white">Profile Info</h3>
              <div className="mt-4 space-y-3 text-sm">
                <div className="flex justify-between"><span className="text-gray-500 dark:text-gray-400">Rank</span><span className="font-medium text-gray-900 dark:text-white">#{prospect.rank}</span></div>
                <div className="flex justify-between"><span className="text-gray-500 dark:text-gray-400">Position</span><span className="font-medium text-gray-900 dark:text-white">{prospect.position}</span></div>
                <div className="flex justify-between"><span className="text-gray-500 dark:text-gray-400">Height / Weight</span><span className="font-medium text-gray-900 dark:text-white">{prospect.height} / {prospect.weight} lbs</span></div>
                <div className="flex justify-between"><span className="text-gray-500 dark:text-gray-400">School</span><span className="font-medium text-gray-900 dark:text-white">{prospect.school}</span></div>
                <div className="flex justify-between"><span className="text-gray-500 dark:text-gray-400">State</span><span className="font-medium text-gray-900 dark:text-white">{prospect.state}</span></div>
                <div className="flex justify-between"><span className="text-gray-500 dark:text-gray-400">Grad Year</span><span className="font-medium text-gray-900 dark:text-white">{prospect.graduationYear}</span></div>
                <div className="flex justify-between"><span className="text-gray-500 dark:text-gray-400">Star Rating</span><span className="text-amber-500 text-sm tracking-wider">{starDisplay(prospect.starRating)}</span></div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}