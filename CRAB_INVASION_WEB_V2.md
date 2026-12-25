# Crab Invasion V2 • Kế hoạch làm lại web 2D cho Claude Code

**Bản thiết kế độc lập · 20 màn · 30 loài · 10 phase triển khai**

Mục tiêu playtest đầu tiên là nhìn vào trận trong hai giây và trả lời được ba câu. Cua nào đang chịu đòn? Địch sắp làm gì? Nên tiêu tiền vào con nào tiếp theo? Khi có xung đột với plan ổ cua V1, áp dụng tài liệu này cho bản web.

## 1. Giao việc từng phiên

Lưu tại `docs/CRAB_INVASION_WEB_V2.md`. Prompt mẫu cho Claude:

> Đọc docs/CRAB_INVASION_WEB_V2.md, hướng dẫn repo và docs/WEB_V2_PROGRESS.md nếu có. Làm Phase 01 trên project web đang chạy. Kiểm tra code, sprite, save và test hiện có trước khi sửa. Giữ những phần còn phù hợp. Viết code chạy được, thực hiện test, chơi thử trên browser nếu có thể. Ghi trạng thái, lệnh chạy, file sửa, test thực tế, ảnh và việc dở vào nhật ký. Chỉ làm phase được giao, không publish. Không đánh dấu PASS nếu chưa chạy.

Phiên sau thay số phase. Nếu hết context, dùng “Đọc nhật ký, kiểm tra code thật rồi tiếp tục phase dở từ test chưa đạt đầu tiên”. Không cần file V1 để hiểu luật chơi.

### Quyết định sản phẩm

| Giữ | Bỏ khỏi gameplay V2 | Thêm |
|---|---|---|
| Web 2D, sprite có sẵn, đường đơn, điểm chiếm, boss, EXP | Tổ, ô xây, auto spawn, nâng/sell ổ, nhánh trong trận | Bấm thẻ gọi 1 cua ngay tại cờ mới nhất |
| 6 thẻ và 2 skill, pan/zoom, chỉnh tốc độ | Hold, Charge, đổi lane, chọn từng quân, upgrade cua trong trận | Giá, cooldown, điểm quân, trần hiển thị, dự báo đòn |
| Profile local, báo cáo và công cụ balance | Lobby, AFK, gacha, backend, Robux | Mở cua qua ải, chơi lại để lên cấp, 4 vùng × 5 màn |

Các giá trị dưới đây là giả thuyết để test. Bản V2 ưu tiên đọc được combat. Chọn 20 điểm quân **và tối đa 12 cua sống** lúc đầu, thay cho đề xuất 15 con. Đây là hai nút chỉnh riêng trong Lab. Chưa có kết quả playtest xác nhận. Cơ chế combo và thử thách để sau khi vòng chiến đấu cơ bản đã vui.

## 2. Một trận cụ thể

1. Chọn màn, xem kiểu địch, phần thưởng mới và một gợi ý ngắn. Chọn 6 loài khác nhau trong danh sách đã mở, hoặc Auto Deck. Xem trước bản đồ, có 200 Gold. Không chạy đồng hồ hay tích tiền khi chưa gọi con đầu.
2. Nhấn Hermit tốn 120, Red tốn 50. Còn 30 Gold, 3/20 điểm, 2/12 con. Đúng 12 giây sau có 150 nếu không có bounty. Chọn gọi Medic ngay hoặc đợi thêm 5 giây mua Economy II.
3. Ở làng, thả Pirate để bắn thợ hoặc Bomb phá nhà. Khi phá Core, đổi cờ, nhận tiền, điểm gọi tự dời lên. Cua đang sống giữ nguyên vị trí, HP và cooldown.
4. Qua cầu, quan sát vòng báo pháo. Chờ đạn nổ để gọi DPS, hoặc chọn Shield nếu tank sắp gục. Chiếm cầu được thêm thu nhập.
5. Vào doanh trại, cân nhắc dành 5 điểm quân cho Galaxy hay lấp chỗ bằng Thunder + Medic. Tại lâu đài hạ boss, sau đó phá Core trước deadline.
6. Bảng kết quả cho biết ai nhận EXP, loài vừa mở, số Gold bị tràn và đòn địch gây thiệt hại lớn nhất. Chơi lại hoặc chọn ngay màn kế. Mục tiêu thời lượng 4–8 phút ở x1, không ép chờ khi đánh nhanh.

### Trạng thái và lệnh

`Loadout → Preview → Running ⇄ Paused → Won | Lost | Abandoned → Results`. Chỉ deploy hợp lệ đầu tiên mở Running. Khi pause có thể xem thẻ, không tích tiền, không xếp hàng lệnh. Ẩn tab tự pause, khi quay lại chờ người chơi tiếp tục.

- Thẻ 1–6 hoặc tap thẻ gọi **đúng 1** con. Không chọn điểm đặt, không giữ để spam. Mỗi loài có hồi chiêu riêng từ lúc gọi thành công. Thẻ hiển thị giá, điểm, số đang sống, vòng hồi và lý do khóa cụ thể. Nếu thiếu nhiều thứ, tooltip liệt kê đủ.
- Cùng tick xử lý theo sequence. Validate phase, deck, tiền, cooldown, giới hạn loài, tổng điểm, tổng số và hạn mức Mythic trước khi thay đổi. Trừ tiền, giữ chỗ, tạo entity, bắt đầu cooldown trong một giao dịch. Lỗi không mất tiền. Tắt auto-repeat phím và chặn click xuyên HUD.
- Cua chết, Bomb nổ hoặc bị rút trong test thì giải phóng điểm đúng một lần. Không trả Gold. Phoenix giữ chỗ suốt thời gian hồi sinh. Chỉ được có **1 Mythic bất kỳ** đang sống. Không có hàng chờ sau khi đầy.
- Tránh kẹt đội hình bằng cách cho mọi cua có khả năng gây damage hoặc tự tiêu hao. Nếu liên tục chạm cả hai trần, đo thời gian không có quyết định trước khi thêm lệnh mới. Không tự cho bán hoặc xóa quân.
- Deck hợp lệ có ít nhất 2 loài giá ≤200, ít nhất một trong số đó đánh thường trực tiếp. Auto Deck ưu tiên một tank, DPS rẻ, sustain, siege, xử lý nhiều mục tiêu và một slot linh hoạt. Cho đổi deck tự do ngoài trận.

### Kinh tế trong trận

| Economy | Gold/s | Ví tối đa | Mua cấp này | Giây hoàn vốn biên |
|---|---:|---:|---:|---:|
| I | 10 | 500 | 0 | — |
| II | 15 | 800 | 200 | 40 |
| III | 20 | 1.200 | 400 | 80 |
| IV | 25 | 1.600 | 600 | 120 |
| V | 30 | 2.000 | 800 | 160 |
| VI | 40 | 3.000 | 1.200 | 120 |

