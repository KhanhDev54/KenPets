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

### Cá lớn lên và sinh sản

- 9 loài: betta, đĩa, bảy màu, vàng, neon, ông tiên, hồng kim, cá chuột (sống sát nền) và tép đỏ (bò dưới nền).
- Cá con mới nở to bằng khoảng 35% cá lớn và lớn hết cỡ sau khoảng 6 giờ nếu được ăn no (chọn **Nhịp nhanh ×20** thì khoảng 18 phút).
- Hai con trưởng thành cùng loài, đang no, nước sạch thì thỉnh thoảng sẽ tỏ tình (hiện tim) rồi sinh sản:
  bảy màu và hồng kim đẻ con; betta làm tổ bọt trên mặt nước; ông tiên, cá chuột, tép đẻ trứng dưới nền, khoảng 20 phút sau nở.
- Bể tối đa 60 con, mỗi loài tối đa 18. Có thể tắt sinh sản trong bảng **Cá và cây**. Rê chuột lên cá để xem tuổi và độ lớn.

### Cá dạo màn hình và nhắc cho cá ăn (chỉ bản desktop)

- Bảng **Cá dạo**: thả 1 đến 3 con cá to nhất trong bể ra bơi trên màn hình. Cửa sổ trong suốt, không chặn chuột, luôn nằm trên cùng.
- Bấm vào cá dạo để mở menu: cho cả bể ăn, mở bể, gọi cá về bể. Khi bể đói hoặc nước bẩn, cá dạo sẽ nói.
- Khi cá đói (tối đa 20 phút nhắc một lần) hoặc nước bẩn (tối đa 1 giờ một lần) mà bạn không đang xem bể,
  app hiện thông báo hệ thống và, nếu KenPets đang chạy, nhờ pet KenPets nói lời nhắc (qua IPC cục bộ, phương thức `pet.say`).
- Khi đang bật cá dạo, đóng cửa sổ bể chỉ ẩn nó xuống khay hệ thống. Thoát hẳn bằng menu của biểu tượng dưới khay.

Thanh công cụ: Cá và cây (thêm/bớt 9 loài, trồng thêm 7 loại cây, sinh sản), Bối cảnh (Rừng nhiệt đới, Đá Iwagumi, Đầm rêu,
Sông Amazon, Suối đá cuội, Vườn Hà Lan),
Ánh sáng (theo giờ thật, ngày, hoàng hôn, đêm, độ sáng), Đồng hồ, Âm nhạc, Ghi chú (ghim lên bể), Sắp xếp (bố cục mới),
Hình nền (toàn màn hình ẩn công cụ, lưu ảnh PNG), Dọn bể, Thay nước, Tự chăm, Cá dạo.

Phím tắt: `F11` toàn màn hình, `Esc` thoát chế độ hình nền / đóng bảng. Nháy đúp cũng thoát chế độ hình nền.

Dữ liệu (cá, trứng, độ sạch, cài đặt, ghi chú) lưu trong `localStorage` của app. Dữ liệu của bản 0.1 vẫn dùng được (cá cũ được tính là cá trưởng thành).

## Chạy

```bash
cd aquarium
npm install
npm start          # mở bằng Electron
```

Hoặc mở thẳng `src/index.html` qua một web server tĩnh (`npm run web`).

## Đóng gói

```bash
npm run dist:win    # release/HoThuySinh 0.2.0.exe (portable) và .zip
npm run dist:linux  # AppImage
npm run dist:mac    # dmg (cần chạy trên macOS)
```

## Cấu trúc

- `main.cjs` — tiến trình chính: cửa sổ bể, cửa sổ cá dạo, khay hệ thống, nhắc nhở (không có Node trong trang, sandbox bật).
- `preload.cjs` — cầu nối hẹp `window.aqHost` giữa trang và tiến trình chính.
- `kenpets.cjs` — gửi lời nhắc tới pet KenPets qua IPC cục bộ (đọc file discovery của KenPets; không chạy thì bỏ qua).
- `src/js/scape.js` — nền nước, đá, nền cát, sỏi, lá khô, thảm cây, 7 loại cây thủy sinh, rêu treo, 6 bối cảnh.
- `src/js/fish.js` — 9 loài cá/tép: hình vẽ, cách bơi, lớn lên.
- `src/pet.html`, `src/js/pet.js` — cá dạo màn hình.
- `assets/icon.png` — biểu tượng app (vẽ bằng chính code vẽ cá).
- `src/js/audio.js` — nhạc nền tự tạo.
- `src/js/app.js` — vòng lặp, trạng thái bể, thanh công cụ, lưu dữ liệu.

App này độc lập với KenPets (`apps/desktop`): có `package.json` riêng, không nằm trong pnpm workspace,
nên không ảnh hưởng build/CI của app pet.
