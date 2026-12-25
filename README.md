# Crab Invasion và Crab TD

Một repo, hai game để so với nhau. Trang chủ hỏi người chơi muốn vào bản nào.

| Trang | Game | Mã |
|---|---|---|
| `index.html` | Menu chọn bản | `src/menu/` |
| `invasion.html` | **Crab Invasion**, bản mới: gọi từng con cua lên bờ, chiếm chốt, phá thành. 20 màn, 30 cua | `src/invasion/` |
| `td.html` | **Crab TD**, bản cũ: thủ thành 40 màn, giữ nguyên | phần còn lại của `src/` |

Hai bản dùng chung hình cua, âm thanh và khung giao diện, nhưng luật, bản lưu và nhật ký chơi tách riêng (`crab_invasion_v2` và `crab_td_v1`).

## Crab Invasion

Chọn 6 cua, vào trận với 200 vàng. Mỗi lần bấm thẻ ra đúng một con, không có gì tự ra. Vàng về mỗi giây, nâng Kinh tế để về nhanh hơn. Chiếm chốt thì cua sau ra ngay tại chốt đó. Phá lâu đài trước khi hết giờ là thắng.

| | Phím | Chuột, cảm ứng |
|---|---|---|
| Gọi cua | `1`-`6` | bấm thẻ; giữ thẻ để xem mô tả |
| Nâng Kinh tế | `R` | nút góc trái |
| Bong Bóng, Cuồng Nộ | `Q`, `E` | nút góc phải |
| Tạm dừng, theo đàn | `Space`, `F` | nút trên cùng |
| Xem quanh sân | | kéo để dời, lăn chuột hoặc chụm hai ngón để phóng |
| Lab | `F2` | Cài đặt, Mở Lab |

| Muốn | Sửa ở |
|---|---|
| Chỉ số cua, địch, kỹ năng | `src/invasion/data.ts` |
| Màn, đường đi, trò riêng từng màn | `src/invasion/stages.ts` |
| Kinh tế, trần quân, độ khó theo màn | `src/invasion/config.ts` |
| Nội tại 30 cua | `src/invasion/passives.ts` |
| Hình | [docs/ASSETS.md](docs/ASSETS.md) |

Chỉnh thử trong Lab trước: bật Sandbox, sửa số, trận đang chạy đổi ngay. Bot đánh hàng loạt có trong Lab và ở `npm run siege:balance`. Tiến độ và số đo: [docs/WEB_V2_PROGRESS.md](docs/WEB_V2_PROGRESS.md), [docs/PLAYTEST_V2.md](docs/PLAYTEST_V2.md).

Phần dưới nói về Crab TD, trừ khi ghi khác.

## Crab TD: Molt & Defend

Game thủ thành PvE chơi một mình trên web: đặt cua cạnh đường, nâng cấp, chọn một trong hai nhánh lột xác, giữ tổ qua 20 màn và 4 trùm. Chơi xong còn có Kỳ Cựu 20 màn, 8 Thử thách và Viễn Chinh 60 đợt. Không tài khoản, không máy chủ, không tiền thật.

TypeScript, Vite, Canvas 2D cho trận đấu, HTML/CSS cho giao diện. Không có thư viện runtime nào ngoài font Baloo 2 đóng gói sẵn.

## Chạy trên máy

Cần Node 22 trở lên.

```powershell
npm install
```

```powershell
npm run dev
```

Mở http://localhost:5173. Bản lưu mới vào thẳng màn 1.

## Lệnh

| Lệnh | Việc |
|---|---|
| `npm run build` | Kiểm kiểu rồi build ra `dist/` |
| `npm run preview` | Chạy `dist/` ở http://localhost:4173 |
| `npm run deploy` | Test, build rồi đưa lên https://dreagont.github.io/crab-td/ (nhánh `gh-pages`) |
| `npm test` | Unit test: luật trận, dữ liệu, bản lưu, thưởng, manifest |
| `npm run validate:data` | Kiểm mọi bảng dữ liệu, ghi bảng tính 20 màn vào `artifacts/worksheet.md` |
| `npm run assets:check` | So gói hình với những gì game cần, thêm `-- invasion` cho Crab Invasion |
| `npm run balance` | Bot chơi toàn bộ các chế độ, ghi `artifacts/balance.json` |
| `npm run siege:balance` | Bot chơi 20 màn Crab Invasion theo năm kiểu. Thêm `-- --campaign` để đi cả chiến dịch từ bản lưu trắng |
| `npm run assets:merge -- invasion` | Gộp hình mới của Crab Invasion vào manifest |
| `npm run e2e` | Chơi bản build bằng Chrome thật, cần `npm run build` trước. Ảnh ở `artifacts/screens/` |
| `npm run perf` | Đo tải, khung hình, bộ nhớ. Chạy một mình, đừng mở thứ gì nặng cùng lúc |

