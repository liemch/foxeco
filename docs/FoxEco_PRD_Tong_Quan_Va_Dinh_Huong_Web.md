# PRD tổng quan FoxEco và định hướng website

FoxEco là ứng dụng tương trợ nội bộ cho CBNV FPT Telecom. Hai trải nghiệm chính là **Giao hàng** và **Đi chung xe**. **FoxEco Kết Nối** là website độc lập để giới thiệu hai tính năng và theo dõi minigame tại ISC. Người xem thể lệ, Khoảnh khắc và Top theo đợt truy cập website trực tiếp. Người thực hiện giao dịch đăng nhập FoxPro bằng SSO nội bộ, còn BTC dùng tài khoản quản trị đã được cấp để cập nhật website.

## Tài liệu yêu cầu

- **Ứng dụng.** `FoxEco v1.1_PRD v1.0 - Di Chung Xe.docx`, phần 1–5 về mục tiêu, đối tượng và quy trình, phần 6–8 về yêu cầu và tiêu chí, phần 9 và 11 về chất lượng và nghiệm thu. Bản Word gốc được lưu cùng tài liệu dự án ngoài repo.
- **Website.** [CR-01](FoxEco_CR-01_Dien_Dan_FPT_Top_Tuan.md) quy định luồng minigame hiện hành, bao gồm thể lệ, nơi đăng bài, khảo sát, bài công bố Khoảnh khắc và Top theo đợt. Dùng PRD ứng dụng để viết nội dung hướng dẫn, và dùng CR-01 cho quy trình của website.

## Ai sử dụng FoxEco

| Đối tượng | Nhu cầu | Điểm bắt đầu |
| --- | --- | --- |
| Người cần đi nhờ | Tìm đồng nghiệp cùng tuyến và hẹn giờ đón | Đi chung xe → Tôi cần đi nhờ, hoặc tìm tin nhận chở trong Bảng tin |
| Người nhận chở | Chia sẻ chỗ trống trên tuyến thường đi và chọn người đi cùng | Đi chung xe → Tôi nhận chở đồng nghiệp, hoặc tìm tin cần đi nhờ trong Bảng tin |
| Người gửi hàng hoặc nhận giao | Nhờ mang giúp kiện hàng hoặc nhận giao trên tuyến phù hợp | Giao hàng → Tôi cần gửi hàng hoặc Tôi nhận giao hàng |
| Người tham gia minigame | Tìm thể lệ, đăng bài trên TechHub, theo dõi Top theo đợt và kết quả | Trang Minigame, Top theo đợt và Khoảnh khắc trên website |
| BTC | Điều hành đợt thi, đồng bộ Top theo đợt và công bố giải | Trang quản trị website |

## Hành trình đi chung xe trong FoxPro

1. CBNV đăng nhập SSO, mở FoxEco và chọn vai trò. Một người có thể đăng tin theo một vai trò và gửi yêu cầu trên tin phù hợp ở vai trò còn lại.
2. Hai loại tin là `RIDE_NEED` (cần đi nhờ) và `RIDE_OFFER` (nhận chở). Chuyến thông thường có văn phòng ở một đầu, theo chiều Đi làm hoặc Về nhà. Người đăng chọn ngày, giờ và các điều kiện theo vai trò. Tin nhận chở có thông tin phương tiện.
3. Người dùng tìm tin trong Bảng tin, xem chi tiết và gửi yêu cầu. Chủ tin chấp nhận một người đi cùng hoặc từ chối. Số điện thoại và biển số chỉ được máy chủ trả về cho người có quyền. Hai bên có thể gọi điện hẹn điểm đón sau khi yêu cầu được chấp nhận.
4. Người chở xác nhận bắt đầu chạy. Khi đã đến nơi, người chở xác nhận đến nơi hoặc người đi nhờ kết thúc chuyến. Hệ thống ghi hai mốc và thông báo hoàn tất cho cả hai.
5. Người đi nhờ có thể gửi một quà cảm ơn biểu trưng cho người chở. Quà mang ý nghĩa ghi nhận giữa đồng nghiệp. Gold của minigame do BTC đối soát và trao theo quy trình chiến dịch.

| Nhóm yêu cầu ứng dụng | Nội dung tham chiếu | Áp dụng trên website |
| --- | --- | --- |
| FR01–FR03 | Chọn loại hình, vai trò và form đăng tin | Dùng đúng tên vai trò. Mỗi thẻ dẫn đến phần giới thiệu tương ứng trên website |
| FR04–FR06 | Bảng tin, yêu thích, chia sẻ, yêu cầu, quyền xem liên hệ và biển số | Hướng dẫn tìm tin và gửi yêu cầu trong FoxPro. Các trang chiến dịch dùng dữ liệu đã duyệt để công bố |
| FR07–FR09 | Bắt đầu, đến nơi, quà cảm ơn và vòng đời tin hoặc chuyến | Giải thích các bước chính bằng nội dung hướng dẫn. Luồng giao dịch do FoxPro xử lý |
| FR10–FR11 | Thông báo, Hoạt động, Tin của tôi, chỉnh sửa và hết hạn | Nội dung tham chiếu khi cần giải thích cách người dùng theo dõi yêu cầu, tin và chuyến |
| FR12 | Trang chủ, linh vật và hai lối vào Giao hàng và Đi chung xe | Đưa hai thẻ tính năng lên trước nội dung minigame, giữ hình minh họa và nhãn giống cách gọi trong ứng dụng |
| FR13 | Lối vào Đi fest theo banner sự kiện | Khi có chiến dịch liên quan, website có thể đăng thông tin sự kiện được BTC xác nhận |

