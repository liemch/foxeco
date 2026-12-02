import writeExcelFile, { type SheetData } from "write-excel-file/node";
import { getAdmin } from "@/lib/auth";
import { asLocalInput } from "@/lib/config";
import { surveyResponsesForExport } from "@/lib/survey";
import { surveyQuestions } from "@/lib/survey-questions";

const noStore = { "Cache-Control": "private, no-store" };

export async function GET(_: Request, { params }: RouteContext<"/admin/khao-sat/[id]/export">) {
  if (!await getAdmin()) return new Response("Cần tài khoản BTC để xuất phản hồi.", { status: 403, headers: noStore });
  const { id } = await params;
  const survey = await surveyResponsesForExport(id);
  if (!survey) return new Response("Không tìm thấy đợt khảo sát.", { status: 404, headers: noStore });

  const headers = ["Thời gian gửi (GMT+7)", ...surveyQuestions.map(question => question.column), "Email liên hệ"];
  const rows: SheetData = [headers.map(value => ({ type: String, value, fontWeight: "bold", wrap: true }))];
  for (const response of survey.responses) {
    const values = surveyQuestions.map(question => {
      const answer = response.answers[question.id];
      if (typeof answer === "number") return answer;
      return "options" in question ? question.options.find(choice => choice.value === answer)?.label ?? answer : answer;
    });
    rows.push([
      { type: String, value: asLocalInput(response.submitted_at).replace("T", " ") },
      ...values.map(value => typeof value === "number" ? { type: Number, value } :
        { type: String, value: value ?? "", wrap: true, alignVertical: "top" as const }),
      { type: String, value: response.contact_email ?? "" },
    ]);
  }

  const file = await writeExcelFile(rows, {
    sheet: `Đợt ${survey.week}`,
    stickyRowsCount: 1,
    columns: [{ width: 22 }, ...surveyQuestions.map(question => ({ width: "options" in question ? 30 : 46 })), { width: 34 }],
  }).toBuffer();
  return new Response(new Uint8Array(file), { headers: {
    ...noStore,
    "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "Content-Disposition": `attachment; filename="foxeco-khao-sat-dot-${survey.week}.xlsx"`,
  } });
}
