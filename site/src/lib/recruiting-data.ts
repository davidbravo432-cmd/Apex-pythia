/**
 * Recruitment Ranking Engine data layer — AI-enriched, DB-backed with mock fallback.
 */

import { createServerFn } from "@tanstack/react-start";
import { sql } from "~/db";
import { rankProspects } from "~/lib/ai-api";

export interface Prospect {
  id: number;
  rank: number;
  name: string;
  position: string;
  school: string;
  state: string;
  graduationYear: number;
  starRating: 1 | 2 | 3 | 4 | 5;
  compositeScore: number;
  height: string;
  weight: number;
  stats: { label: string; value: string }[];
  aiSummary: string;
  strengths: string[];
  weaknesses: string[];
  comparablePlayers: string[];
  videoHighlights: { title: string; url: string }[];
}

const MOCK_PROSPECTS: Prospect[] = [
  { id: 1, rank: 1, name: "Elijah Williams", position: "QB", school: "St. Thomas Academy", state: "FL", graduationYear: 2027, starRating: 5, compositeScore: 98.7, height: "6'4\"", weight: 215, stats: [{ label: "Pass Yards", value: "3,847" }, { label: "TDs", value: "42" }], aiSummary: "Elite dual-threat quarterback with a cannon arm.", strengths: ["Arm strength", "Mobility"], weaknesses: ["Holds ball too long"], comparablePlayers: ["Kyler Murray"], videoHighlights: [{ title: "Junior Season", url: "#" }] },
  { id: 2, rank: 2, name: "Darius Thompson", position: "DE", school: "Westlake Prep", state: "TX", graduationYear: 2027, starRating: 5, compositeScore: 97.2, height: "6'5\"", weight: 255, stats: [{ label: "Sacks", value: "14.5" }, { label: "TFLs", value: "22" }], aiSummary: "Prototypical edge rusher with elite length.", strengths: ["Explosive first step", "Pass rush moves"], weaknesses: ["Double teams"], comparablePlayers: ["Myles Garrett"], videoHighlights: [{ title: "Senior Season", url: "#" }] },
  { id: 3, rank: 3, name: "Jayden Foster", position: "WR", school: "Lincoln High", state: "CA", graduationYear: 2027, starRating: 5, compositeScore: 96.8, height: "6'2\"", weight: 195, stats: [{ label: "Receiving Yards", value: "1,624" }, { label: "TDs", value: "18" }], aiSummary: "Explosive deep threat with elite speed.", strengths: ["Elite speed", "Route-running"], weaknesses: ["Upper body strength"], comparablePlayers: ["Ja'Marr Chase"], videoHighlights: [{ title: "Junior Season", url: "#" }] },
  { id: 4, rank: 4, name: "Marcus Allen", position: "LB", school: "Bishop Montgomery", state: "GA", graduationYear: 2027, starRating: 5, compositeScore: 95.9, height: "6'3\"", weight: 230, stats: [{ label: "Tackles", value: "112" }, { label: "INTs", value: "3" }], aiSummary: "Modern hybrid linebacker with coverage skills.", strengths: ["Coverage ability", "Football IQ"], weaknesses: ["Over-aggressive"], comparablePlayers: ["Roquan Smith"], videoHighlights: [{ title: "Senior Season", url: "#" }] },
  { id: 5, rank: 5, name: "Cameron Davis", position: "OT", school: "North Shore", state: "TX", graduationYear: 2027, starRating: 5, compositeScore: 94.8, height: "6'7\"", weight: 305, stats: [{ label: "Sacks Allowed", value: "1" }, { label: "Pancake Blocks", value: "42" }], aiSummary: "Massive, athletic offensive tackle.", strengths: ["Prototypical size", "Quick feet"], weaknesses: ["Pad level"], comparablePlayers: ["Trent Williams"], videoHighlights: [{ title: "OL Camp", url: "#" }] },
  { id: 6, rank: 6, name: "Tyler Johnson", position: "CB", school: "DeMatha Catholic", state: "MD", graduationYear: 2027, starRating: 4, compositeScore: 93.2, height: "6'0\"", weight: 185, stats: [{ label: "INTs", value: "7" }, { label: "Passes Defended", value: "14" }], aiSummary: "Ball-hawking cornerback with excellent instincts.", strengths: ["Ball skills", "Recovery speed"], weaknesses: ["Grabby downfield"], comparablePlayers: ["Patrick Surtain II"], videoHighlights: [{ title: "Junior Season", url: "#" }] },
  { id: 7, rank: 7, name: "Ryan Martinez", position: "RB", school: "Mater Dei", state: "CA", graduationYear: 2027, starRating: 4, compositeScore: 92.1, height: "5'11\"", weight: 205, stats: [{ label: "Rush Yards", value: "2,145" }, { label: "Yards/Carry", value: "6.8" }], aiSummary: "Three-down running back with elite vision.", strengths: ["Vision", "Receiving"], weaknesses: ["Long speed"], comparablePlayers: ["Josh Jacobs"], videoHighlights: [{ title: "Senior Season", url: "#" }] },
  { id: 8, rank: 8, name: "Aiden Cooper", position: "S", school: "IMG Academy", state: "FL", graduationYear: 2028, starRating: 4, compositeScore: 90.5, height: "6'1\"", weight: 200, stats: [{ label: "Tackles", value: "78" }, { label: "INTs", value: "5" }], aiSummary: "Versatile safety who can play multiple positions.", strengths: ["Versatility", "Ball tracking"], weaknesses: ["Filling out physically"], comparablePlayers: ["Derwin James"], videoHighlights: [{ title: "Sophomore", url: "#" }] },
  { id: 9, rank: 9, name: "Brandon Kim", position: "DT", school: "Punahou School", state: "HI", graduationYear: 2027, starRating: 4, compositeScore: 89.8, height: "6'3\"", weight: 295, stats: [{ label: "Tackles", value: "54" }, { label: "Sacks", value: "8" }], aiSummary: "Powerful interior defensive lineman.", strengths: ["First-step quickness", "Hand usage"], weaknesses: ["Height", "Conditioning"], comparablePlayers: ["Aaron Donald (style)"], videoHighlights: [{ title: "Junior Season", url: "#" }] },
  { id: 10, rank: 10, name: "Sophia Patel", position: "K", school: "Southlake Carroll", state: "TX", graduationYear: 2027, starRating: 4, compositeScore: 88.4, height: "5'10\"", weight: 170, stats: [{ label: "FG Made", value: "22/25" }, { label: "Long", value: "56" }], aiSummary: "Elite kicking prospect with 56-yard range.", strengths: ["Leg strength", "Accuracy"], weaknesses: ["Cold weather"], comparablePlayers: ["Justin Tucker"], videoHighlights: [{ title: "Kicking Camp", url: "#" }] },
  { id: 11, rank: 11, name: "Jordan Blake", position: "TE", school: "Gonzaga Prep", state: "WA", graduationYear: 2027, starRating: 4, compositeScore: 87.2, height: "6'5\"", weight: 240, stats: [{ label: "Receptions", value: "48" }, { label: "Yards", value: "685" }], aiSummary: "Modern move tight end with receiving ability.", strengths: ["Seam-stretching", "Red-zone target"], weaknesses: ["Blocking technique"], comparablePlayers: ["George Kittle"], videoHighlights: [{ title: "Junior Season", url: "#" }] },
  { id: 12, rank: 12, name: "Isaiah Green", position: "QB", school: "Central High", state: "PA", graduationYear: 2028, starRating: 4, compositeScore: 86.1, height: "6'2\"", weight: 205, stats: [{ label: "Pass Yards", value: "2,891" }, { label: "TDs", value: "31" }], aiSummary: "Rising junior quarterback with excellent arm talent.", strengths: ["Arm talent", "Anticipation"], weaknesses: ["Deep ball consistency"], comparablePlayers: ["CJ Stroud"], videoHighlights: [{ title: "Sophomore", url: "#" }] },
];

