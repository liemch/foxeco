# FoxEco Hub

Website minigame FoxEco tại ISC. Người tham gia gửi bài dự thi bằng tên hiển thị tự điền. BTC đăng nhập để quản lý lịch, duyệt bài, chốt Top tuần và công bố giải. Giao dịch Gửi Hàng, Đi Chung Xe và việc trao Gold diễn ra ngoài Hub.

## Chạy thử trên máy

Yêu cầu Node.js 22.15 trở lên. Khi chưa cấu hình Supabase, `npm run dev` tự dùng PostgreSQL nhúng PGlite, lưu ảnh trong `.local/` và có sẵn bốn đợt cùng bài giả.

```bash
npm ci
npm run dev -- --hostname 127.0.0.1
```

Mở [http://localhost:3000](http://localhost:3000). Để thử `/admin`, tạo `.env.local` từ `.env.example`, điền một mật khẩu thử vào `FOX_DEMO_ADMIN_PASSWORD` rồi khởi động lại. Email thử là `btc@example.test`. Dữ liệu local lưu qua lần chạy. Đổi `FOX_DEMO_DB_PATH` sang một thư mục mới nếu muốn tạo bộ dữ liệu mẫu khác.

```bash
npm run check
npm test
npm run build
```

Bộ kiểm thử dùng migration thật trong PGlite. Các trường hợp gồm giới hạn đọc trực tiếp, đợt mở và tạm dừng, ảnh chờ duyệt, liên kết quản lý bài, duyệt lại, tim trùng, biên tuần Việt Nam, chốt lặp, lịch và quỹ Gold.

## Vercel Preview và Production

1. Tạo project Supabase dành riêng cho Preview trước. Xác nhận project đích trong CLI và dùng `db push --dry-run` để kiểm tra các file trong `supabase/migrations/` trước khi áp dụng. Dùng `supabase/seed.sql` cho Preview khi cần dữ liệu giả. Tạo project Supabase riêng cho Production và chỉ áp dụng migration để bắt đầu với chiến dịch nháp. [Triển khai migration Supabase](https://supabase.com/docs/guides/deployment/database-migrations)
2. Tạo một Postgres login riêng với mật khẩu ngẫu nhiên và cấp `GRANT foxeco_runtime TO <role>`. Schema `foxeco` chỉ phục vụ kết nối máy chủ. Dùng URL Supavisor Transaction pooler có TLS cho biến `DATABASE_URL`, với tên người dùng `<role>.<project-ref>` và host lấy từ mục Connect của Supabase. [Kết nối PostgreSQL trên Supabase](https://supabase.com/docs/guides/database/connecting-to-postgres)
3. Trong Supabase Auth, tắt tự đăng ký và tạo tài khoản BTC qua dashboard. Cấp quyền từng tài khoản bằng SQL sau khi thay UUID bằng ID đã xác nhận. Thu hồi quyền bằng cách đổi `active` thành `false`.

   ```sql
   insert into foxeco.admin_users (user_id)
   values ('<auth-user-uuid>');
   ```

4. Chọn Node.js 22 trở lên, preset Next.js và lệnh `npm run build`. Có thể dùng `vercel link` rồi `vercel deploy` trong thư mục này để thử Preview khi chưa có Git remote. Khi nối Git để tự triển khai, dùng nhánh Preview cho dữ liệu mẫu và nhánh Production khi môi trường thật sẵn sàng. Điền riêng các biến dưới đây cho hai môi trường. [Triển khai bằng Vercel CLI](https://vercel.com/docs/projects/deploy-from-cli)

   | Biến | Công dụng |
   |---|---|
   | `DATABASE_URL` | Kết nối PostgreSQL phía máy chủ với role đã cấp `foxeco_runtime`. |
   | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Cấu hình Supabase Auth cho BTC. |
   | `SUPABASE_SECRET_KEY` | Khóa máy chủ cho Storage riêng. |
   | `FOX_SESSION_SECRET` | Bí mật ngẫu nhiên ít nhất 32 ký tự, riêng từng môi trường và ổn định giữa các bản deploy. |
   | `FOXPRO_GUIDE_URL`, `FOXPRO_DEEP_LINK` | URL HTTPS hướng dẫn hoặc deep link đã được đội FoxPro duyệt. Có thể để trống để hiển thị hướng dẫn thao tác trong Hub. |
   | `FOXPRO_DEEP_LINK_SCHEME` | Chỉ khai báo khi đội FoxPro cấp một URL có scheme app riêng. |

   Các biến `DATABASE_URL`, `SUPABASE_SECRET_KEY` và `FOX_SESSION_SECRET` lưu trong Environment Variables của Vercel. Thư mục `.local/` chứa ảnh và cơ sở dữ liệu demo được loại khỏi gói Vercel CLI. Biến `FOX_LOCAL_DEMO` chỉ dùng trên máy.

5. BTC vào **Chiến dịch và lịch**, tạo các đợt, điền giờ Việt Nam, thể lệ, ngân sách và link Microsoft Forms. Chọn công bố đợt rồi chuyển chiến dịch sang **Công khai**. Nút khảo sát ghi nhận lượt bấm khi có link hợp lệ. Forms quản lý quyền trả lời và số phản hồi.
6. Nghiệm thu từ hai phiên khách và một tài khoản BTC. Thử trên Android và iOS, gửi một bài có ảnh, xác nhận phiên khách còn lại chỉ thấy bài sau duyệt, kiểm tra sửa bài, khóa nhận bài, tim trùng, chốt tuần và công bố kết quả. Chỉ nhập lịch, quỹ, link và tài khoản thật vào môi trường đã được duyệt.

## Quy trình BTC

- **Duyệt bài.** Mở hàng chờ, kiểm tra nội dung và ảnh. Chọn duyệt, từ chối kèm ghi chú, hoặc ẩn bài. Người dự thi xem trạng thái bằng liên kết riêng nhận khi gửi. Khi tạm dừng nhận bài, bỏ chọn **Cho phép gửi và sửa bài** trong cấu hình chiến dịch.
- **Chốt Top.** Chọn tuần đã kết thúc rồi chốt. Lịch sử giữ thứ hạng và điểm. Bài được ẩn hoặc được duyệt lại dưới nội dung mới sẽ được thay bằng nhãn ẩn trong bản chốt cũ.
- **Công bố giải.** Nhập giải và Gold, đối soát riêng người nhận trước khi chọn công bố. Tên hiển thị của bài có thể trùng. BTC trao Gold qua quy trình ngoài Hub.
- **Thống kê.** Lượt xem là lượt trang lịch ghi nhận cho đợt nổi bật, lượt bấm là số lần mở nút khảo sát. Đối chiếu phản hồi trong Forms và số giao dịch trong báo cáo FoxEco được phép.
- **Dọn ảnh.** Chạy `npm run maintenance:cleanup` với biến của môi trường cần dọn. Lệnh xóa ảnh tải dở đã hết hạn, ảnh gỡ khỏi bài sau một ngày và số liệu giới hạn yêu cầu đã cũ. BTC vận hành thời hạn lưu bài và ảnh đã nộp theo quy định ISC.

Minh họa và ảnh được tạo bằng ImageGen. Trang chủ dùng `public/foxeco-mascot-ride.webp`, `public/foxeco-parcel.webp` và `public/foxeco-scooter.webp`. Trang hướng dẫn dùng ảnh đồng nghiệp `public/foxeco-hero.webp`.

<details>
<summary>Prompt tạo ảnh và minh họa</summary>

Use case: photorealistic-natural. Asset type: wide editorial homepage hero photo for a Vietnamese workplace community campaign. Scene: warm contemporary Ho Chi Minh City office entrance and tropical planted sidewalk in late afternoon. Two friendly young adult Vietnamese colleagues, woman in soft yellow and man in forest green with casual trousers, share a small unbranded kraft cardboard parcel beside a parked light mint scooter. A sense of neighborly collaboration and going somewhere together. High-end realistic lifestyle photography, natural skin and hands, natural daylight, deep green foliage, clean cream architecture, subtle film texture. Landscape 3:2, subjects grouped around center-right, comfortably inside frame for responsive crops. Strong sunlit greens and warm yellows, eye level, no typography, no visible logos, no watermarks.

**Linh vật FoxEco.** Use case: stylized-concept. Asset type: right side of a bright community website hero. Create a premium tactile 3D editorial illustration of a joyful original orange fox mascot cruising on a cool mint-green retro scooter with a small kraft package secured behind, a playful olive-green helmet and a tiny leaf neckerchief. Huge fluffy orange and cream tail and happy clear face. Friendly personality, very simple toy-like proportions, rounded shapes with fine felt and matte painted clay texture. Side-three-quarter composition so the scooter is easily readable, angled slightly toward the viewer, centered in the image with the entire headlights and both tires visible, extra space around all sides for cropping. Background: seamless very pale butter-lime studio gradient #eef5b6 and subtle dark olive soft shadow, three tiny stylized leaves in the air, absolutely no lettering or badges. Background quiet and airy. Clean contemporary design brand campaign, sunlit volumetric softness, fine detail. Horizontal 4:3 art area. No text, no logos, no watermarks, no frame.

**Gửi Hàng.** Use case: stylized-concept. Asset type: transparent website feature illustration. An isolated friendly 3D cartoon kraft parcel box with cream paper tape and one tiny deep green leaf-shaped sticker, plus a short sprig growing behind the box and two small floating accent flecks. Slightly angled so its front and top are readable. Tactile matte clay and paper, rounded soft form, high-quality studio render, eco campaign brand artwork, warm golden amber and sharp avocado green. View from front three-quarters. Compose all objects inside the central 78% with comfortable padding. Single compact object, no ground plane, clear alpha background, no text, no letters, no logos, no watermark.

**Đi Chung Xe.** Use case: stylized-concept. Asset type: transparent website feature illustration. An isolated miniature 3D retro motor scooter in eggplant lavender with soft lime green trim and cream wheels, with two separate tiny helmets (one lilac and one honey orange) resting near the seat to suggest a shared ride. Contemporary tactile clay and matte painted toy style, friendly rounded soft shapes, crisp premium studio lighting. Show the full scooter in front three-quarter view pointed slightly left. Centered clean silhouette, all objects entirely in frame with ample transparent margins, no ground plane, no scenery, no text, no logo, no watermark.

</details>
