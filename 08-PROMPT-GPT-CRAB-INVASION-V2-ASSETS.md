# PROMPT CHO CHATGPT: HÌNH BỔ SUNG CHO CRAB INVASION V2

Bạn là art director kiêm người sản xuất hình cho một game công thành 2D trên web. Hãy **tạo và giao file ảnh dùng thật**, kèm manifest, bảng kiểm và ZIP. Không chỉ viết danh sách prompt, không giao moodboard, không viết code game.

Prompt này tự đủ thông tin. Bạn không truy cập được repo.

**Người gửi đính kèm 4 ảnh** để khóa phong cách:

| Ảnh | Để làm gì |
|---|---|
| `ref_18_cua.png` | 18 con cua đã có. **Không vẽ lại con nào.** Cua mới phải cùng một bộ nhưng không trùng dáng, không trùng màu với chúng |
| `bosses_01.png` | Ba trùm rái cá đã có. Bốn trùm mới phải cùng loài, cùng tay nghề |
| `towers_01.png` | Công trình địch đã có, để khớp đá, gỗ, mái, cờ |
| `arena_reef.png` | Cảnh nền đã có, để khớp góc nhìn và độ yên của vùng giữa |

Xem trước khi vẽ và bám theo. Không thấy ảnh nào thì nói rõ, rồi làm theo mục 2. Không tự nhận đã xem ảnh không có trong phiên.

## 1. Game và việc cần làm

Người chơi bấm thẻ để gọi từng con cua. Cua chạy theo đường **từ trái sang phải**, chiếm làng, cầu, trại lính rồi phá lâu đài. Có 30 loài cua, 20 màn chia 4 vùng. Tối đa 12 cua trên sân nên mỗi con phải nhận ra ngay khi đứng chen nhau. Phe địch là **Vương quốc Rái Cá**, đứng thẳng, giáp xanh biển và đá xám.

| Nhóm | Ảnh | Vùng hình |
|---|---:|---:|
| 12 loài cua còn thiếu, mỗi loài 2 dáng | 4 | 24 |
| 4 trùm vùng, mỗi con 2 dáng | 2 | 8 |
| Tháp bắn tỉa, cột cờ, trụ san hô: bản nguyên và bản vỡ | 1 | 6 |
| Thợ sửa, xe tiếp viện, thùng thuốc súng | 1 | 6 |
| 3 lâu đài theo vùng: bản nguyên và bản vỡ | 1 | 6 |
| Hiệu ứng | 1 | 6 |
| Cảnh nền làng chài | 1 | 1 |
| **Tổng** | **11** | **57** |

Dự kiến 11 lượt tạo chính. Số lượt thật tùy số lần sửa, ghi đúng số thật.

**Đã có, không vẽ:** 18 cua trong ảnh mẫu, lính giáo, lính khiên, Người Giữ Cầu, Đội Trưởng, Vua Rái Cá, tháp nỏ, đại bác, tháp phép, trại lính, trụ khiên, hàng rào, nhà làng, lâu đài đá, cờ, nhà chòi, thùng hàng, mũi tên, đạn pháo, cầu phép, vụ nổ, vòng đất nứt, vết chém, khói, bong bóng, tia nước, lưới, sóng, lửa cháy dưới đất, băng, axit, xoáy nước, quả cầu hư không, gió.

Mọi thiết kế phải là bản gốc. Không chép nhân vật, logo hay hình của game, phim, hãng đồ chơi nào.

## 2. Phong cách, khớp với gói cũ

- **Hình khối:** render 3D cách điệu, trình bày thành sprite 2D. Khối lớn, vát cạnh rõ, nặng và chắc.
- **Nút nổi vuông bo góc** trên mai và giáp lớn, cách đều, theo mặt cong. Bớt nút ở mặt, nòng, lõi sáng. Không có logo trên nút.
- **Chất liệu:** mờ hơi bóng. Không ảnh thật, không nhiễu hạt, không máu me.
- **Ánh sáng:** chính từ trên trái, phụ mát nhẹ bên phải. **Không vẽ bóng đổ xuống đất.**
- **Góc nhìn:** từ trên xuống khoảng 35-40°, gần như không phối cảnh.
- **Đọc được khi nhỏ.** Trên điện thoại cua chỉ cao 28-48 px, trùm 80-120 px. Thứ tự ưu tiên: dáng, mảng màu lớn, vũ khí, rồi mới tới chi tiết.

