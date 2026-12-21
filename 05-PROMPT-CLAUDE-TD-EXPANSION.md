# PROMPT CHO CLAUDE: CRAB TD, BẢN MỞ RỘNG "BIỂN SÂU"

Bạn là người triển khai trong repo này. Game đã chạy được: 8 cua, 10 địch, 4 trùm, 20 màn. Việc của bạn là mở rộng nó, không viết lại. Làm theo các mốc ở mục 14, mỗi mốc phải chơi được và test xanh rồi mới sang mốc sau. Hết phiên giữa chừng thì ghi `CHECKPOINT.md`: đã làm gì, còn gì, lệnh nào đang lỗi. Không báo đã test, đã chơi thử hay đã cân bằng nếu chưa làm thật.

File đi kèm: `06-PROMPT-GPT-TD-EXPANSION-ASSETS.md` (phần hình). ID trong hai file phải trùng nhau tuyệt đối. Prompt 03 và 04 vẫn đúng ở những chỗ file này không nhắc tới.

## 1. Vấn đề phải giải quyết

Chủ game chơi thử và chê: ít nội dung, ít cua, gacha chán, ra trùng thì vô dụng, game dễ. Số liệu trong repo cho thấy lý do:

- 80% lượt quay ra cua Thường, mà qua màn 3 là đã có đủ 4 con đó. Băng, Sấm Sét, Nhật Thực được tặng ở màn 10, 15, 20.
- Mảnh trùng chỉ mua được 2 màu vỏ.
- Bot thắng 100% ở 19/20 màn. Kỳ Cựu chỉ tăng 10% máu địch mà cho thêm 35% tiền (`META.veteran` trong `src/data/rules.ts`).
- Cua chỉ gây sát thương hoặc làm chậm. Trừ vài chiêu trùm, địch không làm gì được cua.

Kết quả cần đạt:

| Hạng mục | Hiện có | Sau mở rộng |
|---|---|---|
| Cua | 8 | 28 (thêm 20), 84 dạng |
| Địch thường | 10 | 30 (thêm 20) |
| Trùm | 4 | 8 |
| Vùng / màn | 4 / 20 | 8 / 40, vùng mới có cơ chế riêng |
| Độ khó | Thường, Kỳ Cựu | Thường, Khó, Ác Mộng |
| Trùng cua | mua màu vỏ | lên sao 1★ tới 5★, mở kỹ năng |
| Chơi lại | 8 thử thách, Viễn Chinh | 16 thử thách, Viễn Chinh có cổ vật, Săn Trùm |

**Nguyên tắc của nội dung mới:** mỗi cua, địch, vùng phải bắt người chơi quyết định khác đi. Con nào chỉ khác số hoặc khác màu là làm sai đề.

Giữ nguyên: chỉ PvE, Canvas 2D, không server, không tài khoản, không quảng cáo, không tiền thật. Không thêm engine hay thư viện runtime.

## 2. Những chỗ trong code đang giả định cứng

Đọc README, `src/data`, `src/sim`, `src/meta`, `src/render`, `src/bot`, tests và scripts trước. Các chỗ dưới đây sẽ vỡ khi thêm nội dung:

| Chỗ | Đang giả định | Cần đổi |
|---|---|---|
| `src/data/types.ts` | 8 cua, 10 địch, 4 trùm, 4 vùng, `entry: 0 \| 1`, 6 kiểu đánh | Thêm ID ở **cuối** danh sách, cho tới 3 lối vào, thêm cơ chế mục 3 |
| `src/data/waves.ts` | token `[A-L]@[1-6]`, `BOSS[1-4]`, chia lối `index % 2` | `[A-Z]`, `BOSS[1-8]`, chia theo số lối thật |
| `src/data/enemies.ts`, `modes.ts` | Mã địch 1 chữ; Viễn Chinh chặn ở trùm 4 | Địch mới dùng mã 2 chữ; đủ 8 trùm |
| `src/sim/battle.ts` | `route: 0 \| 1`, mỗi địch bám một `Path` liền mạch | Thêm cổng dịch chuyển, đổi đường, bay thẳng |
| `src/render/renderer.ts` | Tổ là điểm cuối của `paths[0]` (3 chỗ) | Nhiều tổ, tổ không nhất thiết ở mép phải |
| `src/render/terrain.ts`, `src/audio` | Bảng theo 4 vùng | Thêm màu nền, tiếng nền, nhạc cho 4 vùng |
| `src/ui/lobby.ts` | 5 ô đội hình vẽ cứng | 6 ô |
| `src/meta/profile.ts` | Mảng sao dài 20, `SAVE_VERSION = 1` | Migration, xem mục 12 |
| `scripts/validate.ts` | Đòi đúng 8, 10 và 4 | Số mới |
| `vite.config.ts` | Chỉ kê file `.png` | Thêm `.webp` nếu dùng |

`battle.ts` đã hơn 800 dòng. Tách cơ chế mới ra module riêng trong `src/sim/`, đừng dồn hết vào một file. Luật không đổi: trận chạy 30 bước mỗi giây, cùng seed ra cùng kết quả, sát thương không phụ thuộc hình hay FPS.

## 3. Cơ chế trận đấu mới

Viết từng cơ chế một lần, dạng dữ liệu, có unit test với số tự tính. Cua và địch chỉ là các dòng dữ liệu ghép từ đây.

### 3.1 Cơ chế của cua

| Cơ chế | Luật |
|---|---|
| `aura` | Tăng cho cua trong tầm: `haste`, `damage` hoặc `range`. Cùng loại lấy mạnh nhất, không cộng dồn. Cua hỗ trợ không tăng cho nhau. |
| `trap` | Đặt bẫy lên đường trong tầm, có số bẫy tối đa. Địch chạm thì nổ. Hết đợt bẫy còn nguyên. |
| `minion` | Lính đứng trên đường, chặn tối đa N địch và đánh nhau với chúng. Lính có máu. Trùm và địch bay không bị chặn; trùm đi qua thì lính chết. |
| `zone` | Vùng tồn tại trên đường, gây sát thương mỗi giây. Vùng của cùng loại cua không cộng dồn lên một địch. |
| `boomerang` | Đạn bay ra rồi quay về, mỗi lượt trúng mỗi địch một lần. |
| `nova` | Đánh mọi hướng quanh cua. |
| `beam` | Tia liên tục vào một mục tiêu, càng lâu càng mạnh, đổi mục tiêu thì về đầu. |
| `push` | Đẩy hoặc kéo địch lùi theo đường, không lùi quá cửa vào. Mỗi địch miễn 3 giây sau khi bị đẩy. Trùm miễn. |
| `root` | Trói đứng yên. Mỗi lần trói lại trong 6 giây chỉ còn nửa thời gian. |
| `freeze` | Như `root` nhưng được tính là Đóng băng cho combo. |
| `mark` | Mục tiêu chịu thêm % sát thương từ mọi nguồn, lấy mạnh nhất. |
| `execute` | Kết liễu địch thường dưới ngưỡng % máu. |
| `income` | Tiền khi xong đợt, hiện rõ trên cua. |
| `echo` | Đánh bằng bộ chỉ số của cua khác. |

Trùm không bao giờ đứng yên: `root` và `freeze` lên trùm đổi thành chậm 25% cùng thời gian, vẫn theo sàn 75% tốc độ hiện có.

### 3.2 Cơ chế của địch

