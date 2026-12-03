import { getAdmin } from "@/lib/auth";
import { surveyResponsesForExport } from "@/lib/survey";
import { surveyDownloadHeaders, surveyResponseWorkbook } from "@/lib/survey-excel";

export async function GET(_: Request, { params }: RouteContext<"/admin/khao-sat/[id]/export">) {
  if (!await getAdmin()) return new Response("Cần tài khoản BTC để xuất phản hồi.", { status: 403, headers: surveyDownloadHeaders });
  const { id } = await params;
  const survey = await surveyResponsesForExport(id);
  if (!survey) return new Response("Không tìm thấy đợt khảo sát.", { status: 404, headers: surveyDownloadHeaders });
  return surveyResponseWorkbook(survey, `foxeco-khao-sat-dot-${survey.week}.xlsx`);
}
