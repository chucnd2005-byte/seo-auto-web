@echo off
rem Khoi dong n8n (chi nghe tren may nay: http://localhost:5678) cho quy trinh SEO.
set GENERIC_TIMEZONE=Asia/Ho_Chi_Minh
set N8N_DIAGNOSTICS_ENABLED=false
set N8N_SECURE_COOKIE=false
set N8N_LISTEN_ADDRESS=127.0.0.1
title n8n - dang bai SEO
n8n start