| Cơ chế | Luật |
|---|---|
| `fly` | Bay thẳng từ cửa vào tới tổ. `claw`, `shell`, `trap`, `minion`, `zone` không trúng. Các kiểu khác trúng bình thường. |
| `burrow` | Không thể nhắm khi cách mọi cua hơn 70 đơn vị. Đòn vùng vẫn trúng, trúng thì lộ 3 giây. |
| `plates` | Chặn trọn N lần trúng, bất kể mạnh yếu. Sát thương theo giây không phá lớp này. |
| `phase` | Luân phiên 3 giây thường, 2 giây hồn ma. Lúc hồn ma, đòn trực tiếp giảm 80%, axit và lửa đủ sát thương. |
| `disrupt` | Làm cua đánh chậm có thời hạn, luôn báo trước ít nhất 0,8 giây. |
| `immune` | Miễn một nhóm hiệu ứng, ghi rõ trên thẻ. |

Cua không có máu và không bao giờ bị phá. Không cua nào bị vô hiệu quá 3 giây liền; hết thì miễn 5 giây.

**Không khóa cứng:** không địch nào chỉ có đúng một cua trị được. Validator phải kiểm: với mỗi địch, ít nhất 3 cua Thường gây được sát thương đủ.

### 3.3 Combo giữa các cua

Trạng thái mới: **Ướt** (4 giây), **Cháy** (sát thương theo giây), **Đóng băng**. Mỗi địch chỉ dính cùng một combo 4 giây một lần.

| Combo | Điều kiện | Kết quả |
|---|---|---|
| Dẫn Điện | Ướt + sét | Sét nhảy thêm 2 con, +30% sát thương |
| Đông Cứng | Ướt + băng | Đóng băng 1 giây, hết Ướt |
| Vỡ Băng | Đóng băng + `shell` hoặc nhánh đánh nặng | +40% sát thương đòn đó, tối đa thêm 250, hết Đóng băng |
| Hơi Nước | Cháy + Ướt | Chậm 20% bán kính 50 trong 2 giây, hết cả hai |
| Nổ Khí | Cháy + axit | Nổ 60 sát thương bán kính 40 |
| Lan Độc | Axit + sét | Axit lan sang 2 con gần nhất |
| Sập Bẫy | Trói + mìn | Mìn +50% |
| Điểm Yếu | Đánh dấu + đạn xuyên giáp | Bỏ qua thêm 15 điểm giáp |

Khi combo nổ: hiện tên ngắn, tiếng riêng, cộng vào bảng thống kê cuối trận. Combo là phần thưởng cho người xếp đội khéo; màn Thường vẫn phải qua được mà không cần combo.

## 4. Hai mươi cua mới

Giữ cách tính hiện có: L1 và L2 nhân từ L0, L4 và L5 nhân từ L3 của nhánh (`GROWTH` trong `src/data/units.ts`). Số không phải sát thương ghi `a/b/c` là giá trị ở L3/L4/L5. Số trong ngoặc theo thứ tự **sát thương / chu kỳ giây / tầm**. Tất cả là số khởi điểm, phải đo rồi chỉnh.

### Thường (4)

| ID, tên | Giá L0;L1..L5 | Gốc | Nhánh A | Nhánh B |
|---|---|---|---|---|
| `crab_spitter` Cua Phun Nước | 90;70/140/240/400/650 | Đạn nhanh, gây Ướt (9/0,5/120) | **Vòi Rồng**: quạt 40°, tối đa 4, đẩy lùi 18 (30/1,2/130) | **Cao Áp**: một mục tiêu, bắn dồn (38/0,45/150) |
| `crab_miner` Cua Đặt Mìn | 120;90/160/280/460/740 | Mìn bán kính 30, tối đa 3 (55/4/110) | **Bãi Mìn**: 2 mìn mỗi lần, tối đa 6/7/8 (95/4/125) | **Mìn Phá Giáp**: 1 mìn lớn, bỏ 40 điểm giáp, tối đa 3 (420/5/125) |
| `crab_drummer` Cua Trống | 150;110/190/320/520/840 | Cua trong tầm đánh nhanh +12%, tự gõ yếu (8/1/110) | **Nhịp Dồn**: nhanh +20/25/30% (20/1/120) | **Nhịp Nặng**: sát thương +18/22/26% (20/1/120) |
| `crab_netter` Cua Quăng Lưới | 130;90/170/290/470/760 | Trói 1 con 0,8 giây (14/3,2/125) | **Lưới Rộng**: bán kính 40, tối đa 4, trói 0,8/0,9/1 giây (30/3,4/140) | **Lưới Gai**: trói 1,4 giây, 40 sát thương mỗi giây trong 3 giây (60/3/145) |

### Hiếm (7)

| ID, tên | Giá L0;L1..L5 | Gốc | Nhánh A | Nhánh B |
|---|---|---|---|---|
| `crab_jeweler` Cua Thợ Ngọc (tối đa 2) | 200;120/200/320/480/700 | Mỗi đợt xong được 25, L1 35, L2 50 xu. Không đánh | **Kho Ngọc**: 85/115/150 xu mỗi đợt | **Thương Hội**: 55 xu; cua trong tầm 130 nâng cấp rẻ hơn 8/11/14% |
| `crab_boomer` Cua Phi Càng | 150;110/190/320/510/820 | Càng bay đi rồi về, mỗi lượt tối đa 4 (18/1,4/135) | **Càng Lượn**: bay vòng quanh cua, tầm 95, trúng mọi con nó chạm (40/1,1/95) | **Càng Nặng**: lượt về +60% (80/1,6/165) |
| `crab_lava` Cua Dung Nham | 170;120/210/350/560/900 | Vũng lửa 14 mỗi giây, bán kính 30, 4 giây, tối đa 2 (chu kỳ 3,5, tầm 130) | **Hồ Lửa**: 34 mỗi giây, bán kính 46, 5 giây | **Phun Trào**: đạn nổ bán kính 30 và gây Cháy 20 mỗi giây trong 3 giây (140/2,4/170) |
| `crab_hunter` Cua Thợ Săn | 160;110/200/340/550/880 | Đánh dấu +10% trong 3 giây, thấy địch chui cát trong tầm (30/1,8/190) | **Điểm Huyệt**: đánh dấu 3 con, +18/21/24% trong 4 giây (45/1,8/200) | **Kết Liễu**: giết ngay địch thường dưới 10/12/14% máu; với trùm +30% sát thương dưới 30% máu (145/1,8/230) |
| `crab_coral` Cua San Hô | 150;100/180/300/480/770 | Cua trong tầm bị làm chậm chỉ chịu nửa thời gian (14/1/120) | **Rạn Chắn**: cua trong tầm miễn `disrupt`, tầm đánh của chúng +6/8/10% (35/1/130) | **Hồi Tổ**: đợt không lọt con nào thì tổ +1 máu, tối đa 4/5/6 mỗi trận (45/1/130) |
| `crab_bubble` Cua Bọt | 170;120/210/350/560/900 | Nhốt 1 con 1 giây rồi vỡ, mất 5% máu tối đa, trần 150 (10/4/130) | **Bọt Chùm**: 3 con, 6% máu, trần 220/290/380 (25/4,2/145) | **Bọt Nén**: 1 con, 14% máu, trần 650/850/1100; trùm mất 1%, trần 180 (40/4,5/150) |
| `crab_urchin` Cua Nhím | 140;100/180/310/500/810 | Bắn gai quanh mình, tối đa 8 (13/1,2/85) | **Bão Gai**: tối đa 12 (40/1/105) | **Dồn Gai**: chia đều 230 sát thương cho số con trúng (230/1,3/95) |

### Sử thi (6)

