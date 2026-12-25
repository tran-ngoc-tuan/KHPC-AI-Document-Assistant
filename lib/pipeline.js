// Quy trình "Làm tất cả" dùng chung: chạy từ service worker (nút trên từng dòng danh sách D-Office)
// Đọc văn bản đang mở → nhận dạng → điền form → làm nổi bật nút Lưu. Không bao giờ tự bấm Lưu.

import { pageExtract, pageViewerPdf, pageViewerFp, pageAutoDetect, pageInspectFields, pageFill, pageShowSave, pageCapSoLocate, pageFetchPdf, pageCapSoPick, pageCapSoConfirm } from './page.js';
import { planCapSo, capsoChecks, trichYeuFrom, CAPSO_KEY, learnCapSo, capsoDiag } from './capso.js';
import { buildMessages, parseAIJson, ruleExtract, todayVN, trimForAI, inferSelects, applySignature, isPartyDoc, loaiCongTac, groupOfCongTac, workGroup, kyHieuKind, kyHieuInText, hasKyHieu } from './analyze.js';
import { toUnicode } from './vnenc.js';
import { classify, lvName, PHAN_CONG_CONG_TY, generalReason, chairReason, kinhGuiText, addresseeLeader, senderKind, addressee, kinhGuiHdqt } from './linhvuc.js';
import { readSignatures, summarizeSignatures } from './pdfsig.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const normVN = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().trim();

function b64ToBytes(b64) { const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }

// Giá trị thay thế để khớp với lựa chọn thực tế trên D-Office
export function buildCandidates(fields, resultFields, S) {
  const candidates = {};
  for (const f of fields) {
    const c = [...(f.candidates || [])];
    const grp = groupOfCongTac(resultFields.loai_vb_cong_tac);
    const variant = grp && f.variants?.[grp];
    if (variant) c.unshift(...variant.candidates);
    else if (f.key === 'loai_van_ban' && resultFields._title) c.unshift(resultFields._title);
    if (S.lastValues?.[f.key] && !variant && !f.variants) c.push(S.lastValues[f.key]);
    candidates[f.key] = c;
  }
  return candidates;
}

// Dữ liệu D-Office đã có ở dòng danh sách được ưu tiên (chính xác hơn đọc từ văn bản)
export function applyRowData(fields, row) {
  if (!row) return fields;
  const map = { kyHieu: 'so_ky_hieu', trichYeu: 'trich_yeu', ngayVB: 'ngay_van_ban', hanTraLoi: 'han_xu_ly', donViGui: 'co_quan_ban_hanh' };
  for (const [k, key] of Object.entries(map)) {
    const v = String(row[k] || '').replace(/\s+/g, ' ').trim();
    if (v) fields[key] = v;
  }
  return fields;
}


// Đọc văn bản đang mở trong trình xem PDF của D-Office (chờ PDF tải xong, tối đa 20 giây)
async function readDocInTab(exec, row, deps, opt = {}) {
  const meta = {};
  let text = '';
  let pdfOk = false;
  // chờ trình xem chuyển sang văn bản vừa mở (tránh đọc nhầm văn bản trước đó)
  if (row && row.prevFp) {
    for (let i = 0; i < 40; i++) {
      const fps = (await exec(pageViewerFp, [], 'MAIN').catch(() => [])).map((f) => f.result).filter(Boolean);
      if (fps.length && !fps.includes(row.prevFp)) break;
      await sleep(500);
    }
  }
  for (let i = 0; i < (opt.tries || 40) && !pdfOk; i++) {
    const viewers = await exec(pageViewerPdf, [], 'MAIN').catch(() => []);
    for (const v of viewers) {
      if (!v.result?.ok) continue;
      const bytes = b64ToBytes(v.result.b64);
      try { meta.sig = summarizeSignatures(readSignatures(bytes)); } catch (_) {}
      const r = await deps.parsePdf(v.result.b64);
      if (r?.ok) { meta.pages = r.pages; text = r.text || ''; pdfOk = true; meta.src = 'trình xem PDF'; break; }
    }
    if (!pdfOk) await sleep(500);
  }
  // không có trình xem PDF.js: tải file PDF theo đường dẫn trên form (VD "File VB: ….pdf")
  if (!pdfOk && opt.urls) {
    // thêm đường dẫn PDF tìm thấy trong mọi khung (iframe viewer?file=…, embed, liên kết .pdf)
    const more = (await exec(pageExtract).catch(() => [])).flatMap((f) => f.result.pdfUrls || []);
    opt.urls = [...new Set([...opt.urls, ...more])];
    meta.urls = opt.urls.length;
  }
  for (const url of (pdfOk ? [] : opt.urls || [])) {
    const got = (await exec(pageFetchPdf, [url], 'MAIN').catch(() => [])).map((f) => f.result).find((x) => x && x.ok);
    if (!got) continue;
    try { meta.sig = summarizeSignatures(readSignatures(b64ToBytes(got.b64))); } catch (_) {}
    const r = await deps.parsePdf(got.b64);
    if (r?.ok) { meta.pages = r.pages; text = r.text || ''; pdfOk = true; meta.src = 'tải file PDF'; break; }
  }
  if (!pdfOk || text.replace(/\s/g, '').length < 100) {
    // dự phòng: lớp chữ hiển thị của trình xem
    const frames = await exec(pageExtract).catch(() => []);
    const tl = frames.map((f) => f.result.textLayer || '').sort((a, b) => b.length - a.length)[0] || '';
    if (tl.replace(/\s/g, '').length > 100) { text = tl; meta.src = 'chữ hiển thị trên trình xem'; }
    else if (pdfOk) meta.scanned = true;
  }
  const conv = toUnicode(String(text).normalize('NFC'));
  text = conv.text.normalize('NFC');
  meta.encoding = conv.kind;

  return { text, meta };
}

