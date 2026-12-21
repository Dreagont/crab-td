# PROMPT CHO GPT: SẢN XUẤT HÌNH CHO CRAB TD, BẢN MỞ RỘNG "BIỂN SÂU"

Bạn là art director kiêm người sản xuất hình cho một game thủ thành 2D trên web. Hãy **tạo và giao file ảnh dùng thật**, kèm manifest, bảng kiểm và ZIP. Không chỉ viết danh sách prompt, không giao moodboard, không viết code game.

Prompt này tự đủ thông tin. Bạn có thể không truy cập được repo.

**Người gửi nên đính kèm** 4 ảnh của gói cũ để khóa phong cách: `units_crab_brawler.png`, `units_crab_frost.png`, `enemies_01.png`, `arena_reef.png`. Có ảnh thì xem trước khi vẽ và bám theo. Không có thì nói rõ là không thấy, rồi làm theo mục 2. Không tự nhận đã xem ảnh không có trong phiên.

## 1. Việc cần làm

Game đã có 8 cua, 10 địch, 4 trùm, 4 vùng. Bản mở rộng thêm:

| Nhóm | Ảnh | Vùng hình |
|---|---:|---:|
| 20 cua mới, mỗi con 1 sheet | 20 | 120 |
| 20 địch, 2 lính, 2 mìn | 4 | 24 |
| 4 trùm | 1 | 4 |
| 4 cảnh nền vùng mới | 4 | 4 |
| 12 vật trang trí | 2 | 12 |
| 4 nền đường | 1 | 4 |
| 16 hiệu ứng | 1 | 16 |
| **Cộng ảnh mới** | **33** | **184** |
| Vẽ lại ảnh lỗi của gói cũ | 3 | 28 |
| **Tổng** | **36** | **212** |

Dự kiến 36 lượt tạo chính. Số lượt thật tùy công cụ và số lần sửa; ghi đúng số thật. Không tạo riêng chân dung, icon, khung giao diện, bước đi từng khung hay hướng nhìn khác: phần đó code làm.

Mọi thiết kế phải là bản gốc. Không chép nhân vật, logo hay hình của game khác.

## 2. Phong cách, giữ y như gói cũ

- **Hình khối:** render 3D cách điệu, trình bày thành sprite 2D. Thân thấp, nặng, mai vát thành các mặt lớn, càng có lực, mắt sáng nhỏ dưới gờ mai.
- **Nút nổi kiểu đồ chơi xếp hình** trên mai và giáp lớn: nút tròn nổi rõ, khoảng cách đều, theo mặt cong. Bớt nút ở mặt, rune, nòng, lõi sáng. Không có logo.
- **Chất liệu:** mờ hơi bóng, kim loại chỉ ở vài mép. Không ảnh thật, không hạt nhiễu, không kinh dị máu me.
- **Ánh sáng:** chính từ trên trái, phụ mát nhẹ bên phải. **Không vẽ bóng đổ xuống đất.**
- **Góc nhìn:** từ trên xuống khoảng 35-40°, gần như không phối cảnh. Cua quay mặt về đông nam. Địch và trùm nhìn sang phải, đủ cân đối để lật gương.
- **Đọc được khi nhỏ:** cua cao 64-110 px, địch 32-56 px, trùm 100-160 px trên điện thoại. Thứ tự ưu tiên: dáng, vũ khí, màu lớn, tư thế, chi tiết.
- **Phân phe:** cua phe mình màu ấm hoặc sáng, có điểm nghỉ. Địch có viền và bụng nâu mực hoặc đỏ bầm, dáng bọ và sinh vật biển, **không phải cua đổi màu**.
- **Độ hiếm** thể hiện bằng cấu trúc và vật liệu, không bằng kích thước hay nhiều chi tiết hơn. Cua Thường vẫn phải đẹp.

Bảng màu vùng mới, dùng như hướng dẫn:

| Vùng | Màu |
|---|---|
| `mangrove` Rừng Ngập Mặn | rêu #6E8B4A, bùn #8A6E4F, nước chè #3F6B5C, ánh nắng #E3D38A |
| `wreck` Nghĩa Địa Tàu | gỗ mục #7A5C46, xanh đồng gỉ #4E8C84, cát xám #B9AE97, vàng cũ #C49A4A |
| `volcano` Miệng Lửa | đá than #4A4048, nền tro #8C7B78, cam lửa #E8743B, xám ấm #B7A59C |
| `storm` Đảo Bão | đá phiến #5C6B80, cỏ gió #7F9A7A, mây #C9D3DC, chớp #F1D96B |

Mặt chơi của mọi vùng phải đủ sáng để thấy cả cua lẫn địch. Miệng Lửa không được phủ đỏ khắp nền; dung nham chỉ ở rìa.

## 3. Hợp đồng kỹ thuật

ID viết thường, nối bằng gạch dưới, phải trùng từng chữ. Không đổi tên, không dịch, không thêm số.

| File trong `assets/td/` | Cỡ và lưới | Nội dung |
|---|---|---|
| `sheets/units_<unit>.png` × 20 | 1536×1024, 3 cột × 2 hàng, ô 512 | Cột: gốc, nhánh A, nhánh B. Hàng 0 đứng, hàng 1 ra đòn |
| `sheets/enemies_03.png` tới `enemies_06.png` | 1536×1024, 3×2, ô 512 | Mỗi ô một con, một tư thế |
| `sheets/bosses_02.png` | 1024×1024, 2×2, ô 512 | 4 trùm |
| `scenes/arena_<vùng>.png` × 4 | 1920×1080, không trong suốt | Nền sân |
| `sheets/props_03.png`, `props_04.png` | 1536×1024, 3×2, ô 512 | 12 vật trang trí |
| `sheets/path_tiles_02.png` | 1024×1024, 2×2, ô 512, không trong suốt | 4 nền đường |
| `sheets/fx_02.png` | 1024×1024, 4×4, ô 256 | 16 hiệu ứng |

Trong mỗi ô 512: tâm thân ở x = 256, chân chạm ở y = 424, chừa lề tối thiểu 32 px, pivot `[0.5, 0.828125]`. Ô hiệu ứng: tâm giữa ô, chừa lề 16 px. Không ô nào chạm ô bên cạnh. Không chữ, số, đường kẻ, khung, nền caro.

Công cụ không ra đúng cỡ thì chọn tỉ lệ gần nhất rồi căn lại, đo rect thật, không kéo méo hình.

### Thứ tự ô, đọc từ trái sang phải rồi xuống hàng

- **enemies_03:** `foe_glider`, `foe_burrower`, `foe_shielder`, `foe_inker`, `foe_sponge`, `foe_thief`
- **enemies_04:** `foe_leaper`, `foe_ghost`, `foe_totem`, `foe_frostling`, `foe_magma`, `foe_hive`
- **enemies_05:** `foe_phalanx`, `foe_twin`, `foe_roller`, `foe_necro`, `foe_anchor`, `foe_parasite`
- **enemies_06:** `foe_rusher`, `foe_colossus`, `minion_crablet`, `minion_guardian`, `trap_mine`, `trap_mine_heavy`
- **bosses_02:** `boss_root_mother`, `boss_ghost_captain`, `boss_magma_titan`, `boss_storm_king`
- **props_03:** `rock_mangrove`, `rock_wreck`, `rock_volcano`, `rock_storm`, `mangrove_root`, `lotus_cluster`
- **props_04:** `ship_rib`, `portal_gate`, `lava_vent`, `obsidian_spire`, `wind_totem`, `high_pad`
- **path_tiles_02:** `path_mud`, `path_plank`, `path_ash`, `path_slate`
- **fx_02:** `water_jet`, `bubble`, `net_web`, `fire_patch`, `ember_burst`, `steam_puff`, `mark_sigil`, `boomerang_claw`, `spike_burst`, `beam_core`, `whirlpool`, `sand_clock`, `slash_dash`, `tidal_wave`, `void_orb`, `ink_splat`

### Manifest

Giao `manifest.additions.json`, cùng dạng với manifest v2 đang dùng, chỉ chứa phần mới:

