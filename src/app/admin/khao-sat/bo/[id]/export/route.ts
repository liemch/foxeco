import { getAdmin } from "@/lib/auth";
import { surveyTemplateResponsesForExport } from "@/lib/survey";
import { surveyDownloadHeaders, surveyResponseWorkbook } from "@/lib/survey-excel";

export async function GET(_: Request, { params }: RouteContext<"/admin/khao-sat/bo/[id]/export">) {
  if (!await getAdmin()) return new Response("Cần tài khoản BTC để xuất phản hồi.", { status: 403, headers: surveyDownloadHeaders });
  const { id } = await params;
  const survey = await surveyTemplateResponsesForExport(id);
  if (!survey) return new Response("Không tìm thấy bộ khảo sát.", { status: 404, headers: surveyDownloadHeaders });
  return surveyResponseWorkbook(survey, `foxeco-phan-hoi-${id.slice(0, 8)}.xlsx`);
}
