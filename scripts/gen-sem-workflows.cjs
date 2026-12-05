// Generates the n8n workflows of the SEO/SEM pipeline (steps 5-9 of the 10-step template).
// Usage: node _gen-sem-workflows.js <outDir>
const fs = require('fs');
const path = require('path');
const outDir = process.argv[2] || __dirname;

const SHEET_URL = 'https://docs.google.com/spreadsheets/d/YOUR_GOOGLE_SHEET_ID/edit';
const GS_CRED = { googleSheetsOAuth2Api: { id: '', name: 'Google Sheets account' } };
const doc = { __rl: true, mode: 'url', value: SHEET_URL };
const tab = (name) => ({ __rl: true, mode: 'name', value: name });

const COLS = {
  Master: ["tu_khoa","ma_seed","dong_sp","nguon","intent","volume","tp","kd","cong_cu_kd","rd","muc_tieu","bv","vung","kp","uu_tien","loc","ghi_chu","ngay_lay_so","nhom","ngay_them"],
  Seed: ["ma_seed","dong_sp","insight","giai_doan","intent","seed","trang_thai","so_goi_y","ngay_chay"],
  SERP: ["tu_khoa","vi_tri","url","domain","tieu_de","loai_trang","serp_features","ngay_lay","ghi_chu"],
  Cluster: ["dong_sp","nhom","tu_khoa_chinh","cac_tu_khoa","tong_volume","kp_cao_nhat","intent","so_url_trung","ghi_chu"],
  TrangHienCo: ["url","loai","tieu_de","meta_description","h1","lastmod"],
  Mapping: ["dong_sp","nhom","tu_khoa_chinh","intent","trang_goi_y","diem_khop","huong_xu_ly","trang_chot","ly_do","trang_thai"],
  DoiThu: ["nhom","tu_khoa_chinh","vi_tri","url","so_chu","so_h2","cac_h2","co_bang","co_faq","co_video","co_gia","lam_tot_hon"],
  DoiThuWeb: ["domain","sitemap_url","so_lan_tren_serp","trang_thai","so_bai","ngay_quet"],
  HangDoi: ["ma_bai","trang_thai","title","slug","focus_keyword","meta_title","meta_description","excerpt","content_html","tags","category_slugs","product_slugs_or_skus","pillar_slug","faq_json","featured_image_url","published_at","post_id","state","preview_url","admin_edit_url","public_url","gui_luc","ghi_chu"],
  ThamSo: ["dong_sp","demand","supply","vung","muc_tieu","wV","wKD","wI","ghi_chu","tu_nhan_dien","viet_bai_moi_ngay","pillar_slug"],
  BaoCaoTuan: ["khoa","ngay_bao_cao","loai","muc","clicks","hien_thi","ctr","vi_tri","clicks_ky_truoc","vi_tri_ky_truoc","thay_doi_vi_tri","goi_y"],
  DoiThuBaiViet: ["domain","url","tieu_de","h1","so_chu_trang","do_trung_web_minh","khoang_trong","ghi_chu","ngay_quet"],
};
const schema = (sheet) => COLS[sheet].map((c) => ({ id: c, displayName: c, required: false, defaultMatch: false, display: true, type: "string", canBeUsedToMatch: true }));

let seq = 0;
const node = (name, type, typeVersion, parameters, pos, extra = {}) => ({
  id: 'n' + (++seq), name, type, typeVersion, position: pos, parameters, ...extra,
});
const manual = (pos) => node('Chạy', 'n8n-nodes-base.manualTrigger', 1, {}, pos);
const read = (name, sheet, pos, opts = {}) => node(name, 'n8n-nodes-base.googleSheets', 4.5, {
  operation: 'read', documentId: doc, sheetName: tab(sheet),
  ...(opts.filter ? { filtersUI: { values: [{ lookupColumn: opts.filter[0], lookupValue: opts.filter[1] }] } } : {}),
  options: {},
}, pos, { credentials: GS_CRED, alwaysOutputData: true, ...(opts.once ? { executeOnce: true } : {}) });
const upsert = (name, sheet, key, pos) => node(name, 'n8n-nodes-base.googleSheets', 4.5, {
  operation: 'appendOrUpdate', documentId: doc, sheetName: tab(sheet),
  columns: { mappingMode: 'autoMapInputData', value: {}, matchingColumns: [key], schema: schema(sheet) }, options: {},
}, pos, { credentials: GS_CRED });
const append = (name, sheet, pos) => node(name, 'n8n-nodes-base.googleSheets', 4.5, {
  operation: 'append', documentId: doc, sheetName: tab(sheet),
  columns: { mappingMode: 'autoMapInputData', value: {}, matchingColumns: [], schema: schema(sheet) }, options: {},
}, pos, { credentials: GS_CRED });
const clear = (name, sheet, pos) => node(name, 'n8n-nodes-base.googleSheets', 4.5, {
  operation: 'clear', documentId: doc, sheetName: tab(sheet), clear: 'wholeSheet', keepFirstRow: true,
}, pos, { credentials: GS_CRED, executeOnce: true });
const code = (name, js, pos, each = false) => node(name, 'n8n-nodes-base.code', 2,
  { mode: each ? 'runOnceForEachItem' : 'runOnceForAllItems', jsCode: js }, pos);
const httpGetText = (name, url, pos, query = null, batch = 5) => node(name, 'n8n-nodes-base.httpRequest', 4.2, {
  method: 'GET', url,
  ...(query ? { sendQuery: true, queryParameters: { parameters: query } } : {}),
  options: {
    batching: { batch: { batchSize: batch, batchInterval: 1000 } },
    response: { response: { responseFormat: 'text', neverError: true } },
    timeout: 20000,
  },
}, pos, { onError: 'continueRegularOutput' });
const note = (text, pos, w = 460, h = 220) =>
  node('Ghi chú', 'n8n-nodes-base.stickyNote', 1, { content: text, width: w, height: h }, pos);
const link = (to, index = 0) => ({ node: to, type: 'main', index });
const chain = (...names) => {
  const c = {};
  for (let i = 0; i < names.length - 1; i++) {
    const next = Array.isArray(names[i + 1]) ? names[i + 1] : [names[i + 1]];
    c[names[i]] = { main: [next.map((n) => link(n))] };
  }
  return c;
};
const wf = (id, name, nodes, connections) => {
  const num = (name.match(/^SEO (\d+)/) || [])[1];
  const first = connections['Chạy'];
  if (num && first) {
    nodes.push({ id: 'wh' + num, name: 'Webhook (localhost)', type: 'n8n-nodes-base.webhook', typeVersion: 2, position: [0, 200], webhookId: 'seo-' + num, parameters: { httpMethod: 'POST', path: 'seo-' + num, responseMode: 'onReceived', options: {} } });
    connections['Webhook (localhost)'] = first;
    // Lets the master workflow "SEO tổng" call this one as a step.
    nodes.push({ id: 'sub' + num, name: 'Gọi từ SEO tổng', type: 'n8n-nodes-base.executeWorkflowTrigger', typeVersion: 1.1, position: [0, 380], parameters: { inputSource: 'passthrough' } });
    connections['Gọi từ SEO tổng'] = first;
  }
  return {
  id, name, nodes, connections, active: false, pinData: {},
  settings: { executionOrder: 'v1', timezone: 'Asia/Ho_Chi_Minh' },
};
};

// Shared JS helpers injected at the top of Code nodes.
const LIB = String.raw`
const s = (v) => (v === undefined || v === null ? '' : String(v).trim());
const norm = (t) => s(t).toLowerCase().normalize('NFC').replace(/\s+/g, ' ');
const today = $now.setZone('Asia/Ho_Chi_Minh').toFormat('dd/MM/yyyy');
const BRANDS = ['sokkia','topcon','nikon','leica','trimble','south','hi-target','hi target','chc','chcnav','stonex','geomax','pentax','horizon','ruide','foif','spectra','dji','kolida','gowin','sanding','emlid'];
function guessIntent(kw) {
  const k = norm(kw);
  if (/(giá|mua|bán|cho thuê|thuê|thanh lý|báo giá|ở đâu|địa chỉ|hà nội|tp\.?hcm|hồ chí minh|sài gòn|đà nẵng|cần thơ|cũ|giá rẻ|chính hãng|sửa|hiệu chuẩn|kiểm định)/.test(k)) return 'Transactional';
  if (/(so sánh|loại nào|tốt không|có tốt|nên mua|nên thuê|review|đánh giá|top |tiêu chí|chọn|khác nhau|hay)/.test(k)) return 'Commercial';
  if (BRANDS.some((b) => k.includes(b)) && /[a-z]+\s?-?\d/.test(k)) return 'Navigational';
  return 'Informational';
}
`;

// ---------------------------------------------------------------- SEO 1
const seo1 = (() => {
  seq = 0;
  const makeQueries = LIB + String.raw`
// Seeds -> Google Autocomplete queries (seed, seed + letter, seed + modifier).
const LETTERS = 'a b c d đ e g h i k l m n o p q r s t u v x y'.split(' ');
const MODS = ['giá', 'mua', 'cũ', 'loại nào tốt', 'là gì', 'cách', 'so sánh', 'cho thuê', 'sửa', 'hiệu chuẩn'];
const out = [];
// Also expand the product line head term once (e.g. "máy thủy bình") if it is not in Master yet.
const inMaster = new Set($('Đọc Master').all().map((i) => norm(i.json.tu_khoa)));
// Head terms per product line: its name plus "máy <first identifier term>" (e.g. "máy rtk").
const firstTerm = {};
for (const i of $('Đọc ThamSo').all()) { const d = norm(i.json.dong_sp); const t = norm(s(i.json.tu_nhan_dien).split(',')[0]); if (d && t) firstTerm[d] = /^máy /.test(t) ? t : 'máy ' + t; }
const heads = [];
for (const d of new Set($input.all().map((i) => norm(i.json.dong_sp)).filter(Boolean))) {
  for (const h of [d, firstTerm[d]]) if (h && !inMaster.has(h) && !heads.some((x) => x.seed === h)) heads.push({ dong_sp: d, seed: h });
}
const dongName = {}; for (const i of $input.all()) dongName[norm(i.json.dong_sp)] = s(i.json.dong_sp);
const list = [...heads.map((h) => ({ json: { ma_seed: 'DONG_SP', dong_sp: dongName[h.dong_sp] || h.dong_sp, seed: h.seed } })), ...$input.all()];
for (const it of list) {
  const r = it.json;
  const seed = norm(r.seed);
  if (!seed) continue;
  const qs = new Set([seed]);
  if (seed.split(' ').length <= 6) {
    for (const l of LETTERS) qs.add(seed + ' ' + l);
    for (const m of MODS) if (!seed.includes(m)) qs.add(seed + ' ' + m);
  }
  for (const q of qs) out.push({ json: { ma_seed: s(r.ma_seed), dong_sp: s(r.dong_sp), seed, q } });
}
return out;`;

  const collect = LIB + String.raw`
// Parse suggestions, keep those on-topic, drop ones already in Master.
const queries = $('Tạo truy vấn gợi ý').all();
const responses = $input.all();
const existing = new Set($('Đọc Master').all().map((i) => norm(i.json.tu_khoa)).filter(Boolean));
const core = (dongSp) => {
  const d = norm(dongSp).replace(/^(máy|dịch vụ)\s+/, '');
  const words = d.split(/[\s/]+/).filter((w) => w.length > 1);
  return words.slice(0, 2).join(' ');
};
const idTerms = {};
for (const i of $('Đọc ThamSo').all()) { const d = norm(i.json.dong_sp); if (d) idTerms[d] = s(i.json.tu_nhan_dien).split(',').map((t) => norm(t)).filter(Boolean); }
const seen = new Set();
const rows = [];
const add = (kw, q) => {
  const k = norm(kw).replace(/^[^\p{L}\p{N}]+/u, '');
  if (!k || k.length > 80 || existing.has(k) || seen.has(k)) return;
  const plain = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');
  // On-topic if it contains one of the product line's identifier terms (ThamSo.tu_nhan_dien), else the core name or the seed.
  const terms = (idTerms[norm(q.dong_sp)] || [core(q.dong_sp)]).filter(Boolean);
  if (!terms.some((t) => plain(k).includes(plain(t))) && !plain(k).includes(plain(q.seed))) return;
  seen.add(k);
  rows.push({ json: { tu_khoa: k, ma_seed: q.ma_seed, dong_sp: q.dong_sp, nguon: 'Google gợi ý', intent: guessIntent(k), ngay_them: today } });
};
responses.forEach((res, i) => {
  const q = queries[i] ? queries[i].json : null;
  if (!q) return;
  add(q.seed, q);
  let data = res.json.data;
  try { data = typeof data === 'string' ? JSON.parse(data) : data; } catch (e) { return; }
  if (Array.isArray(data) && Array.isArray(data[1])) data[1].forEach((kw) => add(kw, q));
});
return rows;`;

  const seedStatus = LIB + String.raw`
// One status row per seed processed.
const counts = {};
for (const r of $('Gom gợi ý').all()) counts[r.json.ma_seed] = (counts[r.json.ma_seed] || 0) + 1;
const done = new Set($('Tạo truy vấn gợi ý').all().map((i) => i.json.ma_seed));
return [...done].filter((m) => m !== 'DONG_SP').map((m) => ({ json: { ma_seed: m, trang_thai: 'Đã chạy', so_goi_y: counts[m] || 0, ngay_chay: today } }));`;

  const nodes = [
    note('## SEO 1 – Mở rộng seed (bước 7a)\nLấy tối đa 8 seed có trang_thai = **Chạy** ở tab Seed, hỏi Google gợi ý tìm kiếm (seed + a…y + từ bổ nghĩa), lọc đúng chủ đề, bỏ trùng, thêm vào tab **Master** (nguồn "Google gợi ý"). Seed đã chạy được đánh dấu "Đã chạy". Chạy lại để làm tiếp các seed còn lại.', [-300, -280]),
    manual([0, 0]),
    read('Đọc Master', 'Master', [200, 0], { once: true }),
    read('Đọc ThamSo', 'ThamSo', [300, -160], { once: true }),
    read('Đọc Seed cần chạy', 'Seed', [400, 0], { filter: ['trang_thai', 'Chạy'], once: true }),
    node('Tối đa 8 seed', 'n8n-nodes-base.limit', 1, { maxItems: 8 }, [600, 0]),
    code('Tạo truy vấn gợi ý', makeQueries, [800, 0]),
    httpGetText('Google gợi ý', 'https://suggestqueries.google.com/complete/search', [1000, 0], [
      { name: 'client', value: 'firefox' }, { name: 'hl', value: 'vi' }, { name: 'gl', value: 'vn' }, { name: 'q', value: '={{ $json.q }}' },
    ], 5),
    code('Gom gợi ý', collect, [1200, -80]),
    append('Thêm vào Master', 'Master', [1400, -80]),
    code('Trạng thái seed', seedStatus, [1600, 80]),
    upsert('Cập nhật Seed', 'Seed', 'ma_seed', [1800, 80]),
  ];
  const connections = {
    ...chain('Chạy', 'Đọc Master', 'Đọc ThamSo', 'Đọc Seed cần chạy', 'Tối đa 8 seed', 'Tạo truy vấn gợi ý', 'Google gợi ý', 'Gom gợi ý', 'Thêm vào Master', 'Trạng thái seed', 'Cập nhật Seed'),
  };
  return wf('SemSeedExpand01', 'SEO 1 - Mở rộng seed (Google gợi ý)', nodes, connections);
})();

