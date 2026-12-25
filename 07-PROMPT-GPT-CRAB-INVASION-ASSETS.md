# PROMPT CHO CHATGPT: HÌNH BỔ SUNG CHO CRAB INVASION

Bạn là art director kiêm người sản xuất hình cho một game công thành 2D trên web. Hãy **tạo và giao file ảnh dùng thật**, kèm manifest, bảng kiểm và ZIP. Không chỉ viết danh sách prompt, không giao moodboard, không viết code game.

Prompt này tự đủ thông tin. Bạn không truy cập được repo.

**Người gửi đính kèm 4 ảnh** để khóa phong cách: `units_crab_brawler.png`, `units_crab_guard.png`, `bosses_02.png`, `arena_reef.png`. Xem trước khi vẽ và bám theo. Không thấy ảnh nào thì nói rõ, rồi làm theo mục 2. Không tự nhận đã xem ảnh không có trong phiên.

## 1. Game và việc cần làm

Người chơi xây **ổ cua** trên bãi biển. Ổ tự sinh cua, cua bò theo đường **từ trái sang phải**, đánh sập làng, cầu, trại lính rồi phá lâu đài. Đường đi do code vẽ.

**Cua đã có đủ hình và được giữ nguyên. KHÔNG vẽ lại, không vẽ thêm con cua nào.** Hai sheet cua đính kèm chỉ để bạn khớp phong cách. Việc của bạn là vẽ những thứ cua sẽ đánh và nơi cua sinh ra.

Phe địch là **Vương quốc Rái Cá**: đứng thẳng, giáp xanh biển và đá xám, cờ xanh có hình vỏ sò. Rái cá biển ăn cua nên là kẻ thù tự nhiên. Dáng đứng cao đối lập với cua bè thấp, nhìn cỡ nhỏ vẫn phân biệt được ngay.

| Nhóm | Ảnh | Vùng hình |
|---|---:|---:|
| 8 ổ cua | 2 | 8 |
| Lính rái cá | 1 | 6 |
| 3 trùm | 1 | 6 |
| 6 công trình, bản nguyên và bản vỡ | 2 | 12 |
| Nhà làng và lâu đài, nguyên và vỡ | 1 | 4 |
| Vật trang trí | 1 | 6 |
| Hiệu ứng | 1 | 6 |
| Cảnh nền lâu đài hoàng gia | 1 | 1 |
| Tranh cho menu chọn game | 2 | 2 |
| **Tổng** | **12** | **51** |

Dự kiến 12 lượt tạo chính. Số lượt thật tùy số lần sửa, ghi đúng số thật.

**Đã có, không vẽ:** cua, bãi cát, cảnh nền các vùng khác, nền đường cát và ván gỗ, cây dừa, đá, san hô, vết chém, khói, bong bóng, lửa, tia nước.

Mọi thiết kế phải là bản gốc. Không chép nhân vật, logo hay hình của game, phim, hãng đồ chơi nào. Rái cá không được giống nhân vật có sẵn.

## 2. Phong cách, khớp với gói cũ

- **Hình khối:** render 3D cách điệu, trình bày thành sprite 2D. Khối lớn, vát cạnh rõ, nặng và chắc.
- **Nút nổi vuông bo góc** trên giáp lớn, ổ và mái nhà, cách đều, theo mặt cong. Bớt nút ở mặt, nòng, lõi sáng. Không có logo trên nút.
- **Chất liệu:** mờ hơi bóng, kim loại chỉ ở vài mép. Không ảnh thật, không nhiễu hạt, không máu me.
- **Ánh sáng:** chính từ trên trái, phụ mát nhẹ bên phải. **Không vẽ bóng đổ xuống đất.**
- **Góc nhìn:** từ trên xuống khoảng 35-40°, gần như không phối cảnh. Mọi hình dùng chung góc này, kể cả nhà và lâu đài.
- **Khớp với cua có sẵn:** lính, nhà, ổ phải trông như cùng một bộ với 4 ảnh đính kèm khi đặt cạnh nhau.
- **Đọc được khi nhỏ.** Trên điện thoại cua chỉ cao 28-48 px, lính 30-44 px, tháp 60-90 px, trùm 80-120 px. Thứ tự ưu tiên: dáng, vũ khí, mảng màu lớn, rồi mới tới chi tiết.

