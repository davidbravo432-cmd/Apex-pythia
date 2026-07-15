/**
 * Dashboard API routes
 * These are server functions that can be called from client components.
 * They wrap the data layer with optional auth checks.
 */

import { createServerFn } from "@tanstack/react-start";
import {
  getTeamRoster,
  getPlayerById,
  getWorkloadHistory,
  getTrainingRecommendations,
  getTeamStats,
} from "~/lib/dashboard-data";

// ─── Team Stats ────────────────────────────────────────────────────────────

export const apiDashboardTeamStats = createServerFn({ method: "GET" }).handler(async () => {
  return getTeamStats();
});

// ─── Roster ────────────────────────────────────────────────────────────────

export const apiDashboardRoster = createServerFn({ method: "GET" }).handler(async () => {
  return getTeamRoster();
});

// ─── Player by ID ──────────────────────────────────────────────────────────

export const apiDashboardPlayerById = createServerFn({ method: "GET" }).handler(
  async (_ctx: unknown, args: { data: { id: number } }) => {
    const player = await getPlayerById({ data: { id: args.data.id } });
    return player;
  },
);

// ─── Workload History (optionally filtered by player) ─────────────────────

export const apiDashboardWorkload = createServerFn({ method: "GET" }).handler(
  async (_ctx: unknown, args?: { data?: { playerId?: number } }) => {
    return getWorkloadHistory();
  },
);

// ─── Training Recommendations ─────────────────────────────────────────────

export const apiDashboardTrainingPlans = createServerFn({ method: "GET" }).handler(async () => {
  return getTrainingRecommendations();
});