Đây là nâng cấp duy nhất khi đang đánh. Giá và thu nhập hiệu lực từ tick tiếp theo khi thanh toán thành công. Ví chặn tất cả nguồn Gold, hiện “Ví đầy” và ghi phần tràn. Thưởng checkpoint có preview để người chơi có thể tiêu trước. Hiện cấp ví cần đạt khi một thẻ đắt hơn trần. Không có tiền vĩnh viễn.

| Ký hiệu | Điều kiện chiếm | Quà |
|---|---|---|
| V • Village | Phá Village Core | +200 Gold, điểm gọi mới |
| B • Bridge | Hạ Guardian | +5 Gold/s đến hết trận, điểm gọi mới |
| M • Military Camp | Hạ Captain | +300 Gold, điểm gọi mới |
| K • Keep | Hạ King rồi phá Castle Core | Kết quả, EXP, mở khóa |

Lính thường cho 3 Gold, tower 25. Không bounty cho quân viện sinh thêm, xe, quân rút hoặc mục tiêu đã thưởng chốt. Chỉ kích hoạt khu hiện tại. Cổng chưa mở chặn mọi quân. Thu cờ một lần, hủy lịch viện và đạn thuộc khu cũ, đưa cờ spawn mới vào vùng an toàn trước chốt kế. Chỉ tấn công địch cùng đoạn đang mở. Không tái chiếm.

### Kỹ năng và phối hợp

- **Q Bubble Shield** giảm 50% sát thương cho cua trong 6s, hồi 40s. **E Frenzy** tăng 50% tốc đánh trong 8s, hồi 45s. Cả hai sẵn sàng từ đầu, bao gồm quân gọi mới khi hiệu lực còn. Đòn tự nổ không nhân theo tốc đánh. Không reset skill ở chốt.
- Phối hợp tự nhiên trước. Knight kéo hỏa lực cho Bomb, Medic giữ tank, Frost giữ cụm lính cho Thunder. Không yêu cầu người chơi thuộc bảng tương khắc.
- Thử thêm 3 combo tự kích hoạt ở Phase 08, cho phép tắt để so A/B. **Dẫn điện** khi Thunder đánh mục tiêu đang chịu Frost, thêm 20% damage đòn chính. **Phá giáp** khi Bomb nổ vào nhà đang có Toxic, thêm 20% damage chính. **Hộ tống** khi Medic hồi thực cho Hermit dưới 40% HP, cấp khiên 25 trong 3s, hồi riêng 10s trên mỗi Hermit. Không kích hoạt dây chuyền. Hiện một icon nhỏ thay cho chữ bay.

## 3. Danh mục 30 cua

ID là khóa ổn định cho config và save. Dùng sprite manifest để ánh xạ ID với tên file thật. Cột CD là giây chờ gọi lại. P là điểm quân, Max là số sống riêng loài. Đòn là damage hoặc heal của Medic. Chu kỳ là giây giữa hai đòn. V là tốc độ u/s. R là tầm theo đơn vị simulation u. Số liệu cấp 1. Các hệ số tác động lên đòn gốc nếu không ghi khác.

### 1 sao · Common

| ID | Gold | CD | P | Max | HP | Đòn | Chu kỳ | V | R | Nội tại | Cách dùng và luật |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|---|
| Red | 50 | 2 | 1 | 5 | 65 | 13 | 1 | 10 | 4 | Kẹp nhanh | Đòn thứ 3 gây thêm 12 lên cùng mục tiêu. Dùng lấp chỗ trống sau loạt pháo. |
| Blue | 75 | 4 | 2 | 2 | 170 | 12 | 1.4 | 8 | 4 | Mai xanh | Chặn 35 sát thương từ đòn đầu. Thả trước Sniper để đỡ phát bắn. |
| Sand | 65 | 3 | 1 | 3 | 48 | 9 | 0.55 | 12 | 4 | Càng đôi | Hai nhát đầu xuyên 50% giáp. Bóc lớp khiên tính theo số đòn. |
| Mud | 80 | 5 | 1 | 2 | 70 | 10 | 1.2 | 9 | 10 | Bùn dính | Làm chậm lính 25% trong 2s. Giữ quân tiếp viện trong vùng lửa. |
| Tiny | 40 | 3 | 1 | 3 | 42 | 8 | 0.8 | 14 | 3 | Lách đạn | Né đúng 1 đòn đơn mục tiêu mỗi 8s, sẵn sàng lúc gọi. Không né AoE. |

### 2 sao · Uncommon

| ID | Gold | CD | P | Max | HP | Đòn | Chu kỳ | V | R | Nội tại | Cách dùng và luật |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|---|
| Hermit | 120 | 5 | 2 | 3 | 255 | 17 | 1.5 | 8 | 4 | Vỏ ốc | Giảm 25% damage vật lý. Đi trước Medic ở đoạn nhiều tên. |
| Coconut | 135 | 6 | 2 | 2 | 150 | 36 | 1.5 | 9 | 4 | Bổ dừa | Đòn đầu vào mỗi công trình ×2, thưởng mở giao tranh. |
| Bucket | 140 | 7 | 2 | 2 | 190 | 16 | 1.2 | 8 | 4 | Úp xô | Mỗi 7s đỡ thay một phát đạn đơn cho đồng minh trong 8u, giảm 40% đòn đó. Không chuyển tiếp. |
| Rock | 165 | 8 | 2 | 2 | 285 | 19 | 1.6 | 7 | 4 | Trụ vững | Miễn đẩy lùi và giảm 35% sát thương vùng. Khắc chế cầu gió. |
| Runner | 100 | 5 | 1 | 2 | 85 | 16 | 0.9 | 17 | 4 | Nước rút | Sau 2s chạy liên tục, cú đánh kế ×2. Không vượt cổng hoặc blocker. |

### 3 sao · Rare

| ID | Gold | CD | P | Max | HP | Đòn | Chu kỳ | V | R | Nội tại | Cách dùng và luật |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|---|
| Bomb | 200 | 10 | 2 | 3 | 125 | 320 | 1 | 11 | 5 | Tự nổ | Nổ một lần vào nhà, 50% lên lính trong 7u. Gặp boss hoặc bị lính chặn 2s thì nổ 60% lên mục tiêu chính. Chết dọc đường không nổ. |
| Medic | 150 | 8 | 2 | 2 | 96 | 24 | 1.6 | 9 | 15 | Băng bó | Hồi 24 cho đồng minh khác thiếu % HP cao nhất. Nếu không ai bị thương thì bắn 8 damage. Không tự hồi. |
| Knight | 220 | 10 | 3 | 2 | 360 | 24 | 1.4 | 8 | 4 | Khiêu khích | Lần đầu gặp địch, buộc tower thường trong 20u ưu tiên mình 4s nếu trong tầm bắn. Không đổi đạn đã bay. |
| Pirate | 190 | 7 | 2 | 2 | 95 | 32 | 1.2 | 9 | 20 | Hỏa mai | Ưu tiên lính hỗ trợ. Mỗi đòn thứ 4 xuyên giáp. Thích hợp trị thợ sửa. |
| Ninja | 240 | 10 | 2 | 2 | 105 | 35 | 1 | 13 | 5 | Ẩn thân | Tower không khóa trong 5s đầu hoặc đến lúc đánh. Đòn đầu ×2, vẫn dính AoE. |

