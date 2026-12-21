# Báo cáo kiểm thử

Máy: Windows 11 Pro, Intel(R) Core(TM) Ultra 7 255HX (20 luồng), 32 GB RAM, NVIDIA GeForce RTX 5070 Ti Laptop GPU. Trình duyệt: Chrome 159.0.8154.110 headless. Node 24.22.1. Mọi kiểm tra chạy trên bản build trong `dist/`, phục vụ từ thư mục con `/play/crab/` như một host tĩnh.

Bảng này chỉ ghi những gì đã thật sự chạy. Phần **Chưa làm** ở cuối cũng quan trọng như phần đạt.

## Tổng hợp

| Lệnh | Kết quả | Bằng chứng |
|---|---|---|
| `npm test` | đạt: 79/79 test, 4 file | `tests/`, `artifacts/unit.txt` |
| `npm run build` (gồm kiểm kiểu) | đạt, không lỗi kiểu | `dist/` |
| `npm run validate:data` | đạt: 12 công thức đợt, 49 trận (626 đợt), 20 bản đồ, 18 đợt ở màn cuối | `artifacts/validate.txt`, `artifacts/worksheet.md` |
| `npm run assets:check` | đạt: manifest hợp lệ, đủ hình cho mọi thứ game cần; 35 mục bị bên vẽ tự đánh dấu Fail hoặc Warn | `artifacts/assets.txt`, [ASSET-STATUS.md](ASSET-STATUS.md) |
| `npm run balance` | chạy xong, mã cấu hình `30bea722672f`; mục tiêu thắng đạt, thời lượng trận không đạt | [BALANCE-REPORT.md](BALANCE-REPORT.md) |
| `npm run e2e` | đạt: 137/137 kiểm tra, 9 nhóm, 390 giây | `artifacts/e2e.json`, `artifacts/screens/` |
| `npm run perf` | đạt mọi mục tiêu đã đo, xem dưới | `artifacts/perf.json`, `artifacts/perf.txt` |

## Trình duyệt, từng nhóm

Menu, đặt cua, nâng cấp, chọn nhánh, bán, gọi đợt, tạm dừng, lưu và nhập đều đi qua cú bấm chuột, chạm hoặc phím thật. Các trận dài do bot của game đánh nốt, qua đúng các hành động công khai của người chơi; bot không sửa tiền, máu hay bản lưu. Hầu hết các trận đó chạy tăng tốc; màn 1 và trùm đầu chạy ở 1× thật. Không có bước nào sửa bản lưu để mở màn.

### portrait: điện thoại dọc 360×640, cảm ứng

đạt, 16/16, 8 giây.

| Kiểm tra | | Ghi chú |
|---|---|---|
| không tràn ngang | đạt |  |
| chạm bãi chưa tiêu tiền, chờ xác nhận | đạt |  |
| nút xác nhận nằm trọn trong màn hình | đạt | {"x":10,"y":225.640625,"width":120,"height":46} |
| xác nhận thì đặt | đạt | {"id":1,"unit":"crab_brawler","x":240,"y":210,"level":0,"branch":null,"target":"first"} |
| nút bấm đủ to cho ngón tay (từ 36 px) | đạt | [] |
| xoay máy giữa trận không tràn, trận chạy tiếp | đạt |  |
| thắng màn 1 | đạt |  |
| nút ở màn kết quả bấm được | đạt | {"x":26,"y":506.984375,"width":308,"height":102} |
| Chiến dịch không tràn ngang | đạt |  |
| Thử thách không tràn ngang | đạt |  |
| Viễn Chinh không tràn ngang | đạt |  |
| Đội cua không tràn ngang | đạt |  |
| Triệu hồi không tràn ngang | đạt |  |
| Sổ tay không tràn ngang | đạt |  |
| Cài đặt không tràn ngang | đạt |  |
| không có lỗi hay cảnh báo trong console | đạt |  |

### landscape: điện thoại ngang 640×360, cảm ứng

đạt, 16/16, 7 giây.