| ID, tên | Giá L0;L1..L5 | Gốc | Nhánh A | Nhánh B |
|---|---|---|---|---|
| `crab_mirror` Cua Gương (tối đa 2) | 220;150/250/420/680/1080 | Bắt chước cua đánh đã tốn tiền nhất trong tầm 100, mạnh 40% | **Gương Đôi**: bắt chước 2 cua khác nhau, mỗi con 38/44/50% | **Gương Thật**: 1 cua, 75/85/95%, có cả hiệu ứng kèm |
| `crab_brood` Cua Chúa Đàn | 220;150/250/420/680/1080 | Mỗi 7 giây thả 1 cua con: 120 máu, 12 sát thương mỗi giây, chặn 1; tối đa 2 | **Binh Đoàn**: tối đa 4, máu 220/300/420, 28 sát thương mỗi giây | **Cận Vệ**: 1 con lớn, máu 1400/2000/2800, 85 sát thương mỗi giây, chặn 3, hồi sinh sau 14 giây |
| `crab_whirl` Cua Xoáy Nước | 210;140/240/400/650/1040 | Mỗi 7 giây kéo địch trong bán kính 45 lùi 55, gây Ướt, tối đa 5 (20/7/130) | **Vực Xoáy**: bán kính 70, tối đa 10, lùi 85 (70/7/145) | **Hút Nát**: giữ tại chỗ 1,2 giây, 90 sát thương mỗi giây trong 2 giây, tối đa 5 (90/6,5/145) |
| `crab_prism` Cua Lăng Kính | 230;150/260/430/700/1120 | Tia 26 mỗi giây, tăng tới ×2 sau 4 giây (tầm 145) | **Tán Xạ**: 3 tia, mỗi tia 48, tới ×1,8 (tầm 155) | **Hội Tụ**: 1 tia 62, tới ×3 sau 5 giây (tầm 175) |
| `crab_hourglass` Cua Đồng Hồ Cát (tối đa 2) | 230;150/260/430/700/1120 | Mỗi 12 giây, cua trong tầm đánh nhanh +35% trong 3 giây (12/1,2/115) | **Tua Nhanh**: +45/52/60% trong 4 giây, mỗi 11 giây (30/1,2/130) | **Ngưng Đọng**: đóng băng mọi địch thường trong tầm 1,2/1,4/1,6 giây, mỗi 12 giây (30/1,2/130) |
| `crab_ronin` Cua Lãng Khách | 210;140/240/400/650/1040 | Lướt chém thành đường thẳng, tối đa 6, hình về chỗ cũ (50/3/140) | **Trảm Đàn**: tối đa 12, giết được 3 con thì hồi nửa chiêu (125/2,8/155) | **Nhất Kích**: tích lực tối đa 8 giây, chém 1 con (120 mỗi giây tích, tầm 165) |

### Thần thoại (3, mỗi loại tối đa 1 trên sân)

| ID, tên | Giá L0;L1..L5 | Gốc | Nhánh A | Nhánh B |
|---|---|---|---|---|
| `crab_beacon` Cua Hải Đăng | 300;190/320/530/860/1380 | Chùm sáng quay hết bản đồ, một vòng 7 giây, trúng mỗi con một lần và làm lộ địch chui cát (38) | **Đèn Bão**: 2 chùm đối nhau (85) | **Tia Phán Xét**: khóa con trâu nhất ở bất kỳ đâu, 115 mỗi giây, đổi mục tiêu mất 1 giây |
| `crab_leviathan` Cua Long Vương | 300;190/320/530/860/1380 | Mỗi 14 giây một con sóng chạy ngược từ tổ ra cửa, trúng tất cả, gây Ướt (95) | **Đại Hồng Thủy**: sóng đẩy địch thường lùi 40 (240) | **Long Tức**: thở quạt 70° trong 2 giây, 210 mỗi giây chia tối đa 5 con (chu kỳ 7, tầm 165) |
| `crab_abyss` Cua Vực Thẳm | 320;200/340/560/900/1440 | Mỗi 12 giây nuốt 1 địch thường dưới 400 máu; mỗi lần nuốt +3% sát thương, tối đa 45% (40/1,6/140) | **Háu Ăn**: nuốt mỗi 9 giây, ngưỡng 900/1300/1900 máu (95/1,6/155) | **Hố Đen**: mỗi 16 giây mở hố 3 giây, hút địch thường bán kính 80 và gây 130 mỗi giây (95/1,8/170) |

Chi tiết phải đúng:

- **Thợ Ngọc:** bán lại vẫn hoàn 70%, nhưng không được trả tiền cho đợt đặt nó. Không lời ở màn dưới 8 đợt là chủ ý.
- **Gương:** không bắt chước Gương, Trống, Thợ Ngọc, Đồng Hồ Cát hay cua Thần thoại. Trong tầm không có con hợp lệ thì đánh thường (12/1/100) và hiện biểu tượng báo.
- **Long Vương, Hải Đăng:** đánh hết bản đồ nên phải thua cua chuyên về sát thương trên mỗi xu.
- **Vực Thẳm:** không nuốt trùm, Khổng Tượng hay lính con của địch.
- Thẻ cua nào không gây sát thương chính thì ghi vai trò, không ghi DPS thấp gây hiểu lầm.

## 5. Gacha và sao

### 5.1 Lên sao

Mọi cua bắt đầu ở 1★. Cua trùng thành mảnh của chính nó, giữ `SHARDS` hiện có (5/10/20/40 mảnh theo độ hiếm).

| Độ hiếm | Mảnh cho 2★ / 3★ / 4★ / 5★ | Tổng số lần trùng |
|---|---|---|
| Thường | 15 / 25 / 40 / 60 | 3, 8, 16, 28 |
| Hiếm | 20 / 30 / 40 / 60 | 2, 5, 9, 15 |
| Sử thi | 20 / 40 / 60 / 80 | 1, 3, 6, 10 |
| Thần thoại | 40 / 40 / 80 / 80 | 1, 2, 4, 6 |

- **2★ và 4★:** mỗi mốc +6% sát thương. Cua hỗ trợ được +5 tầm thay vào đó.
- **3★ và 5★:** mở kỹ năng theo bảng dưới. Đây mới là phần thưởng chính.
- Mảnh dư sau 5★ đổi 2 lấy 1 **Mảnh Vạn Năng**, dùng cho cua bất kỳ có độ hiếm bằng hoặc thấp hơn.
- Màu vỏ chuyển sang mua bằng ngọc (300 và 600) để không tranh mảnh với sao. Vỏ đã mua giữ nguyên.

