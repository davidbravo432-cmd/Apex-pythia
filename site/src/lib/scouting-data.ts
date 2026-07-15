// Placeholder data and server functions for the Smart Video Scouting Assistant.
// Matches the event format from the CV tagging prototype (events.json).

import { createServerFn } from "@tanstack/react-start";

// ---------- Types ----------

export interface VideoEvent {
  event_type: "shot" | "pass" | "defense";
  start_time: number;
  end_time: number;
  confidence: number;
  location: [number, number];
  description: string;
}

export interface GameVideo {
  id: number;
  title: string;
  opponent: string;
  date: string;
  duration: number; // seconds
  thumbnailLabel: string;
  events: VideoEvent[];
  eventCount: number;
  status: "processed" | "processing" | "failed";
}

export interface ScoutingReport {
  id: number;
  type: "player" | "opponent";
  title: string;
  subject: string;
  gameId: number;
  gameTitle: string;
  date: string;
  strengths: string[];
  weaknesses: string[];
  keyStats: { label: string; value: string }[];
  aiSummary: string;
  events: VideoEvent[];
  eventHeatmap: { type: string; count: number }[];
}

// ---------- Mock Videos ----------

function generateEvents(count: number, seed: number): VideoEvent[] {
  const types: ("shot" | "pass" | "defense")[] = ["shot", "shot", "shot", "pass", "defense", "shot"];
  const events: VideoEvent[] = [];
  let time = 0;
  for (let i = 0; i < count; i++) {
    const type = types[(seed + i) % types.length];
    const duration = 0.1 + (seed % 5) * 0.05;
    events.push({
      event_type: type,
      start_time: Math.round(time * 100) / 100,
      end_time: Math.round((time + duration) * 100) / 100,
      confidence: Math.round((0.4 + Math.random() * 0.6) * 100) / 100,
      location: [100 + Math.floor(Math.random() * 400), 50 + Math.floor(Math.random() * 200)],
      description: `${type === "shot" ? "Shot" : type === "pass" ? "Pass" : "Defensive action"} at ${Math.round(time)}s`,
    });
    time += 2 + Math.random() * 8;
  }
  return events;
}

const MOCK_VIDEOS: GameVideo[] = [
  { id: 1, title: "vs. Westside United", opponent: "Westside United", date: "2026-07-10", duration: 5400, thumbnailLabel: "WU", events: generateEvents(18, 1), eventCount: 18, status: "processed" },
  { id: 2, title: "vs. Northern FC", opponent: "Northern FC", date: "2026-07-07", duration: 5400, thumbnailLabel: "NF", events: generateEvents(14, 3), eventCount: 14, status: "processed" },
  { id: 3, title: "vs. Eastside Academy", opponent: "Eastside Academy", date: "2026-07-03", duration: 5400, thumbnailLabel: "EA", events: generateEvents(22, 5), eventCount: 22, status: "processed" },
  { id: 4, title: "vs. South City Stars", opponent: "South City Stars", date: "2026-06-28", duration: 5400, thumbnailLabel: "SC", events: generateEvents(16, 7), eventCount: 16, status: "processed" },
  { id: 5, title: "vs. Valley Lions", opponent: "Valley Lions", date: "2026-06-24", duration: 5400, thumbnailLabel: "VL", events: generateEvents(20, 9), eventCount: 20, status: "processing" },
  { id: 6, title: "vs. Metro City FC", opponent: "Metro City FC", date: "2026-06-20", duration: 5400, thumbnailLabel: "MC", events: [], eventCount: 0, status: "failed" },
];

// ---------- Mock Reports ----------