### 4 sao · Epic

| ID | Gold | CD | P | Max | HP | Đòn | Chu kỳ | V | R | Nội tại | Cách dùng và luật |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|---|
| Thunder | 350 | 12 | 3 | 2 | 195 | 60 | 1.5 | 10 | 13 | Sét lan | Đánh 3 mục tiêu khác nhau, hệ số 1/0,7/0,5, nhảy tối đa 8u. Chống lính đông. |
| Magma | 360 | 15 | 3 | 2 | 240 | 50 | 1.6 | 8 | 12 | Nóng chảy | Đốt nhà 16/s trong 4s, giảm hồi phục mục tiêu 50% trong lúc cháy. |
| Frost | 310 | 13 | 3 | 2 | 185 | 34 | 1.5 | 9 | 14 | Sương giá | Đòn thứ 3 đóng băng lính 1,5s hoặc làm chậm tốc đánh tower 25% trong 3s. Boss chỉ nhận giảm tốc đánh 10%. |
| Toxic | 325 | 14 | 3 | 2 | 175 | 30 | 1.2 | 9 | 12 | Ăn mòn | Độc 9/s trong 4s, giảm 10 điểm % giáp mục tiêu, tối thiểu 0. Hỗ trợ đội vật lý. |
| Samurai | 390 | 15 | 3 | 2 | 245 | 75 | 1.5 | 11 | 6 | Rút kiếm | Chém tối đa 3 lính trong 6u phía trước. Tăng 35% lên lính dưới 40% HP. |

### 5 sao · Legendary

| ID | Gold | CD | P | Max | HP | Đòn | Chu kỳ | V | R | Nội tại | Cách dùng và luật |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|---|
| Dragon | 600 | 20 | 4 | 2 | 460 | 105 | 2 | 9 | 14 | Hơi lửa | Hình quạt 60°, tối đa 4 mục tiêu. Đốt 12/s trong 3s, cùng hiệu ứng cháy với Magma. |
| Phoenix | 650 | 28 | 4 | 1 | 320 | 72 | 1.4 | 11 | 12 | Tái sinh | Hồi sinh 1 lần sau 2s với 40% HP ở cùng vị trí. Giữ chỗ khi chờ, không hồi nếu đã hết trận. |
| Mecha | 700 | 24 | 4 | 1 | 450 | 145 | 2.5 | 7 | 19 | Pháo công thành | ×1,8 lên nhà, tối đa một phát mỗi chu kỳ. Bắn qua hàng lính trong cùng khu. |
| Angel | 550 | 22 | 3 | 1 | 250 | 45 | 2 | 9 | 16 | Vòm sáng | Mỗi 7s cấp khiên 55 trong 4s cho 3 đồng minh gần nhất. Đòn thường gây damage. |
| Kraken | 750 | 26 | 4 | 1 | 780 | 65 | 1.6 | 7 | 7 | Xúc tu | Giữ chân 2 lính gần nhất 1s mỗi 5s, tự hồi 3% HP tối đa khi kích hoạt trúng, không tác dụng boss. |

### 6 sao · Mythic

| ID | Gold | CD | P | Max | HP | Đòn | Chu kỳ | V | R | Nội tại | Cách dùng và luật |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|---|
| Galaxy | 1000 | 35 | 5 | 1 | 950 | 165 | 2 | 8 | 15 | Hố đen | Cứ 3 đòn gom tối đa 4 lính thường trong 9u về tâm và gây 110 damage vùng. Không kéo qua chốt. |
| AbyssalEmperor | 1050 | 40 | 5 | 1 | 830 | 115 | 1.6 | 9 | 13 | Đội quân bóng | Mỗi 4 đòn tạo 2 bóng kẹp ngay mục tiêu, mỗi bóng 85 damage. Chỉ là VFX một lần, không sinh entity. |
| Leviathan | 1150 | 42 | 5 | 1 | 1550 | 96 | 1.8 | 7 | 6 | Tường sóng | Khi lần đầu dưới 50% HP tạo sóng giảm 30% damage cho đồng minh trong 12u trong 5s. |
| Chronos | 1100 | 40 | 5 | 1 | 760 | 110 | 1.6 | 9 | 15 | Chậm thời gian | Mỗi 10s giảm 40% tốc đánh của 3 tower gần trong 18u trong 4s. Không lùi timer, không khóa boss. |
| WorldCrusher | 1200 | 45 | 5 | 1 | 1050 | 260 | 3 | 7 | 6 | Địa chấn | ×2 lên nhà. Mỗi đòn thứ 3 phá thêm 300 khiên HP hoặc 2 lớp khiên đếm hit, không xuyên miễn nhiễm. |

**Quy ước:** Đòn vật lý bị giáp giảm theo %. Thunder, Frost, Magma, Toxic, Dragon, Galaxy, Chronos và sát thương theo thời gian dùng phép. Tác động cùng ID hiệu ứng chỉ làm mới thời lượng, lấy giá trị mạnh hơn. Giảm damage từ nguồn khác nhau nhân tuần tự, giới hạn giảm 80% trước khiên HP. Miễn nhiễm thật và né đòn xét trước. Damage vượt HP không tính vào thống kê. Khiên hit chỉ mất lớp do đòn trực tiếp, không tính DoT, proc hoặc bóng. Trừ hit xong không cho damage của chính hit phá lớp cuối xuyên qua. Cho kết quả ổn định khi cùng tick bằng thứ tự entity ID.

## 4. Chiến dịch 20 màn

**8 loài sở hữu sẵn:** Red, Blue, Mud, Hermit, Bomb, Medic, Pirate, Thunder. Đội hình mặc định Red / Hermit / Medic / Bomb / Pirate / Thunder. Mở thêm 22 loài bằng first clear. Tất cả cách xử lý gợi ý dưới đây dùng cua có thể sở hữu trước màn. Không đòi hỏi đem đúng một loài mới thắng.

### Tuyến đường và cách đọc bảng