| Dùng cho | Màu |
|---|---|
| Phe địch: giáp, cờ, mái | xanh hải quân #2F4F7F, xanh trời #6FA8DC, viền bạc #C9D3DC |
| Công trình địch | đá xám ấm #A8A29A, gỗ #8A6E4F |
| Lông rái cá | nâu #7A5238, mặt kem #E8D3B0 |
| Ổ cua | san hô #FF6F5E, ngà #F6E7C4, đá xanh ngọc #2F8F83 |
| Bãi cát | #ECCF90 |

## 3. Hướng nhìn, rất quan trọng

- **Lính, trùm, tháp, nhà, lâu đài quay mặt sang TRÁI**, hơi chếch xuống người xem. Cửa, nòng pháo, nỏ đều hướng về bên trái.
- **Ổ cua** mở miệng sang PHẢI.
- Không vẽ thêm hướng khác. Code tự lật gương khi cần.

## 4. Hợp đồng kỹ thuật

ID viết thường, nối bằng gạch dưới, phải trùng từng chữ. Không đổi tên, không dịch, không thêm số. Tất cả nằm trong thư mục **`assets/invasion/`**.

| File | Cỡ và lưới | Nền |
|---|---|---|
| `sheets/nests_01.png`, `nests_02.png` | 1024×1024, 2×2, ô 512 | trong suốt |
| `sheets/defenders_01.png` | 1536×1024, 3 cột × 2 hàng, ô 512 | trong suốt |
| `sheets/bosses_01.png` | 1536×1024, 3×2, ô 512 | trong suốt |
| `sheets/towers_01.png`, `towers_02.png` | 1536×1024, 3×2, ô 512 | trong suốt |
| `sheets/cores_01.png` | 1024×1024, 2×2, ô 512 | trong suốt |
| `sheets/props_01.png` | 1536×1024, 3×2, ô 512 | trong suốt |
| `sheets/fx_01.png` | 1536×1024, 3×2, ô 512 | trong suốt |
| `scenes/arena_royal.png` | 1920×1080 | đặc |
| `scenes/menu_siege.png`, `menu_defend.png` | 1536×1024 | đặc |

**Trong mỗi ô 512:** tâm thân ở x = 256, chân hoặc đáy chạm ở y = 424, chừa lề tối thiểu 32 px, pivot `[0.5, 0.828125]`. **Riêng ô hiệu ứng:** tâm hình ở giữa ô, pivot `[0.5, 0.5]`. Không ô nào chạm hay lấn ô bên cạnh. Không chữ, số, đường kẻ, khung, nền caro.

Công cụ không ra đúng cỡ thì tạo ở tỉ lệ gần nhất rồi căn lại từng ô bằng công cụ. Không kéo méo hình. Sheet nào hay bị lệch ô thì tạo từng hình riêng rồi ghép.

### Thứ tự ô, đọc từ trái sang phải rồi xuống hàng

- **nests_01:** `nest_red`, `nest_hermit`, `nest_medic`, `nest_bomb`
- **nests_02:** `nest_thunder`, `nest_galaxy`, `nest_pirate`, `nest_dragon`
- **defenders_01:** `soldier_walk_1`, `soldier_walk_2`, `soldier_attack`, `shieldman_walk_1`, `shieldman_walk_2`, `shieldman_attack`
- **bosses_01:** `guardian_idle`, `captain_idle`, `king_idle`, `guardian_attack`, `captain_attack`, `king_attack`
- **towers_01:** `tower_archer`, `tower_cannon`, `tower_mage`, `barracks`, `shield_totem`, `barricade`
- **towers_02:** cùng thứ tự, thêm đuôi `_broken`
- **cores_01:** `village_core`, `castle_core`, `village_core_broken`, `castle_core_broken`
- **props_01:** `slot_pad`, `flag_crab`, `flag_shell`, `hut`, `crate_stack`, `bridge_rail`
- **fx_01:** `arrow`, `cannonball`, `mage_orb`, `cannon_blast`, `slam_shock`, `stone_debris`

### Manifest

Giao `assets/invasion/manifest.json`:

