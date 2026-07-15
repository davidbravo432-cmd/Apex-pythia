const products = [
  {
    title: "Athlete Performance Dashboard",
    tagline: "Injury prevention & workload optimization",
    description:
      "Combines wearables, GPS, and box-score data to deliver injury-risk scores, workload recommendations, and personalized training plans. Keep your athletes healthy and performing at their peak.",
    features: [
      "Real-time injury risk scoring",
      "Workload & recovery recommendations",
      "Personalized training plans",
      "Wearable & GPS data integration",
    ],
    href: "#",
    icon: (
      <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M15.362 5.214A8.252 8.252 0 0112 21 8.25 8.25 0 016.038 7.048 8.287 8.287 0 009 9.6a8.983 8.983 0 013.361-6.867 8.21 8.21 0 003 2.48z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 18a3.75 3.75 0 00.495-7.467 5.99 5.99 0 00-1.925 3.546 5.974 5.974 0 01-2.133-1A3.75 3.75 0 0012 18z" />
      </svg>
    ),
    color: "indigo",
  },
  {
    title: "Smart Video Scouting Assistant",
    tagline: "Auto-tag game film in seconds",
    description:
      "Computer vision automatically tags events in game film — shots, passes, defensive actions — and generates player and opponent scouting reports. No more manual film breakdown.",
    features: [
      "AI-powered event detection",
      "Auto-generated scouting reports",
      "Player & opponent analysis",
      "Searchable video library",
    ],
    href: "#",
    icon: (
      <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 9.776c.112-.017.227-.026.344-.026h15.812c.117 0 .232.009.344.026m-16.5 0a2.25 2.25 0 00-1.883 2.542l.857 6a2.25 2.25 0 002.227 1.932H19.05a2.25 2.25 0 002.227-1.932l.857-6a2.25 2.25 0 00-1.883-2.542m-16.5 0V6A2.25 2.25 0 016 3.75h3.879a1.5 1.5 0 011.06.44l2.122 2.12a1.5 1.5 0 001.06.44H18A2.25 2.25 0 0120.25 9v.776" />
      </svg>
    ),
    color: "cyan",
  },
  {
    title: "Recruitment Ranking Engine",
    tagline: "Discover & rank prospects at scale",
    description:
      "Scrapes public stats and video for youth and college players, ranks prospects with AI, and produces pro-level written scouting summaries. Never miss a hidden gem again.",
    features: [
      "Automated prospect discovery",
      "AI-powered ranking algorithms",
      "AI-written scouting summaries",
      "Advanced search & filters",
    ],
    href: "#",
    icon: (
      <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 3v11.25A2.25 2.25 0 006 16.5h2.25M3.75 3h-1.5m1.5 0h16.5m0 0h1.5m-1.5 0v11.25A2.25 2.25 0 0118 16.5h-2.25m-7.5 0h7.5m-7.5 0l-1 3m8.5-3l1 3m0 0l.5 1.5m-.5-1.5h-9.5m0 0l-.5 1.5m.75-9l3-3 2.148 2.148A12.061 12.061 0 0116.5 7.605" />
      </svg>
    ),
    color: "emerald",
  },
];

const colorMap: Record<string, { bg: string; text: string; border: string; glow: string }> = {
  indigo: {
    bg: "bg-indigo-50 dark:bg-indigo-950/50",
    text: "text-indigo-600 dark:text-indigo-400",
    border: "border-indigo-200 dark:border-indigo-800",
    glow: "group-hover:shadow-indigo-500/10",
  },
  cyan: {
    bg: "bg-cyan-50 dark:bg-cyan-950/50",
    text: "text-cyan-600 dark:text-cyan-400",
    border: "border-cyan-200 dark:border-cyan-800",
    glow: "group-hover:shadow-cyan-500/10",
  },
  emerald: {
    bg: "bg-emerald-50 dark:bg-emerald-950/50",
    text: "text-emerald-600 dark:text-emerald-400",
    border: "border-emerald-200 dark:border-emerald-800",
    glow: "group-hover:shadow-emerald-500/10",
  },
};

export default function Products() {
  return (
    <section id="products" className="py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-6">
        {/* Section header */}
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl dark:text-white">
            Three Products. One Platform.
          </h2>
          <p className="mt-4 text-lg text-gray-600 dark:text-gray-400">
            Everything you need to train, scout, and recruit — integrated into a
            single, affordable subscription.
          </p>
        </div>

        {/* Product cards */}
        <div className="mt-16 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((product) => {
            const c = colorMap[product.color];
            return (
              <div
                key={product.title}
                className={`group relative flex flex-col rounded-2xl border ${c.border} ${c.bg} p-8 shadow-sm transition-all hover:shadow-md ${c.glow}`}
              >
                {/* Icon */}
                <div
                  className={`mb-5 flex h-12 w-12 items-center justify-center rounded-xl ${c.bg} ${c.text}`}
                >
                  {product.icon}
                </div>

                {/* Title & tagline */}
                <h3 className="text-xl font-bold text-gray-900 dark:text-white">
                  {product.title}
                </h3>
                <p className={`mt-1 text-sm font-medium ${c.text}`}>
                  {product.tagline}
                </p>

                {/* Description */}
                <p className="mt-4 flex-1 text-sm leading-relaxed text-gray-600 dark:text-gray-400">
                  {product.description}
                </p>

                {/* Features */}
                <ul className="mt-6 space-y-2.5">
                  {product.features.map((feature) => (
                    <li
                      key={feature}
                      className="flex items-start gap-2 text-sm text-gray-600 dark:text-gray-400"
                    >
                      <svg
                        className={`mt-0.5 h-4 w-4 shrink-0 ${c.text}`}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2}
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M4.5 12.75l6 6 9-13.5"
                        />
                      </svg>
                      {feature}
                    </li>
                  ))}
                </ul>

                {/* Link */}
                <a
                  href={product.href}
                  className={`mt-8 inline-flex items-center gap-1.5 text-sm font-semibold ${c.text} transition-opacity hover:opacity-80`}
                >
                  Learn more
                  <svg
                    className="h-4 w-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3"
                    />
                  </svg>
                </a>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}