**Khung chung của mọi con cua, theo đúng ảnh mẫu:** thân bè thấp, mai lớn chiếm nửa trên, mắt vàng nhạt cau có nằm dưới vành mai, chân đốt có khớp xanh đen, hai càng phía trước, càng bên phải ảnh lớn hơn. Cua mới chỉ khác ở mai, càng và màu.

| Phe địch dùng màu | |
|---|---|
| Giáp, cờ, mái | xanh hải quân #2F4F7F, xanh trời #6FA8DC, viền bạc #C9D3DC |
| Công trình | đá xám ấm #A8A29A, gỗ #8A6E4F |
| Lông rái cá | nâu #7A5238, mặt kem #E8D3B0 |

## 3. Hướng nhìn, rất quan trọng

- **Cua** quay về phía trước, chếch sang **PHẢI-XUỐNG** (đông nam), y như ảnh mẫu.
- **Rái cá, tháp, xe, lâu đài** quay sang **TRÁI**, hơi chếch xuống người xem.
- Không vẽ thêm hướng khác. Code tự lật gương khi cần.

## 4. Hợp đồng kỹ thuật

ID viết thường, nối bằng gạch dưới, phải trùng từng chữ. Không đổi tên, không dịch, không thêm số. Tất cả nằm trong thư mục **`assets/invasion/`**. Tên file dưới đây đều mới, không đè lên file đã giao lần trước.

| File | Cỡ và lưới | Nền |
|---|---|---|
| `sheets/crabs_01.png` tới `crabs_04.png` | 1536×1024, 3 cột × 2 hàng, ô 512 | trong suốt |
| `sheets/bosses_02.png`, `bosses_03.png` | 1024×1024, 2×2, ô 512 | trong suốt |
| `sheets/machines_01.png` | 1536×1024, 3×2, ô 512 | trong suốt |
| `sheets/support_01.png` | 1536×1024, 3×2, ô 512 | trong suốt |
| `sheets/castles_01.png` | 1536×1024, 3×2, ô 512 | trong suốt |
| `sheets/fx_02.png` | 1536×1024, 3×2, ô 512 | trong suốt |
| `scenes/arena_harbor.png` | 1920×1080 | đặc |

**Trong mỗi ô 512:** tâm thân ở x = 256, chân hoặc đáy chạm ở y = 424, chừa lề tối thiểu 32 px, pivot `[0.5, 0.828125]`. **Riêng ô hiệu ứng:** tâm hình ở giữa ô, pivot `[0.5, 0.5]`. Không ô nào chạm hay lấn ô bên cạnh. Không chữ, số, đường kẻ, khung, nền caro.

Công cụ không ra đúng cỡ thì tạo ở tỉ lệ gần nhất rồi căn lại từng ô bằng công cụ. Không kéo méo hình. Sheet nào hay bị lệch ô thì tạo từng hình riêng rồi ghép.

### Thứ tự ô, đọc từ trái sang phải rồi xuống hàng

Sheet cua và trùm: hàng trên là dáng đứng, hàng dưới là dáng đánh của **đúng con ở ngay phía trên**.

