import { loadSettings, saveSettings, sanitizeSettings, DEFAULT_SETTINGS, DEFAULT_FIELDS } from './lib/defaults.js';
import { isAllowedPage, checkAiEndpoint, aiOriginPattern } from './lib/security.js';
import { pageExtract, pageFetchPdf, pageInspectFields, pageFill, pageHighlight, pageStartPicker, pageStopPicker, pageAutoDetect, pageViewerPdf, pageDiagnose, pageShowSave } from './lib/page.js';
import { buildCandidates, loadPP, savePP } from './lib/pipeline.js';
import { LINH_VUC, PHAN_CONG_CONG_TY } from './lib/linhvuc.js';
import { buildMessages, parseAIJson, ruleExtract, snapToOption, todayVN, trimForAI, inferSelects, applySignature, isPartyDoc, loaiCongTac, groupOfCongTac } from './lib/analyze.js';
import * as pdfjs from './lib/pdf.min.mjs';
import { makePdfToText } from './lib/pdftext.js';
import { toUnicode } from './lib/vnenc.js';
import { readSignatures, summarizeSignatures } from './lib/pdfsig.js';

pdfjs.GlobalWorkerOptions.workerSrc = chrome.runtime.getURL('lib/pdf.worker.min.mjs');
const pdfToText = makePdfToText(pdfjs);

const $ = (s) => document.querySelector(s);
const SOURCE_LABEL = { ai: 'AI đọc', fixed: 'Cố định', today: 'Ngày hôm nay', auto: 'D-Office tự sinh', skip: 'Bỏ qua' };
const STATUS_LABEL = { filled: 'Đã điền', auto: 'D-Office tự sinh', skipped: 'Giữ nguyên', empty: 'Để trống', nomatch: 'Không khớp lựa chọn', notfound: 'Không thấy ô trên trang', error: 'Lỗi', unmapped: 'Form không có ô này', locked: 'D-Office tự lấy (ô khóa)' };

let S = null;              // cấu hình
const state = { text: '', meta: {}, images: [], result: null, options: {}, tabUrl: '', detected: {} };

// Tự tìm ô trên form theo nhãn; ô đã gắn cố định (selector) được ưu tiên
async function detectFields() {
  const frames = await runInPage(pageAutoDetect, [S.fields.filter((f) => !f.selector)]).catch(() => []);
  state.detected = {};
  frames.forEach((f) => { for (const [k, v] of Object.entries(f.result || {})) if (!state.detected[k]) state.detected[k] = v; });
  return state.detected;
}
function effFields() {
  return S.fields.map((f) => f.selector ? f : (state.detected[f.key] ? { ...f, selector: state.detected[f.key].selector, autoDetected: true } : f));
}

// ---------------- tiện ích ----------------
async function activeTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !isAllowedPage(tab.url || '')) throw new Error('Extension chỉ làm việc trên D-Office của KHPC (https://doffice.cpc.vn). Hãy mở trang D-Office trong tab hiện tại.');
  return tab;
}
async function runInPage(func, args = [], world = 'ISOLATED') {
  const tab = await activeTab();
  const res = await chrome.scripting.executeScript({ target: { tabId: tab.id, allFrames: true }, func, args, world });
  return res.filter((r) => r && r.result !== undefined);
}
async function runInFrame(frameId, func, args = []) {
  const tab = await activeTab();
  const [r] = await chrome.scripting.executeScript({ target: { tabId: tab.id, frameIds: [frameId] }, func, args });
  return r?.result;
}
function info(el, msg, cls = '') { el.textContent = msg; el.className = 'muted ' + cls; }
function step(n, st) { const e = $('#st' + n); e.classList.remove('run', 'done'); if (st) e.classList.add(st); }
function b64ToBytes(b64) { const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }

// ---------------- ① Đọc văn bản ----------------
async function pdfToImages(doc, maxPages = 2) {
  const out = [];
  for (let p = 1; p <= Math.min(maxPages, doc.numPages); p++) {
    const page = await doc.getPage(p);
    const vp = page.getViewport({ scale: 1.6 });
    const c = document.createElement('canvas');
    c.width = vp.width; c.height = vp.height;
    await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
    out.push(c.toDataURL('image/jpeg', 0.8).split(',')[1]);
  }
  return out;
}