// ---------------------------------------------------------------- SEO 2
const seo2 = (() => {
  seq = 0;
  const score = LIB + String.raw`
// Merge Keyword Planner volumes, then score TP / RD / BV / KP (template 00_Tham_so).
const params = {};
for (const i of $('Đọc ThamSo').all()) {
  const r = i.json; const d = norm(r.dong_sp);
  if (d) params[d] = { vung: s(r.vung), muc_tieu: s(r.muc_tieu), wV: +String(r.wV).replace(',', '.'), wKD: +String(r.wKD).replace(',', '.'), wI: +String(r.wI).replace(',', '.') };
}
const BV = {
  'online sales': { Navigational: 2, Informational: 2, Commercial: 2, Transactional: 3 },
  'offline sales': { Navigational: 2, Informational: 2, Commercial: 2, Transactional: 3 },
  'leads': { Navigational: 2, Informational: 3, Commercial: 3, Transactional: 1 },
  'market awareness': { Navigational: 3, Informational: 1, Commercial: 2, Transactional: 1 },
  'information & entertainment': { Navigational: 1, Informational: 3, Commercial: 1, Transactional: 1 },
  'persuasion': { Navigational: 1, Informational: 3, Commercial: 2, Transactional: 1 },
};
const parseVol = (v) => {
  const t = s(v).toLowerCase().replace(/\s/g, '');
  if (!t) return null;
  const k = (x) => { const m = x.match(/^([\d.,]+)(k|n|m|tr)?$/); if (!m) return NaN; let n = +m[1].replace(/[.,](?=\d{3}\b)/g, '').replace(',', '.'); if (m[2] === 'k' || m[2] === 'n') n *= 1000; if (m[2] === 'm' || m[2] === 'tr') n *= 1e6; return n; };
  const parts = t.split(/[–-]/);
  const nums = parts.map(k).filter((n) => !isNaN(n));
  if (!nums.length) return null;
  return Math.round(nums.length > 1 ? (nums[0] + nums[1]) / 2 : nums[0]);
};
// Niche-market TP scale (owner approved 04/12/2026): >=1000 = 3, 300-999 = 2, 100-299 = 1, <100 = 0.
const tp = (v) => (v === null || v === '' ? '' : v >= 1000 ? 3 : v >= 300 ? 2 : v >= 100 ? 1 : 0);
const rdOf = (kd, tool) => {
  if (s(kd) === '') return '';
  const n = +String(kd).replace(',', '.');
  if (tool === 'Thủ công') return Math.max(0, Math.min(3, Math.round(n)));
  if (tool === 'Ahrefs') return n <= 10 ? 3 : n <= 30 ? 2 : n <= 70 ? 1 : 0;
  return n < 30 ? 3 : n < 50 ? 2 : n < 70 ? 1 : 0; // Semrush
};
const kpVol = {};
const kpOrder = [];
for (const i of $('Đọc KP_Import').all()) {
  const kw = norm(i.json.tu_khoa); const v = parseVol(i.json.volume);
  if (!kw || kw.startsWith('(') || v === null) continue;
  if (!(kw in kpVol)) kpOrder.push(kw);
  kpVol[kw] = v;
}
const rows = new Map();
for (const i of $('Đọc Master').all()) {
  const r = { ...i.json }; delete r.row_number;
  const kw = norm(r.tu_khoa); if (!kw) continue;
  r.tu_khoa = kw; rows.set(kw, r);
}
const idTerms = {}; for (const i of $('Đọc ThamSo').all()) { const d = norm(i.json.dong_sp); if (d) idTerms[d] = s(i.json.tu_nhan_dien).split(',').map((t) => norm(t)).filter(Boolean); }
const defaultDong = (kw) => {
  for (const d of Object.keys(params)) { if ((idTerms[d] || []).some((t) => kw.includes(t))) return d; }
  for (const d of Object.keys(params)) { const c = d.replace(/^(máy|dịch vụ)\s+/, '').split(/[\s/]+/).slice(0, 2).join(' '); if (c && kw.includes(c)) return d; }
  return '';
};
for (const kw of kpOrder) {
  if (!rows.has(kw)) {
    const d = defaultDong(kw);
    rows.set(kw, { tu_khoa: kw, ma_seed: '', dong_sp: d ? Object.keys(params).find((x) => x === d) : '', nguon: 'Keyword Planner', intent: guessIntent(kw), ngay_them: today });
  }
}
const titleCase = {}; for (const i of $('Đọc ThamSo').all()) titleCase[norm(i.json.dong_sp)] = s(i.json.dong_sp);
const out = [];
for (const [kw, r] of rows) {
  if (kw in kpVol) { r.volume = kpVol[kw]; r.ngay_lay_so = today; }
  const v = s(r.volume) === '' ? null : +r.volume;
  r.tp = tp(v);
  r.rd = rdOf(r.kd, s(r.cong_cu_kd));
  if (!s(r.intent)) r.intent = guessIntent(kw);
  const p = params[norm(r.dong_sp)];
  if (p && titleCase[norm(r.dong_sp)]) r.dong_sp = titleCase[norm(r.dong_sp)];
  r.muc_tieu = p ? p.muc_tieu : '';
  r.vung = p ? p.vung : '';
  r.bv = p && BV[norm(p.muc_tieu)] ? BV[norm(p.muc_tieu)][s(r.intent)] || '' : '';
  // Template step 7 filter: competitor shop names and off-topic queries are excluded automatically (owner can override by clearing loc).
  const COMPETITORS = ['việt thanh', 'nguyễn kim', 'sao việt', 'thành đạt', 'trắc địa sài gòn', 'hải ly', 'rtkvn'];
  const OFFTOPIC = ['tiếng trung', 'máy bay', 'xào', ' @ ', 'hình ảnh', 'công suất', 'khấu hao'];
  if (!s(r.loc) && COMPETITORS.some((x) => kw.includes(x))) { r.loc = 'Loại'; r.ghi_chu = 'Tên đối thủ'; }
  else if (!s(r.loc) && OFFTOPIC.some((x) => (' ' + kw + ' ').includes(x))) { r.loc = 'Loại'; r.ghi_chu = 'Không đúng nhu cầu mua/sử dụng thiết bị'; }
  if (s(r.loc) === 'Loại') { r.kp = ''; r.uu_tien = 'Loại'; }
  else if (p && r.tp !== '' && r.rd !== '' && r.bv !== '') {
    const kp = Math.round((p.wV * r.tp + p.wKD * r.rd + p.wI * r.bv) * 100) / 100;
    r.kp = kp; r.uu_tien = kp >= 2.4 ? 'Ưu tiên cao' : kp >= 1.5 ? 'Triển khai sau' : 'Chưa ưu tiên';
  } else {
    r.kp = '';
    r.uu_tien = !p ? 'Thiếu dòng SP' : r.tp === '' ? 'Chờ volume' : r.rd === '' ? 'Chờ chấm RD (SERP)' : 'Thiếu intent';
  }
  out.push({ json: r });
}
return out;`;
  const nodes = [
    note('## SEO 2 – Gộp Keyword Planner + chấm điểm KP (bước 7b–7c)\n1. Xuất CSV từ Keyword Planner, dán cột Keyword vào **KP_Import!A** và Avg. monthly searches vào **KP_Import!B** (từ dòng 3).\n2. Bấm chạy: volume được gộp vào **Master** (từ khóa mới được thêm), tính TP, RD, BV, KP và mức ưu tiên theo **ThamSo**.\nKP chỉ có khi đã có RD (từ SEO 3 – SERP, hoặc tự nhập cột kd + cong_cu_kd).', [-300, -280]),
    manual([0, 0]),
    read('Đọc Master', 'Master', [200, 0], { once: true }),
    read('Đọc KP_Import', 'KP_Import', [400, 0], { once: true }),
    read('Đọc ThamSo', 'ThamSo', [600, 0], { once: true }),
    code('Chấm điểm KP', score, [800, 0]),
    upsert('Ghi Master', 'Master', 'tu_khoa', [1000, 0]),
  ];
  return wf('SemKpScore0002', 'SEO 2 - Gộp Keyword Planner + chấm điểm KP', nodes,
    chain('Chạy', 'Đọc Master', 'Đọc KP_Import', 'Đọc ThamSo', 'Chấm điểm KP', 'Ghi Master'));
})();

