# Báo cáo cân bằng

Số liệu từ `npm run balance`: số trận cho mỗi dòng: chiến dịch 40, bốn lối chơi 40, không còi 40, kế hoạch đánh trùm 10, từng nhánh 10, đội cua hiếm 10, Kỳ Cựu 10, Thử thách 10, Viễn Chinh 10, mã cấu hình `30bea722672f`, ngày 2026-12-20. Dữ liệu gốc: `artifacts/balance.json`, `artifacts/balance.txt`. Đổi bất kỳ số nào trong `src/data`, `src/sim/battle.ts` hay `src/bot/bot.ts` thì mã này đổi và phải chạy lại.

Bot dùng đúng các hành động của người chơi: không thêm tiền, không thêm sát thương, không biết trước seed. **Tỉ lệ thắng của bot cho biết màn chơi có thể thắng và đòi hỏi chiến thuật tới đâu. Nó không chứng minh game vui, cũng không phải tỉ lệ thắng của người thật.** Chưa có người thật nào chơi thử, xem quy trình ở [PLAYTEST.md](PLAYTEST.md).

## Kết quả so với mục tiêu

| Mục tiêu | Kết quả | |
|---|---|---|
| Đội cua Thường, chơi chủ động: màn 1-5 từ 95% | thấp nhất 100% | đạt |
| Màn 6-15 từ 85% | thấp nhất 100% | đạt |
| Màn 16-20 từ 75% | thấp nhất 85% (màn 19) | đạt |
| Mỗi trùm có ít nhất 2 cách thắng | trùm màn 5: 3/3, trùm màn 10: 3/3, trùm màn 15: 3/3, trùm màn 20: 2/3 | đạt |
| Chơi bừa yếu dần ở vùng sau | rải không nâng: 74% ở màn 1-5, 0% ở màn 11-20; chỉ nâng một con: 46% ở màn 1-5, 15% ở màn 11-20; ngẫu nhiên: 49% ở màn 1-5, 4% ở màn 11-20 | đạt |
| Không màn nào phụ thuộc Còi Sóng | không dùng còi, thấp nhất 80%; chênh lớn nhất 5 điểm | đạt |
| Mỗi nhánh cua Thường dùng được ở ít nhất 3 màn | 8 nhánh × 6 màn, thấp nhất 80% | đạt |
| Một trận dài 3 tới 8 phút ở 1× | dài hơn 8 phút: màn 10 (8:26), 14 (10:15), 15 (10:08), 17 (8:41), 18 (8:45), 19 (10:29), 20 (11:03); ngắn hơn 3 phút: màn 1 (0:54), 3 (2:33) | **không đạt** |

Thời lượng là của bot, vốn gọi đợt sớm khi đang an toàn và đặt cua tức thì; người thật có thể lâu hơn. Nút 2× có ngay từ màn 1. Độ dài này đến từ lịch đợt và đường đi trong đề bài, và tao chưa rút bớt đợt nào để ép nó xuống.

## 20 màn chiến dịch: đội cua Thường, không triệu hồi