const MOCK_REPORTS: ScoutingReport[] = [
  {
    id: 1, type: "opponent", title: "Westside United Scouting Report", subject: "Westside United", gameId: 1,
    gameTitle: "vs. Westside United", date: "2026-07-11",
    strengths: [
      "Strong counter-attacking through the wings — 65% of shots originate from wide areas",
      "High press intensity in the first 15 minutes of each half",
      "Set-piece efficiency: 3 goals from corners in the last 5 matches",
    ],
    weaknesses: [
      "Defensive line pushes high — vulnerable to through balls behind the backline",
      "Left-back position is a target: 40% of opposition attacks come from that flank",
      "Tendency to drop deep after scoring — can be pressured into errors",
    ],
    keyStats: [
      { label: "Total Shots", value: "12" },
      { label: "Shots on Target", value: "7" },
      { label: "Pass Completion", value: "82%" },
      { label: "Possession", value: "48%" },
      { label: "Defensive Actions", value: "34" },
      { label: "Fouls Committed", value: "14" },
    ],
    aiSummary: "Westside United is a dangerous counter-attacking side that thrives on quick transitions. Their primary threat comes from wide areas, where their wingers average 4.2 successful dribbles per game. However, their high defensive line and left-back vulnerability present clear opportunities. To neutralize them, maintain a compact midfield block to cut off supply lines to the wingers, and look to exploit the space behind their fullbacks with diagonal runs. Set-piece defense will be critical — they score from 22% of their corners.",
    events: generateEvents(12, 1),
    eventHeatmap: [
      { type: "Shot", count: 12 },
      { type: "Pass", count: 4 },
      { type: "Defense", count: 2 },
    ],
  },
  {
    id: 2, type: "player", title: "Marcus Johnson Analysis", subject: "Marcus Johnson (#9)", gameId: 1,
    gameTitle: "vs. Westside United", date: "2026-07-11",
    strengths: [
      "Elite finishing inside the box — 85% conversion rate from chances inside 12 yards",
      "Exceptional off-the-ball movement: averages 3.2 dangerous runs per game",
      "Strong aerial presence — wins 68% of contested headers",
    ],
    weaknesses: [
      "Limited involvement in build-up play — touches outside the box are rare",
      "Tendency to drift offside — flagged 4 times in the last match",
      "Defensive contribution is minimal — 0.8 pressures per 90 minutes",
    ],
    keyStats: [
      { label: "Goals", value: "2" },
      { label: "Shots", value: "5" },
      { label: "Shots on Target", value: "4" },
      { label: "Pass Accuracy", value: "71%" },
      { label: "Aerial Duels Won", value: "4/6" },
      { label: "Offsides", value: "4" },
    ],
    aiSummary: "Marcus Johnson is a classic poacher with world-class finishing ability inside the box. His movement makes him a constant threat, but he relies heavily on service from midfield and wide areas. To maximize his impact, the team should focus on delivering early crosses and through balls into the box. His low defensive work rate means he should be preserved as an attacking specialist rather than asked to press. The key concern is his offside tendency — timed runs will be the difference between a goal and a wasted attack.",
    events: generateEvents(5, 2),
    eventHeatmap: [
      { type: "Shot", count: 5 },
      { type: "Pass", count: 0 },
      { type: "Defense", count: 0 },
    ],
  },
  {
    id: 3, type: "opponent", title: "Northern FC Scouting Report", subject: "Northern FC", gameId: 2,
    gameTitle: "vs. Northern FC", date: "2026-07-08",
    strengths: [
      "Dominant in midfield possession — averages 58% ball retention",
      "Patient build-up play with short passing triangles",
      "Strong from set-pieces — 6 goals from dead-ball situations this season",
    ],
    weaknesses: [
      "Slow to transition to defense after losing possession",
      "Aerial vulnerability at the back — concede 45% of goals from headers",
      "Predictable attacking patterns — rarely vary from their 4-3-3 shape",
    ],
    keyStats: [
      { label: "Total Shots", value: "9" },
      { label: "Shots on Target", value: "5" },
      { label: "Pass Completion", value: "89%" },
      { label: "Possession", value: "58%" },
      { label: "Defensive Actions", value: "28" },
      { label: "Fouls Committed", value: "8" },
    ],
    aiSummary: "Northern FC controls games through possession but struggles to transition quickly when the ball is lost. Their 4-3-3 shape is predictable, and their central defenders are vulnerable to aerial balls. The strategy should be to sit in a compact mid-block, force them wide, and counter quickly when possession turns over. High crosses into the box should be a focus, targeting their center-backs who struggle in the air.",
    events: generateEvents(14, 3),
    eventHeatmap: [
      { type: "Shot", count: 9 },
      { type: "Pass", count: 3 },
      { type: "Defense", count: 2 },
    ],
  },
];

// ---------- Server functions ----------

export const getVideoLibrary = createServerFn({ method: "GET" }).handler(async () => {
  return MOCK_VIDEOS;
});

export const getVideoById = createServerFn({ method: "GET" }).handler(async ({ data }: { data: { id: number } }) => {
  return MOCK_VIDEOS.find((v) => v.id === data.id) ?? null;
});

export const getReportsList = createServerFn({ method: "GET" }).handler(async () => {
  return MOCK_REPORTS;
});

export const getReportById = createServerFn({ method: "GET" }).handler(async ({ data }: { data: { id: number } }) => {
  return MOCK_REPORTS.find((r) => r.id === data.id) ?? null;
});