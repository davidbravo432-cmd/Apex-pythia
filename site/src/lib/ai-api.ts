/**
 * AI API Client
 * Calls the Python FastAPI server on port 8000 from TanStack server functions.
 */

const AI_API_URL = process.env.AI_API_URL || "http://localhost:8000";

interface RiskInput {
  player_id?: string;
  workload: number;
  chronic_workload: number;
  sleep_hours?: number;
  previous_injuries?: number;
  training_intensity?: number;
}

interface RiskOutput {
  player_id: string | null;
  injury_risk_score: number;
  risk_level: string;
  recommendations: string[];
}

interface VideoEvent {
  event_type: string;
  start_time: number;
  end_time: number;
  confidence: number;
  location: number[];
  description: string;
}

interface VideoAnalysisOutput {
  events: VideoEvent[];
  total_events: number;
  breakdown: Record<string, number>;
}

interface RankProspectInput {
  sport?: string;
  position?: string;
  limit?: number;
}

interface Prospect {
  id: number;
  rank: number;
  name: string;
  position: string;
  school: string;
  state: string;
  graduationYear: number;
  starRating: number;
  compositeScore: number;
  height: string;
  weight: number;
}

interface RankOutput {
  rankings: Prospect[];
  total: number;
}

async function aiFetch<T>(path: string, body?: unknown): Promise<T | null> {
  try {
    const res = await fetch(`${AI_API_URL}${path}`, {
      method: body ? "POST" : "GET",
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function predictInjuryRisk(input: RiskInput): Promise<RiskOutput | null> {
  return aiFetch<RiskOutput>("/api/predict-risk", input);
}

export async function analyzeVideo(useMock = true): Promise<VideoAnalysisOutput | null> {
  return aiFetch<VideoAnalysisOutput>("/api/analyze-video", { use_mock: useMock });
}

export async function rankProspects(input: RankProspectInput): Promise<RankOutput | null> {
  return aiFetch<RankOutput>("/api/rank-prospects", input);
}

export async function checkAiHealth(): Promise<boolean> {
  try {
    const res = await fetch(`${AI_API_URL}/api/health`, {
      signal: AbortSignal.timeout(3000),
    });
    return res.ok;
  } catch {
    return false;
  }
}