```json
{
  "schemaVersion": 2,
  "contract": "crab_td_assets_v2_budget",
  "sources": {
    "units_crab_spitter": { "path": "sheets/units_crab_spitter.png", "width": 1536, "height": 1024 }
  },
  "assets": {
    "crab_spitter_a_idle": {
      "kind": "unit", "source": "units_crab_spitter", "rect": [512, 0, 512, 512],
      "pivot": [0.5, 0.828125], "form": "crab_spitter_a", "pose": "idle", "facing": "se",
      "anchors": { "body": [0.51, 0.43], "muzzle": [0.74, 0.62] },
      "alphaBounds": [48, 94, 464, 420],
      "qc": { "status": "Pass" }
    },
    "crab_spitter_a_portrait": {
      "kind": "portrait", "alias": "crab_spitter_a_idle", "cropNormalized": [0.12, 0.08, 0.76, 0.76]
    }
  }
}
```

| Loại | ID trong manifest | `kind` |
|---|---|---|
| Cua | `<unit>_base_idle`, `<unit>_a_impact`... | `unit` |
| Chân dung | `<unit>_<base\|a\|b>_portrait`, trỏ về hình đứng | `portrait` |
| Địch, trùm | `<id>_idle` | `enemy`, `boss` |
| Lính, mìn | `<id>_idle` | `unit` |
| Vật trang trí | `prop_<tên>` | `prop` |
| Nền đường | `tile_<tên>` | `tile` |
| Hiệu ứng | `fx_<tên>` | `fx` |
| Cảnh nền | `arena_<vùng>`, và `world_card_<vùng>` trỏ về nó | `scene`, `worldcard` |

`rect` và `alphaBounds` đo bằng công cụ, không đoán. `alphaBounds` là `[trái, trên, phải, dưới]` trong ô. `muzzle` là chỗ đạn bay ra, đo trên hình đứng. Ảnh vẽ lại ở mục 10 ghi thêm `"replace": true` trong từng mục. `qc.status` chỉ ghi `Pass`, `Warn` hoặc `Fail` theo kết quả thật, `Fail` kèm `reason`.

## 4. Hai mươi cua

Mỗi cua có 3 dạng, giữ chung mắt, chân, kiểu mai và bảng màu. **Nhánh A và B phải khác dáng nhìn từ xa, không chỉ khác màu.** Trong một cột, hình đứng và hình ra đòn là cùng một con, cùng trang bị, chân ở cùng chỗ.

Không vẽ kèm đạn, tia, khói, vầng sáng, vệt chém, vòng tăng sức. Lõi phát sáng có mặt và viền rõ, không cháy trắng.

### Thường

| ID | Gốc | Nhánh A | Nhánh B | Tư thế ra đòn |
|---|---|---|---|---|
| `crab_spitter` Phun Nước | Xanh ngọc và san hô nhạt, bụng phình như túi nước, một vòi vỏ ốc ngắn trên mai | **Vòi Rồng**: vòi loe rộng như kèn, hai túi nước hai bên | **Cao Áp**: ống dài mảnh nhiều vòng siết, túi nước dẹt phía sau | Thân lùi, vòi chĩa tới, túi xẹp |
| `crab_miner` Đặt Mìn | Vàng đất và nâu, mai như mũ thợ mỏ có đèn san hô, càng dạng xẻng | **Bãi Mìn**: giỏ sau lưng xếp nhiều mìn vỏ sò nhỏ | **Mìn Phá Giáp**: ôm một quả mìn lớn có gai đồng | Càng đặt xuống đất trước mặt, thân cúi |
| `crab_drummer` Trống | Đỏ rượu và kem, mai căng thành mặt trống tròn, hai càng cầm dùi san hô | **Nhịp Dồn**: ba trống nhỏ xếp vòng cung | **Nhịp Nặng**: một trống lớn viền đồng, dùi to như chùy | Cả hai càng giáng xuống mặt trống |
| `crab_netter` Quăng Lưới | Xanh lá biển và dây thừng ngà, cuộn lưới vắt qua mai, càng móc | **Lưới Rộng**: khung vòng cung căng lưới như cánh quạt | **Lưới Gai**: lưới có móc xương, một càng móc dài | Càng vung ngang, tay không còn lưới |

### Hiếm