- **crabs_01:** `crab_mud_base_idle`, `crab_bucket_base_idle`, `crab_runner_base_idle`, `crab_mud_base_impact`, `crab_bucket_base_impact`, `crab_runner_base_impact`
- **crabs_02:** `crab_rock_base_idle`, `crab_tiny_base_idle`, `crab_coconut_base_idle`, `crab_rock_base_impact`, `crab_tiny_base_impact`, `crab_coconut_base_impact`
- **crabs_03:** `crab_mecha_base_idle`, `crab_dragon_base_idle`, `crab_phoenix_base_idle`, `crab_mecha_base_impact`, `crab_dragon_base_impact`, `crab_phoenix_base_impact`
- **crabs_04:** `crab_kraken_base_idle`, `crab_galaxy_base_idle`, `crab_crusher_base_idle`, `crab_kraken_base_impact`, `crab_galaxy_base_impact`, `crab_crusher_base_impact`
- **bosses_02:** `boss_sand_king_idle`, `boss_fisher_captain_idle`, `boss_sand_king_attack`, `boss_fisher_captain_attack`
- **bosses_03:** `boss_pirate_lord_idle`, `boss_tide_emperor_idle`, `boss_pirate_lord_attack`, `boss_tide_emperor_attack`
- **machines_01:** `tower_sniper`, `war_banner`, `coral_pillar`, `tower_sniper_broken`, `war_banner_broken`, `coral_pillar_broken`
- **support_01:** `mender_walk_1`, `mender_walk_2`, `mender_work`, `supply_cart`, `supply_cart_broken`, `powder_barrel`
- **castles_01:** `castle_sand`, `castle_pirate`, `castle_tide`, `castle_sand_broken`, `castle_pirate_broken`, `castle_tide_broken`
- **fx_02:** `fx_mud_splat`, `fx_flame_breath`, `fx_phoenix_ember`, `fx_tentacle`, `fx_shadow_claw`, `fx_siege_shell`

### Manifest

Giao `assets/invasion/manifest.additions.json`, **chỉ chứa mục mới của lần này**. Không giao `manifest.json`, vì sẽ đè mất hình cũ.

```json
{
  "schemaVersion": 2,
  "contract": "crab_invasion_assets_v2",
  "sources": {
    "crabs_01": { "path": "sheets/crabs_01.png", "width": 1536, "height": 1024 }
  },
  "assets": {
    "crab_mud_base_idle": {
      "kind": "unit", "source": "crabs_01", "rect": [0, 0, 512, 512],
      "pivot": [0.5, 0.828125], "facing": "se", "form": "crab_mud_base", "pose": "idle",
      "anchors": { "body": [0.5, 0.5], "muzzle": [0.8, 0.7] },
      "alphaBounds": [60, 90, 452, 424],
      "qc": { "status": "Pass" }
    },
    "crab_mud_base_portrait": {
      "kind": "portrait", "alias": "crab_mud_base_idle", "cropNormalized": [0.12, 0.08, 0.76, 0.76]
    }
  }
}
```

| Loại | `kind` | `facing` |
|---|---|---|
| Cua | `unit` | `se` |
| Chân dung cua, chỉ là một dòng trỏ về dáng đứng, **không vẽ ảnh riêng** | `portrait` | |
| Trùm | `boss` | `left` |
| Thợ sửa | `enemy` | `left` |
| Tháp, cờ, trụ, xe, thùng, lâu đài | `unit` | `left` |
| Hiệu ứng | `fx` | `none` |
| Cảnh nền | `scene` | |

`rect` tính bằng pixel trong sheet. `alphaBounds` là `[trái, trên, phải, dưới]` trong ô, đo bằng công cụ, không đoán. `muzzle` là chỗ đạn bay ra hoặc đầu càng đánh. `qc.status` ghi `Pass`, `Warn` hoặc `Fail` theo kết quả thật, `Fail` kèm `reason`.

## 5. Mười hai con cua mới

Rộng khoảng 380-430 px trong ô. Cua hiếm hơn thì mai cao và nhiều lớp hơn, không phải chỉ thêm hạt sáng.

