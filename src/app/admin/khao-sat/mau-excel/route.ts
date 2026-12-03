import { getAdmin } from "@/lib/auth";
import { importTemplateWorkbook, surveyDownloadHeaders } from "@/lib/survey-excel";

export async function GET() {
  if (!await getAdmin()) return new Response("Cần tài khoản BTC để tải file mẫu.", { status: 403, headers: surveyDownloadHeaders });
  return importTemplateWorkbook();
}
