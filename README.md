# Minecraft VTuber Engine
## Original Project: https://github.com/niam-n/minecraft-vtuber

> 🇻🇳 Hướng dẫn tiếng Việt (kiến trúc Chrome → OBS, cài đặt, host tĩnh, kiểm thử): xem [README.vi.md](README.vi.md). The studio UI is now in Vietnamese with a white-pink Sakura theme.

Webcam face and arm tracking that drives a 3D voxel model built from any Minecraft skin.

## Images
<img width="92" height="80" alt="image" src="https://github.com/user-attachments/assets/fd60c484-dc3f-41b7-8514-1bd04814c425" />
<img width="120" height="80" alt="image" src="https://github.com/user-attachments/assets/eafa9cbd-6fe8-44a0-8ac4-7f2d9d412561" />
<img width="60" height="80" alt="image" src="https://github.com/user-attachments/assets/b40a3961-f3f7-4953-ab58-ebafadf1cfad" />
<img width="120" height="80" alt="image" src="https://github.com/user-attachments/assets/14dfa413-58ae-456d-98e7-da8efba5872e" />
<img width="120" height="80" alt="image" src="https://github.com/user-attachments/assets/0592ae00-1aea-41c3-95f1-8f397b822f93" />



<img width="2529" height="1350" alt="image" src="https://github.com/user-attachments/assets/a177f481-4ecb-45d1-bc90-542a954ee5c8" />




## Installation

