import { json } from "@tanstack/react-start";
import { predictInjuryRisk } from "~/lib/ai-api";

export async function loader({ request }: { request: Request }) {
  if (request.method !== "POST") {
    return json({ error: "Method not allowed" }, { status: 405 });
  }

  try {
    const body = await request.json();
    const result = await predictInjuryRisk({
      player_id: body.player_id,
      workload: body.workload || 0,
      chronic_workload: body.chronic_workload || 0,
      sleep_hours: body.sleep_hours,
      previous_injuries: body.previous_injuries,
      training_intensity: body.training_intensity,
    });

    if (!result) {
      return json({ error: "AI API unavailable" }, { status: 503 });
    }

    return json(result);
  } catch (err) {
    return json({ error: "Invalid request" }, { status: 400 });
  }
}
