# Hình của Crab Invasion V2

Game vẽ bằng hai gói. `public/assets/invasion/` là hình riêng: 12 cua mới, địch, trùm, lâu đài, hiệu ứng, cảnh bến cảng. 18 cua còn lại, đồ trang trí bãi biển và vài hiệu ứng lấy từ `public/assets/td/`.

## Thêm hoặc thay hình

1. Chép PNG vào `public/assets/invasion/sheets/` (cảnh thì vào `scenes/`).
2. Khai ô mới trong `public/assets/invasion/manifest.additions.json`, theo mẫu ở `08-PROMPT-GPT-CRAB-INVASION-V2-ASSETS.md`.
3. Gộp vào manifest:

```powershell
npm run assets:merge -- invasion
```

4. Kiểm:

```powershell
npm run assets:check -- invasion
```

Thay một PNG đã có, giữ nguyên tên và cỡ thì chỉ cần bước 1. `npm run dev` đang chạy là trận trên màn hình tự nhận hình mới, không cần tải lại trang.

Mục nào không có ảnh thật hoặc sai cỡ thì lệnh gộp bỏ qua và nói lý do. Hình thiếu thì game vẽ khối tạm có tên, không dừng. Danh sách thiếu xem ở Cài đặt, mục Hình ảnh.

## Tên hình

| Thứ | Tên | Ghi chú |
|---|---|---|
| Cua | `<art>_idle`, `_impact`, `_portrait` | `art` là cột cuối nhóm đầu của bảng cua trong `src/invasion/data.ts` |
| Lính | `<art>_walk_1`, `_walk_2`, `_attack` | mặt quay trái |
| Trùm | `<art>_idle`, `_attack` | mặt quay trái |
| Thợ sửa | `mender_walk_1`, `_walk_2`, `mender_work` | |
| Tháp, nhà, lâu đài | `<art>`, `<art>_broken` | thùng thuốc súng không có bản vỡ |
| Hiệu ứng | `fx_*` | tâm ở giữa ô; lửa có đầu nhọn bên trái, đạn pháo chỉ sang phải |
| Cảnh | `arena_*` | 1920×1080, giữa ảnh để trống cho đường đi |

Thiếu tư thế đánh thì game dùng tư thế đứng.

## Tình trạng

`npm run assets:check -- invasion`: đủ hình cho 30 cua, 4 trùm, lính, tháp, 4 lâu đài, 4 cảnh. Bên vẽ tự ghi 13 mục "Warn", phần lớn là chân hơi lệch giữa hai tư thế. Vào trận vẫn đọc được nên giữ nguyên.