async function readDocument() {
  step(1, 'run');
  const el = $('#readInfo');
  info(el, 'Đang đọc nội dung trên trang…');
  state.images = []; state.meta = {}; state.text = '';
  const tab = await activeTab();
  state.tabUrl = tab.url;
  const frames = await runInPage(pageExtract);
  if (!frames.length) throw new Error('Không đọc được trang này (trang hệ thống của trình duyệt hoặc chưa cấp quyền).');

  // a) Vùng chữ cán bộ bôi đen
  const sel = frames.map((f) => f.result.selection).sort((a, b) => b.length - a.length)[0] || '';
  if (sel.length > 40) return done(sel, 'vùng chữ văn thư đang bôi đen');

  // Xử lý một file PDF: chữ ký số + nội dung
  let scannedPdf = null;
  const usePdf = async (bytes, srcLabel) => {
    try { state.meta.sig = summarizeSignatures(readSignatures(bytes)); } catch (_) {}
    const { doc, text, pages } = await pdfToText(bytes);
    state.meta.pages = pages;
    if (text.replace(/\s/g, '').length > 100) return done(text, `${srcLabel} (${pages} trang)`);
    scannedPdf = { doc, pages, srcLabel };
    return false;
  };

  // b) Trình xem PDF.js trên trang: lấy nguyên file PDF (đủ mọi trang, kèm chữ ký số)
  const viewers = await runInPage(pageViewerPdf, [], 'MAIN').catch(() => []);
  const hasViewer = viewers.some((v) => v.result?.ok) || frames.some((f) => f.result.textLayer || f.result.pdfUrls.length);
  for (const v of viewers) {
    if (!v.result?.ok) continue;
    try { if (await usePdf(b64ToBytes(v.result.b64), 'văn bản đang mở trong trình xem')) return true; } catch (_) {}
    if (scannedPdf) break;
  }
  // c) File PDF đính kèm/nhúng
  if (!scannedPdf) {
    for (const f of frames) {
      for (const url of f.result.pdfUrls) {
        info(el, 'Đang tải file PDF…');
        const r = await runInFrame(f.frameId, pageFetchPdf, [url]).catch(() => null);
        if (!r?.ok) continue;
        try { if (await usePdf(b64ToBytes(r.b64), 'file PDF')) return true; } catch (_) {}
        if (scannedPdf) break;
      }
      if (scannedPdf) break;
    }
  }
  // d) Lớp chữ của trình xem PDF.js
  const tl = frames.map((f) => f.result.textLayer).sort((a, b) => b.length - a.length)[0] || '';
  if (!scannedPdf && tl.length > 200) return done(tl, 'trình xem văn bản trên trang (chỉ các trang đã hiển thị)');

  // e) PDF dạng ảnh scan (không có lớp chữ)
  if (scannedPdf) {
    state.meta.scanned = true;
    if (S.ai.sendImagesIfScanned && !$('#useRules').checked && S.ai.endpoint) {
      state.images = await pdfToImages(scannedPdf.doc);
      return done('', `${scannedPdf.srcLabel} dạng ẢNH SCAN (${scannedPdf.pages} trang) — gửi ảnh cho AI đọc`, true);
    }
    return done('', `${scannedPdf.srcLabel} dạng ẢNH SCAN (${scannedPdf.pages} trang) — không có lớp chữ nên không đọc được Số ký hiệu/Ngày trong ảnh${state.meta.sig?.count ? '; đã lấy thông tin từ chữ ký số' : ''}`, true);
  }

  // f) Chữ hiển thị trên trang (khung trong cùng có nhiều chữ nhất)
  const body = frames.map((f) => f.result.bodyText).sort((a, b) => b.length - a.length)[0] || '';
  if (hasViewer) throw new Error('Không lấy được nội dung văn bản trong trình xem. Hãy bôi đen nội dung văn bản rồi bấm lại, hoặc dán nội dung vào ô "Xem / sửa nội dung đã đọc".');
  if (body.length > 200) return done(body, 'nội dung hiển thị trên trang (nên bôi đen đúng phần văn bản nếu kết quả bị nhiễu)');
  throw new Error('Chưa tìm thấy nội dung văn bản. Hãy mở văn bản (bấm vào nội dung/file đính kèm) rồi thử lại, hoặc bôi đen nội dung, hoặc dán vào ô bên dưới.');

  function done(text, src, scanned = false) {
    const conv = toUnicode(String(text).normalize('NFC'));
    text = conv.text.normalize('NFC');
    state.meta.encoding = conv.kind;
    state.text = text;
    $('#srcText').value = text;
    const sig = state.meta.sig;
    const extra = [];
    if (conv.kind) extra.push(`đã chuyển font ${conv.kind === 'tcvn3' ? 'TCVN3 (.VnTime)' : 'VNI'} sang Unicode`);
    if (sig?.count) extra.push(`có ${sig.count} chữ ký số${sig.signer ? ' — người ký: ' + sig.signer : ''}${sig.signerDate ? ', ngày ký ' + sig.signerDate : ''}`);
    info(el, `Đã đọc từ ${src}.${text ? ' ' + text.length.toLocaleString('vi-VN') + ' ký tự.' : ''}${extra.length ? ' (' + extra.join('; ') + ')' : ''}`, scanned ? 'err' : 'ok');
    step(1, 'done');
    return true;
  }
}

