# PROMPT CHO GPT — CRAB SIEGE | ASSET PACK PROTOTYPE WEB 2D
> Giao file này cùng **hai hình reference**: ảnh Crab Evolution 5 tier của chủ game và ảnh 5 cua dung hợp cuối (mai bo vát, ô chìm). Nếu chỉ có một ảnh thì đọc mô tả dưới, không chờ tạo thêm concept. Yêu cầu **tạo và giao PNG dùng thật**, không dừng ở prompt hoặc ảnh collage.

## 1. Art direction
Lấy từ Crab Evolution: giáp fantasy bo vát, pha lê đa mặt, viền vàng, palette đậm và cảm giác tướng cấp cao. Lấy từ bộ dung hợp: thân nặng hạ thấp, mắt hẹp dưới gờ mai, càng chĩa tới như sắp tấn công, và texture **ô vuông lõm** theo bề mặt, không LEGO nút tròn nổi. Chất **stylized 3D fantasy tối giản đủ cho Roblox**, nhưng output là sprite PNG 2D cho web; không tạo model 3D. Cua thường trông vẫn là lính chiến, không mắt to/mặt cười như pet. Chỉ tướng có halo/cao trào mạnh, và halo/VFX phải giao tách sprite để Claude điều khiển. Không bắt chước nguyên hình, logo, nhân vật, layout hay UI của game tham chiếu.
Mọi thiết kế dùng khối/tấm giáp lớn để đọc ở kích thước 70–140 px trên điện thoại; texture chi tiết nhỏ là phụ. Không photoreal, không nhựa đồ chơi, không grain, không chữ/nhãn, không redesign xuyên pose. Tương phản vừa đủ để cua tối không chìm trên nền, silhouette phân biệt bằng cấu trúc chứ không chỉ màu, cùng hướng key light trên trái. Bàn chân của cua phân biệt mặt trước/mặt sau; lúc chạy thì càng/mặt hướng địch và chân đẩy thân **về phía trước**, không pose bò ngang. Cua trái và địch phải đối mặt nhau trong screenshot.

## Giao kèo giữa hai nhánh: khóa từ đầu
- Tên nội bộ: **Crab Siege**; không phải tên phát hành. Prototype 2D góc ngang, hình render stylized 3D. Đồng minh từ trái sang phải, địch từ phải sang trái. Cua chạy **thẳng về phía đối thủ**, mặt và càng về phía di chuyển; không bò ngang.
- Root asset trong web: `public/assets/`. URL: `/assets/<path>`. ID/path chữ thường, snake_case, phân biệt hoa thường; không đổi tên hay thêm hậu tố số tự phát. Hai bên không cần cùng repo hay tự thấy file nhau: người dùng chuyển gói asset từ GPT cho Claude. Nhánh code sở hữu logic, hitbox, HUD, animation runtime và VFX; nhánh hình sở hữu PNG và manifest. Claude không sửa hình gốc để vá logic.
- Sprite đơn: PNG RGBA, canvas 512×512, chính diện 3/4 bên hông (không nhìn thẳng camera), đồng minh nhìn phải, địch nhìn trái ngay trong file; chân chạm baseline y=420, tâm x=256, chừa ít nhất 32 px xung quanh. Cua tướng/boss cùng chuẩn ảnh, scale bằng config khi render; không scale hitbox theo PNG. Không baked bóng nền, chữ, halo cố định hay VFX che dáng. Bản nhìn ngược chỉ làm khi được yêu cầu, không tự flip chữ hay đồ bất đối xứng.
- Bộ khớp P0: `units/crab_brawler.png`, `units/crab_guard.png`, `units/crab_artillery.png`, `units/crab_hexer.png`, `units/crab_eclipse.png`; `enemies/foe_runner.png`, `enemies/foe_shooter.png`, `enemies/foe_brute.png`, `enemies/foe_breaker.png`, `enemies/boss_reef_warden.png`, `enemies/boss_twin_claw.png`, `enemies/boss_twin_eye.png`; `bases/base_ally.png`, `bases/base_enemy.png`; `scenes/arena_reef.png`, `scenes/lobby_cove.png`. Đường dẫn manifest: `manifest.json` trong chính root asset.
- P1: `units/crab_frost.png`, `units/crab_sand.png`, `units/crab_storm.png`; `scenes/arena_ruins.png`; portrait `icons/<unit_id>.png` cho toàn bộ 8 cua đồng minh; `icons/ticket.png`, `icons/pearl.png`, `icons/skill_eclipse.png`; `fx/hit_spark.png`, `fx/shield_ring.png`, `fx/void_ring.png`. UI/VFX không được phụ thuộc P1; có thể crop portrait từ sprite hoặc vẽ vector chờ.
- Manifest schema tối thiểu: `{"schemaVersion":1,"assets":{"crab_guard":{"path":"units/crab_guard.png","kind":"unit","width":512,"height":512,"pivot":[0.5,0.8203125],"facing":"right"}}}`. Kind: unit, enemy, base, scene, icon, fx. Chỉ liệt kê file thực sự có trong gói. File vắng, manifest chưa có, hoặc load lỗi: dùng placeholder theo ID, không treo trận. PNG thay đúng path không làm đổi gameplay.


