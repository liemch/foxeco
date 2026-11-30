import { openMedia } from "@/lib/media";

export async function GET(request: Request, context: RouteContext<"/anh/[id]">) {
  const { id } = await context.params;
  const url = new URL(request.url);
  const media = await openMedia(id, url.searchParams.get("scope"), url.searchParams.get("proof"));
  const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
  return media ? new Response(media.body, { headers: { ...headers, "Content-Type": media.mime } })
    : new Response(null, { status: 404, headers });
}
