import { json } from "@tanstack/react-start";
import { analyzeVideo } from "~/lib/ai-api";

export async function loader({ request }: { request: Request }) {
  if (request.method !== "POST") {
    return json({ error: "Method not allowed" }, { status: 405 });
  }

  try {
    const body = await request.json().catch(() => ({}));
    const result = await analyzeVideo(body.use_mock !== false);

    if (!result) {
      return json({ error: "AI API unavailable" }, { status: 503 });
    }

    return json(result);
  } catch (err) {
    return json({ error: "Invalid request" }, { status: 400 });
  }
}
