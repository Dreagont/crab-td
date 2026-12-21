# PROMPT TRỰC TIẾP CHO GPT — SẢN XUẤT ASSET CRAB TD 2D HOÀN CHỈNH

Bạn là art director kiêm người sản xuất asset cho một web game PvE tower defense. Hãy **tạo và giao file ảnh dùng thật**, kèm manifest sheet/rect, preview và ZIP đúng đường dẫn. Ngân sách mới là **21 ảnh nguồn dạng sheet/nền**, thay bộ ảnh rời lớn trước đây. Không chỉ viết danh sách prompt, không giao mỗi moodboard/collage, không gọi bộ concept là runtime asset hoàn chỉnh. Đây là prompt thực thi sản xuất art cho game, không yêu cầu dựng code gameplay hoặc viết thêm GDD.

Đọc toàn bộ trước khi gen. Bạn có thể không truy cập repo của Claude. Prompt này tự chứa hợp đồng và danh mục cần thiết. Nếu có file `03-PROMPT-CLAUDE-TD-FULL-GAME.md` thì dùng để đối chiếu behavior; không tự đổi unit ID, path, tên form hoặc hệ tọa độ. Không tự publish, không upload lên dịch vụ khác. Mọi ảnh tạo mới phải là thiết kế gốc; game tham chiếu chỉ giúp hiểu readability/chất lượng, không sao chép nhân vật, icon, UI, logo hoặc model.

## 1. Game và nhiệm vụ art

Tên nội bộ **Crab TD: Molt & Defend**, chưa phải tên phát hành. Web game **2D thật**, hình render stylized 3D theo góc nhìn từ trên nghiêng nhẹ, không model Three.js, không GLB, không ảnh background giả thành cả game. Người chơi đặt cua cạnh đường và nâng chúng; cua đứng cố định, tự đánh. Từ level3 mỗi loại chọn một trong hai nhánh lột xác, thay ngoại hình rõ, level5 có VFX thêm bởi runtime. 20 màn campaign trong4 vùng,4 boss,10 loại creep. Chỉ PvE, không làm asset PvP.

Người chơi cần nhìn trong chưa tới1giây biết: đây là unit nào, đang ở nhánhA hayB, đòn vừa đánh thuộc loại nào, boss sắp làm gì. Thứ tự ưu tiên: silhouette → cấu trúc vũ khí → màu lớn → pose → chất liệu → chi tiết trang trí. Chất lượng cao không đồng nghĩa phủ rune/pha lê lên mọi bề mặt. Art phải hoạt động khi mỗi cua chỉ cao khoảng64–110 CSSpx, creep32–56px, boss100–160px trên màn điện thoại.

Bạn sở hữu PNG, sprite sheets, texture FX, portrait aliases, props, scene plates, manifest và QC. Claude sở hữu terrain path từ mapdata, camera/world transform, shadow runtime, animation timing, damage, projectile logic, particles, UI layout/text, water motion, VFX composition và âm thanh. Bạn tạo **thành phần** để Claude animate, không vẽ VFX lớn dính sẵn vào cua hoặc screenshot chứa HUD.

## 2. Art direction bắt buộc

### 2.1 Ngôn ngữ hình khối

Cua chiến binh biển fantasy, thân thấp nặng, mai bevel thành các mặt lớn, càng có lực, chân ngắn đủ đọc, mắt sáng nhỏ dưới gờ mai. Đáng sưu tầm nhờ cá tính/vật liệu, không biến tất cả thành mascot mặt cười. Cua thường có vẻ thô mộc biển đảo; Epic/Mythic tinh xảo hơn nhưng vẫn cùng thế giới. Phóng đại càng/weapon để đọc role, không thêm quá nhiều phụ kiện nhỏ.

**Stud nổi dạng Roblox là mặc định**, theo yêu cầu hiện tại của chủ game. Dùng stud vuông/bo tròn có đầu nút nổi rõ trên mặt mai và tấm giáp lớn, spacing thống nhất theo world scale. Không dùng ô vuông lõm của prompt cũ làm texture chính. Stud relief nông hơn ở mặt nhìn mắt, rune, khiên có huy hiệu hoặc cụm nòng cần đọc. Stud theo bề mặt cong/perspective, không là pattern2D dán ngang ảnh. Không tăng số stud vô hạn khi rarity tăng; rarity khác bằng silhouette/vật liệu/cấu trúc.

Không photoreal, không grain, không noisy painterly texture, không nhựa bóng rẻ, không cạnh alias lởm chởm, không phong cách kinh dị máu me. Không áp dark fantasy Diablo lên cả bộ. Weapon hữu cơ/vỏ sò/san hô/kim loại biển, không lấy súng hiện đại của game quân sự. Không logo LEGO hoặc trademark stud. Không để pha lê quá phát sáng khiến mất cạnh.

### 2.2 Bảng màu và ánh sáng

Common dùng màu mạnh có điểm nghỉ, 2 màu chính+1accent. Allied warm accent khác địch; địch có underside/đường viền màu nâu mực/đỏ bầm, vật liệu và shape khác, không chỉ đổi hue cua ally. Tướng Eclipse ngà/navy/gold/violet nhưng bóng không đen thành một cục.

Key light trên-trái, fill mát nhẹ bên phải, contact shading giữa các phần nhưng **không baked bóng đổ nền**. Sprite tách alpha, rimlight tối thiểu đủ rõ trên nền sáng/tối; không trắng viền toàn thân. Không nhân vật nào có nguồn sáng ngược hẳn bộ. Roughness chung matte-satin, kim loại chỉ vài mép accent, pha lê là mảng lớn có highlight kiểm soát.