| Cua | 3★ | 5★ |
|---|---|---|
| Lính | Hạ địch: đánh nhanh +25% trong 3 giây | Đòn thứ 5 chém trọn vòng |
| Khiên | Làm chậm thêm 5 điểm % | Đòn thứ 6 đẩy lùi 20 |
| Pháo | Chỗ nổ để lại lửa 2 giây | Phát thứ 4 bắn 2 viên |
| Pháp Sư | Địch chết vì axit nổ axit nhỏ | Axit cộng dồn 2 tầng |
| Băng | Trúng 4 lần thì Đóng băng 0,8 giây | Địch chết khi Đóng băng nổ mảnh băng |
| Lưỡi Cát | Xuyên thêm 1 con | Trúng con cuối thì kim bật lại |
| Sấm Sét | Nhảy thêm 1 con | Con cuối dây ăn 150% |
| Nhật Thực | Hạ địch: hồi chiêu 30% | Mỗi 40 giây, nhật thực toàn bản đồ 150 sát thương |
| Phun Nước | Ướt kéo dài 7 giây | Địch Ướt chịu +10% từ mọi cua |
| Đặt Mìn | Đầu trận có sẵn 1 mìn | Mìn nổ kích mìn kế bên, +25% |
| Trống | Tầm +15 | Mỗi 20 giây, cua trong tầm đánh ngay 1 phát |
| Quăng Lưới | Địch bay trúng lưới chậm 40% | Lưới bật sang 1 con nữa |
| Thợ Ngọc | Bán hoàn 85% | Đợt không lọt con nào: +25% tiền |
| Phi Càng | Đến đầu bay thì xoáy tại chỗ 0,5 giây | Phóng 2 càng |
| Dung Nham | Địch rời vũng vẫn Cháy 2 giây | Vũng thứ 4 phun trào |
| Thợ Săn | Giết con bị đánh dấu: +3 xu, tối đa 60 mỗi trận | Dấu nhảy sang con khác khi mục tiêu chết |
| San Hô | Tầm +15 | Tổ còn đủ máu thì cua trong tầm +8% sát thương |
| Bọt | Bọt vỡ gây Ướt xung quanh | Địch chết trong bọt sinh bọt mới |
| Nhím | Cứ 3 địch trong tầm: tốc đánh +10% | Gai cắm trên đường 4 giây |
| Gương | Đổi được cua muốn bắt chước | Bắt chước cả kỹ năng 3★ |
| Chúa Đàn | Cua con chết thì nổ | Cua con +1 chặn |
| Xoáy Nước | Địch bị kéo chịu +12% trong 3 giây | Lượt kéo thứ 3 có vùng gấp rưỡi |
| Lăng Kính | Đổi mục tiêu giữ lại nửa độ mạnh | Đạt tối đa thì xuyên hết giáp |
| Đồng Hồ Cát | Còi Sóng hồi nhanh hơn 15% | Mỗi trận 1 lần: lọt địch thì đưa con đó về giữa đường |
| Lãng Khách | Chém địch đi lẻ +35% | Kết liễu thì chém tiếp ngay, tối đa 3 lần |
| Hải Đăng | Địch bị chiếu được đánh dấu +8% | Mỗi 30 giây chớp sáng, đóng băng tất cả 0,8 giây |
| Long Vương | Sóng dập tắt chiêu gây nhiễu | Có trùm thì sóng hồi nhanh gấp đôi |
| Vực Thẳm | Nuốt được +5 xu | Đủ 45%: đòn đánh lan bán kính 40 |

### 5.2 Bể quay

| Độ hiếm | Tỉ lệ | Số cua |
|---|---|---|
| Thường | 55% | 8 |
| Hiếm | 31% | 9 |
| Sử thi | 11% | 7 |
| Thần thoại | 3% | 4 |

- **Bảo hiểm:** 10 lượt chắc chắn có Hiếm trở lên, 40 lượt có Sử thi trở lên, 80 lượt có Thần thoại. Ba bộ đếm luôn hiện trên màn hình.
- **Cua mong muốn:** người chơi chọn 1 cua mỗi độ hiếm; khi trúng độ hiếm đó, 50% là con đã chọn. Đổi lúc nào cũng được.
- Tỉ lệ thật hiện ngay ở màn quay. Kết quả lưu trước khi chạy hoạt cảnh, như hiện tại.
- Quay 10 lần: lật từng con hoặc lật hết, cua mới và cua đủ mảnh lên sao phải nổi bật.

Campaign vẫn tặng Khiên, Pháo, Pháp Sư, Băng. Màn 2, 6, 12, 22 tặng thêm Phun Nước, Đặt Mìn, Trống, Quăng Lưới. **Sấm Sét và Nhật Thực không tặng nữa**, thay bằng 10 vé ở màn 15 và 20; ai đã có thì giữ.

Nguồn vé dự kiến khi xong 40 màn Thường 3 sao: khoảng 250 lượt (tự tính, chưa đo). Đủ để cua Thường khoảng 4★, Hiếm và Sử thi khoảng 3★. Viết `scripts/economy.ts` mô phỏng 10.000 người chơi rồi báo số thật: bao nhiêu lượt có mỗi cua, sao trung bình sau màn 20 và màn 40.

Chơi lại phải đáng công: thắng lại được 20/35/50 ngọc theo độ khó, thay cho 12. Có 3 nhiệm vụ xoay vòng, đổi sau khi hoàn thành chứ không theo ngày, ví dụ "Thắng với 2 cua hỗ trợ". Không điểm danh, không đếm ngược, không ép quay lại.

## 6. Hai mươi địch mới

Máu và tốc độ là số gốc, trước khi nhân theo màn.

| ID | Mã | Tên | Máu | Tốc | Giáp | Lọt | Cơ chế | Cách trị |
|---|---|---|---|---|---|---|---|---|
| `foe_glider` | GL | Cá Chuồn | 60 | 50 | 0 | 1 | Bay thẳng tới tổ | Đạn đuổi, sét, quạt đặt gần tổ |
| `foe_burrower` | BU | Sùng Cát | 130 | 38 | 0,1 | 2 | Chui cát, chỉ lộ khi gần cua | Đòn vùng, Thợ Săn, đặt cua sát đường |
| `foe_shielder` | SH | Bọ Nhiều Vỏ | 90 | 36 | 0 | 2 | Chặn 6 lần trúng đầu | Cua đánh nhanh, đòn nhiều nhịp |
| `foe_inker` | IK | Bọ Phun Mực | 160 | 34 | 0 | 2 | Mỗi 6 giây làm cua gần nhất trong tầm 110 đánh chậm 40% trong 2,5 giây | Giết sớm, San Hô, rải cua |
| `foe_sponge` | SP | Bọ Bọt Biển | 260 | 33 | 0 | 2 | Nhận 40% từ đòn vùng | Đòn đơn |
| `foe_thief` | TH | Bọ Trộm Ngọc | 120 | 72 | 0 | 0 | Lọt thì cướp 60 xu thay vì trừ máu; giết được +25 xu | Trói, làm chậm |
| `foe_leaper` | LE | Bọ Nhảy | 85 | 44 | 0 | 1 | Mỗi 4 giây nhảy 70 đơn vị, qua cả bẫy và lính | Phủ nhiều đoạn đường |
| `foe_ghost` | GH | Sứa Ma | 140 | 40 | 0 | 2 | Luân phiên hồn ma | Axit, lửa, chờ đúng nhịp |
| `foe_totem` | TO | Ốc Cờ Lệnh | 240 | 32 | 0,1 | 2 | Đồng đội trong 80 đi nhanh +25% | Chọn "Trâu nhất", Thợ Săn |
| `foe_frostling` | FR | Bọ Sương | 170 | 38 | 0,1 | 2 | Miễn chậm và đóng băng, chịu +25% từ lửa | Lửa, sát thương thẳng |
| `foe_magma` | MA | Bọ Than | 190 | 36 | 0,2 | 2 | Miễn axit và lửa; chết thì cua trong 60 đánh chậm 20% trong 3 giây | Nước, băng, giết xa cua |
| `foe_hive` | HI | Ổ Bọ Di Động | 520 | 22 | 0,1 | 4 | Mỗi 3 giây đẻ 1 ấu trùng, tối đa 12 | Dồn sát thương, đòn vùng dọn con |
| `foe_phalanx` | PX | Bọ Kết Trận | 95 | 35 | 0,1 | 1 | +5 điểm giáp cho mỗi đồng loại trong 50, tối đa 25 | Đẩy, kéo, đòn vùng |
| `foe_twin` | TW | Song Sinh | 180 | 37 | 0 | 2 | Đi theo cặp; con còn sống hồi sinh con kia sau 4 giây với nửa máu | Đòn vùng, giết gần cùng lúc |
| `foe_roller` | RO | Bọ Lăn | 230 | 26 | 0,3 | 3 | Nhanh dần tới ×3; bị chậm, trói hoặc đẩy thì về đầu | Bất kỳ khống chế nào, đặt rải |
| `foe_necro` | NE | Bọ Gọi Hồn | 260 | 30 | 0 | 3 | Dựng lại 4 địch thường chết gần nó với 40% máu | Giết nó trước, tầm xa |
| `foe_anchor` | AN | Bọ Mỏ Neo | 300 | 28 | 0,25 | 3 | Nó và đồng đội trong 60 miễn đẩy, kéo, trói | Phá giáp, làm chậm |
| `foe_parasite` | PA | Ký Sinh | 70 | 52 | 0 | 1 | Tới gần cua trong 40 thì bám: cua đánh chậm 35% trong 5 giây, nó chết | Tầm xa, đặt cua mồi rẻ |
| `foe_rusher` | RU | Bọ Cảm Tử | 150 | 34 | 0 | 2 | Dưới 40% máu thì chạy gấp đôi | Dứt điểm mạnh, chậm |
| `foe_colossus` | CO | Khổng Tượng | 1700 | 20 | 0,35 | 8 | Mỗi 25% máu mất: rơi mảnh giáp, -10 điểm giáp, +15% tốc | Bọt, Phá Giáp, Kết Liễu |