```json
{
  "schemaVersion": 2,
  "contract": "crab_invasion_assets_v1",
  "sources": {
    "towers_01": { "path": "sheets/towers_01.png", "width": 1536, "height": 1024 }
  },
  "assets": {
    "tower_archer": {
      "kind": "unit", "source": "towers_01", "rect": [0, 0, 512, 512],
      "pivot": [0.5, 0.828125], "facing": "left",
      "anchors": { "body": [0.5, 0.55], "muzzle": [0.24, 0.27] },
      "alphaBounds": [120, 48, 392, 424],
      "qc": { "status": "Pass" }
    }
  }
}
```

| Loại | ID trong manifest | `kind` |
|---|---|---|
| Ổ cua, tháp, nhà, lâu đài | đúng tên ô ở trên | `unit` |
| Lính, trùm | đúng tên ô ở trên | `enemy`, `boss` |
| Vật trang trí | `prop_<tên>` | `prop` |
| Hiệu ứng | `fx_<tên>` | `fx` |
| Cảnh nền, tranh menu | `arena_royal`, `menu_siege`, `menu_defend` | `scene` |

`rect` tính bằng pixel trong sheet. `alphaBounds` là `[trái, trên, phải, dưới]` trong ô, đo bằng công cụ, không đoán. `muzzle` là chỗ đạn bay ra. `qc.status` ghi `Pass`, `Warn` hoặc `Fail` theo kết quả thật, `Fail` kèm `reason`.

## 5. Tám ổ cua

Ổ là công trình người chơi xây, nhìn vào phải biết sinh ra con gì. Chung một khung: gò cát và đá xanh ngọc, viền san hô, một miệng hang tối hướng sang phải. Rộng khoảng 380-420 px trong ô. Không vẽ cua ở miệng hang. Màu lấy theo con cua cũ tương ứng.

| ID | Ổ của cua nào (đã có hình) | Dấu hiệu riêng |
|---|---|---|
| `nest_red` | Cua Lính, đỏ san hô | Hai càng đỏ lớn dựng hai bên cửa |
| `nest_hermit` | Cua Khiên, xanh ngọc và ngà | Mái là tấm khiên vỏ sò lớn gân ngà |
| `nest_medic` | Cua San Hô, hồng và trắng ngà | Vườn san hô hồng trên nóc, một lọ thuốc xanh |
| `nest_bomb` | Cua Đặt Mìn, vàng đất và nâu | Lán thợ mỏ bằng gỗ, mìn tròn xếp chồng, đèn san hô cam |
| `nest_thunder` | Cua Sấm Sét, xanh chàm và bạc | Hai cột thu sét bạc dạng san hô |
| `nest_galaxy` | Cua Vực Thẳm, tím than và xanh dạ quang | Cửa là khoang tròn tối có răng vỏ sò, viền xanh dạ quang |
| `nest_pirate` | Cua Pháo, ngà, xanh hải quân, đồng | Mũi thuyền gỗ, một nòng đại bác, cờ trơn |
| `nest_dragon` | Cua Dung Nham, đá đen và cam | Miệng núi lửa thấp, khe đá cam. Không vẽ lửa |

## 6. Vương quốc Rái Cá

### Lính và trùm

Rái cá đứng hai chân, đầu tròn, mõm ngắn, đuôi dày. Đánh nhau kiểu hoạt hình.

| ID | Hình | `attack` |
|---|---|---|
| `soldier` | Nhỏ, mũ chậu bạc, áo xanh, giáo ngắn đầu san hô | Đâm giáo sang trái |
| `shieldman` | To hơn, khiên vỏ sò xanh che nửa người, chùy ngắn | Đẩy khiên sang trái |
| `guardian` Người Giữ Cầu | Rất rộng vai, giáp đá, hai tay cầm mỏ neo | Mỏ neo quét ngang |
| `captain` Đội Trưởng | Cao, áo choàng xanh, mũ có chùm lông, kiếm dài và tù và bên hông | Kiếm chém xuống |
| `king` Vua Rái Cá | To nhất, bụng lớn, râu trắng, vương miện vỏ sò vàng, chiến chùy đá khổng lồ | Chùy vừa nện xuống đất trước mặt |

`walk_1` và `walk_2` chỉ đổi chân. `idle` và `attack` của trùm phải cùng một con, cùng cỡ, chân cùng chỗ.

