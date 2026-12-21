# PROMPT CHỰC TIẾP CHO CLAUDE — CRAB TD: WEB GAME PVE HOÀN CHỈNH

Bạn là người triển khai game trong repo này. Hãy đọc, build, chạy, kiểm thử và bàn giao sản phẩm chơi được. Đây là yêu cầu thực thi, không phải yêu cầu viết proposal, GDD mới hoặc scaffold. Không dừng sau màn đầu, không giao một demo rồi gọi là hoàn chỉnh. Nếu bị giới hạn phiên, lưu CHECKPOINT.md ghi chính xác việc đã làm/chưa làm và tiếp tục từ đó ở phiên sau. Không tuyên bố đã chạy test, playtest, tạo audio hoặc nhận asset nếu chưa làm thật.

## 1. Sản phẩm cần giao và thứ tự ưu tiên

Làm một tower defense 2D độc lập chạy trên web, hình sprite stylized 3D chất lượng cao, tên nội bộ **Crab TD: Molt & Defend**. Tên phát hành chưa chốt. Người chơi sưu tầm cua, mang 5 loại vào trận, đặt cua cạnh đường, nâng cấp và chọn một trong hai nhánh lột xác. Cua đứng tại vị trí đã đặt, tự đánh; địch đi theo đường đến tổ. Không điều quân chạy vòng, không xếp chồng, không dung hợp, không combo bắt buộc đứng cạnh nhau. Trọng tâm chiến thuật: hình học map, vai trò đội hình, thứ tự chi tiền, chọn nhánh đúng wave và sử dụng một công cụ cứu nguy chung đúng lúc.

**Chỉ PvE.** Phạm vi phát hành: 20 màn campaign có thiết kế riêng; 20 biến thể Veteran có thể mở sau campaign; 8 thử thách có luật riêng; Endless có luật và giới hạn rõ; lobby, đội hình, triệu hồi, collection, tiến trình, hướng dẫn, save/export/import, cài đặt, âm thanh, accessibility, animation/VFX hoàn chỉnh. Không PvP, online backend, chat, account, trading, marketplace, battle pass, quảng cáo, thanh toán hoặc real-money gacha. Không Three.js, WebGL bắt buộc, model 3D hay camera xoay. Không mở rộng scope thay vì hoàn thiện các màn.

Ưu tiên: (1) chơi được và hiểu được, (2) quyết định chiến thuật có ý nghĩa, (3) 20 màn công bằng, (4) phản hồi hình/âm thanh, (5) nội dung chơi lại. Gacha là động lực sưu tầm cách chơi, không phải khóa tiến độ. Toàn campaign phải qua được bằng bốn cua Common miễn phí ở chỉ số chuẩn.

## 2. Bắt đầu từ repo có sẵn

Repo hiện là prototype công thành một trục, TypeScript + Vite + Canvas 2D, HTML/CSS UI, có Vitest, bot balance, Playwright và asset loader. Đọc README.md, package.json, src/sim, src/data, src/meta, src/render, src/audio, tests và scripts trước khi sửa. Giữ phần có ích: seeded RNG, transaction, pause, loader, save/export, log cục bộ, test infrastructure. **Viết lại domain chiến đấu thành path-based TD**; không kéo luật hai căn cứ, đánh chặn tuyến hoặc cap 24 mỗi phe từ game cũ sang.

Đọc AGENTS.md nếu có. Không xóa hoặc ghi đè tài liệu/asset gốc ngoài việc cần thiết. Lưu archive của config cũ nếu thay toàn bộ. Dùng save namespace mới `crab_td_v1`; không diễn giải save công thành cũ như save TD. Khi phát hiện save cũ, báo có bản cũ và cho tiếp tục game mới; giữ dữ liệu cũ nguyên vẹn. Không tự deploy. Không tự cập nhật dependency hàng loạt; dùng bản cài tương thích, khóa lockfile và giải quyết lỗi thực tế.

Tách data/simulation/meta/presentation. Không để hit damage phụ thuộc animation, DOM, PNG, draw order hay FPS. Canvas 2D render world; DOM quản lý HUD, menu và accessibility. Có thể thêm thư viện nhỏ khi có lợi ích rõ, ghi lý do và license; không cần React hoặc engine lớn chỉ để đổi stack.

## 3. Giao kèo asset — sao chép nguyên sang prompt GPT

Contract version `crab_td_assets_v2_budget`. Root runtime `public/assets/td/`; URL `/assets/td/`. Manifest `public/assets/td/manifest.json`. ID lowercase snake_case, case-sensitive. Đây là hợp đồng **sheet-first** thay toàn bộ yêu cầu gen ảnh rời/4 hướng/4 walk frame của bản cũ. Gameplay vẫn đủ 8 loại cua, 24 form và 20 màn; tiết kiệm bằng nguồn ảnh và animation runtime, không cắt nội dung chiến thuật.

**Ngân sách: 21 ảnh nguồn cần gen, dự kiến 21 lượt generation chính**, không phải 366 lượt. Số credit thực phụ thuộc công cụ, resolution và lượt sửa, không bảo đảm 1 lượt = 1 credit. Không gen riêng portrait, icon, từng walk frame hoặc từng pose. Giữ source sheets nguyên bản, runtime đọc `rect` trong manifest; không bắt buộc cắt ra hàng trăm PNG. Mục tiêu hoàn tất trong ngân sách chính; nếu có sheet lỗi, ghi rõ vùng lỗi và ưu tiên sửa sheet đó, không tự regen cả pack. Sau 21 lượt chính chỉ lập danh sách sửa cần thiết, không tự gen bổ sung vô hạn.

| Ảnh nguồn / path | Lưới và kích thước đầu ra | Nội dung |
|---|---|---|
| `sheets/units_<unit>.png` ×8 | 3 cột ×2 hàng,1536×1024, mỗi ô512×512 | Hàng0: base_idle,a_idle,b_idle; hàng1: base_impact,a_impact,b_impact |
| `sheets/enemies_01.png`, `enemies_02.png` | 3×2,1536×1024, ô512 | 10 enemy,1 pose mỗi loại;2 ô cuối sheet02 để trống alpha |
| `sheets/bosses.png` | 2×2,1024×1024, ô512 | 4 boss,1 idle mỗi boss |
| `scenes/arena_{reef,dunes,frost,abyss}.png`, `lobby_cove.png`, `summon_shrine.png` | 6 ảnh riêng,1920×1080 opaque | Scene cần độ phân giải riêng, không nhét6 cảnh vào một sheet nhỏ |
| `sheets/props_01.png`, `props_02.png` | 3×2,1536×1024, ô512 | 12 props |
| `sheets/path_tiles.png` | 2×2,1024×1024, ô512 opaque | 4 material tile, mỗi ô repeat riêng |
| `sheets/fx.png` | 4×4,1024×1024, ô256 RGBA | 16 texture FX hữu cơ;8 FX hình học do Claude vẽ procedural |

Unit ID thứ tự cố định: `crab_brawler`, `crab_guard`, `crab_artillery`, `crab_hexer`, `crab_frost`, `crab_sand`, `crab_storm`, `crab_eclipse`. Mỗi unit có form `<unit>_base`, `<unit>_a`, `<unit>_b`; 24 form. Level0–2 dùng base; level3–5 dùng A/B; level5 thêm overlay procedural. Mỗi form **2 pose gen: idle và impact**; windup/recover là transform runtime, không yêu cầu PNG windup. Unit nhìn3/4 từ trên, thân hướng đông nam; attack aiming dùng muzzle/projectile, không xoay nguyên sprite lộn ngược. Ô512 có pivot local [0.5,0.828125], baseline424, tâm thân256, lề32. Giữa hai pose giữ anatomy, equipment, camera, scale; nhánh A/B khác cấu trúc rõ.

Enemy thứ tự row-major qua2 sheet: `foe_scout`, `foe_swarm`, `foe_runner`, `foe_shellback`, `foe_carrier`, `foe_medic`, `foe_regenerator`, `foe_splitter`, `foe_warder`, `foe_elite`. Một pose3/4 bên hông nhìn sang phải mỗi loại, thiết kế đủ đối xứng để mirror ngang. Không chữ hoặc huy hiệu bất đối xứng cần đọc. Runtime mirror trái/phải theo tangent x; đoạn dọc giữ hướng trước đó và dùng bước/bob, không giả có4 hướng. Đây là chủ ý trình bày 2.5D tiết kiệm, chuyển động vẫn theo path2D đúng. Pivot/baseline ô512 như unit, không cần256px bản riêng.