/**
 * @param tabId  tab D-Office
 * @param row    dữ liệu dòng danh sách {kyHieu, trichYeu, ngayVB, hanTraLoi, donViGui}
 * @param S      cấu hình (loadSettings)
 * @param deps   { parsePdf(b64) → {text,pages}, callAI(settings, messages, images) → text, progress(msg) }
 */
export async function runAll(tabId, row, S, deps) {
  const progress = deps.progress || (() => {});
  const exec = async (func, args = [], world = 'ISOLATED') =>
    (await chrome.scripting.executeScript({ target: { tabId, allFrames: true }, func, args, world })).filter((r) => r && r.result != null);

  // 1) Đọc văn bản trong trình xem
  progress('Đang đọc văn bản…');
  const { text, meta } = await readDocInTab(exec, row, deps);

  // 2) Nhận dạng
  progress('Đang phân tích…');
  let result;
  if (S.mode === 'ai' && S.ai.endpoint && text && deps.callAI) {
    try {
      const raw = await deps.callAI(S.ai, buildMessages(trimForAI(text, S.ai.maxChars), S.fields, {}, meta), []);
      result = parseAIJson(raw);
      result.fields = result.fields || {};
      if (meta.pages && !result.fields.so_trang) result.fields.so_trang = String(meta.pages);
      applySignature(result.fields, meta);
      if (!result.fields.loai_vb_cong_tac) result.fields.loai_vb_cong_tac = loaiCongTac(text);
    } catch (_) { result = null; }
  }
  if (!result) result = ruleExtract(text, meta);
  applyRowData(result.fields, row);
  // nhóm công tác: ưu tiên thông tin dòng danh sách (đơn vị gửi, ký hiệu, trích yếu) + phần đầu văn bản
  // Văn bản của Công ty (ký hiệu có "KHPC"): chỉ xét đơn vị ban hành / ký hiệu / trích yếu (không dò nội dung)
  const khpcDoc = isKhpcKyHieu(row?.kyHieu) || isKhpcKyHieu(result.fields.so_ky_hieu);
  if (row) result.fields.loai_vb_cong_tac = loaiCongTac(text, [row.donViGui, row.kyHieu, row.trichYeu].filter(Boolean).join(' . '), { body: !khpcDoc });
  for (const f of S.fields) {
    if (f.source === 'fixed') result.fields[f.key] = f.fixedValue;
    // văn bản Đảng ủy / Công đoàn: dùng giá trị riêng (VD Loại văn bản = "Công văn ĐU" / "Công văn CĐ",
    // Sổ văn bản = "Sổ văn bản đến Công đoàn công ty")
    const grp = groupOfCongTac(result.fields.loai_vb_cong_tac);
    if (grp && f.variants?.[grp]) result.fields[f.key] = f.variants[grp].value;
    if (f.source === 'today') result.fields[f.key] = todayVN();
  }
  // Văn bản của Công ty (ký hiệu có "KHPC") đến các Điện lực / Xí nghiệp / Trung tâm:
  // Công tác chuyên môn — Sổ công văn đến SSN — Công văn SSN.
  // (Tài khoản Công ty không có sổ/loại "SSN" → tự dùng lại sổ/loại thường như trước.)
  const grp0 = groupOfCongTac(result.fields.loai_vb_cong_tac);
  const unionDoc = grp0 === 'congdoan';
  if (unionDoc) {
    // Văn bản CÔNG ĐOÀN đến đơn vị trực thuộc: Công tác công đoàn — Sổ công văn đến công đoàn SSN — CĐ Công văn SSN
    // (tài khoản Công ty không có sổ/loại "SSN" → tự dùng sổ/loại công đoàn của Công ty như trước)
    result.fields.so_van_ban = 'Sổ công văn đến công đoàn SSN';
    result.fields.loai_van_ban = 'CĐ Công văn SSN';
  }
  if (khpcDoc && !grp0) {
    result.fields.loai_vb_cong_tac = 'Công tác chuyên môn';
    result.fields.so_van_ban = 'Sổ công văn đến SSN';
    result.fields.loai_van_ban = 'Công văn SSN';
  }

  // 3) Tìm ô trên form
  progress('Đang điền thông tin…');
  const det = {};
  (await exec(pageAutoDetect, [S.fields.filter((f) => !f.selector)]).catch(() => []))
    .forEach((fr) => { for (const [k, v] of Object.entries(fr.result || {})) if (!det[k]) det[k] = v; });
  const fields = S.fields.filter((f) => f.source !== 'skip')
    .map((f) => f.selector ? f : (det[f.key] ? { ...f, selector: det[f.key].selector } : f));

  // ô chọn dạng gốc (select): lấy danh sách lựa chọn để khớp
  const opts = {};
  (await exec(pageInspectFields, [fields.filter((f) => f.selector)]).catch(() => []))
    .forEach((fr) => { for (const [k, v] of Object.entries(fr.result || {})) if (v.options?.length) opts[k] = v.options; });
  inferSelects(result.fields, opts, S.lastValues || {});

  // 4) Điền
  const values = { ...result.fields };
  for (const k of ['do_khan', 'do_mat']) if (/^(binh )?thuong$/.test(normVN(values[k]))) values[k] = '';
  const candidates = buildCandidates(fields, result.fields, S);
  if (unionDoc) {
    candidates.so_van_ban = ['Sổ công văn đến Công đoàn SSN', '__BEST__:công văn đến công đoàn|ssn', '__BEST__:văn bản đến công đoàn|ssn', '__BEST__:công đoàn|ssn', ...(candidates.so_van_ban || [])];
    candidates.loai_van_ban = ['CĐ Công Văn SSN', '__BEST__:CĐ Công văn|ssn', '__BEST__:Công văn CĐ|ssn', ...(candidates.loai_van_ban || [])];
  }
  if (khpcDoc && !grp0) {
    const base = (k) => (S.fields.find((f) => f.key === k) || {});
    candidates.loai_vb_cong_tac = ['1.Công tác chuyên môn', 'Công tác chuyên môn'];
    candidates.so_van_ban = ['Số công văn đến SSN', 'Sổ văn bản đến SSN', '__BEST__:Sổ công văn đến|ssn', '__BEST__:công văn đến|ssn', '__BEST__:văn bản đến|ssn',
      base('so_van_ban').fixedValue, ...(base('so_van_ban').candidates || [])].filter(Boolean);
    candidates.loai_van_ban = ['Công Văn SSN', '__BEST__:Công văn|ssn', base('loai_van_ban').fixedValue || 'Công văn', 'Công Văn'].filter(Boolean);
  }
  const merged = {};
  (await exec(pageFill, [fields.filter((f) => f.selector), values, { highlight: S.fill.highlight, overwriteExisting: S.fill.overwriteExisting, candidates }], 'MAIN'))
    .forEach((fr) => Object.assign(merged, fr.result));

  const report = fields.map((f) => ({ key: f.key, label: f.label, ...(f.selector ? (merged[f.key] || { status: 'notfound', detail: '' }) : { status: 'unmapped', detail: '' }) }));
  // ghi nhớ lựa chọn
  S.lastValues = S.lastValues || {};
  for (const f of fields) if (f.type === 'select' && !f.variants && f.key !== 'loai_vb_cong_tac' && merged[f.key]?.status === 'filled') S.lastValues[f.key] = merged[f.key].detail;

  // 5) Làm nổi bật nút Lưu
  await sleep(400);
  const sv = (await exec(pageShowSave, [], 'MAIN').catch(() => [])).map((f) => f.result);
  const save = sv.find((x) => x.found) || null;
  const errs = [...new Set(sv.flatMap((x) => x.errs || []))];

  return {
    ok: true,
    filled: report.filter((r) => r.status === 'filled').length,
    problems: report.filter((r) => ['nomatch', 'notfound', 'error'].includes(r.status) || (r.status === 'empty')),
    report, save: !!save, saveText: save?.text || '', errs,
    note: [khpcDoc && !grp0 && /ssn/i.test(merged.so_van_ban?.detail || '') ? 'Văn bản của Công ty (ký hiệu KHPC) → Công tác chuyên môn, sổ và loại văn bản đến SSN.' : '',
      unionDoc ? 'Văn bản Công đoàn → Công tác công đoàn' + (/ssn/i.test(merged.so_van_ban?.detail || '') ? ', sổ công văn đến công đoàn SSN, CĐ Công văn SSN.' : '.') : '',
      meta.scanned ? 'Văn bản dạng ảnh scan — đã lấy thông tin từ danh sách và chữ ký số.' : (meta.encoding ? `Đã chuyển font ${meta.encoding === 'tcvn3' ? 'TCVN3' : 'VNI'} sang Unicode.` : '')].filter(Boolean).join(' '),
  };
}

