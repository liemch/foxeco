update foxeco.campaigns set status = 'published', participation_group_url = 'https://group.example.test/foxeco'
where id = '76d1eca0-8f42-4d08-ac30-39865dfa27a1';

insert into foxeco.admin_users (user_id)
values ('5783d454-b5d6-47aa-9020-fa8759973c01') on conflict do nothing;

with today as (
  select (date_trunc('week', clock_timestamp() at time zone 'Asia/Ho_Chi_Minh')
    at time zone 'Asia/Ho_Chi_Minh') as monday
)
insert into foxeco.rounds
  (id, campaign_id, name, goal, rules, awards, announcement, starts_at, ends_at, gold_budget, published_at, survey_url)
select
  data.id::uuid, '76d1eca0-8f42-4d08-ac30-39865dfa27a1', data.name, data.goal,
  'Trải nghiệm Gửi Hàng hoặc Đi Chung Xe trên FoxPro. Gửi câu chuyện dự thi trong thời gian mở đợt. Theo dõi hướng dẫn của BTC trong nhóm trung tâm.',
  'Lucky, trải nghiệm và góp ý. BTC xác nhận người nhận trước khi công bố.',
  case when data.n = 1 then 'Đợt đầu đang nhận bài dự thi.' else '' end,
  today.monday + make_interval(days => (data.n - 1) * 14),
  today.monday + make_interval(days => data.n * 14),
  data.budget, clock_timestamp(),
  case when data.n = 1 then 'https://forms.office.com/r/foxeco-demo' end
from today cross join (values
  (1, 'e4da4cdf-3990-49b1-8dd7-a4a8609a9581', 'Khởi động cùng FoxEco', 'Trải nghiệm tính năng và kể lại khoảnh khắc đầu tiên.', 1000),
  (2, 'e4da4cdf-3990-49b1-8dd7-a4a8609a9582', 'Chia sẻ hành trình', 'Khám phá những tuyến đường có thể đi chung.', 1200),
  (3, 'e4da4cdf-3990-49b1-8dd7-a4a8609a9583', 'Kết nối đồng nghiệp', 'Chia sẻ cách bạn và đồng nghiệp hỗ trợ nhau.', 1300),
  (4, 'e4da4cdf-3990-49b1-8dd7-a4a8609a9584', 'Góp ý cho FoxEco', 'Đề xuất thay đổi từ trải nghiệm thực tế.', 1500)
) as data(n,id,name,goal,budget)
on conflict do nothing;

insert into foxeco.posts (id,round_id,author_name,author_browser_id,manage_token_hash,category,body,status,created_at,approved_at)
values
('154f82d5-851e-4fd7-bfd1-d9aca17516a1','e4da4cdf-3990-49b1-8dd7-a4a8609a9581','Linh (bài mẫu)',gen_random_uuid(),'seed','gui-hang','Một lần gửi tài liệu sang văn phòng khác, mình tìm được đồng nghiệp đi cùng tuyến. Hẹn nhau ở sảnh và giao nhận rất nhanh.','approved',clock_timestamp(),clock_timestamp()),
('154f82d5-851e-4fd7-bfd1-d9aca17516a2','e4da4cdf-3990-49b1-8dd7-a4a8609a9581','Nam (bài mẫu)',gen_random_uuid(),'seed','di-chung-xe','Đi chung xe sáng thứ Hai giúp tụi mình có thời gian nói chuyện trước khi đến văn phòng. Lần sau mình sẽ đăng tuyến sớm hơn.','approved',clock_timestamp(),clock_timestamp()),
('154f82d5-851e-4fd7-bfd1-d9aca17516a3','e4da4cdf-3990-49b1-8dd7-a4a8609a9581','An (bài mẫu)',gen_random_uuid(),'seed','gui-hang','Hẹn nhận bưu kiện ở sảnh vừa tiện đường vừa giảm thời gian chờ. Mình muốn thử lại vào tuần tới.','pending',clock_timestamp(),null)
on conflict do nothing;

insert into foxeco.reactions (post_id,browser_id)
select case when n <= 3 then '154f82d5-851e-4fd7-bfd1-d9aca17516a1'::uuid
  else '154f82d5-851e-4fd7-bfd1-d9aca17516a2'::uuid end, gen_random_uuid()
from generate_series(1,5) as n
where not exists (select 1 from foxeco.reactions);