export const POSITIONS = Array.from(new Set(MOCK_PROSPECTS.map((p) => p.position))).sort();
export const STATES = Array.from(new Set(MOCK_PROSPECTS.map((p) => p.state))).sort();
export const SCHOOLS = Array.from(new Set(MOCK_PROSPECTS.map((p) => p.school))).sort();
export const GRAD_YEARS = Array.from(new Set(MOCK_PROSPECTS.map((p) => p.graduationYear))).sort();

export const getProspects = createServerFn({ method: "GET" }).handler(async () => {
  // ── Try AI ranking engine ──
  try {
    const aiResult = await rankProspects({ sport: "football", limit: 50 });
    if (aiResult && aiResult.rankings.length > 0) {
      return aiResult.rankings.map((p, i) => ({
        id: p.id,
        rank: p.rank || i + 1,
        name: p.name,
        position: p.position,
        school: p.school,
        state: p.state,
        graduationYear: p.graduationYear,
        starRating: p.starRating as 1 | 2 | 3 | 4 | 5,
        compositeScore: p.compositeScore,
        height: p.height,
        weight: p.weight,
        stats: [] as { label: string; value: string }[],
        aiSummary: `AI-generated ranking: ${p.name} (#${p.rank}) — ${p.compositeScore.toFixed(0)} composite score. ${p.starRating}★ ${p.position} from ${p.school}.`,
        strengths: [] as string[],
        weaknesses: [] as string[],
        comparablePlayers: [] as string[],
        videoHighlights: [] as { title: string; url: string }[],
      }));
    }
  } catch { /* fall through to DB */ }

  // ── Try DB ──
  try {
    const rows = await sql`SELECT name, position, school, graduation_year, ranking, rating, scouting_summary
      FROM recruitment_rankings ORDER BY ranking ASC`;
    if (rows.length > 0) {
      return rows.map((r: any, i: number) => ({
        id: i + 1, rank: r.ranking || i + 1, name: r.name, position: r.position, school: r.school, state: "US", graduationYear: r.graduation_year || 2027, starRating: ((r.rating || 85) >= 95 ? 5 : (r.rating || 85) >= 85 ? 4 : 3) as 1|2|3|4|5, compositeScore: r.rating || 85, height: "6'0\"", weight: 200, stats: [], aiSummary: r.scouting_summary || "", strengths: [], weaknesses: [], comparablePlayers: [], videoHighlights: []
      }));
    }
    return MOCK_PROSPECTS;
  } catch { return MOCK_PROSPECTS; }
});

export const getProspectById = createServerFn({ method: "GET" }).handler(async ({ data }: { data: { id: number } }) => {
  return MOCK_PROSPECTS.find((p) => p.id === data.id) ?? null;
});

export const getFilterOptions = createServerFn({ method: "GET" }).handler(async () => {
  return { positions: POSITIONS, states: STATES, schools: SCHOOLS, gradYears: GRAD_YEARS };
});