// ---------------- ② Phân tích ----------------
async function inspectOptions() {
  await detectFields();
  const mapped = effFields().filter((f) => f.selector);
  if (!mapped.length) return {};
  const frames = await runInPage(pageInspectFields, [mapped]);
  const merged = {};
  frames.forEach((f) => Object.assign(merged, f.result));
  return merged;
}

async function analyze() {
  step(2, 'run');
  const el = $('#anaInfo');
  const text = toUnicode(($('#srcText').value.trim() || state.text).normalize('NFC')).text.normalize('NFC');
  if (!text && !state.images.length && !state.meta.scanned) throw new Error('Chưa có nội dung — bấm ① Đọc văn bản trước.');
  const inspected = await inspectOptions().catch(() => ({}));
  state.options = {};
  for (const [k, v] of Object.entries(inspected)) if (v.options?.length) state.options[k] = v.options;

  let result;
  const useRules = $('#useRules').checked || S.mode === 'rules' || (!text && !state.images.length);
  if (useRules) {
    result = ruleExtract(text, state.meta);
    info(el, 'Đã phân tích nội dung văn bản. Hãy kiểm tra từng giá trị.', 'ok');
  } else {
    if (!S.ai.endpoint && S.ai.provider === 'openai') throw new Error('Chưa cấu hình máy chủ AI. Vào tab Cấu hình, hoặc tích "Không dùng AI".');
    info(el, 'AI đang phân tích văn bản…');
    const t0 = Date.now();
    const messages = buildMessages(trimForAI(text, S.ai.maxChars), S.fields, state.options, state.meta);
    const resp = await chrome.runtime.sendMessage({ type: 'AI_CALL', settings: S.ai, messages, images: state.images });
    if (!resp?.ok) {
      // dự phòng: dùng quy tắc để cán bộ vẫn làm tiếp được
      result = ruleExtract(text, state.meta);
      info(el, `AI lỗi: ${resp?.error || 'không rõ'} — đã dùng bộ quy tắc thay thế.`, 'err');
    } else {
      result = parseAIJson(resp.text);
      result.fields = result.fields || {};
      if (state.meta.pages && !result.fields.so_trang) result.fields.so_trang = String(state.meta.pages);
      applySignature(result.fields, state.meta);
      if (!result.fields.loai_vb_cong_tac) result.fields.loai_vb_cong_tac = loaiCongTac(text);
      info(el, `AI phân tích xong sau ${((Date.now() - t0) / 1000).toFixed(1)} giây. Hãy kiểm tra từng giá trị.`, 'ok');
    }
  }
  // ô chọn (Loại VB công tác, Sổ văn bản…): suy luận từ nội dung + lựa chọn có trên D-Office,
  // không suy ra được thì dùng giá trị văn thư đã chọn lần trước
  inferSelects(result.fields, state.options, S.lastValues || {});
  // giá trị theo nguồn khác
  for (const f of S.fields) {
    if (f.source === 'fixed') result.fields[f.key] = f.fixedValue;
    // văn bản Đảng ủy / Công đoàn: dùng giá trị riêng (VD Loại văn bản = "Công văn ĐU" / "Công văn CĐ",
    // Sổ văn bản = "Sổ văn bản đến Công đoàn công ty")
    const grp = groupOfCongTac(result.fields.loai_vb_cong_tac);
    if (grp && f.variants?.[grp]) result.fields[f.key] = f.variants[grp].value;
    if (f.source === 'today') result.fields[f.key] = todayVN();
    if (state.options[f.key]) result.fields[f.key] = snapToOption(result.fields[f.key], state.options[f.key]);
  }
  state.result = result;
  renderResult();
  step(2, 'done');
  $('#btnFill').disabled = false;
}