Các trạng thái chính của tin gồm `OPEN`, `MATCHED`, `CLOSED`, `CANCELLED` và `EXPIRED`. Yêu cầu đi từ `PENDING` sang `ACCEPTED` hoặc `REJECTED`. Chuyến đã được chấp nhận đi qua `STARTED` và `ARRIVED`, rồi có thể sang `THANKED`. Đây là hành vi ứng dụng theo FR09. Điều kiện chi tiết nằm trong PRD gốc.

## Phạm vi và hiện trạng website

| Điểm vào | Hành vi trên website | Tiêu chí chấp nhận |
| --- | --- | --- |
| `/` | Giới thiệu minigame, Giao hàng và Đi chung xe | Tiêu đề và thương hiệu hiển thị FoxEco Kết Nối. Hai nút ở đầu trang dẫn đến Minigame và Tìm hiểu FoxEco |
| `/huong-dan` | Giới thiệu FoxEco và dẫn đến hai trang chi tiết | Mỗi thẻ mở đúng trang chi tiết, cả ở trang chủ lẫn trang giới thiệu |
| `/huong-dan/giao-hang` | Giới thiệu gửi hàng, nhận giao và giao nhận | Nêu hai vai trò và các bước giao nhận |
| `/huong-dan/di-chung-xe` | Giới thiệu đi nhờ và nhận chở | Nêu hai vai trò, bước gửi yêu cầu và điều kiện chia sẻ thông tin liên hệ |
| `/minigame` | Hiển thị lịch ba đợt, mỗi đợt từ một đến hai tuần với game, thể lệ, cơ cấu giải và khảo sát riêng. Ưu tiên đợt đang chạy, giữ thể lệ và kết quả của các đợt đã công bố | Đợt 1 có Lucky Draw và nhận bài Khoảnh khắc trong mục Cải tiến mỗi ngày trên TechHub, gắn tag FoxEco và thêm #ISC cuối bài. Đợt 2 và 3 hiển thị Coming soon cho đến khi Đợt 1 kết thúc và BTC công bố đợt tương ứng |
| `/top-tuan` | Hiển thị Top và kết quả khảo sát theo đợt | BTC có thể đồng bộ Google Sheets hằng ngày. Số lượt cộng dồn trong cả đợt và giải được chốt khi đợt kết thúc. Khi nguồn đồng bộ lỗi, trang tiếp tục hiển thị bản Top đã công bố |
| `/khoanh-khac` | Hiển thị một bài công bố giải Khoảnh khắc | Công bố cùng kết quả khi Đợt 1 kết thúc. URL nộp bài trước CR-01 chuyển về trang minigame hoặc đợt liên quan |
| `/admin` | BTC quản lý chiến dịch, tên game, thể lệ, cơ cấu giải, đồng bộ Top theo đợt và công bố kết quả | Chỉ tài khoản BTC có quyền vận hành. Có thể tắt giải Top hoặc Góp ý ở từng đợt |

## Đo hiệu quả pilot

- **Ứng dụng.** Theo dõi số chuyến hoàn thành, tỷ lệ CBNV tham gia, tỷ lệ ghép trước giờ khởi hành, tỷ lệ chuyển từ chấp nhận sang đến nơi và tỷ lệ gửi quà. PRD để trống một số chỉ tiêu định lượng. Đội sản phẩm cần xác nhận ngưỡng trước nghiệm thu. Mục tiêu quyền riêng tư là không có trường hợp tiết lộ thông tin liên hệ trước khi đủ điều kiện.
- **Website.** Đối chiếu lượt xem theo đợt và lượt bấm khảo sát trong trang quản trị với phản hồi Forms và báo cáo FoxEco được phép.
- **Nghiệm thu nội dung.** Kiểm tra trang chủ, trang giới thiệu, đường dẫn nhóm và điều hướng ở chiều rộng 360–430 px. Giữ vùng chạm cho thao tác chính tối thiểu 44 px theo hướng dẫn UX trong PRD. Website không cung cấp liên kết mở FoxPro hoặc chuyển sang ứng dụng.

## Các điểm cần xác nhận khi mở rộng

- **Pilot.** PRD ghi phạm vi một văn phòng và mockup minh họa nhiều địa điểm. Đội sản phẩm xác nhận văn phòng và thời gian trước khi website công bố chi tiết.
- **Phương tiện.** Tóm tắt ưu tiên xe máy, còn form có lựa chọn ô tô, với một người đi nhờ mỗi tin. Xác nhận cấu hình pilot trước khi đưa hạn chế về phương tiện vào hướng dẫn.
- **Đi fest.** FR05 dành `EVENT` cho dữ liệu, còn FR13 mô tả lối vào đặc biệt qua banner trong ứng dụng. Nếu website đăng thông tin chiến dịch, BTC xác nhận lịch và điểm đến trước khi công bố.
