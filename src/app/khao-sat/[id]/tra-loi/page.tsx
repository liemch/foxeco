import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { surveyAction } from "@/app/actions";
import { ActionForm, Submit } from "@/components/action-form";
import { PendingNavigation } from "@/components/nav";
import { SurveyFields } from "@/components/survey-fields";
import { PageHeading } from "@/components/ui";
import { resolveRoundPrizePlan } from "@/lib/campaign-awards";
import { formatDate, uuid } from "@/lib/config";
import { getCampaign, getRounds, roundStatus } from "@/lib/content";
import { defaultSurveyVersionId } from "@/lib/survey-questions";
import { surveyVersion } from "@/lib/survey-templates";

export const metadata: Metadata = { title: "Khảo sát trải nghiệm FoxEco", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function Survey({ params }: PageProps<"/khao-sat/[id]/tra-loi">) {
  const { id } = await params;
  if (!uuid(id)) notFound();
  const [rounds, campaign] = await Promise.all([getRounds(), getCampaign()]);
  const round = rounds.find(item => item.id === id);
  if (!round?.survey_on_hub || !campaign) notFound();
  const status = campaign.status === "closed" ? "ended" : roundStatus(round);
  const version = await surveyVersion(round.survey_version_id);
  if (!version) notFound();
  const feedbackPrize = resolveRoundPrizePlan(round.pilot_week ?? 1, round.prize_plan).feedback.count > 0;

  return <div className="shell page narrow">
    <PageHeading title={version.id === defaultSurveyVersionId ? "Khảo sát trải nghiệm FoxEco" : version.title}
      description={`Đợt ${round.pilot_week} · ${formatDate(round.starts_at)} – ${formatDate(round.ends_at)}`}
      action={<Link href={`/minigame#${round.id}`} className="button outline"><ArrowLeft size={16} aria-hidden="true" /> Về Minigame<PendingNavigation /></Link>} />
    {status === "open" ? <ActionForm className="survey-form surface" action={surveyAction.bind(null, round.id, randomUUID(), version.id)} hideFieldsOnSuccess>
      <p className="muted">Các câu hỏi có dấu * cần được trả lời.</p>
      <SurveyFields questions={version.questions} />
      <label>Email công ty <small>(không bắt buộc)</small>
        <input name="email" type="email" maxLength={254} autoComplete="email" aria-describedby="survey-email-note" />
        <small id="survey-email-note">{feedbackPrize
          ? "Để lại email nếu bạn muốn BTC liên hệ để đối soát giải Góp ý hay."
          : "Để lại email nếu bạn muốn BTC có thể liên hệ về góp ý của bạn."} Chỉ BTC xem được phản hồi.</small>
      </label>
      <Submit>Gửi phản hồi</Submit>
    </ActionForm> : <section className="surface round-detail">
      <h2>{status === "upcoming" ? "Khảo sát chưa mở" : "Đã kết thúc nhận phản hồi"}</h2>
      {status === "upcoming" && <p className="muted">Bắt đầu nhận phản hồi từ {formatDate(round.starts_at, true)}.</p>}
    </section>}
  </div>;
}