function renderResult() {
  const tb = $('#resultTable tbody');
  tb.innerHTML = '';
  const r = state.result;
  for (const f of S.fields) {
    if (f.source === 'skip') continue;
    const tr = document.createElement('tr');
    const conf = (r.do_tin_cay || {})[f.key] || '';
    const confCls = conf ? 'conf-' + conf.split(' ')[0] : '';
    tr.innerHTML = `<td class="lbl">${esc(f.label)}<span class="src">${SOURCE_LABEL[f.source] || ''}${conf ? ` · <span class="${confCls}">tin cậy ${esc(conf)}</span>` : ''}</span></td><td></td>`;
    const cell = tr.children[1];
    let input;
    const v = r.fields[f.key] ?? '';
    if (f.source === 'auto') {
      input = document.createElement('input'); input.value = ''; input.placeholder = 'D-Office tự sinh'; input.disabled = true;
    } else if (state.options[f.key]) {
      input = document.createElement('select');
      input.append(new Option('— (để trống) —', ''));
      state.options[f.key].forEach((o) => input.append(new Option(o, o)));
      if (v && !state.options[f.key].includes(v)) input.append(new Option(v + ' (không có trong D-Office)', v));
      input.value = v;
    } else if (f.type === 'textarea') {
      input = document.createElement('textarea'); input.rows = 3; input.value = v;
    } else {
      input = document.createElement('input'); input.value = v;
      if (f.type === 'date') input.placeholder = 'dd/mm/yyyy';
    }
    input.dataset.key = f.key;
    input.addEventListener('input', () => { state.result.fields[f.key] = input.value; });
    input.addEventListener('change', () => { state.result.fields[f.key] = input.value; });
    cell.append(input);
    tb.append(tr);
  }
  $('#resultTable').classList.remove('hidden');
  const parts = [];
  if (r.tom_tat) parts.push(r.tom_tat);
  if (r.yeu_cau_chinh) parts.push('Yêu cầu: ' + r.yeu_cau_chinh);
  if (r.de_xuat_don_vi) parts.push('Đề xuất đơn vị chủ trì: ' + r.de_xuat_don_vi);
  if (r.ghi_chu) parts.push('Lưu ý: ' + r.ghi_chu);
  $('#summary').textContent = parts.join('\n\n');
  $('#summaryBox').classList.toggle('hidden', !parts.length);
}

// ---------------- ③ Điền D-Office ----------------
async function fill() {
  step(3, 'run');
  const el = $('#fillInfo');
  if (!state.result) throw new Error('Chưa có kết quả phân tích.');
  await detectFields();
  const fields = effFields().filter((f) => f.source !== 'skip');
  const values = { ...state.result.fields };
  // Độ khẩn/độ mật "Thường": giữ mặc định của D-Office (Bình thường)
  for (const k of ['do_khan', 'do_mat']) if (/^(binh )?thuong$/.test(normVN(values[k]))) values[k] = '';
  // danh sách giá trị thay thế để khớp với lựa chọn thực tế trên D-Office
  const candidates = buildCandidates(fields, state.result.fields, S);
  info(el, 'Đang điền vào form…');
  const frames = await runInPage(pageFill, [fields.filter((f) => f.selector), values, { highlight: S.fill.highlight, overwriteExisting: S.fill.overwriteExisting, candidates }], 'MAIN');
  const merged = {};
  frames.forEach((f) => Object.assign(merged, f.result));
  const ul = $('#fillList');
  ul.innerHTML = '';
  let ok = 0, bad = 0;
  for (const f of fields) {
    const r = !f.selector ? { status: 'unmapped', detail: '' } : (merged[f.key] || { status: 'notfound', detail: '' });
    if (r.status === 'filled') ok++;
    if (['nomatch', 'notfound', 'error'].includes(r.status) && f.source !== 'auto') bad++;
    const li = document.createElement('li');
    li.className = r.status;
    li.textContent = `${f.label}: ${STATUS_LABEL[r.status] || r.status}${r.detail ? ' — ' + r.detail : ''}`;
    ul.append(li);
  }
  // ghi nhớ lựa chọn của văn thư cho lần sau
  S.lastValues = S.lastValues || {};
  for (const f of fields) if (f.type === 'select' && !f.variants && f.key !== 'loai_vb_cong_tac' && merged[f.key]?.status === 'filled') S.lastValues[f.key] = merged[f.key].detail;
  await saveSettings(S);
  info(el, `Đã điền ${ok} ô${bad ? `, ${bad} ô cần văn thư nhập tay` : ''}. Kiểm tra lại rồi nhấn Lưu trên D-Office.`, bad ? 'err' : 'ok');
  step(3, 'done'); step(4, 'run');
  // theo dõi nút Lưu để tự làm mới danh sách sau khi lưu thành công
  activeTab().then((t) => chrome.tabs.sendMessage(t.id, { type: 'KHPC_ARM_SAVE' })).catch(() => {});
  // ④ Đưa nút Lưu của D-Office ra giữa màn hình, làm nổi bật để văn thư tự bấm
  await new Promise((r) => setTimeout(r, 400));
  const sv = (await runInPage(pageShowSave, [], 'MAIN').catch(() => [])).map((f) => f.result).filter(Boolean);
  const hit = sv.find((x) => x.found);
  const errs = [...new Set(sv.flatMap((x) => x.errs || []))];
  const note = $('#saveNote');
  if (hit && !errs.length) { note.className = 'savebox ok'; note.innerHTML = `✔ Đã điền xong. Nút <b>${esc(hit.text || 'Lưu')}</b> trên D-Office đang được làm nổi bật — văn thư kiểm tra lại rồi bấm Lưu.`; }
  else if (hit) { note.className = 'savebox warn'; note.innerHTML = `⚠ Còn ô bắt buộc chưa nhập:<br>• ${errs.map(esc).join('<br>• ')}<br>Nhập bổ sung rồi bấm <b>${esc(hit.text || 'Lưu')}</b>.`; }
  else { note.className = 'savebox ok'; note.innerHTML = '✔ Đã điền xong. Văn thư kiểm tra lại rồi bấm <b>Lưu</b> trên D-Office.'; }
}

