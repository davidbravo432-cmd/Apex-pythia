const tiers = [
  {
    name: "Performance",
    subtitle: "Dashboard",
    price: "49",
    unit: "/seat / month",
    description: "For individual teams or analysts who need performance insights.",
    features: [
      "Injury risk scoring",
      "Workload recommendations",
      "Training plan generation",
      "Wearable & GPS integration",
      "1 seat included",
    ],
    cta: "Start Free Trial",
    popular: false,
    color: "indigo",
  },
  {
    name: "Scouting",
    subtitle: "Video Assistant",
    price: "79",
    unit: "/seat / month",
    description: "For coaches who want automated video breakdown and reports.",
    features: [
      "AI event tagging (shots, passes, defense)",
      "Auto-generated scouting reports",
      "Player & opponent analysis",
      "Searchable video library",
      "1 seat included",
    ],
    cta: "Start Free Trial",
    popular: false,
    color: "cyan",
  },
  {
    name: "Recruiting",
    subtitle: "Ranking Engine",
    price: "99",
    unit: "/seat / month",
    description: "For agents and programs who need prospect discovery at scale.",
    features: [
      "Automated prospect discovery",
      "AI-powered ranking",
      "AI-written scouting summaries",
      "Advanced search & filters",
      "1 seat included",
    ],
    cta: "Start Free Trial",
    popular: false,
    color: "emerald",
  },
  {
    name: "Pro Bundle",
    subtitle: "All Three Products",
    price: "199",
    unit: "/team / month",
    description:
      "The full platform. Everything you need — performance, video, and recruiting — for one flat team price.",
    features: [
      "All Performance Dashboard features",
      "All Video Scouting features",
      "All Ranking Engine features",
      "Unlimited seats",
      "Priority support",
      "White-label reports add-on available",
    ],
    cta: "Start Free Trial",
    popular: true,
    color: "purple",
  },
];

const colorMap: Record<
  string,
  { badge: string; border: string; ring: string; bg: string }
> = {
  indigo: {
    badge: "bg-indigo-100 text-indigo-700 dark:bg-indigo-900 dark:text-indigo-300",
    border: "border-indigo-200 dark:border-indigo-800",
    ring: "ring-indigo-500",
    bg: "bg-indigo-600 hover:bg-indigo-700",
  },
  cyan: {
    badge: "bg-cyan-100 text-cyan-700 dark:bg-cyan-900 dark:text-cyan-300",
    border: "border-cyan-200 dark:border-cyan-800",
    ring: "ring-cyan-500",
    bg: "bg-cyan-600 hover:bg-cyan-700",
  },
  emerald: {
    badge: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-300",
    border: "border-emerald-200 dark:border-emerald-800",
    ring: "ring-emerald-500",
    bg: "bg-emerald-600 hover:bg-emerald-700",
  },
  purple: {
    badge: "bg-purple-100 text-purple-700 dark:bg-purple-900 dark:text-purple-300",
    border: "border-purple-300 dark:border-purple-700",
    ring: "ring-purple-500",
    bg: "bg-purple-600 hover:bg-purple-700",
  },
};

export default function Pricing() {
  return (
    <section id="pricing" className="py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-6">
        {/* Section header */}
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl dark:text-white">
            Simple, Transparent Pricing
          </h2>
          <p className="mt-4 text-lg text-gray-600 dark:text-gray-400">
            Start with a free trial. No setup fees, no hidden costs. Scale up
            when you're ready.
          </p>
        </div>

        {/* Pricing cards */}
        <div className="mt-16 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {tiers.map((tier) => {
            const c = colorMap[tier.color];
            return (
              <div
                key={tier.name}
                className={`relative flex flex-col rounded-2xl border bg-white p-8 shadow-sm dark:bg-gray-950 ${
                  tier.popular
                    ? `border-purple-300 shadow-purple-200/30 ring-2 ${c.ring} dark:border-purple-700 dark:shadow-purple-900/20`
                    : "border-gray-200 dark:border-gray-800"
                }`}
              >
                {tier.popular && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                    <span className="rounded-full bg-purple-600 px-3 py-1 text-xs font-semibold text-white shadow-sm">
                      Most Popular
                    </span>
                  </div>
                )}

                {/* Name */}
                <div className="mb-1 flex items-baseline gap-1.5">
                  <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                    {tier.name}
                  </h3>
                  <span className={`text-xs font-medium ${c.badge} rounded-full px-2 py-0.5`}>
                    {tier.subtitle}
                  </span>
                </div>

                {/* Price */}
                <div className="mt-4 flex items-baseline gap-0.5">
                  <span className="text-4xl font-bold tracking-tight text-gray-900 dark:text-white">
                    ${tier.price}
                  </span>
                  <span className="text-sm text-gray-500 dark:text-gray-400">
                    {tier.unit}
                  </span>
                </div>

                <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
                  {tier.description}
                </p>

                {/* Features */}
                <ul className="mt-6 flex-1 space-y-3">
                  {tier.features.map((feature) => (
                    <li
                      key={feature}
                      className="flex items-start gap-2 text-sm text-gray-600 dark:text-gray-400"
                    >
                      <svg
                        className="mt-0.5 h-4 w-4 shrink-0 text-green-500"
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

                {/* CTA */}
                <a
                  href="#cta"
                  className={`mt-8 block rounded-xl px-6 py-3 text-center text-sm font-semibold text-white shadow-sm transition-all ${c.bg} focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${c.ring}`}
                >
                  {tier.cta}
                </a>
              </div>
            );
          })}
        </div>

        {/* Add-on note */}
        <div className="mt-12 text-center">
          <p className="text-sm text-gray-500 dark:text-gray-400">
            <span className="font-medium text-gray-700 dark:text-gray-300">Add-on:</span>{" "}
            White-label reports for agencies and agents.{" "}
            <a href="#cta" className="text-indigo-600 underline hover:text-indigo-700 dark:text-indigo-400">
              Contact us
            </a>{" "}
            for pricing.
          </p>
        </div>
      </div>
    </section>
  );
}