| Màn | Thắng | Máu tổ còn | Thời gian | Cua trên sân | Tiền dư | Lượt còi | Sát thương chính | Lọt tổ (40 trận) |
|---|---|---|---|---|---|---|---|---|
| 1 | 100% | 20.0 | 0:54 | 5.0 | 174 | 0.0 | Lính 82%, Pháo 18% | không |
| 2 | 100% | 20.0 | 3:14 | 6.1 | 236 | 0.0 | Pháo 68%, Lính 17% | không |
| 3 | 100% | 19.5 | 2:33 | 6.1 | 221 | 0.1 | Pháo 69%, Khiên 21% | Giáp Đá 5, Trinh Sát 4 |
| 4 | 100% | 20.0 | 4:42 | 5.6 | 358 | 0.0 | Pháo 44%, Lính 24% | không |
| 5 | 100% | 19.8 | 4:53 | 7.3 | 300 | 0.2 | Pháo 48%, Đại Bác 29% | Giáp Đá 3 |
| 6 | 100% | 19.9 | 4:28 | 5.6 | 438 | 1.5 | Pháo 54%, Đại Bác 16% | Giáp Đá 1 |
| 7 | 100% | 20.0 | 3:23 | 8.6 | 356 | 0.0 | Lính 55%, Pháo 27% | không |
| 8 | 100% | 17.8 | 5:00 | 6.8 | 469 | 2.2 | Pháo 44%, Đại Bác 34% | Trinh Sát 22, Giáp Đá 16 |
| 9 | 100% | 18.4 | 6:06 | 7.5 | 443 | 0.5 | Pháo 34%, Lính 18% | Giáp Đá 21 |
| 10 | 100% | 17.9 | 8:26 | 6.0 | 565 | 1.1 | Đại Bác 52%, Pháo 35% | Giáp Đá 28 |
| 11 | 100% | 12.8 | 6:41 | 6.8 | 398 | 2.8 | Pháo 38%, Đại Bác 28% | Giáp Đá 74, Trinh Sát 24 |
| 12 | 100% | 18.6 | 5:05 | 7.0 | 447 | 2.0 | Pháo 41%, Khiên 15% | Giáp Đá 19, Trinh Sát 1 |
| 13 | 100% | 19.9 | 7:09 | 8.0 | 451 | 2.6 | Pháo 30%, Khiên 22% | Giáp Đá 2 |
| 14 | 100% | 10.5 | 10:15 | 6.0 | 567 | 2.5 | Đại Bác 39%, Pháo 33% | Tái Sinh 80, Giáp Đá 73 |
| 15 | 100% | 13.9 | 10:08 | 7.2 | 604 | 1.1 | Đại Bác 57%, Pháo 24% | Giáp Đá 78, Tái Sinh 4 |
| 16 | 100% | 13.9 | 6:12 | 7.4 | 455 | 1.0 | Càng Nghiền 47%, Pháo 18% | Giáp Đá 81 |
| 17 | 100% | 18.0 | 8:41 | 8.5 | 578 | 0.5 | Đại Bác 33%, Càng Nghiền 22% | Giáp Đá 27 |
| 18 | 100% | 17.8 | 8:45 | 8.6 | 580 | 2.9 | Đại Bác 35%, Pháo 16% | Giáp Đá 30 |
| 19 | 85% | 8.9 | 10:29 | 8.2 | 476 | 1.7 | Đại Bác 37%, Pháo 26% | Tái Sinh 104, Giáp Đá 98 |
| 20 | 100% | 17.2 | 11:03 | 9.8 | 634 | 2.8 | Đại Bác 47%, Khiên 15% | Giáp Đá 37, Trinh Sát 1 |

### Sát thương trên mỗi Xu Cát

Tính trên cả trận, gồm mọi cấp nâng.

| Màn | Lính | Khiên | Pháo | Pháp Sư |
|---|---|---|---|---|
| 2 | 5.9 | 4.4 | 2.7 | · |
| 4 | 11.4 | 5.9 | 3.4 | · |
| 5 | 0.8 | 17.9 | 7.1 | 5.2 |
| 7 | 6.8 | 1.5 | 2.8 | · |
| 9 | 9.2 | 9.5 | 3.8 | 26.1 |
| 10 | 19.0 | 4.6 | 8.0 | · |
| 12 | 6.7 | 8.5 | 4.7 | · |
| 15 | 10.4 | 6.5 | 10.2 | 2.3 |
| 17 | 8.4 | 14.8 | 6.5 | 12.5 |
| 20 | 15.0 | 12.6 | 8.3 | 9.1 |

Cua Khiên thấp vì việc chính của nó là làm chậm và phá giáp, hai thứ không hiện trong số sát thương.

## Bốn lối chơi

