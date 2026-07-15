/**
 * Recruiting API server functions
 * Wraps the recruiting data layer with server functions callable from client components.
 */

import { createServerFn } from "@tanstack/react-start";
import {
  getProspects,
  getProspectById,
  getFilterOptions,
} from "~/lib/recruiting-data";

// ─── Rankings (all prospects) ──────────────────────────────────────────────

export const apiRecruitingRankings = createServerFn({ method: "GET" }).handler(async () => {
  return getProspects();
});

// ─── Prospect by ID ────────────────────────────────────────────────────────

export const apiRecruitingProspectById = createServerFn({ method: "GET" }).handler(
  async (_ctx: unknown, args: { data: { id: number } }) => {
    return getProspectById({ data: { id: args.data.id } });
  },
);

// ─── Filter Options ────────────────────────────────────────────────────────

export const apiRecruitingFilters = createServerFn({ method: "GET" }).handler(async () => {
  return getFilterOptions();
});