// ---------------------------------------------------------------- SEO 3
const seo3 = (() => {
  seq = 0;
  const pick = LIB + String.raw`
// Pick up to 40 keywords without SERP data yet, highest volume first (skip "Loại").
const done = new Set($('Đọc SERP').all().map((i) => norm(i.json.tu_khoa)).filter(Boolean));
const list = $('Đọc Master').all().map((i) => i.json)
  // Skip keywords Keyword Planner says nobody searches (volume 0) to save Serper credits.
  .filter((r) => s(r.tu_khoa) && s(r.loc) !== 'Loại' && !done.has(norm(r.tu_khoa)) && !(s(r.volume) !== '' && +r.volume === 0))
  .sort((a, b) => (+b.volume || 0) - (+a.volume || 0) || (+b.bv || 0) - (+a.bv || 0))
  .slice(0, 40);
return list.map((r) => ({ json: { q: norm(r.tu_khoa), gl: 'vn', hl: 'vi', num: 10 } }));`;

  const parse = LIB + String.raw`
// Flatten organic results; classify page types; score RD (manual 0-3) and SERP intent.
const MARKET = /(shopee|lazada|tiki|sendo|chotot|amazon|alibaba|1688|dienmayxanh)\./;
const SOCIAL = /(facebook|youtube|tiktok|zalo|reddit|webtretho|voz|tinhte|quora|pinterest|instagram)\./;
const OWN = 'maytracdia.store';
const typeOf = (url, title) => {
  const u = url.toLowerCase(); const t = norm(title);
  if (u.includes(OWN)) return 'Trang mình';
  if (MARKET.test(u)) return 'Sàn TMĐT';
  if (SOCIAL.test(u)) return 'MXH/Diễn đàn/Video';
  if (/wikipedia\.|\.edu\.vn|\.gov\.vn|thuvienphapluat|luatvietnam/.test(u)) return 'Wiki/Pháp luật/Edu';
  if (/\/(san-pham|product|products|sp)\//.test(u) || /-p\d+|\.html?$/.test(u) && /giá|mua|bán/.test(t)) return 'Trang sản phẩm';
  if (/\/(danh-muc|category|collections|may-[a-z-]+\/?$)/.test(u)) return 'Danh mục';
  if (/\/(tin-tuc|blog|kien-thuc|news|bai-viet|huong-dan|tu-van)\//.test(u)) return 'Bài viết';
  return 'Khác';
};
const rows = [];
const master = [];
const reqs = $('Chọn từ khóa').all();
$input.all().forEach((res, i) => {
  const kw = reqs[i] ? reqs[i].json.q : null;
  if (!kw) return;
  const d = res.json || {};
  const org = Array.isArray(d.organic) ? d.organic.slice(0, 10) : [];
  if (!org.length) return;
  const feats = [];
  if (d.peopleAlsoAsk) feats.push('PAA');
  if (d.shopping) feats.push('Shopping');
  if (d.videos) feats.push('Video');
  if (d.places || d.localResults) feats.push('Map');
  if (d.ads) feats.push('Ads');
  const types = [];
  org.forEach((o, idx) => {
    const url = s(o.link).replace(/[?&]srsltid=[^&#]*/, '');
    const domain = ((url.match(/^https?:\/\/([^/?#]+)/) || [])[1] || '').replace(/^www\./, '').toLowerCase();
    const type = typeOf(url, o.title);
    types.push(type);
    rows.push({ json: { tu_khoa: kw, vi_tri: o.position || idx + 1, url, domain, tieu_de: s(o.title), loai_trang: type, serp_features: feats.join(', '), ngay_lay: today } });
  });
  // Manual RD (template 00_Tham_so D): weak SERP = easy.
  const top = types.slice(0, 10);
  const weak = top.filter((t) => t === 'MXH/Diễn đàn/Video' || t === 'Khác').length;
  const market = top.filter((t) => t === 'Sàn TMĐT').length;
  let rd = 2;
  if (weak >= 4) rd = 3; else if (market >= 4) rd = 0; else if (market >= 2 && weak <= 1) rd = 1;
  const articles = top.filter((t) => t === 'Bài viết' || t === 'Wiki/Pháp luật/Edu').length;
  const commerce = top.filter((t) => t === 'Trang sản phẩm' || t === 'Danh mục' || t === 'Sàn TMĐT').length;
  let intent = guessIntent(kw);
  if (commerce >= 6 || feats.includes('Shopping')) intent = 'Transactional';
  else if (articles >= 6) intent = /(so sánh|loại nào|tốt|nên|tiêu chí|chọn)/.test(kw) ? 'Commercial' : 'Informational';
  const ownPos = org.findIndex((o) => s(o.link).includes(OWN));
  master.push({ tu_khoa: kw, kd: rd, cong_cu_kd: 'Thủ công', intent, ghi_chu: 'SERP ' + today + ': ' + commerce + ' trang bán, ' + articles + ' bài viết, ' + market + ' sàn' + (ownPos >= 0 ? '; web mình #' + (ownPos + 1) : '') });
});
return rows;`;

  const toMaster = String.raw`return $('Phân tích SERP').all().length ? (() => { const out = []; const seen = new Set(); return out; })() : [];`;
  // (Master update built inside a dedicated node to keep items clean.)
  const masterRows = LIB + String.raw`
const reqs = $('Chọn từ khóa').all();
const out = [];
$('Serper').all().forEach((res, i) => {
  const kw = reqs[i] ? reqs[i].json.q : null;
  const d = res.json || {};
  if (!kw || !Array.isArray(d.organic) || !d.organic.length) return;
  const serp = $('Phân tích SERP').all().filter((r) => r.json.tu_khoa === kw).map((r) => r.json);
  const types = serp.map((r) => r.loai_trang);
  const weak = types.filter((t) => t === 'MXH/Diễn đàn/Video' || t === 'Khác').length;
  const market = types.filter((t) => t === 'Sàn TMĐT').length;
  let rd = 2; if (weak >= 4) rd = 3; else if (market >= 4) rd = 0; else if (market >= 2 && weak <= 1) rd = 1;
  const articles = types.filter((t) => t === 'Bài viết' || t === 'Wiki/Pháp luật/Edu').length;
  const commerce = types.filter((t) => t === 'Trang sản phẩm' || t === 'Danh mục' || t === 'Sàn TMĐT').length;
  let intent = guessIntent(kw);
  const feats = serp[0] ? serp[0].serp_features : '';
  if (commerce >= 6 || feats.includes('Shopping')) intent = 'Transactional';
  else if (articles >= 6) intent = /(so sánh|loại nào|tốt|nên|tiêu chí|chọn)/.test(kw) ? 'Commercial' : 'Informational';
  const own = serp.find((r) => r.loai_trang === 'Trang mình');
  out.push({ json: { tu_khoa: kw, kd: rd, cong_cu_kd: 'Thủ công', intent, ghi_chu: 'SERP ' + today + ': ' + commerce + ' trang bán/danh mục, ' + articles + ' bài viết, ' + market + ' sàn' + (own ? '; web mình #' + own.vi_tri : '') } });
});
return out;`;

  const nodes = [
    note('## SEO 3 – Lấy SERP Google & chấm RD (bước 5, 7)\nCần credential **Serper API** (Header Auth: Name = `X-API-KEY`, Value = key từ serper.dev).\nMỗi lần chạy lấy top 10 Google (VN) cho tối đa 40 từ khóa chưa có SERP, ưu tiên volume cao → tab **SERP**. Đồng thời chấm RD thủ công 0–3 và intent theo SERP vào **Master**. Chạy xong thì chạy lại **SEO 2** để có KP. Mỗi từ khóa tốn 1 lượt Serper (gói miễn phí 2.500 lượt).', [-300, -300], 480, 240),
    manual([0, 0]),
    read('Đọc Master', 'Master', [200, 0], { once: true }),
    read('Đọc SERP', 'SERP', [400, 0], { once: true }),
    code('Chọn từ khóa', pick, [600, 0]),
    node('Serper', 'n8n-nodes-base.httpRequest', 4.2, {
      method: 'POST', url: 'https://google.serper.dev/search',
      authentication: 'genericCredentialType', genericAuthType: 'httpHeaderAuth',
      sendBody: true, specifyBody: 'json', jsonBody: '={{ JSON.stringify($json) }}',
      options: { batching: { batch: { batchSize: 3, batchInterval: 1000 } }, response: { response: { neverError: true } }, timeout: 20000 },
    }, [800, 0], { onError: 'continueRegularOutput', credentials: { httpHeaderAuth: { id: '', name: 'Serper API' } } }),
    code('Phân tích SERP', parse, [1000, -80]),
    append('Ghi SERP', 'SERP', [1200, -80]),
    code('Cập nhật RD & intent', masterRows, [1400, 80]),
    upsert('Ghi Master', 'Master', 'tu_khoa', [1600, 80]),
  ];
  return wf('SemSerpFetch003', 'SEO 3 - SERP Google + chấm RD (Serper)', nodes,
    chain('Chạy', 'Đọc Master', 'Đọc SERP', 'Chọn từ khóa', 'Serper', 'Phân tích SERP', 'Ghi SERP', 'Cập nhật RD & intent', 'Ghi Master'));
})();