Boss thứ tự row-major: `boss_reef_warden`, `boss_dune_crusher`, `boss_frost_matron`, `boss_abyss_regent`. Một idle nhìn phải mỗi boss, ô512, pivot như unit. Windup/impact dùng lean,squash,body lift,ring và encounter timer, không cần48 ảnh boss. Có thể dùng source parts crop nếu an toàn, không bắt buộc gen part mới. Chết bằng dissolve/shards procedural.

Props row-major: `nest`, `spawn_gate`, `rock_reef`, `rock_dunes`, `rock_frost`, `rock_abyss`, `coral_cluster`, `palm`, `driftwood`, `shell_pile`, `ice_cluster`, `ruin_pillar`. Tiles row-major: `path_sand`, `path_stone`, `path_snow`, `path_basalt`.

FX16 row-major: `hit_slash`, `hit_blunt`, `muzzle_flash`, `smoke_puff`, `shell_shard`, `water_splash`, `foam_patch`, `caustic_soft`, `acid_splat`, `acid_mist`, `ice_shard`, `frost_burst`, `storm_cloud`, `eclipse_ring`, `eclipse_ribbon`, `molt_shell`. FX procedural8: `slow_ring`, `armor_break`, `lightning_branch`, `upgrade_ring`, `coin_glint`, `star_burst`, `boss_warning`, `horn_wave`. Giữ logical ID cho cả24 để effect config dùng thống nhất; `source: procedural` không có file giả.

24 portrait dùng alias/crop từ cùng rect idle, không gen hoặc bắt buộc xuất24PNG. 4 world card crop từ4 arena, không gen thêm. 12 item icon `sand_coin,coral_pearl,summon_ticket,branch_a,branch_b,star,shell_horn,heart,encyclopedia,upgrade,sell,lock` do Claude làm SVG/Canvas/vector đồng bộ palette, không gọi imagegen. Claude cũng vẽ UI frame, rarity badge, đường đi, shadows, status UI. Không baked chữ, HUD, nền caro giả, bóng lớn hoặc attached VFX vào sprites.

Manifest v2 dùng logical image entries tham chiếu **sheet + rect**, không loader theo file riêng:
```json
{
  "schemaVersion": 2,
  "contract": "crab_td_assets_v2_budget",
  "sources": {
    "units_crab_artillery": {"path":"sheets/units_crab_artillery.png","width":1536,"height":1024}
  },
  "assets": {
    "crab_artillery_a_idle": {
      "kind":"unit","source":"units_crab_artillery","rect":[512,0,512,512],
      "pivot":[0.5,0.828125],"form":"crab_artillery_a","pose":"idle","facing":"se",
      "anchors":{"muzzle":[0.7,0.4],"body":[0.5,0.56]}
    },
    "crab_artillery_a_portrait": {
      "kind":"portrait","alias":"crab_artillery_a_idle","cropNormalized":[0.12,0.08,0.76,0.76]
    },
    "fx_slow_ring":{"kind":"fx","source":"procedural","generator":"slow_ring"}
  }
}
```
Rect theo pixel ảnh source cuối đã kiểm, pivot/anchor theo local rect, portrait crop chuẩn hóa trong rect gốc. Không resize/crop sheet làm sai tọa độ; nếu tool xuất size khác, fit/pad về aspect đích và đo lại rect thực, không kéo méo nhân vật hoặc bịa rect. Mỗi cell độc lập, không chạm ô bên cạnh, không divider/chữ. Không dùng một sheet quá dày làm sprite bé; cap6 creature/cell-sheet và16 FX. Nếu vài ô lỗi, dùng fallback có nhãn cho đúng ID đó rồi ghi repair list, không phát sinh yêu cầu hoàn thiện từng hướng/frame đã bỏ.

Claude load mỗi source1 lần, drawImage sourceRect vào dest; cache theo vùng/family và không copy entire atlas mỗi frame. Sprites không lấy hitbox/range từ alpha bounds. Nền arena không vẽ sẵn path,pad,tower,foe,nest/HUD; gameplay path do map data dựng. Missing source/rect/alias invalid có fallback, không treo loading. Asset pack21 ảnh nguồn =94 sprite/tile/FX cells hữu dụng +6 scene =100 artwork regions; portrait/worldcard là derived aliases, procedural UI/FX không tính thành ảnh gen. Tổng số này không phải chỉ tiêu đủ để bỏ QC: phải kiểm từng region và sự nhất quán pose/form. Audio do Claude làm thật bằng WebAudio/synth/sequencer hoặc asset licensed, không yêu cầu công cụ ảnh tạo audio.

## 4. Hệ tọa độ, camera, placement, controls

World gameplay 1000×600 đơn vị, x sang phải, y xuống dưới. Render góc nhìn từ trên nghiêng nhẹ như bàn diorama 2D, nhưng tọa độ path/range là Euclidean trong world, **không scale trục y giả rồi vẫn dùng hitbox chưa đổi**. Camera cố định, auto-fit toàn map; thêm margin cho thân cua và props. Mobile landscape là bố cục ưu tiên, portrait vẫn chơi được bằng fit và HUD gọn; không ép xoay bằng overlay khóa màn. Không pan/zoom bắt buộc. Có zoom inspect tùy chọn nhưng fit-map luôn một chạm và không crop tổ/spawn.

Đường rộng 44 world units; range center-to-center; footprint tower radius 22, khoảng cách tâm tối thiểu 48. Tower không đặt vào path (distance tới segment >= pathHalfWidth+footprint+4), nước ngoài đảo, spawn/nest exclusion radius 45, prop blocker hoặc ngoài bounds [35,965]×[35,565]. Grid snap 10, validity hiển thị ngay xanh/đỏ, không trừ tiền khi invalid. Không dùng collision vật lý cho quái; cùng đi đường được, render giãn ngang 0/±6 theo seeded spawnIndex, giữ trật tự progress, tránh che hoàn toàn bằng spacing của wave. Boss không dẫm chung một tâm với đàn add: delay spawn/offset hình trong giới hạn corridor. Không đổi số lượng địch chỉ vì chúng chồng hình.

Click/tap card → ghost tower + range → chọn chỗ → xác nhận đặt; mobile có nút xác nhận/hủy rõ, không đặt nhầm khi đang kéo camera/UI. Desktop có quick-place tùy chọn và Shift để giữ unit; Esc hủy, phím 1–5 chọn cua, Space bắt đầu wave/chọn còi theo context rõ, không một phím làm hai việc cùng lúc. Chạm tower mở panel nâng/nhánh/bán/target. Target options First/Strong/Last/Close, mặc định First; chỉ hiện mô tả ngắn. Nút >=44 CSS px, không dựa hover. Click UI không xuyên canvas. Không cho pause lách cooldown hoặc double spend.

## 5. Combat xác định, có thể test

Simulation fixed 30 Hz; render rAF interpolate. Seeded RNG riêng cho gacha/encounter/cosmetic để đổi FX không đổi combat. Địch lưu routeId, segmentIndex, distanceAlongPath, hp, armor, status, alive. Facing trái/phải lấy dấu tangent x có hysteresis; đoạn dọc giữ facing trước đó. Sprite một pose dùng bob/bước theo distance traveled, không cần direction frames. Simulation không phụ thuộc cách trình bày này. Target First là khoảng đường còn lại tới tổ ít nhất, không phải distance Euclidean. Strong là max currentHP, tie bằng progress rồi entityId; các mode khác cũng có tie-break deterministic. Shared suffix của nhiều route phải cho remaining-distance đúng, không nhầm quái ở route dài.

Attack: acquire → windup → launch/impact → recover. Tower có attackId; hit chỉ một lần/target/attack, splash query tại điểm impact; projectile snapshot damage khi launch, upgrade sau đó không đổi đạn cũ. Projectile homing bị target chết: tìm mục tiêu mới trong bán kính 60 của vị trí target cuối, không có thì nổ vô hại; không bay vòng mãi. Shell lob non-homing chạm điểm đã khóa sau travelTime, có thể hụt runner; UI nói rõ. Piercing chọn intersection theo thứ tự đường đạn, mỗi con trúng tối đa một lần. Chain không lặp cùng mục tiêu và không nhảy ngoài radius. Crit RNG không dùng trong v1; damage ổn định dễ cân bằng.