| Màn | Chủ động | Rải, không nâng | Chỉ nâng một con | Ngẫu nhiên hợp lệ | Không dùng còi |
|---|---|---|---|---|---|
| 1 | 100% | 100% | 100% | 50% | chưa có còi |
| 2 | 100% | 100% | 60% | 95% | chưa có còi |
| 3 | 100% | 100% | 0% | 10% | 100% |
| 4 | 100% | 72% | 72% | 90% | 100% |
| 5 | 100% | 0% | 0% | 0% | 100% |
| 6 | 100% | 0% | 20% | 8% | 100% |
| 7 | 100% | 0% | 22% | 2% | 100% |
| 8 | 100% | 0% | 12% | 5% | 100% |
| 9 | 100% | 0% | 38% | 65% | 100% |
| 10 | 100% | 0% | 0% | 0% | 100% |
| 11 | 100% | 0% | 22% | 0% | 100% |
| 12 | 100% | 0% | 40% | 0% | 100% |
| 13 | 100% | 0% | 18% | 2% | 100% |
| 14 | 100% | 0% | 22% | 28% | 100% |
| 15 | 100% | 0% | 0% | 0% | 100% |
| 16 | 100% | 0% | 2% | 0% | 100% |
| 17 | 100% | 0% | 22% | 8% | 100% |
| 18 | 100% | 0% | 0% | 0% | 100% |
| 19 | 85% | 0% | 22% | 2% | 80% |
| 20 | 100% | 0% | 0% | 0% | 100% |

## Trùm: ba kế hoạch khác nhau

| Màn | Kế hoạch | Thắng | Máu tổ còn | Giây để hạ trùm |
|---|---|---|---|---|
| 5 | vùng + đại bác | 100% | 20.0 | 58 |
| 5 | axit + phá giáp | 70% | 20.0 | 79 |
| 5 | Lính + Khiên, không Pháo | 100% | 20.0 | 69 |
| 10 | vùng + đại bác | 90% | 19.7 | 99 |
| 10 | axit + phá giáp | 90% | 20.0 | 101 |
| 10 | Lính + Khiên, không Pháo | 100% | 18.2 | 80 |
| 15 | vùng + đại bác | 100% | 13.2 | 91 |
| 15 | axit + phá giáp | 100% | 13.1 | 106 |
| 15 | Lính + Khiên, không Pháo | 100% | 18.7 | 89 |
| 20 | vùng + đại bác | 100% | 17.3 | 80 |
| 20 | axit + phá giáp | 0% | 0.0 | 89 |
| 20 | Lính + Khiên, không Pháo | 100% | 20.0 | 70 |

Trùm cuối không hạ được bằng axit thuần: bot theo kế hoạch đó tới đợt 18 ở mọi trận rồi thua trùm. Tao để nguyên vì hai kế hoạch kia thắng 100%, và đó là chỗ duy nhất một lối chơi phải đổi bài.

## Tám nhánh của cua Thường

| Nhánh | Màn 4 | Màn 7 | Màn 9 | Màn 12 | Màn 14 | Màn 17 |
|---|---|---|---|---|---|---|
| Càng Quét | 100%, tổ 20 | 100%, tổ 20 | 100%, tổ 20 | 100%, tổ 20 | 100%, tổ 20 | 100%, tổ 20 |
| Càng Nghiền | 100%, tổ 20 | 100%, tổ 20 | 100%, tổ 20 | 100%, tổ 20 | 100%, tổ 19 | 100%, tổ 20 |
| Pháo Chùm | 100%, tổ 20 | 100%, tổ 12 | 100%, tổ 14 | 100%, tổ 4 | 100%, tổ 8 | 90%, tổ 3 |
| Đại Bác | 100%, tổ 20 | 100%, tổ 12 | 100%, tổ 16 | 100%, tổ 9 | 100%, tổ 7 | 100%, tổ 10 |
| Vọng Thành | 100%, tổ 20 | 100%, tổ 20 | 100%, tổ 20 | 100%, tổ 20 | 100%, tổ 16 | 100%, tổ 12 |
| Phá Giáp | 100%, tổ 20 | 100%, tổ 20 | 100%, tổ 20 | 100%, tổ 18 | 100%, tổ 15 | 80%, tổ 10 |
| Đầm Độc | 100%, tổ 20 | 100%, tổ 20 | 100%, tổ 19 | 100%, tổ 17 | 100%, tổ 15 | 100%, tổ 17 |
| Ăn Mòn | 100%, tổ 20 | 100%, tổ 20 | 100%, tổ 19 | 100%, tổ 17 | 100%, tổ 16 | 100%, tổ 20 |

