# CR-01 — Thể lệ trên Hub, bài công bố Khoảnh khắc và Top tuần từ Google Drive

CR này cập nhật kế hoạch `FoxEco_Plan_Web_Pilot.md`. Hub hiển thị lịch, thể lệ từng đợt, khảo sát Microsoft Forms, một bài công bố giải Khoảnh khắc và Top tuần theo dữ liệu BTC duyệt.

## Thay đổi trên website

- Trên **Minigame**, BTC soạn thể lệ theo từng đợt. Hub đặt link HTTPS tới nhóm trung tâm trong phần thể lệ. Khảo sát Microsoft Forms có nút riêng.
- Trang **Khoảnh khắc** công bố các giải trong một bài viết duy nhất tại `/khoanh-khac`. Bỏ form tạo/sửa bài, upload, thả tim và hàng đợi duyệt dự thi. Các URL nộp bài cũ chuyển về đợt liên quan hoặc trang minigame. Server/API và quyền ghi trực tiếp của luồng cũ bị khóa. Dữ liệu cũ được lưu trữ.
- Trong **Quản trị**, BTC cấu hình một link nhóm trung tâm cho chiến dịch. Trong mục **Công bố giải**, BTC biên tập và công bố bài Khoảnh khắc, đồng thời đưa các giải Gold đã đối soát vào cùng bài.

## Nguồn Top tuần

Chiến dịch ba tuần dùng [cơ chế Top đơn hợp lệ và Sheet Top đơn](../README.md#cách-chốt-giải). Đặc tả bên dưới vẫn áp dụng cho lịch sử xếp hạng bài viết.

Mặc định danh sách trên Google Drive là **Google Sheets** do BTC quản lý; nếu hiện là Excel, thống nhất chuyển thành Google Sheets trước khi triển khai. Hub chỉ hiển thị danh sách được BTC công bố, không tự tính điểm từ lượt tim, không đọc diễn đàn, không suy ra người nhận Gold từ Top tuần.

| Cột Sheet đề xuất | Quy tắc |
|---|---|
| week_start | YYYY-MM-DD, ngày đầu tuần theo giờ Việt Nam |
| rank | Số nguyên dương, không trùng trong cùng tuần |
| title, display_name | Tên bài và tên hiển thị đã được BTC duyệt |
| forum_post_url | Link bài trên diễn đàn đã được xác nhận |
| score, published | Điểm tùy chọn; chỉ hiển thị các dòng có published = TRUE |

- Đọc một spreadsheet/tab đã cấu hình bằng Sheets API ở phía server với tài khoản được cấp quyền Viewer; để thông tin xác thực trong biến môi trường server. Không mở Sheet công khai, không trả dữ liệu nháp/email về trình duyệt.
- BTC bấm **Đồng bộ Top tuần** trong admin. Hệ thống kiểm tra dữ liệu, sắp theo rank, lấy tối đa 10 mục/tuần, rồi lưu bản hiển thị theo tuần trong Supabase trong một giao dịch. Giữ bản gần nhất nếu lỗi quyền, thiếu cột, link sai hoặc trùng hạng; báo BTC lỗi và hiển thị thời điểm cập nhật. Nếu chưa có bản công bố, hiển thị “BTC chưa công bố Top tuần”. Cho phép chọn tuần cũ.
- Không tự ghi đè bảng điểm cũ bằng nguồn mới hoặc rút toàn bộ Top chỉ vì sheet trống; nếu cần gỡ một tuần đã công bố, BTC dùng thao tác gỡ riêng. Dùng dữ liệu giả cho Preview.

## Thứ tự triển khai và nghiệm thu

1. Thêm cấu hình link nhóm trong thể lệ, trang công bố Khoảnh khắc và vô hiệu hóa luồng nộp bài cũ. Kiểm tra nội dung thể lệ và quyền mở nhóm bằng tài khoản CBNV.
2. Chốt Sheet mẫu, quyền Viewer và phạm vi cột. Thêm luồng đồng bộ và màn Top tuần; hỗ trợ lịch sử, báo lỗi và giữ bản đã công bố.
3. Trên Vercel Preview, kiểm tra link nhóm trong thể lệ, chuyển hướng URL cũ, khóa ghi dự thi, bài công bố giải Gold, khảo sát và việc giữ bản Top khi Sheet gặp lỗi. Khi phát hành, BTC điền link nhóm và đồng bộ tuần đầu.
4. Khi tích hợp Sheet gặp lỗi, Hub hiển thị bản Top gần nhất hoặc trạng thái chưa công bố.

BTC cung cấp link nhóm trung tâm, tên miền của link bài trên Top tuần, URL hoặc ID Google Sheets và tên tab. Tài khoản đọc cần quyền Viewer.

**Tài liệu:** [Google Sheets API — đọc dữ liệu theo vùng](https://developers.google.com/workspace/sheets/api/reference/rest/v4/spreadsheets.values/get).
