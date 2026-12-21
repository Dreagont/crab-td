# Crab Siege: prototype web 2D

Game PvE thả cua công thành, 5 ải, chơi solo và offline. Đây là bản thử cảm giác chơi trước khi làm trên Roblox. "Crab Siege" là tên nội bộ.

Stack: TypeScript, Vite, Canvas 2D cho trận đấu, HTML/CSS cho HUD và lobby. Không có framework hay thư viện runtime; font Baloo 2 (giấy phép OFL) được đóng gói sẵn.

## Chạy

Cần Node 22 trở lên.

```powershell
npm install
```
```powershell
npm run dev
```

Mở http://localhost:5173. Save mới vào thẳng ải 1.

| Lệnh | Việc |
|---|---|
| `npm run build` | Kiểm tra kiểu rồi build ra `dist/` |
| `npm run preview` | Chạy bản build ở http://localhost:4173 |
| `npm test` | Test logic trận, save, gacha, thưởng |
| `npm run balance` | Cho bot chơi mỗi ải 40 trận, in tỷ lệ thắng và thời lượng |
| `npm run e2e` | Test cả hành trình bằng Chrome thật; cần `npm run dev` đang chạy |

`npm run e2e` dùng Chrome cài sẵn trên máy. Đặt `E2E_CHANNEL=msedge` để dùng Edge, `E2E_URL=http://localhost:4173` để test bản build. Ảnh chụp nằm ở `artifacts/e2e/`.

## Điều khiển

| | Desktop | Mobile |
|---|---|---|
| Thả cua | phím 1 đến 4, hoặc bấm | chạm |
| Ulti Nhật Thực | Space | chạm |
| Tạm dừng | P hoặc Esc | nút tạm dừng |

Rời tab hoặc cửa sổ thì trận tự tạm dừng.

## Chép gói art

1. Giải nén ZIP, chép nguyên thư mục `assets` vào `public/` để có `public/assets/units/...`.
2. Khi đang chạy `npm run dev` và đứng ở lobby, hình mới được nạp ngay. Nếu đang đánh thì hình đổi khi về lobby.
3. Bản build chỉ thấy các file có lúc build, nên chép xong thì chạy lại `npm run build`.

Đường dẫn file là giao kèo, danh sách nằm ở `src/data/assets.ts`. Thiếu file, thiếu manifest hay file hỏng thì ID đó dùng hình vẽ sẵn cùng canvas và pivot, gameplay không đổi. Tab Cài đặt liệt kê ID đang dùng hình tạm. Mở `/gallery.html` khi chạy dev để duyệt sprite theo baseline và lề; thêm `?drawn` để xem bộ hình tạm.

Pose P2 tùy chọn: `units/poses/<id>_run.png`, `<id>_attack.png`, và tương tự trong `enemies/poses/`. Có file là game dùng.

**Tình trạng gói hiện tại:** đủ 34/34 file P0 và P1, không thiếu ID nào. Chưa có pose P2, nên chuyển động đang tạo từ một ảnh đứng.

## Cấu trúc

| Thư mục | Nội dung |
|---|---|
| `src/data` | Mọi con số: cua, địch, ải, ví, ulti, banner, và bảng hình ảnh |
| `src/sim` | Mô phỏng 30 Hz, tất định theo seed; không biết gì về pixel hay DOM |
| `src/meta` | Save có version, thưởng, gacha, nâng cấp, lý do thua, nhật ký chơi |
| `src/render` | Nạp hình, hình tạm, vẽ trận, hiệu ứng |
| `src/ui` | Màn trận, lobby, điều phối |
| `src/bot` | Người chơi tự động cho balance và test |

## Số đã đổi so với brief

Bot dùng số gốc thì chỉ spam Cua Lính đã thắng cả 5 ải, trận dài 31 đến 59 giây. Các thay đổi dưới đây nhằm làm lối chơi có khiên và pháo tốt hơn spam, và kéo trận về gần thời lượng mong muốn.