## Đội có cua hiếm

| Đội | Màn 5 | Màn 8 | Màn 11 | Màn 14 | Màn 17 | Màn 20 |
|---|---|---|---|---|---|---|
| Bốn cua Thường | 100%, tổ 20 | 100%, tổ 18 | 100%, tổ 13 | 100%, tổ 11 | 100%, tổ 18 | 100%, tổ 17 |
| Băng + Cát | 100%, tổ 20 | 100%, tổ 20 | 100%, tổ 13 | 100%, tổ 12 | 100%, tổ 19 | 100%, tổ 13 |
| Sét + Nhật Thực | 0%, tổ 0 | 100%, tổ 18 | 100%, tổ 12 | 100%, tổ 11 | 100%, tổ 17 | 0%, tổ 0 |
| Đủ 5 hiếm | 100%, tổ 20 | 100%, tổ 20 | 100%, tổ 12 | 100%, tổ 11 | 100%, tổ 20 | 100%, tổ 14 |

Cua hiếm không tự động tốt hơn: đội Sét + Nhật Thực thua cả trùm đầu lẫn trùm cuối, và không đội hiếm nào vượt rõ bốn cua Thường ở màn 11 hay 14.

## Chế độ chơi lại

### Kỳ Cựu

| Màn | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19 | 20 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Thắng | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 80% | 100% | 100% | 60% | 90% | 100% | 100% | 100% | 60% | 100% |

### Thử thách

| Bài | Thắng | Máu tổ còn | Thời gian |
|---|---|---|---|
| 1 | 100% | 20.0 | 3:46 |
| 2 | 100% | 20.0 | 3:57 |
| 3 | 100% | 10.4 | 5:16 |
| 4 | 100% | 17.7 | 6:07 |
| 5 | 100% | 16.8 | 4:49 |
| 6 | 70% | 14.4 | 7:15 |
| 7 | 70% | 7.3 | 7:14 |
| 8 | 100% | 7.1 | 11:19 |

### Viễn Chinh

Bốn cua Thường dừng trung bình ở đợt 56.9, sau 37:01 ở 1×. Không trận nào trong 10 trận tới đợt 60. Vẫn còn đích để phá kỷ lục.

## Đã đổi gì so với đề bài, và vì sao

Trước khi đổi số, tao kiểm lại phần chọn mục tiêu, đạn, giáp và bảng chỉ số bằng unit test với số tự tính. Vấn đề nằm ở con số, không phải lỗi tính toán. Không có thay đổi nào kiểu nhân máu toàn game.

Với số gốc trong đề:

- Cua Pháo gây gần như 100% sát thương ở mọi màn; ba cua Thường còn lại không đáng tiền.
- Thu nhập mỗi đợt chỉ mua được khoảng một con, nên lựa chọn "đặt thêm hay nâng cấp" không tồn tại.
- Trùm 2, 3 và 4 không thể hạ được bằng cua Thường trước khi tới tổ.
- Viễn Chinh không khó lên sau đợt 10; Kỳ Cựu có bốn màn (11, 14, 16, 19) chỉ thắng 0 tới 50%.

### Tiền: đầu trận / thu nhập gốc mỗi đợt