Armor giảm theo phần trăm: `damageAfterArmor = raw*(1-effectiveArmor)`, floor effectiveArmor=0, ceiling=0.65. Flat penetration trừ điểm phần trăm trước phép nhân; armorBreak debuff lấy mạnh nhất, không cộng dồn. Damage không round mỗi substep; HP float, UI round hiển thị. DOT áp armor lúc tick theo quy tắc thống nhất; mặc định acid DOT bỏ qua 50% armor hiện có, không hoàn toàn true damage. Slow lấy mạnh nhất, refresh duration, không cộng nhân; creep thường không thấp hơn 45% tốc độ gốc, boss không thấp hơn 75%. Boss stun immunity, slow vẫn áp đã giảm; không dùng hard immunity bí mật với tower. Regen/heal chỉ heal còn sống; death mark trước reward/split, không hồi sinh. Children spawn không nhận reward lặp của parent.

Tower không có HP và không bị phá hủy trong v1: giảm micro và tránh mất cả khoản đầu tư bất ngờ. Boss có thể tạo vùng nhiễu làm giảm tốc đánh tạm thời nhưng luôn telegraph, có giới hạn và không khóa toàn sân. Không mất tiền vì tower chưa đánh trúng. Không spawn enemy ngoài lịch trừ children/add đã khai trong encounter data.

Win khi mọi wave đã spawn xong, không còn địch/child/add, boss chết nếu có, nestHP>0. Lose ngay khi nestHP<=0; ngừng simulation resolve và chỉ phát thưởng/loss một lần. Không thắng nếu wave queue còn. Enemy lọt trừ leakDamage theo loại, không theo HP còn lại. Không tiền kill mặc định: mỗi wave có khoản lương công khai, chặn snowball. Reward tiền wave trả khi wave hoàn tất một lần. Cho phép gọi wave tiếp sớm sau khi wave hiện tại spawn hết nhưng vẫn còn quái; tối đa 2 wave active. Thưởng gọi sớm = min(20, floor(remainingWaitSeconds*2)), chỉ một lần/wave; wave đang còn quái không tự tạo thời gian chờ vô hạn để farm.

## 6. Tiền trong trận và đường nâng cấp

Tài nguyên trận **Xu Cát**, reset từng ván. Không có interest, không nâng ví, không đặt farm trong bản đầu: ngân sách và nhánh đủ tạo lựa chọn. Đầu trận theo bảng stage; không tạo tiền theo thời gian để người chơi đứng chờ. Lương mỗi wave tính từ `incomeTier` dưới; hiện tổng tiền hiện có và thưởng wave sắp tới. Giữa wave tự đếm ngược 8s sau clear, có nút bắt đầu sớm; tutorial đợi người chơi. Pause dừng countdown. Bán nhận floor(70% tổng đã chi trên tower), UI báo chính xác; không reset free ability thông qua bán/gọi lại. Max 18 tower/player, mỗi unit tối đa 4 bản, Eclipse tối đa 1; squad tối đa 5 ID khác nhau, cho phép ít hơn. Tutorial đầu dùng 2 slot rồi mở thêm; từ màn 4 đủ 5 slot, không bán slot bằng meta currency.

Level tower: L0 đặt, L1, L2, rồi chọn A hoặc B khi mua L3, L4, L5. Chọn nhánh khóa phần còn lại trong trận; có xác nhận ngắn trên mobile lần đầu, preview cả hai form, DPS đơn mục tiêu và role; không chỉ hiện số damage dễ hiểu lầm splash. Không tốn tài nguyên meta để chọn nhánh, không cần gacha riêng form A/B. Lột xác giữ vị trí, targeting; 0.65s animation, chỉ gián đoạn 0.25s, không miễn phí reset attack. Bán rồi đặt lại mất refund bình thường nên đổi nhánh là quyết định có giá.

Chỉ số bảng là seed balance, phải đo rồi chỉnh có báo cáo; không được gọi là đã cân bằng do bảng đẹp. Công thức mặc định trước nhánh: L1 damage×1.35, period×0.95, range+5; L2 damage×1.8, period×0.9, range+10 so với L0 (không nhân dồn). Sau chọn nhánh dùng **giá trị tuyệt đối L3** dưới, L4 damage×1.4, L5 damage×1.95 so với L3, period×0.95/0.9, range+5/+10; thông số effect chỉ tăng khi khai riêng, không nhân slow hoặc chain-count theo damage. Mỗi nhánh A/B có bảng 6 level được expand trong data, không tính công thức mơ hồ trong render.

| Unit / rarity | L0 cost; L1/L2/L3/L4/L5 cost | L0 damage / period / range | Quy tắc L0 |
|---|---|---|---|
| Brawler Common | 100;80/150/260/430/700 | 14 /0.70s /88 | kẹp một mục tiêu, impact tức thì |
| Guard Common | 130;90/170/290/470/760 | 10 /1.00s /100 | quét tối đa 3 trong cone 65°, slow15% 0.7s |
| Artillery Common | 170;120/210/350/560/900 | 30 /1.70s /155 | shell radius28, max6; bay0.35–0.65s |
| Hexer Common | 150;110/190/320/520/840 | 9 /1.10s /130 | acid DOT 4/s trong3s, cùng tower refresh không stack |
| Frost Rare | 160;110/200/340/550/880 | 11 /1.10s /125 | slow25% 1.2s, một mục tiêu |
| Sand Rare | 140;100/180/310/500/810 | 18 /0.95s /145 | đạn thẳng pierce2, mục tiêu sau nhận60% |
| Storm Epic | 210;140/240/400/650/1040 | 20 /1.40s /135 | chain3 tổng, bounce70, phụ60% |
| Eclipse Mythic | 280;180/300/500/810/1300 | 42 /2.00s /145 | magic sphere radius24 max4; không ulti riêng |

| Unit | A: L3 tuyệt đối và identity | B: L3 tuyệt đối và identity |
|---|---|---|
| Brawler | **Càng Quét**: 35/0.65/105, cone85° tối đa5, phụ70% | **Càng Nghiền**: 95/1.00/100, single, pen35 điểm % |
| Guard | **Vọng Thành**: 22/0.90/120, cone80° max5, slow35% 1.2s | **Phá Giáp**: 40/0.85/115, single, armorBreak25 điểm % 2s |
| Artillery | **Pháo Chùm**: 82/1.80/175, radius48 max10, phụ80% | **Đại Bác**: 145/1.90/205, single + splash radius18 max3 phụ25%, pen20 |
| Hexer | **Đầm Độc**: 20/1.30/150, radius35 max6, DOT10/s 3s | **Ăn Mòn**: 30/1.00/150, DOT20/s 4s, armorBreak15 điểm % 3s |
| Frost | **Băng Hà**: 25/1.30/150, radius38 max6 slow40% 1.5s | **Mũi Băng**: 68/0.90/165 single, +25% damage nếu đã slowed, không tự nhân lặp |
| Sand | **Bão Kim**: 30/0.70/165, pierce5 phụ70% | **Kính Sa Mạc**: 105/1.15/220, single, pen25 |
| Storm | **Giông Tố**: 50/1.35/155 chain6, bounce85 phụ65% | **Lôi Kích**: 125/1.60/180 single, mỗi phát3 +50% damage; không stun |
| Eclipse | **Nhật Diệm**: 92/1.85/170 radius42 max8 phụ80% | **Nguyệt Thực**: 130/2.00/190 single, đánh cùng target liên tiếp +8%/hit cap32%, reset khi đổi target |

DOT khác tower cùng ID: lấy mạnh nhất, refresh duration theo instance đó, không spam 4 Hexer để nhân DOT vượt thiết kế; hit damage vẫn riêng. L4/L5 Hexer tăng DOT theo cùng damage multiplier. Tier ngang giá cần có ưu/nhược thực tế; Mythic không được vừa range dài nhất vừa splash mạnh nhất vừa rẻ nhất. Nếu bot cho thấy một nhánh luôn hơn trong mọi map, sửa data và giải thích, không thêm immunity để ép dùng nhánh yếu.

## 7. Công cụ cứu nguy duy nhất: Còi Sóng

