export default function Hero() {
  return (
    <section className="relative overflow-hidden pt-28 pb-20 sm:pt-36 sm:pb-28">
      {/* Background gradient */}
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-indigo-100 via-white to-transparent dark:from-indigo-950 dark:via-gray-950 dark:to-transparent" />

      {/* Decorative elements */}
      <div className="absolute top-20 right-0 -z-10 h-72 w-72 translate-x-1/2 rounded-full bg-indigo-400/10 blur-3xl dark:bg-indigo-600/10" />
      <div className="absolute bottom-0 left-0 -z-10 h-64 w-64 -translate-x-1/3 rounded-full bg-cyan-400/10 blur-3xl dark:bg-cyan-600/10" />

      <div className="mx-auto max-w-7xl px-6">
        <div className="mx-auto max-w-3xl text-center">
          {/* Badge */}
          <div className="mb-6 inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950 dark:text-indigo-300">
            <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
            AI-Powered Sports Intelligence
          </div>

          {/* Headline */}
          <h1 className="text-4xl font-bold tracking-tight text-gray-900 sm:text-5xl md:text-6xl dark:text-white">
            Pro-Level Insights for{" "}
            <span className="bg-gradient-to-r from-indigo-600 to-cyan-500 bg-clip-text text-transparent">
              Every Team
            </span>
          </h1>

          {/* Subheadline */}
          <p className="mt-6 text-lg leading-relaxed text-gray-600 sm:text-xl dark:text-gray-400">
            One platform that replaces an analytics staff, a video coordinator, and
            a recruiting department — at a fraction of the cost. Smaller teams,
            academies, and coaches get pro-level insights without the headcount.
          </p>

          {/* CTA buttons */}
          <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
            <a
              href="#products"
              className="rounded-xl bg-indigo-600 px-8 py-3.5 text-base font-semibold text-white shadow-lg shadow-indigo-600/25 transition-all hover:bg-indigo-700 hover:shadow-indigo-600/35"
            >
              Explore Products
            </a>
            <a
              href="#pricing"
              className="rounded-xl border border-gray-300 bg-white px-8 py-3.5 text-base font-semibold text-gray-700 transition-all hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300 dark:hover:bg-gray-800"
            >
              View Pricing
            </a>
          </div>

          {/* Social proof */}
          <p className="mt-8 text-sm text-gray-400 dark:text-gray-500">
            Built for colleges, academies, semi-pro clubs, high schools, and agents
          </p>
        </div>
      </div>
    </section>
  );
}