# Crab Invasion · Web Prototype 2D

**Tài liệu độc lập cho Claude Code · v1.0 · Thiết kế, chưa phải báo cáo triển khai**

Mở web, chọn đội cua, xây ổ trên bãi biển, chọc thủng từng tuyến phòng thủ và phá lâu đài trước khi hết giờ. Sau trận, từng loài đã tham chiến nhận EXP. Người chơi thấy ngay con nào lên cấp, mạnh thêm bao nhiêu rồi có thể đánh lại hoặc đổi đội để qua ải tiếp theo.

## 01. Cách giao việc cho Claude

Đặt file này ở `docs/CRAB_INVASION_WEB_PLAN.md`. Nếu được đính kèm riêng, dùng chính nội dung file. Đây là kế hoạch web thay cho các phase Roblox. Không cần chạy một phase Roblox nào trước.

**Prompt phiên đầu**

> Đọc docs/CRAB_INVASION_WEB_PLAN.md và hướng dẫn repo. Thực hiện Phase 01 của bản web trong project hiện tại. Kiểm tra sprite có sẵn trước khi tạo fallback. Viết code chạy được, chạy test và mở trình duyệt kiểm tra nếu có thể. Cập nhật docs/WEB_PROGRESS.md theo mẫu. Chỉ làm phase được giao. Không chuyển sang Roblox, không publish. Cuối phiên ghi lệnh chạy, thao tác để tôi chơi thử và phần chưa kiểm chứng.

**Prompt phiên sau**

> Đọc docs/CRAB_INVASION_WEB_PLAN.md và docs/WEB_PROGRESS.md. Đối chiếu với code và test thực tế. Thực hiện Phase 02, giữ nguyên chức năng phase trước và tài sản của tôi. Chạy regression, kiểm tra trực quan, cập nhật nhật ký và dừng khi hết phase.

Thay số phase theo bảng dưới. Nếu hết context giữa chừng, dùng “Tiếp tục phase đang IN_PROGRESS hoặc VERIFY từ test chưa đạt đầu tiên. Không dựng lại project”. Nếu thiếu quyền chạy browser, hoàn thành phần code và test còn làm được, ghi NOT RUN đúng chỗ.

| Phase | Mở web lên sẽ thấy gì? |
|---|---|
| 01 | Bản đồ 2D, sprite mẫu, kéo và zoom |
| 02 | Đặt ổ, cua bò một đường tới mục tiêu |
| 03 | Cua đánh nhau với quân địch, thắng hoặc thua trận ngắn |
| 04 | Sáu loài, nâng cấp, bán ổ, kinh tế, hai skill |
| 05 | Chiếm ba cứ điểm, đánh King, phá thành |
| 06 | Cua nhận EXP, lên cấp, lưu và đánh lại |
| 07 | Chọn 6/8 cua, ba ải, nhánh nâng cấp |
| 08 | Hoàn thiện hình ảnh, âm thanh, HUD, hướng dẫn |
| 09 | Chỉnh balance trực tiếp, import/export, replay |
| 10 | Chạy giả lập hàng loạt, thống kê, kiểm thử bàn giao |

**Nhật ký mỗi phiên** ghi nối tiếp, không xóa kết quả cũ.

~~~text
Phase / ngày / TODO | IN_PROGRESS | VERIFY | BLOCKED | DONE
Trạng thái trước khi sửa, file và quyết định chính
Lệnh chạy / URL local / cách chơi thử trong 60 giây
Test | dữ liệu đầu vào | mong đợi | thực tế | PASS/FAIL/NOT RUN
Sprite đã dùng / fallback còn lại / ảnh chụp nếu có
Lỗi còn tồn tại / bước đầu tiên phiên tiếp theo
~~~

Mỗi phase phải giữ build chạy được. Chỉ tick khi đã kiểm chứng. Không sửa asset gốc, xóa thay đổi chưa commit, thay framework của repo hoặc thêm dịch vụ online nếu không cần. Nếu repo là Roblox, dựng web ở thư mục con `web-prototype/` tách biệt với Luau.

## 02. Phạm vi và cảm giác chơi

### Quyết định cố định

- Web 2D top-down, chơi đơn, chạy local không cần tài khoản hay backend. Dùng sprite người dùng cung cấp. PC là mục tiêu chính, hỗ trợ cảm ứng và màn hình nhỏ.
- Một lane tự động. Người chơi quản lý tiền, vị trí ổ, nhánh nâng cấp và thời điểm dùng hai skill. Không Hold, Charge, đổi lane, kéo quân, manual target hoặc điều khiển hero.
- Không lobby, chuồng AFK, gacha, shop, premium, server, co-op hay currency ngoài trận. Tất cả loài của bản thử được chọn miễn phí. Sao cố định theo loài.
- **Tiến triển lâu dài chỉ gồm level/EXP từng loài và thành tích mở ải.** Level ổ, tiền, cooldown và quân sống chỉ tồn tại trong trận. Không có nhân bản cá thể. Xây ba ổ Red vẫn là một Red trong danh sách EXP.
- Không yêu cầu đầy đủ asset mới cho chơi. Đến Phase 05 phải chơi trọn trận bằng fallback nếu thiếu hình. Đến Phase 06 phải hoàn thành vòng lặp chơi → lên cấp → chơi lại.
- Tất cả số liệu bên dưới là mốc thử, có thể thay qua config. Ghi lại lý do, version và số đo trước/sau khi đổi balance. Không tuyên bố đã cân bằng dựa trên bảng mẫu.

### Ba quyết định cần khiến người chơi cân nhắc

| Tình huống | Lựa chọn | Dấu hiệu người chơi cần thấy |
|---|---|---|
| Còn 300 Gold, sắp chạm Cannon | Mua Hermit ngay hoặc tăng thu nhập | Tầm pháo, đòn nổ, thời gian hoàn vốn |
| Đã chiếm làng, ổ đầu map đã nâng | Giữ sản xuất phía sau hay bán để xây gần hơn | Thời gian đến tiền tuyến, số tiền hoàn |
| King sắp đập đất nhưng quân đang áp sát | Bật Shield ngay hay chờ đàn tiếp viện | Vòng cảnh báo, đồng hồ ra đòn và hồi skill |

Mục tiêu có thao tác đầu tiên ngay khi chọn xong deck, thấy quân chạy trong 2–5 giây, giao tranh sớm. Trận đầu ngắn khoảng 4–6 phút, ải đầy đủ 8–12 phút ở x1. Người chơi được đi nhanh hơn nếu đội hình tốt. Không kéo dài trận bằng thời gian chờ bắt buộc.