`e2e` và `perf` dùng Chrome cài sẵn trên máy. Chạy vài nhóm E2E: `npm run e2e -- keyboard portrait`.

## Đưa lên web

Chép nguyên nội dung `dist/` lên bất kỳ host tĩnh nào. Mọi đường dẫn đều tương đối nên đặt ở thư mục con cũng chạy, ví dụ `https://example.com/games/crab/`. Không cần cấu hình gì phía máy chủ. Mở thẳng `index.html` bằng `file://` thì không chạy, vì trình duyệt chặn module và tải hình theo cách đó.

**Offline:** không có service worker. Vào trận rồi thì trận chạy không cần mạng, nhưng hình của vùng mới chỉ tải khi tới vùng đó, và tải lại trang cần mạng (hoặc bộ nhớ đệm của trình duyệt).

## Điều khiển

| | Chuột | Cảm ứng | Phím |
|---|---|---|---|
| Đặt cua | bấm thẻ rồi bấm bãi, hoặc kéo thả | chạm thẻ, chạm bãi, bấm nút Đặt | `1`-`5`, mũi tên, `Enter` |
| Đặt liên tiếp | giữ `Shift` | | `Shift`+`Enter` |
| Gọi đợt | nút Bắt đầu | nút Bắt đầu | `Space` |
| Chọn cua, nâng cấp | bấm cua | chạm cua | `T`, `U`, nhánh `A` / `B` |
| Còi Sóng | nút còi, bấm bãi | nút còi, chạm bãi, xác nhận | `H`, `Enter` |
| Tốc độ 2×, tạm dừng | nút trên cùng | nút trên cùng | `F`, `P` |
| Hủy | chuột phải | nút X | `Esc` |

Muốn chạm là đặt luôn thì bật **Đặt nhanh** trong Cài đặt. Ẩn tab là trận tự tạm dừng.

## Bản lưu

Nằm trong `localStorage`, khóa `crab_td_v1`; bản dự phòng ở `crab_td_v1.backup`. Trận đang dở được giữ ở đầu đợt gần nhất. Cài đặt có xuất và nhập file JSON. Bản lưu của game Crab Siege cũ (`crab_siege.*`) chỉ được phát hiện để báo một câu, không bị đọc vào game mới và không bị sửa.

## Trong repo

| Chỗ | Có gì |
|---|---|
| `src/data/` | Toàn bộ con số: cua, địch, màn, đợt, luật. Cân bằng chỉ sửa ở đây |
| `src/sim/` | Luật trận, 30 bước mỗi giây, không đụng tới DOM |
| `src/render/`, `src/audio/`, `src/ui/` | Vẽ, âm thanh, giao diện |
| `src/meta/` | Bản lưu, thưởng, triệu hồi |
| `src/bot/` | Bot dùng cho cân bằng và E2E |
| `gallery.html` | Phòng trưng bày: 24 dạng cua, địch, hiệu ứng, nhạc, lỗi manifest |
| `public/assets/td/` | Gói hình. Thả hình mới vào là game nhận, không cần sửa mã |
| `archive/crab-siege-v1/` | Game công thành cũ, giữ để tham khảo |

`?debug=1` mở `window.__crab` cho việc kiểm thử; nó không đổi tiền, máu hay bản lưu.

## Báo cáo

[Cân bằng](BALANCE-REPORT.md) · [Kiểm thử](QA-REPORT.md) · [Hình ảnh](ASSET-STATUS.md) · [Chơi thử](PLAYTEST.md) · [Giấy phép](LICENSES.md) · [Thay đổi](CHANGELOG.md)