Mặt biển ở dưới, thành ở trên. Một đường liên tục qua các mốc theo thứ tự cột Chốt. Tọa độ minh họa dạng phần trăm khung bản đồ, gốc trên trái. Tạo polyline mềm, đo cùng một đường cho render và di chuyển. Phân bố V/B/M ở khoảng 23/49/74% chiều dài, K ở cuối. Với màn ít chốt, bỏ mốc không dùng và phân bố lại đều. Điểm gọi ở cờ, có vùng đệm khoảng 6u trước quân địch. Mỗi màn thay vị trí tower, điểm ngoặt và vật cản. Không dựng 20 bản sao chỉ khác HP.

| Route | Điểm từ biển tới thành | Chiều dài tham chiếu | Đặc điểm |
|---|---|---:|---|
| A | (50,93) (22,77) (70,56) (26,33) (50,8) | 320u | Đường chữ S, cận chiến dễ tiếp cận |
| B | (25,93) (72,76) (50,61) (50,39) (25,27) (54,8) | 360u | Cầu thẳng, dễ nhận ra vùng nổ |
| C | (74,93) (24,78) (24,60) (76,44) (76,24) (48,8) | 340u | Đoạn thẳng cạnh tháp tầm xa |
| D | (50,93) (18,76) (80,57) (22,37) (50,20) (50,8) | 390u | Sân boss rộng, hai bệ pháo hai bên |

### Vùng 1 • Bãi biển lâu đài cát

| Màn | Tên | Hạn (s) | Chốt | Route | Cơ chế | Kịch bản cụ thể | Cách ứng phó | Mở sau thắng |
|---:|---|---:|---|---|---|---|---|---|
| 1 | Bãi tập | 300 | V K | A | Hàng rào | Archer chỉ bắn cua đi đầu. Cho xem tia khóa mục tiêu 1s trước phát đầu. | Thả Hermit trước rồi Red, hoặc dùng Blue hấp thụ đạn. | Sand |
| 2 | Bến pháo | 330 | V B K | B | Pháo thử | Cannon đầu cầu đánh dấu cụm đông nhất trong 1,5s. Bắn lại sau 6s. | Chờ đạn nổ rồi thả Medic hoặc bấm Shield khi đã gom đội. | Bucket |
| 3 | Đê vỏ sò | 360 | V B K | C | Khiên 6 lớp | Core cuối chặn 6 lần đánh, không tự hồi. Từng nhát hợp lệ bóc 1 lớp. | Dùng Sand bóc lớp trước Bomb, đừng tiêu đòn lớn vào khiên. | Runner |
| 4 | Làng thợ mộc | 360 | V B M K | A | Sửa thành | Tại M, thợ sửa hồi 3% HP mục tiêu mỗi 5s, tối đa 5 lần. Đứng cách blocker 9u. | Pirate ưu tiên thợ hoặc tập trung Frenzy vượt lượng hồi. | Knight |
| 5 | Vua cát | 420 | V B M K | D | Sand King | Mỗi 14s đập vùng trước mặt sau 2s báo động. 50% HP gọi 4 Soldier một lần. | Giữ Shield cho đòn đập, Thunder cho viện quân. | Rock,Tiny |

### Vùng 2 • Làng chài và kênh triều

| Màn | Tên | Hạn (s) | Chốt | Route | Cơ chế | Kịch bản cụ thể | Cách ứng phó | Mở sau thắng |
|---:|---|---:|---|---|---|---|---|---|
| 6 | Kênh cạn | 360 | V B M K | B | Nước rút | Mỗi 20s, trong 6s lính địch tại cầu mất 50% giáp hiện có. Hiện đồng hồ thủy triều. | Giữ Frenzy đến lúc triều xuống hoặc Pirate xuyên giáp. | Coconut |
| 7 | Tháp canh | 390 | V B M K | C | Sniper | Mỗi 8s khóa cua có damage cơ sở cao nhất trong tầm, báo 2s, bắn 130 damage vật lý. | Bucket đỡ hộ hoặc Knight hút khóa trước khi đưa DPS vào. | Ninja |
| 8 | Cầu gió | 390 | V B M K | B | Gió ngược | Mỗi 12s đẩy cua ở B lùi 9u, không lùi qua điểm spawn. Tối đa 4 lần. | Rock giữ tuyến, Runner trở lại nhanh, Pirate bắn ngoài vùng. | Frost |
| 9 | Chợ cá | 420 | V B M K | A | Đoàn xe | Ba xe tiếp viện tại M cách nhau 12s. Xe sống sau 8s cho Captain khiên 180 trong 6s. | Bắn xe bằng Pirate hoặc để khiên tự hết rồi dồn sát thương. | Toxic |
| 10 | Thuyền trưởng | 450 | V B M K | D | Fisher Captain | Mỗi 16s quăng lưới khóa đánh hai cua gần nhất 3s. Dưới 50% HP triệu hồi thợ sửa một lần. | Giữ tank ở trước, gửi Ninja hoặc Pirate diệt thợ. | Samurai,Magma |

### Vùng 3 • Quần đảo hải tặc

| Màn | Tên | Hạn (s) | Chốt | Route | Cơ chế | Kịch bản cụ thể | Cách ứng phó | Mở sau thắng |
|---:|---|---:|---|---|---|---|---|---|
| 11 | Vũng thuốc súng | 390 | V B M K | C | Thùng nổ | Mỗi khu có 1 thùng 120 HP, nổ 220 lên địch trong 10u sau 1s khi vỡ. Không gây friendly fire. | Gọi tầm xa sớm để nổ giữa lính hoặc dùng Bomb dọn công trình. | Angel |
| 12 | Đồn thiết giáp | 420 | V B M K | A | Giáp nặng | Lính và Guardian có 40% giáp vật lý. Sau mỗi lần đánh, Guardian lộ điểm yếu trong 2s, mất giáp. | Toxic hỗ trợ, dùng sét hoặc canh Frenzy sau cú đánh. | Dragon |
| 13 | Rạn sọ | 420 | V B M K | B | Cờ hiệu | Một cột cờ ở B và M buff 35% tốc đánh tower trong khu tới khi bị phá. | Gọi Siege xử cờ hoặc dùng Shield chịu đợt đầu rồi hạ mục tiêu chính. | Mecha |
| 14 | Hẻm sương | 450 | V B M K | C | Sương mù | Tại M và K sương bật 5s mỗi 15s, giảm tầm cả hai phe 35%, tầm tối thiểu 4u. | Đưa cận chiến lên khi Sniper giảm tầm, gọi Pirate sau sương. | Phoenix |
| 15 | Đô đốc đen | 450 | V B M K | D | Pirate Lord | Cứ 20s đổi giữa khiên 8 hit và khiên 500 HP, mỗi khiên tồn tại 7s. Không chồng. | Sand phá lớp, Mecha phá HP hoặc dồn lúc khiên tan. | Kraken,Galaxy |

### Vùng 4 • Pháo đài thủy triều

