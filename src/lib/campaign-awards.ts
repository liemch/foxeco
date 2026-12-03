export const defaultCampaignPrizeFund = 5000;

export type PrizeAmount = { count: number; gold: number };
export type NamedPrize = PrizeAmount & { title: string };
export type RoundPrizePlan = {
  top: PrizeAmount;
  feedback: PrizeAmount;
  game: NamedPrize[];
};

export const firstRoundGame = "Lucky Draw";

export const defaultRoundPrizePlan: RoundPrizePlan = {
  top: { count: 3, gold: 100 },
  feedback: { count: 3, gold: 100 },
  game: [{ title: "Giải Lucky Draw", count: 5, gold: 100 }],
};

const emptyRoundPrizePlan: RoundPrizePlan = {
  top: { count: 0, gold: 0 },
  feedback: { count: 0, gold: 0 },
  game: [],
};

export function resolveRoundPrizePlan(week: number, plan?: RoundPrizePlan | null) {
  return plan ?? (week === 1 ? defaultRoundPrizePlan : emptyRoundPrizePlan);
}

export function roundGameTitle(week: number, name?: string) {
  const title = name?.trim();
  if (title && title !== `Đợt ${week}` && title !== `Tuần ${week}`) return title;
  return week === 1 ? firstRoundGame : "";
}

export function roundPrizeItems(plan: RoundPrizePlan) {
  return [
    { title: "Top đơn hợp lệ", ...plan.top },
    { title: "Góp ý hay", ...plan.feedback },
    ...plan.game,
  ].filter(prize => prize.count > 0);
}

export function roundPrizeBudget(plan: RoundPrizePlan) {
  return roundPrizeItems(plan).reduce((sum, prize) => sum + prize.count * prize.gold, 0);
}

export const momentPrizes = [
  {
    title: "Bài có lượt bình chọn cao nhất",
    count: 1,
    gold: 100,
    selection: "BTC chốt lượt bình chọn trên TechHub khi Đợt 1 kết thúc và đối soát trước khi công bố.",
  },
  {
    title: "Câu chuyện hay nhất do BTC chọn",
    count: 2,
    gold: 200,
    selection: "BTC ưu tiên chuyện thật có tình huống cụ thể, cho thấy đồng nghiệp đã giúp nhau thế nào và có chi tiết đáng nhớ.",
  },
] as const;

export const momentPrizeBudget = momentPrizes.reduce((sum, prize) => sum + prize.count * prize.gold, 0);

export function roundPrizeTotal(week: number, plan: RoundPrizePlan) {
  return roundPrizeBudget(plan) + (week === 1 ? momentPrizeBudget : 0);
}
