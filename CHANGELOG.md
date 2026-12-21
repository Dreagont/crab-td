# Thay đổi

## 2.0.0 (đang làm, nhánh `bien-sau`)

Bản mở rộng "Biển Sâu", làm theo `05-PROMPT-CLAUDE-TD-EXPANSION.md`, từng mốc một.

### Mốc 1: sao, bể quay, bản lưu mới, ba độ khó

- Cua lên tới 5★ bằng mảnh trùng. 2★ và 4★ thêm sát thương, 3★ và 5★ mở kỹ năng riêng. Mảnh dư của cua 5★ đổi 2 lấy 1 Mảnh Vạn Năng.
- Bể quay chia theo độ hiếm 55/31/11/3, bảo hiểm 10, 40 và 80 lượt, chọn được cua mong muốn cho từng độ hiếm. Gọi 10 lật từng con hoặc lật hết.
- Ba độ khó cho cả 20 màn: Thường, Khó, Ác Mộng. Khó và Ác Mộng có biến thể đợt, luôn báo trước. Kỳ Cựu cũ thành Khó, giữ nguyên sao.
- 3 nhiệm vụ xoay vòng, không theo ngày, không hết hạn. Chơi lại được 20/35/50 ngọc.
- Trang Đội cua mới: lọc, sắp xếp, thẻ chi tiết từng sao, lưu 3 đội có tên.
- Màu mai mua bằng ngọc, không còn tranh mảnh với sao. Vỏ đã có giữ nguyên.
- Bản lưu cũ tự lên bản 2. Bản gốc được cất riêng, không bị ghi đè.
- Thay đổi cố ý: Sấm Sét và Nhật Thực không còn được tặng ở màn 15 và 20, thay bằng 10 vé mỗi màn. Ai đã có thì giữ.

### Mốc 2: 11 cua mới và combo

- 4 cua Thường mới: Phun Nước, Đặt Mìn, Trống, Quăng Lưới. 7 cua Hiếm mới: Thợ Ngọc, Phi Càng, Dung Nham, Thợ Săn, San Hô, Bọt, Nhím. Đủ hai nhánh, 6 cấp và kỹ năng 3★, 5★.
- Cơ chế mới: mìn nằm trên đường, càng bay đi rồi về, vũng lửa, bọt nhốt, trói, đẩy lùi, đánh dấu, kết liễu, hỗ trợ cua quanh mình, kiếm xu, giảm giá nâng cấp, vá tổ.
- 8 combo khi hai loại cua cùng đánh một con: Dẫn Điện, Đông Cứng, Vỡ Băng, Hơi Nước, Nổ Khí, Lan Độc, Sập Bẫy, Điểm Yếu. Sổ tay ghi combo đã nổ, thẻ cua chỉ ra cua hợp combo.
- Tặng Cua Phun Nước sau màn 2, Cua Đặt Mìn sau màn 6, Cua Trống sau màn 12. Ai đã qua các màn này được nhận bù khi mở game.
- `npm run assets:merge` gộp hình mới vào manifest, chỉ nhận mục có ảnh thật đúng cỡ.

### Mốc 3: 6 cua Sử thi, 3 cua Thần thoại

- Sử thi mới: Gương chép đòn cua kế bên, Chúa Đàn thả cua con chặn đường, Xoáy Nước kéo địch lùi, Lăng Kính chiếu tia càng lâu càng mạnh, Đồng Hồ Cát tua nhanh cả nhóm, Lãng Khách lướt chém cả hàng.
- Thần thoại mới: Hải Đăng quét sáng cả bản đồ, Long Vương gọi sóng từ tổ ngược ra cửa, Vực Thẳm nuốt địch để mạnh lên. Mỗi loại tối đa 1 con trên sân.
- Đặt Gương thì thấy ngay nó sẽ chép con nào. Không có ai để chép thì hiện dấu cảnh báo. Gương 3★ cho chọn con để chép.
- Lính đang đứng trên đường, số lần nuốt và con được Gương chép đều được lưu khi rời trận.
- Đủ 28 cua, 84 dạng.

### Mốc 4: 20 địch mới

