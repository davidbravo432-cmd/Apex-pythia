/**
 * Video Scouting data layer — AI-enriched, DB-backed with mock fallback.
 */

import { createServerFn } from "@tanstack/react-start";
import { sql } from "~/db";
import { analyzeVideo } from "~/lib/ai-api";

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
  duration: number;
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

function generateEvents(count: number, seed: number): VideoEvent[] {
  const types: ("shot" | "pass" | "defense")[] = ["shot", "shot", "shot", "pass", "defense", "shot"];
  const events: VideoEvent[] = [];
  let time = 0;
  for (let i = 0; i < count; i++) {
    const type = types[(seed + i) % types.length];
    const duration = 0.1 + (seed % 5) * 0.05;
    events.push({ event_type: type, start_time: Math.round(time * 100) / 100, end_time: Math.round((time + duration) * 100) / 100, confidence: Math.round((0.4 + Math.random() * 0.6) * 100) / 100, location: [100 + Math.floor(Math.random() * 400), 50 + Math.floor(Math.random() * 200)], description: `${type === "shot" ? "Shot" : type === "pass" ? "Pass" : "Defensive action"} at ${Math.round(time)}s` });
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

const MOCK_REPORTS: ScoutingReport[] = [
  { id: 1, type: "opponent", title: "Westside United Scouting Report", subject: "Westside United", gameId: 1, gameTitle: "vs. Westside United", date: "2026-07-11", strengths: ["Strong counter-attacking through the wings", "High press intensity in the first 15 minutes", "Set-piece efficiency: 3 goals from corners"], weaknesses: ["Defensive line pushes high", "Left-back position is a target", "Tendency to drop deep after scoring"], keyStats: [{ label: "Total Shots", value: "12" }, { label: "Pass Completion", value: "82%" }, { label: "Possession", value: "48%" }], aiSummary: "Westside United is a dangerous counter-attacking side...", events: generateEvents(12, 1), eventHeatmap: [{ type: "Shot", count: 12 }, { type: "Pass", count: 4 }, { type: "Defense", count: 2 }] },
  { id: 2, type: "player", title: "Marcus Johnson Analysis", subject: "Marcus Johnson (#9)", gameId: 1, gameTitle: "vs. Westside United", date: "2026-07-11", strengths: ["Elite finishing inside the box", "Exceptional off-the-ball movement", "Strong aerial presence"], weaknesses: ["Limited build-up play involvement", "Offside tendency", "Minimal defensive contribution"], keyStats: [{ label: "Goals", value: "2" }, { label: "Shots", value: "5" }, { label: "Pass Accuracy", value: "71%" }], aiSummary: "Marcus Johnson is a classic poacher with world-class finishing...", events: generateEvents(5, 2), eventHeatmap: [{ type: "Shot", count: 5 }, { type: "Pass", count: 0 }, { type: "Defense", count: 0 }] },
  { id: 3, type: "opponent", title: "Northern FC Scouting Report", subject: "Northern FC", gameId: 2, gameTitle: "vs. Northern FC", date: "2026-07-08", strengths: ["Dominant midfield possession", "Patient build-up play", "Strong from set-pieces"], weaknesses: ["Slow transition to defense", "Aerial vulnerability", "Predictable attacking patterns"], keyStats: [{ label: "Total Shots", value: "9" }, { label: "Pass Completion", value: "89%" }, { label: "Possession", value: "58%" }], aiSummary: "Northern FC controls games through possession...", events: generateEvents(14, 3), eventHeatmap: [{ type: "Shot", count: 9 }, { type: "Pass", count: 3 }, { type: "Defense", count: 2 }] },
];

export const getVideoLibrary = createServerFn({ method: "GET" }).handler(async () => {
  // ── Try AI video analysis for each game ──
  try {
    const aiResult = await analyzeVideo(true);
    if (aiResult && aiResult.events.length > 0) {
      // Return games enriched with AI-detected events
      const aiEvents = aiResult.events.map((e) => ({
        event_type: e.event_type as "shot" | "pass" | "defense",
        start_time: e.start_time, end_time: e.end_time,
        confidence: e.confidence,
        location: [e.location[0], e.location[1]] as [number, number],
        description: e.description,
      }));
      return MOCK_VIDEOS.map((v, i) => ({
        ...v,
        events: i === 0 ? aiEvents : v.events,
        eventCount: i === 0 ? aiEvents.length : v.eventCount,
      }));
    }
  } catch { /* fall through to DB/mock */ }

  // ── Try DB ──
  try {
    const rows = await sql`SELECT DISTINCT match_id as id, match_id as title, match_id as opponent, recorded_at as date
      FROM video_events GROUP BY match_id LIMIT 10`;
    if (rows.length > 0) return rows.map((r: any) => ({ id: r.id, title: r.title || "Game Video", opponent: r.opponent, date: r.date || "2026-07-10", duration: 5400, thumbnailLabel: (r.opponent || "GM").slice(0, 2).toUpperCase(), events: [], eventCount: 0, status: "processed" }));
    return MOCK_VIDEOS;
  } catch { return MOCK_VIDEOS; }
});

export const getVideoById = createServerFn({ method: "GET" }).handler(async ({ data }: { data: { id: number } }) => {
  // ── Try AI video analysis ──
  try {
    const aiResult = await analyzeVideo(true);
    if (aiResult && aiResult.events.length > 0) {
      const aiEvents = aiResult.events.map((e) => ({
        event_type: e.event_type as "shot" | "pass" | "defense",
        start_time: e.start_time, end_time: e.end_time,
        confidence: e.confidence,
        location: [e.location[0], e.location[1]] as [number, number],
        description: e.description,
      }));
      const mock = MOCK_VIDEOS.find((v) => v.id === data.id);
      return mock ? { ...mock, events: aiEvents, eventCount: aiEvents.length } : null;
    }
  } catch { /* fall through to DB */ }

  // ── Try DB ──
  try {
    const rows = await sql`SELECT * FROM video_events WHERE match_id = ${"match-" + data.id} ORDER BY timestamp_seconds`;
    if (rows.length > 0) return { id: data.id, title: "vs. Opponent", opponent: "Opponent", date: "2026-07-10", duration: 5400, thumbnailLabel: "OP", events: rows.map((r: any) => ({ event_type: r.event_type, start_time: r.timestamp_seconds, end_time: r.timestamp_seconds + 2, confidence: r.confidence || 0.8, location: [200, 150], description: `${r.event_type} at ${r.timestamp_seconds}s` })), eventCount: rows.length, status: "processed" };
    return MOCK_VIDEOS.find((v) => v.id === data.id) ?? null;
  } catch { return MOCK_VIDEOS.find((v) => v.id === data.id) ?? null; }
});

export const getReportsList = createServerFn({ method: "GET" }).handler(async () => {
  try {
    const rows = await sql`SELECT id, title, summary, rating FROM scouting_reports ORDER BY created_at DESC`;
    if (rows.length > 0) return rows.map((r: any, i: number) => ({ id: i + 1, type: "player", title: r.title, subject: r.title, gameId: 1, gameTitle: "vs. Opponent", date: "2026-07-11", strengths: [], weaknesses: [], keyStats: [], aiSummary: r.summary || "", events: [], eventHeatmap: [] }));
    return MOCK_REPORTS;
  } catch { return MOCK_REPORTS; }
});

export const getReportById = createServerFn({ method: "GET" }).handler(async ({ data }: { data: { id: number } }) => {
  return MOCK_REPORTS.find((r) => r.id === data.id) ?? null;
});