| Kiểm tra | | Ghi chú |
|---|---|---|
| không tràn ngang | đạt |  |
| chạm bãi chưa tiêu tiền, chờ xác nhận | đạt |  |
| nút xác nhận nằm trọn trong màn hình | đạt | {"x":18.4375,"y":205.96875,"width":120,"height":46} |
| xác nhận thì đặt | đạt | {"id":1,"unit":"crab_brawler","x":240,"y":210,"level":0,"branch":null,"target":"first"} |
| nút bấm đủ to cho ngón tay (từ 36 px) | đạt | [] |
| xoay máy giữa trận không tràn, trận chạy tiếp | đạt |  |
| thắng màn 1 | đạt |  |
| nút ở màn kết quả bấm được | đạt | {"x":58,"y":288,"width":524,"height":60} |
| Chiến dịch không tràn ngang | đạt |  |
| Thử thách không tràn ngang | đạt |  |
| Viễn Chinh không tràn ngang | đạt |  |
| Đội cua không tràn ngang | đạt |  |
| Triệu hồi không tràn ngang | đạt |  |
| Sổ tay không tràn ngang | đạt |  |
| Cài đặt không tràn ngang | đạt |  |
| không có lỗi hay cảnh báo trong console | đạt |  |

### sizes: sáu cỡ cửa sổ

đạt, 7/7, 2 giây.

| Kiểm tra | | Ghi chú |
|---|---|---|
| 1920×1080: thấy trọn bãi, không bị che | đạt |  |
| 1280×720: thấy trọn bãi, không bị che | đạt |  |
| 1024×768: thấy trọn bãi, không bị che | đạt |  |
| 820×1180: thấy trọn bãi, không bị che | đạt |  |
| 640×360: thấy trọn bãi, không bị che | đạt |  |
| 360×640: thấy trọn bãi, không bị che | đạt |  |
| không có lỗi hay cảnh báo trong console | đạt |  |

### edges: chơi lại liên tục, đổi cỡ, bản lưu cũ, phòng trưng bày

đạt, 7/7, 5 giây.

| Kiểm tra | | Ghi chú |
|---|---|---|
| chơi lại 5 lần liền ở 2×: luôn về đầu trận, không cộng gì | đạt |  |
| chỉ còn một bãi chiến trên trang | đạt |  |
| đổi cỡ cửa sổ rồi đặt vẫn đúng ô | đạt |  |
| báo có bản lưu game cũ | đạt |  |
| bản lưu cũ còn nguyên | đạt |  |
| phòng trưng bày mở được | đạt |  |
| không có lỗi hay cảnh báo trong console | đạt |  |

### keyboard: thắng màn 1 chỉ bằng bàn phím

đạt, 12/12, 41 giây.

| Kiểm tra | | Ghi chú |
|---|---|---|
| phím 1 đưa con trỏ vào chỗ đặt hợp lệ | đạt |  |
| Enter đặt cua | đạt |  |
| Escape hủy | đạt |  |
| Space gọi đợt | đạt |  |
| F đổi tốc độ 2× | đạt |  |
| P mở tạm dừng, trận đứng yên | đạt |  |
| Tab không thoát khỏi hộp thoại | đạt |  |
| thời gian không chạy khi tạm dừng | đạt |  |
| thắng màn 1 chỉ bằng bàn phím, không có bot | đạt |  |
| vào sảnh bằng bàn phím | đạt |  |
| có viền khi focus | đạt | solid |
| không có lỗi hay cảnh báo trong console | đạt |  |

### sound: mở khóa âm thanh, tắt tiếng, ẩn tab, kết xuất từng bản

đạt, 11/11, 68 giây.

