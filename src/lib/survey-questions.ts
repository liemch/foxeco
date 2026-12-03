type SurveyChoice = {
  value: string | number;
  label: string;
};

export type SurveyQuestion = {
  id: string;
  prompt: string;
  column: string;
  hint?: string;
  required?: boolean;
} & ({ options: SurveyChoice[]; scale?: boolean } | { maxLength: number });

export const defaultSurveyVersionId = "45ae11e4-5ae7-4c59-baa5-ee46cebdcdc5";
export const maxSurveyQuestions = 20;

export function surveyQuestionRequired(question: SurveyQuestion) {
  return question.required ?? "options" in question;
}