// Ký hiệu văn bản của Công ty: "1234/KHPC-KT", "56/QĐ-KHPC", "KHPC-…"
export function isKhpcKyHieu(kh) {
  return /(^|[\/\-–])KHPC($|[\/\-–.])/i.test(String(kh || '').replace(/\s+/g, ''));
}

export async function viewerFingerprint(tabId) {
  const r = await chrome.scripting.executeScript({ target: { tabId, allFrames: true }, func: pageViewerFp, world: 'MAIN' }).catch(() => []);
  return (r.map((x) => x.result).filter(Boolean)[0]) || '';
}

// ======================= PHÂN PHỐI VĂN BẢN =======================
export const PP_KEY = 'khpc_phanphoi';
const nm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đð]/g, 'd').replace(/[ĐÐ]/g, 'D').toLowerCase().replace(/\s+/g, ' ').trim();

export async function loadPP() {
  const g = await chrome.storage.local.get(PP_KEY);
  return { assign: {}, manual: {}, lastLeaders: [], ...(g[PP_KEY] || {}) };
}
export async function savePP(pp) { await chrome.storage.local.set({ [PP_KEY]: pp }); }

// Cấp của danh sách lãnh đạo (dự phòng khi bản đọc form cũ chưa trả về "level")
const COMPANY_ABBR = ['cthdqt', 'pcthdqt', 'tvhdqt', 'tv hdqt', 'tgd', 'ptgd'];
export function levelOf(leaders) {
  return (leaders || []).some((l) => COMPANY_ABBR.includes(l.abbr) || /^(cthdqt|tgd|ptgd)\b/.test(nm(l.name))) ? 'company' : 'unit';
}
const UNIT_HEAD = ['tdl', 'txn', 'ttt', 'gd', 't'];

