"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, FileUp, Plus, Trash2 } from "lucide-react";
import { surveyTemplateAction } from "@/app/actions";
import { ActionForm, Submit } from "@/components/action-form";
import { SurveyFields } from "@/components/survey-fields";
import { UserError } from "@/lib/config";
import { maxSurveyImportBytes, parseSurveyImport, surveyImportSheet } from "@/lib/survey-import";
import { maxSurveyQuestions, type SurveyQuestion } from "@/lib/survey-questions";
import { emptySurveyQuestion, questionDraft, surveyKinds, surveyQuestionFromDraft, type SurveyQuestionDraft } from "@/lib/survey-template-input";

type Draft = SurveyQuestionDraft & { key: string };
type InitialSurvey = { templateId: string; versionId: string; title: string; questions: SurveyQuestion[] };

export function SurveyEditor({ initial, draftId }: { initial?: InitialSurvey; draftId?: string }) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [questions, setQuestions] = useState<Draft[]>(() => initial
    ? initial.questions.map(question => ({ ...questionDraft(question), key: question.id }))
    : [{ ...emptySurveyQuestion, key: "new" }]);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState("");
  const [importStatus, setImportStatus] = useState("");

  function updateQuestion(key: string, changes: Partial<SurveyQuestionDraft>) {
    setQuestions(current => current.map(question => question.key === key ? { ...question, ...changes } : question));
  }

  function moveQuestion(index: number, offset: number) {
    setQuestions(current => {
      const moved = [...current];
      [moved[index], moved[index + offset]] = [moved[index + offset], moved[index]];
      return moved;
    });
  }

  async function importWorkbook(file: File) {
    setImportError("");
    setImportStatus("");
    if (!file.name.toLowerCase().endsWith(".xlsx") || file.size > maxSurveyImportBytes) {
      setImportError("Chọn file Excel .xlsx tối đa 1 MB.");
      return;
    }
    setImporting(true);
    try {
      const { readSheet } = await import("read-excel-file/browser");
      const data = parseSurveyImport(await readSheet(file, surveyImportSheet));
      setTitle(data.title);
      setQuestions(data.questions.map(question => ({ ...question, key: crypto.randomUUID() })));
      setImportStatus(`Đã nhập ${data.questions.length} câu hỏi. Kiểm tra bản nháp rồi bấm Lưu bộ khảo sát.`);
    } catch (error) {
      setImportError(error instanceof UserError ? error.message : "Không đọc được trang Câu hỏi. Hãy tải lại file mẫu .xlsx.");
    } finally {
      setImporting(false);
    }
  }

  return <div className="admin-stack">
    {!initial && <div id="nhap-excel" className="survey-import">
      <label><FileUp size={17} aria-hidden="true" /> Tạo từ Excel
        <input type="file" accept=".xlsx" disabled={importing} onChange={event => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void importWorkbook(file);
        }} />
      </label>
      <p className="muted">File nhập sẽ điền tên và câu hỏi vào bản nháp.</p>
      {importing && <p role="status">Đang đọc file Excel…</p>}
      {importError && <p className="form-error" role="alert">{importError}</p>}
      {importStatus && <p className="form-success" role="status">{importStatus}</p>}
    </div>}
    <ActionForm action={surveyTemplateAction} className="admin-form">
      {initial ? <>
        <input type="hidden" name="template_id" value={initial.templateId} />
        <input type="hidden" name="original_version" value={initial.versionId} />
      </> : <input type="hidden" name="draft_id" value={draftId} />}
      <input type="hidden" name="questions" value={JSON.stringify(questions)} />
      <label>Tên bộ khảo sát
        <input name="title" required maxLength={120} value={title} onChange={event => setTitle(event.target.value)} />
      </label>
      {questions.map((question, index) => <fieldset key={question.key} className="survey-question-editor">
        <legend>Câu {index + 1}</legend>
        <label>Nội dung câu hỏi
          <input required maxLength={240} value={question.prompt} onChange={event => updateQuestion(question.key, { prompt: event.target.value })} />
        </label>
        <div className="form-grid">
          <label>Loại câu hỏi
            <select value={question.kind} onChange={event => updateQuestion(question.key, { kind: event.target.value as SurveyQuestionDraft["kind"] })}>
              {Object.entries(surveyKinds).map(([kind, label]) => <option key={kind} value={kind}>{label}</option>)}
            </select>
          </label>
          <label className="check-label"><input type="checkbox" checked={question.required}
            onChange={event => updateQuestion(question.key, { required: event.target.checked })} /> Bắt buộc trả lời</label>
        </div>
        {question.kind === "choice" && <label>Lựa chọn <small>(mỗi dòng một lựa chọn)</small>
          <textarea rows={3} required maxLength={1600} value={question.options} onChange={event => updateQuestion(question.key, { options: event.target.value })} />
        </label>}
        {question.kind === "scale" && <label className="check-label"><input type="checkbox" checked={question.allowUnrated ?? false}
          onChange={event => updateQuestion(question.key, { allowUnrated: event.target.checked })} /> Thêm lựa chọn “Chưa đủ trải nghiệm để đánh giá”</label>}
        <label>Gợi ý trả lời <small>(tùy chọn)</small>
          <input maxLength={240} value={question.hint} onChange={event => updateQuestion(question.key, { hint: event.target.value })} />
        </label>
        <div className="actions">
          <button type="button" className="button outline" disabled={index === 0} onClick={() => moveQuestion(index, -1)}>
            <ArrowUp size={16} aria-hidden="true" /> Lên
          </button>
          <button type="button" className="button outline" disabled={index === questions.length - 1} onClick={() => moveQuestion(index, 1)}>
            <ArrowDown size={16} aria-hidden="true" /> Xuống
          </button>
          <button type="button" className="button danger" disabled={questions.length === 1}
            onClick={() => setQuestions(current => current.filter(item => item.key !== question.key))}>
            <Trash2 size={16} aria-hidden="true" /> Xóa câu
          </button>
        </div>
      </fieldset>)}
      <div className="actions">
        <button type="button" className="button outline" disabled={questions.length >= maxSurveyQuestions}
          onClick={() => setQuestions(current => [...current, { ...emptySurveyQuestion, key: crypto.randomUUID() }])}>
          <Plus size={17} aria-hidden="true" /> Thêm câu hỏi
        </button>
        <Submit>Lưu bộ khảo sát</Submit>
      </div>
    </ActionForm>
    {questions.some(question => question.prompt.trim()) && <details className="survey-preview">
      <summary>Xem trước bộ câu hỏi</summary>
      <div>
        <h3>{title || "Bộ khảo sát mới"}</h3>
        <SurveyFields prefix="preview" questions={questions.filter(question => question.prompt.trim())
          .map(question => surveyQuestionFromDraft(question, question.key))} />
      </div>
    </details>}
  </div>;
}
