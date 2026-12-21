# Tình trạng hình và âm thanh

Kiểm bằng `npm run assets:check`. **Đủ hình cho mọi thứ game cần; không chỗ nào đang dùng hình thay thế.** Một số hình chưa đạt chuẩn của chính bên vẽ, game đang tự xử lý như bảng dưới.

| Nhóm | Có / cần |
|---|---|
| Cua đứng và ra đòn | 48 / 48 |
| Chân dung cua | 24 / 24 |
| Địch | 10 / 10 |
| Trùm | 4 / 4 |
| Nền đường | 4 / 4 |
| Vật trang trí trên bản đồ | 10 / 10 |
| Cảnh nền | 6 / 6 |

21 ảnh nguồn, 136 mục trong manifest, 29,3 MB, tải dần theo vùng.

## Hình nên vẽ lại

QC của gói hình đánh dấu các mục này là Fail. Game vẫn dùng được, nhưng thay hình tốt hơn thì đẹp hơn. Thả file mới vào `public/assets/td/` đúng tên là xong.

| Hình | Vấn đề | Game đang làm gì |
|---|---|---|
| Cua Sấm Sét, cả 3 dạng (đứng, ra đòn, chân dung) | Dính nền khói vuông và ánh điện | Tự lọc nền mờ khi tải. Viền hơi cứng |
| 16 hiệu ứng `fx_*` | Dính nền nhạt hình chữ nhật | Tự lọc như trên |
| 4 nền đường `tile_path_*` | Mép ô không khớp khi lặp | Lật gương từng ô để giấu đường nối |
| Cua Khiên nhánh A | Vẽ thành càng kẹp, đề yêu cầu khiên quạt liền mảnh | Dùng nguyên. Vai trò làm chậm được nói bằng chữ và vòng sóng |

Hai trùm (Cai Ngục San Hô, Hàm Nghiền) bị ghi Warn vì dáng hơi giống cua phe mình. Trong trận, trùm to hơn hẳn, đi trên đường và có thanh máu riêng.

## Vẽ bằng code, không phải hình còn thiếu

Biểu tượng giao diện, sóng nước, bọt, bóng đổ, nhún và nghiêng người khi đi hoặc đánh, vòng tầm đánh, và 8 hiệu ứng: vòng chậm, vỡ giáp, tia sét, vòng nâng cấp, ánh xu, nổ sao, báo chiêu trùm, sóng còi.

Cua có 2 tư thế mỗi dạng, địch và trùm có 1. Chuyển động đi và đánh là biến dạng hình bằng code, không phải hoạt hình nhiều khung.

## Khi thiếu hình

Mất manifest, manifest hỏng hoặc mất một ảnh thì game vẽ hình thay thế và chơi tiếp được; lỗi hiện ở phòng trưng bày. E2E có kiểm cả ba trường hợp.

## Âm thanh

6 bản nhạc (sảnh, 4 vùng, trùm) và toàn bộ hiệu ứng được tổng hợp bằng Web Audio, không có file âm thanh nào. Phòng trưng bày nghe được từng bản và xuất ra WAV.
