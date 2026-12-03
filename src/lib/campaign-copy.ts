import { siteName } from "./brand";

export const minigameEligibility = "Minigame chỉ dành cho CBNV thuộc Trung tâm ISC hoặc Trung tâm CDC.";

export const defaultMinigameCopy = {
  title: `Sân chơi ${siteName}`,
  summary: "Một chuyến xe có thêm bạn hay một kiện hàng được đồng nghiệp mang giúp đều có thể thành chuyện hay. Trong 3 đợt, cùng kể lại trải nghiệm và góp ý để FoxEco tiện hơn cho mọi người.",
  firstRoundRules: [
    "1. Chia sẻ Khoảnh khắc trên TechHub\nNhận bài trong Đợt 1. Kể lại một lần bạn đi chung xe, gửi hàng hoặc mang đồ giúp đồng nghiệp.\n\n- Đặt tiêu đề cho câu chuyện.\n- Kể tình huống, đồng nghiệp đã giúp nhau thế nào và chi tiết bạn nhớ nhất.\n- Bài dự thi phải kèm ít nhất một ảnh trải nghiệm thật. Ví dụ ảnh chụp màn hình khi bạn dùng FoxEco, ảnh bạn đi chung xe cùng đồng nghiệp hoặc ảnh lúc giao, nhận hàng.\n- Che số điện thoại, biển số và địa chỉ trên ảnh trước khi đăng.\n- Đăng bài trong mục Cải tiến mỗi ngày trên TechHub và gắn tag FoxEco.\n- Thêm hashtag #ISC ở cuối bài viết.",
    "2. Góp ý thật lòng\nMở khảo sát Đợt 1. Chia sẻ một điều dễ dùng, một chỗ còn vướng hoặc một thay đổi bạn mong muốn.",
    "3. Theo dõi trao giải\nBTC công bố giải Top đơn, Góp ý hay, Lucky Draw và Khoảnh khắc cùng kết quả Đợt 1.",
    "4. Chơi Lucky Draw\nBTC bốc thăm từ danh sách đủ điều kiện của Đợt 1. Xem điều kiện tham gia và lịch bốc thăm trong thông báo của BTC.",
  ].join("\n\n"),
};

export function roundRules(week: number, rules?: string, legacyRules?: string) {
  const text = rules?.trim();
  if (week !== 1) return text || "";
  const existing = text || legacyRules?.trim();
  if (!existing) return defaultMinigameCopy.firstRoundRules;
  return existing
    .replace("Mở khảo sát của đợt bạn tham gia.", "Mở khảo sát Đợt 1.")
    .replace("Giải Top đơn, Góp ý hay và giải hoạt động được trao sau mỗi đợt. Giải Khoảnh khắc công bố cùng kết quả Đợt 1. Xem số Gold và cách xét giải ngay trên trang này.",
      "BTC công bố giải Top đơn, Góp ý hay, Lucky Draw và Khoảnh khắc cùng kết quả Đợt 1.")
    .replace("4. Chơi thêm cùng đồng nghiệp\nĐợt 1 mở màn với Lucky Draw. Xem điều kiện và lịch hoạt động trong phần Lịch Minigame.",
      "4. Chơi Lucky Draw\nBTC bốc thăm từ danh sách đủ điều kiện của Đợt 1. Xem điều kiện tham gia và lịch bốc thăm trong thông báo của BTC.");
}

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
