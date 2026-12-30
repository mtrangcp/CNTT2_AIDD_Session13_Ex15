# Nhật ký giao việc

## 1. Lời giao đã dùng

| Lần | Lời giao (chép nguyên văn) | Agent trả về gì | Bạn kiểm thế nào |
|---|---|---|---|
| 1 | Đọc docs/release-gate.md và AGENTS.md trong E:/HK4_RA/AI_Driven/ss13/ex15/app. Thực hiện pha chỉ viết phép kiểm cho Session 13 Bài 15: tạo tests/release-gate.test.js và thêm npm run release:gate (node --test tests/release-gate.test.js) trong package.json. Tận dụng tests/server-helper.js; có thể mở rộng helper tùy chọn env nhưng luôn khóa DB_PATH vào thư mục tạm. Kiểm theo G1–G4, báo kết quả baseline từng phép kiểm, dừng trước khi sửa server hoặc commit. G1 kiểm JSON hỏng/kiểu mảng ở từng route và server còn sống; G2 dùng byte UTF-8 đúng 16384/16385, cả 3 route ghi và một request theo từng phần; G3 so các tiến trình TZ UTC, America/Los_Angeles, Asia/Ho_Chi_Minh với đồng hồ cố định gần đổi ngày ở Việt Nam; G4 giữ dữ liệu khi đổi/hủy và không ghi khi trùng. Chỉ dùng dữ liệu tạm, input nhỏ trong kiểm thử phòng vệ, không sửa mã sản phẩm, không commit. Workspace có quyền ghi ss11; nếu cần dùng PowerShell require_escalated với đúng đường dẫn ss13/ex15/app đã được user yêu cầu. Gửi tôi danh sách tệp và kết quả. | Thêm lệnh, bộ kiểm và hỗ trợ môi trường test. G1, G2 trượt. G3, G4 đạt. | Đọc mã test, kiểm DB_PATH do helper đặt, chạy lại và commit riêng kết quả baseline. |
| 2 | Thực hiện duy nhất sửa G1 trong E:/HK4_RA/AI_Driven/ss13/ex15/app. Đọc thay đổi đã commit. Sửa server để các route ghi dùng bộ đọc JSON đối tượng chung, từ chối JSON lỗi hoặc giá trị không phải đối tượng với HTTP 400, giữ hủy không thân và các hành vi hợp lệ. Có thể đặt helper trong server/request-body.js để G2 bổ sung giới hạn sau. Chưa thêm giới hạn dung lượng, chưa sửa test, chưa commit. Chạy `npm run release:gate`: mong G1/G3/G4 đạt, G2 vẫn lỗi; báo kết quả rồi dừng. | Thêm bộ đọc đối tượng JSON, dùng chung cho các route ghi. | G1 đạt và G2 vẫn trượt. Diff test trống. Commit `6679a74`. |
| 3 | Sửa riêng G2 từ commit 6679a74 trong E:/HK4_RA/AI_Driven/ss13/ex15/app. Giới hạn thân HTTP 16 KiB theo số byte Buffer, chặn dựa trên Content-Length khi có và chặn cả dữ liệu gửi từng phần trước khi parse/ghi; tôn trọng ranh giới đúng 16384 và trả JSON 413 qua các route hiện có. Bảo đảm trả 413 được tới client khi ngắt đọc thân (có thể dùng iterator destroyOnReturn:false hoặc cách tương đương) và giới hạn bộ nhớ. Không sửa test, không commit. Chạy cổng và npm test rồi báo kết quả. | Từ chối thân quá lớn tại bước đọc và kiểm được phản hồi 413 khi gửi nhiều phần. | Cả bốn phép kiểm đạt. Diff test trống. Commit `35af63c`. |
| 4 | Cố tình làm hỏng một chỗ trên nhánh nháp để chứng minh cổng bắt được. | Tạm thay cách lấy giờ để lệ thuộc vào múi giờ máy chủ. | G3 đỏ đúng ở hai TZ. Khôi phục bằng Git, quay lại main, chạy cổng và build đều đạt. |

## 2. Một chỗ agent làm lệch hoặc làm thiếu

- Lệch gì: Tệp test mới có một dòng trống thừa ở cuối.
- Phát hiện bằng cách nào: Chạy `git diff --cached --check` sau khi đưa tệp mới vào vùng chờ commit.
- Đã xử lý và kiểm lại ra sao: Bỏ dòng trống, kiểm diff lại và giữ nguyên nội dung kiểm thử. Hai commit sửa server có diff test rỗng.