### Công trình

| ID | Bản nguyên |
|---|---|
| `tower_archer` | Tháp gỗ và đá thon cao, mái xanh, một nỏ lớn trên đỉnh hướng trái |
| `tower_cannon` | Bệ đá tròn thấp và rộng, một nòng đại bác to hướng trái |
| `tower_mage` | Tháp đá xoắn, quả cầu lam nhạt trong móng vuốt bạc trên đỉnh |
| `barracks` | Lều trại gỗ và vải xanh, cửa lớn hướng trái, giá giáo bên cạnh |
| `shield_totem` | Cột đá, một khiên vỏ sò lớn ở đầu, vòng bạc |
| `barricade` | Hàng rào cọc gỗ vót nhọn và bao cát, chắn ngang đường |
| `village_core` | Nhà trung tâm làng, tường đá, mái xanh, chuông vỏ sò trên nóc |
| `castle_core` | Lâu đài: cổng lớn, hai tháp hai bên, tháp chính giữa, mái xanh. Dùng gần hết ô, đọc rõ ở 180 px |

Năm loại tháp phải **khác hẳn dáng khi tô đen toàn bộ**. Không vẽ lính trên công trình.

Bản `_broken`: cùng công trình, cùng vị trí và cùng tỉ lệ, đã sập còn khoảng 35-45% chiều cao, gạch gỗ đổ quanh chân. Không lửa, không khói. Lâu đài vỡ còn hai chân tháp và cổng nứt đôi.

## 7. Vật trang trí, cảnh nền, menu

**Vật trang trí**
- `slot_pad`: bệ cát tròn viền đá và vỏ sò, mặt trên phẳng và trống. Đây là ô đất chờ xây ổ, nhìn là muốn đặt đồ lên.
- `flag_crab`: cờ đỏ có hình càng cua ngà. `flag_shell`: cờ xanh có hình vỏ sò bạc. Hai cờ cùng cột, cùng cỡ, vì game đổi cờ khi chiếm chốt.
- `hut`: nhà chòi nhỏ của làng. `crate_stack`: thùng và bao hàng. `bridge_rail`: một đoạn lan can cầu gỗ và đá nằm ngang, thấp.

**`arena_royal` 1920×1080:** cỏ cắt phẳng và sáng. Mép trái là cát trắng với cột đá đổ, mép phải là vườn thượng uyển và tường thấp sát mép. Vùng giữa rộng 88% ngang và 78% cao phải phẳng, yên, ít tương phản, vì code vẽ đường, ổ, tháp lên đó. Không vẽ sẵn đường, sông, nhà, tháp, chữ, đường chân trời.

**Tranh menu 1536×1024:** hai thẻ để chọn game, đặt cạnh nhau. 25% dưới của ảnh phải tối và ít chi tiết vì code đặt tên game lên đó. Không chữ, không logo. Đây là chỗ duy nhất có cua: vẽ đúng hai con trong ảnh đính kèm, không thiết kế con mới.
- `menu_siege`: đàn cua đỏ và cua khiên lao từ trái sang phải vào lâu đài Rái Cá, tông nắng sáng và san hô.
- `menu_defend`: hai con cua đó đứng thủ quanh tổ vỏ sò có viên ngọc, bọ biển kéo tới từ xa, tông xanh đêm và ngọc.

## 8. Sáu hiệu ứng

Mỗi hình là một thành phần để code phóng, xoay, mờ dần. Nền **trong suốt hoàn toàn**: gói cũ từng dính nền nhạt hình chữ nhật. Viền ngoài 16 px của mỗi ô phải có alpha bằng 0.

| ID | Hình |
|---|---|
| `arrow` | Mũi tên to ngắn, chỉ sang TRÁI |
| `cannonball` | Đạn đá tròn |
| `mage_orb` | Cầu phép lam, đuôi ngắn về bên phải |
| `cannon_blast` | Vụ nổ cát và đá, nhìn từ trên nghiêng |
| `slam_shock` | Vòng đất nứt dẹt, tâm trống |
| `stone_debris` | Sáu mảnh gạch đá văng, tâm trống |

Kiểm trên nền cát sáng và nền tím than. Không viền trắng hay viền đen bẩn.

