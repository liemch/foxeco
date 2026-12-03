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

Bộ kiểm thử dùng migration thật trong PGlite. Các trường hợp gồm thể lệ và link TechHub, chặn ghi dữ liệu dự thi cũ, đồng bộ và gỡ Top, lỗi Sheet, khảo sát, quỹ Gold và công bố bài viết.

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

5. Với Preview, dùng Supabase và dữ liệu mẫu riêng. Áp dụng các migration cho project Preview bằng Supabase CLI trước khi thử. Kiểm tra thể lệ có link TechHub, chuyển hướng URL cũ, chặn upload, bài công bố Khoảnh khắc, khảo sát Forms và việc giữ bản Top khi Sheet gặp lỗi.
6. Vercel Production chạy các file mới trong `supabase/migrations/` theo thứ tự và ghi vào lịch sử migration của Supabase. Build dừng nếu bước này lỗi. Khi thêm migration mới, giữ tương thích với bản đang phục vụ vì SQL được áp dụng trước khi Vercel chuyển sang bản mới. BTC kiểm tra CBNV có thể đăng bài trong mục **Cải tiến mỗi ngày** trên TechHub và đồng bộ bảng Top của đợt đầu. [Lịch sử migration Supabase](https://supabase.com/docs/guides/deployment/database-migrations)

## Quy trình BTC

- Trong **Chiến dịch và lịch**, mở từng đợt để nhập tên game, thể lệ, lịch từ 1–2 tuần, ngân sách và cơ cấu giải. Thêm từng giải game với số suất và Gold mỗi suất. Nhập số suất bằng 0 để tắt giải Top hoặc Góp ý. Dùng ô **Thông báo hoặc kết quả game** để công bố lịch chơi hoặc người nhận giải.
- Trong **Quản trị → Khảo sát**, BTC tạo và xem trước bộ câu hỏi, hoặc tải file mẫu XLSX rồi bấm **Tạo từ Excel** để điền bộ câu hỏi từ file. Kiểm tra bản nháp trước khi lưu. Trong **Chiến dịch và lịch → Hình thức khảo sát**, chọn bộ và phiên bản muốn dùng. Bộ 7 câu **Trải nghiệm FoxEco** có sẵn. Với Microsoft Forms, chọn Forms và nhập link.
- Form trên Hub mở và đóng theo giờ của đợt. BTC tải phản hồi theo bộ từ menu **Khảo sát**, hoặc theo đợt từ **Chiến dịch và lịch**. Excel lấy tiêu đề cột từ các câu hỏi đã dùng. Nếu có phản hồi thuộc nhiều phiên bản, mỗi phiên bản có trang tính riêng.
- Trong **Quản trị → Release Notes**, BTC ghi số phiên bản ứng dụng, ngày phát hành, nội dung thay đổi và link cập nhật nếu có. Các phiên bản đã công bố xuất hiện trong **Release Notes** trên menu chính. Bấm **Mở bản công khai** để lấy đường dẫn đến một phiên bản.
- Đợt 1 có Lucky Draw và nhận bài Khoảnh khắc trên TechHub. Nút **Mở TechHub để đăng bài** dẫn đến trang chủ TechHub. CBNV vào mục **Cải tiến mỗi ngày** để đăng bài. BTC có thể thêm link trực tiếp đến mục này trong cấu hình chiến dịch. Đợt 2 và 3 hiện **Coming soon** cho đến khi Đợt 1 kết thúc và BTC công bố đợt tương ứng. Website ưu tiên đợt hiện tại và giữ thể lệ, kết quả của các đợt đã công bố.
- Trong **Top theo đợt**, BTC có thể cập nhật Google Sheets và bấm **Đồng bộ Top theo đợt** mỗi ngày. Giữ cùng mốc `week_start` trong suốt đợt và đánh dấu `published` cho các dòng muốn hiển thị. Website hiện thời điểm đồng bộ gần nhất. Gắn bảng Top đơn với lịch của đợt đã công bố. Kết quả các đợt sau chỉ hiện khi Đợt 1 đã kết thúc. Để gỡ một bảng đã công bố, chọn đợt rồi bấm **Gỡ bảng Top**. Dùng **Công bố lại bảng Top** để khôi phục.
- Với đợt có **Top theo đợt** hoặc **Khảo sát nhận Gold**, BTC chốt giải sau khi đợt kết thúc. Nhập tên hiển thị và số Gold khảo sát đã đối soát vào đợt tương ứng trong **Chiến dịch và lịch**. Website hiển thị kết quả bên dưới bảng **Top theo đợt** khi đợt đã kết thúc. Chỉ BTC được tải phản hồi gốc trên Hub và email liên hệ qua tệp Excel.
- Trong **Công bố giải**, soạn một bài Khoảnh khắc cho cả chiến dịch. Nhập giải Gold, đối soát người nhận và chọn đưa giải vào bài. Website cho phép công bố một bài chung tại `/khoanh-khac` cùng kết quả Đợt 1. BTC trao Gold qua quy trình chiến dịch.
- Trong **Tổng quan**, đối chiếu lượt xem và lượt bấm với phản hồi Forms và số giao dịch trong báo cáo FoxEco được phép. Dữ liệu dự thi cũ được lưu trữ. Lệnh `npm run maintenance:cleanup` chỉ dọn số liệu giới hạn yêu cầu đã cũ.

### Cách chốt giải

- Đợt 1 có **11 suất, tổng 1.100 Gold** dành cho Top đơn hợp lệ, Góp ý hay và Lucky Draw. BTC trao giải Top cho tối đa 3 người có số lượt hợp lệ cao nhất, chọn 3 phản hồi có tình huống và góp ý cụ thể từ Forms, rồi đối soát 5 suất Lucky Draw. Mỗi suất là 100 Gold. BTC tự cấu hình giải Đợt 2 và Đợt 3 theo game được chọn.
- Đối soát Top từ dữ liệu FoxEco. Lấy cả đơn Giao hàng đã giao xong và chuyến Đi chung xe đã đến nơi, tính từ giờ mở đến trước giờ kết thúc đợt theo giờ Việt Nam. Loại bản ghi trùng, dữ liệu thử, bản nháp và giao dịch đã hủy. Mỗi đơn hoặc chuyến ghi nhận một lượt cho người giúp và một lượt cho người được giúp. Dùng loại giao dịch, mã đơn hoặc mã chuyến và mã nhân viên để gộp đúng người và loại trùng.
- Xếp theo số lượt từ cao xuống thấp. Nếu bằng số lượt, ưu tiên người đạt mốc đó sớm hơn. Nếu mốc này trùng nhau, BTC bốc thăm trong nhóm đồng hạng và lưu kết quả. Công bố tên hiển thị, hạng và số lượt qua Sheet. Giữ mã đơn, mã nhân viên và thời điểm đối soát trong dữ liệu nội bộ.
- Với Lucky Draw ở Đợt 1, BTC công bố điều kiện tham gia trước khi mở đợt và chốt danh sách đủ điều kiện trước khi bốc thăm.
- Bài dự thi Khoảnh khắc đăng trong mục **Cải tiến mỗi ngày** trên TechHub và phải có ít nhất một ảnh trải nghiệm thật. Gắn tag **FoxEco** và thêm hashtag **#ISC** ở cuối bài. Khi Đợt 1 kết thúc, lưu số bình chọn để đối soát **1 giải bình chọn 100 Gold**. BTC chọn **2 câu chuyện hay nhất, mỗi giải 200 Gold**. Công bố chung 3 suất trong một bài. Quỹ Khoảnh khắc là **500 Gold**, công bố cùng kết quả Đợt 1.
- Trước khi công bố, đối chiếu từng suất theo cơ cấu giải và quỹ chiến dịch **5.000 Gold**. Khi có đồng hạng hoặc một người đủ điều kiện nhiều hạng mục, áp dụng quy tắc BTC đã công bố. Lưu nguồn đối soát cùng danh sách người nhận để dùng khi trao Gold.

## Sheet mẫu cho Top theo đợt

Dùng Google Sheets riêng tư. Bật Google Sheets API trong project Google Cloud của tài khoản đọc và chia sẻ từng file ở mức **Viewer** cho email tài khoản đọc. Để mặc định quyền truy cập chung là **Restricted**. Chuyển file Excel thành Google Sheets trước khi cấu hình. [Google Sheets API](https://developers.google.com/workspace/sheets/api/reference/rest/v4/spreadsheets.values/get)

Dán dữ liệu giả dưới đây từ ô A1 rồi thay bằng kết quả đối soát. Dùng ngày thứ Hai của tuần lịch chứa ngày bắt đầu đợt theo giờ Việt Nam cho `week_start`. Ví dụ, đợt bắt đầu ngày 02/12/2026 và kéo dài sang tuần tiếp theo vẫn dùng `2026-11-30` cho mọi lần đồng bộ. Hạng liên tiếp từ 1. `valid_orders` là số lượt hợp lệ của mỗi người từ đầu đợt, tính cả Giao hàng và Đi chung xe. Nhập số nguyên dương và xếp giảm dần. Dùng checkbox hoặc TRUE/FALSE cho `published`. Các tuần xếp hạng bài trước đây vẫn đọc được với các cột `title`, `forum_post_url` và `score`. Nếu dùng chung một tab, giữ tiêu đề trong cột A–H và điền `valid_orders` cho các dòng Top đơn.

```tsv
week_start	rank	display_name	valid_orders	published
2026-11-30	1	Linh (mẫu)	12	TRUE
2026-11-30	2	Nam (mẫu)	8	TRUE
2026-11-30	3	An (mẫu)	5	FALSE
```

### Tranh minh họa

Logo và favicon dùng hình hai chú cáo do BTC cung cấp. Banner, ảnh thẻ tính năng và ảnh đại diện video dùng bộ tranh được tạo bằng ImageGen tích hợp, lưu trong `public/illustrations/`.

<details>
<summary>Prompt của bộ tranh FoxEco</summary>

Thêm phần phong cách chung sau dòng mô tả loại ảnh của mỗi prompt.

Original editorial picture-book illustration for FoxEco Kết Nối, a warm, playful Vietnamese workplace community site. Hand-painted opaque gouache plus subtle two-color risograph ink texture on warm paper. Clear, chunky silhouettes and dark espresso drawn outlines, cheeky tightly designed orange-fox characters with white cheeks, dark ear tips, expressive eyebrows, small paws. Charming and humorous like a hand-illustrated local zine, with refined art direction. Palette of fox orange, sun-yellow, baked cream, espresso, a little dusty teal. Bold, flat compositional shapes, soft grain, restrained detail, clear even at tiny thumbnails. No writing, no captions, no lettering, no logo, no watermark, no picture frame. No plastic 3D shading or photorealism.

**Banner Trang chủ.** Use case: illustration-story. Asset type: square hero illustration on right half of FoxEco website masthead. On a cheerful orange ground, two happy fox coworkers in golden-yellow rounded scooter helmets share one retro jade-green scooter. The driver beams and glances ahead, the passenger waves at a familiar coworker offscreen. A small securely strapped kraft parcel rides on the rear rack. Scooter in a readable three-quarter front view, diagonal from left rear to right front, both fox faces clearly visible, two wheels and bodies anatomically plausible. Burnt citrus/orange background, a few large simple road and leafy-courtyard shapes in the corners inspired by Vietnam, one sweep of cream curved track under the wheels, no repeated sparks or artificial bokeh. The main characters, handlebars and helmets fit safely inside the middle 78% both horizontally and vertically for a 5:4 mobile crop. Hero composition has strong scale, a bold silhouette and no need to leave room for text. Square canvas.

**Đi chung xe.** Use case: illustration-story. Asset type: wide Giao thông / Đi chung xe feature thumbnail and video cover. Scene of two orange fox coworkers at a morning pickup point by a leafy Vietnam office entrance, one sitting astride their stationary jade-green scooter in a mustard yellow helmet, offering a second mustard helmet to a smiling fox colleague standing by the other side. Main story is the friendly helmet handoff before the ride. Fox seated has only one pair of paws, fox standing has only one pair of paws. Background of pale sky-blue and dusty teal with cream pavement and one little amber sunrise accent. Side view arranged left to right, subjects span the middle of the wide frame, important details near the center, enough empty margin to crop vertically to 16:9. Strong broad color areas, playful expressions, landscape widescreen 16:9 composition.

**Giao hàng.** Use case: illustration-story. Asset type: wide Giao hàng feature thumbnail and successful delivery video cover. Two cheerful orange fox coworkers completing a delivery, one in a yellow scooter helmet and teal scarf handing a single small taped kraft parcel to another fox who has come to greet them at a Vietnamese office lobby. Look at each other, distinct natural gesture, both characters have exactly one pair of paws, tops of heads and box clear, every important feature in the middle of the frame, no ambiguous duplicate parcel. Secondary background simple terracotta column, warm butter-yellow color and pale cream lobby wall with a small green plant. A simple gracious gesture, cheerful and immediately recognizable when small. Landscape widescreen 16:9 composition with safe margin for a vertical crop.

**Hoàn hàng.** Use case: illustration-story. Asset type: wide thumbnail for the video Xử lý khi không giao được hàng (informative return-of-parcel tutorial). A cheerful orange fox coworker still wearing a mustard scooter helmet has safely returned a single taped kraft parcel to the original sender. The sender, an orange fox wearing a dusty teal crossbody work satchel, receives it with a relieved smile and gives a friendly nod. The box is prominent, readily distinguishable from the bags. A simple looping directional arrow drawn in ochre on a wall in the far background alludes to the return journey, secondary to the scene. Pale clay pink color block and off-white backdrop with a quiet architectural arch and warm ink on paper. Characters from upper knees up, no extra paws, spare side margins, landscape 16:9 composition with central safe margin. This is a different scene from a successful delivery, returning at dusk at a simple office doorway, gentle humor and no stressed expressions.

</details>

Các icon Minigame được tạo bằng ImageGen tích hợp và lưu trong `public/illustrations/minigame/`.

<details>
<summary>Prompt của bộ icon Minigame</summary>

Thêm phần phong cách chung sau dòng mô tả loại ảnh của mỗi prompt.

Playful hand-painted gouache and light risograph grain icon for the Vietnamese FoxEco Kết Nối website. Warm paper texture within the object, bold espresso-brown hand-drawn outlines, highly readable when displayed at 40 pixels. Simple chunky silhouette, one compact centered composition, no extra objects around it, no cast shadow, no backdrop. Square transparent PNG with true alpha all around the icon and ample clear margin. No writing, brand marks, logos or watermark.

**Giải Khoảnh khắc.** Use case: illustration-story. Asset type: Minigame photo prize icon. A tiny cheerful orange fox with cream cheeks peeking over a squat vintage teal camera, its bright round cream lens aimed straight forward. The fox ears and the camera form one very clear bold silhouette. Thin warm cream sticker keyline is okay.

**Kahoot.** Use case: illustration-story. Asset type: Minigame quiz icon. A plum-purple tabletop quiz buzzer with a golden yellow plunger, topped by a single small cream question-mark symbol (?). A jaunty diagonal view, one integrated playful symbol, no lettering and no character. Palette of plum, golden yellow, cream and espresso.

**Lucky Draw.** Use case: illustration-story. Asset type: Minigame lucky draw icon. Two overlapping orange and golden-yellow raffle tickets with notched ends and one big cream five-point star punched into the front ticket. A small teal stripe accents the second ticket. No serial numbers or writing. Tilt the two tickets slightly in opposite directions to look like they were just drawn.

**Đơn có BGĐ tham gia.** Use case: illustration-story. Asset type: Minigame bonus award for completed deliveries or shared rides with leadership participants. A cheerful squat honey-orange kraft parcel tied with one wide dusty-teal ribbon. A large golden star seal on the front reads as an award. The box is seen in three-quarter view and tipped a little, with generous strong shapes, nothing written.

</details>

Ảnh bìa Top theo đợt và Khoảnh khắc được tạo bằng ImageGen tích hợp, lưu ở `public/illustrations/top-theo-dot.webp` và `public/illustrations/khoanh-khac.webp`.

<details>
<summary>Prompt ảnh bìa Top và Khoảnh khắc</summary>

Thêm phần phong cách chung sau dòng mô tả loại ảnh của mỗi prompt.

Original hand-painted gouache picture-book illustration with restrained risograph grain for the FoxEco Kết Nối internal community site. Playful orange fox coworkers with white cheeks, friendly eyebrows and soft brown ink outlines. A confident simple silhouette, warm textured paper, handmade edge, a few broad shapes, no digital plastic, no wild confetti and no overcrowding. Composed as a landscape 4:3 cover that can be understood in a small mobile thumbnail. All important features comfortably inside the edges. No writing, brand marks, printed numbers, UI, or watermark.

**Top theo đợt.** Use case: illustration-story. Asset type: illustrative cover for the community leaderboard. On a bright muted sage and cream office desk, a focused yet cheerful orange fox coworker in a cream shirt checks a simple clipboard. Only two drawn check marks and a small box pictogram on the clipboard. Nearby, one folded gold award ribbon and one tiny tape-sealed kraft parcel. The fox looks satisfied counting up helpful errands, not posing as a winner. Three-quarter close-up, tablet-sized composition, dusty jade, cream, apricot and a golden ribbon. The image is about keeping track of completed kindnesses, no podium, no people standing in ranking positions, no visible scores.

**Khoảnh khắc.** Use case: illustration-story. Asset type: editorial illustration for a community photo-and-story page. In a coral-lit office corner, a joyful orange fox coworker in a dusty jade scarf pins one instant photo to a small cork noticeboard. A second fox with a mustard sweater looks at it and smiles, holding a little vintage jade camera. Two simple instant prints on the board show mini icon-like silhouettes of a helmet and a cardboard box. Photo edges and the two fox faces read clearly; keep the board a background prop, characters fill most of the frame. Late afternoon golden light, toasted peach, cream, teal, warm orange, tender rather than sentimental. No copy or letters on board, tasteful workplace context.

</details>

<details>
<summary>Prompt của bộ ảnh minh họa trước đây</summary>

Use case: photorealistic-natural. Asset type: wide editorial homepage hero photo for a Vietnamese workplace community campaign. Scene: warm contemporary Ho Chi Minh City office entrance and tropical planted sidewalk in late afternoon. Two friendly young adult Vietnamese colleagues, woman in soft yellow and man in forest green with casual trousers, share a small unbranded kraft cardboard parcel beside a parked light mint scooter. A sense of neighborly collaboration and going somewhere together. High-end realistic lifestyle photography, natural skin and hands, natural daylight, deep green foliage, clean cream architecture, subtle film texture. Landscape 3:2, subjects grouped around center-right, comfortably inside frame for responsive crops. Strong sunlit greens and warm yellows, eye level, no typography, no visible logos, no watermarks.

**Linh vật FoxEco.** Use case: stylized-concept. Asset type: right side of a bright community website hero. Create a premium tactile 3D editorial illustration of a joyful original orange fox mascot cruising on a cool mint-green retro scooter with a small kraft package secured behind, a playful olive-green helmet and a tiny leaf neckerchief. Huge fluffy orange and cream tail and happy clear face. Friendly personality, very simple toy-like proportions, rounded shapes with fine felt and matte painted clay texture. Side-three-quarter composition so the scooter is easily readable, angled slightly toward the viewer, centered in the image with the entire headlights and both tires visible, extra space around all sides for cropping. Background: seamless very pale butter-lime studio gradient #eef5b6 and subtle dark olive soft shadow, three tiny stylized leaves in the air, absolutely no lettering or badges. Background quiet and airy. Clean contemporary design brand campaign, sunlit volumetric softness, fine detail. Horizontal 4:3 art area. No text, no logos, no watermarks, no frame.

**Gửi Hàng.** Use case: stylized-concept. Asset type: transparent website feature illustration. An isolated friendly 3D cartoon kraft parcel box with cream paper tape and one tiny deep green leaf-shaped sticker, plus a short sprig growing behind the box and two small floating accent flecks. Slightly angled so its front and top are readable. Tactile matte clay and paper, rounded soft form, high-quality studio render, eco campaign brand artwork, warm golden amber and sharp avocado green. View from front three-quarters. Compose all objects inside the central 78% with comfortable padding. Single compact object, no ground plane, clear alpha background, no text, no letters, no logos, no watermark.

**Đi Chung Xe.** Use case: stylized-concept. Asset type: transparent website feature illustration. An isolated miniature 3D retro motor scooter in eggplant lavender with soft lime green trim and cream wheels, with two separate tiny helmets (one lilac and one honey orange) resting near the seat to suggest a shared ride. Contemporary tactile clay and matte painted toy style, friendly rounded soft shapes, crisp premium studio lighting. Show the full scooter in front three-quarter view pointed slightly left. Centered clean silhouette, all objects entirely in frame with ample transparent margins, no ground plane, no scenery, no text, no logo, no watermark.

</details>