- Địch được hồi sinh và địch con không cho tiền, không tính là lọt hai lần. Địch hồi sinh không được hồi sinh nữa.
- Lần đầu gặp: dừng ngắn, hiện thẻ gồm hình, một câu cơ chế, một câu cách trị, tên cua đang có trị được nó. Có nút tắt.
- Mỗi cơ chế phải nhìn ra trên sân mà không cần đọc: vỏ còn mấy lớp, đang là hồn ma, đang tăng tốc, dây nối cặp song sinh.

### Công thức đợt mới

Thêm vào `RECIPES`, `t` là bậc. Nhóm có số lượng 0 thì bỏ qua.

| Mã | Tên | Nhóm (mã địch × số lượng, giãn cách giây) |
|---|---|---|
| M | Đàn bay | GL × 4+2t, 0,5 · S × 3+t |
| N | Đào hầm | BU × 3+t, 1,1 · W × 8+2t, 0,3 |
| O | Phun mực | IK × 1+⌈t/2⌉, 1,6 · H × 1+t, 1,2 · S × 4+t |
| P | Nhiều vỏ | SH × 3+t, 1 · R × 3+t, 0,55 |
| Q | Bọt biển | SP × 3+t, 1 · W × 10+2t, 0,3 |
| R | Bóng ma | GH × 3+t, 0,9 · M × 1 |
| S | Cờ lệnh | TO × 1+⌊t/3⌋, 1,5 · S × 6+2t, 0,5 · E × ⌊t/3⌋ |
| T | Cướp ngọc | TH × 1+⌈t/2⌉, 1,2 · LE × 3+t, 0,8 |
| U | Tổ di động | HI × 1+⌊t/2⌋, 2,5 · PX × 4+t, 0,4 |
| V | Nóng lạnh | FR × 2+t, 1 · MA × 2+t, 1 |
| W | Song sinh | TW × 2(1+⌊t/2⌋), 0,4 · RO × 1+⌈t/2⌉, 1,4 |
| X | Gọi hồn | NE × 1+⌊t/3⌋, 1,5 · S × 6+2t, 0,5 · H × 1+t, 1,2 |
| Y | Mỏ neo | AN × 1+⌊t/2⌋, 1,4 · PA × 3+t, 0,7 · RU × 3+t, 0,8 |
| Z | Khổng tượng | CO × 1+⌊t/4⌋, 4 · SH × 2+t, 1 · GL × 3+t, 0,5 |

Cột "Mã" của công thức và mã địch là hai không gian tên khác nhau; đừng trộn trong code.

## 7. Bốn vùng mới, mỗi vùng một cơ chế

| `biome` | Tên, màn | Cơ chế | Quyết định mới |
|---|---|---|---|
| `mangrove` | Rừng Ngập Mặn, 21-25 | **Thủy triều**: nước lên và xuống theo đợt đã ghi trước. Cua đứng trong vùng bùn đánh chậm 25% khi triều lên. Có màn đổi đường theo triều | Đặt chỗ tốt nhưng ngập, hay chỗ kém mà khô? |
| `wreck` | Nghĩa Địa Tàu, 26-30 | **Cổng xoáy**: địch vào cổng này ra cổng kia, hiệu ứng trên người giữ nguyên | Giữ trước cổng hay sau cổng? |
| `volcano` | Miệng Lửa, 31-35 | **Miệng phun**: mỗi 25 giây, báo trước 3 giây, nổ bán kính 60: địch mất 150 máu, cua ngừng đánh 2,5 giây | Đứng gần để dụ địch vào chỗ nổ, chịu mất nhịp? |
| `storm` | Đảo Bão, 36-40 | **Bệ cao**: cua trên bệ +20% tầm, mỗi màn 3-5 bệ. **Gió**: mỗi đợt một hướng báo trước, địch đi xuôi gió +15% tốc, ngược gió -15% | Bệ dành cho ai? Đợt này gió đẩy đoạn nào? |

Cơ chế nằm trong dữ liệu map (`tide`, `portals`, `vents`, `pads`, `wind`), không viết riêng cho từng màn trong code. Lịch triều và gió hiện ở bảng xem trước đợt. Đường chỉ đổi giữa hai đợt, khi trên sân không còn địch; hai đợt có triều khác nhau thì không cho gọi sớm chồng nhau.

### Hai mươi map

Tọa độ trong sân 1000 × 600, định dạng như `src/data/maps.ts`. `=>` là cổng xoáy: điểm trước vào, điểm sau ra. `r0`, `r1`, `r2` là các lối.

