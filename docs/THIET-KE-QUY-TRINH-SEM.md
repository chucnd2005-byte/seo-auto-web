# Thiết kế quy trình SEO/SEM tự động (n8n) — maytracdia.store

Bám theo template 10 bước (khóa SEM 2026). Mỗi bước có 1 tab trong Google Sheet hàng đợi,
n8n làm phần lặp lại/thu thập số liệu, Claude làm phần phán đoán, chủ shop duyệt.

## Bản đồ từng bước

| Bước | Việc | Nguồn dữ liệu | Ai làm | Tự động? | Chi phí |
|---|---|---|---|---|---|
| 1–3 Scope, Goal, Resource | Phạm vi, mục tiêu, RACI | Template 10 bước | Chủ shop + Claude, 1 lần/quý | Không cần | 0 |
| 4 Insight TTM | Truth – Tension – Motivation | Câu hỏi khách qua Zalo/hotline, review | Sale ghi lại, Claude tổng hợp | Bán tự động (tab `Insight`) | 0 |
| 5 Intent | Intent thật theo SERP | Top 10 Google | **n8n** lấy SERP, Claude kết luận | Có (cần SERP API) | Serper: 2.500 lượt miễn phí |
| 6 Seed | Seed từ insight | Tab `Insight` | Claude | Thủ công nhanh | 0 |
| 7a Mở rộng | Seed → hàng trăm ứng viên | Google Autocomplete (gợi ý tìm kiếm) | **n8n** | Có | 0 |
| 7b Volume | Lượt tìm/tháng | Keyword Planner | Chủ shop xuất CSV → dán tab `KP_Import`, **n8n** gộp | Bán tự động | 0 (hoặc DataForSEO ~$0,06/1.000 từ, nạp tối thiểu $50) |
| 7c Chấm điểm KP | TP, RD, BV → KP theo vùng | Bảng tham số template | **n8n** (công thức) | Có | 0 |
| 8 Gom nhóm | 2 từ khóa trùng ≥ 3 URL top 10 → cùng nhóm | SERP | **n8n** (thuật toán trùng SERP), Claude đặt tên nhóm | Có (cần SERP API) | trong 2.500 lượt Serper |
| 9 Phân bổ | Nhóm → trang giữ / cập nhật / tạo mới | sitemap.xml + Search Console | **n8n** liệt kê trang hiện có, đối chiếu; chủ shop duyệt | Bán tự động | 0 |
| 9b Đối thủ | Top 3–5 đối thủ có gì / thiếu gì | Nội dung trang đối thủ | **n8n** tải trang, đếm chữ/H2/bảng/FAQ; Claude viết "làm tốt hơn ở đâu" | Bán tự động | 0 (Claude Pro) hoặc ~$0,05/nhóm (Claude API) |
| 10 Content plan + viết | Dàn ý, bài viết | Tab `ContentPlan` | Claude viết vào tab `HangDoi` | Thủ công (Claude Pro) hoặc tự động (Claude API) | 0 hoặc ~$0,10/bài |
| Đăng | Gửi API → nháp | Tab `HangDoi` | **n8n** (đã chạy) | Có | 0 |
| Đo lường | Thứ hạng, click, lượt bấm Zalo/Hotline | Search Console + bảng `contact_clicks` | **n8n** báo cáo tuần | Có | 0 |

Ước tính chi phí Claude API (giá tháng 12/2026: Sonnet 5.5 $2 / $10 mỗi 1 triệu token vào/ra):
một bài ~2.000 chữ tiếng Việt ≈ 15k token vào + 6k token ra ≈ **$0,09/bài** (~2.300 đ).
Phân tích khoảng trống 1 nhóm (đọc 5 trang đối thủ) ≈ 30k token vào + 2k ra ≈ **$0,08/nhóm**.

## Các workflow n8n

1. `SEO 1 - Mở rộng seed` (thủ công / mỗi tuần): tab `Seed` (trạng thái "Chạy") → Google Autocomplete
   (seed, seed + a…z, seed + từ bổ nghĩa: giá, mua, cũ, loại nào tốt…) → lọc trùng → tab `Master`.
2. `SEO 2 - Gộp Keyword Planner + chấm điểm`: tab `KP_Import` (dán từ CSV) → điền Volume vào `Master`,
   tính TP/RD/BV/KP theo vùng, xếp mức ưu tiên.
3. `SEO 3 - SERP & gom nhóm` (cần Serper key): từ khóa ưu tiên → top 10 → tab `SERP`;
   gom nhóm theo số URL trùng → tab `Cluster`; ghi loại trang top 10 để kết luận intent.
4. `SEO 4 - Trang hiện có & phân bổ`: đọc sitemap.xml → tab `TrangHienCo` (URL, tiêu đề, H1);
   gợi ý trang đích cho từng nhóm → tab `Mapping`.
5. `SEO 5 - Phân tích đối thủ`: top 3–5 URL của nhóm → tải trang → số chữ, H2, bảng, FAQ, video, giá → tab `DoiThu`.
6. `SEO auto post` (đã chạy): `HangDoi` → web (nháp).
7. `SEO 6 - Báo cáo tuần` (cần bật Search Console API): thứ hạng, lượt hiển thị/click của các bài đã đăng.

## Việc của Claude (Claude Pro, trong các phiên làm việc)
- Viết insight, seed, đặt tên nhóm, kết luận intent, viết "cách làm tốt hơn đối thủ" (đọc tab `DoiThu`).
- Lập dàn ý và viết bài vào `HangDoi` theo khuôn JSON của API.
