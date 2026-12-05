# Cách thêm một loại thiết bị mới (ví dụ máy kinh vĩ, máy quét 3D)

Chỉ cần sửa Google Sheet, không phải sửa n8n.

## Bước 1 – Tab ThamSo: thêm 1 dòng cho loại thiết bị

| Cột | Điền gì | Ví dụ (máy kinh vĩ) |
|---|---|---|
| `dong_sp` | Tên loại thiết bị (dùng đúng tên này ở các bước sau) | `Máy kinh vĩ` |
| `demand`, `supply` | Chấm 1–5: nhu cầu tìm kiếm / mức cạnh tranh nguồn hàng | `3`, `3` |
| `vung` | 1 = cầu cao cung cao, 2 = cầu cao cung thấp, 3 = cầu thấp cung cao, 4 = cầu thấp cung thấp | `4` |
| `muc_tieu` | Online sales / Offline sales / Leads / Persuasion… | `Offline sales` |
| `wV`, `wKD`, `wI` | Trọng số theo vùng (copy từ dòng cùng vùng) | `0,25` `0,4` `0,35` |
| `tu_nhan_dien` | Các từ chắc chắn có trong từ khóa của thiết bị này, cách nhau dấu phẩy. Từ đầu tiên dùng làm từ khóa gốc "máy …" | `kinh vĩ, theodolite` |
| `viet_bai_moi_ngay` | `Có` nếu muốn Gemini viết 1 bài/ngày cho loại này | `Có` |
| `pillar_slug` | Đường dẫn bài trụ cột (nếu có), để trống nếu chưa có | |

Gợi ý vùng nhanh: demand ≥ 3,5 và supply ≥ 3,5 → vùng 1; demand ≥ 3,5, supply < 3,5 → vùng 2;
demand < 3,5, supply ≥ 3,5 → vùng 3; còn lại vùng 4.

## Bước 2 – Tab Seed: thêm 10–20 từ khóa gốc

Mỗi dòng 1 seed, cột `trang_thai` = **Chạy**, cột `dong_sp` ghi **đúng tên** ở bước 1.
Nên phủ đủ 3 giai đoạn mua hàng:

- **Tìm hiểu** (Awareness / Informational): `máy kinh vĩ là gì`, `cách sử dụng máy kinh vĩ`, `sai số máy kinh vĩ`
- **Cân nhắc** (Consideration / Commercial): `máy kinh vĩ loại nào tốt`, `so sánh máy kinh vĩ`, `máy kinh vĩ cũ`
- **Quyết định** (Decision / Transactional): `giá máy kinh vĩ`, `mua máy kinh vĩ`, `cho thuê máy kinh vĩ`, `sửa máy kinh vĩ`

Mã seed (`ma_seed`) đặt tùy ý nhưng không trùng, ví dụ `KV01`, `KV02`…

## Bước 3 – Chạy quy trình

1. Bấm phím tắt **Chay SEO TONG** (hoặc mở n8n → SEO TỔNG → Execute). Mỗi lần chạy mở rộng 8 seed;
   seed nhiều thì chạy 2–3 lần.
2. (Nên làm) Lấy lượt tìm kiếm: mở Keyword Planner → "Nhận thông tin dự đoán và lượng tìm kiếm",
   dán các từ khóa mới của thiết bị (tab Master, lọc cột `dong_sp`), xuất CSV, dán cột từ khóa và
   lượt tìm vào tab **KP_Import** (từ dòng cuối trở xuống). Hoặc nhắn Claude làm giúp.
3. Bấm **Chay SEO TONG** lần nữa để chấm điểm, lấy SERP, gom nhóm, phân bổ và soi đối thủ.
4. Từ sáng hôm sau, Gemini tự viết 1 bài/ngày cho thiết bị đó (nếu `viet_bai_moi_ngay` = Có),
   8:00 bài lên web dạng **nháp**.

## Tắt bớt một loại thiết bị

Đổi `viet_bai_moi_ngay` của dòng đó thành `Không`.
