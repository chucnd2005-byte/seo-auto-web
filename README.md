# SEO auto web

Quy trình SEO tự động trên **n8n** (chạy miễn phí trên máy cá nhân) cho một website bán hàng, theo khung 10 bước của khóa SEM:
nghiên cứu từ khóa → chấm điểm ưu tiên → kiểm tra SERP Google → gom nhóm và phân bổ từ khóa → phân tích đối thủ → đăng bài lên web dạng **nháp** để duyệt.

Chi phí vận hành 0 đồng: Google gợi ý tìm kiếm (miễn phí), Keyword Planner (xuất CSV), Serper.dev (gói miễn phí 2.500 lượt), Google Sheets làm cơ sở dữ liệu, bài viết do người hoặc Claude soạn vào Sheet.

## Thành phần

| Thư mục | Nội dung |
|---|---|
| `workflows/seo-tong.workflow.json` | **SEO TỔNG**: một nút chạy toàn bộ quy trình, có công tắc bật/tắt từng bước |
| `workflows/seo-sem-workflows.json` | 7 bước con SEO 1–7 (mở rộng seed, chấm điểm KP, SERP, gom nhóm, trang hiện có, đối thủ, sitemap đối thủ) |
| (trong seo-sem-workflows.json) SEO 8 | Viết bài tự động bằng Gemini API gói miễn phí, 6:00 mỗi sáng |
| `workflows/seo-auto-post.workflow.json` | Gửi bài "Sẵn sàng" từ Sheet lên API của web (8:00), cập nhật trạng thái (18:00) |
| `scripts/` | Script sinh lại các file workflow, script khởi động n8n, script kiểm tra token API |
| `docs/` | Hướng dẫn vận hành và thiết kế chi tiết từng bước |

## Cài đặt nhanh

1. Cài Node.js và n8n: `npm install -g n8n`, chạy `scripts/start-n8n.cmd` (n8n chỉ nghe trên `localhost:5678`).
2. Tạo Google Sheet với các tab: `ThamSo`, `Seed`, `Master`, `KP_Import`, `SERP`, `Cluster`, `TrangHienCo`, `Mapping`, `DoiThu`, `DoiThuWeb`, `DoiThuBaiViet`, `HangDoi` (tên cột xem `docs/`).
3. Thay `YOUR_GOOGLE_SHEET_ID` trong các file workflow bằng ID Sheet của bạn (hoặc sửa hằng số trong `scripts/gen-*.cjs` rồi chạy lại).
4. Import 3 file trong `workflows/` vào n8n (`n8n import:workflow --input=...`).
5. Tạo credential trong n8n và gắn vào các node:
   - Google Sheets OAuth2 (cần OAuth client của Google Cloud, redirect `http://localhost:5678/rest/oauth2-credential/callback`).
   - Header Auth cho API đăng bài: `Authorization` = `Bearer <token>`.
   - Header Auth cho Serper: `X-API-KEY` = `<key>`.
   - Header Auth cho Gemini: `x-goog-api-key` = `<key>` (aistudio.google.com).
6. Mở workflow **SEO TỔNG** và bấm **Execute workflow**.

API đăng bài phía web (Laravel) nhận `POST /api/posts` và luôn lưu bài ở trạng thái nháp; xem `docs/HUONG-DAN-N8N.md`.

> Không commit token, API key hay file export credential của n8n vào repo này.