// ---------------------------------------------------------------- SEO 4
const seo4 = (() => {
  seq = 0;
  const cluster = LIB + String.raw`
// SERP-overlap clustering: two keywords share >= 3 of their top-10 URLs -> same group (union-find).
const MIN_SHARED = 3;
const serp = {};
for (const i of $('Đọc SERP').all()) {
  const kw = norm(i.json.tu_khoa); const u = s(i.json.url).replace(/[?#].*$/, '').replace(/\/$/, '');
  if (!kw || !u) continue;
  (serp[kw] = serp[kw] || new Set()).add(u);
}
const master = {};
for (const i of $('Đọc Master').all()) { const k = norm(i.json.tu_khoa); if (k) master[k] = i.json; }
const kws = Object.keys(serp).filter((k) => !master[k] || s(master[k].loc) !== 'Loại');
const parent = {}; kws.forEach((k) => (parent[k] = k));
const find = (k) => (parent[k] === k ? k : (parent[k] = find(parent[k])));
const shared = {};
for (let a = 0; a < kws.length; a++) for (let b = a + 1; b < kws.length; b++) {
  let n = 0; for (const u of serp[kws[a]]) if (serp[kws[b]].has(u)) n++;
  if (n >= MIN_SHARED) { parent[find(kws[a])] = find(kws[b]); shared[kws[a]] = Math.max(shared[kws[a]] || 0, n); shared[kws[b]] = Math.max(shared[kws[b]] || 0, n); }
}
const groups = {};
for (const k of kws) (groups[find(k)] = groups[find(k)] || []).push(k);
const vol = (k) => +(master[k] && master[k].volume) || 0;
const kp = (k) => +(master[k] && master[k].kp) || 0;
const clusters = []; const masterUpd = [];
for (const members of Object.values(groups)) {
  members.sort((a, b) => vol(b) - vol(a) || kp(b) - kp(a));
  const main = members[0];
  const intents = {}; members.forEach((k) => { const it = s(master[k] && master[k].intent) || guessIntent(k); intents[it] = (intents[it] || 0) + 1; });
  const intent = Object.entries(intents).sort((a, b) => b[1] - a[1])[0][0];
  clusters.push({ dong_sp: s(master[main] && master[main].dong_sp), nhom: main, tu_khoa_chinh: main, cac_tu_khoa: members.join(', '), tong_volume: members.reduce((t, k) => t + vol(k), 0), kp_cao_nhat: Math.max(...members.map(kp)) || '', intent, so_url_trung: members.length > 1 ? Math.max(...members.map((k) => shared[k] || 0)) : 0, ghi_chu: members.length === 1 ? 'Đứng riêng (SERP không trùng từ khóa nào)' : '' });
  members.forEach((k) => masterUpd.push({ tu_khoa: k, nhom: main }));
}
clusters.sort((a, b) => (+b.kp_cao_nhat || 0) - (+a.kp_cao_nhat || 0) || b.tong_volume - a.tong_volume);
return clusters.map((c) => ({ json: { ...c, _master: undefined } }));`;

  const masterGroups = LIB + String.raw`
const out = [];
for (const c of $('Gom nhóm theo SERP').all()) for (const k of s(c.json.cac_tu_khoa).split(', ')) if (k) out.push({ json: { tu_khoa: k, nhom: c.json.nhom } });
return out;`;

  const mapping = LIB + String.raw`
// Suggest a target page per cluster: own URL already ranking in the SERP, else best title match among existing pages.
const plain = (t) => norm(t).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');
const tok = (t) => new Set(plain(t).split(/[^a-z0-9]+/).filter((w) => w.length > 1 && !['may', 'la', 'gi', 'va', 'cho', 'cua', 'nhu', 'the', 'nao', 'co'].includes(w)));
const pages = $('Đọc TrangHienCo').all().map((i) => i.json).filter((p) => s(p.url));
const done = new Set($('Đọc Mapping').all().map((i) => norm(i.json.nhom)).filter(Boolean));
const ownInSerp = {};
for (const i of $('Đọc SERP').all()) if (s(i.json.loai_trang) === 'Trang mình') { const k = norm(i.json.tu_khoa); if (!(k in ownInSerp) || +i.json.vi_tri < ownInSerp[k].pos) ownInSerp[k] = { url: s(i.json.url), pos: +i.json.vi_tri }; }
const out = [];
for (const c of $('Gom nhóm theo SERP').all().map((i) => i.json)) {
  if (done.has(norm(c.nhom))) continue;
  const members = s(c.cac_tu_khoa).split(', ');
  const own = members.map((k) => ownInSerp[k]).filter(Boolean).sort((a, b) => a.pos - b.pos)[0];
  let best = null, bestScore = 0;
  const ct = tok(members.slice(0, 3).join(' '));
  const wantArticle = /Informational|Commercial/.test(s(c.intent));
  const pool = pages.filter((p) => wantArticle ? s(p.loai) === 'Bài viết' && /\/tin-tuc\/[^/]+$/.test(s(p.url)) && !/\/chuyen-muc\//.test(s(p.url)) : ['Danh mục', 'Sản phẩm', 'Thương hiệu'].includes(s(p.loai)));
  for (const p of pool) {
    const pt = tok(s(p.tieu_de) + ' ' + s(p.h1) + ' ' + s(p.url).split('/').pop().replace(/-/g, ' '));
    let inter = 0; for (const w of ct) if (pt.has(w)) inter++;
    // Articles must share at least 2 topic words (a generic "máy thủy bình là gì" page is not the target for a brand query).
    // Tie-break: prefer the page with fewer extra words ("Máy thủy bình" beats "Máy thủy bình Leica" for the head term).
    const sc = ct.size && (!wantArticle || inter >= 2) ? inter / ct.size - 0.01 * Math.max(0, pt.size - inter) : 0;
    if (sc > bestScore) { bestScore = sc; best = p; }
  }
  let huong = 'Tạo mới', trang = '', diem = '';
  if (own) { trang = own.url; diem = 'đang top ' + own.pos; huong = own.pos <= 3 ? 'Giữ' : 'Cập nhật'; }
  else if (best && bestScore >= (wantArticle ? 0.75 : 0.6)) { trang = s(best.url); diem = Math.round(bestScore * 100) + '%'; huong = 'Cập nhật'; }
  out.push({ json: { dong_sp: s(c.dong_sp), nhom: c.nhom, tu_khoa_chinh: c.tu_khoa_chinh, intent: c.intent, trang_goi_y: trang, diem_khop: diem, huong_xu_ly: huong, trang_chot: '', ly_do: '', trang_thai: 'Chờ duyệt' } });
}
return out;`;

  const nodes = [
    note('## SEO 4 – Gom nhóm & phân bổ (bước 8–9)\nGom từ khóa có ≥ 3 URL trùng trong top 10 vào cùng nhóm (tab **Cluster**, ghi lại cột nhom ở **Master**). Sau đó gợi ý trang đích cho mỗi nhóm mới (tab **Mapping**): trang của mình đang lên top, hoặc trang hiện có khớp tiêu đề; không có thì "Tạo mới". Chủ shop/Claude điền **trang_chot** và đổi trang_thai = Duyệt.\nChạy **SEO 5** trước để có tab TrangHienCo.', [-300, -300], 480, 240),
    manual([0, 0]),
    read('Đọc Master', 'Master', [200, 0], { once: true }),
    read('Đọc SERP', 'SERP', [400, 0], { once: true }),
    read('Đọc TrangHienCo', 'TrangHienCo', [600, 0], { once: true }),
    read('Đọc Mapping', 'Mapping', [800, 0], { once: true }),
    code('Gom nhóm theo SERP', cluster, [1000, 0]),
    clear('Xóa Cluster cũ', 'Cluster', [1200, -120]),
    code('Giữ danh sách nhóm', String.raw`return $('Gom nhóm theo SERP').all().map((i) => ({ json: Object.fromEntries(Object.entries(i.json).filter(([k]) => !k.startsWith('_'))) }));`, [1400, -120]),
    append('Ghi Cluster', 'Cluster', [1600, -120]),
    code('Nhóm cho Master', masterGroups, [1200, 40]),
    upsert('Ghi nhóm vào Master', 'Master', 'tu_khoa', [1400, 40]),
    code('Gợi ý trang đích', mapping, [1200, 200]),
    append('Ghi Mapping', 'Mapping', [1400, 200]),
  ];
  const c = chain('Chạy', 'Đọc Master', 'Đọc SERP', 'Đọc TrangHienCo', 'Đọc Mapping', 'Gom nhóm theo SERP');
  c['Gom nhóm theo SERP'] = { main: [[link('Xóa Cluster cũ')]] };
  Object.assign(c, chain('Xóa Cluster cũ', 'Giữ danh sách nhóm', 'Ghi Cluster', 'Nhóm cho Master', 'Ghi nhóm vào Master', 'Gợi ý trang đích', 'Ghi Mapping'));
  // Run the side branches once each (executeOnce) since they read upstream nodes by name.
  for (const n of nodes) if (['Nhóm cho Master', 'Gợi ý trang đích', 'Xóa Cluster cũ'].includes(n.name)) n.executeOnce = true;
  return wf('SemClusterMap04', 'SEO 4 - Gom nhóm & phân bổ từ khóa', nodes, c);
})();

// ---------------------------------------------------------------- SEO 5
const seo5 = (() => {
  seq = 0;
  const locs = String.raw`
const xml = String($json.data || '');
const urls = [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1]);
const lastmod = [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].reduce((o, m) => { const l = (m[1].match(/<loc>\s*([^<\s]+)/) || [])[1]; const d = (m[1].match(/<lastmod>([^<]+)/) || [])[1]; if (l) o[l] = d || ''; return o; }, {});
return urls.filter((u) => !/\/(gio-hang|thanh-toan|tai-khoan|quan-tri)/.test(u)).map((u) => ({ json: { url: u, lastmod: lastmod[u] || '' } }));`;
  const extract = String.raw`
const pages = $('Danh sách URL').all();
const dec = (t) => String(t || '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#039;|&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
return $input.all().map((res, i) => {
  const p = pages[i] ? pages[i].json : {};
  const h = String(res.json.data || '');
  const title = dec((h.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1]);
  const desc = dec((h.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)/i) || h.match(/<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description/i) || [])[1]);
  const h1 = dec((h.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [])[1]);
  const u = String(p.url || '');
  const loai = /\/san-pham\//.test(u) ? 'Sản phẩm' : /\/danh-muc\//.test(u) ? 'Danh mục' : /\/thuong-hieu\//.test(u) ? 'Thương hiệu' : /\/tin-tuc\//.test(u) ? 'Bài viết' : /\/chinh-sach\//.test(u) ? 'Chính sách' : 'Khác';
  return { json: { url: u, loai, tieu_de: title, meta_description: desc, h1, lastmod: p.lastmod || '' } };
});`;
  const nodes = [
    note('## SEO 5 – Trang hiện có trên web (bước 9)\nĐọc sitemap.xml của maytracdia.store, tải từng trang, lấy tiêu đề, meta description, H1 → tab **TrangHienCo**. Dùng để phân bổ từ khóa (tránh viết trùng trang đã có). Chạy lại mỗi khi web có thêm nhiều trang/bài mới.', [-300, -260]),
    manual([0, 0]),
    httpGetText('Tải sitemap', 'https://maytracdia.store/sitemap.xml', [200, 0], null, 1),
    code('Danh sách URL', locs, [400, 0]),
    httpGetText('Tải trang', '={{ $json.url }}', [600, 0], null, 3),
    code('Lấy tiêu đề, H1', extract, [800, 0]),
    upsert('Ghi TrangHienCo', 'TrangHienCo', 'url', [1000, 0]),
  ];
  return wf('SemSiteInvent05', 'SEO 5 - Trang hiện có trên web (sitemap)', nodes,
    chain('Chạy', 'Tải sitemap', 'Danh sách URL', 'Tải trang', 'Lấy tiêu đề, H1', 'Ghi TrangHienCo'));
})();

// ---------------------------------------------------------------- SEO 6
const seo6 = (() => {
  seq = 0;
  const pick = LIB + String.raw`
// Top 5 competitor URLs (not own site, not marketplaces/social) for approved/high-priority clusters not analysed yet.
const done = new Set($('Đọc DoiThu').all().map((i) => norm(i.json.nhom)).filter(Boolean));
const clusters = $('Đọc Cluster').all().map((i) => i.json).filter((c) => s(c.nhom) && !done.has(norm(c.nhom)))
  .sort((a, b) => (+b.kp_cao_nhat || 0) - (+a.kp_cao_nhat || 0) || (+b.tong_volume || 0) - (+a.tong_volume || 0)).slice(0, 4);
const serp = $('Đọc SERP').all().map((i) => i.json);
const out = [];
for (const c of clusters) {
  const rows = serp.filter((r) => norm(r.tu_khoa) === norm(c.tu_khoa_chinh) && !['Trang mình', 'Sàn TMĐT', 'MXH/Diễn đàn/Video'].includes(s(r.loai_trang)))
    .sort((a, b) => +a.vi_tri - +b.vi_tri).slice(0, 5);
  for (const r of rows) out.push({ json: { nhom: c.nhom, tu_khoa_chinh: c.tu_khoa_chinh, vi_tri: r.vi_tri, url: r.url } });
}
return out;`;
  const analyse = String.raw`
// Content audit of each competitor page: length, headings, tables, FAQ, video, price.
const src = $('Chọn trang đối thủ').all();
return $input.all().map((res, i) => {
  const p = src[i] ? src[i].json : {};
  let h = String(res.json.data || '');
  h = h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<noscript[\s\S]*?<\/noscript>/gi, ' ');
  const body = (h.match(/<article[\s\S]*?<\/article>/i) || h.match(/<main[\s\S]*?<\/main>/i) || [h])[0];
  const txt = body.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
  const ENT = { nbsp: ' ', amp: '&', quot: '"', lt: '<', gt: '>', aacute: 'á', agrave: 'à', acirc: 'â', atilde: 'ã', eacute: 'é', egrave: 'è', ecirc: 'ê', iacute: 'í', igrave: 'ì', oacute: 'ó', ograve: 'ò', ocirc: 'ô', otilde: 'õ', uacute: 'ú', ugrave: 'ù', yacute: 'ý', Aacute: 'Á', Agrave: 'À', Acirc: 'Â', Eacute: 'É', Ecirc: 'Ê', Oacute: 'Ó', Ocirc: 'Ô', Uacute: 'Ú' };
  const dec = (t) => t.replace(/&#(\d+);/g, (m, c) => String.fromCharCode(+c)).replace(/&#x([0-9a-f]+);/gi, (m, c) => String.fromCharCode(parseInt(c, 16))).replace(/&([a-zA-Z]+);/g, (m, k) => (k in ENT ? ENT[k] : m));
  const h2 = [...body.matchAll(/<h2[^>]*>([\s\S]*?)<\/h2>/gi)].map((m) => dec(m[1].replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim()).filter(Boolean);
  return { json: {
    nhom: p.nhom, tu_khoa_chinh: p.tu_khoa_chinh, vi_tri: p.vi_tri, url: p.url,
    so_chu: txt ? txt.split(' ').length : 0, so_h2: h2.length, cac_h2: h2.slice(0, 15).join(' | ').slice(0, 1500),
    co_bang: /<table/i.test(body) ? 'Có' : 'Không',
    co_faq: /FAQPage|câu hỏi thường gặp|hỏi đáp|faq/i.test(h) ? 'Có' : 'Không',
    co_video: /youtube\.com\/embed|<video|youtu\.be/i.test(body) ? 'Có' : 'Không',
    co_gia: /\d[\d.,]{2,}\s?(₫|đ|vnđ|vnd)/i.test(txt) ? 'Có' : 'Không',
    lam_tot_hon: '',
  } };
});`;
  const nodes = [
    note('## SEO 6 – Phân tích đối thủ (bước 9b)\nVới tối đa 4 nhóm KP cao nhất chưa phân tích: lấy top 5 đối thủ (bỏ web mình, sàn, MXH) từ tab SERP, tải trang, đo số chữ, các H2, có bảng/FAQ/video/giá không → tab **DoiThu**. Cột **lam_tot_hon** để Claude điền sau khi đọc (Claude Pro, miễn phí).\nCần chạy SEO 3 và SEO 4 trước.', [-300, -260]),
    manual([0, 0]),
    read('Đọc Cluster', 'Cluster', [200, 0], { once: true }),
    read('Đọc SERP', 'SERP', [400, 0], { once: true }),
    read('Đọc DoiThu', 'DoiThu', [600, 0], { once: true }),
    code('Chọn trang đối thủ', pick, [800, 0]),
    httpGetText('Tải trang đối thủ', '={{ $json.url }}', [1000, 0], null, 2),
    code('Đo nội dung', analyse, [1200, 0]),
    append('Ghi DoiThu', 'DoiThu', [1400, 0]),
  ];
  return wf('SemCompetitor06', 'SEO 6 - Phân tích nội dung đối thủ', nodes,
    chain('Chạy', 'Đọc Cluster', 'Đọc SERP', 'Đọc DoiThu', 'Chọn trang đối thủ', 'Tải trang đối thủ', 'Đo nội dung', 'Ghi DoiThu'));
})();