/**
 * Chọn lãnh đạo Chủ trì.
 * • Cơ quan Công ty, văn bản từ BÊN NGOÀI (nơi gửi không phải Điện lực/Xí nghiệp/Trung tâm trực thuộc) → TGĐ;
 *   riêng văn bản Đảng (bản 2.3.0) và văn bản kính gửi HĐQT (bản 2.3.1) → CTHĐQT.
 * • Cơ quan Công ty, văn bản NỘI BỘ kính gửi đích danh một phòng → phòng đó chủ trì (plan.org); kính gửi TGĐ → TGĐ.
 * • Cơ quan Công ty, văn bản nội bộ còn lại: theo LĨNH VỰC CHỦ TRÌ — bảng phân công trong Cấu hình
 *   (lập theo Quy định phân công nhiệm vụ trong Ban TGĐ, KTT). Văn bản HĐQT/cổ đông, công tác Đảng → CTHĐQT.
 *   Lĩnh vực chưa khai báo hoặc không rõ lĩnh vực → TGĐ.
 * • Điện lực / Xí nghiệp / Trung tâm: người đứng đầu TĐL / TXN / TTT; khuyết cấp trưởng → PTPT
 *   (cấp phó ghi "phụ trách", hoặc người phụ trách khai báo trong Cấu hình). Không xác định được → KHÔNG tự chọn.
 */
export function pickPlan(pp, lv, leaders, current, cls) {
  const names = new Set(leaders.map((l) => nm(l.name)));
  const keep = (arr) => (arr || []).filter((n) => names.has(nm(n)));
  const find = (n) => leaders.find((l) => nm(l.name) === nm(n));
  const level = current?.level || levelOf(leaders);
  const prev = (pp.assign?.[learnKeyOf(lv, cls)] || [])[0] || {};
  const out = (chuTri, source, extra = {}) => {
    const notCT = (arr) => keep(arr).filter((n) => nm(n) !== nm(chuTri));
    return { chuTri, phoiHop: chuTri ? notCT(prev.phoiHop) : [], xem: chuTri ? notCT(prev.xem) : [], source, level, ...extra };
  };

  if (level === 'company') {
    const tgd = leaders.find((l) => l.abbr === 'tgd') || leaders.find((l) => l.code === 'head');
    const chair = leaders.find((l) => l.code === 'chair');
    if (lv !== 'dang' && cls?.sender === 'ngoai' && !cls.guiHdqt && tgd) return out(tgd.name, 'ngoai', { basis: 'đơn vị gửi bên ngoài' });
    const to = lv !== 'dang' && cls?.sender === 'noibo' ? cls.addressee : null;
    if (to?.id === 'tgd' && tgd) return out(tgd.name, 'kinhgui_tgd', { basis: 'Kính gửi: Tổng giám đốc' });
    if (to?.id) {
      // không thấy dòng phòng trên form thì dùng phương án theo lĩnh vực (fallback)
      const fallback = pickPlan(pp, lv, leaders, current, { ...cls, addressee: null });
      return { ...out('', 'org_phong', { basis: 'Kính gửi: ' + to.name }), fallback, fallbackChuTri: fallback.chuTri, org: { kind: to.id, col: 'chuTri', name: to.name } };
    }
    // (00) Văn bản KÍNH GỬI ĐÍCH DANH một lãnh đạo (theo họ tên) → chính lãnh đạo đó chủ trì
    // (văn bản nội bộ kính gửi nhiều nơi → bỏ qua, xét theo lĩnh vực)
    const addr = to?.multi ? null : addresseeLeader(cls?.kinhGui, leaders);
    if (addr) return out(addr.name, 'kinhgui', { basis: 'Kính gửi đích danh' });
    // (0a) Đảng / HĐQT / kính gửi Người đại diện phần vốn → CTHĐQT
    const chairWhy = lv === 'dang' ? 'văn bản công tác Đảng' : (cls?.chairWhy || (lv === 'hdqt' ? 'văn bản HĐQT – cổ đông' : ''));
    if (chairWhy && chair) return out(chair.name, 'chair', { basis: chairWhy });
    // (0b) Nội dung chung chung, không rõ một lĩnh vực cụ thể → TGĐ
    const general = cls ? generalReason(cls) : 'không xác định được lĩnh vực cụ thể';
    if (general && tgd) return out(tgd.name, 'general', { basis: general });
    // (1) văn thư khai báo riêng trong Cấu hình
    const m = pp.manual?.[lv];
    if (m?.chuTri && find(m.chuTri)) return out(find(m.chuTri).name, 'manual');
    // (2) Quy định phân công nhiệm vụ trong Ban TGĐ, KTT
    const pc = PHAN_CONG_CONG_TY[lv];
    if (pc) {
      const who = pc.person ? leaders.find((l) => nm(l.name).includes(nm(pc.person)))
        : pc.role === 'chair' ? chair : pc.role === 'tgd' ? tgd : null;
      if (who) return out(who.name, 'phancong', { basis: pc.basis });
    }
    if (tgd) return out(tgd.name, 'tgd_default');
    return out(current?.chuTri || '', 'current');
  }

  // Điện lực / Xí nghiệp / Trung tâm
  const heads = leaders.filter((l) => l.code === 'head' && (UNIT_HEAD.includes(l.abbr) || !l.abbr));
  if (heads.length === 1) return out(heads[0].name, 'head');
  if (heads.length > 1) return out('', 'none_multi', { candidates: heads.map((l) => l.name) });
  const inCharge = leaders.filter((l) => l.inCharge);
  if (inCharge.length === 1) return out(inCharge[0].name, 'deputy');
  const cfg = (pp.phuTrach || []).map(find).find(Boolean);
  if (cfg) return out(cfg.name, 'phutrach');
  // Khuyết cấp trưởng, nhiều cấp phó (VD Điện lực Cam Lâm có 3 PTĐL): mặc định cấp phó đầu tiên trong danh sách
  const deps = leaders.filter((l) => l.code === 'deputy');
  if (deps.length) return out(deps[0].name, 'first_deputy');
  return out('', 'none');
}

