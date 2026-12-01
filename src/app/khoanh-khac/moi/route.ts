import { getRounds } from "@/lib/content";
import { uuid } from "@/lib/config";

export async function GET(request: Request) {
  const round = new URL(request.url).searchParams.get("round");
  const related = uuid(round) && (await getRounds()).some(item => item.id === round);
  return new Response(null, { status: 307, headers: { Location: related ? `/minigame#${round}` : "/minigame" } });
}