// ---------------------------------------------------------------- SEO 7
// Idea from the owner's sample flow (competitor sitemap analysis), rebuilt without paid AI:
// list a competitor's articles from its sitemap, extract title/H1, flag topics we do not cover yet.
const seo7 = (() => {
  seq = 0;
  const suggest = LIB + String.raw`
// Competitors to crawl: rows of DoiThuWeb with trang_thai = "Chạy"; also suggest frequent SERP domains.
const SKIP = /(maytracdia\.store|shopee|lazada|tiki|sendo|chotot|facebook|youtube|tiktok|wikipedia|google|zalo)/;
const listed = $('Đọc DoiThuWeb').all().map((i) => i.json).filter((r) => s(r.domain));
const known = new Set(listed.map((r) => norm(r.domain)));
const freq = {};
for (const i of $('Đọc SERP').all()) { const d = norm(i.json.domain) || ((s(i.json.url).match(/^https?:\/\/([^/?#]+)/) || [])[1] || '').replace(/^www\./, '').toLowerCase(); if (d && !SKIP.test(d)) freq[d] = (freq[d] || 0) + 1; }
const suggestions = Object.entries(freq).filter(([d, n]) => n >= 3 && !known.has(d)).sort((a, b) => b[1] - a[1]).slice(0, 10)
  .map(([d, n]) => ({ domain: d, sitemap_url: '', so_lan_tren_serp: n, trang_thai: 'Gợi ý', so_bai: '', ngay_quet: '' }));
const run = listed.filter((r) => s(r.trang_thai) === 'Chạy').slice(0, 1)
  .map((r) => ({ domain: norm(r.domain), sitemap_url: s(r.sitemap_url) }));
return [...suggestions.map((r) => ({ json: { ...r, _kind: 'suggest' } })), ...run.map((r) => ({ json: { ...r, _kind: 'run' } }))];`;
  const onlySuggest = String.raw`return $('Chọn đối thủ').all().filter((i) => i.json._kind === 'suggest').map((i) => { const { _kind, ...r } = i.json; return { json: r }; });`;
  const onlyRun = String.raw`return $('Chọn đối thủ').all().filter((i) => i.json._kind === 'run').map((i) => ({ json: { domain: i.json.domain, sitemap_url: i.json.sitemap_url, url: 'https://' + i.json.domain + '/robots.txt' } }));`;
  const findSitemap = String.raw`
// Sitemap from DoiThuWeb if set (and not the bare /sitemap.xml guess), else from robots.txt, else /sitemap_index.xml.
const base = $('Chỉ đối thủ cần quét').all();
return $input.all().map((res, i) => {
  const b = base[i] ? base[i].json : {};
  const given = String(b.sitemap_url || '').trim();
  const robots = [...String(res.json.data || '').matchAll(/^\s*sitemap:\s*(\S+)/gim)].map((m) => m[1]);
  const url = given && !/\/sitemap\.xml$/.test(given) ? given : robots[0] || 'https://' + b.domain + '/sitemap_index.xml';
  return { json: { domain: b.domain, url } };
});`;
  const children = String.raw`
// Sitemap index -> child sitemaps that look like posts; plain sitemap -> itself.
const base = $('Tìm sitemap').all();
const out = [];
$input.all().forEach((res, i) => {
  const b = base[i] ? base[i].json : null; if (!b) return;
  const xml = String(res.json.data || '');
  if (/<sitemapindex/i.test(xml)) {
    const locs = [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1]);
    const posts = locs.filter((u) => /(post|blog|tin-tuc|news|bai-viet|kien-thuc|article)/i.test(u));
    (posts.length ? posts : locs).slice(0, 5).forEach((u) => out.push({ json: { domain: b.domain, url: u } }));
  } else out.push({ json: { domain: b.domain, url: b.url } });
});
return out;`;
  const articleUrls = LIB + String.raw`
// Collect article-like URLs (max 120), skipping ones already in DoiThuBaiViet.
const src = $('Sitemap con').all();
const done = new Set($('Đọc DoiThuBaiViet').all().map((i) => s(i.json.url)).filter(Boolean));
const seen = new Set(); const out = [];
$input.all().forEach((res, i) => {
  const d = src[i] ? src[i].json.domain : '';
  const xml = String(res.json.data || '');
  for (const m of xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)) {
    const u = m[1];
    if (seen.has(u) || done.has(u)) continue;
    if (/\.(jpg|jpeg|png|webp|gif|pdf)$/i.test(u) || /\/(tag|tags|author|page|category|wp-content)\//i.test(u)) continue;
    const pathOnly = u.replace(/^https?:\/\/[^/]+/, '');
    if (pathOnly.split('/').filter(Boolean).length === 0) continue;
    seen.add(u); out.push({ json: { domain: d, url: u } });
  }
});
return out.slice(0, 120);`;
  const gap = LIB + String.raw`
// Title/H1 of each competitor article + do we already cover the topic (title-token overlap with our pages/keywords)?
const src = $('URL bài đối thủ').all();
const plain = (t) => norm(t).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');
const STOP = new Set(['may', 'la', 'gi', 'va', 'cho', 'cua', 'nhu', 'the', 'nao', 'co', 'cac', 'nhung', 'mot', 'voi', 'trong', 'khi', 'de', 'tai', 'tu', 'den', 'ban', 'nhat', 'moi', '2024', '2025', '2026']);
const tok = (t) => new Set(plain(t).split(/[^a-z0-9]+/).filter((w) => w.length > 1 && !STOP.has(w)));
const ours = [
  ...$('Đọc TrangHienCo').all().map((i) => s(i.json.tieu_de) + ' ' + s(i.json.h1)),
  ...$('Đọc HangDoi').all().map((i) => s(i.json.title)),
].map(tok).filter((t) => t.size);
const dec = (t) => String(t || '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
return $input.all().map((res, i) => {
  const p = src[i] ? src[i].json : {};
  const h = String(res.json.data || '');
  const title = dec((h.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1]);
  const h1 = dec((h.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [])[1]);
  const words = h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().split(' ').length;
  const t = tok(h1 || title || p.url.split('/').pop().replace(/-/g, ' '));
  let best = 0;
  for (const o of ours) { let n = 0; for (const w of t) if (o.has(w)) n++; best = Math.max(best, t.size ? n / t.size : 0); }
  return { json: { domain: p.domain, url: p.url, tieu_de: title, h1, so_chu_trang: words, do_trung_web_minh: Math.round(best * 100) + '%', khoang_trong: best < 0.5 ? 'Mình chưa có' : 'Đã có chủ đề gần', ghi_chu: '', ngay_quet: today } };
});`;
  const markDone = LIB + String.raw`
const counts = {}; for (const i of $('Tiêu đề & khoảng trống').all()) counts[i.json.domain] = (counts[i.json.domain] || 0) + 1;
return $('Chỉ đối thủ cần quét').all().map((i) => ({ json: { domain: i.json.domain, trang_thai: 'Đã quét', so_bai: counts[i.json.domain] || 0, ngay_quet: today } }));`;

  const nodes = [
    note('## SEO 7 – Quét sitemap đối thủ (bước 9b, mức website)\nÝ tưởng từ flow mẫu của bạn, làm lại không tốn phí AI.\n1. Chạy lần đầu: n8n gợi ý các domain hay xuất hiện trong SERP vào tab **DoiThuWeb** (trang_thai = Gợi ý).\n2. Đổi trang_thai = **Chạy** cho đối thủ muốn quét (sửa sitemap_url nếu cần).\n3. Chạy lại: đọc sitemap, lấy tối đa 120 bài, ghi tiêu đề/H1 và đánh dấu **Mình chưa có** vào tab **DoiThuBaiViet**. Claude đọc tab này để đề xuất bài mới.', [-300, -300], 500, 260),
    manual([0, 0]),
    read('Đọc DoiThuWeb', 'DoiThuWeb', [200, 0], { once: true }),
    read('Đọc SERP', 'SERP', [400, 0], { once: true }),
    read('Đọc DoiThuBaiViet', 'DoiThuBaiViet', [600, 0], { once: true }),
    read('Đọc TrangHienCo', 'TrangHienCo', [800, 0], { once: true }),
    read('Đọc HangDoi', 'HangDoi', [1000, 0], { once: true }),
    code('Chọn đối thủ', suggest, [1200, 0]),
    code('Chỉ gợi ý', onlySuggest, [1400, -160]),
    upsert('Ghi gợi ý đối thủ', 'DoiThuWeb', 'domain', [1600, -160]),
    code('Chỉ đối thủ cần quét', onlyRun, [1400, 80]),
    httpGetText('Tải robots.txt', '={{ $json.url }}', [1500, 200], null, 1),
    code('Tìm sitemap', findSitemap, [1550, 80]),
    httpGetText('Tải sitemap đối thủ', '={{ $json.url }}', [1600, 80], null, 1),
    code('Sitemap con', children, [1800, 80]),
    httpGetText('Tải sitemap con', '={{ $json.url }}', [2000, 80], null, 2),
    code('URL bài đối thủ', articleUrls, [2200, 80]),
    httpGetText('Tải bài đối thủ', '={{ $json.url }}', [2400, 80], null, 3),
    code('Tiêu đề & khoảng trống', gap, [2600, 80]),
    append('Ghi DoiThuBaiViet', 'DoiThuBaiViet', [2800, 80]),
    code('Đánh dấu đã quét', markDone, [3000, 80]),
    upsert('Cập nhật DoiThuWeb', 'DoiThuWeb', 'domain', [3200, 80]),
  ];
  for (const n of nodes) if (['Đánh dấu đã quét'].includes(n.name)) n.executeOnce = true;
  const c = chain('Chạy', 'Đọc DoiThuWeb', 'Đọc SERP', 'Đọc DoiThuBaiViet', 'Đọc TrangHienCo', 'Đọc HangDoi', 'Chọn đối thủ');
  c['Chọn đối thủ'] = { main: [[link('Chỉ gợi ý'), link('Chỉ đối thủ cần quét')]] };
  Object.assign(c, chain('Chỉ gợi ý', 'Ghi gợi ý đối thủ'));
  Object.assign(c, chain('Chỉ đối thủ cần quét', 'Tải robots.txt', 'Tìm sitemap', 'Tải sitemap đối thủ', 'Sitemap con', 'Tải sitemap con', 'URL bài đối thủ', 'Tải bài đối thủ', 'Tiêu đề & khoảng trống', 'Ghi DoiThuBaiViet', 'Đánh dấu đã quét', 'Cập nhật DoiThuWeb'));
  for (const n of nodes) if (['Chỉ gợi ý', 'Chỉ đối thủ cần quét'].includes(n.name)) n.executeOnce = true;
  return wf('SemCompSitemap7', 'SEO 7 - Quét sitemap đối thủ', nodes, c);
})();

