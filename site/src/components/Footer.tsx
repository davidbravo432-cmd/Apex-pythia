export default function Footer() {
  return (
    <footer className="border-t border-gray-200 bg-gray-50 dark:border-gray-800 dark:bg-gray-950">
      <div className="mx-auto max-w-7xl px-6 py-12">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {/* Brand */}
          <div className="sm:col-span-2 lg:col-span-1">
            <a href="/" className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-xs font-bold text-white">
                A
              </div>
              <span className="text-base font-bold tracking-tight text-gray-900 dark:text-white">
                Apex<span className="text-indigo-600">Pythia</span>
              </span>
            </a>
            <p className="mt-3 text-sm text-gray-500 dark:text-gray-400">
              Pro-level sports intelligence for every team. One platform for
              performance, scouting, and recruiting.
            </p>
          </div>

          {/* Products */}
          <div>
            <h4 className="text-sm font-semibold text-gray-900 dark:text-white">
              Products
            </h4>
            <ul className="mt-4 space-y-3">
              <li>
                <a
                  href="#products"
                  className="text-sm text-gray-500 transition-colors hover:text-indigo-600 dark:text-gray-400 dark:hover:text-indigo-400"
                >
                  Performance Dashboard
                </a>
              </li>
              <li>
                <a
                  href="#products"
                  className="text-sm text-gray-500 transition-colors hover:text-indigo-600 dark:text-gray-400 dark:hover:text-indigo-400"
                >
                  Video Scouting Assistant
                </a>
              </li>
              <li>
                <a
                  href="#products"
                  className="text-sm text-gray-500 transition-colors hover:text-indigo-600 dark:text-gray-400 dark:hover:text-indigo-400"
                >
                  Recruitment Ranking Engine
                </a>
              </li>
            </ul>
          </div>

          {/* Company */}
          <div>
            <h4 className="text-sm font-semibold text-gray-900 dark:text-white">
              Company
            </h4>
            <ul className="mt-4 space-y-3">
              <li>
                <a
                  href="#pricing"
                  className="text-sm text-gray-500 transition-colors hover:text-indigo-600 dark:text-gray-400 dark:hover:text-indigo-400"
                >
                  Pricing
                </a>
              </li>
              <li>
                <a
                  href="#cta"
                  className="text-sm text-gray-500 transition-colors hover:text-indigo-600 dark:text-gray-400 dark:hover:text-indigo-400"
                >
                  Contact
                </a>
              </li>
              <li>
                <a
                  href="#"
                  className="text-sm text-gray-500 transition-colors hover:text-indigo-600 dark:text-gray-400 dark:hover:text-indigo-400"
                >
                  Privacy Policy
                </a>
              </li>
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h4 className="text-sm font-semibold text-gray-900 dark:text-white">
              Contact
            </h4>
            <ul className="mt-4 space-y-3">
              <li className="text-sm text-gray-500 dark:text-gray-400">
                <a
                  href="mailto:apex-pythia-bd71724e@ctomail.io"
                  className="transition-colors hover:text-indigo-600 dark:hover:text-indigo-400"
                >
                  apex-pythia-bd71724e@ctomail.io
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-12 border-t border-gray-200 pt-6 dark:border-gray-800">
          <p className="text-center text-xs text-gray-400 dark:text-gray-600">
            &copy; {new Date().getFullYear()} Apex Pythia. All
            rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}