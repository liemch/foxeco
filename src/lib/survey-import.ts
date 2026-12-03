import { UserError } from "./config";
import { maxSurveyQuestions } from "./survey-questions";
import { surveyDraftQuestion, surveyKinds, type SurveyQuestionDraft } from "./survey-template-input";

export const surveyImportSheet = "Câu hỏi";
export const surveyImportTitle = "Tên bộ khảo sát";
export const surveyImportHeaders = ["Câu hỏi", "Loại câu hỏi", "Bắt buộc", "Lựa chọn", "Gợi ý"];
export const maxSurveyImportBytes = 1024 * 1024;

export function parseSurveyImport(rows: unknown[][]) {
  const [metadata, , headers, ...body] = rows;
  if (metadata?.[0] !== surveyImportTitle || !surveyImportHeaders.every((header, index) => headers?.[index] === header)) {
    throw new UserError("File chưa đúng mẫu. Tải file Excel mẫu và giữ nguyên tiêu đề ở dòng 1 và dòng 3.");
  }
  const title = typeof metadata[1] === "string" ? metadata[1].trim() : "";
  if (!title || title.length > 120) throw new UserError("Nhập tên bộ khảo sát từ 1 đến 120 ký tự ở ô B1.");
  const questions: SurveyQuestionDraft[] = [];
  const kinds = Object.entries(surveyKinds);
  for (const [index, cells] of body.entries()) {
    if (cells.every(cell => cell === null || cell === "" || cell === undefined)) continue;
    const [prompt, type, rawRequired, options, hint] = cells;
    const location = `Dòng ${index + 4}`;
    const kind = typeof type === "string" ? kinds.find(([, label]) => label.toLocaleLowerCase("vi") === type.trim().toLocaleLowerCase("vi"))?.[0] : undefined;
    if (!kind) throw new UserError(`${location} có loại câu hỏi chưa hợp lệ.`);
    const requiredText = typeof rawRequired === "string" ? rawRequired.trim().toLocaleLowerCase("vi") : rawRequired;
    if (![null, undefined, "", "có", "không", true, false].includes(requiredText as string | boolean | null | undefined)) {
      throw new UserError(`${location} cần nhập Có hoặc Không ở cột Bắt buộc.`);
    }
    if (hint != null && typeof hint !== "string") throw new UserError(`${location} cần nhập gợi ý dưới dạng chữ.`);
    questions.push(surveyDraftQuestion({ prompt, kind, required: requiredText === "có" || requiredText === true, options, hint }, location));
    if (questions.length > maxSurveyQuestions) throw new UserError(`File mẫu hỗ trợ tối đa ${maxSurveyQuestions} câu hỏi.`);
  }
  if (!questions.length) throw new UserError("Điền ít nhất một câu hỏi từ dòng 4.");
  return { title, questions };
}