| # | mapId | Tên | Đường | Điểm riêng |
|---|---|---|---|---|
| 21 | mangrove_01 | Cửa Rừng | r0 (30,120)>(620,120)>(620,300)>(200,300)>(200,480)>(950,480) | Vùng bùn ở góc cua tốt nhất |
| 22 | mangrove_02 | Rễ Đan | r0 (30,300)>(700,300)>(700,110)>(400,110)>(400,500)>(950,500) | Đường tự cắt: một chỗ đánh hai lượt |
| 23 | mangrove_03 | Hai Dòng | r0 (30,110)>(560,110)>(560,300)>(950,300); r1 (30,490)>(300,490)>(300,300)>(950,300) | Hai lối nhập vào ở hai điểm khác nhau |
| 24 | mangrove_04 | Bãi Triều | triều xuống r0 (30,150)>(450,150)>(450,450)>(950,450); triều lên r0 (30,150)>(800,150)>(800,300)>(250,300)>(250,450)>(950,450) | Đổi đường theo triều |
| 25 | mangrove_05 | Lòng Mẹ Rừng | r0 (30,90)>(800,90)>(800,230)>(180,230)>(180,370)>(800,370)>(800,510)>(950,510) | Trùm 5, đường rất dài |
| 26 | wreck_01 | Mạn Thuyền | r0 (30,130)>(450,130)=>(120,440)>(950,440) | Cổng đầu tiên |
| 27 | wreck_02 | Vòng Neo | r0 (30,300)>(300,300)>(300,110)>(700,110)>(700,490)>(300,490)>(300,300)>(950,300) | Vòng kín, giữa vòng là đất vàng |
| 28 | wreck_03 | Hai Kho Báu | r0 (30,300)>(350,300)>(350,120)>(950,120); r1 (30,300)>(350,300)>(350,480)>(950,480) | Một cửa vào, hai tổ chung máu |
| 29 | wreck_04 | Khoang Lạc | r0 (30,110)>(600,110)=>(850,300)>(200,300)=>(400,490)>(950,490) | Hai cổng nối tiếp |
| 30 | wreck_05 | Boong Ma | r0 (30,120)>(780,120)>(780,300)>(450,300)=>(120,300)>(120,480)>(950,480) | Trùm 6 đi qua cổng |
| 31 | volcano_01 | Sườn Than | r0 (30,480)>(350,480)>(350,130)>(650,130)>(650,480)>(950,480) | Miệng phun giữa chữ U |
| 32 | volcano_02 | Hai Bờ Lửa | r0 (30,120)>(300,120)>(300,320)>(500,320)>(500,550); r1 (970,120)>(700,120)>(700,320)>(500,320)>(500,550) | Địch vào từ hai phía, tổ ở dưới |
| 33 | volcano_03 | Ngã Ba Dung Nham | r0 (30,100)>(400,100)>(400,300)>(950,300); r1 (30,300)>(950,300); r2 (30,500)>(400,500)>(400,300)>(950,300) | Ba lối vào |
| 34 | volcano_04 | Xoắn Ốc | r0 (30,80)>(920,80)>(920,520)>(120,520)>(120,220)>(760,220)>(760,380)>(450,380) | Tổ ở giữa bản đồ |
| 35 | volcano_05 | Tim Núi Lửa | r0 (30,110)>(860,110)>(860,300)>(500,300)>(500,480)>(950,480) | Trùm 7 |
| 36 | storm_01 | Răng Cưa | r0 (30,500)>(250,500)>(250,120)>(500,120)>(500,500)>(750,500)>(750,120)>(950,120) | Gió dọc đổi nhịp từng đoạn |
| 37 | storm_02 | Chữ X | r0 (30,110)>(480,110)>(480,490)>(950,490); r1 (30,490)>(300,490)>(300,250)>(720,250)>(720,490)>(950,490) | Hai lối cắt nhau |
| 38 | storm_03 | Đổi Bên | r0 (30,130)>(450,130)>(450,470)>(950,470); r1 (30,470)>(700,470)>(700,130)>(950,130) | Hai lối, hai tổ, đổi phía |
| 39 | storm_04 | Ba Cơn Gió | r0 (30,90)>(850,90)>(850,300)>(500,300)>(500,500)>(950,500); r1 (30,300)>(500,300)>(500,500)>(950,500); r2 (30,500)>(950,500) | Ba lối dài ngắn khác nhau |
| 40 | storm_05 | Mắt Bão | r0 (30,90)>(880,90)>(880,220)>(140,220)>(140,350)>(880,350)>(880,500)>(500,500) | Trùm cuối |

Bạn tự đặt vị trí bùn, miệng phun, bệ và đá sao cho: mỗi map có ít nhất 18 chỗ đặt hợp lệ cách nhau đủ xa, bệ và bùn nằm ở chỗ đáng cân nhắc, đá không chặn hết chỗ tốt. Validator phải kiểm việc này.

### Lịch 20 màn mới

Cột kinh tế: tiền đầu / thu nhập gốc / máu tổ / nhân máu địch.

| # | Kinh tế | Đợt | Vé |
|---|---|---|---|
| 21 | 900/220/20/1.4 | A@3,M@1,D@3,M@2,C@4,F@4,M@3,H@4,E@4,M@4,L@4,K@4 | 3 |
| 22 | 900/220/20/1.4 | C@3,N@1,B@4,N@2,G@4,M@2,N@3,I@4,D@4,N@4,J@4,E@5 | 3 |
| 23 | 920/225/20/1.45 | A@4,P@1,C@4,P@2,M@3,D@4,P@3,N@3,G@4,P@4,K@4,L@5 | 3 |
| 24 | 940/230/20/1.45 | E@4,O@1,M@3,H@4,O@2,P@3,N@3,O@3,I@5,M@4,O@4,J@4,L@5 | 3 |
| 25 | 1000/245/20/1.5 | M@3,D@4,O@3,N@4,P@4,C@5,G@5,O@4,M@5,P@5,L@5,BOSS5 | 6 |
| 26 | 960/235/20/1.5 | A@4,Q@1,B@5,Q@2,P@3,M@3,Q@3,O@3,H@5,Q@4,K@4,E@5 | 3 |
| 27 | 960/240/20/1.5 | C@4,T@1,Q@3,N@4,T@2,G@4,T@3,P@4,M@4,T@4,J@5,L@5 | 3 |
| 28 | 1000/245/20/1.55 | R@1,D@4,R@2,T@3,M@4,Q@4,R@3,O@4,I@5,R@4,K@5,P@5 | 3 |
| 29 | 1020/250/20/1.55 | S@1,B@5,S@2,R@3,N@4,Q@4,S@3,M@5,T@4,S@4,O@5,R@5,L@5 | 3 |
| 30 | 1080/265/20/1.6 | Q@4,M@4,S@3,P@4,R@4,T@4,O@4,Q@5,S@5,R@5,K@5,BOSS6 | 6 |
| 31 | 1040/260/20/1.6 | D@4,V@1,M@4,V@2,Q@4,S@3,V@3,P@5,T@4,V@4,R@5,E@6 | 3 |
| 32 | 1060/265/20/1.65 | U@1,C@5,U@2,V@3,O@4,N@5,U@3,Q@5,M@5,U@4,S@5,L@6 | 3 |
| 33 | 1120/270/20/1.65 | W@1,A@5,W@2,U@2,P@5,V@4,W@3,R@5,T@5,W@4,O@5,K@6 | 3 |
| 34 | 1120/275/20/1.7 | X@1,Q@4,X@2,W@3,M@5,V@4,X@3,U@4,S@5,X@4,R@5,P@6,W@5 | 3 |
| 35 | 1200/290/20/1.75 | V@4,U@3,N@5,X@4,W@4,Q@5,O@5,V@5,U@5,X@5,S@6,BOSS7 | 6 |
| 36 | 1180/285/20/1.75 | Y@1,M@5,Y@2,V@4,P@5,X@4,Y@3,T@5,W@5,Y@4,Q@6,U@5 | 3 |
| 37 | 1200/290/20/1.8 | Z@1,R@5,Y@3,Z@2,O@5,W@5,N@6,Z@3,S@5,X@5,M@6,Z@4 | 3 |
| 38 | 1240/295/20/1.85 | Y@3,Z@2,V@5,T@5,U@5,Z@3,P@6,X@5,Y@5,R@6,W@5,Z@5 | 3 |
| 39 | 1300/305/20/1.9 | M@5,Y@4,X@4,Z@3,Q@6,O@6,W@5,V@6,Z@4,U@6,Y@6,R@6,Z@5 | 3 |
| 40 | 1400/330/20/2.0 | Z@3,M@6,Y@5,W@5,X@5,O@6,U@6,S@6,V@6,Z@5,Y@6,Z@6,BOSS8 | 6 |

Mỗi màn mới 12-13 đợt là chủ ý: BALANCE-REPORT ghi 7 màn cũ dài hơn 8 phút. Mục tiêu 5-8 phút ở 1×. Màn cũ dài hơn 9 phút thì bỏ bớt đợt lặp.