Palette vùng, dùng như hướng dẫn chứ không khóa từng pixel:
- Reef: turquoise #3DAFA3, sand #E9D29C, coral #E77C62, deepwater #275B73; không dùng cyan sáng nhất ở mặt nền sau cua.
- Dunes: amber #D6A55A, terracotta #A96743, cream #F0D8A5, oasis #398E89; mặt đất ấm nhưng không đỏ cùng Brawler.
- Frost: paleice #C7E8EC, steelblue #6D9CAF, navy #2C4863, aurora #7CCFB7; chừa contrast cho Frost unit bằng outline/material.
- Abyss: indigo #253957, stone #526478, bioteal #4EC4B1, agedgold #B49A59; mặt chơi đủ sáng, không làm dark map khiến mất creep.

### 2.3 Góc máy và scale

Tower nhìn từ trên xuống khoảng35–40° dưới phương ngang, hướng thân đông nam trong ảnh; thấy mai, mặt và hai càng. Dùng cùng ortho-like projection, không phối cảnh wide-angle mỗi con một kiểu. Footprint không đổi lớn giữa3pose. Đầu/càng hướng đòn có thể chồm nhưng pivot chân giữ đúng. Base→A/B tăng cảm giác sức mạnh bằng cấu trúc, không scale toàn ảnh gấp2 làm unit lấn tower bên cạnh. Bản mạnh nhất runtime chỉ lớn hơn base khoảng10–15% world footprint hình, vẫn dùng hitbox đặt như nhau.

Nếu reference cũ trong project có texture lõm hoặc góc nhìn ngang công thành, chỉ kế thừa chất fantasy/đường nét hữu ích; **prompt mới ưu tiên stud nổi và góc TD**. Không yêu cầu người dùng phải gửi lại reference mới bắt đầu. Nếu có ảnh user đã đính kèm thì xem trước khi dùng; không tự tuyên bố đã thấy ảnh không có trong phiên.

## 3. Giao kèo asset — sao chép nguyên sang prompt Claude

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

## 4. Catalog 8 cua × 3 form: danh tính và hai nhánh

Base phải tự đẹp và đáng sưu tầm, không cố làm Common xấu để ép gacha. Mỗi formA/B giữ nét nhận dạng của base: shape mắt, mai chính, chân, palettefamily. Branch không đổi thành loài khác, không đổi từ cua8chân sang10chân giữapose; chọn anatomy stylized thống nhất trước và giữ. Càng nhìn nặng ở khớp, không lơ lửng hoặc mọc hai nòng vào một bộ phận vô lý. Tạo turnaround/concept nội bộ trước pose nếu cần.

### 4.1 crab_brawler — Cua Lính — Common

Base: coral đỏ cam, mai ngũ giác thấp với2hàng stud nổi, càng boxing-shell một bên nhỉnh hơn, mắt kem hẹp và khớp chân navy. Cấu trúc gọn nhất đội, ít kim loại. Role rẻ, kẹp nhanh một mục tiêu. Idle hơi nghiêng tới, windup kéo càng về sau thân, impact kẹp tới trước thành silhouette mạnh.

A **Càng Quét**: càng dẹt rộng thành lưỡi vỏ sò hình quạt, một cạnh teal tối làm accent, mở ngang rõ. Mai có vai thấp rộng nhưng không tăng chiều cao nhiều. Đánh quét nhóm; windup mở ngang, impact vung chéo, không có slash baked. Dấu hiệu ở72px là bề ngang càng lớn.

B **Càng Nghiền**: càng chính dày vuông như chùy ép với3răng lớn, tấm giáp bronze ở khớp, càng phụ nhỏ giữ thăng bằng. Đánh đơn chống giáp; windup nâng chùy, impact hạ xuống. Dấu hiệu là một khối càng nặng bất đối xứng, không chỉ đổi đỏ sang vàng.

### 4.2 crab_guard — Cua Khiên — Common

Base: teal/ngà, một càng khiên vỏ sò bản dày dựng nghiêng, càng kia ngắn, mai tròn-vát rộng, stance thấp. Trong TD nó vẫn đánh và làm chậm; không vẽ như lính khiên hoàn toàn đứng bất động. Khiên có stud thưa ở vành, vùng huy hiệu phẳng, không logo.

A **Vọng Thành**: hai phiến khiên ghép hình quạt rộng, vành san hô kem, mai thấp như vọng gác biển nhưng không có nhà người trên lưng. Area slow, cảm giác chặn dòng bằng đòn quét. Windup xoay vai mở khiên, impact đẩy ngang; không vẽ sẵn vòng slow quanh chân.

B **Phá Giáp**: càng trước chuyển thành mỏ kẹp nhọn/chisel, giáp dọc hẹp hơnA, bronze/teal, vết khắc3rãnh lớn. Role đánh giáp; silhouette mũi nhọn dễ phân biệt khiênA. Không thêm giáp đen/gai máu.

### 4.3 crab_artillery — Cua Pháo — Common

Base: cobalt/ivory/copper, nòng pháo hữu cơ một ống lớn trên mai,4chân trước bám chắc, càng vừa đủ cân. Nòng có trục gắn rõ, muzzle là miệng tròn tối chứ không chấm sáng baked. Pose windup lún thân, impact recoil ngắn.

A **Pháo Chùm**: cụm3nòng ngắn xếp tam giác, cổ nòng rộng, giáp ngang thấp, các họa tiết vỏ sò đồng. Splash lớn; không biến thành3model ghép rời. Ở80px nhìn rõ3lỗ.

