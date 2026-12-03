import { cleanString, UserError, uuid } from "./config";
import { database } from "./db";
import { defaultSurveyVersionId, type SurveyQuestion } from "./survey-questions";
import { questionDraft, surveyQuestionsFromForm } from "./survey-template-input";

export type SurveyVersion = {
  id: string;
  template_id: string;
  version: number;
  title: string;
  questions: SurveyQuestion[];
};

export async function surveyVersions() {
  return database().query<SurveyVersion>(`
    select * from (
      select distinct on (template_id) id,template_id,version,title,questions
      from foxeco.survey_template_versions order by template_id,version desc
    ) latest order by title,template_id`);
}

export async function surveyVersion(id: string | null) {
  const [version] = await database().query<SurveyVersion>(`
    select id,template_id,version,title,questions from foxeco.survey_template_versions where id=$1`,
    [id ?? defaultSurveyVersionId]);
  return version;
}

export async function saveSurveyTemplate(data: FormData, actor: string) {
  const existingId = data.get("template_id");
  const originalVersion = data.get("original_version");
  if (existingId !== null && (!uuid(existingId) || !uuid(originalVersion))) throw new UserError("Bộ khảo sát chưa hợp lệ.");
  const id = existingId ?? data.get("draft_id");
  if (!uuid(id)) throw new UserError("Bộ khảo sát chưa hợp lệ.");
  const title = cleanString(data, "title", 120, 1);
  const questions = surveyQuestionsFromForm(data.get("questions"));
  await database().transaction(async query => {
    await query("select pg_advisory_xact_lock(hashtextextended('foxeco.survey_template:' || $1::text, 0))", [id]);
    const [latest] = await query<SurveyVersion>(`
      select id,template_id,version,title,questions from foxeco.survey_template_versions
      where template_id=$1 order by version desc limit 1`, [id]);
    if (latest?.title === title &&
      JSON.stringify(latest.questions.map(questionDraft)) === JSON.stringify(questions.map(questionDraft))) return;
    if (existingId !== null && latest?.id !== originalVersion) {
      throw new UserError("Bộ khảo sát đã có phiên bản mới. Tải lại trang trước khi lưu.");
    }
    if (existingId === null && latest) throw new UserError("Bản nháp này đã được lưu. Mở bộ khảo sát trong danh sách để sửa.");
    if (!latest) await query("insert into foxeco.survey_templates (id) values ($1)", [id]);
    await query(`
      insert into foxeco.survey_template_versions (template_id,version,title,questions) values ($1,$2,$3,$4::jsonb)`,
      [id, (latest?.version ?? 0) + 1, title, JSON.stringify(questions)]);
    await query(`
      insert into foxeco.moderation_audit (actor_id,target_id,action) values ($1,$2,$3)`,
      [actor, id, latest ? "survey_template_updated" : "survey_template_created"]);
  });
  return id;
}
