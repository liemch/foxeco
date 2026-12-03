create table foxeco.survey_templates (
  id uuid primary key
);

create table foxeco.survey_template_versions (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null references foxeco.survey_templates (id),
  version integer not null check (version > 0),
  title text not null check (char_length(title) between 1 and 120),
  questions jsonb not null check (jsonb_typeof(questions) = 'array'
    and jsonb_array_length(questions) between 1 and 20),
  created_at timestamptz not null default statement_timestamp(),
  unique (template_id, version)
);

-- Preserve the original form and the keys already stored with its responses.
insert into foxeco.survey_templates (id) values ('c14b4096-e4d1-41ad-a23a-35da3bf21e90');
insert into foxeco.survey_template_versions (id, template_id, version, title, questions)
values ('45ae11e4-5ae7-4c59-baa5-ee46cebdcdc5', 'c14b4096-e4d1-41ad-a23a-35da3bf21e90', 1, 'Trải nghiệm FoxEco', $questions$
[
  {
    "id": "used_module",
    "prompt": "Bạn đã dùng tính năng nào trên FoxEco?",
    "column": "Tính năng đã dùng",
    "options": [
      {
        "value": "ride",
        "label": "Đi chung xe"
      },
      {
        "value": "delivery",
        "label": "Giao hàng"
      },
      {
        "value": "both",
        "label": "Cả hai"
      },
      {
        "value": "none",
        "label": "Chưa sử dụng"
      }
    ]
  },
  {
    "id": "rating",
    "prompt": "Bạn hài lòng với FoxEco ở mức nào?",
    "column": "Mức hài lòng (1–5)",
    "scale": true,
    "options": [
      {
        "value": 1,
        "label": "1 · Rất không hài lòng"
      },
      {
        "value": 2,
        "label": "2 · Không hài lòng"
      },
      {
        "value": 3,
        "label": "3 · Bình thường"
      },
      {
        "value": 4,
        "label": "4 · Hài lòng"
      },
      {
        "value": 5,
        "label": "5 · Rất hài lòng"
      },
      {
        "value": "not_rated",
        "label": "Chưa đủ trải nghiệm để đánh giá"
      }
    ]
  },
  {
    "id": "favorite",
    "prompt": "Bạn thích tính năng nào nhất?",
    "column": "Tính năng yêu thích",
    "options": [
      {
        "value": "ride",
        "label": "Đi chung xe"
      },
      {
        "value": "delivery",
        "label": "Giao hàng"
      },
      {
        "value": "both",
        "label": "Thích cả hai như nhau"
      },
      {
        "value": "none",
        "label": "Chưa có lựa chọn"
      }
    ]
  },
  {
    "id": "liked",
    "prompt": "Điều gì ở FoxEco hữu ích với bạn?",
    "column": "Điều hữu ích",
    "hint": "Nếu có thể, kể ngắn về một tình huống thực tế.",
    "maxLength": 1000
  },
  {
    "id": "needs_improvement",
    "prompt": "Bạn gặp vướng mắc ở bước nào hoặc muốn cải thiện điều gì?",
    "column": "Vướng mắc hoặc điểm cần cải thiện",
    "hint": "Ví dụ, lúc tìm chuyến, tạo đơn hoặc theo dõi trạng thái.",
    "maxLength": 1000
  },
  {
    "id": "priority",
    "prompt": "Theo bạn, nhóm FoxEco nên ưu tiên cải thiện phần nào?",
    "column": "Ưu tiên cải thiện",
    "options": [
      {
        "value": "discovery",
        "label": "Tìm chuyến đi hoặc tìm người hỗ trợ giao hàng"
      },
      {
        "value": "creation",
        "label": "Tạo chuyến đi hoặc tạo đơn giao hàng"
      },
      {
        "value": "tracking",
        "label": "Thông báo và theo dõi trạng thái"
      },
      {
        "value": "instructions",
        "label": "Hướng dẫn sử dụng"
      },
      {
        "value": "other",
        "label": "Khác"
      },
      {
        "value": "none",
        "label": "Chưa có ý kiến"
      }
    ]
  },
  {
    "id": "proposal",
    "prompt": "Bạn muốn FoxEco bổ sung tính năng hoặc cách hỗ trợ nào?",
    "column": "Đề xuất tính năng hoặc hỗ trợ",
    "hint": "Mô tả việc bạn muốn làm và đề xuất đó sẽ giúp bạn thế nào.",
    "maxLength": 1000
  }
]
$questions$::jsonb);

alter table foxeco.rounds add column survey_version_id uuid references foxeco.survey_template_versions (id);
update foxeco.rounds set survey_version_id = '45ae11e4-5ae7-4c59-baa5-ee46cebdcdc5' where survey_on_hub;

alter table foxeco.survey_responses add column survey_version_id uuid not null
  default '45ae11e4-5ae7-4c59-baa5-ee46cebdcdc5' references foxeco.survey_template_versions (id);
alter table foxeco.survey_responses drop constraint survey_responses_answers_check;
alter table foxeco.survey_responses add constraint survey_responses_answers_check
  check (jsonb_typeof(answers) = 'object' and octet_length(answers::text) <= 150000);
create index survey_responses_version on foxeco.survey_responses (survey_version_id);

alter table foxeco.survey_templates enable row level security;
alter table foxeco.survey_template_versions enable row level security;
revoke all on foxeco.survey_templates, foxeco.survey_template_versions from public;
grant select, insert on foxeco.survey_templates, foxeco.survey_template_versions to foxeco_runtime;
create policy runtime_read on foxeco.survey_templates for select to foxeco_runtime using (true);
create policy runtime_insert on foxeco.survey_templates for insert to foxeco_runtime with check (true);
create policy runtime_read on foxeco.survey_template_versions for select to foxeco_runtime using (true);
create policy runtime_insert on foxeco.survey_template_versions for insert to foxeco_runtime with check (true);