| ID | Vai trò trong trận | Màu chính | Mai và càng, thứ làm nên dáng riêng |
|---|---|---|---|
| `crab_mud` Cua Bùn | Ném bùn làm chậm | nâu sô cô la ướt, ô liu | Mai là ụ bùn chảy thành giọt dày, vài cọng rong. Càng lớn hình cái gáo múc bùn |
| `crab_bucket` Cua Xô | Đỡ đạn hộ | xanh dương tươi, vàng chanh | Đội úp một cái xô bãi biển to, quai xô vểnh sau lưng, vành xô che trán. Càng lớn cầm xẻng nhựa như tấm chắn |
| `crab_runner` Cua Chạy | Lao nhanh | xanh nõn chuối, trắng | Mai dẹt vuốt nhọn ra sau như vây cá, chân dài và choãi, càng nhỏ gọn ép sát thân |
| `crab_rock` Cua Đá | Trụ, không bị đẩy | xám đá, rêu xanh | Mai là ba tảng đá xếp chồng, càng là hai nắm đá vuông |
| `crab_tiny` Cua Tí Hon | Nhỏ, né đạn | vàng chanh, kem | Mai tròn bé, mắt to so với thân, càng xíu. Tỉ lệ như cua con, dáng nhón chân |
| `crab_coconut` Cua Dừa | Bổ công trình | nâu xơ dừa, trắng cơm dừa, chỏm lá xanh | Mai là nửa trái dừa bổ, vành trắng dày, chỏm lá dừa trên đỉnh. Càng lớn là lưỡi rìu ngà |
| `crab_mecha` Cua Máy | Pháo công thành | trắng, than chì, cam | Mai thép tấm vuông có khe đèn cam, một nòng pháo dài gác vai, càng kìm thủy lực |
| `crab_dragon` Cua Rồng | Phun lửa quạt | đỏ thẫm, vàng kim | Hai sừng cong, đôi cánh nhỏ gập trên mai, sống lưng gai vàng, càng lớn hình đầu rồng há miệng. Không vẽ lửa |
| `crab_phoenix` Cua Phượng | Hồi sinh | cam vàng, hồng cánh sen | Mai là lông vũ lớn xếp lớp như cánh khép, ba lông đuôi dài cong phía sau, mào nhọn |
| `crab_kraken` Cua Bạch Tuộc | Giữ chân lính | tím hồng, kem | Mai tròn như đầu bạch tuộc, bốn xúc tu dày có giác mút cuộn quanh hai bên, càng nhỏ |
| `crab_galaxy` Cua Thiên Hà | Hố đen hút lính | xanh đêm, bạc, điểm trắng | Mai là quả cầu tối có xoáy sao, **một vành đai dẹt nghiêng bao quanh** như hành tinh. Vành đai là dấu nhận dạng chính |
| `crab_crusher` Cua Nghiền Thế Giới | Đập sập nhà | đồng đen, đá xám, khe nứt xanh ngọc | To và nặng nhất. Mai như vỏ hành tinh nứt, hai càng là hai nắm đấm khổng lồ to gần bằng thân |

**Dáng `impact`:** cùng con, cùng cỡ, chân cùng chỗ. Chỉ càng lớn hoặc vũ khí vung về phía phải-xuống và thân chồm nhẹ. Không vẽ tia lửa, bụi hay đạn.

**Chống trùng, kiểm từng cái:**
- Bùn và Dừa đều nâu: Dừa phải thấy vành trắng và chỏm lá ngay từ xa.
- Rồng không được giống cua đỏ cơ bản: cánh và sừng phải nhô khỏi mai.
- Thiên Hà không được giống con tím có khoang răng trong ảnh mẫu: không răng, không viền xanh dạ quang.
- Máy không được giống con bạc hay con ngà có đại bác trong ảnh mẫu.
- Nghiền Thế Giới không được giống con dung nham trong ảnh mẫu: không có màu cam.

## 6. Bốn trùm rái cá

To hơn lính nhiều, dùng gần hết ô. Mỗi trùm thuộc một vùng.

| ID | Hình | `attack` |
|---|---|---|
| `boss_sand_king` Vua Cát | Bụng tròn, mũ là lâu đài cát ba tháp, giáp cát nén và vỏ sò, hai tay cầm xẻng khổng lồ | Xẻng vừa đập xuống trước mặt |
| `boss_fisher_captain` Thuyền Trưởng Chài | Cao gầy, áo mưa vàng, mũ rộng vành, vai vắt lưới, tay cầm móc cá | Hai tay vung về trước như vừa quăng lưới, **không vẽ lưới bay** |
| `boss_pirate_lord` Đô Đốc Đen | Áo choàng đen viền bạc, mũ hải tặc trơn không hình đầu lâu, một tay móc, một tay kiếm cong, khiên vỏ sò đen sau lưng | Kiếm chém ngang |
| `boss_tide_emperor` Hoàng Đế Thủy Triều | To nhất, râu bạc như sóng, vương miện san hô và vàng, giáp vỏ sò xanh ngọc, đinh ba, hai nòng pháo nhỏ trên vai | Đinh ba chĩa về trước, hai nòng pháo hạ ngang |

Hai dáng của một trùm phải cùng một con, cùng cỡ, chân cùng chỗ.