## 03. Màn hình và điều khiển

**Luồng:** Chọn ải và đội hình → xem trước bản đồ → xây ổ đầu tiên để bắt đầu → chiếm chốt → kết quả và EXP → chơi lại, đổi đội hoặc ải tiếp theo. Dùng các lớp UI trên cùng canvas. Không dựng khu vực đi bộ.

### Trước trận

- Hiện 3 thẻ ải có hình nhỏ, checkpoint, loại phòng thủ, best time, sao và trạng thái mở. Mặc định chọn ải mới nhất đã mở, nhớ deck gần nhất.
- Thẻ cua hiển thị sprite, tên, sao, level, thanh EXP, giá, vai trò. Hover hoặc chạm để xem HP, damage/heal, tốc độ, cap, passive. Chọn đúng 6 loài khác nhau khi roster hoàn chỉnh. Có nút đội hình gợi ý.
- Phải có ít nhất một cua tấn công thường xây được với 500 Gold. Medic và Bomb không tính cho điều kiện này. Không khóa người chơi nếu save cũ thiếu ID, bổ sung deck mặc định hợp lệ.
- Preview mở cho kéo camera và xem tầm địch. Timer và thu nhập chỉ chạy khi build đầu tiên thành công, không tích tiền bằng cách đứng chờ ở preview.

### Trong trận

| Vùng | Nội dung |
|---|---|
| Trên | Timer, icon làng/cầu/trại/thành, HP mục tiêu, cảnh báo boss |
| Trái | Gold, Gold/s, giá economy tiếp theo và thời gian hoàn vốn |
| Dưới | 6 thẻ cua, giá, phím 1–6 và số ổ đã xây |
| Phải | Shield Q, Frenzy E, cooldown, pause, tốc độ, về tiền tuyến |
| Panel ổ | Level, nhánh, quân sống/cap, vòng spawn, sát thương hoặc heal, nâng cấp, bán |
| Panel địch | Tầm, kiểu damage, cooldown, mục tiêu bị ưu tiên và gợi ý counter |

Chọn thẻ rồi chạm ô hoặc chọn ô rồi bấm thẻ đều được. Xem ghost trước khi xác nhận. Esc hoặc chạm nền để bỏ chọn. Space pause, F về tiền tuyến, kéo nền để pan, wheel/pinch để zoom quanh con trỏ. Kéo quá ngưỡng 6 px không tính là tap. Bỏ qua hotkey khi nhập số ở dev panel. HUD không truyền click xuống canvas. Bán cần xác nhận với số tiền hoàn.

Trên mobile giữ thanh 6 thẻ đủ chạm, dùng bottom sheet cho chi tiết. Mục tiêu vùng chạm ít nhất 44 CSS px, không ép hover. Ở màn hình dọc cho phép thu gọn bảng chỉ số. Khi ẩn tab, tự pause và hiện nút tiếp tục, không chạy bù sau khi quay lại.

### Sau trận

Hiện lý do thắng/thua, thời gian mô phỏng, chốt đã chiếm, Gold tiêu, tower phá, damage/heal/đỡ đòn theo loài, EXP trước và sau, cấp mới, chỉ số tăng. Có nút bỏ qua animation nhưng số liệu phải được lưu trước. Retry bắt đầu trận mới với level mới. “Đổi đội” mở panel chọn. “Ải tiếp” chỉ bật khi mở khóa.

## 04. Map và chiến dịch

### Bố cục tham chiếu cho ải đầy đủ

World thử 960 × 1.440 đơn vị hình ảnh. Gốc trên trái, +Y đi xuống. Camera nhìn thẳng từ trên xuống. Bờ biển ở dưới, đường cát chữ S xuyên qua cỏ, làng bên trái, cầu qua sông giữa map, trại bên phải, thành trên đỉnh. Cờ đỏ có càng cua, cờ xanh có vỏ sò. Thay bằng tilemap của người dùng khi có và chỉnh vị trí bằng dữ liệu.

~~~json
{
  "visualSize": [960, 1440],
  "roadWidth": 96,
  "route": [[480,1280],[245,1170],[190,1040],[580,940],[480,780],[480,660],[780,510],[705,365],[330,260],[480,145]],
  "gatesAtPoint": {"village":2,"bridge":5,"camp":7,"castle":9},
  "beachSlots": [[135,1350],[365,1350],[595,1350],[825,1350]],
  "villageSlots": [[80,950],[235,915]],
  "campSlots": [[820,320],[865,440]]
}
~~~

Chỉ số điểm bắt đầu từ 0. Tách tọa độ vẽ khỏi đơn vị combat, mặc định 4 đơn vị hình ảnh cho 1 đơn vị combat. Tính chiều dài tích lũy từ cùng tuyến dùng để vẽ và di chuyển. Nếu bo cong đường, lấy mẫu lại chiều dài và gate trước khi chạy. Mỗi slot có điểm nối vào tuyến tại chốt đã mở. Không lấy khoảng cách Euclid để đi tắt qua khúc cua. Slot không được đè đường hoặc vùng chạm cổng, chỉnh bằng overlay debug.

| Khu | Phòng thủ | Điều kiện mở | Quà một lần |
|---|---|---|---|
| Beach | Bắt đầu an toàn | 4 slot có sẵn | 500 Gold và 10/s |
| Village | Archer, lính, hàng rào | Phá Village Core | +300 Gold, 2 slot |
| Bridge | Cannon, lính khiên | Hạ Guardian | +500 Gold, +20/s |
| Camp | Trại lính, pháp sư | Hạ Captain | +1.000 Gold, 2 slot |
| Castle | Cận vệ, King, Core | Hạ King rồi phá Core | Kết thúc trận |

Cổng chặn mọi quân kể cả cua nhanh. Chỉ phòng thủ khu hiện tại được hoạt động. Sau khi chiếm, hủy viện quân đang chờ và cho địch phụ rút, không trả bounty rút lui. Đổi cờ, hiện icon thưởng, camera gợi ý điểm xây mới mà không cướp quyền kéo. Ổ cũ tiếp tục spawn tại vị trí cũ. Không tái chiếm. Khi hết thời gian, chỉ đòn đã resolve tại hoặc trước deadline được tính. Castle HP về 0 đúng tick cuối thì thắng.