// Khóa ghi nhớ Phối hợp / Xem để biết: văn bản bên ngoài nhớ riêng, không lẫn sang văn bản nội bộ cùng lĩnh vực
export const learnKeyOf = (lv, cls) => (cls?.sender === 'ngoai' && lv !== 'dang' && !cls.guiHdqt ? 'ngoai:' + lv : lv);

// Ghi nhớ lựa chọn cuối cùng của văn thư (khi bấm Chuyển)
export function learn(pp, lv, sel) {
  if (!lv || !sel || !sel.chuTri) return pp;
  pp.assign = pp.assign || {};
  const entry = { chuTri: sel.chuTri, phoiHop: sel.phoiHop || [], xem: sel.xem || [], t: Date.now() };
  const list = (pp.assign[lv] || []).filter((h) => nm(h.chuTri) !== nm(entry.chuTri));
  pp.assign[lv] = [entry, ...list].slice(0, 5);
  return pp;
}

export async function runDistribute(tabId, row, S, deps) {
  const progress = deps.progress || (() => {});
  const exec = async (func, args = [], world = 'ISOLATED') =>
    (await chrome.scripting.executeScript({ target: { tabId, allFrames: true }, func, args, world })).filter((r) => r && r.result != null);

  // 1) Chờ danh sách lãnh đạo hiện trên form (nạp bộ đọc lãnh đạo vào mọi khung, kể cả khung nhúng)
  progress('Đang chờ form Chuyển văn bản…');
  await chrome.scripting.executeScript({ target: { tabId, allFrames: true }, files: ['lib/leaders-dom.js'] }).catch(() => {});
  let sel = null;
  for (let i = 0; i < 30 && !sel; i++) {
    const r = await exec(() => (self.KHPC_LEADERS ? self.KHPC_LEADERS.selection() : null)).catch(() => []);
    sel = (r.map((x) => x.result).find((x) => x && x.leaders && x.leaders.length)) || null;
    if (!sel) await sleep(400);
  }
  if (!sel) {
    const diag = (await exec(() => (self.KHPC_LEADERS ? self.KHPC_LEADERS.diagnose() : { url: location.href, noReader: true })).catch(() => []))
      .map((x) => x.result).filter((d) => d && (d.header || (d.texts && d.texts.length) || d.html));
    return { ok: false, error: 'Không tìm thấy danh sách lãnh đạo (cột Chủ trì / Phối hợp / Xem để biết) trên form.', diag };
  }

  // 2) Đọc văn bản
  progress('Đang đọc văn bản…');
  const { text, meta } = await readDocInTab(exec, row, deps);

  // 3) Phân loại lĩnh vực
  progress('Đang phân tích lĩnh vực…');
  const r = ruleExtract(text, meta);
  const head = [row?.trichYeu, r.fields.trich_yeu, r.fields._title, row?.noiGui || row?.donViGui, r.fields.co_quan_ban_hanh].filter(Boolean).join(' . ');
  const cls = classify(head, text);
  // chỉ xét đơn vị ban hành + ký hiệu + trích yếu (tránh văn bản chuyên môn có nhắc "đảng viên" trong nội dung)
  const topLines = String(text || '').split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 15);
  const soAt = topLines.findIndex((l) => /^S[ốỐo]\s*(hiệu)?\s*[:.]/iu.test(l));
  const grp = workGroup(topLines.slice(0, soAt >= 0 ? soAt + 1 : 4).join('\n'), [row?.noiGui || row?.donViGui, row?.kyHieu, row?.trichYeu].filter(Boolean).join(' . '), { body: false });
  cls.chairWhy = chairReason(text, head, cls);
  cls.kinhGui = kinhGuiText(text);
  if (cls.chairWhy) { cls.id = 'hdqt'; cls.name = lvName('hdqt'); }
  if (grp === 'dang') { cls.id = 'dang'; cls.name = lvName('dang'); cls.chairWhy = 'văn bản công tác Đảng'; }
  else if (grp === 'congdoan') { cls.id = 'doan_the'; cls.name = lvName('doan_the'); }

  // cấp Công ty: phân biệt văn bản nội bộ (Điện lực / Xí nghiệp / Trung tâm gửi) và bên ngoài
  const level = sel.level || levelOf(sel.leaders);
  if (level === 'company') {
    cls.sender = senderKind(row?.noiGui || row?.donViGui, text);
    if (cls.sender === 'noibo') cls.addressee = addressee(text);
    else if (cls.id !== 'dang' && kinhGuiHdqt(text)) { cls.guiHdqt = true; cls.chairWhy = 'kính gửi Hội đồng quản trị'; cls.id = 'hdqt'; cls.name = lvName('hdqt'); }
  }

  // 4) Đề xuất & chọn lãnh đạo
  const pp = await loadPP();
  pp.lastLeaders = sel.leaders;
  await savePP(pp);
  pp.lastLevel = level;
  if (pp.lastLevel === 'company') pp.companyLeaders = sel.leaders;
  await savePP(pp);
  let plan = pickPlan(pp, cls.id, sel.leaders, sel, cls);
  // ĐL / XN / TT: văn bản công tác Đảng → Phòng ban "Chi bộ …"; công tác Công đoàn → "Công đoàn …"
  // (CHỈ Chi bộ / Công đoàn làm Chủ trì — không Phối hợp, không Xem để biết, không chọn lãnh đạo)
  let orgNote = '';
  if (plan.level === 'unit') {
    const kind = orgKindOf(row, text);
    if (kind) {
      // dòng Chi bộ / Công đoàn được tìm ngay trên form khi chọn (kể cả phải cuộn / mở nhóm Phòng ban)
      plan = { ...plan, fallbackChuTri: plan.chuTri, chuTri: '', phoiHop: [], xem: [], org: { kind, col: 'chuTri', name: kind === 'dang' ? 'Chi bộ …' : 'Công đoàn …' } };
      plan.source = kind === 'dang' ? 'org_dang' : 'org_congdoan';
      plan.basis = kind === 'dang' ? 'văn bản công tác Đảng' : 'văn bản công tác Công đoàn';
    }
  }
  progress('Đang chọn lãnh đạo…');
  const applied = (await exec((p) => (self.KHPC_LEADERS ? self.KHPC_LEADERS.apply(p) : null), [plan]).catch(() => []))
    .map((x) => x.result).find((x) => x && x.ok) || null;
  if (applied && plan.org) {
    if (applied.orgName) plan.org.name = applied.orgName;
    else if (applied.orgMissing && plan.fallback) {
      orgNote = `Văn bản kính gửi ${plan.org.name} nhưng không tìm thấy dòng này trên form (đã cuộn hết danh sách) — đã chọn lãnh đạo theo lĩnh vực.`;
      plan = plan.fallback;
    } else if (applied.orgMissing) {
      orgNote = `Văn bản công tác ${plan.org.kind === 'dang' ? 'Đảng' : 'Công đoàn'} nhưng không tìm thấy dòng "${plan.org.name}" trên form (đã cuộn hết danh sách) — đã chọn người đứng đầu.`;
      plan = { ...plan, chuTri: plan.fallbackChuTri || '', org: null, source: 'head', basis: '' };
    }
  }

  // 5) Làm sáng nút Chuyển (không tự bấm)
  await sleep(300);
  const sv = (await exec(pageShowSave, [{ labels: ['chuyen'], tip: '✔ Kiểm tra lãnh đạo, bấm Chuyển' }], 'MAIN').catch(() => [])).map((f) => f.result);
  const save = sv.find((x) => x && x.found) || null;

  const leader = (n) => sel.leaders.find((l) => nm(l.name) === nm(n));
  return {
    ok: !!applied,
    error: applied ? '' : 'Không chọn được lãnh đạo trên form.',
    level: plan.level, candidates: plan.candidates || [], basis: plan.basis || '',
    lv: cls.id, learnKey: learnKeyOf(cls.id, cls), sender: cls.sender || '', lvName: cls.name, hits: cls.hits.slice(0, 5),
    plan, source: plan.source,
    chuTriRole: leader(plan.chuTri)?.roleName || '',
    trichYeu: row?.trichYeu || r.fields.trich_yeu || '',
    kyHieu: row?.kyHieu || r.fields.so_ky_hieu || '',
    save: !!save, saveText: save?.text || 'Chuyển',
    note: [orgNote, meta.scanned ? 'Văn bản dạng ảnh scan — phân loại theo trích yếu và nơi gửi.' : ''].filter(Boolean).join(' '),
  };
}


