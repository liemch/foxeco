import { uuid } from "@/lib/config";
import { recordEvent } from "@/lib/content";
import { getBrowser, limitRequest, sameOrigin } from "@/lib/session";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return new Response(null, { status: 403 });
  const id = new URL(request.url).searchParams.get("round");
  if (!uuid(id)) return new Response(null, { status: 400 });
  try {
    await limitRequest("view", await getBrowser(), 90, 800);
    await recordEvent(id, "view");
  } catch (error) {
    console.warn("FoxEco skipped view:", (error as Error).name);
  }
  return new Response(null, { status: 204 });
}
