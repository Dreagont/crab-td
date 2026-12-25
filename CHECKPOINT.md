# Bàn giao, 21/12/2026

Đã đẩy lên `main` và deploy. Từ 25/12/2026 trang chủ là menu chọn giữa Crab Invasion (`src/invasion/`, mới có màn 1) và Crab TD (`td.html`); phần dưới nói về Crab TD. Mốc 1 tới 5 trong mục 14 của `05-PROMPT-CLAUDE-TD-EXPANSION.md` đã xong. **Mốc 6 và 7 chưa bắt đầu**, dừng ở đây theo ý chủ game.

Đang có trong game: 28 cua, 30 địch, 8 trùm, 40 màn, 8 vùng, 3 độ khó, hệ sao, gacha mới, 8 combo, 8 thử thách cũ, Viễn Chinh bản cũ (chưa có cổ vật).

| Mốc | Commit | Nội dung |
|---|---|---|
| 1 | `a4e6dc1` | Sao, bể quay mới, chuyển bản lưu cũ, ba độ khó và biến thể đợt |
| 2 | `3f4e2dd` | 4 cua Thường, 7 cua Hiếm, bẫy, hỗ trợ, 8 combo, gộp manifest hình |
| hình | `8775aeb` | 36 tấm hình GPT giao và `manifest.additions.json` |
| 3 | `285685e` | 6 cua Sử thi, 3 cua Thần thoại |
| 4 | `280a5ea` | 20 địch, 14 công thức đợt, đợt riêng cho Khó và Ác Mộng, thẻ gặp địch mới, nhắc trước trận |
| 5 | commit chứa file này | 4 vùng, 20 map, màn 21 tới 40, 4 trùm, ô đội hình thứ sáu |

## Cách làm tiếp

1. Đọc mục 9, 10, 11 của file 05 rồi làm mốc 6. Sau đó mục 12, 13, 15, 16 cho mốc 7.
2. Commit từng mốc ở máy bằng email `96038549+Dreagont@users.noreply.github.com`. Không push, không chạy `npm run deploy`.
3. Không sửa ảnh trong `public/assets/td/`. `delivery/` và `artifacts/` nằm trong `.gitignore`.
4. Trước khi commit: `npm test`, `npm run validate:data`, `npm run build`, `npm run e2e` (khoảng 6 phút, chạy một nhóm bằng `npm run e2e -- regions`).

## Còn lại

### Mốc 6: chế độ chơi

- Viễn Chinh: 24 cổ vật, cứ 5 đợt chọn 1 trong 3, đổi vùng mỗi 20 đợt và hoàn 100% tiền cua. Cổ vật phải nằm trong checkpoint. Trận Viễn Chinh đang dở của bản cũ phải mở được hoặc được trả thưởng, không được mất.
- Săn Trùm sau màn 25: 8 trùm trên một map, nghỉ 25 giây, tính giờ, kỷ lục trên máy.
- Thử thách 9 tới 16. Vài màn 21-40 đã ghi "Mở Thử thách 13/14" trong phần thưởng, nên số thứ tự phải khớp với `src/data/stages.ts`.
- Sân thử: thử mọi cua kể cả chưa có, chọn sao, nhánh và địch muốn thả.
- Sổ tay thêm trang cổ vật.

### Mốc 7: cân bằng và hoàn thiện

- Cân bằng theo bảng ở mục 15, bảng 28 dòng thay từng cua, tỉ lệ chọn nhánh.
- `scripts/economy.ts` mô phỏng 10.000 người chơi, `npm run assets:pack`, hiệu năng 18 cua và 150 địch, dung lượng tải lần đầu không được tăng.
- Địch mới khó phân biệt ở cỡ nhỏ: nhiều con cùng màu đỏ nâu, dáng tròn thấp (rõ nhất ở hai hàng giữa và cuối của `delivery/td_v3/preview_foes.png`). Xem trên đường đi thật ở 360×640, con nào lẫn thì tách bằng phần code vẽ trong `src/render/foes.ts` (viền, dấu hiệu cơ chế, cỡ). Không sửa file hình.
- Điểm bắn (muzzle) của cua mới do GPT ước bằng mắt. Kiểm lại từng con khi đòn bay ra trong trận.
- Nhạc riêng cho 4 vùng mới và trùm cuối. Hiện đang mượn nhạc cũ qua `STAND_IN` trong `src/audio/audio.ts`.
- Cập nhật README, BALANCE-REPORT, QA-REPORT, ASSET-STATUS. Bốn file này chưa nói gì về mốc 2 tới 5.