| ID | Gốc | Nhánh A | Nhánh B | Tư thế ra đòn |
|---|---|---|---|---|
| `crab_jeweler` Thợ Ngọc | Hồng san hô và ngà, mai mở như hộp trang sức có 3 viên ngọc, một mắt đeo kính lúp vỏ sò | **Kho Ngọc**: mai thành rương đầy ngọc lớn | **Thương Hội**: cân đĩa hai bên bằng vỏ sò, một dải khăn | Càng nâng một viên ngọc lên cao |
| `crab_boomer` Phi Càng | Cam cháy và xanh đen, càng phải là lưỡi cong tách rời được | **Càng Lượn**: hai lưỡi mỏng đối xứng như chong chóng | **Càng Nặng**: một lưỡi rìu cong dày | Khớp càng trống vì lưỡi đã bay đi |
| `crab_lava` Dung Nham | Đá đen và cam, mai nứt thành 3 khe lớn lộ dung nham, miệng núi lửa thấp | **Hồ Lửa**: miệng rộng thấp như chảo | **Phun Trào**: miệng cao hẹp như ống khói | Mai mở rộng, thân lún xuống |
| `crab_hunter` Thợ Săn | Xanh rừng và da nâu, mũ trùm rong biển, một mắt lớn ngắm, càng dạng nỏ xương | **Điểm Huyệt**: nỏ ba nhánh ngắn | **Kết Liễu**: nỏ dài một mũi xương lớn, thân nằm sát đất | Dây nỏ bật, thân giật lùi |
| `crab_coral` San Hô | Hồng, trắng ngà, vườn san hô nhỏ trên mai, càng tròn hiền | **Rạn Chắn**: san hô thành vòm hàng rào | **Hồi Tổ**: một nụ san hô lớn hình trái tim ở giữa | San hô xòe ra, càng nâng |
| `crab_bubble` Bọt | Tím nhạt và xanh trời, mai trong như thủy tinh biển, một vòng thổi bọt | **Bọt Chùm**: ba vòng thổi nhỏ | **Bọt Nén**: một bầu kính dày có đai đồng | Miệng vòng hướng tới, má phồng |
| `crab_urchin` Nhím | Tím than và đỏ mận, mai phủ gai dày ngắn, chỉ thấy mắt và càng nhỏ | **Bão Gai**: gai dài đều tỏa tròn | **Dồn Gai**: gai to chụm về phía trước như búp | Gai dựng hết, thân ép xuống |

### Sử thi

| ID | Gốc | Nhánh A | Nhánh B | Tư thế ra đòn |
|---|---|---|---|---|
| `crab_mirror` Gương | Bạc và xanh đen, mai ghép các mặt gương lớn, dáng cân đối lạnh | **Gương Đôi**: hai gương bầu dục dựng hai vai | **Gương Thật**: một gương tròn lớn khung vàng trước ngực | Gương nghiêng về trước, bắt một vệt sáng |
| `crab_brood` Chúa Đàn | Đỏ gạch và vàng mật, mai cao có 4 ổ tròn, mắt cua con ló ra | **Binh Đoàn**: nhiều ổ xếp như tổ ong, cờ vỏ sò nhỏ | **Cận Vệ**: một cổng lớn trên mai, giáp dày | Ổ mở, một càng chỉ về trước |
| `crab_whirl` Xoáy Nước | Xanh lục đậm và ngọc, mai xoắn ốc rõ, càng cong ôm vào | **Vực Xoáy**: vành ốc loe rộng nhiều vòng | **Hút Nát**: ốc hẹp sâu, viền răng | Hai càng kéo vào thân |
| `crab_prism` Lăng Kính | Trắng khói và tím lam, một khối lăng kính tam giác trên mai trong giá san hô | **Tán Xạ**: ba lăng kính nhỏ xòe quạt | **Hội Tụ**: chuỗi thấu kính thẳng hàng như ống nhòm | Lăng kính cúi về trước, thân ghì |
| `crab_hourglass` Đồng Hồ Cát | Vàng cát và gỗ tối, đồng hồ cát lớn đặt ngang mai trong khung vỏ sò | **Tua Nhanh**: hai bầu nhỏ, bánh răng vỏ ốc | **Ngưng Đọng**: một bầu lớn đóng tinh thể, cát lơ lửng | Đồng hồ lật nghiêng |
| `crab_ronin` Lãng Khách | Xám khói và đỏ son, mai như nón lá rộng, một càng là lưỡi kiếm xương dài | **Trảm Đàn**: hai lưỡi cong | **Nhất Kích**: một lưỡi rất dài còn trong vỏ, thân thu lại | Thân lao thấp về trước, lưỡi đã vung hết |

