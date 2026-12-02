type SurveyChoice = {
  value: string | number;
  label: string;
};

type SurveyQuestion = {
  id: string;
  prompt: string;
  column: string;
  hint?: string;
} & ({ options: SurveyChoice[] } | { maxLength: number });

export const surveyQuestions: SurveyQuestion[] = [
  {
    id: "used_module",
    prompt: "Bạn đã dùng tính năng nào trên FoxEco?",
    column: "Tính năng đã dùng",
    options: [
      { value: "ride", label: "Đi chung xe" },
      { value: "delivery", label: "Giao hàng" },
      { value: "both", label: "Cả hai" },
      { value: "none", label: "Chưa sử dụng" },
    ],
  },
  {
    id: "rating",
    prompt: "Bạn hài lòng với FoxEco ở mức nào?",
    column: "Mức hài lòng (1–5)",
    options: [
      { value: 1, label: "1 · Rất không hài lòng" },
      { value: 2, label: "2 · Không hài lòng" },
      { value: 3, label: "3 · Bình thường" },
      { value: 4, label: "4 · Hài lòng" },
      { value: 5, label: "5 · Rất hài lòng" },
      { value: "not_rated", label: "Chưa đủ trải nghiệm để đánh giá" },
    ],
  },
  {
    id: "favorite",
    prompt: "Bạn thích tính năng nào nhất?",
    column: "Tính năng yêu thích",
    options: [
      { value: "ride", label: "Đi chung xe" },
      { value: "delivery", label: "Giao hàng" },
      { value: "both", label: "Thích cả hai như nhau" },
      { value: "none", label: "Chưa có lựa chọn" },
    ],
  },
  {
    id: "liked",
    prompt: "Điều gì ở FoxEco hữu ích với bạn?",
    column: "Điều hữu ích",
    hint: "Nếu có thể, kể ngắn về một tình huống thực tế.",
    maxLength: 1000,
  },
  {
    id: "needs_improvement",
    prompt: "Bạn gặp vướng mắc ở bước nào hoặc muốn cải thiện điều gì?",
    column: "Vướng mắc hoặc điểm cần cải thiện",
    hint: "Ví dụ, lúc tìm chuyến, tạo đơn hoặc theo dõi trạng thái.",
    maxLength: 1000,
  },
  {
    id: "priority",
    prompt: "Theo bạn, nhóm FoxEco nên ưu tiên cải thiện phần nào?",
    column: "Ưu tiên cải thiện",
    options: [
      { value: "discovery", label: "Tìm chuyến đi hoặc tìm người hỗ trợ giao hàng" },
      { value: "creation", label: "Tạo chuyến đi hoặc tạo đơn giao hàng" },
      { value: "tracking", label: "Thông báo và theo dõi trạng thái" },
      { value: "instructions", label: "Hướng dẫn sử dụng" },
      { value: "other", label: "Khác" },
      { value: "none", label: "Chưa có ý kiến" },
    ],
  },
  {
    id: "proposal",
    prompt: "Bạn muốn FoxEco bổ sung tính năng hoặc cách hỗ trợ nào?",
    column: "Đề xuất tính năng hoặc hỗ trợ",
    hint: "Mô tả việc bạn muốn làm và đề xuất đó sẽ giúp bạn thế nào.",
    maxLength: 1000,
  },
];
