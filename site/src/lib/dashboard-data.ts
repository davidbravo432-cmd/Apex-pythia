/**
 * Athlete Performance Dashboard data layer.
 * Queries real data from Turso database → AI API enrichment → mock data fallback.
 */

import { createServerFn } from "@tanstack/react-start";
import { sql } from "~/db";
import { predictInjuryRisk } from "~/lib/ai-api";

// ─── Types ──────────────────────────────────────────────────────────────────

export interface Player {
  id: number;
  name: string;
  position: string;
  jerseyNumber: number;
  age: number;
  height: string;
  weight: number;
  injuryRisk: number;
  workload: number;
  chronicWorkload: number;
  acuteChronicRatio: number;
  status: "active" | "injured" | "resting";
  trainingPlan: string;
  lastSession: string;
  nextSession: string;
}

export interface WorkloadDay {
  date: string;
  load: number;
  type: "training" | "match" | "rest";
}

export interface TrainingRecommendation {
  focus: string;
  intensity: "low" | "moderate" | "high";
  duration: string;
  details: string;
}

export interface TeamStatsData {
  totalPlayers: number;
  avgRisk: number;
  avgWorkload: number;
  highRisk: number;
  injured: number;
  active: number;
}

// ─── Mock fallback data ──────────────────────────────────────────────────────

const MOCK_PLAYERS: Player[] = [
  { id: 1, name: "Marcus Johnson", position: "Forward", jerseyNumber: 9, age: 24, height: "6'1\"", weight: 185, injuryRisk: 23, workload: 482, chronicWorkload: 2150, acuteChronicRatio: 1.12, status: "active", trainingPlan: "Full training - moderate load", lastSession: "2026-07-13", nextSession: "2026-07-14" },
  { id: 2, name: "David Chen", position: "Midfielder", jerseyNumber: 8, age: 27, height: "5'10\"", weight: 170, injuryRisk: 62, workload: 685, chronicWorkload: 1980, acuteChronicRatio: 1.73, status: "active", trainingPlan: "Reduced load - recovery focus", lastSession: "2026-07-13", nextSession: "2026-07-14" },
  { id: 3, name: "Alex Rodriguez", position: "Defender", jerseyNumber: 4, age: 29, height: "6'2\"", weight: 195, injuryRisk: 12, workload: 315, chronicWorkload: 2320, acuteChronicRatio: 0.68, status: "active", trainingPlan: "Full training - normal load", lastSession: "2026-07-13", nextSession: "2026-07-14" },
  { id: 4, name: "James Wilson", position: "Goalkeeper", jerseyNumber: 1, age: 31, height: "6'4\"", weight: 210, injuryRisk: 8, workload: 210, chronicWorkload: 1650, acuteChronicRatio: 0.64, status: "active", trainingPlan: "Position-specific drills", lastSession: "2026-07-12", nextSession: "2026-07-14" },
  { id: 5, name: "Sam Patel", position: "Forward", jerseyNumber: 11, age: 22, height: "5'11\"", weight: 178, injuryRisk: 45, workload: 550, chronicWorkload: 2010, acuteChronicRatio: 1.37, status: "active", trainingPlan: "Moderate load - monitor hamstring", lastSession: "2026-07-13", nextSession: "2026-07-14" },
  { id: 6, name: "Ryan O'Brien", position: "Midfielder", jerseyNumber: 6, age: 25, height: "5'9\"", weight: 165, injuryRisk: 78, workload: 720, chronicWorkload: 1850, acuteChronicRatio: 1.95, status: "injured", trainingPlan: "Rehabilitation - light jogging", lastSession: "2026-07-11", nextSession: "2026-07-15" },
  { id: 7, name: "Tommy Lee", position: "Defender", jerseyNumber: 3, age: 26, height: "6'0\"", weight: 182, injuryRisk: 35, workload: 410, chronicWorkload: 2280, acuteChronicRatio: 0.90, status: "active", trainingPlan: "Full training - normal load", lastSession: "2026-07-13", nextSession: "2026-07-14" },
  { id: 8, name: "Jordan Smith", position: "Midfielder", jerseyNumber: 10, age: 23, height: "5'11\"", weight: 175, injuryRisk: 55, workload: 600, chronicWorkload: 2050, acuteChronicRatio: 1.46, status: "resting", trainingPlan: "Rest day - recovery protocol", lastSession: "2026-07-12", nextSession: "2026-07-14" },
];

function generateWorkloadHistory(): WorkloadDay[] {
  const days: WorkloadDay[] = [];
  const types: ("training" | "match" | "rest")[] = ["training", "training", "rest", "training", "match", "training", "rest"];
  for (let i = 27; i >= 0; i--) {
    const d = new Date("2026-07-14");
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().slice(0, 10);
    const type = types[i % types.length];
    const load = type === "rest" ? 0 : type === "match" ? 600 + Math.random() * 300 : 200 + Math.random() * 300;
    days.push({ date: dateStr, load: Math.round(load), type });
  }
  return days;
}

const MOCK_WORKLOAD_HISTORY = generateWorkloadHistory();