- 20 địch mới, mỗi con một trò riêng: bay thẳng tới tổ, chui cát, nhiều vỏ, phun mực, cướp xu, nhảy, hóa ma, cờ lệnh, đẻ con, song sinh, lăn nhanh dần, gọi hồn, mỏ neo, ký sinh, Khổng Tượng rơi giáp. Trạng thái nào cũng nhìn ra trên sân.
- Chỉ xuất hiện ở Khó và Ác Mộng của 20 màn cũ. Độ khó Thường giữ nguyên đợt. Tiền mỗi đợt giống nhau ở cả ba độ khó.
- Gặp lần đầu thì trận dừng, hiện thẻ: nó làm gì, trị ra sao, con nào trong đội trị được. Tắt được trên thẻ hoặc trong Cài đặt.
- Trước trận có dòng nhắc nếu đội thiếu cách trị, ví dụ "Có địch bay, đội này chưa có cua đánh được". Thua trận thì lời khuyên cũng nói tới.
- Biến thể đợt mới: Bầy Bay, thêm 6 Cá Chuồn.
- Cua bị quấy phá tối đa 3 giây liền, rồi được yên 5 giây. Riêng Ký Sinh bám được 5 giây.
- Bot đo cân bằng biết đánh địch bay và ưu tiên thứ đội chưa cản được.

### Mốc 5: 4 vùng mới, màn 21 tới 40, 4 trùm

- Rừng Ngập Mặn: nước lên xuống theo đợt, có màn đổi cả đường đi. Cua đứng trong bùn đánh chậm 25% lúc nước lên. Đợt khác mực nước thì không gọi chồng được.
- Nghĩa Địa Tàu: cổng dịch chuyển, đường tự cắt nhau, một màn có hai tổ chung máu.
- Miệng Lửa: miệng phun nổ mỗi 25 giây, báo trước 3 giây, đốt địch đi bộ và làm cua đứng sát ngừng 2,5 giây.
- Đảo Bão: gió làm địch nhanh hoặc chậm 15% theo hướng đi. Bệ cao cho cua thêm 20% tầm.
- Bốn trùm: Mẹ Rừng cắm rễ hồi máu, Thuyền Trưởng Ma hóa hồn và gọi Khổng Tượng, Người Khổng Lồ Than mềm giáp khi qua miệng phun, Vua Bão đổi gió, bay và gọi sét.
- Triều và gió của hai đợt tới luôn hiện trong bảng đợt. Lần đầu vào vùng có thẻ giới thiệu ngắn.
- Ô đội hình thứ sáu mở sau màn 21, phím 1 tới 6. Tặng Cua Quăng Lưới sau màn 22.
- Bản đồ chiến dịch chia hai nửa 1-20 và 21-40, tự cuộn tới vùng đang chơi. Cảnh kết chuyển sang màn 40. Thêm 4 thành tựu.
- Bot hiểu bệ cao, bùn, miệng phun và đường đổi theo triều. Số đo và phần còn quá dễ ghi trong `CHECKPOINT.md`.

## 1.0.0

Game mới, thay game công thành Crab Siege. Bản cũ nằm nguyên trong `archive/crab-siege-v1/`.

### Có gì

- 20 màn trên 20 bản đồ, 4 vùng, 4 trùm nhiều giai đoạn, 10 loại địch với luật riêng.
- 8 cua, mỗi con 6 cấp và 2 nhánh lột xác: 24 dạng.
- Còi Sóng, gọi đợt sớm, chọn mục tiêu, bán hoàn 70%, đặt lại đội hình lần trước.
- Kỳ Cựu 20 màn, 8 Thử thách, Viễn Chinh 60 đợt, sân thử cho từng cua.
- Triệu hồi bằng vé và ngọc kiếm trong game, bảo hiểm 20 và 80 lần, mảnh đổi màu mai, 6 thành tựu.
- Hướng dẫn 5 bước bỏ qua được, sổ tay địch, gợi ý sau khi thua, phòng trưng bày.
- 6 bản nhạc và hơn 30 hiệu ứng âm thanh tổng hợp ngay trong trình duyệt.
- Chơi được bằng chuột, cảm ứng hoặc chỉ bàn phím; từ 360×640 tới 1920×1080; có chế độ giảm chuyển động.
- Lưu tự động, vào tiếp trận dở, xuất và nhập bản lưu.

### Khác với đề bài

- Đổi giá, sát thương, tiền và máu trùm; lý do và bảng trước/sau ở [BALANCE-REPORT.md](BALANCE-REPORT.md).

### Lỗi tìm thấy khi kiểm thử và đã sửa

- Gọi đợt sớm qua mốc tặng quà thì không bao giờ nhận Cua Pháo (màn 1) hay Còi Sóng (màn 3) trong trận.
- Mất một ảnh cua thì thẻ cua bị trống, không có hình thay thế.
- Ảnh nền sảnh và màn triệu hồi không hiện khi game nằm ở thư mục con.
- Bấm đúp nút gọi cua làm đóng luôn màn mở vỏ sò.
- Điện thoại ngang: phải cuộn mới thấy nút ở màn kết quả.
- Bản build kéo theo khoảng 9 MB hình của game cũ.
- Tải hình bị đứng nhiều giây khi tab nằm nền.
