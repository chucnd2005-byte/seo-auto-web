// Generates the n8n workflow JSON for SEO auto-posting.
const fs = require('fs');
const out = process.argv[2];

const API = 'https://maytracdia.store/api/posts';
const SHEET = { __rl: true, mode: 'url', value: 'https://docs.google.com/spreadsheets/d/YOUR_GOOGLE_SHEET_ID/edit' };
const TAB = { __rl: true, mode: 'name', value: 'HangDoi' };
const gsCred = { googleSheetsOAuth2Api: { id: '', name: 'Google Sheets account' } };
const apiCred = { httpHeaderAuth: { id: '', name: 'SEO API maytracdia' } };

const validateCode = String.raw`// Kiểm tra chuẩn SEO và dựng payload cho API /api/posts.
const r = $json;
const s = (v) => (v === undefined || v === null ? '' : String(v).trim());
const list = (v) => s(v).split(/[,;\n]/).map((x) => x.trim()).filter(Boolean);
const strip = (html) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const norm = (t) => t.toLowerCase().normalize('NFC');

const errors = [];
const warnings = [];
const title = s(r.title);
const content = s(r.content_html);
const kw = s(r.focus_keyword);

if (!s(r.ma_bai)) errors.push('Thiếu ma_bai');
if (!title) errors.push('Thiếu title');
if (title.length > 255) errors.push('title dài quá 255 ký tự');
if (!content) errors.push('Thiếu content_html');
if (!kw) errors.push('Thiếu focus_keyword');

const metaTitle = s(r.meta_title) || title;
const metaDesc = s(r.meta_description);
if (metaTitle.length > 65) warnings.push('meta_title ' + metaTitle.length + ' ký tự (nên ≤ 60)');
if (!metaDesc) warnings.push('Thiếu meta_description');
else if (metaDesc.length < 120 || metaDesc.length > 160) warnings.push('meta_description ' + metaDesc.length + ' ký tự (nên 120–160)');
if (metaDesc.length > 500) errors.push('meta_description dài quá 500 ký tự');

if (kw && content) {
  const k = norm(kw);
  if (!norm(title).includes(k) && !norm(metaTitle).includes(k)) warnings.push('Từ khóa chính không có trong title/meta_title');
  const first = norm(strip(content)).split(' ').slice(0, 120).join(' ');
  if (!first.includes(k)) warnings.push('Từ khóa chính không xuất hiện trong ~120 chữ đầu');
  const words = strip(content).split(' ').length;
  if (words < 600) warnings.push('Bài ngắn: ' + words + ' chữ');
  if ((content.match(/<h2[\s>]/gi) || []).length < 2) warnings.push('Ít hơn 2 thẻ H2');
  if (/<h1[\s>]/i.test(content)) warnings.push('Nội dung có H1 (trang đã có H1 là tiêu đề)');
  if (!/zalo\.me\//i.test(content)) warnings.push('Không có nút/link Zalo trong bài');
  if (!/href="(https?:\/\/(www\.)?maytracdia\.store)?\/(san-pham|danh-muc|tin-tuc)\//i.test(content)) warnings.push('Không có liên kết nội bộ');
  if (/<img(?![^>]*\balt=)[^>]*>/i.test(content)) warnings.push('Có ảnh thiếu alt');
}

// FAQ: JSON [{"question","answer"}] hoặc mỗi dòng "Câu hỏi | Trả lời".
let faq = [];
const faqRaw = s(r.faq_json);
if (faqRaw) {
  try {
    faq = faqRaw.startsWith('[')
      ? JSON.parse(faqRaw)
      : faqRaw.split('\n').filter((l) => l.includes('|')).map((l) => {
          const i = l.indexOf('|');
          return { question: l.slice(0, i).trim(), answer: l.slice(i + 1).trim() };
        });
    faq = faq.filter((f) => f && f.question && f.answer).slice(0, 30);
  } catch (e) {
    errors.push('faq_json không đúng định dạng JSON');
  }
}

let publishedAt = s(r.published_at);
if (publishedAt && isNaN(Date.parse(publishedAt.replace(' ', 'T')))) {
  warnings.push('published_at không hợp lệ, đã bỏ qua');
  publishedAt = '';
}

const payload = { title, content, focus_keyword: kw, meta_title: metaTitle };
const opt = {
  slug: s(r.slug), excerpt: s(r.excerpt), meta_description: metaDesc,
  pillar_slug: s(r.pillar_slug), featured_image_url: s(r.featured_image_url), published_at: publishedAt,
};
for (const [k, v] of Object.entries(opt)) if (v) payload[k] = v;
const tags = list(r.tags).slice(0, 20);
const cats = list(r.category_slugs);
const prods = list(r.product_slugs_or_skus);
if (tags.length) payload.tags = tags;
if (cats.length) payload.category_slugs = cats;
if (prods.length) payload.product_slugs_or_skus = prods;
if (faq.length) payload.faq = faq;

return { json: { ma_bai: s(r.ma_bai), ok: errors.length === 0, errors, seo_warnings: warnings, payload } };`;

