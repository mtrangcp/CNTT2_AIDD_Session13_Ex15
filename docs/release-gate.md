# Cổng phát hành · Đặt phòng họp

Chạy `npm run release:gate` từ thư mục dự án bằng Node.js 22.13 trở lên. Lệnh chạy bộ kiểm trong `tests/release-gate.test.js`, mở máy chủ trên cổng tạm và dùng SQLite trong thư mục tạm. Khi xong, các tiến trình và dữ liệu tạm được dọn. Tất cả phép kiểm phải qua để lệnh trả mã thoát 0. Bất kỳ test lỗi hoặc máy chủ không phản hồi đều làm cổng trả mã khác 0.

| Mã | Lý do | Cách chạy trong lệnh trên | Điều kiện đạt |
|---|---|---|---|
| G1 · Dữ liệu hỏng | Dữ liệu lỗi từ một client không được làm hỏng lịch hoặc gián đoạn máy chủ. | Gửi JSON thiếu dấu đóng và JSON mảng thay cho đối tượng tới các route ghi của đặt phòng. Sau đó gọi health, đọc lịch và thử lại một yêu cầu hợp lệ. | Phản hồi 400 cho dữ liệu hỏng, health 200, bản ghi vẫn nguyên và vẫn đặt được tiếp. Hủy lịch không thân yêu cầu vẫn hợp lệ như trước. |
| G2 · Giới hạn thân yêu cầu | Thân yêu cầu đặt phòng thông thường nhỏ. Giới hạn 16 KiB đủ cho dữ liệu hợp lệ và giảm lượng dữ liệu phải giữ trong bộ nhớ. | Gửi JSON hợp lệ đúng 16.384 byte và 16.385 byte. Thử vượt giới hạn trên POST đặt mới, PATCH hủy và PATCH đổi giờ, kể cả một lần gửi theo từng phần. | Đúng giới hạn được xử lý theo quy tắc cũ. Vượt giới hạn trả 413 trước khi ghi hoặc sửa lịch. Health còn trả 200. Giới hạn tính theo byte UTF-8 của toàn bộ thân HTTP. |
| G3 · Múi giờ | Cùng một thời điểm phải cho cùng quyết định về lịch đã bắt đầu dù máy chủ đặt ở đâu. | Chạy các tiến trình test với TZ khác nhau, cố định đồng hồ gần nửa đêm Việt Nam. Tạo lịch trước, đúng và sau giờ hiện tại, rồi thử hủy. | Kết quả giống nhau giữa các TZ và khớp UTC+7. Lịch đã qua hoặc đúng giờ bắt đầu trả 409, lịch chưa bắt đầu hủy được. |
| G4 · Giữ dữ liệu khi hủy/sửa | Lịch đã hủy là lịch sử. Sửa hoặc bị từ chối chỉ được tác động đúng bản ghi và trường được phép. | Đặt lịch đích và một lịch chắn. Thử đổi giờ bị trùng, đổi sang giờ trống, hủy lịch đã đổi. Đọc lại danh sách và khung giờ qua API sau các bước. | Lỗi 409 giữ đầy đủ dữ liệu. Đổi thành công giữ ID, tên, người đặt, phòng và ngày. Hủy giữ bản ghi với trạng thái `cancelled` và giải phóng khung giờ. Lịch chắn giữ nguyên. |

Cổng đo các hành vi trên bản chạy thử. Quyết định phát hành thực tế và những rủi ro còn lại được ghi trong [answers.md](../answers.md).
