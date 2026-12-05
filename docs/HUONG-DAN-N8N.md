# Workflow n8n đăng bài SEO tự động

File: `seo-auto-post.workflow.json` (import vào n8n: **Workflows → Import from File**).
Hàng đợi bài: Google Sheet "SEO hàng đợi bài - maytracdia", tab `HangDoi`.

## Luồng chạy

1. Claude viết bài vào Sheet (1 dòng = 1 bài), đặt `trang_thai` = **Sẵn sàng** khi đã duyệt nội dung.
2. **8:00 mỗi sáng** n8n lấy tối đa 2 bài "Sẵn sàng" và kiểm tra chuẩn SEO:
   - Lỗi chặn (không gửi): thiếu `ma_bai`, `title`, `content_html`, `focus_keyword`, FAQ sai định dạng.
   - Cảnh báo (vẫn gửi, ghi vào `ghi_chu`): meta title > 60 ký tự, meta description ngoài 120–160,
     từ khóa không có trong title / 120 chữ đầu, bài < 600 chữ, < 2 thẻ H2, có H1, thiếu link Zalo,
     thiếu liên kết nội bộ, ảnh thiếu alt.
3. Gửi `POST https://maytracdia.store/api/posts` → web **luôn lưu bản nháp** (API không tự đăng công khai).
4. Ghi lại vào Sheet: `trang_thai`, `post_id`, `preview_url` (link xem trước 7 ngày), `admin_edit_url`, `ghi_chu`.
5. Chủ shop mở `admin_edit_url`, đọc lại, bấm **Đăng bài** (thời gian tương lai → hẹn giờ).
6. **18:00 mỗi ngày** n8n đọc trạng thái các bài "Đã gửi nháp" → cập nhật **Đã đăng** / **Đã hẹn giờ** + `public_url`.

## Cột trong Sheet

| Cột | Ý nghĩa |
|---|---|
| `ma_bai` | Mã duy nhất, ví dụ `TB-01` (dùng để ghi kết quả đúng dòng) |
| `trang_thai` | Bản thảo · Sẵn sàng · Đã gửi nháp · Đã hẹn giờ · Đã đăng · Trùng slug · Lỗi dữ liệu · Lỗi API |
| `title`, `slug`, `focus_keyword`, `meta_title`, `meta_description`, `excerpt` | Trường SEO |
| `content_html` | Nội dung HTML (H2/H3, không H1) |
| `tags`, `category_slugs`, `product_slugs_or_skus` | Nhiều giá trị, cách nhau bằng dấu phẩy |
| `pillar_slug` | Slug bài trụ cột của cụm chủ đề |
| `faq_json` | JSON `[{"question":"…","answer":"…"}]` hoặc mỗi dòng `Câu hỏi | Trả lời` |
| `featured_image_url` | Link ảnh đại diện (JPEG/PNG/WebP ≤ 5 MB) |
| `published_at` | Giờ muốn đăng, `2027-01-15 08:00:00` (gợi ý khi duyệt) |
| `post_id` … `ghi_chu` | n8n tự điền |

## Cài đặt credential (chỉ làm trong n8n, không gửi token cho ai)

1. **Google Sheets OAuth2**: đăng nhập Google của chủ Sheet.
2. **Header Auth** tên `SEO API maytracdia`: Name = `Authorization`, Value = `Bearer <SEO_API_TOKEN>`.
3. Gắn 2 credential vào các node Google Sheets và HTTP Request, bấm **Chạy thử** với 1 dòng test, rồi bật **Active**.

`_gen-workflow.cjs` là script sinh file JSON (sửa script rồi chạy `node _gen-workflow.js seo-auto-post.workflow.json`).

## Vận hành hằng ngày

- n8n chạy trên máy này ở http://localhost:5678, **chỉ chạy khi máy bật và n8n đang mở**. Mở n8n: bấm đúp `start-n8n.cmd` (để cửa sổ đen chạy, thu nhỏ lại).
- Muốn n8n tự chạy khi bật máy: nhấn Win+R, gõ `shell:startup`, tạo shortcut tới `start-n8n.cmd` trong thư mục đó.
- Kiểm tra token API: chạy `kiem-tra-token.ps1` (422 = token đúng).
- Lịch sử các lần chạy: n8n → workflow → tab **Executions**.