Một nút chung, mở ở màn3 sau khi người chơi đã quen đặt/nâng. Chọn nút → chạm điểm trên path; sóng vòng radius90, 80 damage, slow30% 2s (boss dùng cap slow), cooldown45s simulation. Đầu ván ready sau15s; mỗi màn tối đa3 lần, hiển thị cooldown và lượt. Nếu invalid, chưa ready, pause hoặc không có địch trong vùng thì không tiêu lượt; preview radius trước confirm. Không knockback hoặc kéo quái xuyên route. Không gây tiền kill. Damage cố định mọi account, không meta upgrade; không bắt buộc để thắng tutorial. Đây là cơ hội cứu một cụm lọt, không thay toàn bộ defense. VFX 0.15s nạp, 0.35s vòng sóng, splash kết thúc0.7s; địch boss vẫn thấy telegraph.

## 8. Enemy seed và counter đọc bằng hình

HP trong bảng nhân stageHp và waveHp; speed giữ ổn định theo loại, không tự tăng toàn bộ late game. Mọi địch theo path trên đất; không flying/hidden/element immunity v1. Khi giới thiệu mới có card mini 1 câu, preview wave hiển thị icon/count/armor. Có encyclopedia giải thích counter sau lần gặp đầu.

| Code / ID | HP / speed / armor / leak | Cơ chế và counter |
|---|---|---|
| S scout | 45/42/0/1 | lính chuẩn, đọc tuyến và range |
| W swarm | 18/47/0/1 | đông yếu, cần area/pierce |
| R runner | 38/78/0/1 | nhanh, yếu, slow và coverage |
| H shellback | 180/30/0.40/3 | giáp lớn; pen/acid/sustained fire |
| C carrier | 135/34/0.10/2 | chết thả2 W, child HP dùng stageHp, không nhân waveHp thêm lần2 |
| M medic | 100/36/0/2 | heal quanh65, 5% maxHP mỗi2s, max4 target, không tự heal, không boss; ưu tiên Strong/coverage |
| G regenerator | 150/40/0.10/2 | sau2s không nhận damage, hồi4% maxHP/s; DOT giữ áp lực |
| P splitter | 110/45/0/2 | ở50%HP tách2 R nhỏ (0.5×HP runner), parent mất, split đúng1 lần; reward không nhân |
| D warder | 220/32/0.20/3 | mỗi6s báo0.6s rồi +15 điểm % armor cho max4 creep quanh70 trong2s; không boss, không stack |
| E elite | 420/39/0.25/4 | không skill mới, bài kiểm tra dps và coverage |

Tối đa 150 creep alive. Không dùng cap projectile làm mất damage: mọi projectile gameplay được resolve đầy đủ; chỉ particle cosmetic có cap riêng. Dùng pooling và spatial index để giữ chi phí CPU ổn định. Nếu alive cap150 chạm, giữ spawn queue, không drop enemy hoặc tiền; báo debug và cân lại wave để lịch không lệch dài. Target count splash/chain như bảng giúp CPU. Damage numbers pool, gộp nhanh theo target; tắt được, không hiện 150 thanh HP mặc định. Thanh HP khi bị hit, selected hoặc boss.

## 9. Map data: 20 layout thật, 4 vùng

Tất cả coordinate world x,y. Mỗi route là polyline; dùng bevel/rounded corner render nằm trong corridor đã tính, simulation dùng cùng path đã sample. Hai route có suffix chung từ điểm nối trở đi, báo lối vào bằng hai icon màu + shape. Entry0/entry1 chia nhóm alternating theo spawnIndex trừ encounter ghi lane; không ngẫu nhiên tung route để bot khó tái lập. Không cần build maze. Props blocker không được khóa mọi vị trí tốt. Validate mỗi map có ít nhất14 vị trí hợp lệ phân bố đầu/giữa/cuối, và ít nhất2 vị trí đặt Artillery phủ corner. Các coordinates sau là seed cần playtest coverage; sửa nếu có blind spot bất công.

| # / mapId / tên | Route0; Route1 nếu có | Điểm chiến thuật |
|---|---|---|
|1 reef_01 Bãi Vỏ Sò| (30,160)>(300,160)>(300,410)>(950,410) | hai đoạn song song, hướng dẫn range |
|2 reef_02 Khúc Cua San Hô| (30,120)>(730,120)>(730,300)>(240,300)>(240,490)>(950,490) | corner overlap |
|3 reef_03 Vịnh Hai Nhịp| (30,160)>(450,160)>(450,440)>(950,440) | runner và còi |
|4 reef_04 Lưng Sóng| (30,110)>(800,110)>(800,280)>(180,280)>(180,480)>(950,480) | chọn nhánh trước wave armor |
|5 reef_05 Cổng Cai Ngục| (30,100)>(650,100)>(650,250)>(300,250)>(300,470)>(950,470) | boss1, chống tham nâng |
|6 dunes_01 Đụn Cát| (30,170)>(760,170)>(760,430)>(950,430) | đường dài, ít double coverage |
|7 dunes_02 Mạch Ngọc| (30,100)>(400,100)>(400,300)>(700,300)>(700,500)>(950,500) | DOT và regen |
|8 dunes_03 Gọng Kìm| (30,130)>(500,130)>(500,300)>(950,300); (30,470)>(500,470)>(500,300)>(950,300) | 2 lối đầu tiên, suffix chung |
|9 dunes_04 Ốc Đảo| (30,90)>(820,90)>(820,250)>(200,250)>(200,460)>(950,460) | medic giữa đàn giáp |
|10 dunes_05 Hàm Nghiền| (30,120)>(720,120)>(720,320)>(280,320)>(280,500)>(950,500) | boss2 và adds |
|11 frost_01 Bờ Băng| (30,150)>(850,150)>(850,450)>(950,450) | coverage yếu, chọn range |
|12 frost_02 Dòng Tan| (30,100)>(350,100)>(350,280)>(700,280)>(700,480)>(950,480) | splitter giới thiệu |
|13 frost_03 Hai Nhánh Suối| (30,120)>(420,120)>(420,300)>(780,300)>(780,480)>(950,480); (30,480)>(420,480)>(420,300)>(780,300)>(780,480)>(950,480) | chia tiền hai entry |
|14 frost_04 Hồ Gương| (30,100)>(820,100)>(820,300)>(180,300)>(180,500)>(950,500) | nhiều mục tiêu biến đổi |
|15 frost_05 Mẫu Hậu Băng| (30,130)>(690,130)>(690,320)>(280,320)>(280,490)>(950,490) | boss3, chống nhiễu |
|16 abyss_01 Cửa Vực| (30,130)>(430,130)>(430,460)>(950,460) | warder và armor windows |
|17 abyss_02 Thành Chìm| (30,100)>(800,100)>(800,270)>(240,270)>(240,480)>(950,480) | nền tảng trận dài |
|18 abyss_03 Giao Lộ| (30,100)>(500,100)>(500,300)>(790,300)>(790,490)>(950,490); (30,500)>(500,500)>(500,300)>(790,300)>(790,490)>(950,490) | áp lực lệch hai cửa |
|19 abyss_04 Đường Vua| (30,80)>(850,80)>(850,250)>(180,250)>(180,490)>(950,490) | tổng ôn, không gimmick mới |
|20 abyss_05 Ngai Thủy Triều| (30,100)>(430,100)>(430,300)>(750,300)>(750,490)>(950,490); (30,500)>(430,500)>(430,300)>(750,300)>(750,490)>(950,490) | boss cuối, hai cửa nhưng không micro |

Mỗi vùng có palette, props, ambience, đường và nhạc riêng; 5 map chung bộ art nhưng layout, phân phối wave và composition khác. Chỉ visual môi trường, không tidal rule đổi đường hoặc freeze tower bất ngờ. Không đặt props tiền cảnh che unit/path. Preview từ data thật, không vẽ thumbnail sai layout.

## 10. Lịch 20 màn: grammar có thể expand, không tự bịa wave trong UI

Campaign khoảng3–7 phút/màn, màn1 90–150s, boss 6–8 phút khi chơi chủ động; tổng hành trình20 màn khoảng2–3h lần đầu tính retry/menu. Không ép chờ để đủ thời lượng; nếu clear quá nhanh bằng nhiều chiến thuật tốt thì chấp nhận. Không đặt HP wall hàng triệu chỉ để kéo giờ.

Mỗi token là **một wave**. Viết compiler deterministic expand token → SpawnEvent array; lưu kết quả để inspect. Grammar `recipe@tier`, tier1–6; không phải meta level. Recipe enemy baseHP nhân `stageHp*(1+0.12*(tier-1))`. Count/spacing theo bảng; integer round như ghi. Các nhóm trong recipe nối nhau, pause1.5s giữa nhóm, nhóm có enemy đơn cách0.7s trừ bảng. Wave tiếp bắt đầu sau clear+8s, hoặc gọi sớm theo phần5. Không đặt mọi wave vào một absolute timeline vì người mới có thể chuẩn bị lâu.

