import { campaignId, cleanString, UserError, uuid } from "./config";
import { published } from "./content";
import { database } from "./db";
import { defaultSurveyVersionId, surveyQuestionRequired } from "./survey-questions";
import { surveyVersion, type SurveyVersion } from "./survey-templates";

type SurveyAnswers = Record<string, string | number>;
export type SurveyResponse = {
  survey_version_id: string;
  pilot_week: number;
  submitted_at: Date;
  contact_email: string | null;
  answers: SurveyAnswers;
};

export async function recordSurveyResponse(roundId: string, submissionId: string, versionId: string, form: FormData) {
  if (!uuid(roundId) || !uuid(submissionId) || !uuid(versionId)) throw new UserError("Khảo sát không hợp lệ.");
  const version = await surveyVersion(versionId);
  if (!version) throw new UserError("Không tìm thấy bộ câu hỏi.");
  const answers: SurveyAnswers = {};
  for (const question of version.questions) {
    const required = surveyQuestionRequired(question);
    if ("options" in question) {
      const raw = form.get(question.id);
      if (!required && (raw === "" || raw === null)) continue;
      const selected = question.options.find(choice => String(choice.value) === raw);
      if (!selected) throw new UserError(`Vui lòng chọn câu trả lời cho câu hỏi “${question.prompt}”`);
      answers[question.id] = selected.value;
    } else {
      if (required || form.has(question.id)) answers[question.id] = cleanString(form, question.id, question.maxLength, required ? 1 : 0);
    }
  }
  const email = form.has("email") ? cleanString(form, "email", 254).toLowerCase() : "";
  if (email && !/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email)) {
    throw new UserError("Vui lòng nhập email hợp lệ hoặc để trống.");
  }

  const { query } = database();
  const [saved] = await query(`
    insert into foxeco.survey_responses (round_id, id, contact_email, answers, survey_version_id)
    select r.id, $2, $3, $4::jsonb, $6
    from foxeco.rounds r join foxeco.campaigns c on c.id=r.campaign_id
    where r.id=$1 and c.id=$5 and r.pilot_week is not null and r.survey_on_hub
      and coalesce(r.survey_version_id,$7)=$6
      and c.status='published' and ${published}
      and r.starts_at <= statement_timestamp() and r.ends_at > statement_timestamp()
    on conflict (round_id, id) do nothing
    returning id`, [roundId, submissionId, email || null, JSON.stringify(answers), campaignId, version.id, defaultSurveyVersionId]);
  if (saved) return;

  // A retried submission keeps the original response, even if the round has just closed.
  const [existing] = await query("select 1 from foxeco.survey_responses where round_id=$1 and id=$2", [roundId, submissionId]);
  if (existing) return;
  const [round] = await query<{ changed: boolean }>(`
    select survey_on_hub and coalesce(survey_version_id,$2) <> $3 as changed
    from foxeco.rounds where id=$1 and campaign_id=$4`, [roundId, defaultSurveyVersionId, version.id, campaignId]);
  if (round?.changed) throw new UserError("Bộ câu hỏi vừa được cập nhật. Vui lòng tải lại trang trước khi gửi.");
  throw new UserError("Khảo sát của đợt này hiện không nhận phản hồi.");
}

export async function surveyResponseCounts() {
  return database().query<{ round_id: string; total: number }>(`
    select s.round_id, count(*)::int total from foxeco.survey_responses s
    join foxeco.rounds r on r.id=s.round_id
    where r.campaign_id=$1 and r.pilot_week is not null group by s.round_id`, [campaignId]);
}

export async function surveyResponsesForExport(roundId: string) {
  if (!uuid(roundId)) return null;
  const { query } = database();
  const [round] = await query<{ pilot_week: number; survey_version_id: string | null }>(`
    select pilot_week,survey_version_id from foxeco.rounds
    where id=$1 and campaign_id=$2 and pilot_week is not null`, [roundId, campaignId]);
  if (!round) return null;
  const responses = await query<SurveyResponse>(`
    select s.submitted_at,s.contact_email,s.answers,s.survey_version_id,r.pilot_week
    from foxeco.survey_responses s join foxeco.rounds r on r.id=s.round_id
    where s.round_id=$1 order by s.submitted_at,s.id`, [roundId]);
  const versions = await responseVersions(responses, round.survey_version_id ?? defaultSurveyVersionId);
  return { week: round.pilot_week, responses, versions };
}

async function responseVersions(responses: SurveyResponse[], emptyVersion: string) {
  const ids = [...new Set(responses.map(response => response.survey_version_id))];
  return database().query<SurveyVersion>(`
    select id,template_id,version,title,questions from foxeco.survey_template_versions
    where id=any($1::uuid[]) order by title,template_id,version`, [ids.length ? ids : [emptyVersion]]);
}

export async function surveyTemplateResponsesForExport(templateId: string) {
  if (!uuid(templateId)) return null;
  const { query } = database();
  const [latest] = await query<{ id: string }>(`
    select id from foxeco.survey_template_versions where template_id=$1 order by version desc limit 1`, [templateId]);
  if (!latest) return null;
  const responses = await query<SurveyResponse>(`
    select s.submitted_at,s.contact_email,s.answers,s.survey_version_id,r.pilot_week
    from foxeco.survey_responses s join foxeco.rounds r on r.id=s.round_id
    join foxeco.survey_template_versions v on v.id=s.survey_version_id
    where v.template_id=$1 and r.campaign_id=$2 and r.pilot_week is not null order by s.submitted_at,s.id`,
    [templateId, campaignId]);
  const versions = await responseVersions(responses, latest.id);
  return { responses, versions };
}
