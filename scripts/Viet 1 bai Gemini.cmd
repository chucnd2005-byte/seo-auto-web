@echo off
rem Nho Gemini viet ngay 1 bai vao tab HangDoi (khong can doi 6h sang).
curl -s -X POST http://127.0.0.1:5678/webhook/seo-8 -H "Content-Type: application/json" -d "{}" || (echo n8n chua chay. Hay mo "Mo n8n SEO" truoc. & pause & exit /b 1)
echo.
echo Gemini dang viet bai (khoang 1-2 phut). Bai se nam trong tab HangDoi.
timeout /t 8
