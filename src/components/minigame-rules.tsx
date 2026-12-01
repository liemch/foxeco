import { BookOpen, ClipboardList, Gamepad2, MessagesSquare, Trophy, UsersRound } from "lucide-react";
import { groupCampaignRules } from "@/lib/campaign-copy";

const themes = [
  { tone: "peach", Icon: MessagesSquare },
  { tone: "mint", Icon: ClipboardList },
  { tone: "sun", Icon: Trophy },
  { tone: "violet", Icon: Gamepad2 },
] as const;

export function MinigameRules({ rules, groupUrl }: { rules: string; groupUrl?: string }) {
  const sections = groupCampaignRules(rules);
  return <section className="page-section rules-article" aria-labelledby="the-le">
    <div className="rules-heading">
      <span className="feature-icon" aria-hidden="true"><BookOpen size={23} /></span>
      <h2 id="the-le">Thể lệ chung cho cả 3 tuần</h2>
    </div>
    <div className="rules-grid">
      {sections.map(({ title, paragraphs }, index) => {
        const { tone, Icon } = themes[index % themes.length];
        return <div key={index} className={title ? "rule-card" : "rule-card rule-card-wide"} data-tone={tone}>
          {title && <header className="rule-card-heading">
            <span aria-hidden="true"><Icon size={21} /></span>
            <h3>{title}</h3>
          </header>}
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
    <div className="rules-group">
      {groupUrl
        ? <a className="button primary" href={groupUrl} target="_blank" rel="noopener noreferrer"><UsersRound size={17} aria-hidden="true" /> Mở nhóm trung tâm</a>
        : <p className="muted"><UsersRound size={18} aria-hidden="true" /> BTC sẽ cập nhật link nhóm trung tâm tại đây.</p>}
    </div>
  </section>;
}