| Kiểm tra | | Ghi chú |
|---|---|---|
| im lặng trước thao tác đầu tiên | đạt |  |
| có tiếng sau cú bấm đầu | đạt |  |
| nhạc đúng vùng | đạt |  |
| đặt cua có phát tiếng | đạt |  |
| tắt tiếng thì không phát gì | đạt |  |
| ẩn tab: âm thanh ngưng, trận tạm dừng | đạt |  |
| quay lại thì có tiếng, trận vẫn chờ | đạt |  |
| 6 bản nhạc đều có tiếng, không có khoảng lặng quá 2 giây | đạt | lobby 0.122/0.1s, reef 0.113/0.1s, dunes 0.106/0.1s, frost 0.145/0.0s, abyss 0.154/0.1s, boss 0.168/0.0s |
| 40 hiệu ứng đều có tiếng | đạt |  |
| không bản nào vỡ tiếng | đạt |  |
| không có lỗi hay cảnh báo trong console | đạt |  |

### broken: mất hình, manifest hỏng, không lưu được

đạt, 7/7, 15 giây.

| Kiểm tra | | Ghi chú |
|---|---|---|
| mat manifest: vẫn chơi được | đạt | 1 vấn đề được ghi |
| manifest hong: vẫn chơi được | đạt | 1 vấn đề được ghi |
| mat mot sheet: vẫn chơi được | đạt | 1 vấn đề được ghi |
| thẻ cua mất hình vẫn có hình thay thế | đạt |  |
| không lưu được: có cảnh báo rõ, sảnh vẫn chạy | đạt |  |
| không lưu được: vẫn xuất được file | đạt |  |
| không có lỗi hay cảnh báo trong console | đạt |  |

### journey: bản mới tới hết 20 màn, Kỳ Cựu, Thử thách, Viễn Chinh, lưu và nhập

đạt, 57/57, 271 giây.

| Kiểm tra | | Ghi chú |
|---|---|---|
| bản lưu mới vào thẳng màn 1 | đạt |  |
| chỉ có Cua Lính | đạt |  |
| có hướng dẫn 1/5 | đạt |  |
| click đặt được cua, trừ đúng 100 | đạt | {"id":1,"unit":"crab_brawler","x":240,"y":210,"level":0,"branch":null,"target":"first"} |
| bấm Bắt đầu thì vào đợt 1 | đạt |  |
| bấm thêm lần nữa không gọi chồng đợt đang ra quân | đạt |  |
| nâng cấp bằng chuột | đạt |  |
| nhận Cua Pháo ngay trong trận | đạt |  |
| thắng màn 1 ở tốc độ thật 1× | đạt | đồng hồ 61s, trận 59s |
| đồng hồ trận khớp đồng hồ thật | đạt | 60.6 / 59.1 |
| thưởng: 4 vé, Pháo và Khiên | đạt | 4 vé, 80 ngọc |
| bấm đúp chỉ trừ 1 vé | đạt | 3 vé, 1 lần |
| tải lại giữa lúc mở vỏ không mất và không quay lại | đạt | [["crab_artillery","crab_brawler","crab_guard"],{"crab_brawler":5},1,3,90] / [["crab_artillery","crab_brawler","crab_guard"],{"crab_brawler":5},1,3,90] |
| bỏ cua khỏi đội | đạt |  |
| đưa cua vào đội | đạt |  |
| thắng màn 2 | đạt |  |
| thắng màn 3 | đạt |  |
| màn 3 tặng Cua Pháp Sư | đạt |  |
| lần lột xác đầu có hỏi lại | đạt |  |
| chọn nhánh A | đạt |  |
| chọn nhánh B | đạt |  |
| bán hoàn 70%: 590 thành 413 | đạt | +413 |
| thắng màn 4 | đạt |  |
| không đặt cua thì thua, có gợi ý | đạt | Bọ Dò lấy mất 12 máu tổ, từ đợt 1. Cua nào cũng đánh được.  Còn 637 Xu Cát chưa tiêu khi thua. Tiền để dành không bắn được ai. |
| chơi lại từ đầu, tiền ban đầu, không cộng thưởng | đạt |  |
| thắng trùm đầu sau khi chơi lại | đạt |  |
| vào tiếp lần 1: đúng tiền, máu, đợt, cua | đạt | 320/320 |
| vào tiếp lần 2: đúng tiền, máu, đợt, cua | đạt | 320/320 |
| thắng trận đã vào tiếp | đạt |  |
| trả thưởng màn 6 đúng: 100 ngọc + 10 mỗi sao | đạt | 130 ngọc, 3 sao |
| tải lại sau khi nhận không cộng lần hai, không còn trận dở | đạt |  |
| thắng màn 7 | đạt | 1 lượt |
| thắng màn 8 | đạt | 1 lượt |
| thắng màn 9 | đạt | 1 lượt |
| thắng màn 10 | đạt | 1 lượt |
| thắng màn 11 | đạt | 1 lượt |
| thắng màn 12 | đạt | 1 lượt |
| thắng màn 13 | đạt | 1 lượt |
| thắng màn 14 | đạt | 1 lượt |
| thắng màn 15 | đạt | 1 lượt |
| thắng màn 16 | đạt | 1 lượt |
| thắng màn 17 | đạt | 1 lượt |
| thắng màn 18 | đạt | 1 lượt |
| thắng màn 19 | đạt | 1 lượt |
| thắng màn 20 | đạt | 1 lượt |
| có cảnh kết | đạt |  |
| đủ 20 màn và đủ quà Băng, Sấm, Nhật Thực | đạt | 43 sao |
| Kỳ Cựu: tổ 10 máu | đạt |  |
| thắng Kỳ Cựu 1 | đạt |  |
| Kỳ Cựu không đụng sao thường | đạt |  |
| vào Thử thách 1 | đạt |  |
| thắng Thử thách 1 | đạt |  |
| dừng Viễn Chinh nhận 5 ngọc mỗi đợt, đúng một lần | đạt | 11 đợt, +55 |
| xóa xong về màn 1, bản sạch | đạt |  |
| bản lưu hỏng bị từ chối | đạt |  |
| nhập lại giống hệt | đạt |  |
| không có lỗi hay cảnh báo trong console | đạt |  |