## Số đo đã có

Bot chỉ cho biết màn thắng được và khó tới đâu, không chứng minh game vui.

**Màn 21-40, Thường, đội cua Thường 2★.** Mục tiêu 60-85%. Chín màn đã chỉnh, 18 seed mỗi màn:

| Màn | 25 | 28 | 30 | 31 | 35 | 37 | 38 | 39 | 40 |
|---|---|---|---|---|---|---|---|---|---|
| Thắng | 72% | 83% | 67% | 83% | 94% | 100% | 78% | 89% | 72% |

- Màn 21, 22, 23, 26, 27, 29, 32, 33, 34, 36: 9 seed đều thắng 100%, còn quá dễ. Màn 24 thắng 89%. Giảm thu nhập 40% vẫn thắng gần hết, nên phải chỉnh bằng địch và đợt.
- Màn 40 dài khoảng 13 phút ở 1×, màn 25, 35, 39 khoảng 10 phút. Mục tiêu là 5-8 phút.
- Đổi so với file 05, vì số gốc làm bot thua gần hết: tiền đầu trận và tiền mỗi đợt của 9 màn trên; ba đợt đầu màn 40 từ `Z@3,M@6,Y@5` thành `Y@3,M@4,Z@3`; máu Vua Bão từ 34.000 xuống 28.000.
- Trùm mới với cả 28 đội sáu cua Thường, 4 seed mỗi đội: số đội thắng từ nửa số trận trở lên là 27 (màn 25), 19 (màn 30), 20 (màn 35), 19 (màn 40).
- Cua Phun Nước gần như bắt buộc ở màn 30 và 40 (có nó thì tỉ lệ thắng cao hơn khoảng 70 điểm), Cua Pháo ở màn 25. Cần thêm cách trị địch bay.
- Bộ kiểm tra không còn so "đội rẻ nhất" với tổng tiền ở 4 màn trùm mới, vì phép tính một loại cua không đúng ở đó.
- Khó và Ác Mộng của màn 21-40 chưa đo và chưa có đợt thay riêng (`HARDER` trong `src/data/stages.ts` mới tới màn 20).

**Đo trước đó, màn 1-20:**

- Thường, sau mốc 4: màn 15 thắng 94%, màn 19 thắng 88%, còn lại 100%.
- Khó (3★, đội trộn) gần như thắng hết, mục tiêu 40-70%. Ác Mộng (4★): màn 14, 15, 19 thắng 0%; màn 8, 12, 16, 20 từ 13 tới 25%; còn lại từ 63% trở lên.
- Ép dùng ở màn 8, 11, 14, 17, 19: Chúa Đàn, Lãng Khách, Nhật Thực, Thợ Ngọc, Dung Nham, Sấm Sét, San Hô, Đặt Mìn yếu; Long Vương quá mạnh; Lăng Kính, Phi Càng, Hải Đăng, Nhím, Lưỡi Cát hơi mạnh.

## Công cụ đo

- `npm run balance -- --suite campaign --stages 21,25 --seeds 8 --brief`. Bộ `commons` thử mọi đội sáu cua Thường, bộ `crabs` ép từng cua.
- Chỉ có trên máy này, trong `artifacts/`: `tune.ts` (lưới tiền × thu nhập), `dig.ts` (diễn biến từng đợt của một màn), `curve.ts` (máu địch trên mỗi xu), `squads.py` (đọc kết quả bộ `commons`). Chạy bằng `npx vite-node artifacts/dig.ts 40 2 3 < /dev/null`.
