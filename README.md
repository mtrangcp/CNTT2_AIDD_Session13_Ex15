# Đặt phòng họp · Session 13 Bài 15

Chạy cổng phát hành bằng một lệnh. Cần Node.js 22.13 trở lên.

```sh
npm run release:gate
```

Lệnh kiểm tra phản hồi khi dữ liệu hỏng, giới hạn dung lượng, quyết định theo múi giờ Việt Nam và giữ lịch sử khi hủy hoặc sửa. Bộ kiểm chạy trên cơ sở dữ liệu SQLite tạm.

- [Tiêu chí cổng phát hành](docs/release-gate.md)
- [Kết quả kiểm và quyết định phát hành](answers.md)
- [Nhật ký giao việc](ai-log.md)

Để chạy giao diện, dùng `npm ci`, `npm run build` rồi `npm start`. Mở [http://localhost:5191/](http://localhost:5191/). Khi thử với dữ liệu trong bộ nhớ, đặt `DB_PATH=:memory:` trước `npm start`. Trong PowerShell dùng `$env:DB_PATH = ':memory:'`.
