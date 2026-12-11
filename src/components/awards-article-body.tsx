import { formatAwardsArticle } from "@/lib/awards-article-format";
import { webUrl } from "@/lib/config";

function inlineText(text: string) {
  return text.split(/(\*\*[^*\n]+\*\*|https:\/\/[^\s<>"“”]+)/gu).map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return <strong key={index}>{part.slice(2, -2)}</strong>;
    }
    if (!part.startsWith("https://")) return part;
    const target = part.replace(/[.,!?:;)\]]+$/, "");
    const href = webUrl(target);
    return href ? <span key={index}><a href={href.href}>{target}</a>{part.slice(target.length)}</span> : part;
  });
}

export function AwardsArticleBody({ body }: { body: string }) {
  return <div className="awards-story">
    {formatAwardsArticle(body).map((block, index) => {
      if (block.kind === "heading") return <h2 key={index}>{inlineText(block.text)}</h2>;
      if (block.kind === "paragraph") return <p key={index}>{inlineText(block.text)}</p>;
      if (block.kind === "bullets") return <ul className="awards-story-bullets" key={index}>
        {block.items.map(({ text }, row) => <li key={row}>{inlineText(text)}</li>)}
      </ul>;
      return <ol className="awards-story-ranking" role="list" key={index}>
        {block.items.map(({ text, rank, marker, amount }, row) => <li key={row} value={rank}>
          <span className="awards-story-rank" aria-hidden="true">{marker ?? rank ?? row + 1}</span>
          <span className="awards-story-name">{inlineText(text)}</span>
          {amount && <span className="awards-story-amount" data-gold={/gold$/iu.test(amount)}>{amount}</span>}
        </li>)}
      </ol>;
    })}
  </div>;
}
