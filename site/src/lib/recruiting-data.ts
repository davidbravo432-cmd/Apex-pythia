// Placeholder data and server functions for the Recruitment Ranking Engine.

import { createServerFn } from "@tanstack/react-start";

// ---------- Types ----------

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

// ---------- Mock Prospects ----------

const MOCK_PROSPECTS: Prospect[] = [
  { id: 1, rank: 1, name: "Elijah Williams", position: "QB", school: "St. Thomas Academy", state: "FL", graduationYear: 2027, starRating: 5, compositeScore: 98.7, height: "6'4\"", weight: 215,
    stats: [{ label: "Pass Yards", value: "3,847" }, { label: "TDs", value: "42" }, { label: "INTs", value: "5" }, { label: "Comp %", value: "68.3%" }, { label: "Rush Yds", value: "412" }, { label: "40-Yard Dash", value: "4.62s" }],
    aiSummary: "Elite dual-threat quarterback with a cannon arm and exceptional mobility. His ability to extend plays and deliver accurate throws on the run sets him apart from his peers. Shows advanced pre-snap reading and progressions for his age. Projects as a day-1 starter at the Power 5 level with NFL potential.",
    strengths: ["Arm strength (can make all NFL throws)", "Mobility and scrambling ability", "Pre-snap recognition", "Leadership qualities"],
    weaknesses: ["Sometimes holds the ball too long", "Footwork can get sloppy under pressure", "Plays in a simplified offensive system"],
    comparablePlayers: ["Kyler Murray", "Jalen Hurts"],
    videoHighlights: [{ title: "Junior Season Highlights", url: "#" }, { title: "Elite 11 Camp Performance", url: "#" }] },
  { id: 2, rank: 2, name: "Darius Thompson", position: "DE", school: "Westlake Prep", state: "TX", graduationYear: 2027, starRating: 5, compositeScore: 97.2, height: "6'5\"", weight: 255,
    stats: [{ label: "Tackles", value: "68" }, { label: "TFLs", value: "22" }, { label: "Sacks", value: "14.5" }, { label: "QB Hurries", value: "31" }, { label: "Forced Fumbles", value: "4" }, { label: "40-Yard Dash", value: "4.78s" }],
    aiSummary: "Prototypical edge rusher with elite length and explosive first step. Combines power and finesse moves to consistently beat offensive tackles. High motor player who chases plays from sideline to sideline. Has the frame to add 20-25 pounds without losing athleticism.",
    strengths: ["Explosive first step off the line", "Long arms for shedding blocks", "Pass rush move repertoire", "Run defense discipline"],
    weaknesses: ["Can be neutralized by double teams", "Needs to develop counter moves", "Inconsistent pad level"],
    comparablePlayers: ["Myles Garrett", "Nick Bosa"],
    videoHighlights: [{ title: "Senior Season Highlights", url: "#" }, { title: "Under Armour Camp", url: "#" }] },
  { id: 3, rank: 3, name: "Jayden Foster", position: "WR", school: "Lincoln High", state: "CA", graduationYear: 2027, starRating: 5, compositeScore: 96.8, height: "6'2\"", weight: 195,
    stats: [{ label: "Receptions", value: "87" }, { label: "Receiving Yards", value: "1,624" }, { label: "TDs", value: "18" }, { label: "Yards/Reception", value: "18.7" }, { label: "Drop Rate", value: "3.2%" }, { label: "40-Yard Dash", value: "4.44s" }],
    aiSummary: "Explosive deep threat with elite speed and route-running precision. Runs a full route tree with crisp breaks and excellent body control. Tracks the ball naturally over his shoulder and excels at contested catches. Game-breaking ability with the ball in his hands on screens and slants.",
    strengths: ["Elite 4.44 speed stretches defenses", "Route-running precision", "Contested catch ability", "YAC potential"],
    weaknesses: ["Needs to add upper body strength", "Can be jammed at the line by physical DBs", "Blocking effort is inconsistent"],
    comparablePlayers: ["Ja'Marr Chase", "CeeDee Lamb"],
    videoHighlights: [{ title: "Junior Season Mixtape", url: "#" }, { title: "Track Meet Highlights", url: "#" }] },
  { id: 4, rank: 4, name: "Marcus Allen", position: "LB", school: "Bishop Montgomery", state: "GA", graduationYear: 2027, starRating: 5, compositeScore: 95.9, height: "6'3\"", weight: 230,
    stats: [{ label: "Tackles", value: "112" }, { label: "TFLs", value: "18" }, { label: "Sacks", value: "6.5" }, { label: "Passes Defended", value: "8" }, { label: "INTs", value: "3" }, { label: "40-Yard Dash", value: "4.68s" }],
    aiSummary: "Modern hybrid linebacker with coverage skills and sideline-to-sideline range. Plays with tremendous instincts and reads the quarterback's eyes effectively. Physical at the point of attack and can hold his own in man coverage against tight ends and running backs. Quarterback of the defense.",
    strengths: ["Coverage ability in man and zone", "Football IQ and instincts", "Tackling form and reliability", "Leadership on the field"],
    weaknesses: ["Can get caught out of position over-aggressively", "Needs to improve pass rush moves", "Size may limit him to 3-4 scheme"],
    comparablePlayers: ["Roquan Smith", "Fred Warner"],
    videoHighlights: [{ title: "Senior Season Highlights", url: "#" }, { title: "Linebacker Camp", url: "#" }] },
  { id: 5, rank: 5, name: "Cameron Davis", position: "OT", school: "North Shore", state: "TX", graduationYear: 2027, starRating: 5, compositeScore: 94.8, height: "6'7\"", weight: 305,
    stats: [{ label: "Sacks Allowed", value: "1" }, { label: "QB Hits Allowed", value: "3" }, { label: "Pancake Blocks", value: "42" }, { label: "Knockdowns", value: "28" }, { label: "Grade", value: "92.4%" }, { label: "40-Yard Dash", value: "5.12s" }],
    aiSummary: "Massive, athletic offensive tackle with prototypical NFL frame and length. Moves exceptionally well for his size with quick feet in pass protection. Dominant run blocker who generates significant movement at the point of attack. Hand technique is advanced for a high school prospect.",
    strengths: ["Prototypical size and length", "Quick feet for pass protection", "Powerful run blocker", "Advanced hand technique"],
    weaknesses: ["Pad level rises in longer engagements", "Needs to add functional strength", "Over-reliance on athleticism"],
    comparablePlayers: ["Trent Williams", "Penei Sewell"],
    videoHighlights: [{ title: "Offensive Line Camp", url: "#" }, { title: "Season Highlights", url: "#" }] },
  { id: 6, rank: 6, name: "Tyler Johnson", position: "CB", school: "DeMatha Catholic", state: "MD", graduationYear: 2027, starRating: 4, compositeScore: 93.2, height: "6'0\"", weight: 185,
    stats: [{ label: "INTs", value: "7" }, { label: "Passes Defended", value: "14" }, { label: "Tackles", value: "42" }, { label: "QB Rating Against", value: "38.2" }, { label: "40-Yard Dash", value: "4.49s" }, { label: "Vertical", value: "38\"" }],
    aiSummary: "Ball-hawking cornerback with excellent instincts and recovery speed. Fluid hips allow him to mirror receivers through their routes. Plays with confidence and has a short memory after being beaten. Shows willingness in run support. Natural playmaker who finds the ball in the air.",
    strengths: ["Ball skills (7 INTs as a junior)", "Recovery speed and closing burst", "Hip fluidity in transition", "Competitive toughness"],
    weaknesses: ["Can be grabby downfield", "Needs to add bulk for run support", "Sometimes gambles for interceptions"],
    comparablePlayers: ["Patrick Surtain II", "Denzel Ward"],
    videoHighlights: [{ title: "Junior Season Highlights", url: "#" }, { title: "DB Camp One-on-Ones", url: "#" }] },
  { id: 7, rank: 7, name: "Ryan Martinez", position: "RB", school: "Mater Dei", state: "CA", graduationYear: 2027, starRating: 4, compositeScore: 92.1, height: "5'11\"", weight: 205,
    stats: [{ label: "Rush Yards", value: "2,145" }, { label: "Yards/Carry", value: "6.8" }, { label: "TDs", value: "28" }, { label: "Receptions", value: "34" }, { label: "Rec Yards", value: "412" }, { label: "40-Yard Dash", value: "4.52s" }],
    aiSummary: "Three-down running back with the size, speed, and receiving skills to be an every-down back at the next level. Runs with outstanding vision and patience, allowing his blocks to develop before exploding through the hole. Excellent in pass protection and a reliable check-down option.",
    strengths: ["Vision and patience", "Receiving ability out of the backfield", "Pass protection willingness", "Contact balance through tackles"],
    weaknesses: ["Long speed is good but not elite", "Needs to improve open-field elusiveness", "Injury history (hamstring as a junior)"],
    comparablePlayers: ["Josh Jacobs", "Aaron Jones"],
    videoHighlights: [{ title: "Senior Season Highlights", url: "#" }, { title: "The Opening Camp", url: "#" }] },
  { id: 8, rank: 8, name: "Aiden Cooper", position: "S", school: "IMG Academy", state: "FL", graduationYear: 2028, starRating: 4, compositeScore: 90.5, height: "6'1\"", weight: 200,
    stats: [{ label: "Tackles", value: "78" }, { label: "INTs", value: "5" }, { label: "Passes Defended", value: "9" }, { label: "TFLs", value: "8" }, { label: "Forced Fumbles", value: "2" }, { label: "40-Yard Dash", value: "4.55s" }],
    aiSummary: "Versatile safety who can play deep center field, in the box, or cover the slot. Reads the quarterback's eyes and breaks on the ball with urgency. Physical tackler who doesn't shy away from contact. Younger prospect (2028) with significant upside as he continues to develop physically.",
    strengths: ["Versatility to play multiple positions", "Ball tracking and range in deep coverage", "Physical tackling", "High football IQ"],
    weaknesses: ["Still filling out physically", "Can be fooled by play-action", "Over-pursues in run support at times"],
    comparablePlayers: ["Derwin James", "Kyle Hamilton"],
    videoHighlights: [{ title: "Sophomore Highlights", url: "#" }, { title: "Summer 7-on-7", url: "#" }] },
  { id: 9, rank: 9, name: "Brandon Kim", position: "DT", school: "Punahou School", state: "HI", graduationYear: 2027, starRating: 4, compositeScore: 89.8, height: "6'3\"", weight: 295,
    stats: [{ label: "Tackles", value: "54" }, { label: "TFLs", value: "15" }, { label: "Sacks", value: "8" }, { label: "QB Hurries", value: "19" }, { label: "Batted Passes", value: "5" }, { label: "Bench Press", value: "365 lbs" }],
    aiSummary: "Powerful interior defensive lineman with explosive hands and a relentless motor. Wins with initial quickness and leverage at the point of attack. Disruptive against the run and shows the ability to push the pocket as a pass rusher. High-effort player who plays through the whistle.",
    strengths: ["First-step quickness off the snap", "Hand usage and technique", "Run defense anchor", "Motor and effort"],
    weaknesses: ["Height may limit leverage", "Pass rush moves need expansion", "Conditioning for full-time snaps"],
    comparablePlayers: ["Aaron Donald (stylistically)", "Grady Jarrett"],
    videoHighlights: [{ title: "Junior Season Highlights", url: "#" }, { title: "Lineman Challenge", url: "#" }] },
  { id: 10, rank: 10, name: "Sophia Patel", position: "K", school: "Southlake Carroll", state: "TX", graduationYear: 2027, starRating: 4, compositeScore: 88.4, height: "5'10\"", weight: 170,
    stats: [{ label: "FG Made", value: "22" }, { label: "FG Att", value: "25" }, { label: "FG %", value: "88%" }, { label: "Long", value: "56" }, { label: "XP Made", value: "48" }, { label: "Touchback %", value: "72%" }],
    aiSummary: "Elite kicking prospect with the leg strength to consistently hit from 50+ yards. Technique is mechanically sound with a quick, repeatable motion. Handles pressure situations well and has shown ice-vein composure in game-winning scenarios. Kickoff power consistently reaches the end zone.",
    strengths: ["Leg strength (56-yard long)", "Accuracy from 40-50 yard range", "Kickoff distance and touchback rate", "Clutch performance under pressure"],
    weaknesses: ["Limited experience in cold weather", "Needs to improve hold timing on fakes", "Smaller frame limits blocking contribution"],
    comparablePlayers: ["Justin Tucker", "Harrison Butker"],
    videoHighlights: [{ title: "Kicking Camp Highlights", url: "#" }, { title: "Game-Winning Kicks", url: "#" }] },
  { id: 11, rank: 11, name: "Jordan Blake", position: "TE", school: "Gonzaga Prep", state: "WA", graduationYear: 2027, starRating: 4, compositeScore: 87.2, height: "6'5\"", weight: 240,
    stats: [{ label: "Receptions", value: "48" }, { label: "Receiving Yards", value: "685" }, { label: "TDs", value: "9" }, { label: "Yards/Reception", value: "14.3" }, { label: "Run Block Grade", value: "81.5%" }, { label: "40-Yard Dash", value: "4.78s" }],
    aiSummary: "Modern move tight end with the size to block and the athleticism to create mismatches in the passing game. Stretches the seam effectively and is a reliable red-zone target. Blocking technique is developing but shows willingness. Can line up inline, in the slot, or out wide.",
    strengths: ["Seam-stretching receiving ability", "Red-zone target (9 TDs)", "Blocking willingness", "Positional versatility"],
    weaknesses: ["Blocking technique needs refinement", "Route tree is somewhat limited", "Needs to add strength for inline blocking"],
    comparablePlayers: ["George Kittle", "Travis Kelce (style)"],
    videoHighlights: [{ title: "Junior Season Highlights", url: "#" }, { title: "Tight End Camp", url: "#" }] },
  { id: 12, rank: 12, name: "Isaiah Green", position: "QB", school: "Central High", state: "PA", graduationYear: 2028, starRating: 4, compositeScore: 86.1, height: "6'2\"", weight: 205,
    stats: [{ label: "Pass Yards", value: "2,891" }, { label: "TDs", value: "31" }, { label: "INTs", value: "7" }, { label: "Comp %", value: "65.1%" }, { label: "Rush Yds", value: "385" }, { label: "40-Yard Dash", value: "4.71s" }],
    aiSummary: "Rising junior quarterback with excellent arm talent and developing pocket awareness. Throws with anticipation and puts good touch on deep balls. Shows the ability to progress through reads and doesn't lock onto primary targets. Strong frame with room to add good weight.",
    strengths: ["Arm talent and ball placement", "Anticipation throws", "Pocket awareness developing well", "Young with high upside"],
    weaknesses: ["Needs to improve deep ball consistency", "Can be indecisive during pressure", "Limited experience against top competition"],
    comparablePlayers: ["CJ Stroud", "Desmond Ridder"],
    videoHighlights: [{ title: "Sophomore Highlights", url: "#" }, { title: "QB Camp Performance", url: "#" }] },
];

// ---------- Derived data ----------

export const POSITIONS = Array.from(new Set(MOCK_PROSPECTS.map((p) => p.position))).sort();
export const STATES = Array.from(new Set(MOCK_PROSPECTS.map((p) => p.state))).sort();
export const SCHOOLS = Array.from(new Set(MOCK_PROSPECTS.map((p) => p.school))).sort();
export const GRAD_YEARS = Array.from(new Set(MOCK_PROSPECTS.map((p) => p.graduationYear))).sort();

// ---------- Server functions ----------

export const getProspects = createServerFn({ method: "GET" }).handler(async () => {
  return MOCK_PROSPECTS;
});

export const getProspectById = createServerFn({ method: "GET" }).handler(async ({ data }: { data: { id: number } }) => {
  return MOCK_PROSPECTS.find((p) => p.id === data.id) ?? null;
});

export const getFilterOptions = createServerFn({ method: "GET" }).handler(async () => {
  return { positions: POSITIONS, states: STATES, schools: SCHOOLS, gradYears: GRAD_YEARS };
});