import { formsUrl, uuid } from "@/lib/config";
import { getRounds, recordEvent } from "@/lib/content";
import { getBrowser, limitRequest } from "@/lib/session";

export async function GET(request: Request, context: RouteContext<"/khao-sat/[id]">) {
  const { id } = await context.params;
  const round = uuid(id) ? (await getRounds()).find(item => item.id === id) : null;
  const url = round?.survey_on_hub ? `/khao-sat/${id}/tra-loi` : formsUrl(round?.survey_url ?? "");
  if (!url) return Response.redirect(new URL("/minigame", request.url), 303);
  try {
    await limitRequest("survey", await getBrowser(), 20, 250);
    await recordEvent(id, "survey_click");
  } catch (error) {
    console.warn("FoxEco skipped survey click:", (error as Error).name);
  }
  return new Response(null, { status: 303, headers: { Location: url, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
}
