# Giấy phép và nguồn gốc

## Đi kèm bản build

| Thành phần | Nguồn | Giấy phép |
|---|---|---|
| Mã game (`src/`) | Viết cho dự án này | Của chủ dự án |
| Font Baloo 2 (`@fontsource/baloo-2` 5.3.1) | Ek Type, đóng gói bởi Fontsource | SIL Open Font License 1.1 |
| Hình trong `public/assets/td/` | Tạo bằng công cụ sinh ảnh của GPT, ghi trong `delivery/td_v2/ASSET-README.md` | Theo điều khoản của dịch vụ đã dùng để tạo. Chưa có ai xác nhận quyền dùng thương mại; kiểm lại trước khi phát hành |
| 6 bản nhạc và toàn bộ hiệu ứng âm thanh | Soạn bằng dữ liệu nốt trong `src/audio/music.ts`, phát bằng bộ tổng hợp trong `src/audio/audio.ts` | Viết cho dự án này. Không dùng file thu âm hay sample bên ngoài |
| Biểu tượng giao diện, sóng nước, địa hình, 8 hiệu ứng vẽ bằng code | `src/ui/icons.ts`, `src/render/` | Viết cho dự án này |

Bản build không có thư viện runtime nào khác, không gọi dịch vụ ngoài, không gửi số liệu đi đâu.

## Chỉ dùng khi phát triển, không nằm trong bản build

| Gói | Phiên bản | Giấy phép |
|---|---|---|
| typescript | 7.1.2 | Apache-2.0 |
| vite | 8.4.4 | MIT |
| vitest | 5.1.2 | MIT |
| vite-node | 6.0.0 | MIT |
| playwright-core | 1.66.1 | Apache-2.0 |
| @types/node | 26.6.12 | MIT |

Phiên bản chính xác của mọi gói phụ thuộc nằm trong `package-lock.json`.

## Không nằm trong bản build

Hình của game cũ ở `public/assets/{bases,enemies,fx,icons,scenes,units}` và mã cũ ở `archive/crab-siege-v1/` được giữ trong repo để tham khảo. `vite.config.ts` loại chúng khỏi `dist/`.
