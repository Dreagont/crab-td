# Tiến độ Crab Invasion V2

Theo `CRAB_INVASION_WEB_V2.md`. V2 thay hẳn V1 trong `src/invasion/`; bản V1 còn trong git ở commit 799332e.

| Phase | Tình trạng |
|---|---|
| 01 Gọi quân trực tiếp | Xong. Không còn tổ, không còn đường tự sinh quân |
| 02 Kinh tế, combat, HUD | Xong |
| 03 Chiếm chốt, độ rõ chiến trường | Xong. Đội hình 3 làn, vòng báo đỏ, theo đàn, phóng to |
| 04 Kinh nghiệm, chọn đội, vùng 1 | Xong |
| 05 đến 07 Vùng 2, 3, 4 | Xong, đủ 20 màn |
| 08 Hình, combo, trải nghiệm | Xong. Gói hình đã gộp, 3 combo có nút tắt |
| 09 Lab, bot, xem lại | Xong |
| 10 Chơi thử, chỉnh số | Bot và trình duyệt đã chạy. **Chưa có người thật chơi thử** |

## Chỗ làm khác bản thiết kế

- Cua chạy từ trái sang phải theo gói hình, thay vì từ dưới lên như bản thiết kế.
- Dùng tiếp Canvas 2D và DOM có sẵn của repo, không thêm PixiJS hay React.
- Lâu đài đổi hình theo vùng, vùng 2 dùng lâu đài cũ.
- Bản lưu V1 chỉ mang sang cấp của 5 loài trùng tên. Cua vực thẳm của V1 không mang sang, vì sẽ cho người chơi một Thần thoại từ màn 1.
- Tắt combo trong Cài đặt vẫn có kinh nghiệm, vì tắt chỉ làm trận khó hơn. Tắt trong Lab thì tính là Sandbox.

## Chưa làm, chưa đo

- Chưa đo trên điện thoại thật. Cỡ điện thoại chỉ được giả lập trong Chrome.
- Các màn đầu ngắn hơn mục tiêu 4 đến 8 phút của bản thiết kế. Số liệu ở [PLAYTEST_V2.md](PLAYTEST_V2.md).

## Chơi thử trong 60 giây

```powershell
npm run dev
```

Mở http://localhost:5173/invasion.html, bấm Đánh thôi, bấm thẻ Ẩn Sĩ rồi Cua Đỏ. Muốn xem ngay màn cuối: bấm `F2`, bật Sandbox, tích Mở cả 30 cua, về bản đồ chọn màn 20.