| Recipe | Spawn groups theo thứ tự |
|---|---|
|A nhập môn| S×(4+2t), spacing0.85 |
|B bầy đàn| W×(10+4t), spacing0.30 |
|C chạy nhanh| S×(3+t) spacing0.7; R×(4+2t) spacing0.55 |
|D giáp| H×(2+t) spacing1.4; S×(4+2t) spacing0.6 |
|E hỗn hợp| S×(4+t); W×(8+3t) spacing0.3; H×(1+t) spacing1.4 |
|F tổ con| C×(2+t) spacing1.2; W×(6+2t) spacing0.35 |
|G cứu viện| H×(1+t) spacing1.2; M×ceil(t/2) spacing1.5; S×(5+2t) |
|H tái sinh| G×(2+t) spacing1.2; R×(4+t) spacing0.55 |
|I tách đàn| P×(3+t) spacing1.1; S×(5+t) |
|J hộ vệ| D×(1+floor(t/2)) spacing1.5; H×(2+t) spacing1.2; W×(8+2t) spacing0.35 |
|K tinh nhuệ| E×(1+floor(t/2)) spacing1.8; M×1; R×(5+t) spacing0.5 |
|L tổng hợp| H×(2+t) spacing1.0; P×(2+t); M×1; W×(10+2t) spacing0.3 |

Tham số t=tier của token. P children không được tính số wave-spawn ban đầu, nhưng tính alive và clear. Lương wave = `incomeBase + 12*waveIndex + 8*t`, waveIndex bắt đầu0. Boss wave lương vẫn trả cuối wave, không cho vay trước khi boss chết. Stage grant không trả trong trận. IncomeBase theo stage dưới là seed quan trọng để bot kiểm, không giữ bằng mọi giá.

|Màn|Xu đầu / incomeBase / HP tổ / stageHp|Chuỗi wave đầy đủ theo thứ tự|Mục tiêu và phần thưởng mở khóa|
|1|300/55/20/0.85|A@1,A@1,B@1,C@1,A@2,B@2|đặt/nâng L1; sẵn Brawler, cấp Artillery trước wave3; first-clear Guard +2 vé|
|2|340/60/20/0.90|A@1,B@1,C@1,B@2,D@1,E@1,C@2,E@2|nâng một con hay đặt thêm; +2 vé|
|3|360/65/20/0.95|A@2,C@1,B@2,C@2,D@1,E@2,C@3,E@2|mở Còi Sóng trước wave4; +2 vé|
|4|420/70/20/1.00|A@2,B@2,D@1,C@2,D@2,E@2,B@3,D@2,E@3,E@3|mở L3 chọn nhánh trước wave3, cấp Hexer trước trận; +3 vé|
|5|450/75/20/1.00|A@2,C@2,D@2,B@3,E@2,D@3,C@3,E@3,E@3,BOSS1|boss đầu; +4 vé, mở vùng2|
|6|450/75/20/1.05|A@2,C@2,F@1,D@2,B@3,F@2,E@3,C@3,F@3,E@3|carrier, +2 vé|
|7|470/80/20/1.10|A@2,H@1,C@2,D@2,H@2,F@2,B@3,H@3,E@3,E@3|regen; +2 vé|
|8|500/85/20/1.10|A@2,C@2,B@2,D@2,F@2,C@3,E@3,B@3,H@2,E@3,C@3,E@4|hai entry; +3 vé|
|9|500/85/20/1.15|A@2,G@1,D@2,C@3,G@2,F@2,E@3,H@3,G@3,B@4,E@4,G@3|medic; +3 vé|
|10|540/90/20/1.20|A@3,D@2,F@2,G@2,C@3,E@3,H@3,B@4,G@3,E@4,D@4,BOSS2|+4 vé, Frost cố định, vùng3|
|11|540/90/20/1.20|A@3,C@3,D@3,H@2,B@3,F@3,G@3,C@4,E@4,H@4,E@4,C@4|range/coverage; +2 vé|
|12|560/95/20/1.25|A@3,I@1,B@3,D@3,I@2,H@3,G@3,C@4,I@3,E@4,F@4,I@4|splitter; +2 vé|
|13|580/95/20/1.25|A@3,C@3,F@3,G@3,I@2,B@4,D@4,H@3,C@4,I@4,G@4,E@4,E@4,C@4|hai nhánh, +3 vé|
|14|600/100/20/1.30|A@3,I@2,H@3,D@3,G@3,B@4,I@3,C@4,F@4,G@4,H@4,E@4,I@4,L@3|đổi target mode; +3 vé|
|15|620/100/20/1.30|A@3,D@3,I@3,H@3,G@3,C@4,B@4,F@4,I@4,E@4,G@4,L@3,L@4,BOSS3|+4 vé, Storm cố định, vùng4|
|16|620/105/20/1.35|A@3,J@1,D@3,C@4,J@2,I@3,G@4,B@4,H@4,J@3,E@4,L@4,J@4,E@4|warder; +2 vé|
|17|650/105/20/1.40|A@3,K@1,J@2,I@3,G@3,B@4,K@2,D@4,H@4,F@4,J@4,K@3,L@4,E@5,L@4,K@4|elite; +3 vé|
|18|680/110/20/1.40|A@3,C@4,G@3,I@3,J@3,B@4,K@2,H@4,D@4,L@4,C@5,J@4,K@3,I@5,L@4,E@5|hai entry, +3 vé|
|19|700/110/20/1.45|A@4,D@4,H@4,G@4,I@4,B@5,J@3,K@3,F@5,C@5,L@4,J@4,K@4,I@5,L@5,E@5|tổng ôn, +4 vé|
|20|740/115/20/1.45|A@4,C@4,D@4,G@4,I@4,J@3,B@5,K@3,H@5,L@4,F@5,J@4,K@4,I@5,L@5,E@5,L@5,BOSS4|kết thúc campaign; +6 vé, Eclipse cố định, mở Veteran toàn bộ|

Màn1 không boss/nhánh/còi/gacha trước trận. Tutorial cấp Artillery và mở nút khi đang pause nhẹ giữa wave; không thay stats trong lúc projectile đã bay. Màn4 dạy nhánh bằng preview B sắp đối phó H, nhưng A cũng thắng nếu bố trí hợp lý. L4 mở từ màn6, L5 mở từ màn11; UI nói điều kiện, gold không tiêu vào level chưa mở. Common four có sẵn đầy đủ trước màn4, không phụ thuộc roll.

## 11. Bốn boss có encounter script cụ thể

Boss không bắn chết tower. Boss HP dưới **không nhân stageHp/waveHp lần nữa**. Spawn boss ở entry0 sau groups mở đầu; add theo schedule relative bossSpawn, tối đa số lần chỉ định. Boss phase thresholds đánh dấu một lần, không phát lặp khi heal/hit cùng tick. Armor windows và nhiễu đều có icon thời gian. Boss tiếp tục đi, không đứng invulnerable để ép chờ.

1. **Reef Warden**, HP4200, speed18, armor20%, leak20. BOSS1: S×8 rồi boss, sau spawn+12s/+24s W×10. Ở65%HP giơ càng0.9s rồi armor+20 điểm % trong4s, chỉ1 lần. Ở30%HP gọi R×6 một lần. Không miễn damage; người chơi giữ còi cho adds. Teach boss bar/telegraph, không yêu cầu bán tower.
2. **Dune Crusher**, HP10000, speed17, armor30%, leak20. BOSS2: H×4 rồi boss; +15s/+30s C×3, +45s R×8. Ở70% và35%HP: báo vòng cát1s, ảnh hưởng max3 tower gần boss trong radius100, giảm attack speed25% trong3s; không stack, không liên tục. Phân tán một phần hỏa lực hoặc range dài có lợi, không bắt di chuyển.
3. **Frost Matron**, HP18000, speed16, armor20%, leak20. BOSS3: G×4 rồi boss; +14s/+28s/+42s P×3. Ở60% và25%HP: cắm cột băng **visual trên đường** báo1s rồi tạo aura giúp adds trong70 nhận20% less damage3s; boss không nhận shield đó. Không khóa projectile. Dùng slow/area dọn splitter và single-target đánh boss.
4. **Abyss Regent**, HP30000, speed15, armor25%, leak20. BOSS4: H×4 entry0 + R×6 entry1, rồi boss entry0. +15/+30/+45/+60s: alternating E×1+W×8 hoặc M×1+R×6 ở entry1. Phase70%: armor+15 điểm %4s sau1s telegraph; phase40%: radius100 giảm attack speed20%3s max4 tower; phase15%: armor về0, speed×1.20, không thêm attack mới; có cue rõ cho đợt cuối. Không gọi lại boss trước. Ending ngắn có skip, hiện đội thắng, thống kê, mở chơi lại.

