# Bài 15 · Kết quả cổng phát hành

Dự án được chép từ `starter-booking-app` của Session 13 (commit `db1e58f`). [Tiêu chí đạt và lý do](docs/release-gate.md) được commit tại `d2fc9e2` trước khi viết phép kiểm. Chạy lại bằng `npm run release:gate`. Máy chủ thử nghiệm dùng cổng và SQLite tạm.

## Kết quả trước và sau

| Phép kiểm | Bản gốc `c6c109f` | Kết quả cuối | Quyết định |
|---|---|---|---|
| G1 · Dữ liệu hỏng | **Trượt.** JSON sai cú pháp trả 400. Hai cách gọi hủy (PATCH và POST) nhận `[]`, trả 200 và đổi lịch sang trạng thái đã hủy. | **Đạt.** Các thân JSON lỗi hoặc sai kiểu trả 400, lịch giữ nguyên, health trả 200 và vẫn đặt được lịch mới. Hủy không thân yêu cầu vẫn được chấp nhận. | Commit sửa riêng `6679a74`. |
| G2 · Dung lượng | **Trượt.** Đúng 16.384 byte được nhận. Vượt một byte vẫn ghi dữ liệu khi đặt, hủy, đổi giờ và khi gửi theo từng phần. | **Đạt.** Đúng 16.384 byte được xử lý. Vượt giới hạn trả 413, kể cả khi gửi theo nhiều phần. Đọc lại thấy lịch giữ nguyên. | Commit sửa riêng `35af63c`. |
| G3 · Múi giờ | **Đạt.** Các máy chủ UTC, America/Los_Angeles và Asia/Ho_Chi_Minh cùng cho 409, 409, 409, 200 cho bốn khung giờ tại 00:01 giờ Việt Nam. | **Đạt.** Kết quả giữ nguyên ở cả ba cấu hình. | Giữ cách tính UTC+7 của starter. |
| G4 · Giữ dữ liệu | **Đạt.** Đổi trùng bị từ chối và dữ liệu giữ nguyên. Đổi thành công chỉ cập nhật giờ; hủy giữ dòng và nhả khung giờ. | **Đạt.** Bản ghi đích và lịch chắn khớp tất cả đối chiếu sau mỗi bước. | Giữ cách cập nhật và bảo toàn lịch sử hiện có. |

| Mốc chạy | Kết quả | Minh chứng |
|---|---|---|
| Bộ test có sẵn của starter | 27/27 | [00-starter-tests.txt](evidence/00-starter-tests.txt) |
| Lần đầu chạy cổng | 2/4 phép kiểm. Mã thoát 1. Node báo 15/23 mục đạt, tính cả nhóm và ca con. | [01-gate-baseline.txt](evidence/01-gate-baseline.txt) |
| Sau sửa G1 | 3/4. Chỉ G2 còn trượt. | [02-g1-fixed.txt](evidence/02-g1-fixed.txt) |
| Sau sửa G2 | 4/4. 23/23 mục đạt. | [03-g2-fixed.txt](evidence/03-g2-fixed.txt) |
| Khôi phục sau thử làm hỏng | 4/4. 23/23 mục đạt, mã thoát 0. | [05-final-gate.txt](evidence/05-final-gate.txt) |
| Chạy lại toàn bộ `npm test` và build | 50/50 mục đạt. Vite build thành công. | [Test](evidence/06-full-suite.txt) · [Build](evidence/07-build.txt) |

## Chứng minh cổng bắt được lỗi

Trên nhánh `draft/prove-timezone-gate`, tạm đổi các hàm đọc giờ UTC trong `src/date.js` sang hàm đọc theo múi giờ của máy. G3 trượt với America/Los_Angeles và Asia/Ho_Chi_Minh, cổng thoát mã 1. G1, G2 và G4 vẫn đạt. Khôi phục bằng `git restore -- src/date.js`, quay lại `main`, đối chiếu source và test với commit xanh rồi chạy lại. Bản sửa sai nằm trong thay đổi tạm ở nhánh nháp. [Tên nhánh, diff và kết quả chạy](evidence/04-draft-timezone-mutation.txt)

## Rủi ro còn lại và quyết định

| Rủi ro | Ảnh hưởng đến quyết định |
|---|---|
| Ứng dụng mẫu chưa có đăng nhập hay phân quyền theo người đặt. | Cổng hiện chưa chứng minh một người chỉ sửa hoặc hủy được lịch họ có quyền thao tác. |
| G4 đọc lại cùng kho SQLite sau mỗi thao tác, chưa thử khôi phục bản sao lưu hoặc mất tiến trình giữa chừng. | Cần kiểm khả năng phục hồi trước khi chuyển lịch thật vào hệ thống. |
| Kiểm giới hạn tập trung vào từng yêu cầu ghi. | Chưa có bằng chứng về tải đồng thời hoặc mức sẵn sàng trong giờ cao điểm. |

**Quyết định:** cho chạy thử với dữ liệu mẫu. Chưa cho dùng toàn công ty với lịch thật cho đến khi có xác thực, phân quyền và kiểm tra khôi phục dữ liệu.