// ---------------------------------------------------------------- SEO 8 (Gemini writer)
// Free-tier Gemini API writes one article per run for the top "Tạo mới" group and queues it in HangDoi.
const GEMINI_CRED = { httpHeaderAuth: { id: '', name: 'Header Auth account 3' } };
const seo8 = (() => {
  seq = 0;
  const pickModel = String.raw`
// Use the configured model if this key can call it, else the newest Flash model that supports generateContent.
const want = String($('Cấu hình').first().json.model || '').replace(/^models\//, '');
const list = ($input.first().json.models || []).filter((m) => (m.supportedGenerationMethods || []).includes('generateContent')).map((m) => m.name.replace(/^models\//, ''));
let model = list.includes(want) ? want : '';
if (!model) {
  const flash = list.filter((n) => /flash/.test(n) && !/lite|image|tts|live|audio|thinking|exp/.test(n));
  const ver = (n) => parseFloat((n.match(/gemini-(\d+(?:\.\d+)?)/) || [])[1] || '0');
  flash.sort((a, b) => ver(b) - ver(a) || (/preview/.test(a) ? 1 : 0) - (/preview/.test(b) ? 1 : 0));
  model = flash[0] || want || 'gemini-flash-latest';
}
return [{ json: { model, available: list.length } }];`;

  const findPillar = LIB + String.raw`
// Devices without pillar_slug: use our published "… là gì" article about that device (HangDoi has public_url once it is live).
const out = [];
for (const l of $('Đọc ThamSo').all().map((i) => i.json)) {
  if (!s(l.dong_sp) || s(l.pillar_slug)) continue;
  const terms = s(l.tu_nhan_dien).split(',').map((t) => norm(t)).filter(Boolean);
  const hit = $('Đọc HangDoi').all().map((i) => i.json).find((r) => s(r.public_url) && /là gì|là máy gì/.test(norm(r.focus_keyword)) && terms.some((t) => norm(r.focus_keyword).includes(t)));
  if (hit) out.push({ json: { dong_sp: s(l.dong_sp), pillar_slug: s(hit.public_url).replace(/\/$/, '').split('/').pop() } });
}
return out;`;
  const brief = LIB + String.raw`
// Pick the next topic and build the writing brief (all facts the model may use come from the Sheet).
const cfg = $('Cấu hình').first().json;
const model = $('Chọn model').first().json.model;
const written = new Set($('Đọc HangDoi').all().map((i) => norm(i.json.focus_keyword)).filter(Boolean));
const clusters = {}; for (const i of $('Đọc Cluster').all()) clusters[norm(i.json.nhom)] = i.json;
const master = $('Đọc Master').all().map((i) => i.json);
// One article per product line marked "Có" in ThamSo.viet_bai_moi_ngay (e.g. thủy bình, toàn đạc, RTK).
const dongOf = {}; for (const r of master) if (s(r.tu_khoa)) dongOf[norm(r.tu_khoa)] = s(r.dong_sp);
const lines = $('Đọc ThamSo').all().map((i) => i.json).filter((r) => s(r.dong_sp) && /^c[oó]/i.test(s(r.viet_bai_moi_ngay)));
// A published "… là gì" overview becomes the device's pillar automatically (same rule as node "Tìm bài trụ cột đã đăng").
let found = []; try { found = $('Tìm bài trụ cột đã đăng').all(); } catch (e) { found = []; }
for (const l of lines) if (!s(l.pillar_slug)) { const p = found.find((x) => norm(x.json.dong_sp) === norm(l.dong_sp)); if (p) l.pillar_slug = p.json.pillar_slug; }
const kpOf = (m) => +String((clusters[norm(m.nhom)] || {}).kp_cao_nhat || 0).replace(',', '.');
const candidates = $('Đọc Mapping').all().map((i) => i.json)
  .filter((m) => s(m.huong_xu_ly) === 'Tạo mới' && !/Đã viết|Bỏ qua/.test(s(m.trang_thai)) && !written.has(norm(m.tu_khoa_chinh)))
  .map((m) => ({ ...m, dong_sp: s(m.dong_sp) || s((clusters[norm(m.nhom)] || {}).dong_sp) || dongOf[norm(m.tu_khoa_chinh)] || '' }));
const perLine = Math.max(1, +cfg.so_bai_moi_loai || 1);
const plain = (t) => norm(t).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');
const tok = (t) => new Set(plain(t).split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !['may', 'cua', 'cho', 'nao', 'gia', 'the'].includes(w)));
const pages = $('Đọc TrangHienCo').all().map((i) => i.json).filter((p) => /san-pham|danh-muc|tin-tuc\/[^/]+$/.test(s(p.url)) && !/chuyen-muc/.test(s(p.url)));
// Anti-cannibalization: topics already covered by our articles (published pages + queue), compared without device words.
const idTerms = {}; for (const r of $('Đọc ThamSo').all().map((i) => i.json)) idTerms[norm(r.dong_sp)] = new Set([...tok(r.dong_sp), ...s(r.tu_nhan_dien).split(',').flatMap((x) => [...tok(x)])]);
const covered = [
  ...$('Đọc HangDoi').all().map((i) => s(i.json.focus_keyword) + ' ' + s(i.json.title)),
  ...pages.filter((p) => /tin-tuc\//.test(s(p.url))).map((p) => s(p.tieu_de) + ' ' + s(p.h1)),
];
const core = (text, dong) => { const ids = idTerms[norm(dong)] || new Set(); return new Set([...tok(text)].filter((w) => !ids.has(w))); };
const dup = (m) => {
  const a = core(m.tu_khoa_chinh, m.dong_sp);
  if (!a.size) return covered.some((c) => norm(c).includes(norm(m.tu_khoa_chinh)));
  return covered.some((c) => { const b = core(c, m.dong_sp); let n = 0; for (const w of a) if (b.has(w)) n++; return n / a.size >= 0.75; });
};
const todo = [];
for (const l of lines) {
  // Blog posts suit informational/commercial topics; transactional/navigational groups belong on category/product pages.
  // A device without a pillar article gets its "… là gì" overview first, which then becomes the pillar.
  const noPillar = !s(l.pillar_slug);
  const pillarFit = (m) => (noPillar && /là gì|là máy gì/.test(norm(m.tu_khoa_chinh)) ? 1 : 0);
  const blogFit = (m) => (/Informational|Commercial/.test(s(m.intent)) ? 1 : 0);
  candidates.filter((m) => norm(m.dong_sp) === norm(l.dong_sp) && !dup(m))
    .sort((a, b) => pillarFit(b) - pillarFit(a) || blogFit(b) - blogFit(a) || kpOf(b) - kpOf(a)).slice(0, perLine)
    .forEach((m) => todo.push({ ...m, pillar_slug: s(l.pillar_slug), la_tru_cot: pillarFit(m) === 1 }));
}
const seeds = {}; for (const i of $('Đọc Seed').all()) seeds[s(i.json.ma_seed)] = i.json;
const masterRow = {}; for (const r of master) masterRow[norm(r.tu_khoa)] = r;
const gaps = $('Đọc DoiThuBaiViet').all().map((i) => i.json).filter((g) => s(g.khoang_trong) === 'Mình chưa có');
// Our own published articles can be linked too (drafts are not public, so only "Đã đăng").
const ownPosts = $('Đọc HangDoi').all().map((i) => i.json).filter((r) => s(r.public_url)).map((r) => ({ url: s(r.public_url), tieu_de: s(r.title), meta_description: '' }));
pages.push(...ownPosts);
const out = [];
for (const m of todo) {
  const c = clusters[norm(m.nhom)] || {};
  const kws = s(c.cac_tu_khoa).split(', ').filter(Boolean);
  const related = master.filter((r) => s(r.nhom) && norm(r.nhom) === norm(m.nhom)).map((r) => r.tu_khoa).slice(0, 12);
  const comp = $('Đọc DoiThu').all().map((i) => i.json).filter((d) => norm(d.nhom) === norm(m.nhom))
    .map((d) => '- ' + s(d.url) + ' (' + s(d.so_chu) + ' chữ, ' + s(d.so_h2) + ' mục H2, bảng: ' + s(d.co_bang) + ', FAQ: ' + s(d.co_faq) + '): ' + s(d.cac_h2).slice(0, 500)).join('\n');
  const t = tok(m.tu_khoa_chinh + ' ' + kws.join(' '));
  const links = pages.map((p) => { const pt = tok(s(p.tieu_de) + ' ' + s(p.url)); let n = 0; for (const w of t) if (pt.has(w)) n++; return { p, n }; })
    .filter((x) => x.n > 0).sort((a, b) => b.n - a.n).slice(0, 8)
    .map((x) => '- ' + s(x.p.url).replace('https://maytracdia.store', '') + ' : ' + s(x.p.tieu_de).replace(/ \| .*$/, '')
      + (/san-pham/.test(s(x.p.url)) && s(x.p.meta_description) ? ' — THÔNG SỐ TRÊN WEB: ' + s(x.p.meta_description).replace(/Miễn phí vận chuyển.*$/i, '').slice(0, 220) : ''));
  const pillar = m.pillar_slug ? pages.find((p) => s(p.url).endsWith('/' + m.pillar_slug)) : null;
  // Insight (TTM) of the seed this keyword came from; head-term seeds fall back to a seed of the same device and intent.
  const mr = masterRow[norm(m.tu_khoa_chinh)] || {};
  const sd = seeds[s(mr.ma_seed)] || Object.values(seeds).find((x) => norm(x.dong_sp) === norm(m.dong_sp) && s(x.intent) === s(m.intent || c.intent)) || {};
  // Competitor articles we do not cover yet on this topic (tab DoiThuBaiViet).
  const tk = core(m.tu_khoa_chinh + ' ' + kws.slice(0, 3).join(' '), m.dong_sp);
  const gapList = gaps.map((g) => { const gt = core(s(g.h1) || s(g.tieu_de), m.dong_sp); let n = 0; for (const w of tk) if (gt.has(w)) n++; return { g, n }; })
    .filter((x) => x.n > 0).sort((a, b) => b.n - a.n).slice(0, 6).map((x) => '- ' + (s(x.g.h1) || s(x.g.tieu_de)) + ' (' + s(x.g.domain) + ')');
  const prompt = [
    'Bạn là biên tập viên SEO của website bán thiết bị trắc địa maytracdia.store (Trắc địa Lê Linh, bán toàn quốc, chốt đơn qua Zalo/hotline).',
    'Viết MỘT bài blog tiếng Việt có dấu, giọng chuyên môn, dễ hiểu cho kỹ sư, thợ trắc địa và nhà thầu.',
    '',
    'TỪ KHÓA CHÍNH: ' + m.tu_khoa_chinh,
    'TỪ KHÓA PHỤ (lồng tự nhiên): ' + [...new Set([...kws, ...related])].filter((k) => norm(k) !== norm(m.tu_khoa_chinh)).join(', '),
    'INTENT: ' + s(m.intent || c.intent) + (s(sd.giai_doan) ? ' · Giai đoạn mua: ' + s(sd.giai_doan) : ''),
    s(sd.insight) ? 'INSIGHT KHÁCH HÀNG (Truth – Tension – Motivation): ' + s(sd.insight) + '. Bài phải gọi đúng nỗi lo này và giải quyết nó.' : '',
    m.la_tru_cot ? 'VAI TRÒ: BÀI TRỤ CỘT (pillar) của chủ đề "' + m.dong_sp + '": bao quát toàn bộ chủ đề (khái niệm, cấu tạo/nguyên lý, phân loại, ứng dụng, cách chọn, cách sử dụng cơ bản, bảo quản/hiệu chuẩn), mỗi mục ngắn gọn để sau này các bài chuyên sâu liên kết về. 2000–2800 chữ.' : 'VAI TRÒ: bài vệ tinh (cluster) đi sâu đúng một nhu cầu; không lan man sang chủ đề khác.',
    '',
    'ĐỐI THỦ ĐANG ĐỨNG TOP (phải sâu và hữu ích hơn họ, không sao chép):',
    comp || '(chưa có dữ liệu đối thủ)',
    '',
    'CHỦ ĐỀ ĐỐI THỦ ĐÃ VIẾT MÀ WEB MÌNH CHƯA CÓ (liên quan, nên bao quát các ý chính này nếu đúng chủ đề bài):',
    gapList.join('\n') || '(không có)',
    '',
    'LIÊN KẾT NỘI BỘ ĐƯỢC PHÉP DÙNG (chỉ dùng các đường dẫn này, dạng tương đối, 3–6 link):',
    links.join('\n') || '- /danh-muc/may-thuy-binh : Máy thủy bình',
    pillar ? '- ' + s(pillar.url).replace('https://maytracdia.store', '') + ' : bài trụ cột, BẮT BUỘC link ở đoạn mở đầu' : '',
    '',
    'YÊU CẦU:',
    '- 1500–2200 chữ. Từ khóa chính xuất hiện trong 100 chữ đầu, trong title và ít nhất 1 thẻ H2.',
    '- content_html chỉ dùng thẻ p, h2, h3, ul, ol, li, table/thead/tbody/tr/th/td, strong, em, a. KHÔNG dùng h1, không dùng markdown, không style/class.',
    '- Có ít nhất 1 bảng, 1 danh sách bước hoặc checklist, ví dụ thực tế cụ thể.',
    '- TUYỆT ĐỐI không bịa số liệu: thông số máy (độ phóng đại, sai số mm/km, chuẩn IP, trọng lượng...) CHỈ được lấy từ mục "THÔNG SỐ TRÊN WEB" ở trên; model nào không có thông số thì không nêu số. Không nêu giá bán, thống kê, năm thành lập, thị phần.',
    '- Ví dụ tính toán được dùng số giả định nhưng phải ghi rõ là "ví dụ".',
    '- Thuật ngữ: viết "mia" (KHÔNG viết "miara"), "bọt thủy", "góc i". Chu kỳ hiệu chuẩn viết "định kỳ", không ghi số tháng cụ thể.',
    '- Cam kết của shop CHỈ được nêu: hiệu chuẩn máy trước khi giao, hỗ trợ kỹ thuật và hướng dẫn sử dụng, giao hàng toàn quốc, có cả máy mới và máy đã qua sử dụng. Không thêm cam kết khác (không "24/7", không "kiểm tra trước khi thanh toán", không "giấy chứng nhận", không tên thiết bị phòng lab).',
    '- Dịch vụ của shop gọi là "hiệu chuẩn" (có thể nhắc từ "kiểm định" khi khách tìm từ đó). Không cam kết "chính hãng", "CO/CQ".',
    '- Kết bài bằng đoạn kêu gọi: <a href="https://zalo.me/' + cfg.zalo + '"><strong>Chat Zalo ' + cfg.zalo_hien_thi + ' để được tư vấn miễn phí</strong></a>.',
    '- faq: 4–6 câu hỏi người dùng hay hỏi, trả lời 1–3 câu, không lặp lại nguyên văn nội dung bài.',
    '- meta_title ≤ 60 ký tự, meta_description 130–155 ký tự, có từ khóa chính.',
    '- slug: không dấu, gạch ngang, ngắn gọn, chứa từ khóa chính.',
    cfg.yeu_cau_them ? '- YÊU CẦU THÊM CỦA CHỦ SHOP: ' + cfg.yeu_cau_them : '',
  ].join('\n');
  const slugify = (t) => plain(t).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const chuyenMuc = /Informational/.test(s(m.intent || c.intent)) ? cfg.chuyen_muc_huong_dan : cfg.chuyen_muc_chon_may;
  out.push({ json: { nhom: m.nhom, dong_sp: m.dong_sp, pillar_slug: m.pillar_slug, chuyen_muc: chuyenMuc, tu_khoa_chinh: m.tu_khoa_chinh, model, ma_bai: 'AI-' + slugify(m.tu_khoa_chinh).slice(0, 40),
    body: { contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.7, maxOutputTokens: 16384, responseMimeType: 'application/json',
        responseSchema: { type: 'OBJECT', required: ['title', 'slug', 'meta_title', 'meta_description', 'excerpt', 'content_html', 'faq', 'tags'],
          properties: { title: { type: 'STRING' }, slug: { type: 'STRING' }, meta_title: { type: 'STRING' }, meta_description: { type: 'STRING' }, excerpt: { type: 'STRING' }, content_html: { type: 'STRING' },
            tags: { type: 'ARRAY', items: { type: 'STRING' } },
            faq: { type: 'ARRAY', items: { type: 'OBJECT', required: ['question', 'answer'], properties: { question: { type: 'STRING' }, answer: { type: 'STRING' } } } } } } } } } });
}
return out;`;

  const toRow = LIB + String.raw`
// Gemini JSON -> HangDoi row (validated by the posting workflow before it goes to the website).
const src = $('Chọn chủ đề & soạn đề bài').all();
const cfg = $('Cấu hình').first().json;
const out = [];
$input.all().forEach((res, i) => {
  const b = src[i] ? src[i].json : null; if (!b) return;
  const r = res.json || {};
  let a = null, err = '';
  try {
    const text = ((((r.candidates || [])[0] || {}).content || {}).parts || []).map((p) => p.text || '').join('');
    a = JSON.parse(text);
  } catch (e) { err = 'Không đọc được JSON từ Gemini'; }
  if (r.error) err = 'Gemini ' + (r.error.code || '') + ': ' + (r.error.message || '').slice(0, 200);
  if (!a || err) { out.push({ json: { ma_bai: b.ma_bai, trang_thai: 'Lỗi dữ liệu', title: b.tu_khoa_chinh, focus_keyword: b.tu_khoa_chinh, ghi_chu: (err || 'Gemini không trả bài') + ' (model ' + b.model + ')', gui_luc: '' } }); return; }
  const html = s(a.content_html).replace(/<h1[\s>][\s\S]*?<\/h1>/gi, '').replace(/<(script|style|iframe)[\s\S]*?<\/\1>/gi, '');
  out.push({ json: {
    ma_bai: b.ma_bai, trang_thai: cfg.trang_thai_moi, title: s(a.title), slug: s(a.slug), focus_keyword: b.tu_khoa_chinh,
    meta_title: s(a.meta_title), meta_description: s(a.meta_description), excerpt: s(a.excerpt), content_html: html,
    tags: (a.tags || []).slice(0, 8).join(', '), category_slugs: b.chuyen_muc, product_slugs_or_skus: '',
    pillar_slug: b.pillar_slug, faq_json: JSON.stringify((a.faq || []).slice(0, 8)), featured_image_url: '', published_at: '',
    ghi_chu: 'Viết bằng ' + b.model + ' lúc ' + $now.setZone('Asia/Ho_Chi_Minh').toFormat('dd/MM/yyyy HH:mm') + '. Cần người đọc lại trước khi Đăng.',
  } });
});
return out;`;

  const markMapping = String.raw`
const rows = $('Dựng bài cho HangDoi').all();
return $('Chọn chủ đề & soạn đề bài').all().filter((i, k) => rows[k] && rows[k].json.trang_thai !== 'Lỗi dữ liệu').map((i) => ({ json: { nhom: i.json.nhom, trang_thai: 'Đã viết' } }));`;

  const nodes = [
    note('## SEO 8 – Viết bài tự động bằng Gemini (miễn phí)\n6:00 mỗi sáng (hoặc bấm chạy): với MỖI loại thiết bị có viet_bai_moi_ngay = Có ở tab **ThamSo**, lấy nhóm từ khóa ưu tiên cao nhất ở tab **Mapping** có hướng xử lý "Tạo mới", gom từ khóa phụ, dàn ý đối thủ (tab DoiThu), link nội bộ (tab TrangHienCo), nhờ Gemini viết bài → thêm vào tab **HangDoi** (trạng thái trong node Cấu hình). 8:00 workflow "SEO auto post" gửi bài lên web dạng **nháp**.\nCredential **Gemini API**: Header Auth, Name = `x-goog-api-key`, Value = key từ aistudio.google.com.', [-300, -340], 560, 260),
    manual([0, 0]),
    node('Mỗi sáng 6:00', 'n8n-nodes-base.scheduleTrigger', 1.2, { rule: { interval: [{ field: 'days', triggerAtHour: 6 }] } }, [0, -160]),
    node('Cấu hình', 'n8n-nodes-base.set', 3.4, { assignments: { assignments: [
      { id: 'g1', name: 'model', value: 'gemini-3.5-flash', type: 'string' },
      { id: 'g2', name: 'so_bai_moi_loai', value: 1, type: 'number' },
      { id: 'g3', name: 'trang_thai_moi', value: 'Sẵn sàng', type: 'string' },
      { id: 'g4', name: 'chuyen_muc_huong_dan', value: 'huong-dan-su-dung', type: 'string' },
      { id: 'g5', name: 'chuyen_muc_chon_may', value: 'kinh-nghiem-chon-may', type: 'string' },
      { id: 'g6', name: 'zalo', value: '0977932348', type: 'string' },
      { id: 'g7', name: 'zalo_hien_thi', value: '0977 932 348', type: 'string' },
      { id: 'g8', name: 'yeu_cau_them', value: '', type: 'string' },
    ] }, options: {} }, [200, 0], { executeOnce: true }),
    read('Đọc ThamSo', 'ThamSo', [300, -160], { once: true }),
    read('Đọc Mapping', 'Mapping', [400, 0], { once: true }),
    read('Đọc Cluster', 'Cluster', [600, 0], { once: true }),
    read('Đọc DoiThu', 'DoiThu', [800, 0], { once: true }),
    read('Đọc Master', 'Master', [1000, 0], { once: true }),
    read('Đọc TrangHienCo', 'TrangHienCo', [1200, 0], { once: true }),
    read('Đọc HangDoi', 'HangDoi', [1400, 0], { once: true }),
    read('Đọc Seed', 'Seed', [1400, -160], { once: true }),
    read('Đọc DoiThuBaiViet', 'DoiThuBaiViet', [1500, -160], { once: true }),
    node('Danh sách model', 'n8n-nodes-base.httpRequest', 4.2, {
      method: 'GET', url: 'https://generativelanguage.googleapis.com/v1beta/models', authentication: 'genericCredentialType', genericAuthType: 'httpHeaderAuth',
      sendQuery: true, queryParameters: { parameters: [{ name: 'pageSize', value: '1000' }] }, options: { response: { response: { neverError: true } } },
    }, [1600, 0], { credentials: GEMINI_CRED, executeOnce: true }),
    code('Chọn model', pickModel, [1800, 0]),
    code('Tìm bài trụ cột đã đăng', findPillar, [1900, -200]),
    upsert('Ghi bài trụ cột vào ThamSo', 'ThamSo', 'dong_sp', [2100, -200]),
    code('Chọn chủ đề & soạn đề bài', brief, [2000, 0]),
    node('Gemini viết bài', 'n8n-nodes-base.httpRequest', 4.2, {
      method: 'POST', url: "={{ 'https://generativelanguage.googleapis.com/v1beta/models/' + $json.model + ':generateContent' }}",
      authentication: 'genericCredentialType', genericAuthType: 'httpHeaderAuth',
      sendBody: true, specifyBody: 'json', jsonBody: '={{ JSON.stringify($json.body) }}',
      options: { timeout: 295000, batching: { batch: { batchSize: 1, batchInterval: 15000 } } },
    }, [2200, 0], { credentials: GEMINI_CRED, onError: 'continueRegularOutput', retryOnFail: true, maxTries: 5, waitBetweenTries: 5000 }),
    code('Dựng bài cho HangDoi', toRow, [2400, 0]),
    append('Thêm vào HangDoi', 'HangDoi', [2600, 0]),
    code('Đánh dấu Mapping', markMapping, [2800, 0]),
    upsert('Cập nhật Mapping', 'Mapping', 'nhom', [3000, 0]),
  ];
  for (const n of nodes) if (n.name === 'Đánh dấu Mapping') n.executeOnce = true;
  const c = chain('Chạy', 'Cấu hình', 'Đọc ThamSo', 'Đọc Mapping', 'Đọc Cluster', 'Đọc DoiThu', 'Đọc Master', 'Đọc TrangHienCo', 'Đọc HangDoi', 'Đọc Seed', 'Đọc DoiThuBaiViet', 'Danh sách model', 'Chọn model', 'Chọn chủ đề & soạn đề bài', 'Gemini viết bài', 'Dựng bài cho HangDoi', 'Thêm vào HangDoi', 'Đánh dấu Mapping', 'Cập nhật Mapping');
  c['Mỗi sáng 6:00'] = { main: [[link('Cấu hình')]] };
  // Pillar detection runs first (top branch), then the brief that reads its result.
  c['Chọn model'] = { main: [[link('Tìm bài trụ cột đã đăng'), link('Chọn chủ đề & soạn đề bài')]] };
  c['Tìm bài trụ cột đã đăng'] = { main: [[link('Ghi bài trụ cột vào ThamSo')]] };
  return wf('SemGeminiWrite8', 'SEO 8 - Viết bài tự động (Gemini)', nodes, c);
})();