B **Đại Bác**: một nòng dài dày, gờ gia cố sáng và chân neo lớn, màu xanh sâu cùng viền đồng. Single/antiarmor; chiều dài vẫn nằm trong canvas và không chiếm hết lề sprite. Không vẽ đạn đang bay gắn nòng.

### 4.4 crab_hexer — Cua Pháp Sư — Common

Base: tím mận/moss lime/đá xám, bầu acid hữu cơ nhỏ gắn trên mai, một càng dạng xúc tu kẹp bình phát xạ, không cầm staff người. Silhouette có1bầu tròn, khác pha lê góc cạnhFrost. Rune3nét lớn, không chữ người.

A **Đầm Độc**: bầu kép thấp, hai càng vòi ngắn tỏa ngang, phiến mai có rãnh như lá biển, lime nhẹ ở miệng vòi. DOT area; body không phủ khói xanh cố định. Windup bầu co lại, impact vòi mở.

B **Ăn Mòn**: một vòi dài tập trung và gai giáp cắt góc, bầu lớn phía sau, tím đậm/amberacid; silhouette nhọn phía trước. Single sustained armor debuff; không dùng nòng pháoArtillery.

### 4.5 crab_frost — Cua Băng — Rare

Base: iceblue/navy, mai đóng băng thành3phiến lớn, càng tinh thể vát có lõi sữa, chân tối để đọc trên tuyết. Không hàng trăm mảnh băng li ti. Khác guard bằng càng nhọn mảnh và cụm băng vai.

A **Băng Hà**: càng thành quạt băng rộng, các mặt lục giác lớn, vương băng thấp tỏa ngang; slowarea. Cơ thể compact, không đỉnh pha lê cao chehealthbar.

B **Mũi Băng**: một càng giáo băng dài, mai dạng mũi thoi, các cạnh navy sắc rõ; single damage. Không đổi thành cua lướt/chạy vì tower đứng yên.

### 4.6 crab_sand — Cua Lưỡi Cát — Rare

Base: amber/cream/terracotta, mai khí động dẹt, hai càng kim cong, vài phiến kính biển thô. Attack bắn kim xuyên, không dash lao khỏi vị trí. Identity nhanh, nhẹ, tầm khá.

A **Bão Kim**: hai càng nhiều khe phóng xếp quạt, đường cong rộng và vòng giáp thấp; multishot/pierce. Gờ vàng không quá sáng trênDunes.

B **Kính Sa Mạc**: một gai kính dài như lance, bên kia kính ngắm hữu cơ đơn giản, mai kéo dài có1phiến kính smokedamber. Single sniper, không súng hiện đại; đọc được bằng càng dài so vớiA rộng.

### 4.7 crab_storm — Cua Sấm Sét — Epic

Base: indigo/silver/electricblue, hai cột thu sét hình san hô kim loại trên mai, càng gọng mảnh, stud trên vai giữ cùng scale. Cột không thành antenna người/robot mecha hoàn toàn. Tia điện runtime, không nối sẵn giữa càng.

A **Giông Tố**:3nhánh cột thu sét thấp tỏa rộng, càng cong ra hai bên, bạc nhiều hơn ở mép; chainarea. Không mây che thân baked.

B **Lôi Kích**: một lõi điện lớn tập trung giữa mai, hai càng hội tụ thành họng phóng, dáng tam giác hướng trước; single big hit. Lõi sáng có mặt/viền, không whiteblob.

### 4.8 crab_eclipse — Cua Nhật Thực — Mythic

Base: ngà/navy/violet/gold, mai nhiều mặt cân đối, một càng hình lưỡi liềm, mắt tím hẹp, trim vàng có điểm nghỉ. Không halo cố định hoặc blackhole trong sprite. Đẹp tinh xảo hơn nhờ tỷ lệ/cấu trúc, không to gấp3Common.

A **Nhật Diệm**: hai càng cong mở thành vòng cung rộng, lõi mai màu hổ phách/ngà, viềngold, silhouette mặt trời đang mở nhưng không hình trònhalo tách khỏi thân. Splash, impact pose càng mở rộng.

B **Nguyệt Thực**: một càng lưỡi liềm dài bao quanh lõi tím nhỏ, mai navy có3gờ vàng hướng tâm, silhouette tập trung cao nhẹ. Single sustained, impact pose càng khép tới mục tiêu. Không dùng đầu lâu, ký hiệu occult có chữ hoặc lấy thiết kế tướng game khác.

## 5. Sheet của cua: 8 ảnh thay72 ảnh pose rời

Một sheet cho mỗi unit,3cột×2hàng,1536×1024,ô512. Cột0/1/2 là base/A/B. Hàng0 idle, hàng1 impact. Tối đa6ô để model vẫn giữ anatomy và chi tiết stud. Dùng thiết kế base làm reference xuyên sheet; giữ mắt,chân,mai và gear tương ứng giữa2hàng. Không sáu thiết kế độc lập. NhánhA/B phải khác shape, không chỉ màu.

Windup/recover **không gen thêm**: Claude lean,scale,recoil,body bob theo sim event. Các mô tả windup trong catalog là chỉ dẫn animation runtime; chỉ pose impact được vẽ thêm. Impact chuyển động càng rõ nhưng root/pivot giữ ổn định, không attached slash/đạn. Không tách individualPNG trừ khi có lợi cho tooling; sheet+rect đủ dùng.

