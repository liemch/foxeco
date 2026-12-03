import { UserError } from "./config";
import { maxSurveyQuestions, surveyQuestionRequired, type SurveyQuestion } from "./survey-questions";

export const surveyKinds = {
  short: "Trả lời ngắn",
  paragraph: "Đoạn văn",
  choice: "Chọn một",
  scale: "Thang điểm 1–5",
} as const;

export type SurveyQuestionDraft = {
  prompt: string;
  kind: keyof typeof surveyKinds;
  required: boolean;
  options: string;
  hint: string;
  allowUnrated?: boolean;
};

export const emptySurveyQuestion: SurveyQuestionDraft = {
  prompt: "", kind: "short", required: false, options: "", hint: "",
};

export function questionDraft(question: SurveyQuestion): SurveyQuestionDraft {
  return {
    prompt: question.prompt,
    kind: "options" in question ? (question.scale ? "scale" : "choice") : (question.maxLength > 240 ? "paragraph" : "short"),
    required: surveyQuestionRequired(question),
    options: "options" in question && !question.scale ? question.options.map(option => option.label).join("\n") : "",
    hint: question.hint ?? "",
    allowUnrated: "options" in question && !!question.scale && question.options.some(choice => choice.value === "not_rated"),
  };
}

export function surveyDraftQuestion(value: unknown, location: string): SurveyQuestionDraft {
  if (typeof value !== "object" || value === null) throw new UserError(`${location} thiếu nội dung.`);
  const item = value as Record<string, unknown>;
  const prompt = typeof item.prompt === "string" ? item.prompt.trim() : "";
  const hint = typeof item.hint === "string" ? item.hint.trim() : "";
  if (!prompt || prompt.length > 240 || prompt.includes("\u0000")) {
    throw new UserError(`${location} cần nội dung câu hỏi từ 1 đến 240 ký tự.`);
  }
  if (hint.length > 240 || hint.includes("\u0000")) throw new UserError(`${location} có gợi ý dài quá 240 ký tự hoặc ký tự không hợp lệ.`);
  const kind = item.kind;
  if (typeof kind !== "string" || !Object.hasOwn(surveyKinds, kind) || typeof item.required !== "boolean") {
    throw new UserError(`${location} có loại câu hỏi hoặc trạng thái bắt buộc chưa hợp lệ.`);
  }
  let options = "";
  if (kind === "choice") {
    const choices = typeof item.options === "string" ? item.options.split(/\r?\n/).map(option => option.trim()).filter(Boolean) : [];
    if (choices.length < 2 || choices.length > 12 || choices.some(option => option.length > 120 || option.includes("\u0000"))) {
      throw new UserError(`${location} cần từ 2 đến 12 lựa chọn, mỗi lựa chọn tối đa 120 ký tự.`);
    }
    if (new Set(choices.map(option => option.toLocaleLowerCase("vi"))).size !== choices.length) {
      throw new UserError(`${location} có lựa chọn bị trùng.`);
    }
    options = choices.join("\n");
  }
  return { prompt, hint, kind: kind as SurveyQuestionDraft["kind"], required: item.required, options,
    allowUnrated: kind === "scale" && item.allowUnrated === true };
}

export function surveyQuestionFromDraft(draft: SurveyQuestionDraft, id: string): SurveyQuestion {
  const question = { id, prompt: draft.prompt, column: draft.prompt, required: draft.required, hint: draft.hint };
  if (draft.kind === "choice") {
    const labels = draft.options.split(/\r?\n/).map(option => option.trim()).filter(Boolean);
    return { ...question, options: labels.map((label, index) => ({ value: String(index + 1), label })) };
  }
  if (draft.kind === "scale") {
    const options: Array<{ value: number | string; label: string }> = [1, 2, 3, 4, 5].map(value => ({ value, label: String(value) }));
    if (draft.allowUnrated) options.push({ value: "not_rated", label: "Chưa đủ trải nghiệm để đánh giá" });
    return { ...question, scale: true, options };
  }
  return { ...question, maxLength: draft.kind === "short" ? 240 : 1000 };
}

export function surveyQuestionsFromForm(raw: FormDataEntryValue | null) {
  if (typeof raw !== "string" || raw.length > 60000) throw new UserError("Bộ câu hỏi chưa hợp lệ.");
  let drafts: unknown;
  try { drafts = JSON.parse(raw); }
  catch { throw new UserError("Bộ câu hỏi chưa hợp lệ."); }
  if (!Array.isArray(drafts) || !drafts.length || drafts.length > maxSurveyQuestions) {
    throw new UserError(`Mỗi bộ khảo sát cần từ 1 đến ${maxSurveyQuestions} câu hỏi.`);
  }
  return drafts.map((draft, index) =>
    surveyQuestionFromDraft(surveyDraftQuestion(draft, `Câu ${index + 1}`), `q_${index + 1}`));
}