### boss: trùm đầu ở tốc độ thật

đạt, 4/4, 390 giây.

| Kiểm tra | | Ghi chú |
|---|---|---|
| thanh máu trùm hiện ra | đạt |  |
| thắng Cai Ngục San Hô ở 1× | đạt | 298s thật, 297s trong trận, tổ còn 20 |
| đồng hồ trận khớp đồng hồ thật | đạt |  |
| không có lỗi hay cảnh báo trong console | đạt |  |

## Hiệu năng

Đo bằng `npm run perf`, chạy một mình trên máy. Cảnh nặng là cảnh dựng riêng để đo: 18 cua cấp 5 đủ 8 loại, 150 địch không chết, mọi hiệu ứng, chất lượng Cao.

| Đo | Mục tiêu | Kết quả | |
|---|---|---|---|
| Mã, font và hình bắt buộc trước khi chơi màn 1 | 8 MB | 6.97 MB (0.33 MB mã và font, 6.64 MB hình: 5 file) | đạt |
| Toàn bộ màn đầu | 15 MB | 10.62 MB, 21 file | đạt |
| Vào sảnh lần đầu, thêm | | 4.1 MB | |
| Máy bàn 1920×1080, 18 cua, 150 địch, 3 phút | 60 khung/giây | 144 khung/giây (màn hình 144 Hz); 50% khung trong 6.9 ms, 99% trong 7.1 ms, chậm nhất 13.7 ms; 0 khung quá 33 ms; 0 tác vụ dài | đạt |
| Giả lập máy yếu: 640×360 @2x, CPU chậm 4 lần, 1 phút | 30 khung/giây | 131.6 khung/giây; 99% trong 14 ms, chậm nhất 34.7 ms; 2 khung quá 33 ms | đạt trên giả lập |
| Bộ nhớ JS sau 10 vòng trận, chơi lại, sảnh | không rò | 3.24 → 3.49 MB; node 586 → 587; listener 35 → 35 | đạt |
| Vòng vẽ còn chạy khi đã về sảnh | 0 | 0 | đạt |
| Đồng hồ trận so với đồng hồ thật | khớp | 180 / 180 giây | đạt |