## Quy trình nghiên cứu từ khóa (SEO 1–7)

Thiết kế: `THIET-KE-QUY-TRINH-SEM.md`. File workflow: `seo-sem-workflows.json` (sinh bởi `_gen-sem-workflows.cjs`).
Mỗi workflow chạy bằng nút **Execute** trong n8n, hoặc từ chính máy này:
`curl -X POST http://127.0.0.1:5678/webhook/seo-<số>` (n8n chỉ nghe localhost nên máy khác không gọi được).

| Thứ tự | Workflow | Đầu vào | Đầu ra |
|---|---|---|---|
| 1 | SEO 5 – Trang hiện có | sitemap.xml | tab TrangHienCo |
| 2 | SEO 1 – Mở rộng seed | tab Seed (trang_thai = Chạy) | tab Master |
| 3 | SEO 2 – Chấm điểm KP | KP_Import (dán CSV Keyword Planner) + ThamSo | Master: volume, TP, BV, KP, ưu tiên |
| 4 | SEO 3 – SERP (Serper) | Master | tab SERP + RD/intent trong Master → chạy lại SEO 2 |
| 5 | SEO 4 – Gom nhóm & phân bổ | SERP, Master, TrangHienCo | tab Cluster, Mapping |
| 6 | SEO 6 – Đối thủ theo nhóm | Cluster, SERP | tab DoiThu |
| 7 | SEO 7 – Sitemap đối thủ | DoiThuWeb (trang_thai = Chạy) | tab DoiThuBaiViet |
| 8 | Claude viết bài | ContentPlan/Mapping/DoiThu | tab HangDoi → SEO auto post (8:00) |

## Chạy cả quy trình bằng 1 nút: workflow "SEO TỔNG"

Mở n8n → workflow **SEO TỔNG - chạy toàn bộ quy trình** → bấm **Execute workflow**
(hoặc từ máy này: `curl -X POST http://127.0.0.1:5678/webhook/seo-all`).

Thứ tự: Trang hiện có → Mở rộng seed → Chấm điểm → SERP (+ chấm lại) → Gom nhóm & phân bổ
→ Phân tích đối thủ → Quét sitemap đối thủ → Gửi bài "Sẵn sàng" lên web dạng nháp.

Node **Cấu hình** có 4 công tắc (true/false):
`lay_serp` (tốn tối đa 40 lượt Serper/lần), `phan_tich_doi_thu`, `quet_sitemap_doi_thu`, `dang_bai_nhap`.

Các workflow SEO 1–7 và "SEO auto post" vẫn giữ nguyên làm bước con (đừng xóa). Lịch tự động
8:00 (đăng bài) và 18:00 (cập nhật trạng thái) nằm trong "SEO auto post". File: `seo-tong.workflow.json`.

## Viết bài tự động bằng Gemini (SEO 8)

- 6:00 mỗi sáng (hoặc bước 8 trong SEO TỔNG): chọn nhóm từ khóa ưu tiên cao nhất ở tab Mapping có "Tạo mới",
  gửi Gemini (gói miễn phí) kèm từ khóa phụ, dàn ý đối thủ, link nội bộ và thông số sản phẩm lấy từ web,
  ghi bài vào tab HangDoi trạng thái "Sẵn sàng" → 8:00 gửi lên web dạng nháp.
- Credential: Header Auth `x-goog-api-key` = key từ aistudio.google.com/app/apikey.
- Node **Cấu hình** của SEO 8: `model` (mặc định gemini-3.5-flash; nếu không gọi được sẽ tự chọn model Flash mới nhất),
  `so_bai` (số bài mỗi lần), `trang_thai_moi` (đổi thành "Bản thảo" nếu muốn duyệt trong Sheet trước),
  `yeu_cau_them` (gõ thêm yêu cầu cho Gemini, ví dụ "giọng văn thân mật hơn").
