@echo off
cd /d "%~dp0"
rem Cai hoac cap nhat thu vien (nhanh neu khong co gi thay doi).
call npm install --no-audit --no-fund --loglevel=error
if errorlevel 1 (
  echo.
  echo npm install that bai. Ban da cai Node.js chua? https://nodejs.org/
  pause
  exit /b 1
)

rem Mo trang dieu khien (Chrome) trong cua so rieng, van chay toc do day du khi bi che
rem (vi du boi game toan man hinh). Normally Windows tells the browser the
rem window is hidden and the browser throttles or pauses it. These flags only take effect
rem in a separate browser profile (data\browser), so it gets its own window and process.
set "URL=http://localhost:8417"
set "BROWSER="
if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" set "BROWSER=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not defined BROWSER if exist "%LocalAppData%\Google\Chrome\Application\chrome.exe" set "BROWSER=%LocalAppData%\Google\Chrome\Application\chrome.exe"
if not defined BROWSER if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" set "BROWSER=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if not defined BROWSER if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" set "BROWSER=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"

if defined BROWSER (
  start "" "%BROWSER%" --app=%URL% --user-data-dir="%~dp0data\browser" --no-first-run --no-default-browser-check ^
    --disable-features=CalculateNativeWinOcclusion --disable-backgrounding-occluded-windows ^
    --disable-renderer-backgrounding --disable-background-timer-throttling ^
    --autoplay-policy=no-user-gesture-required
) else (
  start "" %URL%
)
node bridge.js
pause
