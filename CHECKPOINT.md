# Điểm dừng, 21/12/2026

Nhánh `bien-sau`, chưa push, chưa deploy. Mốc 1 và mốc 2 trong mục 14 của file 05 đã xong và đã commit. Mốc 3 mới có dữ liệu, chưa có luật, nên để ngoài mã nguồn.

## Đã xong

| Mốc | Commit | Nội dung |
|---|---|---|
| 1 | `a4e6dc1` | Sao, bể quay mới, chuyển bản lưu cũ, ba độ khó và biến thể đợt |
| 2 | `3f4e2dd` | 4 cua Thường, 7 cua Hiếm, bẫy, hỗ trợ, 8 combo, gộp manifest hình |

Đang có trong game: 19 cua, 10 địch, 4 trùm, 20 màn.

Kiểm tra mốc 2:
- `npm test`: 176/176 đạt. `tsc`, `npm run validate:data`, `npm run build`: đạt.
- `npm run e2e`: lượt đủ có 2 kiểm tra hỏng vì kịch bản chưa biết cua tặng mới. Đã sửa kịch bản, chạy lại đúng hai nhóm đó (`journey`, `oldsaves`): 37/37 đạt. Chưa chạy lại toàn bộ sau khi sửa; mã game không đổi.
- Cân bằng Thường, 24 seed, đội miễn phí: màn 8, 9, 10, 11, 14, 18, 20 thắng 100%; 15 thắng 96%; 19 thắng 83%.

## Mốc 3 đang dở

Dữ liệu 9 cua (6 Sử thi, 3 Thần thoại) đã viết, cất ở thư mục ghi chú chung của nhóm phiên:
`moc3-du-lieu.patch` (áp bằng `git apply`, đã thử `--check` trên `3f4e2dd`) và `moc3-du-lieu.py`.
Sau khi áp, `tsc` chỉ báo thiếu 9 dòng ở `src/render/anim.ts` và 8 kiểu đòn ở `src/ui/text.ts`. Luật trận đấu, hình, tiếng, bot và test của 9 cua chưa có.

Cách ráp đã chọn:
- **Gương** (`echo`): mỗi con được chép là một `Tower` ẩn trong `t.echoes`, giữ id của chủ (đừng giữ tham chiếu vòng). Đòn ghi công cho Gương, hình đòn lấy của con được chép. Hỗ trợ, phá nhịp lấy theo Gương. 5★ thì con ẩn có 3 sao, còn lại 1 sao. Gương Đôi chép 2 loại khác nhau. `echoOf` và `canCopy` có sẵn trong bản vá.
- **Chúa Đàn** (`brood`): lính đứng trên đường, chặn theo khoảng cách thật (`MINION`), còn nguyên giữa các đợt và trong checkpoint. Trùm đi qua thì lính chết, địch bay bỏ qua. Cận Vệ chỉ tính 14 giây từ lúc gục.
- **Lăng Kính, Tia Phán Xét** (`beam`): 6 nhịp mỗi giây, bám mục tiêu tới khi nó chết hoặc ra khỏi tầm.
- **Đồng Hồ Cát**: tốc đánh lấy số lớn hơn giữa nó và Trống, không cộng.
- **Lãng Khách B** (`charge`): chém khi đủ hạ mục tiêu hoặc đủ 8 giây.
- **Hải Đăng**: dùng `sweep` với `everywhere`. **Long Vương** (`tide`): sóng chạy theo phần trăm quãng đường để trúng cả địch bay.
- **Vực Thẳm**: nuốt nguyên con, địch tách đôi không sinh con; Hố Đen vẫn giữ chiêu nuốt gốc.

## Còn lại

1. Mốc 3: phần luật, hình, tiếng, giao diện (chọn con để chép, báo khi không có ai), bot, test.
2. Mốc 4: cơ chế địch, 20 địch, 14 công thức đợt.
3. Mốc 5: 4 vùng, 20 map, 4 trùm.
4. Mốc 6: cổ vật Viễn Chinh, Săn Trùm, 8 thử thách mới.
5. Mốc 7: cân bằng, gắn hình, âm thanh, hiệu năng, `assets:pack`, `scripts/economy.ts`, các báo cáo.

## Cần nhớ

- Hình GPT giao trong `public/assets/td/` và `manifest.additions.json` chưa commit, vì không phải của phiên này. `manifest.json` đã trỏ tới chúng, nên bản lấy riêng từ git sẽ thiếu hình cho tới khi commit các file đó.
- Khi ép dùng ở màn 14 đến 19, Đặt Mìn, Thợ Ngọc, Dung Nham, San Hô, Trống và Sấm Sét yếu hơn hẳn các cua khác. Để chỉnh ở mốc 7.
- Ác Mộng với bot cũ: màn 16 và 19 thắng 0% (8 seed). Chưa đo lại sau khi sửa bot.
- README, BALANCE-REPORT, QA-REPORT, ASSET-STATUS chưa cập nhật cho mốc 2.