- Bài Gemini viết vẫn cần người đọc lại trước khi bấm Đăng.

## Phím tắt trên Desktop

| Phím tắt | Tác dụng |
|---|---|
| **Mo n8n SEO** | Bật n8n nếu chưa chạy rồi mở workflow SEO TỔNG |
| **Chay SEO TONG** | Chạy toàn bộ quy trình (không cần mở n8n) |
| **Viet 1 bai Gemini** | Nhờ Gemini viết ngay 1 bài vào tab HangDoi |

Các file gốc nằm trong thư mục `n8n`: `Mo n8n SEO.cmd`, `Chay SEO TONG.cmd`, `Viet 1 bai Gemini.cmd`.

## Nhiều loại thiết bị, 3 bài/ngày (từ 05/12/2026)

- Tab **ThamSo** có thêm cột `tu_nhan_dien` (từ nhận diện từ khóa của từng thiết bị), `viet_bai_moi_ngay` (Có/Không),
  `pillar_slug`. Hiện bật: máy thủy bình, máy toàn đạc điện tử, máy GNSS RTK.
- SEO 8 mỗi sáng viết **1 bài cho mỗi thiết bị** có `viet_bai_moi_ngay` = Có (ưu tiên nhóm Informational/Commercial,
  KP cao nhất, chưa viết). Workflow đăng bài gửi tối đa **3 bài/lần** lên web dạng nháp.
- Cluster và Mapping có cột `dong_sp` (loại thiết bị).
- Thêm thiết bị mới: xem `THEM-THIET-BI-MOI.md`.
- Tiện ích **Tiện ích - Nhập volume vào KP_Import** (webhook `kp-import`): Claude dùng để dán nhanh lượt tìm kiếm từ Keyword Planner vào Sheet.

## Bài trụ cột tự động (SEO 8)

Khi bài "… là gì" của một loại thiết bị đã lên web (HangDoi có `public_url`), SEO 8 tự ghi slug bài
đó vào cột `pillar_slug` ở tab **ThamSo**. Từ đó các bài sau của thiết bị đó đều link về bài trụ cột.

## Insight dự đoán (tab Seed)

Cột `nguon_insight` ghi "Claude dự đoán" ở các seed toàn đạc (TD) và RTK (RT). Đội sale nên thay cột
`insight` bằng câu hỏi thật khách hay hỏi qua Zalo/điện thoại; bài viết sau sẽ bám theo insight mới.

## Meta danh mục, thương hiệu (tab MetaDanhMuc)

Mọi trang danh mục và thương hiệu đang dùng chung một meta description mặc định. Tab **MetaDanhMuc**
có bản nháp meta title, meta description và đoạn mô tả ngắn cho từng trang. Cách duyệt:

1. Sửa trực tiếp trong Sheet nếu cần, đổi `trang_thai` thành **Đã duyệt** (hoặc ghi ý kiến ở `ghi_chu_cua_chuc`).
2. Nhắn Claude "áp dụng meta đã duyệt", hoặc tự dán vào trang quản trị: Danh mục / Thương hiệu → sửa
   → ô Meta title, Meta description, Mô tả.

## Báo cáo Search Console hằng tuần (SEO 9)

- 7:00 sáng thứ Hai, SEO 9 lấy số liệu 28 ngày gần nhất (so với 28 ngày trước) → tab **BaoCaoTuan**:
  lượt bấm, lượt hiển thị, CTR, vị trí trung bình theo **trang** và theo **từ khóa**, cột `goi_y` ghi
  việc nên làm (gần top, tụt hạng, CTR thấp, mất hiển thị).
- Cần credential **Google Search Console** trong n8n: Credentials → Add credential → **Google OAuth2 API**
  - Client ID, Client Secret: giống credential Google Sheets (Google Cloud → dự án n8n-seo → Clients)
  - Scope: `https://www.googleapis.com/auth/webmasters.readonly`
  - Bấm **Sign in with Google** bằng tài khoản đã thêm maytracdia.store trong Search Console.
- Web mới nên vài tuần đầu báo cáo có thể trống; Google cần thời gian ghi nhận lượt hiển thị.
