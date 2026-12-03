import writeExcelFile, { type Row, type SheetData } from "write-excel-file/node";
import type { SurveyResponse } from "./survey";
import { surveyImportHeaders, surveyImportSheet, surveyImportTitle } from "./survey-import";
import { surveyKinds } from "./survey-template-input";
import type { SurveyVersion } from "./survey-templates";

export const surveyDownloadHeaders = { "Cache-Control": "private, no-store" };
const workbookStyle = { fontFamily: "Helvetica Neue", fontSize: 10 };

function headerRow(labels: string[]): Row {
  return labels.map(value => ({
    type: String, value, fontWeight: "bold", wrap: true, height: 31,
    backgroundColor: "#E9F0E8", textColor: "#284636", alignVertical: "center",
  }));
}

function excelResponse(file: Buffer, filename: string) {
  return new Response(new Uint8Array(file), { headers: {
    ...surveyDownloadHeaders,
    "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "Content-Disposition": `attachment; filename="${filename}"`,
  } });
}

export async function importTemplateWorkbook() {
  const questions = [
    ["Bạn đã dùng tính năng nào?", surveyKinds.choice, "Có", "Đi chung xe\nGiao hàng\nCả hai\nChưa sử dụng", "Chọn một đáp án."],
    ["Bạn hài lòng với FoxEco ở mức nào?", surveyKinds.scale, "Có", null, "1 là rất không hài lòng. 5 là rất hài lòng."],
    ["Bạn muốn FoxEco cải thiện điều gì?", surveyKinds.paragraph, "Không", null, "Kể ngắn một tình huống cụ thể."],
    ["Bạn muốn gọi tên tính năng mới là gì?", surveyKinds.short, "Không", null, null],
  ];
  const examples: SheetData = [
    [surveyImportTitle, { type: String, value: "Trải nghiệm FoxEco", backgroundColor: "#FFF4D9", fontWeight: "bold" }],
    [],
    headerRow(surveyImportHeaders),
    ...questions.map((row, index) => row.map(value => value === null ? null : ({
      type: String, value, wrap: true, alignVertical: "top" as const, height: index === 0 ? 62 : 20,
    }))),
  ];
  const instructions: SheetData = [
    headerRow(["Bước", "Cách điền file mẫu"]),
    ["1", "Đổi tên bộ khảo sát ở ô B1 trong trang Câu hỏi."],
    ["2", "Giữ nguyên dòng tiêu đề số 3. Thay câu mẫu bằng câu hỏi của anh/chị, mỗi dòng một câu."],
    ["3", `Dùng một trong bốn loại có trong file mẫu. ${Object.values(surveyKinds).join(", ")}.`],
    ["4", "Ở cột Bắt buộc, nhập Có hoặc Không. Với loại Chọn một, nhập mỗi lựa chọn trên một dòng trong cùng một ô."],
    ["5", "Lưu file .xlsx rồi vào Admin, mở Khảo sát và chọn Tạo từ Excel."],
  ].map((row, index) => index ? row.map(cell => ({ type: String, value: String(cell), wrap: true, height: 31, alignVertical: "center" })) : row);
  const file = await writeExcelFile([
    { sheet: surveyImportSheet, data: examples, stickyRowsCount: 3,
      columns: [45, 23, 14, 30, 47].map(width => ({ width })) },
    { sheet: "Hướng dẫn", data: instructions, columns: [{ width: 10 }, { width: 88 }], showGridLines: false },
  ], workbookStyle).toBuffer();
  return excelResponse(file, "foxeco-mau-tao-khao-sat.xlsx");
}

export async function surveyResponseWorkbook(
  { versions, responses, week }: { versions: SurveyVersion[]; responses: SurveyResponse[]; week?: number },
  filename: string,
) {
  const byVersion = new Map<string, SurveyResponse[]>();
  for (const response of responses) {
    const group = byVersion.get(response.survey_version_id);
    if (group) group.push(response);
    else byVersion.set(response.survey_version_id, [response]);
  }
  const sheets = versions.map((version, index) => {
    const questions = version.questions;
    const includeRound = week === undefined;
    const headers = [
      ...(includeRound ? ["Đợt"] : []), "Thời gian gửi (GMT+7)", ...questions.map(question => question.column), "Email liên hệ",
    ];
    const data: SheetData = [headerRow(headers)];
    for (const response of byVersion.get(version.id) ?? []) {
      const values = questions.map(question => {
        const answer = response.answers[question.id];
        if (typeof answer === "number") return { type: Number, value: answer };
        const label = "options" in question ? question.options.find(choice => choice.value === answer)?.label : undefined;
        return { type: String, value: label ?? answer ?? "", wrap: true, alignVertical: "top" as const };
      });
      const vietnamTime = new Date(new Date(response.submitted_at).getTime() + 7 * 3_600_000);
      data.push([
        ...(includeRound ? [{ type: Number, value: response.pilot_week }] : []),
        { type: Date, value: vietnamTime, format: "dd/mm/yyyy hh:mm:ss" },
        ...values,
        { type: String, value: response.contact_email ?? "" },
      ]);
    }
    let sheet = `Bản ${version.version}`;
    if (week !== undefined) {
      sheet = `Đợt ${week}`;
      if (versions.length > 1) {
        const title = version.title.replace(/[\\/?*\[\]:']/g, " ");
        sheet = `${index + 1} ${title.slice(0, 16)} (Bản ${version.version})`.slice(0, 31).trim();
      }
    }
    return {
      sheet, data, stickyRowsCount: 1, showGridLines: false,
      columns: [
        ...(includeRound ? [{ width: 8 }] : []), { width: 23 },
        ...questions.map(question => ({ width: "options" in question ? 31 : 48 })), { width: 34 },
      ],
    };
  });
  return excelResponse(await writeExcelFile(sheets, workbookStyle).toBuffer(), filename);
}