20 màn cũ ở độ khó Thường giữ nguyên đường và nhịp dạy chơi. Địch mới chỉ vào các màn cũ ở Khó và Ác Mộng.

### Bốn trùm mới

| ID | Tên | Máu / tốc / giáp | Chiêu |
|---|---|---|---|
| `boss_root_mother` | Mẹ Rừng (màn 25) | 17000/15/0,2 | 75%, 50%, 25%: cắm một rễ cạnh đường, rễ hồi 0,6% máu mỗi giây cho trùm tới khi bị phá (900 máu). Khi triều lên trùm +10% tốc |
| `boss_ghost_captain` | Thuyền Trưởng Ma (màn 30) | 20000/17/0,15 | Mỗi 20 giây hóa hồn ma 3 giây. 60% và 30%: gọi 3 Khổng Tượng yếu (30% máu) ra từ cổng sau. Qua cổng thì gây nhiễu quanh cửa ra |
| `boss_magma_titan` | Người Khổng Lồ Than (màn 35) | 25000/14/0,4 | Đi qua miệng phun thì giáp về 0 trong 6 giây. 70%, 40%: ném đá vào vị trí có nhiều cua nhất, báo trước 1,5 giây, cua trong 70 ngừng 2,5 giây |
| `boss_storm_king` | Vua Bão (màn 40) | 34000/14/0,25 | Ba giai đoạn. 100-66%: đổi hướng gió mỗi 15 giây. 66-33%: bay thẳng về phía tổ một đoạn rồi đáp lại đường, `claw`, `shell`, bẫy không trúng lúc bay. Dưới 33%: sét đánh 2 cua mỗi 10 giây, báo trước 1,2 giây |

Trùm lọt vào tổ là thua, như cũ. Mỗi trùm phải có ít nhất 3 đội hình khác nhau thắng được, trong đó 1 đội chỉ có cua Thường.

## 8. Độ khó

Bỏ Kỳ Cựu, thay bằng ba mức chọn trên từng màn. Khó mở khi màn đó được 1 sao ở Thường, Ác Mộng mở khi được 1 sao ở Khó.

| | Thường | Khó | Ác Mộng |
|---|---|---|---|
| Máu địch | ×1 | ×1,25 | ×1,6 |
| Máu tổ | 20 | 15 | 10 |
| Tiền | ×1 | ×1 | ×1 |
| Biến thể | Không | Mỗi đợt thứ 3 có 1 | Mỗi đợt thứ 2 có 1, đợt cuối 2 |
| Vé lần đầu | Theo bảng | 2 | 3 |
| Vé khi được 3 sao | Không | 1 | 2 |

Biến thể đợt, chọn theo seed của màn và hiện trước khi đợt bắt đầu:

| Biến thể | Tác dụng |
|---|---|
| Bọc Vỏ | Mỗi địch chặn 2 lần trúng đầu |
| Cuồng Nộ | Dưới nửa máu: +40% tốc |
| Đông Quân | +40% số lượng, -20% máu |
| Tinh Nhuệ | Một con đầu đợt máu ×4, to hơn |
| Trơn Trượt | Giảm nửa thời gian khống chế |
| Hồi Phục | Hồi 1,5% máu mỗi giây |
| Giáp Đá | +15 điểm giáp, vẫn theo trần 65% |
| Đi Đêm | Tầm mọi cua -10%, trừ Hải Đăng và cua đứng gần nó |
| Bầy Bay | Thêm 6 Cá Chuồn |
| Nối Đuôi | Địch ra dồn, khoảng cách giảm nửa |

Tổ hợp vô lý (ví dụ Trơn Trượt với đợt vốn miễn khống chế) phải bị loại trong dữ liệu.

## 9. Viễn Chinh có cổ vật

Giữ 60 đợt. Sau mỗi 5 đợt chọn 1 trong 3 cổ vật, tổng 11 lần. Mỗi lượt chơi có seed riêng, đi qua các map khác nhau: cứ 20 đợt đổi vùng, cua trên sân được hoàn 100% tiền để xếp lại. Trùm ở mỗi đợt thứ 10, lấy trong 8 trùm.

| Nhóm | Cổ vật (đủ 24) |
|---|---|
| Thường (10) | Vỏ Dày: tổ +3 máu · Túi Xu: +120 xu ngay · Đá Mài: sát thương +6% · Ống Nhòm: tầm +6% · Còi Kép: thêm 2 lượt còi · Đất Lành: hoàn 85% khi bán · Lưới Vá: trói lâu hơn 20% · Dầu Hỏa: Cháy +30% · Men Axit: axit +30% · Băng Khô: làm chậm lâu hơn 25% |
| Hiếm (8) | Đồng Đội: cứ 5 loại cua khác nhau trên sân, +12% sát thương · Đơn Độc: cua không có cua khác trong 100: +30% · Ngòi Kép: cứ phát pháo thứ 4 bắn đôi · Mưa Rào: đầu đợt mọi địch bị Ướt 6 giây · Thợ Rèn: L4 rẻ hơn 25% · Kho Mìn: +2 mìn tối đa · Xương Rồng: địch lọt mất 30% máu nhưng quay lại đầu đường 1 lần, tối đa 3 mỗi đợt · Hóa Đá: Đóng băng lâu gấp rưỡi |
| Nguyền (6) | Pháo Thần: pháo nổ 2 lần, tổ -5 máu · Lời Hứa Máu: +25% sát thương, không hồi máu tổ · Nghèo Mà Giỏi: thu nhập -30%, cua đặt mới lên sẵn L1 · Một Mạng: máu tổ còn 1, mọi cua +40% tốc đánh · Đất Chật: tối đa 12 cua, mỗi cua +20% · Bão Tố: đợt ra nhanh gấp rưỡi, ngọc cuối lượt gấp đôi |

Ít nhất một trong ba lựa chọn phải hợp với đội đang mang. Cổ vật lưu cùng checkpoint. Cuối lượt hiện bộ đã chọn, đợt xa nhất, thưởng.

## 10. Chế độ khác

- **Săn Trùm:** mở sau màn 25. Đánh lần lượt 8 trùm trên một map, 25 giây nghỉ giữa hai trùm, tính giờ. Bảng kỷ lục trên máy.
- **8 thử thách mới (9-16)**, giữ 8 bài cũ: chỉ cua hỗ trợ và 1 cua đánh; không nâng quá L2 nhưng 24 cua; toàn địch bay; toàn địch chui cát, có 1 Thợ Săn miễn phí; mỗi loại cua chỉ 1 con; Xoắn Ốc với 5 máu tổ; đội hình ngẫu nhiên theo seed; trùm 7 và 8 cùng lúc với 60% máu. Bài nào dùng cua người chơi chưa có thì cho mượn ở 3★.
- **Sân thử:** thử được mọi cua, cả chưa có, chọn sao và nhánh, chọn địch muốn thả.

Không thêm chế độ nào khác.

## 11. Giao diện

- Ô đội hình thứ 6 mở sau màn 21, phím `1`-`6`. Màn dọc 360 px vẫn bấm được, nút tối thiểu 44 px.
- Trang đội hình 28 cua: lọc theo vai trò (đánh đơn, đánh vùng, khống chế, hỗ trợ, kinh tế) và độ hiếm, xếp theo sao. Cua đủ mảnh lên sao có chấm báo.
- Thẻ cua: sao, thanh mảnh, kỹ năng 3★ và 5★ (chưa mở thì mờ, vẫn đọc được), combo hợp với cua nào.
- Lưu 3 đội hình đặt tên được.
- Trước trận: hiện địch sẽ gặp và cảnh báo nhẹ nếu đội thiếu cách trị, ví dụ "Có địch bay, đội này chưa có cua đánh được". Chỉ gợi ý, không chặn.
- Trong trận: chọn Trống, San Hô, Đồng Hồ Cát thì tô sáng cua đang được tăng. Khi đặt Gương thì hiện nó sẽ bắt chước ai.
- Cuối trận: sát thương theo cua, số combo, cua cứu trận, một gợi ý khi thua (mở rộng `src/meta/advice.ts`).
- Sổ tay thêm trang combo và cổ vật; mục chưa gặp để bóng đen.

