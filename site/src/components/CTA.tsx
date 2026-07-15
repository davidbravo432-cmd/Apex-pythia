export default function CTA() {
  return (
    <section id="cta" className="py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-6">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 to-indigo-800 px-8 py-16 text-center shadow-xl sm:px-16 sm:py-24">
          {/* Decorative elements */}
          <div className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-white/5 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -left-24 h-64 w-64 rounded-full bg-white/5 blur-3xl" />

          <div className="relative">
            <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Ready to Get Started?
            </h2>
            <p className="mx-auto mt-4 max-w-lg text-lg text-indigo-100">
              Try any product free for 14 days. No credit card required. Cancel
              anytime.
            </p>

            <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
              <a
                href="#"
                className="inline-flex items-center gap-2 rounded-xl bg-white px-8 py-3.5 text-base font-semibold text-indigo-700 shadow-lg transition-all hover:bg-indigo-50"
              >
                Start Free Trial
                <svg
                  className="h-5 w-5"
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
              <a
                href="mailto:apex-pythia-bd71724e@ctomail.io"
                className="inline-flex items-center gap-2 rounded-xl border border-indigo-400 px-8 py-3.5 text-base font-semibold text-white transition-all hover:bg-indigo-500/30"
              >
                Contact Sales
              </a>
            </div>

            <p className="mt-6 text-sm text-indigo-200">
              Questions? Email{" "}
              <a
                href="mailto:apex-pythia-bd71724e@ctomail.io"
                className="font-medium text-white underline"
              >
                apex-pythia-bd71724e@ctomail.io
              </a>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}