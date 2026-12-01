# FoxEco Kết Nối

FoxEco là ứng dụng tương trợ nội bộ trên FoxPro, nơi đồng nghiệp có thể đi chung xe hoặc giúp nhau giao hàng. FoxEco Kết Nối là website minigame tại ISC, có trang giới thiệu FoxEco để người đọc tìm hiểu hai tính năng ngay trên web. Website hoạt động độc lập với ứng dụng.

- [PRD tổng quan sản phẩm và định hướng website](docs/FoxEco_PRD_Tong_Quan_Va_Dinh_Huong_Web.md)
- [CR-01 về thể lệ, Khoảnh khắc và Top tuần](docs/FoxEco_CR-01_Dien_Dan_FPT_Top_Tuan.md)

## Chạy thử trên máy

Yêu cầu Node.js 22.15 trở lên. Khi chưa cấu hình Supabase, `npm run dev` tự dùng PostgreSQL nhúng PGlite, lưu dữ liệu trong `.local/`. Cơ sở dữ liệu demo mới có ba đợt mẫu. Tab **Top theo đợt** trong admin có nguồn đồng bộ giả khi chưa cấu hình Google Sheets.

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

Bộ kiểm thử dùng migration thật trong PGlite. Các trường hợp gồm thể lệ và link nhóm trung tâm, chặn ghi dữ liệu dự thi cũ, đồng bộ và gỡ Top, lỗi Sheet, khảo sát, quỹ Gold và công bố bài viết.

## Vercel Preview và Production

