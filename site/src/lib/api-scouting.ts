/**
 * Scouting API server functions
 * Wraps the scouting data layer with server functions callable from client components.
 */

import { createServerFn } from "@tanstack/react-start";
import {
  getVideoLibrary,
  getVideoById,
  getReportsList,
  getReportById,
} from "~/lib/scouting-data";

// ─── Video Library ─────────────────────────────────────────────────────────

export const apiScoutingVideos = createServerFn({ method: "GET" }).handler(async () => {
  return getVideoLibrary();
});

// ─── Video by ID ───────────────────────────────────────────────────────────

export const apiScoutingVideoById = createServerFn({ method: "GET" }).handler(
  async (_ctx: unknown, args: { data: { id: number } }) => {
    return getVideoById({ data: { id: args.data.id } });
  },
);

// ─── Reports List ──────────────────────────────────────────────────────────

export const apiScoutingReports = createServerFn({ method: "GET" }).handler(async () => {
  return getReportsList();
});

// ─── Report by ID ──────────────────────────────────────────────────────────

export const apiScoutingReportById = createServerFn({ method: "GET" }).handler(
  async (_ctx: unknown, args: { data: { id: number } }) => {
    return getReportById({ data: { id: args.data.id } });
  },
);