### Requirements
- **[Node.js](https://nodejs.org/) 18 or newer.** It's used only to install the libraries and run a small local web server. Choose the LTS installer, and check it worked with `node --version`.
- **Google Chrome or Microsoft Edge.** Other browsers haven't been tested.
- **A webcam.** A **microphone** is optional, for mouth movement.
- **An internet connection for the first run**, to download the libraries and, unless you download them yourself (see below), the tracking models.

### Steps
1. **Get the code.** Clone the repository, or download it as a ZIP and extract it somewhere, for example `Documents\Minecraft VTuber`.
   ```
   git clone <repository-url> "Minecraft VTuber"
   cd "Minecraft VTuber"
   ```
2. **Install the libraries** (three.js, MediaPipe and lil-gui go into `node_modules/`):
   ```
   npm install
   ```
   On Windows you can skip this step, because `start.bat` runs it automatically every time it starts.
3. **Optional: download the tracking models for offline use.** Without them the app downloads the models from Google each time it starts. Run these from the project folder:
   ```
   mkdir models
   curl -L -o models/face_landmarker.task https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task
   curl -L -o models/pose_landmarker_lite.task https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task
   curl -L -o models/pose_landmarker_full.task https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task
   ```
   In Windows PowerShell, the default on Windows 10 and 11, type `curl.exe` instead of `curl`; there, `curl` runs a different command. Command Prompt, macOS and Linux use `curl` as shown.

### Running it
- **Windows:** double-click **`start.bat`**. It starts the server and opens the app in its own Chrome or Edge window. That window keeps running at full speed when a fullscreen game covers it (see *Fullscreen games* below). It uses its own browser profile, stored in `data/browser`, so the first time it asks again for camera and mic permission.
- **Any system:** run `npm start`, then open http://localhost:8417.

Keep the terminal window open while you use the app, and press Ctrl+C in it to stop. The first time you start the webcam and microphone, the browser asks for permission. Click **Allow**.

You must open the page through the server. Opening `index.html` directly won't work, because browsers only allow webcam access on `localhost` or `https`.

### Updating
Pull or download the new version, run `npm install` again, then restart. Your settings, skin, painted faces and background are stored in the browser, so they're kept.

### Troubleshooting
- **`EADDRINUSE` error when starting:** another copy is probably already running, so close that terminal window. Or use a different port: `PORT=9000 npm start` (macOS/Linux) or `set PORT=9000 && npm start` (Windows Command Prompt).
- **Webcam permission denied:** click the camera icon in the address bar, allow the camera and the microphone, then reload.
- **Webcam is black or won't start:** another app (OBS, Discord, Zoom, Teams) may be using it. Close that app, or in OBS use the browser window instead of capturing the webcam directly.
- **"Face tracking failed to load":** you're offline and the models aren't in `models/`. Connect to the internet once, or download them (step 3).
- **Fullscreen games (e.g. Minecraft) stop the tracking:** when a window is covered, Windows tells the browser it's hidden, and the browser slows down or pauses that page, including the webcam. Open the app with `start.bat`, whose window is launched with that turned off. If you open the app in a normal browser tab instead, put it on a second monitor, or play in windowed or borderless mode. If Windows or another app does switch the webcam off, the app reconnects to it by itself.
- **Low FPS:** see *Performance* under *Using it*, and make sure hardware acceleration is on in your browser settings.

## Using it
- **Skin:** drag a skin PNG onto the page, use *Upload skin PNG*, or type a username and click *Load skin from username*. 64×64, legacy 64×32 and HD skins all work. Slim arms are detected automatically.
- **Nametag:** *Nametag → Show nametag* puts a Minecraft-style name above the head. It shows your *Minecraft username* from the Skin section (or "Player" if that is empty); type something into *Override text* to show a different name. *Font* switches between a Minecraft-style pixel font (Monocraft) and a clean font. *Attach mode* chooses whether it always faces the camera, turns with the head, or is fixed to the head in 3D. *Text sharpness* only changes how crisp the text is, not its size (use *Size* for that).
- **Tracking:** *Face tracking → Start webcam*, look straight at the camera, then click *Calibrate* (or press **C**). The webcam preview shows what the tracker sees: white dots along your face outline, eyes, brows and lips, and a red arrow for head direction. The dots turn orange while the face is lost.
- **Arms & hands:** the arms have a fake elbow (*Model → Bendable elbows*). One pixel row of the arm stretches over the bend, and *Elbow joint row* picks which row. Body tracking aims the upper arm from your shoulder to your elbow and bends the forearm toward your wrist. Rotating your hand twists the forearm. With elbows off, the whole arm is one rigid block pointing at your wrist. When an arm leaves the frame it eases back to its idle pose, so sit far enough back that your arms are visible if you want to use them. Tracked arms are drawn in blue on the webcam preview.
- **Losing the face** (for example, turning too far): the model holds its last pose until tracking comes back, then turns smoothly back. One-frame tracking glitches are ignored, and *Max head turn speed* limits how fast the head can move. Set *Face lost: re-centre after* if you'd rather it drift back to centre after some seconds.
- **Faces:** *Expressions → Open face editor* lets you paint the head's front for each state: **Normal**, **Eyes closed**, **Talking** and **Loud**. Painted squares replace the skin there, and empty squares show the skin. Starter faces are guessed from your skin, and the model shows the face you're editing while you paint.
- **Mouth:** in *Mouth (mic + face)*, choose a *Mouth source*: mic only, face tracking only, **either** (mic or face can open it; the default) or **must agree** (it opens only when the mic hears you *and* your mouth is open, so background noise and keyboard clicks are ignored). If one input isn't available, for example your face leaves the frame, the other one is used. The meter shows a mic bar and a face bar, each with white and red marks for its *talking* and *loud* thresholds. Set the mic's talking mark just above your background noise.
- **Blinks** come from the webcam. Turn on *Separate eyes (winks)* so each half of the *Eyes closed* face closes on its own.
- **Look:** *Model* has voxel size, outer-layer style and depth, and shading. *Lighting* has exposure, ambient and sky light, and add/remove lights with colour, intensity, position and shadows.
- **Performance:** turn on *Performance → Show FPS counter* to see render FPS, tracking FPS, what your webcam actually delivers, and how many milliseconds the face and body trackers take. *Fast preset* applies the cheap options in one click. You can also ask for a 60 fps webcam, run arm tracking every 2nd or 3rd frame, lower the render resolution, cap the render FPS and set shadow quality. Keep the browser window visible while streaming, because browsers slow down hidden windows.
- **Background:** *Scene & camera → Background → Image / video*. Upload any image (PNG, JPG, GIF, WebP) or a looping video, or paste an image URL. You can choose fill, fit, stretch, centre or tile, and add blur and darken. Dropping a file onto the page works too: skin-sized PNGs (64×64 or 64×32) load as the skin, and anything else becomes the background. The background is saved in the browser and included in exported settings files.
- **H** hides all UI. Drag to orbit, scroll to zoom, right-drag to pan.

## Streaming with OBS

### Browser Source (recommended)
The app has two pages that stay in sync through the local server:
- **Control page**, http://localhost:8417, in Chrome or Edge. It runs your webcam, mic and tracking and has all the settings.
- **Overlay page**, http://localhost:8417/overlay, in OBS. It shows only the model, with a transparent background, and follows the control page live.

Setup:
1. Start the app and open the control page. Get the webcam (and mic) running, and set everything up there.
2. In OBS: **Sources → + → Browser**.
   - **URL:** `http://localhost:8417/overlay`. The panel's *OBS (Browser Source) → Copy overlay URL* copies it for you.
   - **Width/Height:** your canvas size, e.g. `1920` × `1080`.
   - Leave **Shutdown source when not visible** and **Refresh browser when scene becomes active** unchecked.
3. The control page's *OBS* section should now say **1 connected ✔**.

Notes:
- **Keep the control page running while you stream.** It does the tracking. Open it with `start.bat` so it keeps tracking under a fullscreen game. Minimised or covered, it tracks at about 30 fps.
- **Changes show up live:** skin, faces, lighting, camera angle, background and so on. Drag the camera in the control page to frame the shot.
- **Background:** OBS gets a transparent background by default, so your OBS scene shows behind the model. Untick *Transparent background in OBS* to use the app's colour or image background instead.
- **No webcam access in OBS:** OBS never touches your webcam for this, so it doesn't fight Discord or Zoom for the camera.
- **Shared storage:** settings, skin, painted faces and background are also stored by the server in `data/`. That's how OBS, which has its own separate browser storage, gets them.

### Window Capture (alternative — works with the Vercel/static copy, no bridge needed)
Set the background to **Green screen** (or an image), press **H** to hide the UI, and add a **Window Capture** of the browser window in OBS. With green screen, add a **Chroma Key** filter.

Add `?greenscreen` (or `?gs`) to the page's URL to get this automatically: green background and the UI already hidden, no clicking needed — handy for a public link (e.g. your Vercel URL) that should be ready for OBS the moment it opens. For example `https://your-project.vercel.app/?greenscreen`. It doesn't overwrite your saved settings; it only applies while that parameter is in the URL. Press **H** any time to bring the UI back.

The webcam and mic turn back on automatically if they were on last time. Use *Save / load settings* to export everything to a file, including the skin and background.

## Publishing to GitHub and Vercel

```
git init                      # if the folder isn't a git repo yet
git add -A
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/<your-account>/<your-repo>.git
git push -u origin main
```

Create an empty repository on GitHub first (**New repository**, don't tick "Add a README"), then swap in `<your-account>/<your-repo>` above.

The repo already includes a `vercel.json` (it runs `npm install` at build time, then serves the whole folder as a static site, including the `/node_modules` paths `index.html`'s import map needs, and rewrites `/overlay` to `index.html`). To deploy:

1. Go to [vercel.com/new](https://vercel.com/new), sign in, and import the GitHub repo you just pushed.
2. Leave the Framework Preset as **Other** — Vercel picks up `vercel.json` automatically (Build Command `node scripts/build-static.js`, Output Directory `dist`). Nothing else to change.
3. Click **Deploy**. You'll get a URL like `https://your-repo.vercel.app`.

**What static hosting can't do:** it can't run a persistent WebSocket server, so the `bridge.js` bridge still has to run on your own PC for the webcam → OBS link to work. Treat the Vercel site as a copy of the interface you can open from anywhere, pointed at your local helper:

1. Run the local helper with your Vercel origin allowed: `ALLOWED_ORIGINS="https://your-repo.vercel.app" npm start` (Windows CMD: `set ALLOWED_ORIGINS=https://your-repo.vercel.app && npm start`).
2. Open the Vercel page with `?bridge=127.0.0.1:8417` (remembered afterwards; `?bridge=off` clears it). It connects to `ws://127.0.0.1:8417/ws`.
3. The OBS Browser Source URL needs the same parameter if you're using the hosted copy.

Note: some Chrome versions ask for a "local network access" permission when an https page connects to `127.0.0.1`. If you only run everything on one PC (the common case), skip Vercel and just use `npm start`/`start.bat` on `localhost` as described above.

## Hosting it publicly on a VPS (anyone can open it)

Unlike the Vercel copy above, this runs the real `bridge.js`, including the webcam↔OBS bridge, reachable from the internet — anyone who opens the URL gets their own working camera, skin and settings. Each visitor's browser is automatically given its own private "room" (a random id kept in `localStorage`), so strangers never see or overwrite each other's setup; a room's saved data is deleted automatically after it's been idle a while (default 72h, see `ROOM_TTL_HOURS` below).

Requirements: a VPS with a public IP (DigitalOcean, Linode, Hetzner, a home server with a forwarded port, etc.) and a domain name pointed at it. A domain is not optional: Chrome only allows camera access on `https://` or `http://localhost`, never on a bare IP address, so you need a real TLS certificate.

1. **Get the code onto the VPS** and install Node 18+ and dependencies:
   ```
   git clone <your-repo-url> /opt/minecraft-vtuber
   cd /opt/minecraft-vtuber
   npm install
   ```
2. **Run the app on loopback only** (safer — the reverse proxy below is the only thing exposed to the internet). The included [`deploy/minecraft-vtuber.service`](deploy/minecraft-vtuber.service) systemd unit does this and keeps it running; edit the `ALLOWED_ORIGINS` line to your domain, then:
   ```
   sudo cp deploy/minecraft-vtuber.service /etc/systemd/system/
   sudo systemctl daemon-reload
   sudo systemctl enable --now minecraft-vtuber
   ```
3. **Put a TLS reverse proxy in front of it.** [`deploy/Caddyfile`](deploy/Caddyfile) does this in a few lines with [Caddy](https://caddyserver.com/) (free, automatic Let's Encrypt certificate, and it forwards WebSocket upgrades with no extra config). Edit the domain in it, then on the VPS:
   ```
   sudo apt install -y caddy        # or see caddyserver.com for your distro
   sudo cp deploy/Caddyfile /etc/caddy/Caddyfile
   sudo systemctl restart caddy
   ```
   (Any other reverse proxy works too — nginx, Traefik — as long as it terminates TLS, proxies `/ws` as a WebSocket, and rewrites the `Host` header it sends to the app back to `127.0.0.1:8417`, matching what `ALLOWED_ORIGINS` and the Caddyfile comments explain.)
4. **Open firewall ports 80 and 443** (`sudo ufw allow 80,443/tcp` on Ubuntu) and make sure your domain's DNS A record points at the VPS.
5. Visit `https://your-domain.example` — webcam and avatar work immediately. The OBS Browser Source URL (copied from the *OBS* panel) carries that visitor's room id, so a streamer's own OBS always follows their own control page, never anyone else's.

Tuning for a public server (environment variables, also settable in the systemd file): `MAX_ROOMS` (default 500) caps how many distinct visitors' data is kept at once; `ROOM_TTL_HOURS` (default 72) is how long an idle room's data is kept before it's deleted; `MAX_BACKGROUND_BYTES` (default 60 MB) caps each room's uploaded background file. None of this is authentication — anyone with the link can use the app — so if you want to restrict who can reach it, add HTTP basic auth or an allowlist in the reverse proxy (Caddy: a `basic_auth` directive) rather than in the Node app.

## Files
- `src/model.js`: turns the skin into voxel geometry and rigs it. The head is rebuilt for each expression
- `src/faces.js` / `src/editor.js`: expression faces and the pixel editor
- `src/audio.js`: mic level and the mouth open/loud gate
- `src/tracking.js`: webcam, MediaPipe Face Landmarker and Pose Landmarker, plus head-pose smoothing
- `src/arms.js`: body landmarks to arm rotations (upper arm, elbow hinge, hand twist)
- `src/skin.js`: skin loading, legacy conversion, slim detection and the built-in placeholder skin
- `src/scene.js`: renderer, camera, background and lights
- `src/background.js`: background image/video, stored in IndexedDB
- `src/sync.js`: each browser's room id, shared state and the live link between the control page and OBS overlays
- `bridge.js`: web server; stores each room's state in `data/rooms/<room>/` and relays tracking to that room's overlays over a WebSocket
- `src/ui.js`: the settings panel
- `src/nametag.js`: the nametag above the head
- `assets/fonts/Monocraft.ttf`: the Minecraft-style nametag font, [Monocraft](https://github.com/IdreesInc/Monocraft) by Idrees Hassan, licensed under the SIL Open Font License 1.1 (see `assets/fonts/Monocraft-LICENSE.txt`)
- `models/*.task`: the face and body tracking models. They're not in git; if they're missing the app downloads them from Google
- `deploy/Caddyfile`, `deploy/minecraft-vtuber.service`: config for hosting the app publicly on a VPS (see *Hosting it publicly on a VPS*)

## Lock POV, chroma-key backgrounds and the standalone `/obs` page

- **Lock POV**: press **L** (or the 🔒 button, bottom right) to freeze the view: no more orbit/pan/zoom. The locked camera is saved and carried to OBS.
- **Background**: *Scene & camera → Background*: solid colour (any colour), image/video (PNG works, transparency shows the colour behind it), **Chroma key** (green / blue / red / magenta / any custom colour, then add a Chroma Key filter in OBS on a Window Capture) or transparent. `?gs=blue`, `?gs=red`, `?gs=ff00aa` open the page UI-less with that colour.
- **`/obs` page (works on Vercel, no bridge needed)**: in the OBS folder click **Copy OBS link**, then in OBS add a *Browser* source and paste it. The page is transparent with only the character, keeps your skin, settings and locked view (all stored in the link after `#c=`), and starts its own webcam (and mic if it was on). To choose a different camera in OBS: right-click the source → *Interact*. Changed something? Copy the link again.

**Camera**: the webcam is requested as soon as the page opens. If it cannot be opened (permission denied, no camera, camera busy) a red banner stays on screen and the app retries every 3 seconds. The default background is now transparent (shown as a checkerboard on the main page), so the `/obs` Browser Source needs no Chroma Key.

**Mouth fit**: *Faces* has Mouth width / height (%), up-down and left-right position (fractions of a Minecraft pixel) and a layer choice. "Top" paints the mouth on both skin layers so a hat/beard/mask layer can never hide it.