| Màn | Đề bài | Hiện tại | | Màn | Đề bài | Hiện tại |
|---|---|---|---|---|---|---|
| 1 | 300 / 55 | 330 / 70 | | 11 | 540 / 90 | 590 / 150 |
| 2 | 340 / 60 | 370 / 80 | | 12 | 560 / 95 | 620 / 155 |
| 3 | 360 / 65 | 400 / 85 | | 13 | 580 / 95 | 640 / 155 |
| 4 | 420 / 70 | 460 / 90 | | 14 | 600 / 100 | 660 / 165 |
| 5 | 450 / 75 | 500 / 105 | | 15 | 620 / 100 | 700 / 185 |
| 6 | 450 / 75 | 500 / 120 | | 16 | 620 / 105 | 720 / 195 |
| 7 | 470 / 80 | 520 / 130 | | 17 | 650 / 105 | 720 / 180 |
| 8 | 500 / 85 | 550 / 135 | | 18 | 680 / 110 | 750 / 185 |
| 9 | 500 / 85 | 550 / 135 | | 19 | 700 / 110 | 960 / 200 |
| 10 | 540 / 90 | 620 / 165 | | 20 | 740 / 115 | 980 / 235 |

### Cua Thường

| Cua | Đề bài | Hiện tại |
|---|---|---|
| Lính, gốc | 14 sát thương, tầm 88 | 20, tầm 95 |
| Lính A | 35, tầm 105 | 44, tầm 110 |
| Lính B | 95, tầm 100 | 122, tầm 108 |
| Khiên, giá | 130/90/170/290/470/760 | 120/90/160/280/460/740 |
| Khiên, gốc | 10, tầm 100, chậm 15% trong 0,7 s | 11, tầm 105, chậm 20% trong 1 s |
| Khiên A | 22, tầm 120 | 28, tầm 125 |
| Khiên B | 40, tầm 115 | 58, tầm 120 |
| Pháo, giá | 170/120/210/350/560/900 | 180/130/220/360/570/900 |
| Pháo, gốc | 30 mỗi 1,7 s, tầm 155 | 26 mỗi 1,9 s, tầm 150 |
| Pháo A | 82 mỗi 1,8 s, tầm 175, nổ 48 | 72 mỗi 1,9 s, tầm 170, nổ 46 |
| Pháp Sư, giá | 150/110/190/320/520/840 | 140/100/180/310/500/800 |
| Pháp Sư, gốc | 9 + axit 4/s | 12 + axit 9/s |
| Pháp Sư A | 20, vùng 35, axit 10/s | 22, vùng 38, axit 18/s |
| Pháp Sư B | 30 + axit 20/s | 38 + axit 36/s |

Bốn cua hiếm giữ nguyên số của đề bài.

### Trùm và chế độ

| Mục | Đề bài | Hiện tại |
|---|---|---|
| Máu trùm 1 / 2 / 3 / 4 | 4.200 / 10.000 / 18.000 / 30.000 | 4.200 / 6.500 / 10.500 / 14.500 |
| Kỳ Cựu | máu ×1,30, tiền ×0,95 | máu ×1,10, tiền ×1,35, tổ 10 |
| Thử thách 3 | 550 / 90 | 620 / 110 |
| Thử thách 6 | 750 / 150, trùm 14.000 | 800 / 170, trùm 8.000 |
| Thử thách 8 | 900 / 150, trùm 22.000 | 1.100 / 200, trùm 11.000 |
| Viễn Chinh, tiền | 600 / 100 | 640 / 130 |
| Viễn Chinh, máu tăng mỗi đợt | 6% tới đợt 30, sau đó ×1,035 | 8% tới đợt 30, sau đó ×1,07 |
| Trùm lặp sau đợt 40 | ×1,20 mỗi 10 đợt | ×1,25 |

Máu trùm mới khớp với bảng tính: trùm 4 cần trung bình 228 sát thương/giây suốt đường đi, trong khi tổng tiền cả trận mua được khoảng bảy Pháo Chùm. Số đầy đủ 20 màn (độ dài đường, giây tới tổ theo từng loại địch, tiền tích lũy, đội rẻ nhất, mật độ, thưởng) nằm ở `artifacts/worksheet.md`, sinh lại bằng `npm run validate:data`.

## Chạy lại

```powershell
npm run balance
```

Chạy một phần: `npm run balance -- --suite bosses`, hoặc `npm run balance -- --stages 19 --seeds 12`.
