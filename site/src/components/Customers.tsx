const customerGroups = [
  {
    title: "Colleges, Academies & Semi-Pro Teams",
    subtitle: "Performance Dashboard",
    description:
      "Replace or augment your analytics staff with real-time injury risk scores, workload monitoring, and personalized training plans. Keep your roster healthy and optimize performance without hiring a data team.",
    highlight: "Best for the Athlete Performance Dashboard",
    icon: (
      <svg className="h-8 w-8" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M4.26 10.147a60.438 60.438 0 0 0-.491 6.347A48.62 48.62 0 0 1 12 20.904a48.62 48.62 0 0 1 8.232-4.41 60.46 60.46 0 0 0-.491-6.347m-15.482 0a50.636 50.636 0 0 0-2.658-.813A59.906 59.906 0 0 1 12 3.493a59.903 59.903 0 0 1 10.399 5.84c-.896.248-1.783.52-2.658.814m-15.482 0A50.717 50.717 0 0 1 12 13.489a50.702 50.702 0 0 1 7.74-3.342" />
      </svg>
    ),
  },
  {
    title: "High School & Club Coaches",
    subtitle: "Smart Video Scouting",
    description:
      "Stop spending hours breaking down film. Our computer vision tags events automatically — shots, passes, defensive actions — and generates scouting reports so you can focus on coaching, not clicking.",
    highlight: "Best for the Smart Video Scouting Assistant",
    icon: (
      <svg className="h-8 w-8" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3.375 19.5h17.25m-17.25 0a2.25 2.25 0 0 1-2.25-2.25M3.375 19.5h7.5M21 19.5a2.25 2.25 0 0 0 2.25-2.25M21 19.5h-7.5m0 0V4.5m0 0a2.25 2.25 0 0 0-2.25-2.25H9.75a2.25 2.25 0 0 0-2.25 2.25v15m4.5-15h3" />
      </svg>
    ),
  },
  {
    title: "Agents, Programs & Recruiting Fans",
    subtitle: "Recruitment Rankings",
    description:
      "Discover and rank prospects at scale. Our engine scrapes public stats and video, applies AI ranking algorithms, and produces written scouting summaries — so you never miss the next star.",
    highlight: "Best for the Recruitment Ranking Engine",
    icon: (
      <svg className="h-8 w-8" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 18L9 11.25l4.306 4.307a11.95 11.95 0 0 1 5.814-5.519l2.74-1.22m0 0l-5.94-2.28m5.94 2.28l-2.28 5.941" />
      </svg>
    ),
  },
];

export default function Customers() {
  return (
    <section id="customers" className="py-20 sm:py-28 bg-gray-50 dark:bg-gray-900/50">
      <div className="mx-auto max-w-7xl px-6">
        {/* Section header */}
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl dark:text-white">
            Built for the Teams That Need It Most
          </h2>
          <p className="mt-4 text-lg text-gray-600 dark:text-gray-400">
            From college programs to club coaches, Apex Pythia
            delivers pro-level insights at every level.
          </p>
        </div>

        {/* Cards */}
        <div className="mt-16 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {customerGroups.map((group) => (
            <div
              key={group.title}
              className="rounded-2xl border border-gray-200 bg-white p-8 shadow-sm transition-all hover:shadow-md dark:border-gray-800 dark:bg-gray-950"
            >
              <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400">
                {group.icon}
              </div>
              <h3 className="mt-6 text-lg font-bold text-gray-900 dark:text-white">
                {group.title}
              </h3>
              <p className="mt-1 text-sm font-medium text-indigo-600 dark:text-indigo-400">
                {group.subtitle}
              </p>
              <p className="mt-4 text-sm leading-relaxed text-gray-600 dark:text-gray-400">
                {group.description}
              </p>
              <div className="mt-6 rounded-lg bg-indigo-50 px-3 py-2 text-xs font-medium text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                {group.highlight}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}