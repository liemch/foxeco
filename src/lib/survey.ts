import { campaignId, cleanString, UserError, uuid } from "./config";
import { published } from "./content";
import { database } from "./db";
import { surveyQuestions } from "./survey-questions";

type SurveyAnswers = Record<string, string | number>;
type SurveyResponse = {
  submitted_at: Date;
  contact_email: string | null;
  answers: SurveyAnswers;
};

export async function recordSurveyResponse(roundId: string, submissionId: string, form: FormData) {
  if (!uuid(roundId) || !uuid(submissionId)) throw new UserError("Khảo sát không hợp lệ.");
  const answers: SurveyAnswers = {};
  for (const question of surveyQuestions) {
    if ("options" in question) {
      const selected = question.options.find(choice => String(choice.value) === form.get(question.id));
      if (!selected) throw new UserError(`Vui lòng chọn câu trả lời cho câu hỏi “${question.prompt}”`);
      answers[question.id] = selected.value;
    } else {
      answers[question.id] = form.has(question.id) ? cleanString(form, question.id, question.maxLength) : "";
    }
  }
  const email = form.has("email") ? cleanString(form, "email", 254).toLowerCase() : "";
  if (email && !/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email)) {
    throw new UserError("Vui lòng nhập email hợp lệ hoặc để trống.");
  }

  const { query } = database();
  const [saved] = await query(`
    insert into foxeco.survey_responses (round_id, id, contact_email, answers)
    select r.id, $2, $3, $4::jsonb
    from foxeco.rounds r join foxeco.campaigns c on c.id=r.campaign_id
    where r.id=$1 and c.id=$5 and r.pilot_week is not null and r.survey_on_hub
      and c.status='published' and ${published}
      and r.starts_at <= statement_timestamp() and r.ends_at > statement_timestamp()
    on conflict (round_id, id) do nothing
    returning id`, [roundId, submissionId, email || null, JSON.stringify(answers), campaignId]);
  if (saved) return;

  // A retried submission keeps the original response, even if the round has just closed.
  const [existing] = await query("select 1 from foxeco.survey_responses where round_id=$1 and id=$2", [roundId, submissionId]);
  if (!existing) throw new UserError("Khảo sát của đợt này hiện không nhận phản hồi.");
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
  const [round] = await query<{ pilot_week: number }>(`
    select pilot_week from foxeco.rounds
    where id=$1 and campaign_id=$2 and pilot_week is not null`, [roundId, campaignId]);
  if (!round) return null;
  const responses = await query<SurveyResponse>(`
    select submitted_at, contact_email, answers from foxeco.survey_responses
    where round_id=$1 order by submitted_at, id`, [roundId]);
  return { week: round.pilot_week, responses };
}