### Ba ải để thử ba kiểu đội hình

| Ải | Thời hạn | Thiết kế | Điều cần kiểm tra |
|---|---:|---|---|
| 1. Bãi cát | 8 phút | Làng → cầu → King + thành nhỏ, bỏ camp, tối đa 6 ổ | Red + Hermit đủ thắng ở Lv.1, học cách xây |
| 2. Cầu thủy triều | 12 phút | Đủ 3 chốt, Cannon bắn cụm ở cầu, Captain gọi lính | Thấy rõ giá trị tank, heal và ổ tiền tuyến |
| 3. Thành hoàng gia | 15 phút | Đủ 3 chốt, khiên công trình, pháp sư, King có 2 giai đoạn | Có thể thắng không dùng Galaxy, timing skill có ích |

Mỗi ải có route và bố trí khác nhau. Ải 1 thắng mở 2, thắng 2 mở 3. Một sao khi thắng, hai sao nếu clear trong 80% thời hạn, ba sao trong 60%. Lưu sao cao nhất và thời gian thắng ngắn nhất theo stage và phiên bản balance. Không dùng thời gian thực khi chơi x5.

## 05. Bảng chiến đấu

### Cua Lv.1, ổ Lv.1

| ID | Sao | Giá | Spawn (s) | Cap | HP | Đòn / giây mỗi đòn | Tốc độ / tầm | Hành vi |
|---|---:|---:|---:|---:|---:|---|---|---|
| Red | 1 | 100 | 2 | 15 | 50 | 10 / 1 | 10 / 4 | Cận chiến số đông |
| Hermit | 2 | 250 | 5 | 6 | 220 | 14 / 1,5 | 8 / 5 | Giảm 20% damage đạn vật lý |
| Medic | 3 | 400 | 6 | 4 | 80 | 18 / 2 | 9 / 15 | Hồi đồng minh mất % HP lớn nhất |
| Bomb | 3 | 500 | 8 | 6 | 90 | 180 / một lần | 11 / 5 | Nổ vào công trình rồi biến mất |
| Thunder | 4 | 800 | 7 | 5 | 180 | 45 / 1,5 | 10 / 12 | Sét qua 3 địch, hệ số 1/0,7/0,5 |
| Galaxy | 6 | 3.000 | 15 | 2 | 1.200 | 180 / 2 | 8 / 14 | AoE bán kính 8, hút lính thường mỗi 3 đòn |
| Pirate | 3 | 550 | 6 | 5 | 95 | 38 / 1,4 | 9 / 18 | Bắn từ xa, ưu tiên lính |
| Dragon | 5 | 1.800 | 10 | 3 | 480 | 90 / 2 | 9 / 12 | Phun lửa hình quạt, đốt 6/s trong 3s |

Sáu dòng đầu là deck mẫu. Hai dòng cuối thêm ở Phase 07 để việc chọn 6 có ý nghĩa. Đơn vị tốc độ là combat unit/s. Mọi khoảng thời gian là giây simulation. Medic không hồi vượt max HP, không hồi xác, đi cùng đàn nếu không ai bị thương. Bomb nếu tới chốt chỉ có boss thì nổ vào boss với 50% damage, không kẹt vĩnh viễn. Hiệu ứng đốt cùng nguồn chỉ làm mới thời lượng. Hút không di chuyển boss hoặc kéo quân qua cổng.

### Mục tiêu và phòng thủ

| Địch | HP | Đòn / chu kỳ | Tầm | Hành vi nhận biết |
|---|---:|---|---:|---|
| Archer | 320 | 16 / 1s | 24 | Bắn đơn mục tiêu đi đầu, hiện vệt tên |
| Cannon | 650 | 55 / 3s | 28 | Đánh dấu vùng 7 đơn vị, nổ sau 0,8s |
| Soldier | 100 | 10 / 1,2s | 4 | Chặn đàn tại hàng rào |
| Barracks | 850 | 2 lính / 12s | — | Tối đa 4 đợt, dừng khi trại bị phá |
| Mage | 500 | 30 / 2s | 22 | Xuyên giáp vật lý, vẫn chịu Shield |
| Shield Totem | 900 | — | 20 | Giảm 40% damage lên công trình khác, không tự buff |
| Village Core | 1.200 | — | — | Chặn đường |
| Guardian | 2.500 | 35 / 2s | 6 | Đánh vùng phía trước |
| Captain | 4.500 | 55 / 2s | 8 | Gọi thêm 3 lính ở 50% máu, đúng một lần |
| King | 8.000 | 75 / 2s | 10 | Đập đất mỗi 15s, cảnh báo trước 2s |
| Castle Core | 10.000 | — | — | Miễn damage khi King sống |

Đây là bộ số khởi đầu cho ải 2, cần đo clear thực tế. Ải 1 thử hệ số HP 0,55 và damage 0,7. Ải 3 thử HP 1,6 và damage 1,25. King đập 100 damage trong vùng 14. Phase hai ở ải 3 bắt đầu tại 50% HP, chu kỳ đập giảm còn 10s. Hàng rào dùng HP 350. Bounty lính 5 Gold, tower 40, không cộng kill cho mục tiêu đã trả thưởng checkpoint.

- Mỗi tick xử lý command, thu nhập, sinh quân, di chuyển, chọn mục tiêu, resolve đòn, chết, checkpoint rồi xét kết quả. Cố định thứ tự bằng ID. Đạn cần thời gian bay có tick trúng cụ thể. Không phụ thuộc animation hoàn tất.
- Siege ưu tiên công trình, DPS ưu tiên blocker gần, Medic ưu tiên tỉ lệ HP thấp. Target hợp lệ phải ở đúng khu, trong tầm và gần theo khoảng cách dọc tuyến. Tower lệch đường cần anchor tiếp cận cho cận chiến. Cho phép đánh từ lề, không bỏ đường.
- Tách offset hiển thị theo hàng ngang khỏi logic. Trong cụm đông, cho tối đa vài hàng trước cổng và rải sprite nhẹ để tránh chồng một điểm. Quân phía sau không đánh xuyên tầm. Hiện số lượng nhóm nếu quá dày.
- Nếu không còn nguồn damage hợp lệ, hiện gợi ý mua ổ tấn công, không xử thua khi vẫn còn tiền tự tăng.

### Ổ, thu nhập, skill

Bắt đầu 500 Gold, 10 Gold/s. Economy tăng tuần tự theo bảng. Bridge luôn cộng riêng 20/s.

