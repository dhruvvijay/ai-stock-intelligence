import { currentUser, denied } from "@/lib/session";
import { history, lookup, headlines } from "@/lib/feeds";
export async function GET(request: Request) {
  if (!(await currentUser())) return denied();
  const q = new URL(request.url).searchParams;
  try {
    if (q.has("news")) return Response.json(await headlines());
    const id = q.get("id");
    if (id) return Response.json(await history(id, q.get("period") === "15m"));
    return Response.json(
      await lookup((q.get("q") || "").slice(0, 90), q.get("kind") || "NSE"),
    );
  } catch {
    return Response.json(
      {
        error:
          "Provider data unavailable for this selection. Try another instrument or retry later.",
      },
      { status: 503 },
    );
  }
}