| Màn | Tên | Hạn (s) | Chốt | Route | Cơ chế | Kịch bản cụ thể | Cách ứng phó | Mở sau thắng |
|---:|---|---:|---|---|---|---|---|---|
| 16 | Cổng ngập | 420 | V B M K | B | Cống nước | Tại B cứ 15s có 5s dòng xiết giảm 50% tốc chạy cua đang đi. Không giảm tốc đánh. | Đưa tank qua trước, dự trữ tiền cho sau nhịp nước. | AbyssalEmperor |
| 17 | Pháo đài đôi | 450 | V B M K | D | Hai khẩu đội | Cannon trái và phải tại M lệch pha 3s, mỗi khẩu bắn mỗi 8s, báo đỏ riêng. | Bật Shield che hai đợt hoặc chia thời điểm gọi quân. | Leviathan |
| 18 | Xưởng đồng hồ | 450 | V B M K | A | Quá tải | Tại M và K tower tăng tốc 50% trong 6s rồi ngừng 4s, lặp chu kỳ 18s. | Dùng Frost kìm nhịp, chờ lúc tower nghỉ để thả Bomb. | Chronos |
| 19 | Lũy san hô | 480 | V B M K | C | Lõi san hô | Core có 2 trụ hộ vệ, mỗi trụ còn sống giảm 25% damage lên Core, cộng tối đa 50%. | Mecha phá trụ hoặc giữ đội cận chiến đánh thẳng. Miễn nhiễm do King vẫn ưu tiên. | WorldCrusher |
| 20 | Vương miện thủy triều | 480 | V B M K | D | Tide Emperor | 100–65% đập như màn 5. 65–30% khiên luân phiên như màn 15. Dưới 30% gọi 1 thợ sửa và 4 lính, dùng pháo đôi. Dọn lịch phase cũ. | Để trống vài điểm quân cho đợt cuối hoặc đánh nhanh lúc mất khiên. Thử clear lại không Mythic. | Huy hiệu Chinh phục |

### Phòng thủ và quy tắc dựng màn

Đơn vị HP/đòn ở bảng là base. Hệ số thử cho màn n là HP × (0,75 + 0,12 × (n−1)), damage × (0,70 + 0,05 × (n−1)). Chỉ nhân một lần. Thông số ghi rõ trong kịch bản riêng như 130 damage của Sniper màn 7, HP thùng và khiên giữ nguyên. Cho phép override theo ID từng màn. Mục đích là có bản chơi được để cân chỉnh, không cam kết các ngưỡng này cho clear đúng thời lượng.

| Địch | HP | Đòn, nhịp, tầm | Hành vi |
|---|---:|---|---|
| Soldier | 100 | 11 mỗi 1,3s, 4u | Chặn cận chiến |
| Archer | 280 | 17 mỗi 1,4s, 24u | Nhắm cua dẫn đầu |
| Cannon | 480 | 54 mỗi 6s, 28u | Khóa tâm cụm đông nhất, đỏ 1,5s rồi nổ bán kính 7u |
| Sniper | 420 | 110 mỗi 8s, 36u | Khóa 2s, ưu tiên sát thương cơ sở cao |
| Mage | 380 | 28 mỗi 2s, 20u | Phép xuyên giáp vật lý |
| Thợ sửa / xe | 150 / 220 | Không đánh | Áp dụng kịch bản màn 4 hoặc 9 |
| Cờ / trụ hộ vệ | 600 | Không đánh | Công trình hỗ trợ, không tự buff |
| Hàng rào | 250 | Không đánh | Cản tiến quân |
| Village Core | 850 | Không đánh | Mục tiêu V |
| Guardian | 1.200 | 32 mỗi 2s, 6u | Quét 3 mục tiêu gần |
| Captain | 1.700 | 42 mỗi 2s, 8u | Gọi 2 Soldier duy nhất ở 50% HP |
| King | 2.400 | 50 mỗi 2s, 9u | Boss vùng ở 5/10/15/20 dùng thêm kịch bản riêng, đập đất base 85 trong 14u |
| Castle Core | 2.000 | Không đánh | Miễn mọi damage kể cả DoT khi King sống |

- Mặc định V có 1 Archer + 2 Soldier, B có 1 Cannon + 2 Soldier, M có 1 Archer + 1 Cannon + 3 Soldier, K có 2 cận vệ dùng Soldier ×2 HP. Màn 1 thêm hàng rào, không dùng AoE. Từ vùng 2 thay Archer ở M bằng Sniper, từ vùng 3 thêm Mage ở K. Màn 14 có Sniper tại K. Màn 17 thay tower ở M bằng đúng hai Cannon. Màn 18 có Archer và Cannon ở K. Kịch bản riêng ưu tiên hơn mặc định, không nhân đôi tower.
- Tower ở khoảng 55–80% đoạn đi tới chốt, có anchor tiếp cận bên đường. Thợ sửa đứng sau lính trong cùng khu. Ưu tiên Siege là cờ, trụ, thùng nổ rồi công trình hợp lệ gần nhất. Pirate ưu tiên thợ, xe, rồi lính. Cận chiến gặp blocker phải xử lý trước. Khi không còn blocker, tự áp sát mục tiêu còn có thể đánh. Không đánh xuyên hai đoạn gấp khúc dù tọa độ gần nhau.
- Sniper chỉ khóa mục tiêu trong tầm. Đạn đã bay không đổi mục tiêu. Đòn vùng khóa tọa độ, không bám theo cua. Địch đánh theo nhịp simulation dù đang offscreen. Dấu hiệu đủ rõ trước đòn, phần cảnh báo còn hiệu lực hiển thị trên HUD khi kéo camera xa.
- Tối đa 8 lính thường và 4 công trình phụ hoạt động trong một khu. Không tạo thêm hàng chờ vô hạn. Ở màn 20, thợ sửa buff boss tối đa 5 lần, cadence và lượng hồi như màn 4. Hai nòng pháo cuối là đòn của boss, không thêm hai entity. Chuyển pha khi HP đi xuống qua ngưỡng lần đầu, không đảo pha khi được hồi.

## 5. Đọc chiến trường khi quân đông

Đây là tiêu chí bắt buộc trước khi làm thêm nội dung. Giảm số lượng quân chỉ giải quyết một phần hiện tượng sprite dồn thành đống ở cổng.