| Level | 1 | 2 | 3 | 4 | 5 | 6 |
|---|---:|---:|---:|---:|---:|---:|
| Gold/s | 10 | 15 | 22 | 32 | 45 | 60 |
| Giá lên cấp | 0 | 300 | 600 | 1.200 | 2.000 | 3.000 |

Ổ tự sinh sau một chu kỳ. Khi đầy dừng đồng hồ, hết đầy chạy lại trọn một chu kỳ. Không lưu lượt spawn. Sinh theo cụm chỉ tới cap. Bán trả floor(80% tổng tiền đã chi cho ổ), rút ngay quân thuộc ổ, không gây nổ hoặc thưởng kill. Không hủy projectile địch đã khóa vị trí. ID ổ mới không dùng lại trong cùng trận.

| Cấp ổ | Giá theo giá gốc, làm tròn lên | Buff cho đợt sinh sau |
|---|---:|---|
| 1 | 100% | Stats cơ sở theo level cua |
| 2 | 75% | HP và đòn/heal ×1,3 |
| 3 | 100% | Chọn nhánh cố định đến khi bán |
| 4 | 150% | Chu kỳ spawn ×0,8, giữ % tiến độ |
| 5 | 200% | Đặc tính cuối theo loài |

Trước Phase 07 dùng Lv.3 tăng đòn ×1,2 và Lv.5 tăng HP ×1,25 tạm. Loại bỏ hai buff tạm khi đã có bảng dưới. UI preview chỉ số trước khi mua.

| Cua | Nhánh A | Nhánh B | Lv.5 chung |
|---|---|---|---|
| Red | 3 con/đợt, HP ×0,55, cap 24 | HP ×2, damage ×1,6 | Đòn thứ 4 ×2 |
| Hermit | Giảm thêm 25% damage sau giáp | Chia khiên 25 HP cho 3 đồng minh gần lúc sinh | Một lần chặn đòn chí mạng còn 1 HP |
| Medic | Hồi tối đa 3 mục tiêu, mỗi mục tiêu 60% | Thêm khiên bằng 70% lượng hồi cơ sở, hết sau 4s | Chu kỳ hồi ×0,8 |
| Bomb | Damage công trình ×1,8 | Nổ lan 8 đơn vị, gây 70% lên lính | Tốc độ +30% |
| Thunder | Tối đa 5 địch, hai đòn sau ×0,35 | Đòn đầu ×1,8 | Chậm lính 20% trong 2s |
| Galaxy | Bán kính nổ ×1,5 | Damage chính ×1,6 | Hút mỗi 2 đòn |
| Pirate | Tầm +6 | Chu kỳ bắn ×0,7 | Đòn 5 xuyên giáp |
| Dragon | Góc phun từ 60° lên 100° | Damage đốt ×3 | Đốt kéo dài 5s |

Shield Q giảm 50% sát thương lên toàn đàn trong 8s, hồi 45s. Frenzy E tăng 50% tốc độ đánh trong 10s, hồi 45s, nghĩa là chu kỳ chia 1,5. Cả hai sẵn sàng đầu trận. Không reset khi chiếm chốt. Tất cả thời lượng theo tick, pause đóng băng hoàn toàn.

## 06. EXP sau trận và lưu cục bộ

### Quy tắc thưởng đề xuất

- Mỗi loài có một thanh EXP vĩnh viễn. Chỉ nhận sau thắng hoặc thua do hết giờ. Không chia pool chung, không lấy damage làm hệ số để tránh phạt Medic và tank.
- Một loài đủ điều kiện nếu từng có quân sống trên sân tổng cộng ít nhất 10 giây **hoặc** đã gây damage, nhận damage từ địch hay hồi HP thực tế. Tính thời gian theo loài có ít nhất một quân sống, không cộng chồng nhiều cá thể. Hiện dấu “Đã tham chiến” trên thẻ. Bán ổ không xóa đóng góp đã có.
- Không thưởng cho cua chỉ nằm trong deck, ổ vừa xây chưa sinh, thoát giữa trận, restart, demo, replay, batch, sandbox hoặc trận đã bật cheat/chỉnh chỉ số. Người chơi đổi tốc độ, pan, pause hoặc mở bảng thống kê chỉ đọc vẫn được EXP.
- **EXP mỗi loài đủ điều kiện = floor((20 × số chốt đã chiếm + thưởng thắng + thưởng thắng lần đầu) × hệ số ải)**. Thắng +60, lần đầu thắng ải +40, hệ số ải 1/2/3 lần lượt 1 / 1,25 / 1,5. Thua không có thưởng thắng. Lâu đài không tính là checkpoint. Lần đầu chỉ áp dụng khi kết quả được commit.
- Từ L lên L+1 cần 100 + 25 × (L−1) EXP. Max Lv.20 để test nhanh. Trừ ngưỡng trong vòng lặp, giữ EXP dư, tại max đặt tiến độ dư bằng 0 và hiển thị MAX. Lưu tổng EXP kiếm được nếu cần thống kê.
- HP và đòn/heal nhân 1 + 0,03 × (L−1), tối đa ×1,57. Tính từ base config, nhân buff ổ rồi mới làm tròn khi áp dụng. Không tự đổi sao, giá hay tốc độ. Chốt level đầu trận, số liệu mới áp dụng ở trận sau. Đây là đường cong riêng cho web.

| Ca test | Kết quả mong đợi |
|---|---|
| Thắng ải 1 lần đầu, 2 chốt, 3 ổ Red, 1 Medic có hồi, Galaxy chưa sinh | Red và Medic mỗi loài +140, từ Lv.1 thành Lv.2 với 40/125. Galaxy +0 |
| Thắng lại ải 1 cùng hai loài | Mỗi loài +100. Red từ Lv.2 dư 40 lên Lv.3 dư 15/150 |
| Thua ải 2 sau 2 chốt | Mỗi loài đủ điều kiện +50, không mở ải 3 |
| Thắng ải 3 lần đầu, 3 chốt, bắt đầu Lv.1 | +240, lên Lv.3 dư 15/150 |
| Bỏ trận ở King, bấm restart hoặc chạy bot | Không thay đổi profile |
| Mở lại màn kết quả, reload sau khi nhận | Không thưởng lần hai |

### Save

Dùng localStorage với key phiên bản riêng. Profile tối thiểu gồm schemaVersion, revision, roster theo ID, deck, unlockedStages, firstClears, bestResults, lastSettledMatchId, lastResult và settings. Balance override dùng key khác. Không lưu từng tick.

