# Minecraft VTuber Studio (tiếng Việt)
## Original Project: https://github.com/niam-n/minecraft-vtuber

Theo dõi khuôn mặt, mắt, miệng, đầu, tay và cánh tay bằng webcam để điều khiển nhân vật 3D voxel dựng từ skin Minecraft.
Giao diện studio tiếng Việt, tông trắng – hồng Sakura. Nhân vật Minecraft giữ nguyên diện mạo gốc.

## Kiến trúc Chrome → OBS

```
 Chrome (trang điều khiển)                     OBS (Browser Source)
 ┌───────────────────────────┐                ┌─────────────────────────┐
 │ webcam + MediaPipe        │   WebSocket    │ /overlay                │
 │ (mặt, mắt, miệng, đầu,    │  127.0.0.1     │ không webcam            │
 │  tay, cánh tay)           ├──────────────▶ │ không bộ theo dõi       │
 │ tạo tham số hoạt ảnh      │  bridge.js     │ chỉ vẽ nhân vật 3D,     │
 └───────────────────────────┘  (Node + ws)   │ nền trong suốt          │
                                              └─────────────────────────┘
```

- **Chrome là bộ điều khiển duy nhất**: xin quyền webcam, chạy MediaPipe và tính tư thế.
- **OBS chỉ là màn hình hiển thị**: trang `/overlay` nhận tham số hoạt ảnh qua cầu nối, không xin quyền webcam và không khởi tạo bộ theo dõi thứ hai.
- **Cầu nối** là `bridge.js` (Node.js + thư viện `ws`), chỉ lắng nghe `127.0.0.1`. Nó cũng lưu skin/cài đặt để OBS (có bộ nhớ trình duyệt riêng) nhận cùng cấu hình.
- Dữ liệu truyền đi: góc đầu (quay/gật/nghiêng), độ nghiêng người, chớp mắt trái/phải, mức mở miệng và đang nói, quaternion vai và khuỷu của hai tay (đã gồm xoay bàn tay), cờ mất khuôn mặt, vị trí camera; kèm số thứ tự và phiên bản giao thức.
- **Độ bền**: ping nhịp tim mỗi 4 giây (quá 10 giây không phản hồi thì tự đóng và nối lại); tự kết nối lại với độ trễ tăng dần (0,5 s → 5 s); server dọn socket chết mỗi 10 giây; trạng thái cầu nối hiển thị ở góc dưới bên phải và trong mục “OBS (Browser Source)”. Nếu mất Chrome hoặc cầu nối, overlay tự về tư thế nghỉ thay vì đứng hình.

## Cài đặt

Cần **Node.js 18+**, **Google Chrome** và một webcam (micro là tuỳ chọn).

```
npm install
npm start
```

Trên Windows có thể bấm đúp `start.bat`. Giữ cửa sổ terminal luôn mở.

## Dùng với OBS

1. Mở **http://localhost:8417** bằng **Google Chrome**.
2. Mục **Skin**: tải ảnh skin PNG (hoặc nhập tên người chơi).
3. Mục **Theo dõi khuôn mặt** → **▶ Bật webcam**, bấm **Cho phép** khi Chrome hỏi quyền camera. Mục **Theo dõi tay & bàn tay** bật sẵn.
4. Trong OBS: **Sources → + → Browser**, URL `http://localhost:8417/overlay` (nút **📋 Sao chép URL overlay** sẽ chép giúp), đặt Width/Height theo cảnh (ví dụ 1920×1080).
5. Nhãn dưới cùng bên phải của trang điều khiển chuyển **xanh lá** khi OBS đã nhận dữ liệu. Giữ tab Chrome điều khiển mở trong lúc stream.

Phím tắt: **H** ẩn/hiện giao diện, **C** hiệu chỉnh tư thế trung tính.

### Cách khác: Window Capture + phông xanh (dùng được với bản host tĩnh trên Vercel, không cần cầu nối)

Nếu chỉ host bản tĩnh trên Vercel (không chạy `bridge.js`), vẫn stream được qua OBS bằng cách này thay vì Browser Source:

1. Mục **Scene & camera → Background**, chọn **Phông xanh** (hoặc tự chọn 1 ảnh/màu nền).
2. Bấm **H** để ẩn hết giao diện (chỉ còn nhân vật).
3. Trong OBS: **Sources → + → Window Capture**, chọn cửa sổ Chrome đang mở trang này.
4. Thêm filter **Chroma Key** lên nguồn đó (nếu dùng phông xanh).

