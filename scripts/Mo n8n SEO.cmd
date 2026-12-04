@echo off
rem Mo n8n: bat n8n neu chua chay, roi mo trinh duyet vao workflow SEO TONG.
curl -s -o nul http://127.0.0.1:5678/healthz
if not errorlevel 1 goto open
start "n8n - dang bai SEO (dung tat cua so nay)" /min cmd /c "%~dp0start-n8n.cmd"
echo Dang khoi dong n8n, vui long doi khoang 30-60 giay...
:wait
timeout /t 3 /nobreak >nul
curl -s -o nul http://127.0.0.1:5678/healthz
if errorlevel 1 goto wait
:open
start "" "http://localhost:5678/workflow/SemMasterAll000"