### Thần thoại

| ID | Gốc | Nhánh A | Nhánh B | Tư thế ra đòn |
|---|---|---|---|---|
| `crab_beacon` Hải Đăng | Ngà, xanh hải quân, vàng; tháp đèn vỏ ốc thấp trên mai, lồng đèn lớn. Tháp không cao quá nửa thân | **Đèn Bão**: lồng đèn có hai cửa đối nhau | **Tia Phán Xét**: một thấu kính lớn hướng tới, khung vàng | Lồng đèn mở nắp, thân neo chặt |
| `crab_leviathan` Long Vương | Ngọc bích và vàng, mai có vây rồng, sừng san hô, râu dài; vẫn rõ là cua | **Đại Hồng Thủy**: vây lớn cuộn như sóng | **Long Tức**: mõm rồng bằng giáp mai phía trước | Vây dựng, càng dang rộng |
| `crab_abyss` Vực Thẳm | Đen tím và xanh dạ quang, mai hở một khoang tròn tối có răng vỏ sò, mắt nhỏ. Phải thấy rõ trên nền tối | **Háu Ăn**: khoang miệng rộng, càng gắp lớn | **Hố Đen**: khoang nhỏ có 3 vành giáp vàng bao quanh | Khoang mở hết cỡ, càng kéo vào |

Ba con Thần thoại hơn ở bố cục và vật liệu, không được to hơn cua khác quá 15%.

## 5. Hai mươi địch

Một tư thế, nhìn sang phải, chân ở dáng dễ nhún. Kiểm ở cỡ 40-56 px: che màu đi vẫn phải phân biệt được. Cơ chế phải đọc được từ dáng.

| ID | Hình |
|---|---|
| `foe_glider` Cá Chuồn | Thân thuôn, hai vây cánh lớn dang ngang, bụng rời mặt đất. Vẫn đặt đáy ở y = 424, code tự nâng lên |
| `foe_burrower` Sùng Cát | Đầu xẻng, thân đốt, lưng dính mảng cát, chân đào ngắn khỏe |
| `foe_shielder` Bọ Nhiều Vỏ | Nhiều lớp vỏ chồng lên nhau như củ hành, đếm được lớp |
| `foe_inker` Bọ Phun Mực | Túi mực lớn trên lưng, vòi ngắn hướng lên, xanh đen và đỏ bầm |
| `foe_sponge` Bọ Bọt Biển | Khối xốp lỗ to, tròn vuông vụng về, màu vàng đất |
| `foe_thief` Bọ Trộm Ngọc | Gầy, chân dài, ôm bao vải có viên ngọc ló ra, khăn che mắt |
| `foe_leaper` Bọ Nhảy | Hai chân sau gấp rất to, thân nhỏ chúi tới |
| `foe_ghost` Sứa Ma | Mũ sứa bán trong, tua dày, hai mắt sáng; phần trong vẫn phải đủ đậm để thấy trên cát |
| `foe_totem` Ốc Cờ Lệnh | Ốc vác cột cờ vỏ sò, cờ trơn không ký hiệu |
| `foe_frostling` Bọ Sương | Lông băng, sừng băng ngắn, bụng đỏ bầm để không lẫn với Cua Băng |
| `foe_magma` Bọ Than | Cục than tròn, khe đỏ mảnh, khói không vẽ |
| `foe_hive` Ổ Bọ Di Động | Tổ lớn có chân, nhiều lỗ tròn, ấu trùng ló ra |
| `foe_phalanx` Bọ Kết Trận | Khiên trước mặt và gai ngắn, dáng vuông, đứng sát nhau đẹp |
| `foe_twin` Song Sinh | Một con, nửa mai có hoa văn khuyết để hai con ghép thành đôi khi lật gương |
| `foe_roller` Bọ Lăn | Cuộn gần thành bánh xe giáp, thấy mắt và chân thò ra |
| `foe_necro` Bọ Gọi Hồn | Áo choàng rong biển, gậy san hô khô, lồng đèn xanh lục. Không đầu lâu |
| `foe_anchor` Bọ Mỏ Neo | Mỏ neo gỉ lớn trên lưng, chân cắm chắc |
| `foe_parasite` Ký Sinh | Nhỏ, tròn, chân móc và giác hút |
| `foe_rusher` Bọ Cảm Tử | Đầu húc nhọn, vai căng, giáp nứt đỏ |
| `foe_colossus` Khổng Tượng | Cao lớn, giáp đá 4 mảng lớn tách bạch, đi chậm, trông như trùm nhỏ |