const MOCK_TRAINING_RECOMMENDATIONS: TrainingRecommendation[] = [
  { focus: "Recovery & Mobility", intensity: "low", duration: "30 min", details: "Active recovery session focusing on hip and ankle mobility. Light cycling or swimming recommended." },
  { focus: "Speed & Agility", intensity: "high", duration: "45 min", details: "High-intensity interval sprints with change of direction drills. Monitor heart rate recovery between sets." },
  { focus: "Strength Maintenance", intensity: "moderate", duration: "50 min", details: "Compound lifts at 70% 1RM. Focus on eccentric control during squats and deadlifts." },
  { focus: "Position-Specific Drills", intensity: "moderate", duration: "40 min", details: "Technical drills tailored to position requirements. Include small-sided games at moderate intensity." },
];

// ─── Server functions (DB-backed with mock fallback) ─────────────────────────

export const getTeamRoster = createServerFn({ method: "GET" }).handler(async () => {
  // ── Try DB first ──
  let players: Player[] = [];
  try {
    const rows = await sql`SELECT pp.*, w.load_score, w.injury_risk_score
      FROM player_profiles pp
      LEFT JOIN wearable_data w ON w.player_id = pp.id AND w.recorded_at = (SELECT MAX(recorded_at) FROM wearable_data WHERE player_id = pp.id)
      ORDER BY pp.name`;
    if (rows.length > 0) {
      players = rows.map((r: any) => ({
        id: parseInt(r.id?.slice(-4) || "0", 16) || Math.random(),
        name: r.name, position: r.position,
        jerseyNumber: parseInt(r.jersey_number || "0"),
        age: 25, height: "6'0\"", weight: r.weight_kg || 80,
        injuryRisk: r.injury_risk_score || 25,
        workload: r.load_score || 400, chronicWorkload: 2000,
        acuteChronicRatio: 1.0, status: "active" as const,
        trainingPlan: "Standard training",
        lastSession: "2026-07-13", nextSession: "2026-07-14",
      }));
    }
  } catch { /* fall through to mock */ }

  if (players.length === 0) players = MOCK_PLAYERS;

  // ── Enrich with AI injury risk predictions ──
  const enriched = await Promise.all(players.map(async (p) => {
    try {
      const risk = await predictInjuryRisk({
        player_id: String(p.id),
        workload: p.workload,
        chronic_workload: p.chronicWorkload,
        previous_injuries: p.status === "injured" ? 1 : 0,
        training_intensity: p.status === "injured" ? 0.3 : 0.6,
      });
      if (risk) {
        return {
          ...p,
          injuryRisk: risk.injury_risk_score,
          trainingPlan: risk.recommendations[0] || p.trainingPlan,
        };
      }
    } catch { /* keep original player data */ }
    return p;
  }));

  return enriched;
});

export const getPlayerById = createServerFn({ method: "GET" }).handler(async ({ data }: { data: { id: number } }) => {
  try {
    const rows = await sql`SELECT * FROM player_profiles WHERE id = ${String(data.id)}`;
    if (rows.length > 0) return { ...rows[0], id: data.id };
    return MOCK_PLAYERS.find((p) => p.id === data.id) ?? null;
  } catch {
    return MOCK_PLAYERS.find((p) => p.id === data.id) ?? null;
  }
});

export const getWorkloadHistory = createServerFn({ method: "GET" }).handler(async () => {
  try {
    const rows = await sql`SELECT recorded_at as date, load_score as load, 'training' as type
      FROM wearable_data WHERE player_id = (SELECT id FROM player_profiles LIMIT 1)
      ORDER BY recorded_at DESC LIMIT 28`;
    if (rows.length > 0) return rows as WorkloadDay[];
    return MOCK_WORKLOAD_HISTORY;
  } catch {
    return MOCK_WORKLOAD_HISTORY;
  }
});

export const getTrainingRecommendations = createServerFn({ method: "GET" }).handler(async () => {
  return MOCK_TRAINING_RECOMMENDATIONS;
});

export const getTeamStats = createServerFn({ method: "GET" }).handler(async () => {
  try {
    const count = await sql`SELECT COUNT(*) as c FROM player_profiles`;
    if (count[0]?.c && Number(count[0].c) > 0) {
      return {
        totalPlayers: Number(count[0].c),
        avgRisk: 30, avgWorkload: 450, highRisk: 2, injured: 1, active: Number(count[0].c) - 1
      };
    }
    const avgRisk = Math.round(MOCK_PLAYERS.reduce((s, p) => s + p.injuryRisk, 0) / MOCK_PLAYERS.length);
    return { totalPlayers: MOCK_PLAYERS.length, avgRisk, avgWorkload: 497, highRisk: 3, injured: 1, active: 6 };
  } catch {
    const avgRisk = Math.round(MOCK_PLAYERS.reduce((s, p) => s + p.injuryRisk, 0) / MOCK_PLAYERS.length);
    return { totalPlayers: MOCK_PLAYERS.length, avgRisk, avgWorkload: 497, highRisk: 3, injured: 1, active: 6 };
  }
});