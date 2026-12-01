export const defaultMinigameCopy = {
  title: "Sân chơi FoxEco Đồng Hành",
  summary: "Một chuyến xe có thêm bạn hay một kiện hàng được đồng nghiệp mang giúp đều có thể thành chuyện hay. Trong 3 tuần, cùng kể lại trải nghiệm và góp ý để FoxEco tiện hơn cho mọi người.",
  sharedRules: [
    "Kể lại một lần bạn đi chung xe, gửi hàng hoặc mang đồ giúp đồng nghiệp. Bạn cần gì, hai bên đã giúp nhau thế nào và chi tiết nào khiến bạn nhớ nhất?",
    "Xem hướng dẫn đăng bài trong nhóm trung tâm. Bạn có thể góp ý qua khảo sát của tuần mình tham gia. Kể thật điều gì dễ dùng, chỗ nào còn vướng hoặc điều bạn muốn FoxEco làm tốt hơn.",
  ].join("\n\n"),
};

type RuleSection = { title: string | null; paragraphs: string[] };

export function groupCampaignRules(text: string): RuleSection[] {
  const blocks = text.replace(/\r\n?/g, "\n").trim().split(/\n(?:[ \t]*\n)+/).filter(block => block.trim());
  const sections: RuleSection[] = [];
  let current: RuleSection = { title: null, paragraphs: [] };

  for (const block of blocks) {
    const heading = /^(\d+\.[ \t]+\S[^\n]*)(?:\n([\s\S]+))?$/.exec(block);
    if (heading) {
      if (current.title || current.paragraphs.length) sections.push(current);
      current = { title: heading[1], paragraphs: heading[2] ? [heading[2]] : [] };
    } else {
      current.paragraphs.push(block);
    }
  }
  if (current.title || current.paragraphs.length) sections.push(current);
  return sections;
}