Cùng sheet `enemies_06`:

- `minion_crablet`: cua con phe mình, đỏ gạch và vàng mật như Chúa Đàn, nhìn sang phải, cầm khiên vỏ sò nhỏ.
- `minion_guardian`: cua cận vệ giáp dày, khiên lớn, cùng màu.
- `trap_mine`: mìn vỏ sò nhìn từ trên nghiêng, có một chấm đèn. Nằm sát đất.
- `trap_mine_heavy`: mìn lớn gai đồng, khác dáng rõ với mìn nhỏ.

## 6. Bốn trùm

Phải khác hẳn cua phe mình: gói cũ bị nhắc lỗi vì hai trùm giống cua ta. Dáng trùm **không được là một con cua**.

| ID | Hình |
|---|---|
| `boss_root_mother` Mẹ Rừng | Khối rễ đước đi bằng rễ, thân gỗ cong, tán lá thấp, một mắt hổ phách trong hốc cây, trai sò bám quanh |
| `boss_ghost_captain` Thuyền Trưởng Ma | Mũi tàu vỡ có chân nhện biển, buồm rách, đèn xanh ma ở mũi, bánh lái làm vai. Không xương người |
| `boss_magma_titan` Người Khổng Lồ Than | Khối đá vai rộng, tay dài chống đất, lõi cam giữa ngực sau các mảng giáp có thể vỡ |
| `boss_storm_king` Vua Bão | Cá đuối khổng lồ có giáp, cánh rộng, sừng chớp bạc, đuôi dài cuộn trong ô. Dáng cả khi bay lẫn khi đáp đều hợp |

## 7. Cảnh nền, vật trang trí, nền đường

**Cảnh nền** 1920×1080. Vùng giữa rộng ít nhất 85% ngang và 75% cao phải phẳng, yên, ít tương phản, vì code sẽ vẽ đường, cua và địch lên đó. Không vẽ sẵn đường, tổ, cổng, bệ, đá tảng, chữ, đường chân trời. Chi tiết chỉ ở viền.

| ID | Nội dung |
|---|---|
| `arena_mangrove` | Đất bùn khô và cỏ thấp, viền rễ đước, nước chè, lá súng, nắng lọt |
| `arena_wreck` | Cát xám đáy biển, viền sườn tàu gãy, xích, thùng, xanh đồng gỉ. Có thể vào từ mọi mép |
| `arena_volcano` | Nền tro và đá phẳng sáng vừa, dung nham chỉ ở viền |
| `arena_storm` | Cao nguyên đá phiến và cỏ rạp gió, viền vực và mây, vài vệt chớp xa |

Bốn mép ảnh đều có thể có đường đi vào, và tổ có thể nằm giữa sân, nên không đặt vật lớn chắn hẳn một mép.

**Vật trang trí:** cùng ánh sáng và góc nhìn với sprite, không bóng đổ.

- `rock_mangrove` gốc cây hóa đá, `rock_wreck` đống neo và đá bám hà, `rock_volcano` cụm bazan góc cạnh, `rock_storm` phiến đá xếp bị gió bào: bốn dáng khác nhau, không đổi màu một hình.
- `mangrove_root` vòm rễ thấp, `lotus_cluster` ba lá và một nụ, `ship_rib` khung sườn tàu, `obsidian_spire` tinh thể đen vát, `wind_totem` cột gỗ có chong chóng vỏ sò.
- `portal_gate`: vòng đá san hô đứng, **ở giữa trong suốt** để code vẽ xoáy. Dùng cho cả cửa vào và cửa ra.
- `lava_vent`: miệng phun thấp nhìn từ trên nghiêng, miệng tối, không vẽ lửa.
- `high_pad`: bệ đá tròn thấp, mặt trên phẳng và trống, đủ rộng cho một con cua đứng.