1. Mỗi trận có matchId mới. Khi kết thúc, khóa simulation, tạo kết quả bất biến từ snapshot. Kiểm tra matchId và trạng thái đã nhận trước khi tính phần thưởng.
2. Ghi profile mới, dấu đã nhận và kết quả trong **một lần ghi cùng key** rồi mới phát animation. Nếu ghi lỗi, hiển thị “Chưa lưu”, giữ bản chờ trong RAM và cho retry đúng payload. Không phát EXP lại khi retry. Tạm khóa nút qua trận mới đến khi lưu hoặc người chơi chọn tiếp tục không lưu.
3. Phiên cũ khi thấy revision thay đổi từ tab khác phải dừng ghi và yêu cầu tải profile mới. Chỉ hỗ trợ một tab chơi chủ động. Không coi lưu local là chống gian lận hay đồng bộ đa thiết bị.
4. Validate schema, sao lưu chuỗi hỏng nếu có thể, cho tải file cứu dữ liệu và xác nhận trước khi reset. Không tự ghi đè dữ liệu version mới hơn. Import/export save JSON tách riêng config balance. Không tiếp tục trận đang đánh sau refresh, báo trước ở nút thoát.

## 07. Kiến trúc web

**Mặc định khi repo trống:** Vite, TypeScript strict, PixiJS cho thế giới và React cho HUD. Vitest cho logic, Playwright cho browser nếu môi trường hỗ trợ. Zustand chỉ dùng nếu thật sự cần cho UI. Dùng package manager và lockfile của repo. Ghi lại version thực cài. Không dùng CDN hoặc API ngoài để chạy trận.

~~~text
public/assets/          file gốc hoặc bản sao theo cấu trúc pack hiện có
src/assets/             manifest, atlas loader, animation map, fallback
src/content/            crabs, enemies, skills, stages, economy, xp, schema
src/sim/                clock, commands, path, combat, nests, gates, rewards
src/render/             camera, stage, sprites, pool, effects, debug overlays
src/ui/                 deck, hud, nest inspector, result, settings
src/persistence/        profile, migrations, import/export
src/lab/                editor, replay, stats, worker, bot policies
tests/                  fixture, unit, integration, e2e, benchmark
docs/                   WEB_PROGRESS.md, PLAYTEST.md, ASSETS.md
~~~

### Simulation không phụ thuộc giao diện

~~~ts
type Action =
  | { type: "build"; slotId: string; crabId: string }
  | { type: "upgrade"; nestId: string; branch?: "A" | "B" }
  | { type: "sell"; nestId: string }
  | { type: "economy" }
  | { type: "skill"; id: "shield" | "frenzy" };

type Command = { tick: number; sequence: number; action: Action };
// createMatch(config, stageId, levelSnapshot, seed) -> state
// step(state, commandsForTick) -> events
// summarize(state) -> result
// settle(profile, result) -> updatedProfile
~~~

- Simulation thuần TypeScript, không import React, Pixi, DOM hoặc localStorage. Renderer, bot và UI đều gửi command qua cùng bộ luật. UI đọc snapshot tối đa khoảng 10 lần/s và nhận event quan trọng ngay, không setState mỗi frame cho từng cua.
- Fixed step 20 Hz, 50 ms/tick. Dùng accumulator, game speed 0,5/1/2/5/10. Pause không tích thời gian. Giới hạn tick mỗi render để tránh treo, nếu chậm thì báo tốc độ thực, không bỏ qua tick chiến đấu. RNG có seed, thứ tự xử lý ổn định. VFX dùng RNG riêng.
- Lưu tiền bằng số nguyên với phần dư theo tick, không làm tròn mỗi frame. Dùng tick cho cooldown. Hai command cùng tick xử lý theo sequence, revalidate sau từng lệnh. Command sai trả lý do và không đổi state.
- Render nội suy hai snapshot. Pool sprite, đạn, chữ nổi. Dọn ticker, listener, texture tạm và worker khi đổi màn. Không để React Strict Mode tạo hai Pixi app hoặc hai vòng lặp.
- Trận có trạng thái Preview, Running, Paused, Won, Lost, Abandoned. Chỉ Running nhận lệnh chiến đấu, ngoại lệ build hợp lệ đầu tiên ở Preview. Không có delta simulation trước lúc bắt đầu.

### Sprite của người dùng

Chưa có pack sprite trong tài liệu này. Trước khi viết loader, đọc cấu trúc thư mục thực tế, kích thước ảnh, metadata, animation names và hướng nhìn. Ghi bảng mapping vào docs/ASSETS.md. Hỗ trợ định dạng đang có trước, không ép đổi tên hoặc cắt ảnh thủ công.

- PNG đơn, chuỗi PNG, sheet lưới hoặc atlas JSON + texture đều đi qua một manifest. Phân biệt frameWidth/Height, padding, spacing, trim, anchor, scale, hướng gốc và FPS. Atlas có frame xoay dùng loader phù hợp với định dạng thật.
- Ví dụ cấu hình dưới chỉ minh họa, không được suy đoán pack thực sự có 6 frame hay frame 32 px.

~~~json
{
  "id": "Red",
  "source": "assets/crabs/red.png",
  "kind": "grid",
  "frameWidth": 32,
  "frameHeight": 32,
  "anchor": [0.5, 0.8],
  "clips": {
    "idle": {"frames": [0, 1], "fps": 4},
    "walk": {"frames": [2, 3, 4, 5], "fps": 9}
  }
}
~~~

- Thiếu attack dùng nhún càng ngắn, thiếu death dùng fade, thiếu clip dùng idle, thiếu ảnh dùng placeholder có màu và viết tắt. Cảnh báo một lần mỗi ID. Không làm mất khả năng chơi khi thiếu sprite. Không tự lấy asset từ web.
- Pixel art dùng nearest khi phù hợp, tắt blur ngoài ý muốn. Không ép ảnh vẽ mượt thành pixel art. Giữ chân sprite ổn định giữa các frame. Phân lớp terrain → đường → shadow → entity theo Y → projectile/VFX → HP → DOM. Không nhân hitbox khi tăng scale hình.
- Có gallery dev cho xem animation, anchor và vùng va chạm. Nút reload manifest hoặc HMR để thay ảnh không sửa combat. Chỉ dùng âm thanh được cung cấp hoặc SFX ngắn tự tạo. Có mute, âm lượng và giảm chuyển động, không cần nhạc nền.

