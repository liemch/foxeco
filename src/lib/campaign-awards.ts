export const topPrize = { count: 5, gold: 100 };
export const feedbackPrize = { count: 3, gold: 100 };
export const activityPrize = { count: 5, gold: 100 };

export const weekActivities = {
  1: {
    title: "Kahoot · Cùng nhau hiểu về FoxEco",
    selection: "BTC trao giải cho 5 người đứng đầu bảng kết quả Kahoot đã đối soát.",
  },
  2: {
    title: "Lucky Draw",
    selection: "BTC bốc thăm 5 người từ danh sách đủ điều kiện của tuần 2. Điều kiện tham gia sẽ được công bố trước khi tuần bắt đầu.",
  },
  3: {
    title: "Đơn có BGĐ tham gia",
    selection: "BTC xác minh đơn Giao hàng và chuyến Đi chung xe có Ban Giám đốc tham gia để xét 5 suất. Điều kiện và cách chọn sẽ được công bố trước khi tuần bắt đầu.",
  },
} as const;

export const momentPrizes = [
  {
    title: "Bài có lượt bình chọn cao nhất",
    count: 1,
    gold: 200,
    selection: "BTC ghi nhận lượt bình chọn trên diễn đàn lúc kết thúc tuần 3 và đối soát trước khi công bố.",
  },
  {
    title: "Câu chuyện hay nhất do BTC chọn",
    count: 3,
    gold: 300,
    selection: "BTC ưu tiên chuyện thật có tình huống cụ thể, cho thấy đồng nghiệp đã giúp nhau thế nào và có chi tiết đáng nhớ.",
  },
] as const;

const weeklyPrizes = [topPrize, feedbackPrize, activityPrize];
export const weeklyPrizeBudget = weeklyPrizes.reduce((sum, prize) => sum + prize.count * prize.gold, 0);
export const momentPrizeBudget = momentPrizes.reduce((sum, prize) => sum + prize.count * prize.gold, 0);
export const totalPrizeBudget = weeklyPrizeBudget * Object.keys(weekActivities).length + momentPrizeBudget;
export const totalPrizeCount = weeklyPrizes.reduce((sum, prize) => sum + prize.count, 0) * Object.keys(weekActivities).length
  + momentPrizes.reduce((sum, prize) => sum + prize.count, 0);
