type RankedItem = { text: string; rank?: number; marker?: string; amount?: string };
export type AwardsBlock = { kind: "heading"; text: string } | { kind: "paragraph"; text: string } |
  { kind: "ranked" | "bullets"; items: RankedItem[] };

const sectionHeading = /^#{1,3}\s+(.+)$/u;
const numbered = /^(?:(\p{Extended_Pictographic}\uFE0F?)\s*)?(\d{1,3})[.)]\s+(.+)$/u;
const medal = /^([🥇🥈🥉🏅])\s+(.+)$/u;
const bullet = /^[-*•]\s+(.+)$/u;
const resultAmount = /^(.+)\s+[–—-]\s+(\d+(?:[.,]\d+)*\s+(?:Gold|lượt))$/iu;

export function formatAwardsArticle(body: string): AwardsBlock[] {
  const blocks: AwardsBlock[] = [];
  let paragraph: string[] = [];
  const flushParagraph = () => {
    if (paragraph.length) blocks.push({ kind: "paragraph", text: paragraph.join("\n") });
    paragraph = [];
  };

  for (const raw of body.replace(/\r\n?/g, "\n").split("\n")) {
    const line = raw.trim();
    if (!line) { flushParagraph(); continue; }
    const heading = sectionHeading.exec(line);
    const rank = numbered.exec(line);
    const podium = rank ? null : medal.exec(line);
    const simple = rank || podium ? null : bullet.exec(line);
    const uppercaseHeading = !rank && !podium && !simple && line.length <= 140 &&
      /\p{Lu}/u.test(line) && !/\p{Ll}/u.test(line) && /\S+\s+\S+/u.test(line);
    if (heading || uppercaseHeading) {
      flushParagraph();
      blocks.push({ kind: "heading", text: heading?.[1] ?? line });
      continue;
    }
    if (!rank && !podium && !simple) { paragraph.push(line); continue; }

    flushParagraph();
    const kind = simple ? "bullets" : "ranked";
    const text = rank?.[3] ?? podium?.[2] ?? simple?.[1] ?? line;
    const amount = kind === "ranked" ? resultAmount.exec(text) : null;
    const item = { text: amount?.[1] ?? text, amount: amount?.[2],
      marker: rank?.[1] ?? podium?.[1], rank: rank ? Number(rank[2]) : undefined };
    const previous = blocks.at(-1);
    if (previous?.kind === kind) previous.items.push(item);
    else blocks.push({ kind, items: [item] });
  }
  flushParagraph();
  return blocks;
}
