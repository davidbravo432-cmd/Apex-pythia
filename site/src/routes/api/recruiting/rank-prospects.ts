import { json } from "@tanstack/react-start";
import { rankProspects } from "~/lib/ai-api";

export async function loader({ request }: { request: Request }) {
  if (request.method !== "POST") {
    return json({ error: "Method not allowed" }, { status: 405 });
  }

  try {
    const body = await request.json().catch(() => ({}));
    const result = await rankProspects({
      sport: body.sport || "football",
      position: body.position || null,
      limit: body.limit || 20,
    });

    if (!result) {
      return json({ error: "AI API unavailable" }, { status: 503 });
    }

    return json(result);
  } catch (err) {
    return json({ error: "Invalid request" }, { status: 400 });
  }
}