1. **Đội hình hiển thị:** Tạo các vị trí ổn định dọc tiếp tuyến và pháp tuyến của đường, tối đa 3 cột × 4 hàng. Tank/cận chiến ở hàng trước, hỗ trợ và tầm xa ở sau khi cùng tới đích. Cua lớn có thể chiếm hai ô hình ảnh, mở thêm hàng nếu cần. Không dịch chuyển simulation để xếp hình. Tính tầm bằng tọa độ logic. Tại chốt dùng quạt hẹp quanh mép cổng thay vì đặt 12 sprite trùng pivot.
2. **Giới hạn scale:** Size hiển thị từ 1× đến 1,55× theo sao, phân biệt Mythic bằng silhouette, viền và animation ngắn. Giữ hitbox độc lập. Khi thiếu chỗ, giảm tỷ lệ trong giới hạn hoặc kéo camera ra nhẹ khi đang follow. Không giật camera khi người chơi đang pan.
3. **Giảm nhiễu:** Chỉ hiện HP cua vừa nhận đòn, dưới 50% HP hoặc được chọn. Gộp damage theo mục tiêu mỗi 0,4s, tối đa 6 số bay đồng thời. Đòn nhỏ chỉ cần hit flash. Một hiệu ứng lớn mỗi khu, tắt trail khi tua nhanh. Vòng báo đỏ, thanh boss và mục tiêu ưu tiên cao nhất.
4. **HUD:** Trên cùng timer và tiến độ cờ, góc trái Gold/ví/+s và Economy, dưới cùng 6 thẻ, bên phải Q/E và nút theo dõi. Hiện cả 12/20 điểm và 7/12 cua bằng hai icon khác nhau. Rê/tap giữ để xem mô tả, thả sau long press không deploy. Space pause, F follow, 0,5/1/2/5/10×. Mobile nút tối thiểu 44 CSS px, bảng phụ thu gọn, không yêu cầu hover.
5. **Bài kiểm tra:** Dựng ca 12 cua trước cầu, 6 lính, 2 pháo, Shield + sét + đòn boss giả lập. Chụp 1366×768 và 390×844, cả x1 và x5. Người xem phải chỉ được tank, điểm rơi pháo và số chỗ còn trống. Nếu không đọc được, thử cap 10 rồi 8 với cùng deck, ghi lại thời gian full và mức ảnh hưởng DPS. Không tự ẩn quân có tác dụng chiến đấu.

## 6. Tiến độ ngoài trận

- Lưu chung theo loài, không theo từng lượt gọi. Loài được tính tham chiến nếu từng gây damage, nhận damage địch, hồi máu thực, hấp thụ bằng khiên hoặc có quân sống cộng dồn 10 giây. Thời gian theo hợp các khoảng có ít nhất một con sống, không nhân số lượng. Cua trong deck chưa gọi được 0.
- EXP mỗi loài đủ điều kiện = floor((20 × chốt phụ đã chiếm + 60 nếu thắng + 40 nếu thắng lần đầu) × hệ số vùng). Hệ số 1 / 1,25 / 1,5 / 1,75. K không phải chốt phụ. Thua do hết giờ chỉ tính chốt. Quit, reset, cheat, replay và batch không có thưởng.
- Mốc L → L+1 là 100 + 25 × (L−1). Lv.20 tối đa. Lặp trừ ngưỡng và giữ dư. HP và damage/heal cơ bản × (1 + 0,03 × (L−1)), làm tròn half-up khi áp dụng. Không tăng sao, đổi giá, CD hay sức chứa. Chốt level lúc Start. Loài mới mở Lv.1, không nhận EXP hồi tố. Để bắt kịp đội cũ, đề xuất thưởng ×1,5 EXP sau khi tính cơ sở cho cua đã tham chiến thấp hơn trung vị level deck lúc bắt đầu ít nhất 3 cấp, làm tròn xuống. Bật/tắt qua config.
- Ví dụ màn 1 có đúng V và K. Lần đầu thắng nhận 120 EXP mỗi loài hợp lệ từ Lv.1 lên Lv.2 dư 20. Chơi lại thắng nhận 80, tổng tiến độ Lv.2 thành 100/125. Thua màn 8 sau V+B nhận 50. Thắng lần đầu màn 20 đủ 3 chốt nhận 280, từ Lv.1 lên Lv.3 dư 55 nếu không có bonus bắt kịp.
- Thắng lần đầu nhận đúng ID ở bảng, mở màn kế. Không buộc đạt đủ sao. Một sao khi thắng, hai nếu còn ít nhất 20% giờ, ba nếu còn ít nhất 40%. Lưu best time và sao cao nhất. Từ sau màn 5 thêm huy hiệu tùy chọn cho clear không Mythic, không bắt buộc cho progression.
- Bảng cuối trận so EXP trước/sau, damage, heal, số đỡ, số lần gọi, Gold tiêu, tràn ví và nguồn damage địch. Nút “Thử cua vừa mở” gợi ý thay một slot cùng vai trò, người chơi xác nhận. Không tự đổi deck.

### Bảo toàn save V1

Đọc schema thật trước khi viết migration. Dùng key mới cho V2, giữ nguyên dữ liệu cũ. Tạo bản xem trước import theo ID đã xác minh, giữ EXP và level hợp lệ của 8 loài đầu. Đề xuất giữ quyền sở hữu loài V1 từng có tiến độ nếu xác nhận mapping. Không tự quy đổi ba stage V1 thành 20 màn. Có nút bắt đầu chiến dịch sạch ở slot riêng. Không ghi key V1.

Profile V2 có schemaVersion, revision, roster, unlockedIds, selectedDeck, stageRecords, firstClears, lastSettledMatchId, lastResult và settings. Khi kết thúc, tính một nextProfile duy nhất chứa thưởng, unlock và dấu đã nhận, ghi một lần trước animation. Không cộng lại khi retry hoặc reload. Lỗi quota giữ bản chờ và báo rõ. Save sai version không tự reset. Hỗ trợ export/import JSON riêng cho profile và balance. Chỉ một tab chủ động ghi. Refresh giữa trận không thưởng, báo trước nếu thoát.

## 7. Kiến trúc và chuyển đổi

- Ưu tiên stack hiện có. Nếu project trống dùng Vite + TypeScript strict + PixiJS + React HUD + Vitest. Giữ sprite, pipeline build, camera, renderer, path, combat, HUD kết quả và test chạy tốt từ V1. Không dựng app mẫu song song rồi bỏ app thật.
- Kiểm kê file sprite thật trước. Map manifest theo ID hỗ trợ PNG, sheet lưới, atlas và clip hiện có. Giữ aspect ratio, pivot chân, FPS và hướng. Thiếu file dùng fallback riêng màu + ký hiệu, ghi danh sách thiếu. Không sửa asset gốc. Không suy đoán số frame khi thiếu metadata.
- Tìm mọi tham chiếu Nest, slot, build, sell, branch, spawn interval, tooltip, tutorial, bot, reward, debug và hotkey cũ. Thay trong luồng production V2. Cách ly parser V1 nếu còn cần. Replay V1 ghi rõ không tương thích. Không để lệnh V1 âm thầm tạo quân.
- Sim TS thuần, không import DOM. Fixed step 20 Hz, nguồn random có seed. Tốc độ chỉ đổi số tick, không bỏ tick khi lag. Tiền dùng phần dư số nguyên. Thứ tự tick là lệnh hợp lệ → income → di chuyển/target → đòn và hiệu ứng → chết/giải phóng → chốt → kết quả. Core chết ở tick deadline tính thắng. Renderer nghe event, nội suy và pooling. React không render lại theo từng entity mỗi frame.
- Dữ liệu riêng theo loại. Không nhúng điều kiện stage vào render. Tách crabs, enemyArchetypes, stageOverrides, skills, economy, xp, spriteManifest. Một registry nội tại theo ID, validator kiểm tra ID trùng, thiếu handler, gate sai thứ tự, trần ví, pool mở khóa và số lượng. File JSON phải ghi version, đơn vị và hash.