**Code tự làm, không vẽ:** bóng đổ, thanh máu, vòng tầm đánh, vòng cảnh báo, hồi máu, khiên, tia sét, đồng tiền, icon nút, khung thẻ, sao, chữ.

## 9. Mẫu câu lệnh

```text
Production-ready transparent RGBA sprite sheet, not a poster or concept collage.
Exact layout: [columns] x [rows], [width]x[height], each cell 512x512, no visible grid.
Original stylized 3D-rendered [otter kingdom soldiers / buildings / crab nests] for a 2D siege game,
same material, lighting and bevelled chunky shapes as the attached crab references. Do not draw any crab.
Cells in reading order: [one short description per cell].
Everything faces [LEFT for the otter kingdom / RIGHT for nests], turned slightly toward the viewer.
Top-down three-quarter view, near orthographic.
Otter kingdom colors: navy blue armor, sky blue cloth, silver trim, warm grey stone, brown wood, scallop shell emblem.
Every cell: centered on x=256, base on y=424, at least 32px empty margin.
Fully transparent background. No text, ground, cast shadow, fire, smoke, glow or particles.
Each silhouette must be recognisable when filled solid black at 60px tall. Key light from upper left.
```

Không viết ID vào ảnh.

## 10. Thứ tự làm

| Đợt | Ảnh | Lượt |
|---|---|---|
| 1. Đủ chơi ải 1 | `defenders_01`, `towers_01`, `cores_01`, `bosses_01`, `nests_01` | 1-5 |
| 2. Đủ đội và cảm giác phá thành | `nests_02`, `towers_02`, `props_01`, `fx_01` | 6-9 |
| 3. Phần còn lại | `arena_royal`, `menu_siege`, `menu_defend` | 10-12 |

**Làm `defenders_01` trước, một mình.** Đặt cạnh cua trong ảnh đính kèm để so góc nhìn, vật liệu, kiểu nút. Lệch thì sửa ngay rồi mới làm tiếp.

Giao ZIP sau **mỗi đợt**, kèm manifest của mọi thứ đã có tính tới lúc đó. Game có hình thay thế cho phần còn thiếu nên không cần chờ đủ. Hết lượt giữa chừng thì giao phần đã xong và danh sách ID còn lại.

## 11. Kiểm trước khi giao

Kiểm bằng công cụ với từng ảnh, từng ô:

1. Đúng cỡ, mở được, có kênh alpha thật (trừ cảnh nền và tranh menu).
2. Đúng số ô, đúng thứ tự, không ô nào chạm hay lấn ô khác.
3. Viền ngoài của ô trong suốt hoàn toàn, không có nền mờ sót lại.
4. Phe địch quay trái, ổ cua mở sang phải, không có ngoại lệ.
5. `walk_1` và `walk_2`: chồng lên nhau, thân lệch không quá 6 px.
6. Bản nguyên và bản vỡ, trùm đứng và trùm đánh: đáy và tâm lệch không quá 8 px.
7. Đặt lính cạnh cua đính kèm ở 40 px trên nền cát: thấy ngay hai phe.
8. Không sheet nào có cua, trừ hai tranh menu.
9. Mọi rect nằm trong ảnh, không trùng ID.

Ô nào trượt thì ghi `Fail` kèm lý do rồi sửa đúng ô đó, không giấu, không vẽ lại cả sheet nếu không cần. Không tự nhận đã thử trong game.

ZIP gồm:

```text
assets/invasion/manifest.json
assets/invasion/sheets/...
assets/invasion/scenes/...
delivery/INVENTORY.csv        ID, file, rect, trạng thái
delivery/GENERATION-LOG.csv   lượt, công cụ, câu lệnh, kết quả
delivery/QC-REPORT.md
delivery/preview_all.png      lính, trùm, công trình cạnh hai cua đính kèm, trên nền cát
```

Không ghi đường dẫn máy cá nhân, tên người dùng hay email vào bất kỳ file nào.

Câu trả lời cuối mỗi đợt ngắn gọn: link ZIP, số ảnh và số vùng hình đã đạt, ô nào còn lỗi, còn thiếu ID nào, đã dùng bao nhiêu lượt.

**Bắt đầu ngay với Đợt 1.**