Bộ nhớ tăng khoảng 0,025 MB mỗi vòng trong khi số node và listener đứng yên; nhiều khả năng là nhật ký chơi, vốn được giữ có giới hạn. Card đồ họa là RTX 5070 Ti, nên "máy yếu" ở đây chỉ làm chậm CPU, không làm chậm GPU: **không phải số đo trên điện thoại thật**.

## Lỗi tìm thấy khi kiểm và đã sửa

| Lỗi | Tìm bằng | Sửa |
|---|---|---|
| Gọi đợt sớm qua mốc tặng quà thì không bao giờ nhận Cua Pháo (màn 1) hay Còi Sóng (màn 3) | E2E màn 1 ở 1× | Quà trao ngay khi các đợt trước mốc đã sạch; có unit test cho đúng tình huống này |
| Ảnh nền sảnh và màn triệu hồi 404 khi game nằm ở thư mục con | E2E trên bản build | Đường dẫn ảnh nền tính theo trang, không theo file CSS |
| Mất một ảnh cua thì thẻ cua trống | Xem ảnh chụp E2E | Ảnh hỏng được báo cho giao diện để vẽ hình thay thế; thử tải lại một lần |
| Điện thoại ngang: phải cuộn mới thấy nút ở màn kết quả | E2E 640×360 | Hàng nút dính đáy hộp thoại |
| Bấm đúp nút gọi cua đóng luôn màn mở vỏ sò | Đọc mã khi viết E2E | Màn mở vỏ chỉ đóng bằng nút |
| Bản build kéo theo 9 MB hình game cũ | Đọc danh sách file trong `dist/` | Loại khỏi bản build, file gốc giữ nguyên |

Các lần E2E hỏng còn lại là lỗi của chính kịch bản test: so cả thứ tự danh sách cua, chờ điểm lưu trong khi bot gọi đợt chồng, bấm lúc màn che còn bật, Tab vào nhầm mục, không xóa bản lưu giữa hai bước. Đã sửa kịch bản, game không đổi. Lượt cuối ở trên chạy sạch, không chạy lại riêng nhóm nào.

## Chưa làm

| Mục | Tình trạng |
|---|---|
| Chơi thử với người thật | **Chưa làm.** Quy trình ở [PLAYTEST.md](PLAYTEST.md). Không có kết luận nào về độ vui hay độ khó cảm nhận |
| Điện thoại hay máy tính bảng thật | **Chưa làm.** Chỉ có giả lập cảm ứng và cỡ màn hình trong Chrome |
| Safari, Firefox, Chrome trên Android hay iOS | **Chưa làm.** Chỉ chạy Chrome 159 trên Windows |
| Trình đọc màn hình | **Chưa làm.** Có nhãn ARIA, focus trong hộp thoại, chơi trọn màn 1 bằng bàn phím; chưa thử với NVDA hay VoiceOver |
| Nghe nhạc và hiệu ứng bằng tai | **Chưa làm.** E2E chỉ đo: mọi bản có tiếng, không vỡ tiếng, không lặng quá 2 giây |
| Nhìn bằng mắt người | Tao xem ảnh chụp E2E ở mọi cỡ màn hình; đó không thay cho người chơi thật nhìn |
| Kỳ Cựu màn 2-20, Thử thách 2-8 trên trình duyệt | Chỉ chạy bằng mô phỏng trong `npm run balance`; trên trình duyệt chỉ chạy Kỳ Cựu 1 và Thử thách 1 |
| Viễn Chinh tới đợt 60 | Bot chưa lần nào tới, nên màn "Viễn Chinh hoàn tất" chưa hiện ra lần nào. Phần trả ngọc khi dừng giữa chừng đã kiểm |
| Thời lượng trận | 7 màn dài hơn 8 phút với bot ở 1×; xem báo cáo cân bằng |
| Chạy offline sau khi tải | Không có service worker; chỉ có bộ nhớ đệm bình thường của trình duyệt |
