import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import { getProspects, getFilterOptions, POSITIONS, STATES, SCHOOLS, GRAD_YEARS } from "~/lib/recruiting-data";
import type { Prospect } from "~/lib/recruiting-data";

export const Route = createFileRoute("/recruiting/")({
  loader: async () => {
    const [prospects, filters] = await Promise.all([getProspects(), getFilterOptions()]);
    return { prospects, filters };
  },
  component: RecruitingHome,
});

type SortKey = "rank" | "compositeScore" | "name" | "graduationYear" | "starRating" | "position";

function RecruitingHome() {
  const { prospects } = Route.useLoaderData();
  const [search, setSearch] = useState("");
  const [positionFilter, setPositionFilter] = useState("all");
  const [stateFilter, setStateFilter] = useState("all");
  const [schoolFilter, setSchoolFilter] = useState("all");
  const [yearFilter, setYearFilter] = useState(0);
  const [sortKey, setSortKey] = useState<SortKey>("rank");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir(sortDir === "asc" ? "desc" : "asc");
    else { setSortKey(key); setSortDir(key === "compositeScore" ? "desc" : "asc"); }
  };

  const filtered = useMemo(() => {
    return prospects
      .filter((p) => search === "" || p.name.toLowerCase().includes(search.toLowerCase()) || p.school.toLowerCase().includes(search.toLowerCase()))
      .filter((p) => positionFilter === "all" || p.position === positionFilter)
      .filter((p) => stateFilter === "all" || p.state === stateFilter)
      .filter((p) => schoolFilter === "all" || p.school === schoolFilter)
      .filter((p) => yearFilter === 0 || p.graduationYear === yearFilter)
      .sort((a, b) => {
        let cmp = 0;
        if (sortKey === "rank") cmp = a.rank - b.rank;
        else if (sortKey === "compositeScore") cmp = a.compositeScore - b.compositeScore;
        else if (sortKey === "name") cmp = a.name.localeCompare(b.name);
        else if (sortKey === "graduationYear") cmp = a.graduationYear - b.graduationYear;
        else if (sortKey === "starRating") cmp = a.starRating - b.starRating;
        else if (sortKey === "position") cmp = a.position.localeCompare(b.position);
        return sortDir === "asc" ? cmp : -cmp;
      });
  }, [prospects, search, positionFilter, stateFilter, schoolFilter, yearFilter, sortKey, sortDir]);

  const SortIcon = ({ col }: { col: SortKey }) => {
    if (sortKey !== col) return <span className="ml-1 text-gray-300">&#8597;</span>;
    return <span className="ml-1 text-indigo-600">{sortDir === "asc" ? "&#8593;" : "&#8595;"}</span>;
  };

  const starDisplay = (rating: number) => {
    const stars = "\u2605".repeat(rating) + "\u2606".repeat(5 - rating);
    return <span className="text-amber-500 text-sm tracking-wider">{stars}</span>;
  };

  const SortHeader = ({ col, label, className = "" }: { col: SortKey; label: string; className?: string }) => (
    <button onClick={() => handleSort(col)} className={`flex items-center text-xs font-semibold uppercase tracking-wider transition-colors hover:text-indigo-600 ${className}`}>
      {label}
      <SortIcon col={col} />
    </button>
  );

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
            <h1 className="text-lg font-bold text-gray-900 dark:text-white">Recruiting Rankings</h1>
          </div>
          <span className="text-xs text-gray-400">{prospects.length} prospects</span>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-8">
        {/* Search & Filters */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Search */}
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <svg className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
            </svg>
            <input
              type="text" placeholder="Search name or school..."
              value={search} onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-xl border border-gray-200 bg-white py-2.5 pl-10 pr-4 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-gray-800 dark:bg-gray-950 dark:text-white"
            />
          </div>
          <select value={positionFilter} onChange={(e) => setPositionFilter(e.target.value)} className="rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm dark:border-gray-800 dark:bg-gray-950 dark:text-white">
            <option value="all">All Positions</option>
            {POSITIONS.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
          <select value={stateFilter} onChange={(e) => setStateFilter(e.target.value)} className="rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm dark:border-gray-800 dark:bg-gray-950 dark:text-white">
            <option value="all">All States</option>
            {STATES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select value={schoolFilter} onChange={(e) => setSchoolFilter(e.target.value)} className="rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm max-w-[180px] dark:border-gray-800 dark:bg-gray-950 dark:text-white">
            <option value="all">All Schools</option>
            {SCHOOLS.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select value={yearFilter} onChange={(e) => setYearFilter(Number(e.target.value))} className="rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm dark:border-gray-800 dark:bg-gray-950 dark:text-white">
            <option value={0}>All Years</option>
            {GRAD_YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
          <button onClick={() => { setSearch(""); setPositionFilter("all"); setStateFilter("all"); setSchoolFilter("all"); setYearFilter(0); setSortKey("rank"); setSortDir("asc"); }}
            className="rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-xs font-medium text-gray-600 hover:bg-gray-50 dark:border-gray-800 dark:bg-gray-950 dark:text-gray-400">
            Clear
          </button>
        </div>

        {/* Results count */}
        <p className="mt-4 text-xs text-gray-500 dark:text-gray-400">
          Showing {filtered.length} of {prospects.length} prospects
        </p>

        {/* Table */}
        <div className="mt-4 overflow-x-auto rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-950">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50 dark:border-gray-800 dark:bg-gray-900">
                <th className="px-4 py-3 text-left"><SortHeader col="rank" label="Rank" /></th>
                <th className="px-4 py-3 text-left"><SortHeader col="name" label="Name" /></th>
                <th className="px-4 py-3 text-left"><SortHeader col="position" label="Pos" /></th>
                <th className="px-4 py-3 text-left"><span className="text-xs font-semibold uppercase tracking-wider">School</span></th>
                <th className="px-4 py-3 text-left"><span className="text-xs font-semibold uppercase tracking-wider">State</span></th>
                <th className="px-4 py-3 text-left"><SortHeader col="graduationYear" label="Year" /></th>
                <th className="px-4 py-3 text-left"><SortHeader col="starRating" label="Rating" /></th>
                <th className="px-4 py-3 text-right"><SortHeader col="compositeScore" label="Score" /></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {filtered.map((prospect) => (
                <tr key={prospect.id} className="transition-colors hover:bg-indigo-50/50 dark:hover:bg-indigo-950/20">
                  <td className="px-4 py-3">
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700 dark:bg-indigo-900 dark:text-indigo-300">
                      {prospect.rank}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <Link to="/recruiting/prospect/$id" params={{ id: String(prospect.id) }} className="font-semibold text-gray-900 hover:text-indigo-600 dark:text-white dark:hover:text-indigo-400">
                      {prospect.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-700 dark:bg-gray-800 dark:text-gray-300">
                      {prospect.position}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-gray-600 dark:text-gray-400">{prospect.school}</td>
                  <td className="px-4 py-3 text-xs text-gray-500 dark:text-gray-500">{prospect.state}</td>
                  <td className="px-4 py-3 text-xs text-gray-600 dark:text-gray-400">{prospect.graduationYear}</td>
                  <td className="px-4 py-3">{starDisplay(prospect.starRating)}</td>
                  <td className="px-4 py-3 text-right">
                    <span className={`font-bold text-sm ${prospect.compositeScore >= 95 ? "text-emerald-600" : prospect.compositeScore >= 85 ? "text-indigo-600" : "text-gray-600"}`}>
                      {prospect.compositeScore.toFixed(1)}
                    </span>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={8} className="px-4 py-12 text-center text-sm text-gray-500 dark:text-gray-400">No prospects match your filters.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}