Portrait24form crop/alias idle cùng sheet. Không gen portrait hoặc bắt xuất24file. Claude có thể vẽ cover-crop bằngCanvas/DOM background-position; icon face không đổi identity. Level5 glow/rarityframe cũng runtime. Optional pose/parts nằm ngoài ngân sách, không tự gen.

Khi sheet có1ô lỗi, ghi đúng unit/form/pose/rect để sửa có mục tiêu; không regen cả8sheet. Một cột đổi gear giữaidle/impact là lỗi cần báo, không âm thầm dùng như animation đạt chuẩn.

## 6. Enemy: 2 sheet,10 hình gốc,không walk set

Gen2sheet3×2,1536×1024,ô512 theo thứ tự contract. Sheet01 chứa scout,swarm,runner,shellback,carrier,medic. Sheet02 chứa regenerator,splitter,warder,elite rồi2ô trống alpha. Mỗi loại một pose3/4 bên hông nhìnphải, chân ở stance dễ bob/bước giả bằng transform. Camera/light chung, anatomy ổn, không ground/shadow baked.

Claude mirror theo hướng đi ngang, đoạn dọc giữ facing và bob. Không gen n/e/s/w,không4framewalk,khôngattackposes. Chấp nhận thẩm mỹsprite2.5D để tiết kiệm; path simulation vẫn2D đầy đủ. Shape không chứa chữ hoặc biểu tượng lệch phải đọc đúng khi mirror. Không rotate toàn hình90°.

| ID | Identity cần giữ |
|---|---|
| foe_scout | Bọ biển nâu đỏ, mai thấp so le, mắt nhỏ, chân mảnh |
| foe_swarm | Ấu trùng tròn đỏ gạch, đơn giản, nhỏ trongworldscale |
| foe_runner | Bọ dài đỏsẫm, mai xuôi, chân nhón, silhouette nhanh |
| foe_shellback | Giáp đá xámrêu,2–3phiếnlớn, chân chắc, khôngkhiêntealally |
| foe_carrier | Túi trứng/vỏ trênmai, đồng/hồngđất, thânphình |
| foe_medic | Anemonekem/lụcnhạt trênlưng, càngnhỏ, motifgiọt/tua |
| foe_regenerator | Vỏlamrêu, khe xanh lá, dángdài, khôngfogbaked |
| foe_splitter | Hai nửa maiđỏtím, khe giữa rõ, hai cụmchân |
| foe_warder | Giápđồngđen,cộtvỏốc,accentamber, aura runtime |
| foe_elite | Giápnavy/copper,haihornsanho ngắn, maivuôngvát lớn |

Carrierchild và Splitterchild reuseSwarm/Runner bằngscaleconfig. Không sinh thêm ảnh. Tower/creep có chungcell512nhưngworldscale khác, không dùngpaddingđểfake kíchthước. Check từngcell ở40–56px cao trước khi giao.

## 7. Bốn boss: silhouette và telegraph

Bốn boss nằm chung1sheet2×2,1024×1024,ô512,thứ tự contract. Mỗi boss một idle3/4 nhìnphải; không gen thêm hướng hoặcpose. Windup/impact/phase/death doClaude dùnglean,squash,lift,recoil,ring vàdissolve. Mô tảpose dưới là hướngdẫn runtime,không yêu cầu thêmảnh. Khôngminion,bossbar,cảnhbáo hoặcnumber baked.

**boss_reef_warden — Cai Ngục San Hô:** mai đá coral tối, một càng quạt lớn, ba gờ san hô như cổng thành, xám xanh/đồng mờ/coral đậm. Không crown Eclipse. Idle thấp; windup nâng càng và khép tấm giáp; impact ép mai/đập nhẹ. Cơ chế là armor window, không cần vẽ shockwave rộng. Càng lớn vẫn trong lề an toàn.

**boss_dune_crusher — Hàm Nghiền:** giáp đá hổ phách/terracotta, càng chùy trụ lớn như đá xói, thân vuông rộng, chân ngắn. Windup nhấc đôi càng để báo vòng cát, impact hạ xuống. Khác Brawler B bằng tỷ lệ, vỏ đá, đầu và silhouette tổng thể; không là ally phóng to.

**boss_frost_matron — Mẫu Hậu Băng:** giáp ốc biển băng cao giữa mai, tua lớn bọc hai bên, navy/ice jade/pale violet, mắt thấp. Cao và mảnh hơn hai boss đầu, không lặp cấu trúc càng chùy. Windup mở phiến băng vai, impact đẩy ra. Aura bảo vệ adds là FX riêng, không baked bubble.

**boss_abyss_regent — Vua Thủy Triều:** giáp đá xanh đen vát lớn, vương san hô thấp ba gờ; hai càng bất đối xứng, một khối đá và một lưỡi sóng. Accent bioteal/aged gold ít. Thân phải đọc trên Abyss ground. Windup mở lõi/nâng càng; impact khép giáp. Không đầu lâu, không mặt tướng Diablo, không thiết kế lấy nguyên từ game tham chiếu.

Preview boss là4idle cùngscale vàthumbnail100px. Telegraph được kiểm bằnganimationruntime củaClaude,khônggenposepreviewriêng. Khôngcropchân để làm hình to;scalegame bằngconfig.

## 8. Scene plates phục vụ 20 layout

Gen 6 scene opaque 1920×1080. Arena là nền modular cho 20 polyline path trong code, không phải 20 ảnh đường vẽ sẵn. Góc nhìn từ trên nghiêng nhẹ, không horizon cao làm mất diện tích chơi. Vùng trung tâm rộng tối thiểu 85% ngang × 75% cao tương đối yên tĩnh. Không vẽ sẵn đường, tổ, spawn gate, pad, tower, địch, grid, chữ hoặc UI.