Boss HP phải cân bằng với budget và thời gian trong coverage map: nếu full Common đúng chiến thuật không giết được trước leak, chỉnh HP/speed/budget/route, không cộng hidden damage cho bot. Retry thẳng về build phase, giữ loadout và targeting preset, không auto đặt lại tốn tiền; nút Replay Layout là tùy chọn có preview giá và validate mọi placement.

## 12. Meta progression, gacha, không ép cày

Không tăng chỉ số tower theo account level trong campaign Standard. Unit mastery là cosmetic/encyclopedia, không +HP/+damage lén. Level trong trận reset, hai nhánh đều sẵn khi campaign mở mốc chung. Người chơi thua cần hiểu vấn đề là lựa chọn, không bị hướng sang roll Mythic.

Hai tài nguyên ngoài trận: Vé Gọi và Ngọc San Hô; Xu Cát chỉ trong trận. First-clear pearls =40+10*stageId; vé theo bảng. Replay Standard thắng +12 pearls cố định, thua +0; không farm vé vô hạn bằng bỏ trận. Mỗi lần nhận sao mới: +10 pearls, chỉ1 lần/star/stage/mode. Một lần thắng đủ nhận first-clear dù chỉ1 sao. Sao: 1 thắng; 2 còn >=15/20HP; 3 còn20/20HP. Không điều kiện thời gian hoặc cấm còi cho sao, không khóa next stage bằng3 sao. Unlock stage tiếp ngay khi thắng trước đó.

Banner cố định 8 loại: Brawler20%, Guard20%, Artillery20%, Hexer20%, Frost9%, Sand7%, Storm3%, Eclipse1%=100. Tất cả kết quả công khai, xem collection cả khi chưa có. One pull=1 vé, hoặc100 pearls chỉ khi user chủ động chọn; không tự tiêu pearls khi hết vé. Ten pull hỗ trợ nút skip, resolve/lưu cả transaction trước reveal, không refund bằng reload. Duplicate chuyển thành shard **theo unit**: Common5/Rare10/Epic20/Mythic40; dùng shards cho màu cosmetic của chính unit, không cộng sức mạnh. Không để duplicate tệ hoàn toàn: thêm +10 pearls mỗi duplicate, UI nói rõ.

Pity: 20 pull không Rare+ thì pull tiếp bảo đảm Rare+ (Frost45%, Sand35%, Storm15%, Eclipse5% trong pool pity); 80 pull không Mythic thì pull tiếp Eclipse. Pull trả thưởng bậc cao reset counters tương ứng; Mythic reset cả hai. Fixed grants Frost/Storm/Eclipse không reset pity và duplicate grant đổi cosmetic shard bình thường. Bộ đếm bắt đầu0, kiểm >=threshold trước roll kế, test off-by-one. Không banner hết hạn/FOMO/event dependency để hoàn thành collection.

Sand có đường mua chắc chắn sau clear8 giá300 pearls; Frost sau10 free; Storm sau15 free; Eclipse sau20 free. Bốn Common có từ tutorial/campaign. Vì vậy ai không may gacha vẫn có nội dung. Có nút thử unit chưa sở hữu ở sandbox riêng không thưởng, wave nhỏ và chỉ số chuẩn, không dùng thử trong campaign để gian lận. Không có nhiệm vụ đăng nhập bắt buộc, energy/stamina, phí retry. 6 achievement một lần: thắng1/5/10/15/20, thử cả2 nhánh của4Common, mỗi cái+2 vé; không đếm retry/pause như hoàn thành.

## 13. Chơi lại có mục tiêu

**Veteran** mở sau clear20: cùng20 layout và wave composition, stageHp×1.30, initialCash×0.95 làm tròn xuống10, tổ10HP; không tăng speed và không thêm enemy mới. First-clear mỗi màn Veteran +60 pearls +1vé, sao2>=8HP/3=10HP; có badge riêng và hint rõ. Có thể sửa multiplier qua balance report để tránh stat wall; không tuyên bố khác20 màn mới.

**8 Challenges**, unlock theo mốc; chỉ số tower chuẩn, không yêu cầu unit Rare+. Mỗi challenge first clear+80 pearls+1vé, replay+12. Dùng enemy/route từ campaign nhưng viết schedule riêng và validate:
- C1 sau4, map2: chỉ8 tower, squadCommon4, 8 waves A2/B2/C2/D1/E2/B3/D2/E3.
- C2 sau5, map4: chỉ L0–L2, budget đầu700 incomeBase120, 8 waves A2/B2/D2/C2/E2/B3/D2/E3; không có lệnh mua branch.
- C3 sau8, map8: 2 entry alternating wave, 10 waves C2/B2/D2/F2/C3/E3/B3/D3/F3/E3, đầu550 income90.
- C4 sau10, map9: fixed squad Brawler/Artillery/Hexer/Guard, 10 waves G2/D2/H2/G3/F3/E3/H3/G3/B4/E4, đầu550 income95.
- C5 sau12, map12: splitter gauntlet I2/B3/I3/C3/I3/D3/I4/F4/I4/E4, đầu600 income105.
- C6 sau15, map15: boss3 training, 8 waves A3/D3/I3/G3/B4/E4/L3/BOSS3, bossHP14000, đầu750 income150.
- C7 sau18, map18: không còi, 12 waves C3/G3/I3/J2/B4/K2/D4/H4/L4/J3/K3/E4, đầu700 income110.
- C8 sau20, map19: Common4 only, 12 waves D4/H4/G4/I4/J3/B5/K3/L4/J4/K4/E5/BOSS4; bossHP22000, adds chỉ2 vòng, đầu900 income150.
`A2` trong challenge tương đương `A@2`; stageHp theo màn gốc, boss HP override tuyệt đối. Không phát stage first-clear reward khi clear challenge. Thử thách không phải điều kiện mở nội dung chính.

**Endless** mở sau10, dùng map9 một đường, đầu600 incomeBase100, tổ20. Cycle 6 wave recipes A/B/C/D/E/F trước wave12, sau đó cycle H/G/I/J/K/L; tier=min(6,1+floor((wave-1)/6)); HP multiplier=1+0.06*(wave-1) đến30, sau30 nhân thêm1.035^(wave-30). Wave10/20/30 thêm boss1/2/3 với HP tương ứng campaign×(1+0.02*wave); wave40 boss4. Sau40 lặp boss4 mỗi10, tăngHP×1.25 mỗi lần. Max60 waves có ending Expedition Complete, tránh vô hạn không đo được; tên UI Endless Expedition giải thích giới hạn. Boss add disabled ở Endless, wave creep vẫn theo recipe. Reward khi kết thúc/thua = min(150,5*clearedWaves) pearls, chỉ một lần/run; quit có reward đến wave đã clear với confirm, không farm reload. Không vé. Leaderboard local bestWave + seed + squad, không giả online ranking. Không tiếp tục trận bằng sửa local clock.

## 14. UX hoàn chỉnh và save

Save mới vào cold-open màn1, không gacha/lobby bắt đọc trước; first click hợp lệ kích hoạt audio. Hướng dẫn tối đa5 bước: đặt Brawler, xem range, gọi wave, nâng L1, thử Pháo; mỗi bước có skip và không khóa tiến độ nếu người chơi đã làm. Không đưa nhánh vào tutorial1. Có replay tutorial trong settings.

Lobby có CTA Chơi tiếp, 4 world panels×5 nodes, sao/boss/reward preview. Đội hình cho chọn5, xem role, cost, range và 2 nhánh; không cần bấm qua5 popup để hiểu. Collection filter owned/role/rarity, summon, challenges, Endless, settings, achievements. Giữ từ vựng VN nhất quán; có thể làm English dictionary nhưng Vietnamese phải hoàn chỉnh, font hỗ trợ dấu. Không chữ baked trong art. Loadout được snapshot lúc vào trận; không đổi squad giữa wave bằng sửa menu.