1. Tạo project Supabase dành riêng cho Preview trước. Xác nhận project đích trong CLI và dùng `db push --dry-run` để kiểm tra các file trong `supabase/migrations/` trước khi áp dụng. Dùng `supabase/seed.sql` cho Preview khi cần dữ liệu giả. Tạo project Supabase riêng cho Production và chỉ áp dụng migration để bắt đầu với chiến dịch nháp. [Triển khai migration Supabase](https://supabase.com/docs/guides/deployment/database-migrations)
2. Tạo một Postgres login riêng với mật khẩu ngẫu nhiên và cấp `GRANT foxeco_runtime TO <role>`. Schema `foxeco` chỉ phục vụ kết nối máy chủ. Dùng URL Supavisor Transaction pooler có TLS cho biến `DATABASE_URL`, với tên người dùng `<role>.<project-ref>` và host lấy từ mục Connect của Supabase. [Kết nối PostgreSQL trên Supabase](https://supabase.com/docs/guides/database/connecting-to-postgres)
3. Trong Supabase Auth, tắt tự đăng ký và tạo tài khoản BTC qua dashboard. Cấp quyền từng tài khoản bằng SQL sau khi thay UUID bằng ID đã xác nhận. Thu hồi quyền bằng cách đổi `active` thành `false`.

   ```sql
   insert into foxeco.admin_users (user_id)
   values ('<auth-user-uuid>');
   ```

4. Chọn Node.js 22 trở lên, preset Next.js và bật **Automatically expose System Environment Variables** trên Vercel. Lệnh build trong `vercel.json` tự chạy migration trước Next.js ở Production. Điền riêng các biến dưới đây cho hai môi trường. [Cấu hình build Vercel](https://vercel.com/docs/builds/configure-a-build)

   | Biến | Công dụng |
   |---|---|
   | `DATABASE_URL` | Kết nối PostgreSQL phía máy chủ với role đã cấp `foxeco_runtime`. |
   | `FOX_MIGRATION_DATABASE_URL` | Biến bí mật cho **Production**. Chọn **Session pooler** trong mục Connect của cùng project Supabase, dùng cổng 5432 và tài khoản có quyền áp dụng migration. |
   | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Cấu hình Supabase Auth cho BTC. |
   | `SUPABASE_SECRET_KEY` | Khóa máy chủ cho ảnh lưu trữ từ luồng dự thi cũ. |
   | `FOX_SESSION_SECRET` | Bí mật ngẫu nhiên ít nhất 32 ký tự, riêng từng môi trường và ổn định giữa các bản deploy. |
   | `FOX_FPT_FORUM_HOSTS` | Danh sách hostname cho các link bài viết trong bảng Top, phân cách bằng dấu phẩy. |
   | `FOX_GOOGLE_SHEET_ID`, `FOX_GOOGLE_SHEET_TAB` | ID giữa `/d/` và `/edit` trong URL Google Sheets và tên tab. |
   | `FOX_GOOGLE_SERVICE_ACCOUNT_EMAIL`, `FOX_GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY` | Email và khóa PEM của tài khoản chỉ có quyền Viewer trên Sheet. Dùng khóa nhiều dòng hoặc chuỗi chứa `\n`. |
   | `FOX_WEEKLY_TOP_SAMPLE` | Dùng `1` trên Vercel Preview để đồng bộ dữ liệu giả tích hợp sẵn. |

   Các biến `DATABASE_URL`, `SUPABASE_SECRET_KEY`, `FOX_SESSION_SECRET` và khóa tài khoản Google lưu trong Environment Variables của Vercel. Thư mục `.local/` chứa ảnh và cơ sở dữ liệu demo được loại khỏi gói Vercel CLI. Biến `FOX_LOCAL_DEMO` chỉ dùng trên máy.

5. Với Preview, dùng Supabase và dữ liệu mẫu riêng. Áp dụng các migration cho project Preview bằng Supabase CLI trước khi thử. Kiểm tra thể lệ có link nhóm, chuyển hướng URL cũ, chặn upload, bài công bố Khoảnh khắc, khảo sát Forms và việc giữ bản Top khi Sheet gặp lỗi.
6. Vercel Production chạy các file mới trong `supabase/migrations/` theo thứ tự và ghi vào lịch sử migration của Supabase. Build dừng nếu bước này lỗi. Khi thêm migration mới, giữ tương thích với bản đang phục vụ vì SQL được áp dụng trước khi Vercel chuyển sang bản mới. BTC điền link nhóm trung tâm, kiểm tra quyền truy cập và đồng bộ bảng Top của đợt đầu. [Lịch sử migration Supabase](https://supabase.com/docs/guides/deployment/database-migrations)

## Quy trình BTC

- Trong **Chiến dịch và lịch**, nhập thể lệ chung và link nhóm trung tâm một lần. Đặt lịch, ngân sách, chi tiết giải Top, link Forms và chi tiết hoạt động cho từng đợt. Mỗi đợt kéo dài 1–2 tuần. Website hiển thị Kahoot ở đợt 1, Lucky Draw ở đợt 2 và Đơn có BGĐ tham gia ở đợt 3. BTC có thể cập nhật điều kiện, lịch chơi và kết quả của hoạt động ngay trong đợt tương ứng.
- Trong **Top theo đợt**, BTC có thể cập nhật Google Sheets và bấm **Đồng bộ Top theo đợt** mỗi ngày. Giữ cùng mốc `week_start` trong suốt đợt và đánh dấu `published` cho các dòng muốn hiển thị. Website hiện thời điểm đồng bộ gần nhất. Để gỡ một bảng đã công bố, chọn đợt rồi bấm **Gỡ bảng Top**. Dùng **Công bố lại bảng Top** để khôi phục.
- BTC trao **Top theo đợt** và **Khảo sát nhận Gold** sau mỗi đợt. Nhập tên hiển thị và số Gold khảo sát đã đối soát vào đợt tương ứng trong **Chiến dịch và lịch**. Website hiển thị kết quả bên dưới bảng **Top theo đợt** khi đợt đã kết thúc. Microsoft Forms quản lý quyền trả lời. BTC giữ nội dung phản hồi trong Forms.
- Trong **Công bố giải**, soạn một bài Khoảnh khắc cho cả chiến dịch. Nhập giải Gold, đối soát người nhận và chọn đưa giải vào bài. Website cho phép công bố một bài chung tại `/khoanh-khac` sau khi cả ba đợt kết thúc. BTC trao Gold qua quy trình chiến dịch.
- Trong **Tổng quan**, đối chiếu lượt xem và lượt bấm với phản hồi Forms và số giao dịch trong báo cáo FoxEco được phép. Dữ liệu dự thi cũ được lưu trữ. Lệnh `npm run maintenance:cleanup` chỉ dọn số liệu giới hạn yêu cầu đã cũ.

### Cách chốt giải

- Mỗi đợt có **13 suất, tổng 1.300 Gold**. BTC trao giải Top cho tối đa 5 người có nhiều đơn hợp lệ đã hoàn tất nhất, chọn 3 phản hồi có tình huống và góp ý cụ thể từ Forms, rồi đối soát 5 suất của hoạt động của đợt. Mỗi suất là 100 Gold.
- Đối soát Top từ dữ liệu FoxEco. Lấy cả đơn Giao hàng đã giao xong và chuyến Đi chung xe đã đến nơi, tính từ giờ mở đến trước giờ kết thúc đợt theo giờ Việt Nam. Loại bản ghi trùng, dữ liệu thử, bản nháp và giao dịch đã hủy. Mỗi đơn hoặc chuyến ghi nhận một lượt cho người giúp và một lượt cho người được giúp. Dùng loại giao dịch, mã đơn hoặc mã chuyến và mã nhân viên để gộp đúng người và loại trùng.
- Sắp từ số đơn nhiều đến ít. Nếu bằng số đơn, ưu tiên người hoàn tất đơn hợp lệ cuối cùng sớm hơn. Nếu mốc này trùng nhau, BTC bốc thăm trong nhóm đồng hạng và lưu kết quả. Công bố tên hiển thị, hạng và số đơn qua Sheet. Giữ mã đơn, mã nhân viên và thời điểm đối soát trong dữ liệu nội bộ.
- Đợt 1 dùng bảng xếp hạng Kahoot đã đối soát. Đợt 2 chốt danh sách đủ điều kiện trước khi bốc thăm. Đợt 3 xác minh đơn có BGĐ tham gia. BTC công bố điều kiện vào danh sách Lucky Draw và tiêu chí đơn hợp lệ trước khi mở đợt tương ứng. Nếu có hơn 5 đơn hợp lệ, BTC công bố trước cách chọn 5 suất.
- Khi đợt 3 kết thúc, lưu số bình chọn trên diễn đàn để đối soát **1 giải bình chọn 200 Gold**. BTC chọn **3 câu chuyện hay nhất, mỗi giải 300 Gold**. Công bố chung 4 suất trong một bài. Quỹ Khoảnh khắc là **1.100 Gold** cấp cho cả chiến dịch.
- Trước khi công bố, đối chiếu 43 suất với tổng 5.000 Gold. Khi có đồng hạng hoặc một người đủ điều kiện nhiều hạng mục, áp dụng quy tắc BTC đã công bố. Lưu nguồn đối soát cùng danh sách người nhận để dùng khi trao Gold.

## Sheet mẫu cho Top theo đợt

Dùng Google Sheets riêng tư. Bật Google Sheets API trong project Google Cloud của tài khoản đọc và chia sẻ từng file ở mức **Viewer** cho email tài khoản đọc. Để mặc định quyền truy cập chung là **Restricted**. Chuyển file Excel thành Google Sheets trước khi cấu hình. [Google Sheets API](https://developers.google.com/workspace/sheets/api/reference/rest/v4/spreadsheets.values/get)

Dán dữ liệu giả dưới đây từ ô A1 rồi thay bằng kết quả đối soát. Dùng ngày thứ Hai của tuần lịch chứa ngày bắt đầu đợt theo giờ Việt Nam cho `week_start`. Ví dụ, đợt bắt đầu ngày 02/12/2026 và kéo dài sang tuần tiếp theo vẫn dùng `2026-11-30` cho mọi lần đồng bộ. Hạng liên tiếp từ 1. `valid_orders` là tổng số đơn Giao hàng và chuyến Đi chung xe hợp lệ của mỗi người tính từ đầu đợt, nhập số nguyên dương và xếp giảm dần. Dùng checkbox hoặc TRUE/FALSE cho `published`. Các tuần xếp hạng bài trước đây vẫn đọc được với các cột `title`, `forum_post_url` và `score`. Nếu dùng chung một tab, giữ tiêu đề trong cột A–H và điền `valid_orders` cho các dòng Top đơn.

```tsv
week_start	rank	display_name	valid_orders	published
2026-11-30	1	Linh (mẫu)	12	TRUE
2026-11-30	2	Nam (mẫu)	8	TRUE
2026-11-30	3	An (mẫu)	5	FALSE
```

Logo và favicon dùng ảnh hai chú cáo do BTC cung cấp. Các ảnh minh họa được tạo bằng ImageGen. Trang chủ dùng `public/foxeco-mascot-ride.webp`, `public/foxeco-parcel.webp` và `public/foxeco-scooter.webp`. Trang hướng dẫn dùng ảnh đồng nghiệp `public/foxeco-hero.webp`.

<details>
<summary>Prompt tạo ảnh và minh họa</summary>

Use case: photorealistic-natural. Asset type: wide editorial homepage hero photo for a Vietnamese workplace community campaign. Scene: warm contemporary Ho Chi Minh City office entrance and tropical planted sidewalk in late afternoon. Two friendly young adult Vietnamese colleagues, woman in soft yellow and man in forest green with casual trousers, share a small unbranded kraft cardboard parcel beside a parked light mint scooter. A sense of neighborly collaboration and going somewhere together. High-end realistic lifestyle photography, natural skin and hands, natural daylight, deep green foliage, clean cream architecture, subtle film texture. Landscape 3:2, subjects grouped around center-right, comfortably inside frame for responsive crops. Strong sunlit greens and warm yellows, eye level, no typography, no visible logos, no watermarks.

**Linh vật FoxEco.** Use case: stylized-concept. Asset type: right side of a bright community website hero. Create a premium tactile 3D editorial illustration of a joyful original orange fox mascot cruising on a cool mint-green retro scooter with a small kraft package secured behind, a playful olive-green helmet and a tiny leaf neckerchief. Huge fluffy orange and cream tail and happy clear face. Friendly personality, very simple toy-like proportions, rounded shapes with fine felt and matte painted clay texture. Side-three-quarter composition so the scooter is easily readable, angled slightly toward the viewer, centered in the image with the entire headlights and both tires visible, extra space around all sides for cropping. Background: seamless very pale butter-lime studio gradient #eef5b6 and subtle dark olive soft shadow, three tiny stylized leaves in the air, absolutely no lettering or badges. Background quiet and airy. Clean contemporary design brand campaign, sunlit volumetric softness, fine detail. Horizontal 4:3 art area. No text, no logos, no watermarks, no frame.

**Gửi Hàng.** Use case: stylized-concept. Asset type: transparent website feature illustration. An isolated friendly 3D cartoon kraft parcel box with cream paper tape and one tiny deep green leaf-shaped sticker, plus a short sprig growing behind the box and two small floating accent flecks. Slightly angled so its front and top are readable. Tactile matte clay and paper, rounded soft form, high-quality studio render, eco campaign brand artwork, warm golden amber and sharp avocado green. View from front three-quarters. Compose all objects inside the central 78% with comfortable padding. Single compact object, no ground plane, clear alpha background, no text, no letters, no logos, no watermark.

**Đi Chung Xe.** Use case: stylized-concept. Asset type: transparent website feature illustration. An isolated miniature 3D retro motor scooter in eggplant lavender with soft lime green trim and cream wheels, with two separate tiny helmets (one lilac and one honey orange) resting near the seat to suggest a shared ride. Contemporary tactile clay and matte painted toy style, friendly rounded soft shapes, crisp premium studio lighting. Show the full scooter in front three-quarter view pointed slightly left. Centered clean silhouette, all objects entirely in frame with ample transparent margins, no ground plane, no scenery, no text, no logo, no watermark.

</details>