// ---------------- Cấu hình ----------------
function fillCfgForm() {
  $('#cfgProvider').value = S.ai.provider;
  $('#cfgEndpoint').value = S.ai.endpoint;
  $('#cfgModel').value = S.ai.model;
  $('#cfgKey').value = S.ai.apiKey;
  $('#cfgAuth').value = S.ai.authHeader;
  $('#cfgTimeout').value = S.ai.timeoutSec;
  $('#cfgJson').checked = !!S.ai.jsonMode;
  $('#cfgImages').checked = !!S.ai.sendImagesIfScanned;
  $('#cfgOverwrite').checked = !!S.fill.overwriteExisting;
  $('#useRules').checked = S.mode === 'rules';
  renderFieldsCfg();
}
function readCfgForm() {
  S.ai.provider = $('#cfgProvider').value;
  S.ai.endpoint = $('#cfgEndpoint').value.trim();
  S.ai.model = $('#cfgModel').value.trim();
  S.ai.apiKey = $('#cfgKey').value.trim();
  S.ai.authHeader = $('#cfgAuth').value;
  S.ai.timeoutSec = Number($('#cfgTimeout').value) || 90;
  S.ai.jsonMode = $('#cfgJson').checked;
  S.ai.sendImagesIfScanned = $('#cfgImages').checked;
  S.fill.overwriteExisting = $('#cfgOverwrite').checked;
}

// Kiểm tra địa chỉ máy chủ AI (chỉ mạng nội bộ) và xin quyền kết nối riêng cho đúng máy chủ đó
function grantAi(required = false) {
  if (!S.ai.endpoint) { S.mode = 'rules'; if (required) throw new Error('Chưa nhập địa chỉ máy chủ AI nội bộ.'); return Promise.resolve(); }
  const why = checkAiEndpoint(S.ai.endpoint);
  if (why) { S.ai.endpoint = ''; S.mode = 'rules'; $('#cfgEndpoint').value = ''; throw new Error(why); }
  return chrome.permissions.request({ origins: [aiOriginPattern(S.ai.endpoint)] }).then((ok) => {
    if (!ok) throw new Error('Chưa được cấp quyền kết nối máy chủ AI nội bộ.');
  });
}