| Số | Brief | Hiện tại | Lý do |
|---|---|---|---|
| Cua Lính: giá / hồi | 65 / 1,6s | 70 / 2s | Spam một nút quá lời |
| Cua Khiên: máu | 360 | 400 | Giữ tuyến đủ lâu cho Pháo bắn |
| Cua Pháo: sát thương | 38 | 42 | Đáng công bảo vệ |
| Brute, Reef Warden, Twin Claw | đánh một mục tiêu | quét thêm 1 đến 2 con đứng sát | Phạt việc dồn cục cận chiến |
| Máu thành ải 2 / 3 / 4 / 5 | 580 / 730 / 880 / 1100 | 1500 / 1700 / 1900 / 2100 | Trận kết thúc trước khi bài học xuất hiện |
| Ải 1 | 4 đợt | thêm đợt 2R+1S ở +36s | Có thời gian thử ulti |
| Ải 2, đợt 38s | 2R+2S | 1B+2R+1S | Cần Pháo mới hạ nhanh |
| Ải 3, đợt 28s | 28s | 27s | Tách khỏi lúc trùm ra |
| Ải 5, đợt 27s | 2K+1S | 1K+1S | Common không ulti bị quá tải trước trùm |
| Ải 2 đến 5 | hết đợt là hết địch | viện binh nhỏ mỗi 20s | Sân không trống; chỉ ra khi còn tối đa 3 địch và không có trùm |

Số brief để trống, mình tự chọn: tốc độ của địch, chỉ số đòn thường và đòn quét của trùm, tốc độ đạn. Cua Băng làm chậm 35% trong bán kính 60. Cua Lưỡi Cát lao nhanh gấp 2,1 lần khi địch cách dưới 170, hồi 4 giây. Cua Sấm Sét lan 50% sát thương.

Diễn giải luật: ulti chỉ tích khi cả hai phe có quân trên sân, và không trừ lượt nếu tung mà không có địch trong tầm. Tướng không nâng cấp trong bản này.

## Kết quả bot (40 seed mỗi dòng, Common Lv1)

| Ải | Chơi chủ động | Bấm lung tung | Spam Cua Lính |
|---|---|---|---|
| 1 | 100%, 39s | 100%, 41s | 100%, 39s |
| 2 | 100%, 56s | 85%, 110s | 73%, 79s |
| 3 | 100%, 78s | 78%, 122s | 93%, 76s |
| 4, không tướng | 100%, 102s | 50%, 138s | 35%, 159s |
| 4, có tướng | 100%, 75s | 88%, 131s | 35% (không dùng ulti) |
| 5, không tướng | 83%, 127s | 13%, 150s | 0% |
| 5, có tướng | 100%, 89s | 75%, 147s | 0% |

Thời gian là trung vị các trận thắng. Bot cho biết ải có qua được hay không, không cho biết game có vui hay không.

Điểm cần để ý khi chơi thử: ải 3 vẫn thắng được bằng spam Cua Lính; ải 1 và 2 nhanh hơn mục tiêu khi người chơi thao tác liên tục; trận thường ngã ngũ một chiều, thành bạn hay còn nguyên máu khi thắng.

## Chơi thử với người thật

Chưa làm. Nhờ 3 đến 5 người chơi từ save mới, không giải thích gì, rồi quan sát:

1. Có bấm đúng nút đầu tiên mà không hỏi không?
2. Có tự nhận ra khiên chặn đạn không?
3. Có muốn đem Cua Pháo vào ải 2 không?
4. Có chỉ spam một nút không?
5. Có nói được vì sao thắng hoặc thua không?

Sau đó vào Cài đặt, bấm "Xuất nhật ký JSON". File có `first_spawn`, `first_guard`, `first_ult`, `result`, `retry`, `roll`, `next_stage` kèm thời gian tính từ lúc mở trang, không có thông tin cá nhân. Xóa tiến độ cũng xóa nhật ký, nên xuất trước khi đổi người chơi.

## Test tự động kiểm gì

- `npm test`: tiền, hồi, cap 24; hai tuyến không xuyên nhau; khiên chặn 65%; đổi mục tiêu khi mục tiêu chết; mỗi đòn trúng một lần; ulti trúng một lần và không kéo trùm; trùm ra một lần; 48 quân; tất định theo seed; banner cộng 100; thưởng một lần; save hỏng và reload.
- `npm run e2e`: save mới, thả cua, khiên, ulti, thắng, vé tân thủ ra Pháo, trang bị, thua và thử lại, bỏ trận, qua ải 2 đến 5 bằng Common Lv1, chơi lại, đổi đội, nâng cấp, gọi cua, cài đặt, xóa save; mất toàn bộ hình; manifest hỏng; màn 360×640 và 640×360; 48 quân cùng lúc. Có lỗi hay cảnh báo console là fail. Ải 2 đến 5 do bot bấm ở tốc độ cao.
