import { ArrowUpRight } from "lucide-react";
import { groupCampaignRules } from "@/lib/campaign-copy";

export function MinigameRules({ rules, groupUrl }: { rules: string; groupUrl?: string }) {
  const sections = groupCampaignRules(rules);
  return <section className="page-section rules-article" aria-labelledby="the-le">
    <div className="section-heading rules-heading">
      <h2 id="the-le">Thể lệ chung cho cả 3 đợt</h2>
      {groupUrl && <a className="button primary" href={groupUrl} target="_blank" rel="noopener noreferrer">Mở nhóm trung tâm <ArrowUpRight size={17} aria-hidden="true" /></a>}
    </div>
    <div className="rules-grid">
      {sections.map(({ title, paragraphs }, index) => {
        return <div key={index} className={title ? "rule-card" : "rule-card rule-card-wide"}>
          {title && <h3>{title}</h3>}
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
    {!groupUrl && <p className="rules-group muted">BTC sẽ cập nhật link nhóm trung tâm tại đây.</p>}
  </section>;
}
