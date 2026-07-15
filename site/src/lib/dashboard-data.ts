// Placeholder data and server functions for the Athlete Performance Dashboard.
// These simulate real API responses. Replace with actual DB/API calls when backend is ready.

import { createServerFn } from "@tanstack/react-start";

export interface Player {
  id: number;
  name: string;
  position: string;
  jerseyNumber: number;
  age: number;
  height: string;
  weight: number;
  injuryRisk: number; // 0-100 (higher = higher risk)
  workload: number;   // current acute workload (arbitrary units)
  chronicWorkload: number;
  acuteChronicRatio: number; // ACWR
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

// ---------- Placeholder data ----------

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

// ---------- Server functions ----------

export const getTeamRoster = createServerFn({ method: "GET" }).handler(async () => {
  return MOCK_PLAYERS;
});

export const getPlayerById = createServerFn({ method: "GET" }).handler(async ({ data }: { data: { id: number } }) => {
  return MOCK_PLAYERS.find((p) => p.id === data.id) ?? null;
});

export const getWorkloadHistory = createServerFn({ method: "GET" }).handler(async () => {
  return MOCK_WORKLOAD_HISTORY;
});

export const getTrainingRecommendations = createServerFn({ method: "GET" }).handler(async () => {
  return MOCK_TRAINING_RECOMMENDATIONS;
});

export const getTeamStats = createServerFn({ method: "GET" }).handler(async () => {
  const avgRisk = Math.round(MOCK_PLAYERS.reduce((s, p) => s + p.injuryRisk, 0) / MOCK_PLAYERS.length);
  const avgWorkload = Math.round(MOCK_PLAYERS.reduce((s, p) => s + p.workload, 0) / MOCK_PLAYERS.length);
  const highRisk = MOCK_PLAYERS.filter((p) => p.injuryRisk >= 50).length;
  const injured = MOCK_PLAYERS.filter((p) => p.status === "injured").length;
  return { totalPlayers: MOCK_PLAYERS.length, avgRisk, avgWorkload, highRisk, injured, active: MOCK_PLAYERS.filter((p) => p.status === "active").length };
});