## 08. Kế hoạch theo phiên Claude

### Phase 01 — Khởi tạo, map và sprite

**Mục tiêu:** Mở một URL local và nhận diện ngay đây là bãi biển công thành.

- [ ] Kiểm kê repo, asset, scripts và tooling. Khởi tạo phần còn thiếu, tài liệu hóa lệnh dev, test, typecheck, build.
- [ ] Tạo lớp canvas, React overlay, resize, camera fit/pan/zoom và chuyển đổi screen ↔ world. Hiện toàn đường và mốc đặt ổ.
- [ ] Dựng map mẫu mục 04 bằng tile/sprite thật nếu có, fallback vẽ bằng hình khối nếu thiếu. Tạo manifest và gallery.
- [ ] Validator báo đúng vị trí lỗi nếu có ID trùng, đoạn dài 0, chốt ngược, frame ngoài ảnh hoặc slot không có điểm spawn hợp lệ.

**Test:** Mở ở 1366×768 và 390×844. Kéo, zoom rồi click đúng một ổ. Thu phóng không thay đổi world position. Thử đường dẫn ảnh thiếu. Reload không tạo hai canvas. Ghi ảnh và danh sách fallback.

### Phase 02 — Cua bò từ ổ

**Mục tiêu:** Một click xây Red, sau 2 giây nhìn thấy cua bò theo đường.

- [ ] Tạo core headless, clock, command queue, entity ID, path math và seed. Dùng 4 slot đầu, 500 Gold, Red và Hermit.
- [ ] Implement spawn timer, cap, di chuyển qua nhiều segment, dừng tại gate, cập nhật thanh cooldown. Tạo test fixture giữ cua sống tại cổng.
- [ ] Gắn sprite, hướng bò, hiển thị ID và giới hạn sống trong debug. Thêm pause, x1, x2, x5 và restart.
- [ ] Tách command bắt đầu trận khỏi preview. Chặn double click một slot và build thiếu tiền.

**Test:** Không thao tác 30 giây vẫn có 500 Gold. Một ổ Red chạm 15 con ở giây 30 trong fixture. Chờ thêm 60 giây vẫn 15. Giải phóng một con chỉ bù lại sau 2 giây. Pause 5 giây không thay state. Cùng tick ở x1 và x5 có cùng tọa độ.

### Phase 03 — Trận nhỏ có thắng thua

**Mục tiêu:** Một đường ngắn, một Archer, một Cannon, lính và một Core. Chơi lại trong vài giây.

- [ ] Chọn mục tiêu bằng range, gate, role và ID. Cài cooldown, projectile, AoE, HP bar, damage thật, death và bounty.
- [ ] Vẽ vùng Cannon trước khi nổ. Cho cua phản công tower qua anchor. Cua không chạy khỏi đường đuổi một lính đã rút.
- [ ] Làm hai fixture dễ thắng và timer ngắn. Nút retry, bảng kết quả tạm, teardown và khởi tạo lại không reload page.

**Test:** Archer chỉ trúng một con. Cannon trúng cụm trong vùng, không trúng ngoài vùng. Hai đòn cùng giết chỉ trả một bounty. Cua ở khúc đường khác không bị khóa nhầm. Core chết đúng tick cuối thì thắng. Chạy lại 5 lần không còn unit cũ.

### Phase 04 — Đội hình, tiền và skill

**Mục tiêu:** Đổi cách xây phải tạo ra kết quả khác biệt ngay trong giao tranh.

- [ ] Thêm Medic, Bomb, Thunder, Galaxy với passive mục 05. Dùng 6 thẻ đầu. Hiện damage, heal thực tế, damage nhận và thời gian di chuyển.
- [ ] Nâng cấp, bán, economy, buff tạm Lv.3/5, hai skill và HUD thao tác chuột/touch. Hiện preview giá và thiếu bao nhiêu Gold.
- [ ] Tính chu kỳ theo tick, giữ phần trăm đã chạy. Tách stats quân cũ và quân mới. Cấm mua level quá trần.
- [ ] Ghi log quyết định để biết lúc nào người chơi không có lựa chọn khả thi.

**Test:** Tắt thu nhập trong fixture. 500 − 100 − 75 + 140 = 465 sau mua, nâng và bán Red. Không nổ Bomb khi bán. Medic không overheal. Thunder không đánh lại cùng mục tiêu. Economy 10→15/s hoàn vốn sau 60s. Shield hết sau 160 tick, hồi sau 900 tick. Spam skill không kích hoạt lần hai.

### Phase 05 — Đánh đủ một trận từ bãi biển đến lâu đài

**Mục tiêu:** Chơi trọn ải Cầu thủy triều bằng đội hình 6 cua mẫu, chưa cần lưu.

- [ ] Dùng config ải 2, đủ 3 chốt và chuỗi 4→6→6→8 slot. Kích hoạt từng khu, bỏ quân rút lui, cập nhật cờ, popup và tiền.
- [ ] Thêm Guardian, Captain, King và Castle miễn damage có điều kiện. Hiện tên chốt, thanh tiến độ, countdown boss và vị trí quân đi đầu.
- [ ] Dựng nhịp reinforcement hữu hạn. Cho camera follow có thể hủy bằng thao tác kéo. Thêm kết quả và breakdown theo loài.
- [ ] Thử Red spam, Hermit + Medic + Bomb, tiết kiệm Galaxy và một đội không dùng Mythic. Ghi các mốc chốt và lý do thua.

**Test:** Không vượt gate. Không cộng thưởng hai lần khi nhiều đòn cùng tick. Sau khi lấy cầu, economy Lv.2 có 35/s, lên Lv.3 thành 42/s. King sống thì Core không mất HP. Có ít nhất một cách thắng không dùng Galaxy trong preset chuẩn.

**Đánh giá trước khi đi tiếp:** Nếu hơn 60 giây chỉ ngồi chờ, kiểm tra tần suất có đủ tiền, thời gian quân tiếp cận và số ổ chạm cap. Quãng đường 400 đơn vị, Red tốc độ 10 và spawn 2s cần 20 đợt để phủ kín. Cap 15 gây ngừng tự nhiên. Thử rút ngắn đường, tăng cap có giới hạn hoặc làm ổ mới hấp dẫn hơn. Không thêm nút Hold để chữa nhịp trận.

### Phase 06 — EXP, cấp độ và save

