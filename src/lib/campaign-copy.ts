import { siteName } from "./brand";

export const defaultMinigameCopy = {
  title: `Sân chơi ${siteName}`,
  summary: "Một chuyến xe có thêm bạn hay một kiện hàng được đồng nghiệp mang giúp đều có thể thành chuyện hay. Trong 3 đợt, cùng kể lại trải nghiệm và góp ý để FoxEco tiện hơn cho mọi người.",
  sharedRules: [
    "1. Kể một chuyện thật\nKể lần bạn đi chung xe, gửi hàng hoặc mang đồ giúp đồng nghiệp. Chi tiết nào khiến bạn nhớ nhất?\n\nĐăng trong đợt tham gia theo hướng dẫn ở nhóm trung tâm. Giữ riêng số điện thoại, biển số và địa chỉ khi chia sẻ bài hoặc ảnh.",
    "2. Góp ý thật lòng\nMở khảo sát của đợt bạn tham gia. Chia sẻ một điều dễ dùng, một chỗ còn vướng hoặc một thay đổi bạn mong muốn.",
    "3. Theo dõi trao giải\nGiải Top đơn, Góp ý hay và giải hoạt động được trao sau mỗi đợt. Giải Khoảnh khắc công bố sau khi chiến dịch kết thúc. Xem số Gold và cách xét giải ngay trên trang này.",
    "4. Chơi thêm cùng đồng nghiệp\nĐợt 1 mở màn với Lucky Draw. Xem điều kiện và lịch hoạt động trong phần Lịch Minigame.",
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