let foundOnPage = {};
function renderFieldsCfg() {
  const box = $('#fieldsCfg');
  box.innerHTML = '';
  S.fields.forEach((f, i) => {
    const d = document.createElement('div');
    d.className = 'fcfg';
    const det = state.detected[f.key];
    const st = !f.selector ? (det ? `<span class="status ok">✓ Tự nhận theo nhãn "${esc(det.label)}"</span>` : '<span class="status no">Tự tìm theo nhãn — chưa thấy trên trang hiện tại</span>')
      : foundOnPage[f.key] ? '<span class="status ok">✓ Tìm thấy trên trang hiện tại</span>' : '<span class="status no">Đã gắn — chưa thấy trên trang hiện tại</span>';
    d.innerHTML = `
      <div class="top">
        <input class="lab" data-p="label" value="${esc(f.label)}">
        <button class="mv small" data-a="up" title="Lên">↑</button>
        <button class="mv small" data-a="down" title="Xuống">↓</button>
        <button class="mv small danger" data-a="del" title="Xóa trường">✕</button>
      </div>
      <div class="grid3">
        <label>Nguồn dữ liệu<select data-p="source">${Object.entries(SOURCE_LABEL).map(([k, v]) => `<option value="${k}" ${f.source === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
        <label>Kiểu ô<select data-p="type">${['text', 'select', 'date', 'textarea'].map((t) => `<option ${f.type === t ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
        <label>Chờ sau khi điền (ms)<input type="number" data-p="waitAfterMs" value="${Number(f.waitAfterMs) || 200}"></label>
      </div>
      <div class="sel"><input data-p="selector" placeholder="Bộ chọn CSS của ô trên D-Office" value="${esc(f.selector)}"><button class="small" data-a="pick">Chọn ô</button></div>
      ${st}
      <details><summary>Nâng cao</summary>
        <label>Giá trị cố định (khi Nguồn = Cố định)<input data-p="fixedValue" value="${esc(f.fixedValue || '')}"></label>
        <label>Hướng dẫn cho AI<textarea rows="2" data-p="aiHint">${esc(f.aiHint || '')}</textarea></label>
        <label class="inline"><input type="checkbox" data-p="skipIfFilled" ${f.skipIfFilled ? 'checked' : ''}> Không điền nếu ô đã có dữ liệu</label>
        <div class="muted">Mã trường: ${esc(f.key)}</div>
      </details>`;
    d.querySelectorAll('[data-p]').forEach((inp) => {
      inp.addEventListener('change', () => {
        const p = inp.dataset.p;
        f[p] = inp.type === 'checkbox' ? inp.checked : p === 'waitAfterMs' ? Number(inp.value) : inp.value;
      });
    });
    d.querySelector('[data-a=pick]').onclick = () => startPick(f);
    d.querySelector('[data-a=up]').onclick = () => { if (i > 0) { [S.fields[i - 1], S.fields[i]] = [S.fields[i], S.fields[i - 1]]; renderFieldsCfg(); } };
    d.querySelector('[data-a=down]').onclick = () => { if (i < S.fields.length - 1) { [S.fields[i + 1], S.fields[i]] = [S.fields[i], S.fields[i + 1]]; renderFieldsCfg(); } };
    d.querySelector('[data-a=del]').onclick = () => { if (confirm(`Xóa trường "${f.label}"?`)) { S.fields.splice(i, 1); renderFieldsCfg(); } };
    box.append(d);
  });
}

async function refreshFound() {
  try {
    const r = await inspectOptions();
    foundOnPage = Object.fromEntries(Object.keys(r).filter((k) => S.fields.find((f) => f.key === k)?.selector).map((k) => [k, true]));
  } catch (_) { foundOnPage = {}; }
  renderFieldsCfg();
}

let picking = null;
async function startPick(f) {
  try {
    picking = f.key;
    info($('#saveInfo'), `Đang chờ bấm vào ô "${f.label}" trên trang D-Office… (Esc để hủy)`);
    await runInPage(pageStartPicker, [f.key, f.label]);
  } catch (e) { info($('#saveInfo'), e.message, 'err'); }
}
chrome.runtime.onMessage.addListener(async (msg) => {
  if (msg?.type === 'KHPC_PICK_CANCEL') { picking = null; runInPage(pageStopPicker).catch(() => {}); info($('#saveInfo'), 'Đã hủy chọn ô.'); }
  if (msg?.type !== 'KHPC_PICKED') return;
  runInPage(pageStopPicker).catch(() => {});
  const f = S.fields.find((x) => x.key === msg.fieldKey);
  if (!f) return;
  f.selector = msg.selector;
  if (msg.tag === 'select') f.type = 'select';
  else if (msg.tag === 'textarea') f.type = 'textarea';
  else if (msg.inputType === 'date') f.type = 'date';
  picking = null;
  await saveSettings(S);
  info($('#saveInfo'), `Đã gắn "${f.label}" → ${msg.selector}${msg.label ? ` (nhãn trên trang: "${msg.label}")` : ''}. Đã lưu.`, 'ok');
  await refreshFound();
});

// ---------------- gắn sự kiện ----------------
function normVN(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().trim(); }
function esc(s) { return String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function guard(fn, el) {
  return async () => {
    try { await fn(); } catch (e) { info(el(), e.message || String(e), 'err'); [1, 2, 3].forEach((n) => $('#st' + n).classList.remove('run')); }
  };
}

document.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => {
  document.querySelectorAll('.tab').forEach((x) => x.classList.toggle('active', x === t));
  document.querySelectorAll('.pane').forEach((p) => p.classList.toggle('active', p.id === 'tab-' + t.dataset.tab));
  if (t.dataset.tab === 'config') refreshFound();
}));

$('#btnRead').onclick = guard(async () => { await readDocument(); }, () => $('#readInfo'));
$('#btnAnalyze').onclick = guard(analyze, () => $('#anaInfo'));
$('#btnFill').onclick = guard(fill, () => $('#fillInfo'));
$('#btnAll').onclick = guard(async () => {
  [1, 2, 3, 4].forEach((n) => step(n, null));
  $('#saveNote').className = 'hidden';
  await readDocument(); await analyze(); await fill();
}, () => $('#fillInfo'));
$('#useRules').onchange = async () => { S.mode = $('#useRules').checked ? 'rules' : 'ai'; await saveSettings(S); };
$('#btnDiag').onclick = guard(async () => {
  const el = $('#diagInfo');
  info(el, 'Đang thu thập…');
  const tab = await activeTab();
  const frames = await runInPage(pageDiagnose, [], 'MAIN').catch((e) => [{ result: { error: String(e) } }]);
  await detectFields().catch(() => {});
  const txt = ($('#srcText').value || state.text || '');
  const rep = {
    ver: chrome.runtime.getManifest().version, browser: navigator.userAgent.match(/(Edg|Chrome)\/[\d.]+/)?.[0],
    detected: state.detected, options: Object.fromEntries(Object.entries(state.options).map(([k, v]) => [k, v.length])),
    readSource: $('#readInfo').textContent, meta: { pages: state.meta.pages, scanned: !!state.meta.scanned, encoding: state.meta.encoding || '', sigCount: state.meta.sig?.count || 0 },
    // Chống lộ lọt: chỉ ghi ô nào nhận dạng được, KHÔNG chép nội dung / trích yếu / người ký
    rulesFound: txt ? Object.keys(ruleExtract(txt, state.meta).fields || {}).filter((k) => ruleExtract(txt, state.meta).fields[k]) : null,
    textChars: txt.length,
    frames: frames.map((f) => f.result),
  };
  const out = JSON.stringify(rep, null, 1);
  $('#diagText').value = out;
  $('#diagText').classList.remove('hidden');
  try { await navigator.clipboard.writeText(out); info(el, 'Đã sao chép (không gồm nội dung văn bản). Chỉ gửi Phòng VTCNTT qua kênh nội bộ — không dán vào ChatGPT, Claude, Zalo hay dịch vụ bên ngoài.', 'ok'); }
  catch (_) { info(el, 'Bôi đen toàn bộ khung bên dưới (Ctrl+A), Ctrl+C rồi dán vào khung chat.', 'ok'); }
}, () => $('#diagInfo'));
$('#btnCopySum').onclick = async () => { await navigator.clipboard.writeText($('#summary').textContent); $('#btnCopySum').textContent = 'Đã sao chép ✓'; setTimeout(() => ($('#btnCopySum').textContent = 'Sao chép tóm tắt'), 1500); };

$('#btnSave').onclick = guard(async () => { readCfgForm(); await grantAi(); await saveSettings(S); info($('#saveInfo'), 'Đã lưu cấu hình.', 'ok'); }, () => $('#saveInfo'));
$('#btnTestAI').onclick = guard(async () => {
  readCfgForm();
  await grantAi(true);
  info($('#testAIInfo'), 'Đang thử…');
  const resp = await chrome.runtime.sendMessage({ type: 'AI_CALL', settings: S.ai, messages: [
    { role: 'system', content: 'Chỉ trả về JSON.' }, { role: 'user', content: 'Trả về đúng: {"ok": true, "xin_chao": "KHPC"}' }] });
  if (!resp?.ok) throw new Error(resp?.error || 'Lỗi không rõ');
  info($('#testAIInfo'), 'Kết nối được ✓ Phản hồi: ' + resp.text.slice(0, 80), 'ok');
}, () => $('#testAIInfo'));
$('#btnHighlight').onclick = guard(async () => {
  await detectFields();
  const eff = effFields().filter((f) => f.source !== 'skip');
  const r = await runInPage(pageHighlight, [eff, true]);
  const n = r.reduce((a, b) => a + (b.result || 0), 0);
  info($('#saveInfo'), `Tìm thấy ${n}/${eff.length} ô trên trang hiện tại.`, n ? 'ok' : 'err');
}, () => $('#saveInfo'));
$('#btnAddField').onclick = () => {
  const key = 'tuy_chinh_' + Date.now().toString(36);
  S.fields.push({ key, label: 'Trường mới', type: 'text', source: 'ai', selector: '', fixedValue: '', waitAfterMs: 200, skipIfFilled: false, aiHint: '' });
  renderFieldsCfg();
};
$('#btnExport').onclick = async () => {
  readCfgForm();
  const copy = structuredClone(S);
  const pp = await loadPP();
  copy.phanPhoi = { manual: pp.manual || {}, phuTrach: pp.phuTrach || [], companyLeaders: pp.companyLeaders || [] };
  if (!$('#exportKey').checked) copy.ai.apiKey = '';
  const blob = new Blob([JSON.stringify(copy, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'khpc-ai-doc-cau-hinh.json';
  a.click();
};
$('#fileImport').onchange = guard(async () => {
  const file = $('#fileImport').files[0];
  if (!file) return;
  const data = JSON.parse(await file.text());
  if (!Array.isArray(data.fields)) throw new Error('File cấu hình không hợp lệ.');
  const keepKey = S.ai.apiKey;
  if (data.phanPhoi) {
    const pp = await loadPP();
    Object.assign(pp, { manual: data.phanPhoi.manual || {}, phuTrach: data.phanPhoi.phuTrach || [] });
    if (data.phanPhoi.companyLeaders?.length) pp.companyLeaders = data.phanPhoi.companyLeaders;
    await savePP(pp);
  }
  delete data.phanPhoi;
  S = { ...structuredClone(DEFAULT_SETTINGS), ...data, ai: { ...DEFAULT_SETTINGS.ai, ...data.ai }, fill: { ...DEFAULT_SETTINGS.fill, ...data.fill } };
  if (!S.ai.apiKey) S.ai.apiKey = keepKey;
  const badAi = S.ai.endpoint && checkAiEndpoint(S.ai.endpoint);
  sanitizeSettings(S);
  await saveSettings(S);
  if (badAi) alert('Đã bỏ địa chỉ máy chủ AI trong file cấu hình vì không phải máy chủ nội bộ:\n' + badAi);
  fillCfgForm();
  await renderPP();
  info($('#saveInfo'), 'Đã nhập cấu hình.', 'ok');
}, () => $('#saveInfo'));
$('#btnReset').onclick = guard(async () => {
  if (!confirm('Khôi phục danh sách trường mặc định? Các ô đã gắn sẽ bị xóa.')) return;
  S.fields = structuredClone(DEFAULT_FIELDS);
  await saveSettings(S);
  fillCfgForm();
}, () => $('#saveInfo'));

// ---------------- Phân phối: phân công lãnh đạo theo lĩnh vực ----------------
async function renderPP() {
  const pp = await loadPP();
  const leaders = pp.lastLeaders || [];
  const level = pp.lastLevel || (leaders.some((l) => ['tgd', 'ptgd', 'cthdqt'].includes(l.abbr)) ? 'company' : 'unit');
  $('#ppInfo').textContent = leaders.length
    ? `Tài khoản gần nhất: ${level === 'company' ? 'Cơ quan Công ty' : 'Điện lực / Xí nghiệp / Trung tâm'} — lãnh đạo (${leaders.length}): ` + leaders.map((l) => l.name).join('; ')
    : 'Chưa có danh sách lãnh đạo — hãy bấm "AI phân phối" một lần ở menu Phân phối văn bản.';
  // Bảng lĩnh vực → lãnh đạo chủ trì (chỉ dùng ở cấp Công ty)
  const coNames = (pp.companyLeaders || (level === 'company' ? leaders : [])).map((l) => l.name);
  const tb = $('#ppTable tbody');
  tb.innerHTML = '';
  for (const lv of LINH_VUC) {
    const tr = document.createElement('tr');
    const learned = (pp.assign?.[lv.id] || [])[0];
    tr.innerHTML = `<td class="lbl">${esc(lv.name)}</td><td></td><td class="lbl"><span class="src">${learned ? esc(learned.chuTri) + (learned.phoiHop?.length ? ' + PH: ' + esc(learned.phoiHop.join(', ')) : '') : '—'}</span></td>`;
    const sel = document.createElement('select');
    sel.dataset.lv = lv.id;
    const pc = PHAN_CONG_CONG_TY[lv.id] || {};
    sel.append(new Option('Theo QĐ: ' + (pc.person ? 'PTGĐ ' + pc.person : pc.role === 'chair' ? 'CTHĐQT' : 'TGĐ'), ''));
    sel.title = pc.basis || '';
    const cur = pp.manual?.[lv.id]?.chuTri || '';
    const names = [...coNames];
    if (cur && !names.includes(cur)) names.push(cur);
    names.forEach((n) => sel.append(new Option(n, n)));
    sel.value = cur;
    tr.children[1].append(sel);
    tb.append(tr);
  }
  // Người phụ trách đơn vị khuyết cấp trưởng
  const ps = $('#ppPhuTrach');
  ps.length = 1;
  const curPT = (pp.phuTrach || [])[0] || '';
  const dep = (level === 'unit' ? leaders.filter((l) => l.code === 'deputy') : []).map((l) => l.name);
  if (curPT && !dep.includes(curPT)) dep.push(curPT);
  dep.forEach((n) => ps.append(new Option(n, n)));
  ps.value = curPT;
}
$('#btnPPSave').onclick = guard(async () => {
  const pp = await loadPP();
  pp.manual = pp.manual || {};
  document.querySelectorAll('#ppTable select').forEach((sel) => {
    if (sel.value) pp.manual[sel.dataset.lv] = { ...(pp.manual[sel.dataset.lv] || {}), chuTri: sel.value };
    else delete pp.manual[sel.dataset.lv];
  });
  pp.phuTrach = $('#ppPhuTrach').value ? [$('#ppPhuTrach').value] : [];
  await savePP(pp);
  info($('#ppInfo'), 'Đã lưu phân công.', 'ok');
}, () => $('#ppInfo'));
$('#btnPPClear').onclick = guard(async () => {
  if (!confirm('Xóa toàn bộ lựa chọn lãnh đạo Extension đã học?')) return;
  const pp = await loadPP(); pp.assign = {}; await savePP(pp); await renderPP();
}, () => $('#ppInfo'));
document.querySelector('.tab[data-tab=config]').addEventListener('click', () => renderPP());

(async () => {
  S = await loadSettings();
  $('#ver').textContent = chrome.runtime.getManifest().version;
  fillCfgForm();
})();