Mẹo: thêm `?greenscreen` (hoặc `?gs`) vào cuối URL để trang tự chọn phông xanh và tự ẩn giao diện ngay khi mở, không cần bấm gì — tiện khi chia sẻ 1 link Vercel công khai đã sẵn sàng để OBS capture, ví dụ `https://ten-du-an-cua-ban.vercel.app/?greenscreen`. Tham số này không lưu lại cài đặt của bạn, chỉ áp dụng khi URL còn tham số đó; bấm **H** bất cứ lúc nào để hiện lại giao diện.

## Đưa lên GitHub

```
git init                      # nếu thư mục chưa phải git repo
git add -A
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/<tai-khoan>/<ten-repo>.git
git push -u origin main
```

Tạo repo rỗng trên GitHub trước (nút **New repository**, không tick "Add a README") rồi thay `<tai-khoan>/<ten-repo>` ở trên.

## Host trang tĩnh trên Vercel

Repo đã có sẵn `vercel.json` (chạy `npm install` lúc build rồi phục vụ toàn bộ thư mục làm site tĩnh, kể cả `/node_modules` mà `index.html` cần, và chuyển `/overlay` về `index.html`). Để deploy:

1. Vào [vercel.com](https://vercel.com/new), đăng nhập, chọn **Import Project** rồi chọn repo GitHub vừa push.
2. Framework Preset để **Other** — Vercel sẽ tự nhận `vercel.json` (Build Command `npm install`, Output Directory `.`). Không cần sửa gì thêm.
3. Bấm **Deploy**. Xong sẽ có URL dạng `https://ten-repo.vercel.app`.

**Việc hosting tĩnh không làm được:** nó không chạy WebSocket server bền vững, nên cầu nối `bridge.js` vẫn phải chạy trên máy bạn để webcam → OBS hoạt động. Dùng site Vercel như một bản sao giao diện có thể mở từ bất kỳ đâu, nối về helper cục bộ:

1. Chạy helper cục bộ trên máy: `ALLOWED_ORIGINS="https://ten-repo.vercel.app" npm start` (Windows CMD: `set ALLOWED_ORIGINS=https://ten-repo.vercel.app && npm start`).
2. Mở trang Vercel với `?bridge=127.0.0.1:8417` (được ghi nhớ; `?bridge=off` để xoá). Trang sẽ nối tới `ws://127.0.0.1:8417/ws`.
3. URL cho OBS cũng phải có tham số này nếu bạn dùng bản host ngoài.

Lưu ý: một số phiên bản Chrome yêu cầu cấp quyền “truy cập mạng cục bộ” khi trang https kết nối tới `127.0.0.1`. Nếu chỉ cần chạy toàn bộ trên một máy (cách phổ biến nhất), bỏ qua Vercel và dùng `npm start`/`start.bat` ở `localhost` như trên là đủ.

## Chạy công khai trên VPS (public IP, ai cũng vào dùng được)

Khác với bản Vercel ở trên, cách này chạy đúng `bridge.js` thật, bao gồm cả cầu nối webcam↔OBS, và mở ra Internet — ai mở link cũng có webcam, skin, cài đặt của riêng họ. Mỗi trình duyệt khi vào trang sẽ tự được cấp một **phòng (room)** riêng (một id ngẫu nhiên lưu trong `localStorage`), nên người lạ không thấy và không ghi đè lên cài đặt của nhau; dữ liệu một phòng không dùng tới sẽ tự xoá sau một thời gian (mặc định 72 giờ, xem `ROOM_TTL_HOURS` bên dưới).

Cần: một VPS có IP tĩnh công khai (DigitalOcean, Linode, Hetzner, máy ở nhà mở port...) và một tên miền trỏ vào đó. Tên miền là bắt buộc, không phải tuỳ chọn: Chrome chỉ cho phép dùng webcam trên `https://` hoặc `http://localhost`, không bao giờ cho phép trên địa chỉ IP trần, nên cần chứng chỉ TLS thật.

1. **Đưa mã nguồn lên VPS** rồi cài Node 18+ và thư viện:
   ```
   git clone <url-repo-cua-ban> /opt/minecraft-vtuber
   cd /opt/minecraft-vtuber
   npm install
   ```
2. **Chạy app chỉ trên loopback** (an toàn hơn — reverse proxy bên dưới mới là thứ duy nhất mở ra Internet). File systemd có sẵn [`deploy/minecraft-vtuber.service`](deploy/minecraft-vtuber.service) làm việc này và giữ cho app luôn chạy; sửa dòng `ALLOWED_ORIGINS` thành tên miền của bạn rồi:
   ```
   sudo cp deploy/minecraft-vtuber.service /etc/systemd/system/
   sudo systemctl daemon-reload
   sudo systemctl enable --now minecraft-vtuber
   ```
3. **Đặt reverse proxy TLS phía trước.** File [`deploy/Caddyfile`](deploy/Caddyfile) làm việc này chỉ trong vài dòng với [Caddy](https://caddyserver.com/) (miễn phí, tự xin chứng chỉ Let's Encrypt, tự chuyển tiếp WebSocket không cần cấu hình thêm). Sửa tên miền trong file rồi trên VPS:
   ```
   sudo apt install -y caddy        # hoặc xem caddyserver.com cho bản phân phối của bạn
   sudo cp deploy/Caddyfile /etc/caddy/Caddyfile
   sudo systemctl restart caddy
   ```
   (Dùng reverse proxy khác cũng được — nginx, Traefik — miễn là nó xử lý TLS, chuyển tiếp `/ws` dạng WebSocket, và ghi đè header `Host` gửi tới app thành `127.0.0.1:8417`, như chú thích trong Caddyfile.)
4. **Mở cổng tường lửa 80 và 443** (`sudo ufw allow 80,443/tcp` trên Ubuntu) và đảm bảo bản ghi DNS A của tên miền trỏ đúng IP của VPS.
5. Vào `https://ten-mien-cua-ban.example` — webcam và nhân vật hoạt động ngay. URL Browser Source cho OBS (sao chép từ mục *OBS*) mang theo id phòng của người xem đó, nên OBS của mỗi streamer luôn theo đúng trang điều khiển của chính họ, không lẫn với người khác.

Các biến môi trường để điều chỉnh khi chạy công khai (đặt trong file systemd cũng được): `MAX_ROOMS` (mặc định 500) giới hạn số phòng/người dùng khác nhau được giữ cùng lúc; `ROOM_TTL_HOURS` (mặc định 72) là thời gian một phòng không hoạt động trước khi bị xoá; `MAX_BACKGROUND_BYTES` (mặc định 60 MB) giới hạn dung lượng ảnh/video nền mỗi phòng. Những thứ này không phải là xác thực đăng nhập — ai có link cũng dùng được — nên nếu muốn giới hạn người truy cập, hãy thêm HTTP basic auth hoặc allowlist ở reverse proxy (Caddy có chỉ thị `basic_auth`) thay vì sửa trong app Node.

## Kiểm thử

```
npm run test:bridge   # server cầu nối: Origin/Host, vai trò, chuyển tiếp, heartbeat, 127.0.0.1
npm run test:link     # client Link: nối lại tự động, heartbeat, socket treo
```

## Dịch và giao diện

- Toàn bộ chữ hiển thị nằm trong `src/i18n.js` (từ điển tập trung, khoá dạng `toast.skinLoaded`; khoá `tip.*` là tooltip).
- Giao diện Sakura nằm trong `src/theme.css`; trang `/overlay` luôn trong suốt và không hiện giao diện studio.

Phần còn lại của tài liệu gốc (tiếng Anh) nằm trong [README.md](README.md).

## Khoá POV, nền chroma key và trang `/obs` độc lập

- **Khoá POV**: bấm **L** (hoặc nút 🔒 góc dưới bên phải) để khoá góc nhìn: không xoay/kéo/zoom được nữa. Góc đã khoá được lưu và mang sang OBS.
- **Nền**: *Cảnh & camera → Nền*: màu đơn sắc (bất kỳ màu nào), ảnh/video (PNG được, phần trong suốt hiện màu nền), **Chroma key** (xanh lá / xanh dương / đỏ / hồng tím / màu tuỳ chọn, rồi thêm bộ lọc Chroma Key trong OBS cho Window Capture) hoặc trong suốt. `?gs=blue`, `?gs=red`, `?gs=ff00aa` mở trang không giao diện với màu đó.
- **Trang `/obs` (dùng được trên Vercel, không cần bridge)**: trong mục OBS bấm **Sao chép link OBS**, rồi trong OBS thêm nguồn *Browser* và dán vào. Trang trong suốt, chỉ có nhân vật, giữ skin, cài đặt và góc nhìn đã khoá (lưu trong link sau `#c=`), tự bật webcam (và micro nếu đang bật). Muốn chọn camera khác trong OBS: chuột phải nguồn → *Tương tác*. Đổi gì thì sao chép link mới.
