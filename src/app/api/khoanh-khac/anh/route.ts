import { UserError } from "@/lib/config";
import { stageImage } from "@/lib/media";
import { getBrowser, sameOrigin } from "@/lib/session";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return Response.json({ error: "Yêu cầu không hợp lệ." }, { status: 403 });
  if (Number(request.headers.get("content-length")) > 3_200_000) {
    return Response.json({ error: "Mỗi ảnh tối đa 3 MB." }, { status: 413 });
  }
  try {
    const data = await request.formData();
    const file = data.get("file");
    if (!(file instanceof File)) throw new UserError("Chọn ảnh để tải lên.");
    const id = await stageImage(file, String(data.get("roundId") ?? ""), await getBrowser());
    return Response.json({ id }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof UserError) return Response.json({ error: error.message }, { status: 400 });
    console.error("FoxEco image upload failed:", (error as Error).name);
    return Response.json({ error: "Tải ảnh chưa thành công. Bạn có thể thử lại." }, { status: 500 });
  }
}