**Mục tiêu:** Trận thứ hai phản ánh chính xác tiến độ trận đầu.

- [ ] Thực hiện settlement thuần, contribution theo loài và các ca mục 06. Bổ sung ải 1 rút gọn làm mặc định. Mở ải 2 sau thắng, ải 3 chưa có nội dung thì ẩn.
- [ ] Tạo panel roster, progress bar, preview chỉ số đầu trận và bảng lên cấp cuối trận. Có thể bỏ qua animation. Retry dùng snapshot level mới.
- [ ] Persistence có schema, migration, xử lý quota, export/import profile và reset xác nhận. Đánh dấu sandbox/debug rõ ràng.
- [ ] Test nhiều ổ, Medic, bán ổ, cua chưa sinh, nhiều level trong một trận, thua, cấp tối đa, stale tab và save hỏng.

**Test:** Chạy đúng bảng ví dụ EXP. Sau ải 1 thắng lần đầu, reload vẫn Lv.2 +40 EXP, Red mới có HP làm tròn từ 51,5 thành 52. Retry không đổi level ổ cũ sang trận mới. Mở panel kết quả hai lần không nhân thưởng. Lập biên bản một vòng thực tế chọn đội → thắng → lên cấp → retry.

### Phase 07 — Thử đội hình và nhánh nâng cấp

**Mục tiêu:** Có lý do chơi lại với cách build khác.

- [ ] Thêm Pirate và Dragon. Dùng deck 6/8, gợi ý, reset deck và điều kiện hợp lệ. Cho inspect trước trận để chọn counter.
- [ ] Hoàn thành ải 3, thay đổi vị trí đường, phòng thủ và skill boss theo từng ải. Bật Shield Totem và Mage.
- [ ] Thực hiện bảng 8 nhánh đôi cùng Lv.5. Bỏ buff tạm và chặn thao tác mua nhánh thứ hai. Chỉ lưu lựa chọn trong trận.
- [ ] Best time, sao, unlock và retry. Thêm fixture level đồng nhất để so sánh hai deck mà không bị EXP làm nhiễu.

**Test:** Đủ 16 lựa chọn nhánh có thay đổi thực tế, tooltip khớp. Có 3 chỗ trống mới sinh đủ 3 Red, có 1 chỗ chỉ sinh 1. Hai deck khác nhau đánh được ải 2. Clear ba ải theo thứ tự. Đổi đội không chuyển EXP giữa các loài.

### Phase 08 — Trình bày và cảm giác chơi

**Mục tiêu:** Người chưa đọc plan tự hiểu cách chơi trong trận đầu.

- [ ] Hướng dẫn ngắn theo hành động thật gồm đặt Red, nâng ổ, quan sát pháo, dùng Shield và xây ở làng. Bỏ qua được, không khóa camera.
- [ ] Dùng sprite thật ở mọi vị trí đã có asset. Ghi rõ những gì còn thiếu. Animation đi/đánh/chết, popup tiền, thanh máu, cờ, rung nhẹ tùy chọn, âm báo chốt và mute.
- [ ] Thêm lựa chọn tốc độ 0,5 đến 10, giảm VFX khi tua nhanh. Ưu tiên hiển thị cảnh báo boss, chốt và mục tiêu dù tắt hiệu ứng.
- [ ] Test touch, độ tương phản, chữ dài, vùng an toàn, trạng thái disabled, phím tắt và panel bán. Loại bỏ log lặp và lỗi console.

**Test:** Chơi bằng chuột không cần hotkey, rồi thử bằng touch. Không đặt nhầm khi pan. HUD không che đòn boss. Chạy x10 và trở về x1 không lệch cooldown. Lưu screenshot trước trận, khi đánh cầu và màn kết quả ở desktop/mobile.

### Phase 09 — Phòng thử balance và replay

**Mục tiêu:** Thay một thông số và thấy tác động trong vài giây, không làm bẩn save.

- [ ] Mở bằng nút Lab hoặc phím F2. Chế độ Read-only hiển thị path, anchor, tầm, hitbox, target line, quân sống/cap, DPS 10s gần nhất, heal thực và % thời gian đầy ổ.
- [ ] Pause, bước 1 tick, bước 1 giây, reset, seed, x0,5/x1/x2/x5/x10. Lệnh cộng tiền, build miễn phí, spawn, bỏ qua chốt và đổi stats cần xác nhận chuyển sang Sandbox trước khi áp dụng. Không quay về chế độ thường trong cùng trận. Gọi chế độ thường là “Chơi thường” trên UI.
- [ ] Editor HP, damage, speed, range, spawn, cap, giá, cooldown, tower và boss. Chỉnh damage/tốc độ hiệu lực tick tiếp theo. Sửa max HP giữ tỷ lệ máu. Sửa cooldown giữ % đã chạy. Giảm cap không giết quân đang sống. Giá mới không thay tiền đã chi. Route, slot và số lượng chốt cần restart.
- [ ] Tách config gốc, draft và active. Có undo/reset, diff từng field, áp dụng, export JSON có schemaVersion, balanceVersion, units và config hash. Import validate trước khi commit, báo đúng field nếu số âm, NaN, tham chiếu sai hoặc key không hỗ trợ. Không thực thi script từ JSON.
- [ ] Replay lưu engineVersion, config hash hoặc bản config, stage, seed, level snapshot, deck, danh sách command theo tick và checksum kết quả. Từ chối replay khác version có giải thích. Nếu không lưu được chỉnh sửa giữa trận thì gắn cờ replay không hỗ trợ cho trận đó.

**Test:** Tăng damage Red từ 10 lên 15 khi đang đánh, kiểm tra log đòn tiếp. Chuyển HP 25/50 thành 50/100. Config lỗi không thay trận đang chạy. Export → import giữ hash. Replay cùng chuỗi lệnh ở x1 và x10 khớp thời điểm chiếm chốt, số Gold và HP cuối. Sandbox không thay EXP, first clear hay kỷ lục.

### Phase 10 — Auto simulation, đo hiệu năng và bàn giao

**Mục tiêu:** So sánh chiến thuật trên cùng luật với người chơi và trả lời được vì sao một đội thắng.