~~~ts
type Command =
  | {type: "deploy", deckIndex: number}
  | {type: "economyUp"}
  | {type: "skill", id: "shield" | "frenzy"};
// Envelope { tick, sequence, command }
// canDeploy(state, index) -> {ok, reasons[]}
// deploy -> trừ Gold + cấp entity + ghi readyAt
// captureGate -> thay spawnDistance + reward một lần
// settle(profile, result) -> nextProfile
// runHeadless(config, levelSnapshot, seed, policy) -> summary + replay
~~~

### Lab và bot

F2 mở panel đọc. Tạm dừng, bước tick/giây, show path, chỉ số HP, cooldown, mục tiêu, damage/Gold, tỷ lệ overlap, thời gian đầy P, đầy số con và Gold tràn. Chỉnh stat cần chuyển Sandbox có banner cố định. Hỗ trợ test cấp, tiền vô hạn, mở 30 cua, nhảy chốt, sửa HP/damage/CD, cap 8/10/12, giới hạn P 16/20/24 và tắt combo. Mọi cheat vô hiệu reward tới hết trận. Giá chỉ hiệu lực lần gọi kế. Max HP giữ tỷ lệ. Giảm cap không giết quân. Reset, diff, undo, export/import cấu hình có validation.

Replay lưu engineVersion, config hash, roster snapshot, stage, seed, tick và sequence lệnh. Chạy UI và Web Worker dùng cùng sim. Snapshot thay đổi config giữa trận phải ghi vào replay hoặc đánh dấu không replay được. Batch hỗ trợ hủy, không block UI, không ghi profile. Bot chỉ nhìn thông tin player thấy, tuân thủ cooldown, tiền, P và 12 con.

| Bot | Chính sách |
|---|---|
| Rush | Red, Sand, Tiny nếu đã mở, luôn ưu tiên thẻ rẻ hợp lệ |
| Escort | Gọi Hermit, Medic rồi DPS, bổ sung tank khi chết |
| Siege | Tank + Pirate, giữ tiền Bomb cho công trình |
| Greed | Sau quân đầu, ưu tiên economy III, dành ví cho cua đắt nhất hợp lệ |
| Adaptive | Chọn theo địch đang hoạt động, ưu tiên xử lý thợ, khiên và pháo, không Mythic |

Cùng quy tắc skill khi so build. Thử Shield trước pháo 0,5s nếu có từ 3 cua trong vùng, Frenzy khi từ 3 cua đang đánh. Bot không được dùng loài chỉ mở sau màn. Khi không có thẻ theo policy phải dùng fallback hợp lệ. Nếu tất định chỉ cần chạy một lần cho cùng input. Muốn đo độ nhạy dùng độ trễ thao tác 0–2s theo seed và cùng dãy seed cho A/B. Xuất CSV theo trận, JSON tổng hợp. Ghi win rate, clear time chỉ của trận thắng, mốc chốt, số lệnh, % kẹt cap, % ví đầy và thời gian chờ. Không điền số liệu minh họa như kết quả thật.

## 8. Triển khai theo 10 phase

### Phase 01 — Kiểm kê và lát cắt gọi quân

- [ ] Chạy project cũ, ghi lệnh, lỗi sẵn có và ảnh baseline. Lập mapping module V1 giữ/thay. Bảo vệ asset, local save và thay đổi chưa commit.
- [ ] Chuyển màn mặc định sang Preview với Red, Hermit, Medic, Bomb, Pirate và Thunder. Gọi ngay từ cờ biển, bỏ chọn ô và vòng tạo quân tự động. Tận dụng map đang có.
- [ ] Có deploy command, tiền, CD, P, giới hạn số con, idle và restart. Tạo test fixture không địch.

**Đạt khi:** Gọi Hermit + Red còn 30 Gold, dùng 3 điểm và 2 con. Không click trong 60s không sinh thêm con nào. Hold phím không spam. Preview đứng yên trước lệnh hợp lệ đầu tiên. Có bản web chơi thử ngay cuối phiên.

### Phase 02 — Kinh tế, combat và HUD mới

- [ ] Hoàn thiện 8 starter, economy, hai skill, nút deploy, timer, phím 1–6, pause, tốc độ và tooltip lý do khóa. Gỡ panel xây/nâng/bán ổ.
- [ ] Test cooldown, atomic command, damage, healing, chết, nổ, cap từng loài và ví. Thêm Archer, Cannon, Soldier, cổng, King và Core.

**Đạt khi:** Gọi Red ở tick 0, chặn tick 39, cho phép tick 40 với đủ tài nguyên. Hai lệnh cùng tick chỉ một lệnh thành công trên cùng thẻ. Bomb nổ đúng một lần. Đủ 12 cua dù còn điểm vẫn chặn. Dùng 19 điểm thì không thả được cua giá 2 điểm.

### Phase 03 — Chiếm điểm và độ rõ chiến trường

- [ ] Cài V/B/M/K, spawn từ cờ mới nhất, đổi cờ, giới hạn địch, nhóm vị trí trước cổng và ưu tiên VFX mục 5.
- [ ] Dùng fixture màn 5 đầy đủ và màn 1 rút gọn. Nút replay trận mới, end state một lần. Chụp ca đông quân desktop/mobile.

**Đạt khi:** Cua cũ không teleport. Cua mới spawn ở chốt vừa chiếm. Cầu không nhân +5/s dù nhiều đòn giết cùng tick. Economy II sau cầu có 20/s. X1 và x5 cùng command cho cùng kết quả. Tự chơi xong một trận không cần tool debug.

**Dừng đánh giá sau 03:** Nếu vẫn loạn, thử 10 và 8 quân trước khi làm thêm 22 loài. Nếu full quân thường xuyên, xem số giây không thể thao tác, cooldown skill và khả năng sống quá lâu của tank. Không tự thêm tốc độ sinh.

### Phase 04 — EXP, chọn đội và vùng 1