const resultCode = String.raw`// Ghi kết quả gọi API về dòng tương ứng trong Sheet.
const src = $('Kiểm tra chuẩn SEO').item.json;
const now = $now.setZone('Asia/Ho_Chi_Minh').toFormat('dd/MM/yyyy HH:mm');
const notes = [...src.seo_warnings];
const row = { ma_bai: src.ma_bai, gui_luc: now };

if (!src.ok) {
  row.trang_thai = 'Lỗi dữ liệu';
  row.ghi_chu = [...src.errors, ...notes].join(' · ');
  return { json: row };
}

const code = $json.statusCode;
const body = $json.body || {};
if (code === 201) {
  row.trang_thai = 'Đã gửi nháp';
  row.post_id = body.id;
  row.state = body.state;
  row.preview_url = body.preview_url;
  row.admin_edit_url = body.admin_edit_url;
  notes.push(...(body.warnings || []).map((w) => 'API: ' + w));
} else if (code === 409) {
  row.trang_thai = 'Trùng slug';
  row.post_id = body.id;
  notes.unshift('Đã có bài slug "' + body.slug + '" trên web, không ghi đè');
} else if (code === 429) {
  row.trang_thai = 'Sẵn sàng';
  notes.unshift('API báo gửi quá nhanh (429), sẽ thử lại lần chạy sau');
} else {
  row.trang_thai = 'Lỗi API';
  const errs = body.errors ? Object.values(body.errors).flat().join('; ') : '';
  notes.unshift('HTTP ' + code + ': ' + (body.message || '') + (errs ? ' – ' + errs : ''));
}
row.ghi_chu = notes.join(' · ');
return { json: row };`;

const statusCode = String.raw`// Cập nhật trạng thái bài đã gửi (draft/scheduled/published/trashed).
const src = $('Lấy bài đã gửi nháp').item.json;
const code = $json.statusCode;
const b = $json.body || {};
const row = { ma_bai: src.ma_bai };
if (code !== 200) {
  row.ghi_chu = (src.ghi_chu ? src.ghi_chu + ' · ' : '') + 'Không đọc được trạng thái (HTTP ' + code + ')';
  return { json: row };
}
row.state = b.state;
row.public_url = b.public_url || '';
if (b.state === 'published') row.trang_thai = 'Đã đăng';
else if (b.state === 'scheduled') row.trang_thai = 'Đã hẹn giờ';
else if (b.state === 'trashed') row.trang_thai = 'Đã xóa trên web';
return { json: row };`;

const sheetUpdate = (name, pos) => ({
  parameters: {
    operation: 'update', documentId: SHEET, sheetName: TAB,
    columns: { mappingMode: 'autoMapInputData', value: {}, matchingColumns: ['ma_bai'] },
    options: {},
  },
  name, type: 'n8n-nodes-base.googleSheets', typeVersion: 4.5, position: pos, credentials: gsCred,
});
const sheetRead = (name, status, pos) => ({
  parameters: {
    operation: 'read', documentId: SHEET, sheetName: TAB,
    filtersUI: { values: [{ lookupColumn: 'trang_thai', lookupValue: status }] }, options: {},
  },
  name, type: 'n8n-nodes-base.googleSheets', typeVersion: 4.5, position: pos, credentials: gsCred,
  alwaysOutputData: false,
});
const http = (name, method, url, pos, extra = {}) => ({
  parameters: {
    method, url, authentication: 'genericCredentialType', genericAuthType: 'httpHeaderAuth',
    sendHeaders: true, headerParameters: { parameters: [{ name: 'Accept', value: 'application/json' }] },
    ...extra,
    options: { response: { response: { fullResponse: true, neverError: true } } },
  },
  name, type: 'n8n-nodes-base.httpRequest', typeVersion: 4.2, position: pos, credentials: apiCred,
});