- [ ] Tạo runner dùng đúng module sim trong Web Worker, không canvas hoặc React. Bot quyết định mỗi 20 tick qua command thường. Không đọc RNG tương lai, dùng tiền giả hay bỏ cooldown. Có thanh tiến độ, cancel và kiểm soát số trận.
- [ ] Cho chọn ải, level toàn đội hoặc preset theo loài, số lần chạy, seed gốc, config A/B. Giữ cùng dãy seed và kịch bản khi so sánh. Nếu luật và bot đều tất định, một lần mỗi kịch bản là đủ. Không báo 100 lần y hệt như 100 bằng chứng độc lập.
- [ ] Biến thể tùy chọn để thử độ bền gồm trễ quyết định 0–2s theo seed hoặc preset đội hình đầu trận khác. Ghi rõ biến nào thay đổi. Không tự random HP hoặc damage ngoài config.
- [ ] Xuất CSV từng trận, JSON tóm tắt, lưu replay mẫu thắng nhanh, thua sát giờ và kẹt chốt. Kết quả được tạo từ test thật. Tuyệt đối không đổ số liệu minh họa vào UI dưới dạng kết quả.
- [ ] Đo headless và render riêng. Chạy fixture stress 50/150/250 cua với 30–60 địch, không coi đây là số quân luôn đạt trong gameplay. Ghi browser, thiết bị, độ phân giải, p95 frame time, FPS trung vị và memory sau 5 lần retry. Mục tiêu x1 đạt 60 FPS desktop và 30 FPS mobile trên thiết bị đã đo.
- [ ] Bàn giao README, hướng dẫn thay sprite, cách mở Lab, profile/config/replay mẫu sinh từ chạy thật, file PLAYTEST.md và danh sách hạn chế. Chạy typecheck, unit, integration, browser smoke và production build theo script thực. Mở bản build bằng local HTTP để phát hiện lỗi đường dẫn asset.

| Bot cơ sở | Thứ tự quyết định thử nghiệm |
|---|---|
| Red Rush | Lấp ô bằng Red, ưu tiên nhánh đông quân, nâng ổ gần chốt nhất trước |
| Tank + Heal | Hai Hermit rồi Medic, lặp nhóm và nâng khi hết ô |
| Siege | Red mở đường, Hermit, Bomb, thêm Bomb ở làng, ưu tiên nhánh phá nhà |
| Save Galaxy | Một Red, nâng economy Lv.2, dành 3.000 cho Galaxy, mua khi đủ |
| Balanced no Mythic | Red + Hermit, economy Lv.2, Medic, Bomb, Thunder, dùng ổ mới trước |
| Adaptive | Đọc phòng thủ hiện tại, ưu tiên tank khi gặp Cannon, Thunder khi nhiều lính, Bomb khi có khiên |

Dùng cùng chính sách skill cho mọi bot khi so chiến lược xây. Ví dụ Shield trước đòn boss hoặc Cannon sắp nổ có ít nhất 3 cua trong vùng, Frenzy khi 4 cua đang đánh. Khi thiếu tiền cho mục tiêu thì chờ, không gửi lệnh sai liên tục. Nếu hết slot và không thể làm bước tiếp, nâng ổ gần tiền tuyến còn hợp lệ. Ghi rõ fallback trong kết quả.

**Chỉ số đầu ra:** số trận hợp lệ, số lỗi, thắng/thua, tỷ lệ thắng, median và p90 thời gian của trận thắng, chốt cuối khi thua, mốc từng chốt, Gold dư, chi theo loại, cap uptime, số lần skill, damage hữu ích/100 Gold và heal thực/100 Gold. Nếu không có trận thắng thì thời gian clear là N/A. Không tính overkill hoặc overheal. Không xếp Medic theo DPS.

**Nghiệm thu:** Một replay có cùng hash cuối khi chạy với renderer và headless. Chạy được batch có hủy giữa chừng mà UI vẫn phản hồi. So A/B chỉ thay một field, xem được diff và xuất CSV. Đối chiếu ít nhất một trận thua bằng replay. Ghi rõ bot kiểm tra balance, cảm giác vui cần người chơi thật đánh giá.

## 09. Checklist bàn giao cuối

| Câu hỏi playtest | Cách đo | Nếu chưa đạt |
|---|---|---|
| Người mới có biết làm gì ngay không? | Thời điểm build đầu, số lần bấm nhầm | Làm nổi ô trống, gợi ý Red trong trận đầu |
| Đặt ổ mới ở làng có đáng tiền? | Thời gian quân tới chốt và số slot mới dùng | Chỉnh khoảng cách, giá bán hoặc tốc độ |
| Có giai đoạn chỉ ngồi xem không? | Khoảng dài nhất giữa hai quyết định hữu ích | Điều chỉnh income và nhịp phòng thủ |
| Chỉ cần tích Galaxy là thắng? | So với Balanced cùng level và stage | Chỉnh giá, cap hoặc thời điểm gặp Cannon |
| Level có lấn át chiến thuật? | So Lv.1, 5, 10, 20 với cùng deck | Giảm 3% mỗi level hoặc tăng chi phí EXP |
| Có lý do bấm chơi tiếp? | Người thử có chọn Retry hoặc ải mới sau bảng EXP? | Làm rõ chỉ số vừa tăng và mục tiêu kế tiếp |

### Điều kiện hoàn thành bản prototype

- [ ] Clone/copy project sạch rồi cài và chạy bằng lệnh trong README. Không yêu cầu API key, Roblox Studio, login hoặc tài sản ngoài repo để chạy fallback.
- [ ] Chơi trọn 3 ải, đổi đội, lên cấp, reload, xem kết quả, retry và mở khóa đúng. Có cách clear không dùng Galaxy mà không bật cheat.
- [ ] Không có lobby, gacha, tiền trả phí hoặc nhiệm vụ chờ AFK. Trọng tâm là thử chiến thuật và tiến trình EXP.
- [ ] Thử ít nhất một trận bằng touch và một trận bằng chuột. Thiếu thiết bị thật phải ghi rõ phạm vi giả lập.
- [ ] Save, config và replay là ba loại file riêng có version. Sandbox không ảnh hưởng tiến độ. Các preset test được tái hiện từ seed và command.
- [ ] Có danh sách lỗi còn lại, thông số đã đổi, bằng chứng test và kết luận nên giữ, sửa hay bỏ mechanic nào khi chuyển sang Luau.

**Mốc nên tự chơi thử:** Sau Phase 03 xem cua đánh có dễ đọc. Sau Phase 05 đánh trọn một trận không dùng Lab. Sau Phase 06 xem có muốn đánh lại để lên cấp. Sau Phase 10 mới dùng số liệu để chốt balance chuyển sang Roblox.