// Văn bản Đảng / Công đoàn — so khớp CÓ DẤU (không bỏ dấu): "Đảng" có dấu chỉ có nghĩa là Đảng,
// "công đoàn" có dấu không thể nhầm với "công đoạn"; "đang bổ sung" không còn bị hiểu là "Đảng bộ".
// (1) Nơi gửi, ký hiệu, trích yếu, phần đầu văn bản (trước "Số:") → (2) nội dung trước "Nơi nhận" (≥ 2 lần nhắc)
const fixD = (s) => String(s || '').normalize('NFC').replace(/[ÐƉ]/g, 'Đ').replace(/[ðɖ]/g, 'đ');
const PARTY_RE = /đảng|chi bộ|cấp ủy|cấp uỷ/giu;
const UNION_RE2 = /công đoàn|liên đoàn lao động|nữ công/giu;
export function orgKindOf(row, text) {
  // (0) số ký hiệu: …/CĐKHPC → Công đoàn; …/CĐ-… (Công điện) → chuyên môn; …/ĐU → Đảng
  const khk = kyHieuKind(row?.kyHieu) || kyHieuKind(kyHieuInText(text));
  if (khk === 'congdoan' || khk === 'dang') return khk;
  if (khk === 'congdien') return '';
  // đã có số ký hiệu → không dò nội dung (chỉ xét đơn vị gửi, trích yếu, phần đầu văn bản)
  const useBody = !(hasKyHieu(row?.kyHieu) || hasKyHieu(kyHieuInText(text)));
  const t = fixD(text);
  const lines = t.split('\n').map((l) => l.trim()).filter(Boolean);
  const soAt = lines.slice(0, 15).findIndex((l) => /^S[ốỐo]\s*(hiệu)?\s*[:.]/iu.test(l));
  const head = fixD([row?.noiGui || row?.donViGui, row?.trichYeu, ...lines.slice(0, soAt >= 0 ? soAt : 4)].filter(Boolean).join(' . '))
    .replace(/CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM|Độc lập\s*[-–]\s*Tự do\s*[-–]\s*Hạnh phúc/giu, ' ');
  const kh = fixD(row?.kyHieu || '');
  const headParty = PARTY_RE.test(head) || /(^|[-\/])ĐU\b/u.test(kh);
  PARTY_RE.lastIndex = 0;
  const headUnion = UNION_RE2.test(head); UNION_RE2.lastIndex = 0;
  if (headParty && !headUnion) return 'dang';
  if (headUnion && !headParty) return 'congdoan';
  if (headParty && headUnion) return /(^|[-\/])ĐU\b/u.test(kh) || /^(đảng|chi bộ)/iu.test(fixD(row?.noiGui || row?.donViGui || '')) ? 'dang' : 'congdoan';
  if (!useBody) return '';
  const body = t.split(/N[ơo]i nh[ậa]n\s*:/iu)[0].slice(0, 20000);
  const np = (body.match(PARTY_RE) || []).length, nu = (body.match(UNION_RE2) || []).length;
  if (np >= 2 && np >= nu) return 'dang';
  if (nu >= 2) return 'congdoan';
  return '';
}