const nodes = [
  { parameters: { content: '## Đăng bài SEO tự động → maytracdia.store\n1. Claude viết bài vào Google Sheet (tab **HangDoi**), đặt `trang_thai` = **Sẵn sàng**.\n2. 8:00 mỗi sáng: lấy tối đa 2 bài, kiểm tra chuẩn SEO, gửi API → web lưu **bản nháp**.\n3. Sheet được ghi link xem trước + link sửa trong admin. Bạn duyệt rồi bấm **Đăng bài** trong trang quản trị.\n4. 18:00 mỗi ngày: đọc trạng thái bài đã gửi, cập nhật Đã đăng / Đã hẹn giờ.\n\nTrước khi chạy: gắn credential Google và credential **SEO API maytracdia** (Header Auth: `Authorization` = `Bearer <token>`).', height: 300, width: 520 },
    name: 'Ghi chú', type: 'n8n-nodes-base.stickyNote', typeVersion: 1, position: [-260, -340] },
  { parameters: { rule: { interval: [{ field: 'days', triggerAtHour: 8 }] } },
    name: 'Mỗi sáng 8:00', type: 'n8n-nodes-base.scheduleTrigger', typeVersion: 1.2, position: [0, 0] },
  { parameters: {}, name: 'Chạy thử', type: 'n8n-nodes-base.manualTrigger', typeVersion: 1, position: [0, 180] },
  sheetRead('Lấy bài Sẵn sàng', 'Sẵn sàng', [240, 80]),
  { parameters: { maxItems: 2 }, name: 'Tối đa 2 bài/lần', type: 'n8n-nodes-base.limit', typeVersion: 1, position: [460, 80] },
  { parameters: { mode: 'runOnceForEachItem', jsCode: validateCode },
    name: 'Kiểm tra chuẩn SEO', type: 'n8n-nodes-base.code', typeVersion: 2, position: [680, 80] },
  { parameters: { conditions: { options: { caseSensitive: true, leftValue: '', typeValidation: 'loose' },
      conditions: [{ id: 'ok-check', leftValue: '={{ $json.ok }}', rightValue: true,
        operator: { type: 'boolean', operation: 'true', singleValue: true } }], combinator: 'and' }, options: {} },
    name: 'Dữ liệu hợp lệ?', type: 'n8n-nodes-base.if', typeVersion: 2, position: [900, 80] },
  http('Gửi bài lên web (nháp)', 'POST', API, [1120, 0],
    { sendBody: true, specifyBody: 'json', jsonBody: '={{ JSON.stringify($json.payload) }}' }),
  { parameters: { mode: 'runOnceForEachItem', jsCode: resultCode },
    name: 'Dựng kết quả', type: 'n8n-nodes-base.code', typeVersion: 2, position: [1340, 80] },
  sheetUpdate('Ghi kết quả vào Sheet', [1560, 80]),

  { parameters: { rule: { interval: [{ field: 'days', triggerAtHour: 18 }] } },
    name: 'Mỗi chiều 18:00', type: 'n8n-nodes-base.scheduleTrigger', typeVersion: 1.2, position: [0, 460] },
  sheetRead('Lấy bài đã gửi nháp', 'Đã gửi nháp', [240, 460]),
  http('Đọc trạng thái bài', 'GET', '=' + API + '/{{ $json.post_id }}', [460, 460]),
  { parameters: { mode: 'runOnceForEachItem', jsCode: statusCode },
    name: 'Dựng trạng thái', type: 'n8n-nodes-base.code', typeVersion: 2, position: [680, 460] },
  sheetUpdate('Cập nhật trạng thái vào Sheet', [900, 460]),
];

const link = (to, index = 0) => ({ node: to, type: 'main', index });
const connections = {
  'Mỗi sáng 8:00': { main: [[link('Lấy bài Sẵn sàng')]] },
  'Chạy thử': { main: [[link('Lấy bài Sẵn sàng')]] },
  'Lấy bài Sẵn sàng': { main: [[link('Tối đa 2 bài/lần')]] },
  'Tối đa 2 bài/lần': { main: [[link('Kiểm tra chuẩn SEO')]] },
  'Kiểm tra chuẩn SEO': { main: [[link('Dữ liệu hợp lệ?')]] },
  'Dữ liệu hợp lệ?': { main: [[link('Gửi bài lên web (nháp)')], [link('Dựng kết quả')]] },
  'Gửi bài lên web (nháp)': { main: [[link('Dựng kết quả')]] },
  'Dựng kết quả': { main: [[link('Ghi kết quả vào Sheet')]] },
  'Mỗi chiều 18:00': { main: [[link('Lấy bài đã gửi nháp')]] },
  'Lấy bài đã gửi nháp': { main: [[link('Đọc trạng thái bài')]] },
  'Đọc trạng thái bài': { main: [[link('Dựng trạng thái')]] },
  'Dựng trạng thái': { main: [[link('Cập nhật trạng thái vào Sheet')]] },
};

const wf = {
  name: 'SEO auto post - maytracdia.store',
  nodes: nodes.map((n, i) => ({ id: 'node-' + (i + 1), ...n })),
  connections,
  settings: { executionOrder: 'v1', timezone: 'Asia/Ho_Chi_Minh' },
  pinData: {},
  active: false,
};
fs.writeFileSync(out, JSON.stringify(wf, null, 2));
// Syntax-check code nodes.
for (const c of [validateCode, resultCode, statusCode]) new Function('$json', '$', '$now', c);
console.log('ok', nodes.length, 'nodes');