## 2. Danh sách nhân vật và dấu hiệu gameplay
| ID | Yêu cầu thiết kế, không nhúng VFX vào sprite |
|---|---|
| crab_brawler | Common cua lính rạn san hô đỏ cam, thấp, hai càng ngang lực, một càng nhỉnh, giáp thô ít lớp; dáng chuẩn để chạy thẳng |
| crab_guard | Common xanh teal/kem, một càng bản to như khiên vỏ sò dựng phía trước và càng phụ nhỏ; chân rộng và hạ thấp, phần khiên rõ khi nhìn mini |
| crab_artillery | Common mai xanh cobalt có cụm tinh thể/ống phóng hữu cơ hướng trước, càng mảnh, thân cao nhẹ; không giống khiên hay tướng |
| crab_hexer | Common tông tím trầm, một cụm rune và vài phiến tinh thể góc cạnh, không halo; càng mở kiểu đặt vùng; nhỏ hơn Epic/Mythic |
| crab_eclipse | Mythic Nhật Thực: giáp ngà, tím navy và viền vàng, càng lưỡi liềm bất đối xứng, mắt hẹp tím, dáng tổng chỉ huy; halo riêng trong fx/void_ring.png hoặc procedural |
| crab_frost | Rare xanh đá lạnh, càng băng góc cạnh, ít pha lê lớn, chân bám mặt đất; chậm theo nhóm |
| crab_sand | Rare hổ phách, mai dẹt khí động, hai càng cong nhọn hướng thẳng, chân chồm; không tạo cát bỏng trên thân |
| crab_storm | Epic xanh indigo/bạc, hai pha lê lớn như cột thu sét, càng gọng dài, không ghép tia điện vào model |
| foe_runner | Quái biển nhỏ, tông đỏ nâu, mai dốc thấp và chân nhanh, ít giáp, nhìn trái; không giống cua lính bên mình |
| foe_shooter | Quái biển cam đồng/hồng sẫm, bộ phận phun đạn ở phía trước để telegraph, đứng sau; mắt nhỏ nhìn trái |
| foe_brute | Xám đá nặng, vai cao, càng chùy to, chân ngắn chắc; dễ nhận biết trong nhóm |
| foe_breaker | Cua địch xanh rêu/vàng bẩn, càng nhọn như mũi phá giáp, form thấp dài; khác runner bằng giáp trước và càng to |
| boss_reef_warden | Tướng địch giáp san hô tối, một càng quét lớn giương lên được; viền đồng xỉn, không vương miện Nhật Thực |
| boss_twin_claw | Boss đôi đứng trước, khiên đen đồng đỏ lớn hướng trái; không giống Guard teal; nhìn được vùng chắn |
| boss_twin_eye | Boss đôi đứng sau, cao và mảnh hơn Claw, buồng mắt phát xạ vùng thân nhìn trái, tím/đỏ sâu; không quá to che Claw |