**Nền đường:** nhìn thẳng từ trên xuống, chỉ là chất liệu, không viền. `path_mud` bùn nén, `path_plank` ván tàu, `path_ash` tro nén, `path_slate` đá phiến. **Bốn mép phải khớp khi lặp**: gói cũ trượt đúng chỗ này. Kiểm bằng cách ghép 3×3, tính chênh lệch màu giữa hai mép đối diện. Trượt thì sửa mép bằng công cụ (lệch nửa ô rồi vá), không ghi Pass.

## 8. Mười sáu hiệu ứng

Mỗi hình là một thành phần để code phóng, xoay, mờ dần. Nền **trong suốt hoàn toàn**: gói cũ bị dính nền nhạt hình chữ nhật ở cả 16 ô. Viền ngoài 8 px của mỗi ô phải có alpha bằng 0.

| ID | Hình |
|---|---|
| `water_jet` | Tia nước ngang ngắn, đầu tòe |
| `bubble` | Một bong bóng lớn, viền rõ, ruột gần trong |
| `net_web` | Tấm lưới tròn bung, mắt lưới to |
| `fire_patch` | Vũng lửa dẹt nhìn từ trên nghiêng |
| `ember_burst` | Tàn lửa văng, tâm trống |
| `steam_puff` | Cụm hơi nước trắng xanh |
| `mark_sigil` | Dấu ngắm bốn móc quanh tâm trống, đỏ cam, không chữ |
| `boomerang_claw` | Lưỡi càng cong nhìn từ trên, xoay quanh tâm ô |
| `spike_burst` | Vòng gai bắn ra, tâm trống |
| `beam_core` | Đoạn tia ngang, mép trái và phải khớp nhau để nối dài |
| `whirlpool` | Xoáy nước dẹt, 3 cánh |
| `sand_clock` | Vòng cát cuộn quanh, tâm trống |
| `slash_dash` | Vệt chém dài mảnh nằm ngang |
| `tidal_wave` | Một cung sóng nhìn từ trên nghiêng, tiến sang phải |
| `void_orb` | Lõi tối có vành tím xanh rõ viền |
| `ink_splat` | Vết mực đặc, vài giọt lớn |

Kiểm trên nền cát sáng và nền tím than. Không viền trắng hay đen bẩn.

## 9. Phần code tự làm, không vẽ

Vòng tăng sức, tia nối, xoáy trong cổng, chấm đếm lớp vỏ, vỏ băng, nổ combo, vệt gió, mép triều, icon cổ vật, khung thẻ, sao, bóng đổ, thanh máu, chữ.

## 10. Vẽ lại ba ảnh của gói cũ

Giữ nguyên tên file, cỡ, lưới, thứ tự ô và ID.

| File | Lỗi | Yêu cầu |
|---|---|---|
| `sheets/units_crab_storm.png` | Dính nền khói vuông và ánh điện ở cả 6 ô | Cùng thiết kế: xanh chàm, bạc, lam điện, hai cột thu sét san hô. A ba nhánh thấp tỏa rộng, B một lõi điện giữa mai. Nền trong suốt, không tia điện |
| `sheets/fx.png` | Dính nền nhạt ở cả 16 ô | Thứ tự: `hit_slash`, `hit_blunt`, `muzzle_flash`, `smoke_puff`, `shell_shard`, `water_splash`, `foam_patch`, `caustic_soft`, `acid_splat`, `acid_mist`, `ice_shard`, `frost_burst`, `storm_cloud`, `eclipse_ring`, `eclipse_ribbon`, `molt_shell` |
| `sheets/units_crab_guard.png` | Nhánh A vẽ thành càng kẹp | Xanh ngọc và ngà. Gốc: một càng khiên vỏ sò. **A: hai phiến khiên ghép thành quạt liền mảnh, không có càng kẹp.** B: mỏ đục nhọn. Sáu ô phải cùng một con |