Vật thể lớn cản đặt tower phải là prop riêng, không baked tảng đá giữa nền. Cảnh có chiều sâu qua viền, material và light; mặt chơi chính vẫn gần phẳng. Chừa mép an toàn để các route có entry sát x=30 và nest sát x=950 không bị nước/đá phủ. Không bake bóng của tower chưa tồn tại hoặc reflected character vào water.

| Scene | Yêu cầu bố cục và chất liệu |
|---|---|
| arena_reef | Cát sáng, đá nhẹ, nước ngọc sát viền, coral thưa ở rìa. Giữa yên tĩnh; không glitter khắp đất |
| arena_dunes | Cát ấm, đất đá, vân cát lớn nhạt, oasis ngoài mép, bóng cọ nhẹ ở rìa. Không bụi che mặt chơi |
| arena_frost | Băng/tuyết nhạt, mảng xanh lạnh lớn, nước đóng băng sát biên. Không vết nứt đen dễ nhầm path |
| arena_abyss | Đá xanh đậm vừa phải, ruins và nước phát sáng mờ ở viền. Đất đủ sáng, không đầy rune nhỏ |
| lobby_cove | Vịnh bình minh và tổ cua, vùng giữa sạch cho CTA, hai bên đủ chỗ panel. Không vẽ nút hoặc chữ |
| summon_shrine | Bệ vỏ sò/ngọc, giữa trống để reveal unit, nền sáng vừa. Không unit, banner hoặc tỷ lệ gacha baked |

Nước trong một PNG chưa phải nước động. Scene giữ base water nhẹ; Claude dùng foam/caustics/offset texture và sparkle thưa để animate. Giao texture không chứa phản chiếu vô lý hoặc highlight lớn sáng hơn boss warning. Không yêu cầu Three.js hoặc 3D shader.

World card: crop/alias từ bốn arena hiện có, không gen thêm bốn ảnh. Stage thumbnail của 20 màn do Claude render từ map data thật. Không gen concept/composition riêng; preview phải ghép từ asset đã có để tiết kiệm lượt.

## 9. Props và path kit

Hai sheetprops3×2,1536×1024,ô512,12props theo thứtựcontract: nest, spawn_gate, rock_reef, rock_dunes, rock_frost, rock_abyss, coral_cluster, palm, driftwood, shell_pile, ice_cluster, ruin_pillar. Giữ camera và lighting cùng sprite. Foot contact baseline 424; palm hoặc pillar có pivot riêng đo thật, ghi trong manifest.

Nest là tổ vỏ sò/ngọc san hô teal/ngà, gọn, cửa vào rõ; spawn gate là khe rạn biển tối earth red/navy. Không tạo hai thành công thành đối mặt nhau như Siege cũ. Các rock biome khác shape/material, không bốn bản recolor cùng một ảnh. Coral cluster ba nhánh lớn, driftwood một khối gỗ biển vát, shell pile khoảng 5–7 vỏ đọc được, ice cluster ba phiến, ruin pillar vỡ có mặt gãy lớn.

Stud dùng trên mai/giáp, công trình và đá đẽo phù hợp; không gắn lên lá, tua, bọt biển hoặc nước. Alpha sạch quanh từng prop, không nền opaque hoặc bóng oval baked. Tạo preview props cùng scale để Claude không phải đoán tỷ lệ thế giới.

Một sheetpath_tiles2×2,1024×1024,ô512opaque,chứa4material: path_sand, path_stone, path_snow, path_basalt. View mặt trên gần orthographic, không vanishing point. Tile chỉ là fill material, không có viền bó đường; code vẽ stroke/mask theo path. Vân nhẹ, feature lớn; không đá nổi trông như obstacle. Test repeat 3×3 bằng công cụ, ghi seam pass/fail và preview. Roughness/height optional không cần cho engine Canvas 2D, đừng thêm loại map không ai sử dụng.

## 10. Hai mươi bốn FX texture có chức năng rõ

Danh mục24FX gồm16texturetrên1sheet4×4,1024×1024,ô256RGBA và8generatorvector/procedural củaClaude nhưcontract. Chỉ16texturehữu cơ cần gen;8FXhìnhhọc khônggenảnh. Texture cóalpha thật vàmềm. Effect chiếm khoảng 70–85% canvas, trừ ribbon dài. Không unit, đất, chữ, health bar hoặc lens flare toàn màn. Mỗi texture chỉ là thành phần cho runtime animation; một PNG không phải cutscene hay animation hoàn chỉnh. Không làm 24 vòng sáng giống nhau đổi hue.