Chữ tiếng Việt ngắn, xưng hô như hiện tại. Không giải thích bằng đoạn văn trong trận.

## 12. Bản lưu

Giữ khóa `crab_td_v1`, nâng `SAVE_VERSION` lên 2 và viết `MIGRATIONS[1]`. Migration `0` dùng `STAGE_COUNT`, nên phải cố định nó ở 20 rồi nối dài ở bước sau.

- Mảng sao dài ra 40. Sao Kỳ Cựu chuyển thành sao Khó của màn đó, không trả thưởng lại.
- Giữ cua, vé, ngọc, mảnh, vỏ, kỷ lục. Mọi cua vào 1★, mảnh cũ dùng lên sao ngay.
- Trận đang dở của bản cũ: tiếp tục được thì tiếp tục, không thì bỏ trận đó và báo một câu.
- Sao lưu bản v1 sang khóa riêng trước khi chuyển. Test bằng ít nhất 3 bản lưu mẫu: mới chơi, giữa chừng, đã xong 20 màn.

## 13. Hình, âm thanh, tải

- Hợp đồng hình không đổi: manifest v2, sheet cộng rect. Danh sách ID mới nằm ở file 06, mục 3. GPT giao `manifest.additions.json`; viết `npm run assets:merge` để gộp vào `public/assets/td/manifest.json`. Trùng ID thì chỉ nhận khi file ghi `replace: true`.
- Không chờ hình. Dùng hình thay thế có nhãn sẵn có; bổ sung màu riêng cho 20 cua mới trong bảng `HUE`. Báo cáo cuối phải nói rõ hình nào còn thiếu.
- 8 hiệu ứng mới vẽ bằng code, thêm vào `GENERATORS`: `aura_ring`, `beam_line`, `portal_swirl`, `shield_pips`, `freeze_shell`, `combo_burst`, `wind_streak`, `tide_line`.
- 4 bản nhạc vùng, 1 nhạc trùm cuối, tiếng riêng cho 20 cua và 8 combo, bằng bộ tổng hợp sẵn có. Tối đa 6 tiếng cùng loại một lúc.
- Gói hình hiện 29 MB, thêm khoảng 33 ảnh thì gấp đôi. Thêm `npm run assets:pack` nén sang WebP khi build, giữ PNG gốc. Lần đầu vào tới màn 1 không được tải nhiều hơn hiện nay; đo và ghi số.
- Tải theo đội hình và theo màn, không tải trước 28 sheet cua. Trang đội hình tải dần khi cuộn.

## 14. Thứ tự làm

Mỗi mốc: test xanh, `validate:data` xanh, build được, chơi thử bằng trình duyệt thật, cập nhật CHANGELOG, commit ở máy.

1. **Sao, bể quay, migration, ba độ khó và biến thể** trên 8 cua, 20 màn cũ. Đây là phần chữa trúng chỗ bị chê nhất nên làm trước.
2. **Cơ chế cua mục 3.1, combo, 4 cua Thường và 7 cua Hiếm.**
3. **6 cua Sử thi, 3 cua Thần thoại.**
4. **Cơ chế địch, 20 địch, 14 công thức đợt.** Đưa vào Khó và Ác Mộng của màn cũ.
5. **4 vùng, 20 map, 4 trùm**, từng vùng một.
6. **Viễn Chinh cổ vật, Săn Trùm, 8 thử thách mới.**
7. **Cân bằng toàn bộ, gắn hình, âm thanh, hiệu năng, báo cáo.**

Không push, không chạy `npm run deploy`, trừ khi chủ game bảo. Lệnh đó đưa thẳng bản trên máy lên web công khai.

## 15. Cân bằng

Mở rộng bot: hiểu hỗ trợ, bẫy, lính chặn, tiền, địch bay, bệ cao, triều. Bot chỉ dùng thao tác và thông tin người chơi có.

| Mục tiêu (bot chơi chủ động) | Tỉ lệ thắng |
|---|---|
| Thường, màn 1-5, đội Thường 1★ | từ 95% |
| Thường, màn 6-20, đội Thường 1★ | 75-95% |
| Thường, màn 21-40, đội Thường 2★ | 60-85% |
| Khó, đội trộn 3★ | 40-70% |
| Ác Mộng, đội trộn 4★ | 15-45% |

- Tỉ lệ của bot chỉ cho biết màn thắng được và khó tới đâu, không chứng minh game vui. Ghi rõ như vậy trong báo cáo.
- Khó bằng tình huống, không bằng máu. Muốn vượt mức máu ở mục 8 thì phải giải thích.
- Mỗi cua: có ít nhất 3 màn mà đội có nó tốt hơn đội không có nó; không con nào nằm trong quá 60% đội thắng tốt nhất ở Khó. Đo bằng cách thay từng con trong đội, ghi bảng 28 dòng.
- Mỗi nhánh được chọn ít nhất 25% ở vài màn hợp với nó. Mỗi địch mới phải làm đổi đội tốt nhất ở ít nhất một màn.
- Cần nhiều trận: chạy song song theo màn, có chế độ nhanh (vài seed) và chế độ đủ (40 seed).
- Đổi số trong `src/data`, ghi trước, sau và lý do. Không nhân chung toàn game cho xanh bảng.

## 16. Test và nghiệm thu

Unit test bắt buộc, với số tự tính:

- từng cơ chế mục 3 và giới hạn chống cộng dồn; từng combo và thời gian chờ;
- địch bay không ăn bẫy; chui cát; lớp vỏ; hồi sinh đúng một lần; Gương không lặp vòng;
- qua cổng giữ đúng thứ tự "Đầu tiên"; ba lối; hai tổ; đổi đường theo triều;
- tiền Thợ Ngọc trả đúng một lần kể cả khi tải lại checkpoint;
- bảo hiểm ở lượt 10, 40, 80; tỉ lệ bể quay; lên sao và mảnh thừa; migration 3 bản lưu mẫu;
- cùng seed ra cùng kết quả ở 1×, 2× và khi tạm dừng.

E2E: bản lưu mới tới màn 3; quay, lên sao, vào Khó; mỗi vùng mới một màn; Viễn Chinh chọn 2 cổ vật rồi tải lại trang; Săn Trùm; đổi bản lưu cũ. Cỡ màn 360×640, 640×360, 1280×720. Không lỗi console.

Hiệu năng: 18 cua, 150 địch, 12 lính, 30 bẫy, hiệu ứng tối đa, trong 60 giây. Mục tiêu 60 khung hình ở máy bàn, 30 khi giảm tốc CPU 4 lần. Không có điện thoại thật thì ghi "chưa đo trên máy thật".

Bàn giao: mã nguồn, bản build, README, CHANGELOG, BALANCE-REPORT, QA-REPORT, ASSET-STATUS cập nhật. Câu trả lời cuối nói ngắn: chơi được gì mới, kiểm bằng lệnh nào ra sao, còn thiếu gì. Chỉ gọi là xong khi 28 cua, 30 địch, 8 trùm, 40 màn đều có trong game và đã qua test.