// ---------------------------------------------------------------- SEO 9 (Search Console weekly report)
const seo9 = (() => {
  // Owner creates this credential in n8n; its id is filled in here afterwards (empty = choose it in the node).
  const GSC_ID = '';
  const GSC_CRED = GSC_ID ? { googleOAuth2Api: { id: GSC_ID, name: 'Google Search Console' } } : undefined;
  const gsc = (name, method, url, pos, body = null) => node(name, 'n8n-nodes-base.httpRequest', 4.2, {
    method, url, authentication: 'predefinedCredentialType', nodeCredentialType: 'googleOAuth2Api',
    ...(body ? { sendBody: true, specifyBody: 'json', jsonBody: body } : {}),
    options: { batching: { batch: { batchSize: 1, batchInterval: 1500 } }, timeout: 30000 },
  }, pos, { ...(GSC_CRED ? { credentials: GSC_CRED } : {}), retryOnFail: true, maxTries: 3, waitBetweenTries: 5000 });

  const ranges = LIB + String.raw`
// Search Console data lags ~3 days. Compare the last 28 days with the 28 days before.
const sites = ($input.first().json.siteEntry || []).map((x) => x.siteUrl);
const site = sites.find((u) => /^sc-domain:maytracdia\.store$/.test(u)) || sites.find((u) => /maytracdia\.store/.test(u));
if (!site) throw new Error('Tài khoản Google này chưa có maytracdia.store trong Search Console. Các site đang thấy: ' + (sites.join(', ') || '(không có)'));
const d = (n) => $now.setZone('Asia/Ho_Chi_Minh').minus({ days: n }).toFormat('yyyy-MM-dd');
const ky = { nay: [d(30), d(3)], truoc: [d(58), d(31)] };
const out = [];
for (const dim of ['page', 'query']) for (const k of ['nay', 'truoc'])
  out.push({ json: { site, dim, ky: k, tu: ky[k][0], den: ky[k][1], body: { startDate: ky[k][0], endDate: ky[k][1], dimensions: [dim], rowLimit: 250, dataState: 'final' } } });
return out;`;

  const report = LIB + String.raw`
const reqs = $('Khoảng ngày').all().map((i) => i.json);
const res = $input.all().map((i) => i.json.rows || []);
const data = { page: { nay: {}, truoc: {} }, query: { nay: {}, truoc: {} } };
reqs.forEach((r, k) => { for (const row of res[k] || []) data[r.dim][r.ky][row.keys[0]] = row; });
const tu = reqs.find((r) => r.ky === 'nay').tu, den = reqs.find((r) => r.ky === 'nay').den;
const ngay = today + ' (' + tu + ' → ' + den + ')';
const r1 = (v) => Math.round(v * 10) / 10;
const out = [];
for (const dim of ['page', 'query']) {
  const now = data[dim].nay, prev = data[dim].truoc;
  const keys = new Set([...Object.keys(now), ...Object.keys(prev)]);
  for (const key of keys) {
    if (dim === 'page' && !/maytracdia\.store/.test(key)) continue;
    const a = now[key] || { clicks: 0, impressions: 0, ctr: 0, position: 0 };
    const b = prev[key];
    if (!now[key] && b && b.impressions < 20) continue;
    const pos = a.position ? r1(a.position) : '';
    const posPrev = b && b.position ? r1(b.position) : '';
    const delta = pos !== '' && posPrev !== '' ? r1(posPrev - pos) : '';
    const tips = [];
    if (!now[key]) tips.push('Mất hiển thị so với kỳ trước');
    else if (posPrev === '') tips.push('Mới xuất hiện');
    if (delta !== '' && delta <= -3) tips.push('Tụt ' + Math.abs(delta) + ' bậc: xem lại nội dung, đối thủ mới');
    if (delta !== '' && delta >= 3) tips.push('Lên ' + delta + ' bậc');
    if (pos !== '' && pos > 3 && pos <= 15 && a.impressions >= 20) tips.push('Gần top: bổ sung nội dung, thêm link nội bộ trỏ về');
    if (a.impressions >= 100 && a.ctr < 0.01) tips.push('CTR thấp: sửa meta title/description hấp dẫn hơn');
    out.push({ json: {
      khoa: today + '|' + dim + '|' + key, ngay_bao_cao: ngay, loai: dim === 'page' ? 'Trang' : 'Từ khóa',
      muc: key, clicks: a.clicks, hien_thi: a.impressions, ctr: a.impressions ? r1(a.ctr * 100) + '%' : '',
      vi_tri: pos, clicks_ky_truoc: b ? b.clicks : '', vi_tri_ky_truoc: posPrev, thay_doi_vi_tri: delta, goi_y: tips.join('; '),
    } });
  }
}
out.sort((x, y) => (x.json.loai === y.json.loai ? y.json.hien_thi - x.json.hien_thi : x.json.loai === 'Trang' ? -1 : 1));
if (!out.length) out.push({ json: { khoa: today + '|trong', ngay_bao_cao: ngay, loai: 'Ghi chú', muc: 'Chưa có dữ liệu (web mới, Google chưa ghi nhận lượt hiển thị)' } });
return out;`;

  const nodes = [
    note('## SEO 9 – Báo cáo Search Console hằng tuần\n7:00 sáng thứ Hai (hoặc bấm chạy): lấy lượt bấm, lượt hiển thị, CTR, vị trí trung bình của từng trang và từ khóa trong 28 ngày gần nhất, so với 28 ngày trước → tab **BaoCaoTuan**, kèm gợi ý (gần top, tụt hạng, CTR thấp).\nCần credential **Google Search Console** (loại Google OAuth2 API, scope `https://www.googleapis.com/auth/webmasters.readonly`) và bật Search Console API trong Google Cloud.', [-300, -340], 560, 240),
    manual([0, 0]),
    node('Thứ Hai 7:00', 'n8n-nodes-base.scheduleTrigger', 1.2, { rule: { interval: [{ field: 'weeks', triggerAtDay: [1], triggerAtHour: 7 }] } }, [0, -160]),
    gsc('Danh sách site', 'GET', 'https://www.googleapis.com/webmasters/v3/sites', [200, 0]),
    code('Khoảng ngày', ranges, [400, 0]),
    gsc('Search Console', 'POST', '=https://www.googleapis.com/webmasters/v3/sites/{{ encodeURIComponent($json.site) }}/searchAnalytics/query', [600, 0], '={{ JSON.stringify($json.body) }}'),
    code('Lập báo cáo', report, [800, 0]),
    upsert('Ghi BaoCaoTuan', 'BaoCaoTuan', 'khoa', [1000, 0]),
  ];
  const c = chain('Chạy', 'Danh sách site', 'Khoảng ngày', 'Search Console', 'Lập báo cáo', 'Ghi BaoCaoTuan');
  c['Thứ Hai 7:00'] = { main: [[link('Danh sách site')]] };
  return wf('SemGscReport09', 'SEO 9 - Báo cáo Search Console hằng tuần', nodes, c);
})();