| File trong fx/ | Shape, palette và mục đích |
|---|---|
| hit_slash | Lằn kẹp quạt cong, 2–3 vệt ấm, tâm thoáng; đòn quét, decay 0.12s |
| hit_blunt | Chớp góc cạnh ngà/amber, bốn tia chính; đòn nặng, snap 0.08s |
| muzzle_flash | Miệng lửa hình nêm ngắn, tâm vàng dịu; không quả cầu trắng |
| smoke_puff | Khói xám nhạt phân lớp, mép alpha; recoil pháo, fade khoảng 0.4s |
| shell_shard | Ba mảnh vỏ tách rõ, ivory trung tính; molt và armor break |
| water_splash | Vòng nước bật thành cánh lớn teal/white, giữa thoáng; horn impact |
| foam_patch | Dải bọt cong thưa, trắng xanh nhạt; shoreline scroll và clip |
| caustic_soft | Mạng sáng nước mảnh, alpha thấp; overlay water, không background photo |
| slow_ring | Vòng cyan đứt đoạn, tâm trong, bốn nốt; status dưới chân creep |
| armor_break | Tấm giáp nứt amber và mảnh văng nhỏ; cue phá giáp |
| acid_splat | Vệt hữu cơ lime/purple, ít giọt lớn; ground decal thấp alpha |
| acid_mist | Khói lime mỏng, nhiều khoảng trong; DOT decay không che creep |
| ice_shard | Ba phiến băng góc cạnh cyan với navy edge; projectile accent/particle |
| frost_burst | Băng tám cánh ngắn tỏa ra, tâm trong; AOE slow impact |
| lightning_branch | Một trục và hai nhánh blue-white; accent, actual chain line do code nối |
| storm_cloud | Mây indigo mỏng gọn, mép ngắt; anticipation, không tia sét baked |
| eclipse_ring | Vòng violet/gold nhiều lớp mỏng, tâm trong; pulse/rotation |
| eclipse_ribbon | Dải tím cong đầu nhọn, ít golden edge; ribbon particle |
| upgrade_ring | Vòng teal/vàng mở, không kín đặc; upgrade thông thường |
| molt_shell | Mai rỗng cream trung tính, không con cua; vỏ bật khi đổi form |
| coin_glint | Tia bốn cánh amber nhỏ, mép mềm; tiền/UI reward |
| star_burst | Tia ăn mừng vàng/coral, tâm thoáng; star reward, không chữ |
| boss_warning | Vòng đỏ cam mảnh, bốn gờ tam giác; telegraph dễ thấy |
| horn_wave | Hai cung sóng teal/ngà song song, giữa thoáng; vòng Còi Sóng mở rộng |

Giao FX-CATALOG.md:24logicalID,sourcegen/procedural,rect nếu có,intendedblend,anchor,lifetime,scale,layer vàlowqualitysubstitute. Khôngbịa8fileFXprocedural khôngtồntại. Mặc định PNG straight alpha; không buộc blend additive để che nền đen lỗi. Kiểm mép trên nền cát sáng và indigo tối; semitransparent không có viền đen/trắng bẩn. Checkerboard chỉ được xuất hiện trong preview alpha, không nằm trong texture.

Không vẽ radius FX gợi vùng damage lớn hơn gameplay. Slow ring/status không che mặt hoặc làm đổi màu toàn con địch. Projectile core phải đọc được giữa particle; muzzle flash nhỏ hơn body. Khi có runtime screenshot, ưu tiên sửa texture contrast/shape đúng vấn đề thay vì làm mọi effect sáng hơn.

## 11. Icon kit và UI art

Không geniconriêng.24portraitalias/crop từunitidle,4worldcardcrop từarena;12itemicon saudoClaude dựngSVG/Canvas/vector. Bảngdưới làartdirectionchocode,khôngimagegenerationtask. Cùng key light, silhouette đậm, ít chi tiết. Không khung, chữ hoặc rarity baked vì Claude dùng CSS/vector cho selection/focus/localization. Shape phải phân biệt khi desaturate, không chỉ dựa màu.

| Item | Thiết kế |
|---|---|
| sand_coin | Xu cát hình mai, vàng ấm, không ký hiệu tiền tệ |
| coral_pearl | Ngọc ngà tím ôm chân coral, khác coin phẳng |
| summon_ticket | Vé vỏ sò cạnh cắt, motif càng, không chữ |
| branch_a | Biểu tượng mai mở quạt rộng, không chữ A |
| branch_b | Biểu tượng mai vát hướng thẳng, không chữ B |
| star | Sao năm cánh đầy, gold, không sparkle che shape |
| shell_horn | Ốc kèn cong teal/ngà, miệng thổi rõ |
| heart | Tim vỏ sò đỏ coral, khác ngọc tròn |
| encyclopedia | Sách vỏ mai mở, trang lớn đọc silhouette |
| upgrade | Mũi hướng lên trên mai, không quá nhiều chevron |
| sell | Khay vỏ sò đổi xu, không chữ SELL |
| lock | Ổ khóa vỏ biển, lòng khóa rõ ở kích thước nhỏ |

UI chrome do Claude làm responsive HTML/CSS/vector. Có thể giao style board tham khảo gồm palette, button states, rarity cards, selected range, tooltip và mobile HUD. Style board không là runtime asset, không thay icon PNG. Nếu preview cần tiếng Việt, ghép text bằng font thật có đủ dấu; không gen ảnh chữ giả. Frame trang trí không được ép nội dung tiếng Việt dài vào một kích thước cố định.

## 12. Audio handoff: mô tả đúng sản phẩm thật

Audio do Claude tạo bằng Web Audio/sequencer hoặc nguồn có license. Công cụ gen ảnh không được coi là công cụ tạo WAV. Không giao PNG đổi tên audio, không nói đã có nhạc nếu mới viết prompt. Nếu phiên thật có công cụ âm thanh thì có thể làm thêm sau khi đọc hướng dẫn, kiểm file nghe được, license và ID; không dùng thiếu audio tool làm blocker cho pack hình.

Giao AUDIO-ART-HANDOFF.md ngắn: Brawler clack gọn; Guard shell thud; Artillery pop trầm không chói; Hexer wet plop; Frost glass chime; Sand dry whip; Storm electric crack; Eclipse bass pulse + chime. Molt là crack → shimmer; horn là conch → splash. Boss warning cần cue riêng. Biome mood: Reef pluck/marimba nhẹ, Dunes hand percussion, Frost glass/pad, Abyss low pulse. Đây là direction, không phải file âm thanh đã hoàn thành.

