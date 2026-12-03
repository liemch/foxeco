import { surveyQuestionRequired, type SurveyQuestion } from "@/lib/survey-questions";

export function SurveyFields({ questions, prefix = "question" }: { questions: SurveyQuestion[]; prefix?: string }) {
  return <>{questions.map(question => {
    const required = surveyQuestionRequired(question);
    const hintId = question.hint ? `${prefix}-hint-${question.id}` : undefined;
    const props = { name: question.id, required, "aria-describedby": hintId };
    return <label key={question.id}>
      {question.prompt}{required && <span aria-hidden="true"> *</span>}
      {"options" in question ? <select {...props} defaultValue="">
        <option value="" disabled={required}>Chọn câu trả lời</option>
        {question.options.map(choice => <option value={choice.value} key={choice.value}>{choice.label}</option>)}
      </select> : question.maxLength <= 240 ? <input {...props} type="text" maxLength={question.maxLength} />
        : <textarea {...props} rows={3} maxLength={question.maxLength} />}
      {question.hint && <small id={hintId}>{question.hint}</small>}
    </label>;
  })}</>;
}