// ======================= CẤP SỐ VĂN BẢN ĐI =======================
export async function loadCapSo() {
  const g = await chrome.storage.local.get(CAPSO_KEY);
  return { learned: {}, count: 0, ...(g[CAPSO_KEY] || {}) };
}
export async function saveCapSo(v) { await chrome.storage.local.set({ [CAPSO_KEY]: v }); }
export async function learnCapSoStore(key, proposed, final) { await saveCapSo(learnCapSo(await loadCapSo(), key, proposed, final)); }

const CS_FIELDS = {
  congtac: { key: 'congtac', label: 'Loại công tác', type: 'select', waitAfterMs: 1500, defaults: [] },
  so: { key: 'so', label: 'Sổ văn bản', type: 'select', waitAfterMs: 1500 },
  loai: { key: 'loai', label: 'Loại văn bản', type: 'select', waitAfterMs: 800 },
  do_mat: { key: 'do_mat', label: 'Độ mật', type: 'select', waitAfterMs: 300 },
  do_khan: { key: 'do_khan', label: 'Độ khẩn', type: 'select', waitAfterMs: 300 },
  trich_yeu: { key: 'trich_yeu', label: 'Trích yếu nội dung', type: 'textarea', waitAfterMs: 200, skipIfFilled: true },
};

/**
 * Văn thư đã mở form "Chi tiết văn bản cấp số" → bấm "✦ AI cấp số":
 * đọc PDF → xác định loại văn bản / HĐQT / BKS / nhóm công tác → chọn Loại công tác, Sổ, Loại văn bản
 * → chờ D-Office sinh Số đi, Số ký hiệu → kiểm tra → làm sáng nút Cấp số (KHÔNG tự bấm).
 */