- [ ] Cài save V2, migration an toàn, thử quota, idempotent settlement. Panel chọn đội và kết quả. Cài màn 1–5, thêm Sand, Bucket, Runner, Knight, Rock và Tiny.
- [ ] Tutorial theo thao tác thật gồm gọi tank, xem ví, dùng skill và spawn tại cờ mới. Cho bỏ qua. Sau thắng có lựa chọn thử cua vừa mở.

**Đạt khi:** Tài khoản sạch đi hết 5 màn tuần tự có 14 loài. Màn 1 trả đúng 120 EXP lần đầu, reload không tăng. Bỏ trận không nhận. Medic có đóng góp nhận như DPS. Ba lần Red vẫn chỉ nhận một lần. Save V1 nguyên vẹn.

### Phase 05 — Vùng 2, màn 6–10

- [ ] Thêm Coconut, Ninja, Frost, Toxic, Samurai, Magma. Cài tide, Sniper, gió, xe, thợ sửa và Captain. Thêm timeline cảnh báo vào HUD.
- [ ] Viết test ưu tiên target khi Knight và Bucket cùng xuất hiện, phân biệt AoE với single target.

**Đạt khi:** Hết màn 10 có 20 loài. Rock không lùi. Xe còn sống buff rồi hết hạn. Không spawn xe sau chốt. Thợ chỉ hồi tối đa 5 lần. Không cần cua mở sau màn để giải cơ chế.

### Phase 06 — Vùng 3, màn 11–15

- [ ] Thêm Angel, Dragon, Mecha, Phoenix, Kraken và Galaxy. Triển khai thùng, giáp, cờ, sương, boss hai dạng khiên.
- [ ] Kiểm tra trần ví và cảnh báo thiếu cấp economy. Kiểm tra cap với Phoenix khi đang hồi sinh.

**Đạt khi:** Hết màn 15 có 26 loài. Phoenix hồi đúng 1 lần, không nhân P. Sương hết khôi phục đúng tầm. DoT không bóc khiên đếm hit. Màn 15 clear được trước khi sở hữu Galaxy.

### Phase 07 — Vùng 4, màn 16–20

- [ ] Thêm AbyssalEmperor, Leviathan, Chronos, WorldCrusher. Hoàn thành 5 màn cuối, logic nhiều pha, xử lý mục tiêu đồng thời, huy hiệu và end screen.
- [ ] Kiểm tra thủ công điểm rơi pháo, giáp trụ, chuyển boss phase và mọi giới hạn VFX.

**Đạt khi:** Hết màn 19 đủ 30 loài. Màn 20 không cấp thêm cua trùng. Hai Mythic khác nhau không cùng deploy khi một con còn sống. Bóng của Abyssal không làm tăng entity count. Không có lịch cũ chạy sau khi boss chuyển pha.

### Phase 08 — Sprite, combo và trải nghiệm

- [ ] Rà manifest 30 cua và địch, idle/walk/attack/death, animation riêng khi gọi Mythic, âm lượng, mute, reduced motion. Có gallery và danh sách fallback còn thiếu.
- [ ] Cài 3 combo có cờ bật tắt. Preview combo trên deck. Chạy lại bài đông quân và test touch ở cả dọc lẫn ngang.
- [ ] Tối ưu đọc thẻ, thanh HP, số nổi và gợi ý sau thua theo nguồn thiệt hại. Không phát cinematic chặn thao tác.

**Đạt khi:** Long press chỉ mở tooltip. Người chơi không cần hotkey. Tắt VFX vẫn thấy mọi cảnh báo. Mỗi combo có ca chuẩn, ca thiếu điều kiện và test không kích hoạt lặp vô hạn.

### Phase 09 — Balance Lab, bot và replay

- [ ] Cập nhật toàn bộ tool cũ sang deploy. Xóa lệnh build/sell của bot. Hoàn thiện worker, export/import, hủy batch và so config A/B.
- [ ] Chạy 20 màn × 5 policy với roster khả dụng trước màn. Ghi rõ policy không áp dụng hoặc cần fallback. Chạy thêm thử nghiệm cap trên màn 5, 10, 15, 20.

**Đạt khi:** Cùng replay ở x1, x10 và headless có checksum kết quả giống nhau. Thay config lỗi không làm hỏng preset. Không có thưởng do debug. Xem lại được ít nhất một trận thua. N/A khi không có thắng.

### Phase 10 — Playtest, chỉnh balance và bàn giao

- [ ] Chơi campaign từ save sạch, không grant EXP. Ghi deck, cấp, thời gian, số lần retry và nút thắt từng màn. Có ít nhất một cách thắng mỗi màn với roster mở hợp lệ. Không tuyên bố người chơi thật đã test nếu chỉ chạy bot.
- [ ] Test retry 10 trận, không nhân ticker/listener hay rò entity. Đo FPS và p95 frame time, máy, trình duyệt, độ phân giải. Mục tiêu x1 60 FPS desktop, 30 FPS mobile trên thiết bị đã đo.
- [ ] Chạy typecheck, unit, integration, browser smoke, production build và mở lại qua HTTP. Kiểm tra asset khi refresh, lỗi console, reset có xác nhận và save lỗi.
- [ ] Bàn giao README, docs/WEB_V2_PROGRESS.md, docs/PLAYTEST_V2.md, docs/ASSETS.md, config, replay và bảng balance từ chạy thật. Ghi đúng phần chưa test.

**Điều kiện hoàn thành:** 20 stage ID liên tục, 30 crab ID duy nhất, 8 starter + 22 unlock không lặp, tất cả phải có handler và thẻ, không có đường spawn tự động trong game thường, không còn tổ hay menu nâng cấp cua trong trận, EXP chỉ thay đổi khi chốt trận. Có ảnh kiểm chứng ở mật độ tối đa. Không đánh đổi khả năng đọc trận lấy số lượng hiệu ứng.

## 9. Nhật ký cuối phiên

~~~text
Phase / ngày / TODO | IN_PROGRESS | VERIFY | BLOCKED | DONE
Lệnh khởi động và URL local
Module, asset, config, schema đã thay đổi
Cách chơi thử trong 60 giây
Test | fixture | kỳ vọng | thực tế | PASS / FAIL / NOT RUN
Màn và cua đã chạy thật / chỉ mới có config
Ảnh desktop, mobile, số đo nếu có
Quyết định cân bằng, lý do và việc chưa xác minh
Bước đầu tiên cho phiên tiếp theo
~~~

**Ưu tiên khi thiếu thời gian:** Bảo đảm Phase 01–03 giải quyết đúng lỗi tràn map trước. Sau Phase 04 đã có vòng chơi trọn vẹn năm màn đầu để lấy phản hồi. Mở rộng roster và chiến dịch theo các phase sau, không sinh 20 file màn rỗng rồi ghi xong.

