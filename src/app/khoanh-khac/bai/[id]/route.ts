import { uuid } from "@/lib/config";
import { legacyPostRound } from "@/lib/content";

export async function GET(_: Request, context: RouteContext<"/khoanh-khac/bai/[id]">) {
  const { id } = await context.params;
  const round = uuid(id) ? await legacyPostRound(id) : undefined;
  // An explicit fragment also clears the private token in old management URLs.
  return new Response(null, { status: 307, headers: { Location: round ? `/minigame#${round}` : "/minigame#lich" } });
}