## 11. Mẫu câu lệnh cho một sheet cua

```text
Production-ready transparent RGBA sprite sheet, not a poster or concept collage.
Exact layout: 3 columns x 2 rows, 1536x1024, each cell 512x512, no visible grid.
Original stylized 3D-rendered crab for a 2D tower defense, same family as the attached reference.
Column 0 = base, column 1 = branch A, column 2 = branch B.
Row 0 = idle, row 1 = attack impact pose of the SAME crab directly above it.
Base: [appearance]. Branch A: [appearance, silhouette difference]. Branch B: [appearance, silhouette difference].
Attack pose: [pose]. Same anatomy, gear, scale, camera and foot position within each column.
Top-down three-quarter view, near orthographic, crab faces southeast.
Matte-satin bevelled shell with raised round studs, shallow around the face and weapon.
Every cell: body centered on x=256, feet on y=424, at least 32px empty margin.
Fully transparent background. No text, ground, cast shadow, glow, smoke, projectile or particles.
Readable at 80px tall. Large shapes, restrained detail, key light from upper left.
```

Địch, trùm, vật trang trí: đổi số ô, mỗi ô một ID đúng thứ tự, địch và trùm nhìn sang phải. Không viết tên ID vào ảnh.

## 12. Thứ tự làm

| Đợt | Ảnh | Lượt |
|---|---|---|
| 1 | 4 cua Thường, ba ảnh vẽ lại | 1-7 |
| 2 | 7 cua Hiếm | 8-14 |
| 3 | enemies_03 tới 06, fx_02 | 15-19 |
| 4 | 6 cua Sử thi, 3 cua Thần thoại | 20-28 |
| 5 | bosses_02, 4 cảnh nền | 29-33 |
| 6 | props_03, props_04, path_tiles_02 | 34-36 |

Giao ZIP sau **mỗi đợt**, kèm manifest của đúng những gì đã có. Không chờ đủ mới giao: game có hình thay thế cho phần còn thiếu. Sheet đầu tiên phải so với ảnh đính kèm; lệch phong cách thì sửa ngay trước khi làm tiếp.

Hết lượt giữa chừng: giao phần đã xong và danh sách còn lại theo ID. Không tính hình thay thế là đã xong.

## 13. Kiểm trước khi giao

Kiểm bằng công cụ với từng ảnh, từng ô:

1. Đúng cỡ, giải mã được, có kênh alpha thật (trừ cảnh nền và nền đường).
2. Đúng số ô, đúng thứ tự, không ô nào chạm hay lấn ô khác.
3. Viền ngoài của ô trong suốt hoàn toàn, không có nền mờ sót lại.
4. Hai tư thế của một dạng là cùng một con, chân lệch không quá 6 px.
5. Nhánh A và B phân biệt được khi thu còn 72 px và chuyển sang đen trắng.
6. Trùm và địch không bị nhầm là cua phe mình.
7. Nền đường khớp mép khi ghép 3×3.
8. Mọi rect nằm trong ảnh, mọi alias trỏ đúng, không trùng ID.

Ô nào trượt thì ghi `Fail` kèm lý do và đề xuất sửa đúng ô đó, không giấu, không vẽ lại cả sheet nếu không cần. Không tự nhận đã thử trong game.

ZIP gồm:

```text
assets/td/manifest.additions.json
assets/td/sheets/...
assets/td/scenes/...
delivery/INVENTORY.csv        ID, file, rect, trạng thái
delivery/GENERATION-LOG.csv   lượt, công cụ, ngày, câu lệnh, kết quả
delivery/QC-REPORT.md
delivery/preview_units.png    60 dạng cua cùng tỉ lệ
delivery/preview_foes.png     địch ở 48 px và trùm ở 120 px
delivery/preview_fx.png       trên nền sáng và nền tối
```

Không ghi đường dẫn máy cá nhân, tên người dùng hay email vào bất kỳ file nào.

Câu trả lời cuối ngắn gọn: link ZIP, số ảnh và số vùng hình đã đạt, ô nào còn lỗi, còn thiếu ID nào, đã dùng bao nhiêu lượt.
