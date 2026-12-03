import { ArrowUpRight } from "lucide-react";
import { groupCampaignRules, minigameEligibility } from "@/lib/campaign-copy";

export function MinigameRules({ week, rules, techHubHref }: { week: number; rules: string; techHubHref?: string }) {
  const sections = groupCampaignRules(rules);
  const id = `the-le-${week}`;
  return <section className="round-rules rules-article" aria-labelledby={id}>
    <div className="section-heading rules-heading">
      <h4 id={id}>Thể lệ Đợt {week}</h4>
      {techHubHref && <a className="button primary" href={techHubHref} target="_blank" rel="noopener noreferrer">Mở TechHub để đăng bài <ArrowUpRight size={17} aria-hidden="true" /></a>}
    </div>
    <p className="rules-eligibility"><strong>{minigameEligibility}</strong></p>
    {sections.length === 0 && <p className="muted">BTC sẽ cập nhật thể lệ đợt này.</p>}
    <div className="rules-grid">
      {sections.map(({ title, paragraphs }, index) => {
        return <div key={index} className={title ? "rule-card" : "rule-card rule-card-wide"}>
          {title && <h5>{title}</h5>}
          {paragraphs.length > 0 && <div className="rule-card-body">
            {paragraphs.map((paragraph, paragraphIndex) => {
              const items = paragraph.split("\n").map(line => /^[ \t]*-[ \t]+(\S.*)$/.exec(line)?.[1]);
              return items.every(Boolean)
                ? <ul className="rule-list" key={paragraphIndex}>{items.map((item, index) => <li key={index}>{item}</li>)}</ul>
                : <p key={paragraphIndex}>{paragraph}</p>;
            })}
          </div>}
        </div>;
      })}
    </div>
  </section>;
}
