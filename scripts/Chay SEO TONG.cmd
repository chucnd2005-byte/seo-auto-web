@echo off
rem Chay toan bo quy trinh SEO (workflow SEO TONG) ma khong can mo n8n.
curl -s -o nul http://127.0.0.1:5678/healthz
if errorlevel 1 (
  echo n8n chua chay. Hay mo "Mo n8n SEO" truoc.
  pause
  exit /b 1
)
curl -s -X POST http://127.0.0.1:5678/webhook/seo-all -H "Content-Type: application/json" -d "{}"
echo.
echo Da bat dau chay SEO TONG (khoang 3-5 phut). Xem ket qua trong Google Sheet hoac n8n tab Executions.
timeout /t 8