export async function runCapSo(tabId, S, row, deps) {
  const progress = deps.progress || (() => {});
  const execAll = async (func, args = [], world = 'ISOLATED') =>
    (await chrome.scripting.executeScript({ target: { tabId, allFrames: true }, func, args, world })).filter((r) => r && r.result != null);
  const locateAll = async () => (await execAll(pageCapSoLocate).catch(() => [])).map((x) => x.result && { ...x.result, frameId: x.frameId }).find((x) => x && x.ok) || null;

  progress('Đang đọc form cấp số…');
  let loc = await locateAll();
  if (!loc) return { ok: false, error: 'Không thấy form "Chi tiết văn bản cấp số". Hãy mở văn bản cần cấp số rồi bấm lại.' };
  const frameId = loc.frameId;
  const exec1 = async (func, args = [], world = 'ISOLATED') =>
    (await chrome.scripting.executeScript({ target: { tabId, frameIds: [frameId] }, func, args, world })).filter((r) => r && r.result != null);
  const locate = async () => (await exec1(pageCapSoLocate).catch(() => [])).map((x) => x.result).find((x) => x && x.ok) || null;
  const before = loc.state;

  // 1) Đọc văn bản: trình xem PDF trên form; không có thì tải file PDF đính kèm
  progress('Đang đọc văn bản…');
  const urls = (before.files || []).filter((f) => f.href && /\.pdf/i.test(f.name + f.href)).map((f) => f.href);
  const { text, meta } = await readDocInTab(execAll, row, deps, { tries: 12, urls });

  // 2) Phân tích, lập phương án
  progress('Đang phân tích loại văn bản…');
  const fields = ruleExtract(text, meta).fields;
  const store = await loadCapSo();
  const plan = planCapSo({ fields, text, state: before, learned: store.learned });
  const values = {
    congtac: plan.congtac[0], so: plan.so[0], loai: plan.loai[0],
    do_mat: fields.do_mat && fields.do_mat !== 'Thường' ? fields.do_mat : '',
    do_khan: fields.do_khan && fields.do_khan !== 'Thường' ? fields.do_khan : '',
    trich_yeu: trichYeuFrom(fields, plan),
  };
  const candidates = { congtac: plan.congtac.slice(1), so: plan.so.slice(1), loai: plan.loai.slice(1) };
  const nm2 = (x) => nm(x).replace(/^\d+\s*[.)-]\s*/, '');
  // Loại công tác đã đúng → KHÔNG chọn lại (chọn lại làm D-Office nạp lại danh sách sổ)
  const skipCongTac = before.congtac && plan.congtac.some((c) => nm2(c) === nm2(before.congtac));

  // 3) Điền theo thứ tự (mỗi bước tìm lại ô vì D-Office vẽ lại form khi đổi sổ)
  const merged = {};
  for (const step of [['congtac'], ['so'], ['loai', 'do_mat', 'do_khan', 'trich_yeu']]) {
    loc = await locate();
    if (!loc) break;
    if (step[0] === 'congtac' && skipCongTac) { merged.congtac = { status: 'skipped', detail: 'Đã đúng: ' + before.congtac }; continue; }
    const fl = step.filter((k) => loc.marked.includes(k)).map((k) => ({ ...CS_FIELDS[k], selector: `[data-khpc-capso="${k}"]` }));
    step.filter((k) => !loc.marked.includes(k)).forEach((k) => { merged[k] = { status: 'notfound', detail: '' }; });
    if (!fl.length) continue;
    progress(`Đang chọn ${fl.map((f) => f.label).join(', ')}…`);
    (await exec1(pageFill, [fl, values, { highlight: S.fill?.highlight !== false, overwriteExisting: true, candidates, optionWaitMs: 4000 }], 'MAIN').catch((e) => [{ result: Object.fromEntries(fl.map((f) => [f.key, { status: 'error', detail: String(e?.message || e) }])) }]))
      .forEach((fr) => Object.assign(merged, fr.result));
    // ô chọn chưa chọn được: chờ thêm rồi thử cách chọn dự phòng (bấm ô, bấm mục có chữ khớp)
    for (const k of step.filter((x) => ['congtac', 'so', 'loai'].includes(x))) {
      if (!['nomatch', 'error'].includes(merged[k]?.status)) continue;
      for (let attempt = 0; attempt < 2; attempt++) {
        await sleep(1200);
        await locate();
        const r = (await exec1(pageCapSoPick, [k, [values[k], ...(candidates[k] || [])], 4000], 'MAIN').catch(() => [])).map((x) => x.result).find(Boolean);
        if (r?.ok) { merged[k] = { status: 'filled', detail: r.text }; break; }
        if (r?.list?.length) merged[k] = { status: 'nomatch', detail: `Không có lựa chọn khớp "${values[k]}" (có: ${r.list.join('; ')})` };
      }
    }
    if (step[0] === 'congtac' && merged.congtac?.status === 'filled') await sleep(1500); // chờ D-Office nạp danh sách sổ
    if (step[0] === 'so') {
      // chờ D-Office sinh Số đi
      for (let i = 0; i < 10; i++) { const l = await locate(); if (l && l.state.soDi && !/^0*$/.test(l.state.soDi)) break; await sleep(300); }
    }
  }

  // 4) Đọc lại form, kiểm tra
  await sleep(400);
  const after = (await locate())?.state || {};
  const checks = capsoChecks({ plan, fields, text, before, after, meta });
  const report = Object.values(CS_FIELDS).map((f) => ({ key: f.key, label: f.label, ...(merged[f.key] || { status: 'skipped', detail: '' }) }));

  // 4b) Tích "Xác nhận gửi đơn vị"
  const confirm = (await exec1(pageCapSoConfirm, ['Xác nhận gửi đơn vị'], 'MAIN').catch((e) => [{ result: { ok: false, why: String(e?.message || e) } }]))
    .map((x) => x.result).find(Boolean) || { ok: false, why: 'không thấy ô "Xác nhận gửi đơn vị"' };

  // 5) Làm sáng nút Cấp số
  const sv = (await exec1(pageShowSave, [{ labels: ['cap so'], tip: checks.length ? '⚠ Xem cảnh báo góc trái, rồi bấm Cấp số' : '✔ Kiểm tra xong, bấm Cấp số' }], 'MAIN').catch(() => [])).map((f) => f.result);
  const save = sv.find((x) => x && x.found) || null;

  return {
    ok: true, plan, report, checks, confirm,
    problems: report.filter((r) => ['nomatch', 'notfound', 'error'].includes(r.status)),
    proposed: { congtac: values.congtac, so: values.so, loai: values.loai },
    final: { congtac: after.congtac || '', so: after.so || '', loai: after.loai || '' },
    after: { soDi: after.soDi || '', soKyHieu: after.soKyHieu || '', lanhDaoKy: after.lanhDaoKy || '' },
    save: !!save, saveText: save?.text || 'Cấp số',
    note: meta.encoding ? `Đã chuyển font ${meta.encoding === 'tcvn3' ? 'TCVN3' : 'VNI'} sang Unicode.` : '',
    read: { ok: text.replace(/\s/g, '').length >= 80, src: meta.src || '', chars: text.length, pages: meta.pages || 0, scanned: !!meta.scanned, urls: meta.urls || 0 },
    // không chép trích yếu, lãnh đạo ký, tên file… (lọc trong capsoDiag)
    diag: capsoDiag({ ver: chrome.runtime.getManifest().version, plan, before, after, report, html: loc?.html || {},
      read: { src: meta.src || '', chars: text.length, urls: meta.urls || 0 } }),
  };
}