## 13. Production plan:21 lượt chính,ưu tiên dùngđược sớm

Không chạy bản366filecũ. Mỗi bước dưới tương ứng1ảnhsource; packfinal giữđúng21ảnh,khôngthêm6conceptđộc lập đểkhóastyle. Bắtđầu bằngsheetunitCommon đầu tiên và dùng nó làmreference cho nhữngsheettiếp theo. Preview/crop/layout bằngcodekhôngtínhthêmgeneration,nhưngkhôngđượcgọipreview làảnhruntimeđãgen.

| Lượt chính | Đầu ra |
|---|---|
|1|units_crab_brawler sheet6ô,đồngthời khóa style|
|2–4|Guard,Artillery,Hexer,mỗiloại1sheet6ô|
|5|enemies_01,6creep|
|6|bosses,4boss|
|7|arena_reef|
|8–11|Frost,Sand,Storm,Eclipse,mỗiloại1sheet6ô|
|12|enemies_02,4creep+2ôtrống|
|13–15|arena_dunes,arena_frost,arena_abyss|
|16–17|props_01,props_02|
|18|path_tiles|
|19|fx16ô|
|20–21|lobby_cove,summon_shrine|

Sau lượt7cóthểgiaoZIPđợtđầu đểClaude tíchhợp;props/FXchưađủ dùngproceduralfallback vàbáothiếu. Sau21lượtgiaoZIPmerged. Khôngcầnđợi4vùngđủmớigiaoảnhđầutiên. Manifestchỉkhaifile/rectthật,khôngđếmplaceholderthànhdeliveredart.

Mục tiêu21generationchính,khôngphảibảocamcredit: toolresolution,quota vàrepaircóthểkhác. Ghi mỗi lượt và kết quả vàoGENERATION-LOG.csv. Nếuquota thấp, ưu tiênCommon4,Reef,enemy01,bosses đểchơivùng1trước. Khôngtựthêmwalk,hướng,portrait,icon,keyart. Nếubịgiớihạnphiên,giaobatchthậtvàcheckpointexactremaining,khôngbắtđầulạistylelock.

QCsheetngaysaukhingen: đúngsốô/thứtự,alphathật,khôngchữ/divider,khôngchạmô,danh tínhgiữgiữapose. Sheetnàocólỗi ghiđúngregionvàđềxuấtsửa. Khôngâmthầmlặpgenerationnhiềulần chỉđểđủbộđẹp;hếtngânsáchchínhthìgiaobảnhiệncóvàrepairlist.

## 14. Template gen sheet có thể cắt dùng thật

```text
Create a production-ready transparent RGBA sprite sheet, not a poster or concept collage.
Exact layout:3 columns x2 rows,1536x1024 output, each cell512x512.
Project:original stylized3D-rendered crab tower defense presented as2D sprites.
Character family:[exact unit ID and approved reference].
Column0=base, column1=branchA, column2=branchB.
Row0=idle, row1=impact attack pose of the SAME corresponding character above.
Define exact appearance for each column:[shell,claw geometry,palette,role].
Keep anatomy,gear,lighting,camera and scale consistent within each column.
Three-quarter top-down orthographic-like camera, allied towers face southeast.
Matte-satin bevelled armor with raised stud detail, shallow on face and weapon detail.
Within EVERY cell:root x256, foot baseline y424, minimum32px empty safety margin.
Every cell isolated on real transparency. No text,numbers,grid lines,frame,ground,cast shadow,particles or projectiles.
No body part may cross into a neighboring cell. Readable at80px tall.
Use large shapes and restrained decoration, same upper-left key light across the sheet.
```

Enemy:giữlưới3×2,mỗicelllàmộtIDtheothứtự,khôngpha trộnloài;sheets02haiôcuốitrống.Boss2×2,1idle/ô.FX4×4,ô256và16tênđúngthứtự;đừngnhétchữtênvàoảnh. Tile2×2fullbleed,mỗiregionlàmaterialseamlessriêng,khônglềalpha. Scene6ảnhriêngđểgiữđộphângiải,khônggenchungthumbnailđểphóngmờ.

Toolkhônghỗtrợexactsize:chọnresolutionhợplệgầnaspectratio,normalizetheoworkflowđượcphép,đorectthậtsaukhiđổi. Khônggiãnphi tỷlệhoặcbịađođủ512. NếualignmentAIkhôngđều,cắt/đặtlạicellbằngtoolhợplệvàghiJSONđúng;khôngcầngenlạichỉvìlệchvàipixel. Khôngtựtáchmộtlượtsheetthành6lượtgenrời.

## 15. File delivery và manifest sheet-first

ZIProot assets/td/,copyassetsvàopublicđượcpublic/assets/td. Giữ21sourceảnh+manifestv2;khôngbắtbuộcloosePNGcanonicalcho100region. Claude dùngdrawImagesourceRect,portrait/worldcardlàalias,cácFXhìnhhọc làgenerator thật.