HUD: HP, Xu, wave i/N, preview next wave, speed1×/2×, pause, còi,5cards, selected tower panel. Preview ít nhất2 wave tiếp, icon enemy mới và mô tả. Giá/đủ tiền/placement cap/branch lock phân biệt bằng icon + text, không chỉ màu. Nhánh preview cho biết tổng tiền còn cần đến L5, loại damage, AOE/pen/slow; không fake DPS như tính 10 target lúc một boss. Có stat view single-target và max-area ghi điều kiện.

Win screen: sao, reward tách first-clear/replay/new-star, lượt leak, damage theo tower/branch, boss time, next stage/retry/đội hình. Lose screen chỉ1–2 gợi ý dựa log thật: wave nào leak, loại nào, thiếu anti-armor hay coverage, có unspentCash không; không phán thiếu Mythic. Một nút retry trong1s. Pause/resume/quit; restart confirm khi trận đã bắt đầu. Tab hidden tự pause, focus lại không tự unpause; không sim hàng phút sau sleep.

Save versioned validate schema, unknown IDs bỏ có log, balances nonnegative bounded, migration qua từng version, giữ backup trước migrate. localStorage lỗi quota/private mode báo chế độ save tạm và cho export. Export JSON có version/checksum kiểm lỗi tình cờ (không quảng cáo chống cheat); import validate và preview stage/currency/collection trước replace, backup hiện có. Claim/pull/star/achievement commit atomic trong một mutation, lưu trước reveal. Pending result receipt id chặn double reward. Save giữa trận: checkpoint **chỉ build phase sau wave clear**, gồm seed, map/mode, towers/level/branch/target, cash, nestHP, nextWave, còi cooldown/lượt; không serialize projectile giữa combat. Resume quay về checkpoint có badge, không nhận reward wave lặp. Retry không cộng meta currency từ checkpoint. Test refresh trước/sau claim/gacha và checkpoint nhiều lần.

## 15. Art runtime, animation, VFX và âm thanh

Art direction: cua chiến binh biển fantasy sáng, khối lớn bevel/studded, dễ thương có cá tính nhưng có lực; không dark fantasy Diablo áp lên cả game. Stud nổi tỷ lệ nhất quán, giảm relief ở mắt/rune/muzzle, không ô vuông lõm làm mặc định. Palette vùng Reef turquoise/coral/sand; Dunes amber/terracotta; Frost icy cyan/navy; Abyss indigo/bioluminescent teal/gold. Ground/path thấp contrast hơn unit; enemy có silhouette/movement riêng, không chỉ recolor cua ally. Water làm viền diorama, không che đường.

Canvas2D layers: static terrain cache → underwater caustics → water ripples/foam → path/ground decals → shadows → depth-sort entities/props theo footY → projectiles/FX sau/trước đúng thứ tự → health/selection overlays. Water shimmer dùng texture tile+mask, offset UV bằng draw clipping/alpha hoặc sampled distortion nhẹ, phản quang lấp lánh thưa; không gọi shader Three.js hoặc screenshot nước thành nước động. Cải thiện bằng offscreen cache và animated strips; không getImageData từng pixel toàn màn mỗi frame. Nước chỉ trang trí, không thay hitbox. Bóng mềm dưới chân tách layer, ngày/đêm chỉ palette không mất contrast.

Idle body bob1–2px + claw breathing, hai pose idle/impact trên sheet theo sim event; windup và recover tạo bằng transform runtime, recoil4–8px, squash<=6%; không rung nguyên sprite như giấy ở mọi đòn. Windup 0.12–0.28s tùy role, impact cue trùng damage; animation không làm mất shot nếu speed2×. Mỗi unit/form có animation profile, muzzle anchor riêng; nhánhA/B khác silhouette và projectile. Enemy dùng một sprite/loại trên sheet, bước/bob theo distance traveled; mirror ngang theo tangent x có hysteresis, đoạn dọc giữ facing. Không xoay nguyên sprite90° hoặc đòi walk frame/hướng gen thêm. Đây là thẩm mỹ2.5D, không tuyên bố có walk4hướng. Có thể tạo leg wiggle từ crop/transform nếu không phá anatomy. Boss windup có timing từ encounter data, chết0.8–1.2s dissolve không chặn kết quả quá lâu. Molt: vỏ bong0.15s → shell shatter0.3s → form mới rõ0.65s, ring không che neighboring units.

VFX ngôn ngữ thống nhất: physical warm-white slash, armor break amber fractured shield, acid lime/purple, frost cyan angular, storm blue-white branch, eclipse violet/gold. Status icon+duration, không overlay màu làm lẫn foe. Mỗi effect gồm anticipation, travel/body, impact, decay, max lifetime và low-quality substitute. Splash damage radius có thể bật debug, effect không gợi vùng lớn hơn hit area. Pháo shell arc+trail+muzzle smoke+impact ring; acid decal/mist thấp; frost shards chớp ngắn; chain lightning spline/jagged lines xuất phát hit target đúng; Eclipse ribbon+ring tâm trong không blackscreen. Không dùng full-screen white flash cho mỗi hit. Boss warning dùng HUD ribbon ngắn và path ring; luôn nằm trên skill FX. Crit không có trong gameplay nên không vẽ chữ CRIT ngẫu nhiên.

Budget default Medium: max450 particles,120 transient decals,40 floating text, max12 high-priority impact FX; overflow bỏ cosmetic chứ không bỏ projectile/hit. Low:150 particles, tắt distortion/zoom/shadow blur, water2–4fps cache; High:900 particles có adaptive downgrade. Dynamic quality đo frame average5s, chỉ giảm sau sustained load, không đổi simulation. Camera shake max2 CSSpx và0.12s, chỉ boss/horn, reduced-motion tắt hoàn toàn. No repeated hitstop làm chậm sim; impact accent bằng visual/sound.

**Audio là deliverable thật.** Không đợi GPT gen ảnh xuất WAV. Tạo sound engine bằng Web Audio, soundfont/synth tự tạo hoặc asset có license rõ lưu local. Không hotlink Spotify/YouTube, không copy nhạc game tham chiếu. Có ít nhất 24 SFX cues: ui_hover,ui_click,ui_back,ui_error,place,select,upgrade,molt_start,molt_finish,sell,coin,wave_start,wave_clear,leak,horn,boss_warning,boss_phase,boss_death,victory,defeat,summon_charge,summon_reveal_common,summon_reveal_rare,summon_reveal_mythic; thêm8 family attack cues brawler/guard/artillery/hexer/frost/sand/storm/eclipse và status/impact cues nếu cần. Có thể runtime synth thay file, nhưng phải phát nghe được và có config, không để TODO.

Nhạc: lobby theme60–90s;4 biome combat loops60–90s; boss loop60s; victory/defeat stingers3–6s. Tự sáng tác procedural/sequenced qua WebAudio nếu không có composer tool: melody/harmony/bass/percussion thật theo pattern nhiều ô nhịp, loop có variation, không một nốt lặp hoặc random beep. Sample/synth cùng tonal palette biển fantasy; Reef marimba/pluck nhẹ, Dunes hand percussion+low strings synth, Frost glass bell/pad, Abyss low pulse+airy motif, boss thêm nhịp. Export WAV/OGG nếu có renderer/encoder thật; nếu runtime sequencer thì bàn giao composition data và render path, ghi đúng bản chất. Preview từng track trong audio gallery. Khi x2 **nhạc không pitch gấp đôi**, SFX scheduling không dồn burst; combat voice limit16, cùng attackfamily tối đa3/100ms, distance priority và pitch variance±3%, không clip bus. UI nổi hơn ambience, boss cue duck music khoảng3dB/0.4s, master limiter. Master/music/SFX/ambience sliders, mute persist, defaults vừa phải, không tự phát trước user gesture, pause tab hidden suspend audio; context resumed không replay hàng đợi cũ. Chơi mute vẫn đủ telegraph. Audio failure không crash game.

## 16. Balance có bằng chứng, không hứa suông

Làm headless simulation và bot biết vị trí hợp lệ, remainingPath, wave preview, budget, branch roles. Ít nhất4 policy: chủ động cân bằng; spam một unit không nâng; chỉ nâng một tower; random hợp lệ. Bot không nhận hidden stats, free cash, damage multiplier hoặc cập nhật vị trí theo tương lai. Dùng seed0–39 cho từng stage/policy; tách unlock grants và no-gacha Common-only run. Report winrate, remainingHP, duration, unspentCash, branch pick, damage/coin, leak enemy, horn usage; include config hash và command thật.