## 7. Công trình và quân hỗ trợ

| ID | Hình |
|---|---|
| `tower_sniper` | Cột gỗ rất cao và mảnh, chòi nhỏ trên đỉnh, một nỏ dài có ống nhòm đồng hướng trái. Tô đen lên vẫn phải khác tháp nỏ đã có |
| `war_banner` | Cột cờ lớn trên bệ đá, lá cờ xanh dài hình đuôi én có vỏ sò bạc, một cái trống đặt dưới chân |
| `coral_pillar` | Trụ san hô xanh ngọc mọc quanh lõi đá, ba đai bạc, đỉnh có viên ngọc |
| `mender` Thợ sửa | Rái cá nhỏ đeo tạp dề da, mũ vải, túi đồ nghề to sau lưng, tay cầm búa gỗ. `walk_1` và `walk_2` chỉ đổi chân, `work` là đang giơ búa gõ |
| `supply_cart` | Xe gỗ hai bánh chất thùng và cá, có bạt xanh. Không có người kéo |
| `powder_barrel` | Thùng thuốc súng to, đai sắt, dây ngòi ngắn, hai sọc đỏ. Không chữ, không ký hiệu |

**Ba lâu đài theo vùng**, cổng hướng trái, dùng gần hết ô, đọc rõ ở 180 px. Lâu đài đá mái xanh đã có, đừng vẽ lại nó.

| ID | Hình |
|---|---|
| `castle_sand` | Lâu đài cát nén vàng nhạt, bốn tháp úp xô tròn, cổng vỏ sò, cờ xanh |
| `castle_pirate` | Pháo đài ghép từ xác tàu gỗ và đá đen, mũi tàu nhô ra bên trái, cột buồm với buồm xám trơn, hai cửa pháo |
| `castle_tide` | Pháo đài đá trắng xanh, ba tháp xoắn như vỏ ốc, mái ngọc, cổng tròn hình sóng, san hô bám chân tường |

Bản `_broken`: cùng công trình, cùng vị trí, cùng tỉ lệ, đã sập còn khoảng 35-45% chiều cao, gạch gỗ đổ quanh chân. Không lửa, không khói.

## 8. Cảnh nền và hiệu ứng

**`arena_harbor` 1920×1080, làng chài:** nền ván gỗ và cát ẩm màu be xám ấm. Bốn góc và sát mép có cầu tàu, thuyền thúng, phao, lưới phơi, nước xanh ngọc. Vùng giữa rộng 88% ngang và 78% cao phải phẳng, yên, ít tương phản như ảnh `arena_reef`, vì code vẽ đường, cờ, tháp và cua lên đó. Không vẽ sẵn đường đi, sông, cầu, nhà, tháp, chữ, đường chân trời. Tránh màu rực làm chìm cua.

**Sáu hiệu ứng.** Mỗi hình là một thành phần để code phóng, xoay, mờ dần. Nền trong suốt hoàn toàn, viền ngoài 16 px của mỗi ô phải có alpha bằng 0.

| ID | Hình |
|---|---|
| `fx_mud_splat` | Vũng bùn bắn dẹt, nhìn từ trên nghiêng |
| `fx_flame_breath` | Luồng lửa hình quạt 60°, gốc nhỏ bên TRÁI, xòe sang PHẢI |
| `fx_phoenix_ember` | Tổ tro hồng cam có một quả trứng sáng, dùng trong 2 giây chờ hồi sinh |
| `fx_tentacle` | Một xúc tu tím hồng trồi lên từ vũng nước nhỏ, cong về trái |
| `fx_shadow_claw` | Một càng cua bóng tối tím sẫm, mép tan dần |
| `fx_siege_shell` | Đạn pháo thuôn trắng cam, đầu hướng PHẢI |

Kiểm trên nền cát sáng và nền tím than. Không viền trắng hay viền đen bẩn.

**Code tự làm, không vẽ:** bóng đổ, thanh máu, vòng tầm đánh, vòng cảnh báo, tia ngắm, sương mù, dòng nước, khiên, hồi máu, tia sét, icon nút, khung thẻ, sao, chữ.

## 9. Mẫu câu lệnh