## 3. Sân, căn cứ, icon, hiệu ứng
- `base_ally.png` và `base_enemy.png`: PNG alpha 768×768; cùng baseline y=640, pivot x=384. Hai cổng mở hướng vào giữa sân (ally phải, enemy trái), hình khối dễ đọc, đồng minh teal/ngà, địch đỏ sẫm/đá đen. Không chữ, không thanh HP. Tạo đủ silhouette công thành không cần props nhỏ; cổng trông rỗng nhưng giữ được alpha sạch.
- `arena_reef.png`, `arena_ruins.png`: 1600×900 opaque, panorama góc ngang hơi nhìn từ trên; mặt bằng chiến đấu phẳng rõ ở giữa–dưới, đường chân đánh khoảng y=650/900; hai đầu trống để đặt thành, ở trung tâm không có đá lớn cắt đường. Trên cùng bớt sáng/chi tiết cho HP UI, dưới cùng trống cho HUD, không vẽ sẵn unit hay thành. Hai ải đầu dùng reef; ải 3–5 có thể dùng ruins hoặc phiên bản reef fallback. `lobby_cove.png` cùng kích thước, dock nhìn ra vịnh, vùng trung tâm tương phản vừa để chèn nút. Không gen chữ.
- Icon PNG 256×256 alpha: portrait đầu/càng mỗi cua, khung không nhúng; `ticket` là vé hình càng, `pearl` là ngọc san hô rõ silhouette, `skill_eclipse` là lưỡi liềm quanh hố đen. Không dùng chữ, tỷ lệ hay rarity UI baked. Luôn có màu nền/UI do Claude điều khiển.
- FX PNG 512×512 alpha: `hit_spark` chớp hình nêm; `shield_ring` vòng khiên bán cung cyan; `void_ring` vòng rìa tím có tâm trong và không che unit. Không nhúng màn/đối thủ/chữ/hitbox; Claude animate opacity, scale, easing, VFX theo timeline game. Giữ alpha thật (không nền caro giả). Đạn, tia điện, sóng nổ, cutscene xử lý bên Claude bằng procedural; ba PNG này là texture bổ trợ, không phải cutscene hoàn chỉnh.

## 4. Cách làm song song và QC
1. Chốt hình đứng của Brawler, Guard, Shooter và Eclipse trước; xuất file riêng, kèm một preview 2×2 để chủ game duyệt độ chiến/độ lõm. Có thể tiếp tục tạo P0 dựa trên style đã chốt mà không đổi danh tính sau duyệt. Chỉ gửi preview khi hữu ích; đừng giao mỗi contact sheet.
2. Giao lần 1 ngay khi các sprite đầu/căn cứ/nền dùng được. Giao lần 2 gồm các P0 còn lại, rồi P1. Mỗi lần giữ đúng path, cập nhật manifest của gói, không để Claude phải đoán tên hoặc tự crop sheet. Test một bộ với placeholder của Claude nếu có ảnh chụp, không sửa code.
3. Nếu gen theo batch: dùng bố cục ô không chạm nhau để cắt; chỉ giao PNG từng nhân vật. Nếu công cụ không thật sự xuất alpha, dùng hướng nền trong suốt hoặc tách nền theo khả năng thật, kiểm viền; tuyệt đối không đổi tên JPG thành PNG. Giữ lưu riêng ảnh tham chiếu và ảnh concept; không để ảnh user gửi nằm trong runtime pack.
4. Animation tối thiểu: sprite `idle` trong manifest trước; Claude dùng transform để tạo run/attack và skill. P2 tùy thời gian: thêm pose `units/poses/<id>_attack.png`, `units/poses/<id>_run.png` cho Brawler/Guard/Eclipse; enemy tương tự dưới `enemies/poses/`. Cùng canvas/pivot/hướng, không gửi một spritesheet thiếu tọa độ. Nếu làm đủ frames đề xuất 4 walk + 3 attack, mỗi frame cùng canvas 512, ghi timing; không tự thêm P2 nếu P0 thiếu. Không đưa âm thanh ngoài hoặc tài sản có bản quyền không rõ.
5. Check từng file: mở được, đúng PNG/kích thước/alpha, chân ở baseline, không thừa padding làm cua nhỏ, không crop càng hay chân, đúng facing, miniature không lẫn role, không lộ nút tròn lồi, ánh sáng đồng nhất, không duplicate path/ID. Preview cả hai phe ở trận giả lập với scale giống gameplay.
6. Bàn giao **ZIP** chứa root `assets/` và một README/inventory ngắn: kéo/mở ZIP rồi copy nguyên thư mục `assets` vào `public/` của repo Claude, không ghi đè file ngoài phạm vi. Liệt kê P0/P1 đã đủ hoặc ID thiếu. Giao có thể là hai gói theo đợt, giữ cấu trúc giống nhau. Nếu phiên này không có công cụ tạo file ảnh, báo thẳng và đưa danh sách còn thiếu, không nói đã export.