Mục tiêu seed để cân: Common4 chiến thuật chủ động >=95% màn1–5, >=85% màn6–15, >=75% màn16–20; chỉ một policy thắng không chứng minh mọi đội hợp lý thắng. Random/spam có thể thắng đầu nhưng giảm rõ ở vùng sau; không cố ép0% spam bằng immunity. Ít nhất2 phương án thắng cho mỗi boss (area+boss DPS hoặc DOT/pen+slow); thử từng nhánhCommon ít nhất3 map phù hợp, ít nhất2 loadout optional thay thế Common không tự động vượt mọi bài. Làm ablation không còi để xác định có stage bị lệ thuộc còi hay không. Không nhận số bot như chứng cứ game cuốn.

Balance worksheet cho20 màn: route lengths/timeToNest theo enemy, cumulative availableCash, expected cheapest feasible defense, boss effectiveHP vs typical exposure DPS, density max, reward budgets. Rà xem người chơi có thể mua branch trước bài cần branch không. Trước khi giảm HP toàn game, xác định có lỗi target/projectile/armor/tooltip. Chỉnh bằng data, ghi bảng trước/sau và lý do. Không dồn mọi thay đổi vào global enemyHP×0.1 cho xanh test.

Playtest thực với3–5 người nếu có người dùng hỗ trợ; không tự bịa. Khi chưa làm, để mục rõ chưa playtest và kèm protocol10 phút: có tự đặt được, đọc range, nhận ra fork, hiểu thất bại, chọn nhánh vì lý do, muốn thử lại không. Export log local ẩn danh gồm placement/upgrade/branch/sell/horn/leak/result/retry/pull, timestamp tương đối, stage/seed; không gửi telemetry bên ngoài.

## 17. Test và nghiệm thu bắt buộc

Unit/integration tests quan trọng: path progress và corner; First trên2route; placement segment-distance, overlap, props, bounds; giao dịch đặt/nâng/bán atomic, invalid không trừ; khóa nhánh/level; attack exactly-once; target chết/reacquire; splash/chain/pierce limits; armor/pen/break order; DOT refresh/expiry; slow cap boss; regen chết không heal; split/children exactly-once; boss thresholds/add caps; horn invalid không mất; earlywave bonus đúng1lần; pause/x2 deterministic; wave queue/clear/lose/win cùng tick; all20 schedule expand không unknownID; gacha sum/pity boundaries/duplicate; claim sao/firstclear/import/save checkpoint không double reward. Test độc lập có expected số, không snapshot tự xác nhận output implementation.

Browser E2E: freshsave→màn1→nhậnPháo→thắng→lobby→summon→equip→màn4 chọnA/B ở2tower→sell→boss1→retry loss→resume checkpoint→claim→campaign20 bằng thao tác/bot driver dùng API input công khai→ending→challenge→Endless→settings/export/import. Cho phép accelerated time test riêng nhưng ít nhất chơi màn1/boss1 ở1× thật để nhìn/âm thanh. Không sửa save để giả campaign có thể thắng. Test audio interaction/mute/tab hidden, asset missing/manifest invalid, portrait và landscape, keyboard-only flows, touch placement, quit/retry x2. Test360×640,640×360,1280×720,1920×1080; safe-area, resize giữa trận. Không uncaught errors hoặc console warnings do code mình.

Perf trên môi trường đo thật ghi browser/hardware/viewport/quality: 18tower+150creep+maxFX trong3 phút, mục tiêu desktop60fps/low-mobile30fps. Nếu không có mobile thật chỉ ghi emulation, không tuyên bố device benchmark. Theo dõi heap sau10 retry/lobby cycles; không leak RAF/listeners/audio voices/textures. Không preload tất cả source sheets và scene vào RAM cho màn1; reuse ảnh nguồn giữa form/portrait và không nhân bản decoded bitmap cho từng cell. Initial interactive mục tiêu<=8MB compressed, cả firstscene<=15MB, cache/load theo vùng; pack đủ dùng có thể lớn hơn nhưng tải dần. Không biến toàn spritesheets base64 thành main JS. Nếu không đạt, báo số đo và bottleneck thay vì đặt nhãn optimized.

## 18. Trình tự triển khai và bàn giao

1. Audit repo, tạo data/schema TD và unit tests combat, map1 playable placeholder. Giữ npm run dev/build/test chạy xuyên quá trình.
2. Hoàn thiện vertical slice: tutorial,2branchCommon, enemyS/W/R/H, map1–5, boss1, save, âm thanh thật và1 bộ VFX đẹp. Đây là mốc nội bộ, chưa phải bàn giao cuối.
3. Expand đủ24form gameplay,10enemy,4boss,20map/waves; viết validator/balancebot, chạy và chỉnh economy.
4. Lobby/meta/gacha/pity/migration/checkpoints; Veteran/challenges/Endless. Tạo gallery tích hợp assets/VFX/audio.
5. Gắn asset đúng manifest khi có; art vắng dùng fallback có thông báo. Không dừng code chờ art; nhưng final report phải phân biệt release-art đủ và functional build còn placeholder.
6. Polish animation/water/music/feedback/accessibility; test end-to-end, perf, package build cuối.

Scripts cần có và hoạt động: `npm run dev`, `build`, `preview`, `test`, `validate:data`, `balance`, `e2e`, `assets:check`. Có gallery `/gallery.html` gồm form/pose, facing enemy, biome composition, VFX trên nền sáng/tối, audio cue list có play/stop và lỗi manifest. Đừng hardcode dữ liệu gallery khác runtime. Các command mới chọn tool phù hợp stack, không chỉ thêm script không có implementation.

Bàn giao source + lockfile + production dist build thật + README mới + BALANCE-REPORT.md + QA-REPORT.md + ASSET-STATUS.md + CHANGELOG.md + license inventory. README hướng dẫn local và static hosting basePath/subpath, offline scope sau tải (nếu có service worker phải version/cache rõ; không cần PWA để đạt yêu cầu). Không tự publish. QA ghi pass/fail/not-run và bằng chứng file screenshot/log, không dùng checklist tick hết mặc định. Liệt kê mọi fallback/thiếu art/audio/mode chưa hoàn thiện; không gọi completed khi20màn chưa kiểm.

Khi trả lời cuối: nói game đã chạy được gì, command kiểm đã chạy và kết quả, đường dẫn build, hạn chế còn thật. Không quay lại viết proposal. Nếu có blocker môi trường, hoàn thành mọi phần độc lập trước, ghi lỗi cụ thể và hành động cần thiết. Mục tiêu là một web game PvE có đầu-cuối và có lý do chơi lại, không phải bản công thành cũ đổi tên.

## 19. Tài liệu tham khảo và giới hạn bằng chứng

Học cấu trúc lựa chọn và readability, không copy asset/IP. Các nguồn tham khảo đã đọc khi soạn prompt: [Battle Cats — PONOS](https://www.ponos.jp/en/games/thebattlecats/), [Bloons TD 6 — Ninja Kiwi](https://store.steampowered.com/app/960090/Bloons_TD_6/), [TDS Farm — official wiki](https://tds.wiki/w/Farm), [Garden Tower Defense — Roblox](https://www.roblox.com/games/108533757090220/Garden-Tower-Defense), [TDX dual upgrade paths — community guide](https://www.bloxed.gg/games/tower-defense-x). Đây là nguồn cảm hứng; toàn bộ stats, wave, rewards, branch và encounter trong prompt này là đề xuất thiết kế mới, chưa được chạy balance hoặc playtest. Claude phải triển khai, đo và điều chỉnh như phần16 trước khi tuyên bố game đã cân bằng. Không dùng số CCU hoặc độ hot của game tham khảo như bằng chứng thiết kế này sẽ thành công.

Asset pack theo contract v2_budget:21 ảnh nguồn, không366PNG. Giữ8 loại cua/24form,20map,4boss,10enemy; animation chủ yếu runtime và portrait/UI derive. Validator phải kiểm21 source,94 cell hữu dụng,6scene,rect bounds,alias không loop,procedural generator có implementation. Không test file idle/windup/walk_<frame> cũ đã bỏ. Không dùng fallback tạm để báo pack release đã đủ.