```text
assets/td/manifest.json
assets/td/sheets/units_crab_brawler.png
assets/td/sheets/units_crab_guard.png
assets/td/sheets/units_crab_artillery.png
assets/td/sheets/units_crab_hexer.png
assets/td/sheets/units_crab_frost.png
assets/td/sheets/units_crab_sand.png
assets/td/sheets/units_crab_storm.png
assets/td/sheets/units_crab_eclipse.png
assets/td/sheets/enemies_01.png
assets/td/sheets/enemies_02.png
assets/td/sheets/bosses.png
assets/td/sheets/props_01.png
assets/td/sheets/props_02.png
assets/td/sheets/path_tiles.png
assets/td/sheets/fx.png
assets/td/scenes/arena_reef.png
assets/td/scenes/arena_dunes.png
assets/td/scenes/arena_frost.png
assets/td/scenes/arena_abyss.png
assets/td/scenes/lobby_cove.png
assets/td/scenes/summon_shrine.png
delivery/ASSET-README.md
delivery/INVENTORY.csv
delivery/GENERATION-LOG.csv
delivery/QC-REPORT.md
delivery/FX-CATALOG.md
delivery/AUDIO-ART-HANDOFF.md
```

ManifestID unit:`<form>_<pose>`;enemy:`<id>_idle`;boss:`<id>_idle`;prop:`prop_<name>`;tile:`tile_<name>`;FX:`fx_<name>`. Sources làimagefiles,assets làlogicalregions hoặcalias/generator. GhimsourceIDvàrect[x,y,w,h],pivot,muzzle/bodyanchorđothậttronglocalcell. Khôngtrỏvềfile`units/form/idle.png`hoặc`walk_0.png`đãbỏ. Portraitaliasđếnidle,cropđượcchỉnhchotừngformnếuvũkhíkháccỡ.

Khôngrotatedpacking,trimmingtựphát hoặcrenameunitID. Memoryreporttheow*h*4củasourcevàcacheloadtheovùng;reusebitmap,khôngcopytexturechomỗiportrait. NếuextractPNGchotoolkhác,đólàderivedoutputkhôngtínhthemcredit/generationvàkhôngbắtbuộcruntime.

Source log ghi công cụ,ngày,prompt,reference,edit,repairthật;khôngbịaCC0/licenseđộcquyền. Referenceuserkhôngnằmtrongruntimepack. KhônglấyrandomGooglePNG. PreviewfontcólicensevàVN;gametextdoClaudequảnlý.

## 16. QC theo region,khôngtheosốPNG

Kiểm21source:PNGsignature,decode,dimensions,RGBAchotransparency,alphamin/max,fractiontransparent,khôngfile0byte hoặcpathtrùng. Mỗiassetrectnằmtrongsource,khôngđècellbêncạnh,khôngduplicateID;aliasresolvekhôngloop. FXproceduralvàiconvectorphảicóimplementationởClaude,chỉQCdirectionởpackart.

Kiểmvisual:từngunit3form×2posegiữanatomy,gear,scale,light,pivot;A/Bkhácshape;enemy10identityđọcrõ;boss4idleđủkhác;FX16ôalphasạch;sceneđủchỗđặtroute;tile4ôrepeat3×3khôngseam. Khôngyêucầubốnhướng hoặcwalksetđãbỏ. Khôngđánhrớtpackchỉvìkhôngcó366file.

Previewderivebằngcode,cắt/montagesheetkhônggenmới:
1.24formidle cùngscale,nhãnbênngoàiảnhsprite.
2.8unitbaseidle→impact tạiđúngroot.
3.10enemyidle ở40–56px và4boss ở100px.
4.FXboard16gen+8proceduralnếucóengine,trênnềnsáng/tối.
5.3compositionReef/Dunes/Abyss từassetthật;labelmockcomposition,nếuchưachạyengine.

GhiPass/Fail/NotRun,ID/rectcầnrepairvàsốlượtgenđãdùng. Nếumộtôlỗi,đánhriêngôđó,khônggiấubằngpreviewthunhỏ. Khôngbịađãtestaudio/gameplaytừảnh. Khiảnhquábé,kiểmalphabounds/rect/renderScale trước,khônggenlạimộtlượtfullsheetvộivàng.

## 17. Ngân sách và hoàn thành

| Nguồn gen | Ảnh/lượt chính | Artwork regions |
|---|---:|---:|
| Unit sheets |8|48 (24 form ×2 pose)|
| Enemy sheets |2|10 hữu dụng +2 ô trống|
| Boss sheet |1|4|
| Props sheets |2|12|
| Path tile sheet |1|4|
| FX sheet |1|16|
| Scene riêng |6|6|
| **Tổng** |**21 ảnh nguồn, dự kiến 21 lượt chính**|**100 regions hữu dụng**|

Không gen riêng 24 portrait, 4 world card, 12 item icon, 8 FX hình học, walk frames, hướng bổ sung, windup poses hoặc key art marketing. Các phần này derive/procedural theo contract. 21 ảnh không đồng nghĩa 21 credit; report lượt thực theo công cụ và tách riêng chi phí sửa. Không bảo đảm một sheet rẻ hơn một ảnh cùng resolution, nhưng mỗi sheet chứa nhiều nội dung thay việc yêu cầu mỗi sprite một lượt.

Bàn giao ZIP copy-compatible, manifest v2, inventory source/region, GENERATION-LOG, README, QC, FX catalog, audio handoff và preview derive. Đủ asset nghĩa là 100 region đúng và các alias/generator có bên triển khai chịu trách nhiệm, không phải đếm PNG tách ra. Nếu thiếu quota/công cụ, giao batch dùng được cùng danh sách còn thiếu hoặc cần sửa; không tự nâng ngân sách.

Kết thúc trả lời ngắn với link ZIP, số source/region đã đủ, phần chưa đủ và số lượt gen đã dùng. Mục tiêu là giữ game đẹp và đủ danh tính, đồng thời tránh hàng trăm lượt gen.
