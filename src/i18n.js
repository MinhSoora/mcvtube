// Centralised Vietnamese text for the whole studio. Every user-facing string lives here so the
// wording stays consistent; code only refers to keys: t('toast.skinLoaded', { label }).
// Technical terms people know in English (OBS, Browser Source, webcam, FPS, overlay, voxel,
// WebSocket) are kept on purpose. A key "tip.<name>" is shown as the hover tooltip of control "<name>".

const vi = {
  // ------------------------------------------------------------------ app / HUD
  'app.title': 'Minecraft VTuber Studio',
  'app.guiTitle': 'Minecraft VTuber Studio  ·  Nhấn H để ẩn',
  'app.loading': 'Đang tải…',
  'app.error': 'Lỗi: {msg}',
  'app.dropHint': 'Thả ảnh skin PNG, ảnh/video nền hoặc tệp cài đặt vào đây',
  'app.webcamTag': 'webcam',
  'app.mouth': '👄 Miệng',
  'app.micLevel': 'Mức âm thanh micro',
  'app.faceMouthLevel': 'Độ mở miệng từ theo dõi khuôn mặt',
  'app.fileSkin': 'Chọn ảnh skin Minecraft',

  // ------------------------------------------------------------------ status line
  'status.ready': 'Sẵn sàng. Mở mục “Theo dõi khuôn mặt” và bấm Bật webcam.',
  'status.starting': 'Đang bật webcam…',
  'status.tracking': 'Đang theo dõi · {fps} fps{arms}',
  'status.armsSome': ' · tay: {sides}',
  'status.armsNone': ' · tay: ngoài khung hình',
  'status.faceLost': 'Mất khuôn mặt: giữ tư thế cuối cho đến khi tìm lại được',
  'status.noFace': 'Không thấy khuôn mặt. Kiểm tra ánh sáng và nhìn thẳng vào camera.',
  'status.trackLoadFail': 'Không tải được bộ theo dõi khuôn mặt: {msg}',
  'status.armsLoading': 'Đang tải bộ theo dõi tay ({quality})…',
  'status.camStopped': 'Đã tắt webcam',
  'status.camDenied': 'Bạn đã từ chối quyền dùng webcam. Hãy cho phép camera trên thanh địa chỉ rồi thử lại.',
  'status.camError': 'Lỗi webcam: {msg}',
  'side.left': 'Trái',
  'side.right': 'Phải',

  // ------------------------------------------------------------------ mouth HUD
  'mouth.closed': 'ngậm',
  'mouth.talking': 'đang nói',
  'mouth.loud': 'to',
  'mouth.clickMic': 'bấm vào trang để bật micro',

  // ------------------------------------------------------------------ preview tag
  'preview.tracking': '● đang theo dõi  ·  quay {yaw}  gật {pitch}  nghiêng {roll}',
  'preview.blink': '  ·  chớp mắt',
  'preview.lostHold': '◌ mất khuôn mặt: giữ tư thế',
  'preview.noFace': '◌ không thấy mặt',

  // ------------------------------------------------------------------ FPS counter
  'fps.render': 'Hiển thị <b>{n}</b> fps',
  'fps.tracking': 'Theo dõi <b>{n}</b> fps',
  'fps.webcam': 'Webcam {w}×{h} @ {fps}',
  'fps.face': 'Khuôn mặt {ms} ms',
  'fps.body': ' · Cơ thể {ms} ms',

  // ------------------------------------------------------------------ toasts
  'toast.copiedUrl': 'Đã sao chép {url}. Trong OBS, thêm nguồn Browser Source và dán URL này vào',
  'toast.copyPrompt': 'Sao chép URL này vào nguồn Browser Source của OBS:',
  'toast.fastPreset': 'Đã áp dụng cấu hình nhanh: bộ theo dõi cơ thể Lite, theo dõi tay mỗi 2 khung hình, độ phân giải 75%, tắt bóng đổ',
  'toast.camSlow': 'Webcam của bạn đang chạy {fps} fps. Nó không hỗ trợ {want} fps ở độ phân giải này',
  'toast.camLost': 'Webcam bị Windows hoặc ứng dụng khác tắt. Đang kết nối lại…',
  'toast.camBack': 'Đã kết nối lại webcam',
  'toast.skinLoaded': 'Đã tải {label}{slim}{faces}',
  'toast.slim': ' (phát hiện tay nhỏ - slim)',
  'toast.facesKept': '. Khuôn mặt bạn đã vẽ được giữ nguyên (bấm “Tự tạo lại” trong trình chỉnh sửa khuôn mặt để làm lại)',
  'toast.skinName': 'skin của {name}',
  'toast.typeUsername': 'Hãy nhập tên người chơi trước',
  'toast.builtinSkin': 'Đang dùng skin có sẵn',
  'toast.obsBgFail': 'OBS sẽ không nhận được ảnh nền này: {msg}',
  'toast.bgSet': 'Đã đặt nền là {name}',
  'toast.bgImage': 'ảnh',
  'toast.bgUrlInvalid': 'Hãy dán liên kết bắt đầu bằng http:// hoặc https://',
  'toast.bgFromLink': 'Đã đặt nền từ liên kết',
  'toast.bgRemoved': 'Đã xoá ảnh nền',
  'toast.bgFail': 'Không dùng được ảnh nền này: {msg}',
  'toast.micClick': 'Hãy bấm vào bất kỳ đâu trên trang để bật micro',
  'toast.micDenied': 'Bạn đã từ chối quyền dùng micro. Hãy cho phép trên thanh địa chỉ.',
  'toast.micError': 'Lỗi micro: {msg}',
  'toast.armsFail': 'Không tải được bộ theo dõi tay: {msg}',
  'toast.calibrateFirst': 'Hãy bật webcam và nhìn thẳng vào camera trước',
  'toast.calibrated': 'Đã hiệu chỉnh: đây là tư thế trung tính của bạn',
  'toast.importFail': 'Không nhập được: {msg}',
  'toast.cameraDenied': 'Chưa có quyền dùng webcam',

  // ------------------------------------------------------------------ dialogs
  'confirm.resetAll': 'Đặt lại toàn bộ cài đặt về mặc định? (Skin của bạn vẫn được giữ.)',
  'confirm.replaceFaces': 'Thay toàn bộ khuôn mặt bạn đã vẽ bằng khuôn mặt tự động?',

  // ------------------------------------------------------------------ default names
  'cam.default': 'Camera mặc định',
  'cam.n': 'Camera {n}',
  'mic.default': 'Micro mặc định',
  'mic.n': 'Micro {n}',

  // ------------------------------------------------------------------ errors from helpers
  'err.notSkin': 'Không phải skin Minecraft: cần 64×64 hoặc 64×32 (hoặc bội số HD), nhưng ảnh là {w}×{h}',
  'err.imageLoad': 'Không tải được ảnh',
  'err.badUsername': 'Tên người chơi Minecraft không hợp lệ',
  'err.skinLookup': 'Tra cứu skin thất bại ({status})',
  'err.notImageVideo': 'Tệp này không phải ảnh hoặc video',
  'err.serverBg': 'Máy chủ từ chối ảnh nền ({status})',

  // ------------------------------------------------------------------ GUI folders
  'f.skin': 'Skin',
  'f.model': 'Mô hình',
  'f.faces': 'Biểu cảm (khuôn mặt)',
  'f.nametag': 'Bảng tên',
  'f.mouth': 'Miệng (micro + khuôn mặt)',
  'f.track': 'Theo dõi khuôn mặt',
  'f.arms': 'Theo dõi tay & bàn tay',
  'f.idle': 'Hoạt ảnh nghỉ',
  'f.light': 'Ánh sáng',
  'f.scene': 'Cảnh & camera',
  'f.obs': 'OBS (Browser Source)',
  'f.perf': 'Hiệu năng',
  'f.presets': 'Lưu / nạp cài đặt',

  // ------------------------------------------------------------------ GUI: skin
  'skin.upload': '📁 Tải ảnh skin PNG…',
  'skin.username': 'Tên người chơi Minecraft',
  'skin.fetch': '⬇ Lấy skin từ tên người chơi',
  'skin.arms': 'Độ rộng tay',
  'skin.armsAuto': 'Tự nhận diện',
  'skin.armsClassic': 'Classic (4px)',
  'skin.armsSlim': 'Slim (3px)',
  'skin.reset': 'Dùng skin có sẵn',
  'tip.skin.upload': 'Chọn tệp skin Minecraft 64×64 (hoặc 64×32). Bạn cũng có thể kéo thả tệp vào trang.',
  'tip.skin.username': 'Chỉ dùng để tải skin công khai của tài khoản Minecraft Java.',

  // ------------------------------------------------------------------ GUI: model
  'model.voxelSize': 'Kích thước voxel',
  'model.showOuter': 'Lớp ngoài (mũ/áo khoác)',
  'model.outerStyle': 'Kiểu lớp ngoài',
  'model.outerVoxel': 'Voxel 3D',
  'model.outerFlat': 'Phẳng (như bản gốc)',
  'model.outerThickness': 'Độ dày lớp ngoài',
  'model.shading': 'Đổ bóng',
  'model.shadingLit': 'Có ánh sáng',
  'model.shadingUnlit': 'Không ánh sáng (màu phẳng)',
  'model.roughness': 'Độ nhám bề mặt',
  'model.showLegs': 'Hiện chân',
  'model.elbows': 'Khuỷu tay có thể gập',
  'model.elbowRow': 'Hàng khớp khuỷu (0 = vai)',
  'model.scale': 'Tỉ lệ mô hình',
  'tip.model.elbows': 'Cho phép cẳng tay gập lại khi theo dõi tay.',

  // ------------------------------------------------------------------ GUI: faces
  'faces.open': '✏️ Mở trình chỉnh sửa khuôn mặt',

  // ------------------------------------------------------------------ GUI: nametag
  'tag.enabled': 'Hiện bảng tên',
  'tag.text': 'Văn bản thay thế',
  'tag.mode': 'Kiểu gắn',
  'tag.modeStatic': 'Cố định (luôn quay về camera)',
  'tag.modeRotate': 'Xoay (theo hướng đầu)',
  'tag.modeFlat': 'Phẳng 3D (gắn vào đầu)',
  'tag.font': 'Phông chữ',
  'tag.fontMc': 'Minecraft',
  'tag.fontClean': 'Gọn gàng',
  'tag.scale': 'Kích thước',
  'tag.offsetY': 'Độ cao trên đầu',
  'tag.fontSize': 'Độ nét chữ',
  'tag.color': 'Màu chữ',
  'tag.bgColor': 'Màu nền',
  'tag.bgAlpha': 'Độ đục của nền',
  'tag.shadow': 'Bóng đổ của chữ',
  'tip.tag.text': 'Để trống để dùng tên người chơi Minecraft.',

  // ------------------------------------------------------------------ GUI: mouth / mic
  'mic.source': 'Nguồn điều khiển miệng',
  'mic.srcEither': 'Micro hoặc khuôn mặt (một trong hai)',
  'mic.srcBoth': 'Micro và khuôn mặt phải cùng đồng ý',
  'mic.srcMic': 'Chỉ micro',
  'mic.srcFace': 'Chỉ theo dõi khuôn mặt',
  'mic.start': '▶ Bật micro',
  'mic.stop': '■ Tắt micro',
  'mic.device': 'Micro',
  'mic.gain': 'Tăng âm micro (dB)',
  'mic.quietDb': 'Ngưỡng đang nói (dB)',
  'mic.loudDb': 'Ngưỡng nói to (dB)',
  'mic.faceQuiet': 'Khuôn mặt: ngưỡng đang nói',
  'mic.faceLoud': 'Khuôn mặt: ngưỡng há rộng',
  'mic.holdMs': 'Giữ miệng mở (ms)',
  'mic.noise': 'Khử ồn',

  // ------------------------------------------------------------------ GUI: tracking
  'trk.start': '▶ Bật webcam',
  'trk.stop': '■ Tắt webcam',
  'trk.camAuto': '📐 Tự canh góc camera (nhìn thẳng màn hình rồi bấm)',
  'tip.trk.camAuto': 'Nhìn thẳng vào màn hình/hướng bạn muốn nhân vật nhìn thẳng, rồi bấm. Góc camera lệch được tính và bù lại cho cả đầu lẫn tay.',
  'trk.camYaw': 'Camera lệch trái/phải (°)',
  'tip.trk.camYaw': 'Camera đặt lệch sang một bên so với mặt bạn. Chỉnh đến khi bạn nhìn thẳng thì nhân vật nhìn thẳng. Bù cho cả đầu và tay.',
  'trk.camPitch': 'Camera cao/thấp (°)',
  'tip.trk.camPitch': 'Camera đặt cao hoặc thấp hơn mặt bạn (ví dụ laptop đặt thấp).',
  'trk.camRoll': 'Camera nghiêng ngang (°)',
  'tip.trk.camRoll': 'Camera bị xoay/nghiêng sang một bên.',
  'toast.camCalibrated': 'Đã canh góc camera: lệch {yaw}°, cao/thấp {pitch}°, nghiêng {roll}°',
  'trk.device': 'Camera',
  'trk.calibrate': '🎯 Hiệu chỉnh (nhìn thẳng phía trước)',
  'trk.showPreview': 'Hiện xem trước webcam',
  'trk.overlay': 'Lớp phủ theo dõi',
  'trk.ovContours': 'Viền khuôn mặt',
  'trk.ovMesh': 'Lưới đầy đủ',
  'trk.ovPoints': 'Điểm',
  'trk.ovOff': 'Tắt',
  'trk.previewSize': 'Kích thước xem trước',
  'trk.small': 'Nhỏ',
  'trk.medium': 'Vừa',
  'trk.large': 'Lớn',
  'trk.previewOnStream': 'Giữ xem trước khi ẩn giao diện',
  'trk.mirror': 'Lật gương (như soi gương)',
  'trk.smoothing': 'Độ mượt',
  'trk.headSensitivity': 'Độ nhạy đầu',
  'trk.maxSpeed': 'Tốc độ quay đầu tối đa',
  'trk.returnAfter': 'Mất mặt: về giữa sau (giây, 0 = không)',
  'trk.pitchInvert': 'Đảo chiều gật đầu',
  'trk.bodyFollow': 'Thân theo đầu',
  'trk.lean': 'Độ nghiêng người',
  'trk.blinkThreshold': 'Ngưỡng chớp mắt',
  'trk.winks': 'Tách riêng hai mắt (nháy mắt)',
  'tip.trk.start': 'Chrome sẽ xin quyền dùng webcam. Chỉ trang điều khiển này dùng webcam; OBS chỉ nhận dữ liệu.',
  'tip.trk.calibrate': 'Ngồi thẳng, nhìn vào camera rồi bấm (hoặc nhấn phím C) để đặt tư thế trung tính.',
  'tip.trk.mirror': 'Bật nếu bạn muốn nhân vật làm theo như khi soi gương.',
  'tip.trk.smoothing': 'Cao hơn = mượt hơn nhưng chậm hơn.',
  'tip.trk.blinkThreshold': 'Thấp hơn = chớp mắt dễ nhận hơn.',
  'tip.trk.previewOnStream': 'Giữ khung xem trước webcam khi bạn nhấn H.',

  // ------------------------------------------------------------------ GUI: arms
  'arm.enabled': 'Theo dõi tay',
  'arm.quality': 'Bộ theo dõi cơ thể',
  'arm.lite': 'Lite (nhanh)',
  'arm.full': 'Full (chính xác hơn)',
  'arm.aim': 'Khi không có khuỷu: tay hướng tới',
  'arm.aimWrist': 'Vai → cổ tay',
  'arm.aimElbow': 'Vai → khuỷu tay',
  'arm.handTwist': 'Xoay bàn tay làm xoắn tay',
  'arm.twistAmount': 'Mức xoắn',
  'arm.twistOffset': 'Độ lệch xoắn bàn tay (°)',
  'arm.depth': 'Tầm với trước/sau',
  'arm.smoothing': 'Độ mượt của tay',
  'arm.strict': 'Ẩn tay khi không chắc chắn',
  'tip.arm.strict': 'Chỉ hiện tay khi cả vai–khuỷu–cổ tay đều rõ, độ dài xương hợp lý và không nhảy bất thường; nếu không thì coi như không có tay (tư thế nghỉ).',
  'arm.minVisibility': 'Độ hiển thị tối thiểu',
  'tip.arm.enabled': 'Cần đứng/ngồi đủ xa để thấy vai và tay trong khung hình.',
  'tip.arm.minVisibility': 'Dưới ngưỡng này, tay được coi là ngoài khung hình và về tư thế nghỉ.',

  // ------------------------------------------------------------------ GUI: idle animation
  'idle.breathing': 'Nhịp thở',
  'idle.idleSway': 'Đung đưa tay',
  'idle.talkBob': 'Đầu lắc khi nói',
  'idle.elbowBend': 'Độ gập khuỷu khi nghỉ (°)',

  // ------------------------------------------------------------------ GUI: lighting
  'light.exposure': 'Độ phơi sáng',
  'light.ambientColor': 'Màu ánh sáng môi trường',
  'light.ambientIntensity': 'Cường độ môi trường',
  'light.skyColor': 'Màu bầu trời',
  'light.groundColor': 'Màu phản chiếu mặt đất',
  'light.hemiIntensity': 'Cường độ trời/đất',
  'light.shadows': 'Bóng đổ',
  'light.showHelpers': 'Hiện vị trí đèn',
  'light.addDir': '＋ Thêm đèn hướng',
  'light.addPoint': '＋ Thêm đèn điểm',
  'light.dirName': 'Đèn hướng {n}',
  'light.pointName': 'Đèn điểm {n}',
  'light.key': 'Đèn chính',
  'light.fill': 'Đèn phụ',
  'light.rim': 'Đèn viền',
  'light.on': 'Bật',
  'light.color': 'Màu',
  'light.intensity': 'Cường độ',
  'light.x': 'Vị trí X (trái/phải)',
  'light.y': 'Vị trí Y (độ cao)',
  'light.z': 'Vị trí Z (trước/sau)',
  'light.castShadow': 'Đổ bóng',
  'light.range': 'Phạm vi (0 = vô hạn)',
  'light.remove': '🗑 Xoá đèn',

  // ------------------------------------------------------------------ GUI: scene
  'scene.background': 'Nền',
  'scene.bgColorOpt': 'Màu đơn sắc',
  'scene.bgImageOpt': 'Ảnh / video',
  'scene.bgTransparent': 'Trong suốt',
  'scene.bgColor': 'Màu nền',
  'scene.upload': '🖼 Tải ảnh / video nền…',
  'scene.url': '…hoặc URL ảnh',
  'scene.useUrl': 'Dùng URL ảnh',
  'scene.fit': 'Cách vừa ảnh',
  'scene.fitCover': 'Lấp đầy (cắt)',
  'scene.fitContain': 'Vừa khung (viền đen)',
  'scene.fitStretch': 'Kéo giãn',
  'scene.fitCenter': 'Giữa (kích thước gốc)',
  'scene.fitTile': 'Lát gạch',
  'scene.blur': 'Làm mờ ảnh',
  'scene.dim': 'Làm tối ảnh',
  'scene.remove': '✕ Xoá ảnh nền',
  'scene.floor': 'Bóng trên sàn',
  'scene.fov': 'Góc nhìn (FOV)',
  'scene.viewHead': '📷 Cận đầu',
  'scene.viewUpper': '📷 Nửa thân trên',
  'scene.viewFull': '📷 Toàn thân',
  'scene.lock': 'Khoá góc nhìn POV (phím L)',
  'tip.scene.lock': 'Giữ nguyên góc nhìn hiện tại: không xoay, kéo hay phóng to được nữa. Link OBS cũng giữ đúng góc này.',
  'lock.on': '🔒 Đã khoá góc nhìn (L)',
  'lock.off': '🔓 Khoá góc nhìn (L)',
  'tip.lock': 'Khoá/mở khoá góc nhìn POV (phím L)',
  'toast.lockOn': 'Đã khoá góc nhìn: không xoay được nữa. Bấm L để mở khoá.',
  'toast.lockOff': 'Đã mở khoá góc nhìn',
  'scene.bgGreen': 'Chroma key (xanh/đỏ/…)',
  'scene.chromaPreset': 'Màu chroma key',
  'tip.scene.chromaPreset': 'Dùng với nền “Chroma key”: chọn màu rồi thêm bộ lọc Chroma Key trong OBS (Window Capture) để xoá nền.',
  'scene.chromaGreen': 'Xanh lá (#00ff00)',
  'scene.chromaBlue': 'Xanh dương (#0000ff)',
  'scene.chromaRed': 'Đỏ (#ff0000)',
  'scene.chromaMagenta': 'Hồng tím (#ff00ff)',
  'scene.chromaCustom': 'Tuỳ chọn…',
  'scene.chromaColor': 'Màu chroma tuỳ chọn',

  // ------------------------------------------------------------------ GUI: OBS
  'obs.overlays': 'Overlay trong OBS',
  'obs.url': 'URL Browser Source',
  'obs.linkCopy': '🔗 Sao chép link OBS (trang /obs, nền trong suốt)',
  'tip.obs.linkCopy': 'Tạo link Browser Source từ trang này: giữ skin, cài đặt và góc nhìn hiện tại, tự bật webcam trong OBS. Không cần chạy bridge. Đổi cài đặt thì sao chép link mới.',
  'obs.linkOpen': '👁 Mở thử trang OBS',
  'obs.retry': 'Thử lại',
  'obs.panelHint': 'Trang OBS: nền trong suốt, chỉ có nhân vật. Trong OBS bấm chuột phải nguồn → Tương tác để đổi camera.',
  'toast.obsLinkCopied': 'Đã sao chép link OBS (~{n} KB). Dán vào Browser Source trong OBS.',
  'toast.obsLinkFail': 'Không tạo được link OBS: {msg}',
  'obs.copy': '📋 Sao chép URL overlay',
  'obs.transparent': 'Nền trong suốt trong OBS',
  'obs.bridge': 'Cầu nối (Chrome → OBS)',
  'obs.latency': 'Độ trễ cầu nối',
  'obs.guide': '📖 Hướng dẫn kết nối OBS',
  'obs.stOff': 'chưa kết nối cầu nối',
  'obs.stConnecting': 'đang kết nối…',
  'obs.stReconnecting': 'mất kết nối, đang thử lại (lần {n})…',
  'obs.stNone': 'chưa có overlay nào',
  'obs.stN': '{n} overlay đã kết nối ✔',
  'obs.bridgeOk': 'đã kết nối ✔',
  'obs.bridgeDown': 'chưa chạy — hãy chạy start.bat hoặc npm start',
  'obs.protocolMismatch': 'Phiên bản cầu nối không khớp (máy chủ v{server}). Hãy khởi động lại máy chủ sau khi cập nhật.',
  'obs.bridgeLostToast': 'Mất kết nối cầu nối tới OBS. Đang tự kết nối lại…',
  'obs.bridgeBackToast': 'Đã kết nối lại cầu nối',
  'tip.obs.url': 'Dán URL này vào nguồn Browser Source của OBS. Overlay không dùng webcam.',
  'tip.obs.overlays': 'Số trang overlay (OBS) đang nhận dữ liệu từ trang điều khiển này.',
  'tip.obs.bridge': 'Kết nối WebSocket cục bộ (127.0.0.1) giữa Chrome và OBS, có kiểm tra nhịp tim và tự kết nối lại.',
  'tip.obs.transparent': 'Overlay luôn chỉ vẽ nhân vật; tuỳ chọn này bỏ qua màu/ảnh nền của cảnh.',
  'obs.guideText':
    'CÁCH 1 — LINK /obs (không cần cài gì, dùng được trên Vercel)\n' +
    '• Bấm “Sao chép link OBS”, trong OBS: Sources → + → Browser, dán vào URL.\n' +
    '• Trang /obs tự bật webcam (nền trong suốt, chỉ có nhân vật), giữ skin, cài đặt và góc nhìn đã khoá. Nếu cần đổi camera: chuột phải nguồn → Tương tác.\n' +
    '• Đổi skin/cài đặt trên trang chính thì sao chép link mới.\n\n' +
    'CÁCH 2 — CẦU NỐI (Chrome → OBS)\n\n' +
    '1. Giữ cửa sổ máy chủ (start.bat hoặc npm start) luôn mở.\n' +
    '2. Mở {page} bằng Google Chrome, nhập skin, bấm “Bật webcam” và cho phép quyền camera.\n' +
    '3. Trong OBS: Sources → + → Browser.\n' +
    '4. URL: {url}\n' +
    '5. Đặt Width/Height bằng độ phân giải cảnh (ví dụ 1920×1080). Không cần tick “Shutdown source when not visible”.\n' +
    '6. Để trống phần Custom CSS hoặc xoá dòng nền mặc định; nền overlay luôn trong suốt.\n\n' +
    'Overlay KHÔNG xin quyền webcam và không chạy bộ theo dõi riêng: mọi dữ liệu theo dõi đến từ Chrome qua cầu nối WebSocket cục bộ (127.0.0.1). ' +
    'Hãy giữ tab Chrome điều khiển mở. Mục “Overlay trong OBS” sẽ hiện ✔ khi OBS đã nhận dữ liệu.',

  // ------------------------------------------------------------------ GUI: performance
  'perf.showFps': 'Hiện bộ đếm FPS',
  'perf.fast': '⚡ Cấu hình nhanh (máy yếu)',
  'perf.cameraFps': 'Tốc độ khung hình webcam',
  'perf.fps60': '60 fps (nếu webcam hỗ trợ)',
  'perf.cameraRes': 'Độ phân giải webcam',
  'perf.res480': '640×480 (nhanh hơn)',
  'perf.res720': '1280×720',
  'perf.bodyEvery': 'Theo dõi tay chạy',
  'perf.every1': 'Mọi khung hình',
  'perf.every2': 'Mỗi 2 khung hình',
  'perf.every3': 'Mỗi 3 khung hình',
  'perf.renderScale': 'Độ phân giải hiển thị',
  'perf.maxFps': 'FPS hiển thị tối đa',
  'perf.matchDisplay': 'Theo màn hình',
  'perf.shadowSize': 'Chất lượng bóng đổ',
  'perf.shLow': 'Thấp (512)',
  'perf.shMed': 'Vừa (1024)',
  'perf.shHigh': 'Cao (2048)',
  'perf.shUltra': 'Cực cao (4096)',

  // ------------------------------------------------------------------ GUI: presets
  'preset.export': '💾 Xuất tệp cài đặt',
  'preset.import': '📂 Nhập tệp cài đặt',
  'preset.reset': '↺ Đặt lại tất cả',

  // ------------------------------------------------------------------ face editor
  'fe.title': 'Trình chỉnh sửa khuôn mặt',
  'fe.sub': 'vẽ từng biểu cảm',
  'fe.close': 'Đóng',
  'fe.neutral': '😐 Bình thường',
  'fe.blink': '😑 Nhắm mắt',
  'fe.mouthQuiet': '🙂 Đang nói',
  'fe.mouthLoud': '😮 Nói to',
  'fe.neutralHelp': 'Luôn được áp dụng. Đổi khuôn mặt mặc định ở đây mà không cần sửa tệp skin.',
  'fe.blinkHelp': 'Hiện khi bạn chớp mắt. Nửa trái của lưới là một mắt, nửa phải là mắt còn lại nên vẫn nháy mắt được.',
  'fe.mouthQuietHelp': 'Hiện khi micro nghe bạn đang nói.',
  'fe.mouthLoudHelp': 'Hiện khi bạn nói to. Để trống để dùng lại khuôn mặt “Đang nói”.',
  'fe.paint': '✏️ Vẽ',
  'fe.paintTip': 'Vẽ (chuột trái)',
  'fe.erase': '🧽 Dùng skin',
  'fe.eraseTip': 'Quay về skin (chuột phải)',
  'fe.pick': '💧 Chấm màu',
  'fe.pickTip': 'Chấm màu (Alt + bấm)',
  'fe.colorTip': 'Màu vẽ',
  'fe.copyFrom': 'Sao chép từ…',
  'fe.clear': 'Xoá khuôn mặt này',
  'fe.preview': 'Hiện lên mô hình khi chỉnh sửa',
  'fe.auto': 'Tự tạo lại',
  'fe.autoTip': 'Đoán lại mắt và miệng từ skin',
  'fe.hint': 'Ô có dấu góc là ô bạn đã vẽ cho khuôn mặt này. Các ô còn lại lấy từ skin.<br>Chuột trái để vẽ, chuột phải để quay về skin, Alt + bấm để chấm màu.',
};

const dict = vi;

/** Look up a key and fill {placeholders}. A missing key shows the key itself so gaps are easy to spot. */
export function t(key, vars) {
  let s = dict[key];
  if (s === undefined) { console.warn(`i18n: missing key "${key}"`); return key; }
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
  return s;
}

/** Tooltip text for a control key, or '' when none is defined. */
export function tip(key) { return dict[`tip.${key}`] || ''; }

/** Translate the static text of index.html: elements with data-i18n (text), data-i18n-html, data-i18n-title. */
export function translatePage(root = document) {
  root.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-title]').forEach((el) => { el.title = t(el.dataset.i18nTitle); });
  document.title = t('app.title');
}
