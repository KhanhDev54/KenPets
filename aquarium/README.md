# Hồ Thủy Sinh

Bể cá thủy sinh chill chạy trên desktop. Cá bơi, cây đung đưa, rêu treo, tia nắng, có đồng hồ, nhạc nền và ghi chú.
Toàn bộ hình ảnh và âm thanh được vẽ/tạo bằng code (canvas + WebAudio), không dùng ảnh hay nhạc của ai khác.

## Chơi thế nào

- **Nhấn vào bể** để thả thức ăn. Cá đói sẽ bơi tới ăn. Rê chuột lên cá để xem no/đói.
- Thức ăn thừa nằm dưới nền lâu sẽ thành cặn, cá cũng thải ra cặn. Nước bẩn dần, rêu mọc lên kính, nước bay hơi.
- **Dọn bể**: bật lên rồi giữ chuột và lau lên rêu / cặn dưới nền.
- **Thay nước**: rút bớt nước rồi châm nước mới, nước trong lại.
- **Tự chăm**: bể tự cho ăn, lau rêu, hút cặn và thay nước khi cần.
- Cá không bao giờ chết. Khi tắt app, thời gian vẫn trôi (tối đa 2 ngày) nên lúc mở lại cá sẽ hơi đói, bể hơi bẩn.

Thanh công cụ: Cá và cây (thêm/bớt 5 loài cá, trồng thêm cây), Bối cảnh (Rừng nhiệt đới, Đá Iwagumi, Đầm rêu),
Ánh sáng (theo giờ thật, ngày, hoàng hôn, đêm, độ sáng), Đồng hồ, Âm nhạc, Ghi chú (ghim lên bể), Sắp xếp (bố cục mới),
Hình nền (toàn màn hình ẩn công cụ, lưu ảnh PNG), Dọn bể, Thay nước, Tự chăm.

Phím tắt: `F11` toàn màn hình, `Esc` thoát chế độ hình nền / đóng bảng. Nháy đúp cũng thoát chế độ hình nền.

Dữ liệu (cá, độ sạch, cài đặt, ghi chú) lưu trong `localStorage` của app.

## Chạy

```bash
cd aquarium
npm install
npm start          # mở bằng Electron
```

Hoặc mở thẳng `src/index.html` qua một web server tĩnh (`npm run web`).

## Đóng gói

```bash
npm run dist:win    # release/HoThuySinh 0.1.0.exe (portable) và .zip
npm run dist:linux  # AppImage
npm run dist:mac    # dmg (cần chạy trên macOS)
```

## Cấu trúc

- `main.cjs` — cửa sổ Electron (không có Node trong trang, sandbox bật).
- `src/js/scape.js` — nền nước, đá, nền cát, thảm cây, cây thủy sinh, rêu treo, 3 bối cảnh.
- `src/js/fish.js` — 5 loài cá (betta, đĩa, bảy màu, vàng, neon): hình vẽ và cách bơi.
- `src/js/audio.js` — nhạc nền tự tạo.
- `src/js/app.js` — vòng lặp, trạng thái bể, thanh công cụ, lưu dữ liệu.

App này độc lập với KenPets (`apps/desktop`): có `package.json` riêng, không nằm trong pnpm workspace,
nên không ảnh hưởng build/CI của app pet.