// ---------------------------------------------------------------- SEO TỔNG (master)
// One workflow to open and run: calls the 7 SEM workflows and the posting workflow in order.
const master = (() => {
  seq = 0;
  const call = (name, wfId, pos) => node(name, 'n8n-nodes-base.executeWorkflow', 1.2, {
    source: 'database', workflowId: { __rl: true, mode: 'id', value: wfId }, mode: 'once',
    options: { waitForSubWorkflow: true },
  }, pos, { alwaysOutputData: true });
  const toggle = (name, key, pos) => node(name, 'n8n-nodes-base.if', 2, {
    conditions: { options: { caseSensitive: true, leftValue: '', typeValidation: 'loose' }, combinator: 'and',
      conditions: [{ id: key, leftValue: "={{ $('Cấu hình').first().json." + key + ' }}', rightValue: true, operator: { type: 'boolean', operation: 'true', singleValue: true } }] },
    options: {},
  }, pos, { executeOnce: true });
  const nodes = [
    note('## SEO TỔNG – chạy toàn bộ quy trình bằng 1 nút\nBấm **Execute workflow**. Các bước chạy lần lượt:\n1. Đọc trang hiện có trên web → 2. Mở rộng seed (tab Seed = Chạy) → 3. Chấm điểm KP\n4. Lấy SERP Google (tốn tối đa 40 lượt Serper) → chấm lại KP\n5. Gom nhóm & gợi ý trang đích → 6. Phân tích đối thủ theo nhóm\n7. Quét sitemap đối thủ (tab DoiThuWeb = Chạy) → 8. Gemini viết bài vào HangDoi → 9. Gửi bài "Sẵn sàng" lên web dạng **nháp**\n\nBật/tắt từng bước nặng trong node **Cấu hình** (true/false). Lịch tự động 8:00 đăng bài và 18:00 cập nhật trạng thái vẫn chạy trong workflow "SEO auto post".', [-320, -360], 640, 300),
    manual([0, 0]),
    node('Webhook (localhost)', 'n8n-nodes-base.webhook', 2, { httpMethod: 'POST', path: 'seo-all', responseMode: 'onReceived', options: {} }, [0, 200], { webhookId: 'seo-all' }),
    node('Cấu hình', 'n8n-nodes-base.set', 3.4, { assignments: { assignments: [
      { id: 'c1', name: 'lay_serp', value: true, type: 'boolean' },
      { id: 'c2', name: 'phan_tich_doi_thu', value: true, type: 'boolean' },
      { id: 'c3', name: 'quet_sitemap_doi_thu', value: true, type: 'boolean' },
      { id: 'c5', name: 'viet_bai_gemini', value: true, type: 'boolean' },
      { id: 'c4', name: 'dang_bai_nhap', value: true, type: 'boolean' },
    ] }, options: {} }, [220, 80]),
    call('1. Trang hiện có', 'SemSiteInvent05', [440, 80]),
    call('2. Mở rộng seed', 'SemSeedExpand01', [660, 80]),
    call('3. Chấm điểm KP', 'SemKpScore0002', [880, 80]),
    toggle('Lấy SERP?', 'lay_serp', [1100, 80]),
    call('4. SERP Google', 'SemSerpFetch003', [1320, -40]),
    call('4b. Chấm lại KP', 'SemKpScore0002', [1540, -40]),
    call('5. Gom nhóm & phân bổ', 'SemClusterMap04', [1760, 80]),
    toggle('Phân tích đối thủ?', 'phan_tich_doi_thu', [1980, 80]),
    call('6. Phân tích đối thủ', 'SemCompetitor06', [2200, -40]),
    toggle('Quét sitemap đối thủ?', 'quet_sitemap_doi_thu', [2420, 80]),
    call('7. Quét sitemap đối thủ', 'SemCompSitemap7', [2640, -40]),
    toggle('Viết bài Gemini?', 'viet_bai_gemini', [2860, 80]),
    call('8. Viết bài bằng Gemini', 'SemGeminiWrite8', [3080, -40]),
    toggle('Đăng bài nháp?', 'dang_bai_nhap', [3300, 80]),
    call('9. Gửi bài lên web (nháp)', 'cGy7p7VHBgIgBeJM', [3520, -40]),
  ];
  const L = (n) => link(n);
  const connections = {
    'Chạy': { main: [[L('Cấu hình')]] },
    'Webhook (localhost)': { main: [[L('Cấu hình')]] },
    'Cấu hình': { main: [[L('1. Trang hiện có')]] },
    '1. Trang hiện có': { main: [[L('2. Mở rộng seed')]] },
    '2. Mở rộng seed': { main: [[L('3. Chấm điểm KP')]] },
    '3. Chấm điểm KP': { main: [[L('Lấy SERP?')]] },
    'Lấy SERP?': { main: [[L('4. SERP Google')], [L('5. Gom nhóm & phân bổ')]] },
    '4. SERP Google': { main: [[L('4b. Chấm lại KP')]] },
    '4b. Chấm lại KP': { main: [[L('5. Gom nhóm & phân bổ')]] },
    '5. Gom nhóm & phân bổ': { main: [[L('Phân tích đối thủ?')]] },
    'Phân tích đối thủ?': { main: [[L('6. Phân tích đối thủ')], [L('Quét sitemap đối thủ?')]] },
    '6. Phân tích đối thủ': { main: [[L('Quét sitemap đối thủ?')]] },
    'Quét sitemap đối thủ?': { main: [[L('7. Quét sitemap đối thủ')], [L('Viết bài Gemini?')]] },
    '7. Quét sitemap đối thủ': { main: [[L('Viết bài Gemini?')]] },
    'Viết bài Gemini?': { main: [[L('8. Viết bài bằng Gemini')], [L('Đăng bài nháp?')]] },
    '8. Viết bài bằng Gemini': { main: [[L('Đăng bài nháp?')]] },
    'Đăng bài nháp?': { main: [[L('9. Gửi bài lên web (nháp)')], []] },
  };
  // Each step runs once per master run, whatever its sub-workflow returned.
  for (const n of nodes) if (n.type === 'n8n-nodes-base.executeWorkflow') n.executeOnce = true;
  return { id: 'SemMasterAll000', name: 'SEO TỔNG - chạy toàn bộ quy trình', nodes, connections, active: false, pinData: {}, settings: { executionOrder: 'v1', timezone: 'Asia/Ho_Chi_Minh' } };
})();
fs.writeFileSync(path.join(outDir, 'seo-tong.workflow.json'), JSON.stringify([master], null, 2));

const all = [seo1, seo2, seo3, seo4, seo5, seo6, seo7, seo8, seo9];
// Syntax-check every Code node.
for (const w of all) for (const n of w.nodes) if (n.type === 'n8n-nodes-base.code') {
  try { new Function('$input', '$', '$now', '$json', n.parameters.jsCode); } catch (e) { throw new Error(w.name + ' / ' + n.name + ': ' + e.message); }
}
fs.writeFileSync(path.join(outDir, 'seo-sem-workflows.json'), JSON.stringify(all, null, 2));
console.log('ok', all.map((w) => w.name + ' (' + w.nodes.length + ')').join('; '));