```text
Production-ready transparent RGBA sprite sheet, not a poster or concept collage.
Exact layout: 3 columns x 2 rows, 1536x1024, each cell 512x512, no visible grid.
Three original stylized 3D-rendered battle crabs for a 2D siege game. They belong to the same set as the
attached reference crabs: same low wide body, angry pale-yellow eyes under the shell rim, jointed legs,
bigger claw on the right side of the image, same matte material, lighting and bevelled chunky shapes.
Do not repeat any crab from the reference.
Top row, idle: [crab 1], [crab 2], [crab 3].
Bottom row: the exact same three crabs, same size, same feet, the big claw striking toward lower right.
All face the viewer turned slightly to the lower right. Top-down three-quarter view, near orthographic.
Every cell: centered on x=256, feet on y=424, at least 32px empty margin.
Fully transparent background. No text, ground, cast shadow, fire, smoke, glow or particles.
Each silhouette must be recognisable when filled solid black at 60px tall. Key light from upper left.
```

Với rái cá và công trình: đổi phần mô tả, ghi `Everything faces LEFT, turned slightly toward the viewer`. Không viết ID vào ảnh.

## 10. Thứ tự làm

| Đợt | Ảnh | Đủ cho |
|---|---|---|
| 1 | `crabs_01`, `crabs_02`, `bosses_02`, `support_01` | Màn 1 tới 5 |
| 2 | `machines_01`, `castles_01`, `arena_harbor` | Màn 6 tới 10 |
| 3 | `crabs_03`, `crabs_04`, `bosses_03`, `fx_02` | Màn 11 tới 20 |

**Làm `crabs_01` trước, một mình.** Đặt cạnh 18 con trong ảnh mẫu để so mắt, chân, góc nhìn, kiểu nút. Lệch thì sửa ngay rồi mới làm tiếp.

Giao ZIP sau **mỗi đợt**, kèm manifest của mọi thứ mới đã có tính tới lúc đó. Game có hình thay thế cho phần còn thiếu nên không cần chờ đủ. Hết lượt giữa chừng thì giao phần đã xong và danh sách ID còn lại.

## 11. Kiểm trước khi giao

Kiểm bằng công cụ với từng ảnh, từng ô:

1. Đúng cỡ, mở được, có kênh alpha thật (trừ cảnh nền).
2. Đúng số ô, đúng thứ tự, không ô nào chạm hay lấn ô khác.
3. Viền ngoài của ô trong suốt hoàn toàn, không có nền mờ sót lại.
4. Cua quay phải-xuống, phe địch quay trái, không có ngoại lệ.
5. Dáng đứng và dáng đánh: đáy và tâm thân lệch không quá 8 px, cỡ thân lệch không quá 5%.
6. `mender_walk_1` và `walk_2`: thân lệch không quá 6 px.
7. Bản nguyên và bản vỡ: đáy và tâm lệch không quá 8 px.
8. Ghép 12 cua mới với 18 cua cũ ở cỡ 40 px trên nền cát: không cặp nào dễ nhầm. Tô đen 12 con mới: vẫn gọi được tên từng con.
9. Mọi rect nằm trong ảnh, không trùng ID, đủ 12 dòng `portrait`.

Ô nào trượt thì ghi `Fail` kèm lý do rồi sửa đúng ô đó, không giấu, không vẽ lại cả sheet nếu không cần. Không tự nhận đã thử trong game.

ZIP gồm:

```text
assets/invasion/manifest.additions.json
assets/invasion/sheets/...
assets/invasion/scenes/...
delivery/INVENTORY.csv        ID, file, rect, trạng thái
delivery/GENERATION-LOG.csv   lượt, công cụ, câu lệnh, kết quả
delivery/QC-REPORT.md
delivery/preview_30_cua.png   12 cua mới xen với 18 cua cũ, trên nền cát
delivery/preview_enemy.png    trùm, thợ, xe, tháp, lâu đài, trên nền cát
```

Không ghi đường dẫn máy cá nhân, tên người dùng hay email vào bất kỳ file nào.

Câu trả lời cuối mỗi đợt ngắn gọn: link ZIP, số ảnh và số vùng hình đã đạt, ô nào còn lỗi, còn thiếu ID nào, đã dùng bao nhiêu lượt.

**Bắt đầu ngay với Đợt 1.**
