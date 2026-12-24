// Các hàm chạy TRONG trang D-Office (được chèn bằng chrome.scripting.executeScript).
// Mỗi hàm phải tự chứa toàn bộ mã (không dùng biến ngoài), vì Chrome tuần tự hóa hàm
// rồi chạy trong từng khung (frame) của trang.

// 1) Đọc nội dung văn bản đang hiển thị trong khung hiện tại
export function pageExtract() {
  const out = { url: location.href, title: document.title, top: window === window.top,
    selection: '', textLayer: '', pdfUrls: [], bodyText: '', contentType: document.contentType };
  try { out.selection = String(window.getSelection() || '').trim(); } catch (_) {}

  if (document.contentType === 'application/pdf') out.pdfUrls.push(location.href);

  // Trình xem PDF.js: dựng lại từng dòng theo vị trí chữ trên màn hình
  const layers = document.querySelectorAll('.textLayer');
  if (layers.length) {
    out.textLayer = Array.from(layers).map((l) => {
      const spans = Array.from(l.querySelectorAll('span')).filter((s) => !s.children.length && s.textContent)
        .map((s) => { const r = s.getBoundingClientRect(); return { t: s.textContent, x: r.left, y: r.top, w: r.width, h: r.height || 10 }; });
      spans.sort((a, b) => a.y - b.y || a.x - b.x);
      const rows = [];
      for (const sp of spans) {
        const row = rows.find((rw) => Math.abs(rw.y - sp.y) < Math.max(3, sp.h * 0.4));
        if (row) row.items.push(sp); else rows.push({ y: sp.y, items: [sp] });
      }
      rows.sort((a, b) => a.y - b.y);
      return rows.map((rw) => {
        rw.items.sort((a, b) => a.x - b.x);
        let line = '', end = null;
        for (const it of rw.items) {
          if (end !== null) { const gap = it.x - end; line += gap > it.h * 1.2 ? '\n' : gap > it.h * 0.15 ? ' ' : ''; }
          line += it.t; end = it.x + it.w;
        }
        return line;
      }).join('\n');
    }).join('\n\n').replace(/[ \t]+/g, ' ').trim();
    out.textLayerPages = layers.length;
  }
  // PDF viewer.html?file=...
  try {
    const f = new URL(location.href).searchParams.get('file');
    if (f) out.pdfUrls.push(new URL(f, location.href).href);
  } catch (_) {}

  const cand = new Set();
  document.querySelectorAll('embed[src],object[data],iframe[src],a[href]').forEach((el) => {
    const u = el.getAttribute('src') || el.getAttribute('data') || el.getAttribute('href') || '';
    if (!u || u.startsWith('javascript:') || u === '#') return;
    const isEmbed = el.tagName !== 'A';
    const looksPdf = /\.pdf(\?|#|$)/i.test(u) || /(pdf|viewfile|getfile|download|attach|filedinhkem|dinhkem)/i.test(u);
    const typePdf = (el.getAttribute('type') || '').includes('pdf');
    if (typePdf || (looksPdf && (isEmbed || /\.pdf(\?|#|$)/i.test(u)))) {
      try { cand.add(new URL(u, location.href).href); } catch (_) {}
    }
  });
  out.pdfUrls.push(...cand);
  out.pdfUrls = [...new Set(out.pdfUrls)].slice(0, 10);

  try {
    // bỏ qua chữ trong ô nhập/menu để tránh nhiễu
    const clone = document.body ? document.body.innerText || '' : '';
    out.bodyText = clone.replace(/\n{3,}/g, '\n\n').slice(0, 60000);
  } catch (_) {}
  return out;
}

// 2) Tải file PDF bằng phiên đăng nhập của trang (cùng nguồn, có cookie)
export async function pageFetchPdf(url) {
  try {
    // Chống lộ lọt: chỉ tải file từ cùng nguồn với trang D-Office (hoặc blob của trang), không gửi cookie ra nơi khác
    const u = new URL(url, location.href);
    const sameOrigin = u.origin === location.origin;
    if (!(sameOrigin || u.protocol === 'blob:' || (u.protocol === 'https:' && /(^|\.)cpc\.vn$/i.test(u.hostname))))
      return { ok: false, error: 'Bỏ qua file ngoài D-Office: ' + u.hostname };
    const res = await fetch(u.href, { credentials: sameOrigin || u.protocol === 'blob:' ? 'include' : 'same-origin', referrerPolicy: 'no-referrer' });
    if (!res.ok) return { ok: false, error: 'HTTP ' + res.status };
    const buf = new Uint8Array(await res.arrayBuffer());
    const head = String.fromCharCode(...buf.slice(0, 5));
    if (head !== '%PDF-') return { ok: false, error: 'Không phải file PDF' };
    if (buf.length > 30 * 1024 * 1024) return { ok: false, error: 'File quá lớn (>30MB)' };
    let bin = '';
    const chunk = 0x8000;
    for (let i = 0; i < buf.length; i += chunk) bin += String.fromCharCode.apply(null, buf.subarray(i, i + chunk));
    return { ok: true, b64: btoa(bin), size: buf.length };
  } catch (e) {
    return { ok: false, error: String(e && e.message || e) };
  }
}

// 3) Đọc trạng thái các ô đã gắn: có tìm thấy không, danh sách lựa chọn (nếu là ô chọn)
export function pageInspectFields(fields) {
  const res = {};
  for (const f of fields) {
    if (!f.selector) continue;
    let el = null;
    try { el = document.querySelector(f.selector); } catch (_) {}
    if (!el) continue;
    const r = { found: true, tag: el.tagName.toLowerCase(), value: '' };
    if (el.tagName === 'SELECT') {
      r.options = Array.from(el.options).map((o) => (o.textContent || '').trim()).filter((t) => t && !/^[-–—\s]*(chọn|select|--)/i.test(t));
      r.value = el.selectedIndex >= 0 ? (el.options[el.selectedIndex].textContent || '').trim() : '';
    } else {
      r.value = el.value != null ? String(el.value) : (el.textContent || '');
      const listId = el.getAttribute('list');
      if (listId) {
        const dl = document.getElementById(listId);
        if (dl) r.options = Array.from(dl.options).map((o) => o.value);
      }
    }
    res[f.key] = r;
  }
  return res;
}

// 4) Điền giá trị — chạy ở world MAIN để gọi được jQuery / select2 / Kendo của D-Office
export async function pageFill(fields, values, opts) {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/\s+/g, ' ').trim();
  const $ = window.jQuery || window.$;
  const results = {};

  const toDate = (v) => {
    const m = String(v || '').match(/(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/);
    if (m) return { d: m[1].padStart(2, '0'), m: m[2].padStart(2, '0'), y: m[3] };
    const iso = String(v || '').match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (iso) return { d: iso[3].padStart(2, '0'), m: iso[2].padStart(2, '0'), y: iso[1] };
    return null;
  };

  const fire = (el) => {
    ['input', 'change'].forEach((t) => el.dispatchEvent(new Event(t, { bubbles: true })));
    el.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true }));
    if ($) {
      try { $(el).trigger('change'); } catch (_) {}
      try { $(el).trigger('chosen:updated'); } catch (_) {}
    }
    el.dispatchEvent(new Event('blur', { bubbles: true }));
  };

  const setNative = (el, v) => {
    const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype
      : el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    const desc = Object.getOwnPropertyDescriptor(proto, 'value');
    if (desc && desc.set) desc.set.call(el, v); else el.value = v;
  };

  const pickOption = (el, want) => {
    const w = norm(want);
    if (!w) return -1;
    const opts = Array.from(el.options);
    let i = opts.findIndex((o) => norm(o.textContent) === w || norm(o.value) === w);
    if (i >= 0) return i;
    i = opts.findIndex((o) => { const t = norm(o.textContent); return t && (t.includes(w) || w.includes(t)) && t.length > 1; });
    if (i >= 0) return i;
    const wt = new Set(w.split(' '));
    let best = -1, score = 0;
    opts.forEach((o, idx) => {
      const tt = norm(o.textContent).split(' ').filter(Boolean);
      if (!tt.length) return;
      const hit = tt.filter((t) => wt.has(t)).length / Math.max(tt.length, wt.size);
      if (hit > score) { score = hit; best = idx; }
    });
    return score >= 0.5 ? best : -1;
  };

  const mark = (el, ok) => {
    if (!opts.highlight) return;
    let target = el;
    // với select2/chosen, tô cả phần hiển thị
    const sib = el.nextElementSibling;
    if (sib && /select2|chosen|k-widget|k-dropdown/.test(sib.className || '')) target = sib;
    const kw = el.closest && el.closest('.k-widget');
    if (kw) target = kw;
    target.style.outline = ok ? '2px solid #f5a623' : '2px dashed #d32f2f';
    target.style.outlineOffset = '1px';
    if (ok && el.tagName !== 'SELECT') el.style.backgroundColor = '#fff8e1';
    target.title = ok ? 'KHPC AI đã điền — vui lòng kiểm tra trước khi Lưu' : 'KHPC AI không điền được ô này';
    target.setAttribute('data-khpc-ai', ok ? 'filled' : 'failed');
  };

  // ---- Ô chọn tự vẽ (Ant/ng-select/PrimeNG/Material/Kendo/DevExtreme/Syncfusion…) ----
  const COMBO = '[role="combobox"], .ant-select, nz-select, ng-select, .ng-select, .p-dropdown, p-dropdown, mat-select, .mat-mdc-select, .k-dropdownlist, .k-dropdown, .k-combobox, .dx-selectbox, .e-dropdownlist, .e-combobox, .el-select, .v-select, .vs__dropdown-toggle, .select2-container, .multiselect, .dropdown-toggle';
  const OPTION = '[role="option"], .ant-select-item-option, .ng-option, .p-dropdown-item, li.p-dropdown-item, .k-list-item, .k-list .k-item, mat-option, .mat-option, .mat-mdc-option, .dx-list-item, .e-list-item, .el-select-dropdown__item, .vs__dropdown-option, .select2-results__option, .multiselect__option, .dropdown-menu .dropdown-item';
  const vis = (e) => !!(e && (e.offsetParent || e.getClientRects().length)) && getComputedStyle(e).visibility !== 'hidden';
  const comboRoot = (el) => {
    if (el.tagName === 'SELECT' && vis(el)) return null;
    const c = el.matches && el.matches(COMBO) ? el : el.closest && el.closest(COMBO);
    if (c) return c.closest('.ant-select, ng-select, .p-dropdown, mat-select, .mat-mdc-select, .k-dropdownlist, .k-dropdown, .k-combobox, .dx-selectbox, .e-dropdownlist, .el-select, .v-select, .select2-container') || c;
    // select gốc bị ẩn, thay bằng khối hiển thị bên cạnh
    if (el.tagName === 'SELECT' && !vis(el)) { const sib = el.nextElementSibling || el.parentElement; if (sib && vis(sib)) return sib; }
    return null;
  };
  const isDisabled = (el, root) => !!(el.disabled || (el.getAttribute && el.getAttribute('aria-disabled') === 'true')
    || (root && (root.getAttribute('aria-disabled') === 'true' || /(^|[\s-])(disabled)(\s|$)|-disabled\b|state-disabled/.test(root.className || '')))
    || (!root && el.readOnly && el.tagName !== 'SELECT' && !el.closest('[class*=date],[class*=picker]')));
  const comboText = (root) => {
    const sel = root.querySelector('.ant-select-selection-item, .ng-value-label, .ng-value, .p-dropdown-label:not(.p-placeholder), .mat-mdc-select-value-text, .mat-select-value-text, .k-input-value-text, .k-input-inner, .dx-texteditor-input, .e-input, .el-input__inner, .vs__selected, .select2-selection__rendered');
    let t = sel ? (sel.value != null && sel.tagName === 'INPUT' ? sel.value : sel.textContent) : '';
    if (!t) { const inp = root.querySelector('input'); if (inp && inp.readOnly) t = inp.value; }
    t = String(t || '').trim();
    if (/^(--|chọn|select|vui lòng)/i.test(t) || root.querySelector('.ant-select-selection-placeholder, .ng-placeholder, .p-placeholder') && !sel) t = '';
    return t;
  };
  const press = (e) => {
    const r = e.getBoundingClientRect(); const o = { bubbles: true, cancelable: true, view: window, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, button: 0 };
    try { e.dispatchEvent(new PointerEvent('pointerdown', o)); } catch (_) {}
    e.dispatchEvent(new MouseEvent('mousedown', o));
    try { e.dispatchEvent(new PointerEvent('pointerup', o)); } catch (_) {}
    e.dispatchEvent(new MouseEvent('mouseup', o));
    e.dispatchEvent(new MouseEvent('click', o));
  };
  const visibleOptions = () => Array.from(document.querySelectorAll(OPTION)).filter((o) => vis(o) && (o.textContent || '').trim()
    && !/disabled/.test(o.className || '') && o.getAttribute('aria-disabled') !== 'true');
  const stripNo = (t) => norm(t).replace(/^\d+\s*[.)\-]\s*/, '');
  const exactTxt = (t) => String(t || '').replace(/\s+/g, ' ').trim().toLowerCase();
  const matchOption = (optsEls, cands) => {
    // khớp đúng từng chữ (có dấu) trước: phân biệt "Số công văn đi HĐQT" với "Sổ Công văn đi HĐQT"
    for (const c of cands) { const o = optsEls.find((x) => exactTxt(x.textContent) === exactTxt(c)); if (o) return o; }
    for (const c of cands) {
      const w = stripNo(c); if (!w) continue;
      let o = optsEls.find((x) => stripNo(x.textContent) === w); if (o) return o;
      o = optsEls.find((x) => { const t = stripNo(x.textContent); return t.length >= 3 && (t.includes(w) || w.startsWith(t + ' ') || w === t); }); if (o) return o;
      o = optsEls.find((x) => { const t = stripNo(x.textContent); return w.length >= 4 && t.includes(w); }); if (o) return o;
    }
    return null;
  };
  const waitOptions = async (ms) => { const t0 = Date.now(); let o = []; while (Date.now() - t0 < ms) { o = visibleOptions(); if (o.length) return o; await sleep(100); } return o; };
  // KHÔNG gửi phím Esc hay bấm ra ngoài (sẽ đóng cửa sổ nhập văn bản của D-Office) — bấm lại ô chọn để thu danh sách
  let currentTrigger = null;
  const closeCombo = () => { if (currentTrigger && visibleOptions().length) press(currentTrigger); };
  const fillCombo = async (root, cands) => {
    const trigger = root.querySelector('.ant-select-selector, .ng-select-container, .p-dropdown-trigger, .mat-mdc-select-trigger, .mat-select-trigger, .k-input-button, .k-select, .dx-dropdowneditor-button, .e-input-group-icon, .el-input, .vs__dropdown-toggle, .select2-selection') || root;
    currentTrigger = trigger;
    press(trigger);
    let optsEls = await waitOptions(Number(opts.optionWaitMs) || 1500);
    if (!optsEls.length) { const inp = root.querySelector('input'); if (inp) { inp.focus(); inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', code: 'ArrowDown', keyCode: 40, bubbles: true })); optsEls = await waitOptions(1000); } }
    let opt = matchOption(optsEls, cands);
    // '__BEST__:<tên gốc>|<từ bắt buộc>': lựa chọn có chứa từ bắt buộc (VD "SSN") và giống tên gốc nhất
    if (!opt) {
      const words = (t) => stripNo(t).replace(/[^a-z0-9 ]/g, ' ').split(' ').filter(Boolean);
      let bestOpt = null, bestScore = 0;
      for (const c of cands) {
        if (!String(c).startsWith('__BEST__:')) continue;
        const [baseTxt, must] = String(c).slice(9).split('|');
        const bw = words(baseTxt), mw = words(must || '');
        for (const o of optsEls) {
          const ow = words(o.textContent);
          if (!mw.every((m) => ow.includes(m))) continue;
          const rest = ow.filter((x) => !mw.includes(x));
          const common = bw.filter((x) => rest.includes(x)).length;
          const score = common / Math.max(bw.length, rest.length, 1);
          if (score > bestScore) { bestScore = score; bestOpt = o; }
        }
        if (bestScore >= 0.6) break;
      }
      if (bestScore >= 0.6) opt = bestOpt;
    }
    // ô có tìm kiếm: gõ chữ để lọc rồi tìm lại
    const search = root.querySelector('input:not([readonly])');
    if (!opt && search && cands[0] && !String(cands[0]).startsWith('__')) {
      search.focus(); setNative(search, String(cands[0]).slice(0, 30)); search.dispatchEvent(new Event('input', { bubbles: true }));
      await sleep(500); optsEls = await waitOptions(1000); opt = matchOption(optsEls, cands);
    }
    // danh sách chỉ có đúng 1 lựa chọn (VD sổ riêng của Đảng ủy/Công đoàn) → chọn luôn
    if (!opt && cands.includes('__ONLY__')) {
      optsEls = optsEls.length ? optsEls : await waitOptions(500);
      const real = optsEls.filter((o) => !/^[-–—\s]*(chọn|chon|select)/i.test(o.textContent.trim()));
      if (real.length === 1) opt = real[0];
    }
    if (!opt) { const list = optsEls.map((o) => o.textContent.trim()).slice(0, 15); closeCombo(); return { ok: false, list }; }
    opt.scrollIntoView({ block: 'nearest' });
    press(opt);
    await sleep(150);
    if (vis(opt) && visibleOptions().includes(opt)) closeCombo();
    return { ok: true, text: opt.textContent.trim() };
  };

  for (const f of fields) {
    if (!f.selector) continue;
    let el = null;
    try { el = document.querySelector(f.selector); } catch (_) {}
    if (!el) continue; // có thể ở khung khác
    const root = comboRoot(el);
    const v = values[f.key];
    const cands = [v, ...(((opts.candidates || {})[f.key]) || [])].filter((x) => x && String(x).trim());
    const cur = root ? comboText(root) : el.tagName === 'SELECT'
      ? (el.selectedIndex > 0 ? (el.options[el.selectedIndex].textContent || '').trim() : '')
      : String(el.value || '').trim();

    if (f.source === 'auto') { results[f.key] = { status: 'auto', detail: cur ? 'D-Office đã sinh: ' + cur : 'Chờ D-Office tự sinh' }; continue; }
    if (isDisabled(el, root)) { results[f.key] = { status: 'locked', detail: cur ? 'D-Office đã lấy: ' + cur.slice(0, 60) : 'Ô bị khóa' }; continue; }
    if (!cands.length) { results[f.key] = cur ? { status: 'skipped', detail: 'D-Office đã có: ' + cur.slice(0, 60) } : { status: 'empty', detail: 'Không tìm thấy trong văn bản — văn thư nhập tay' }; continue; }
    const isDefault = cur && (f.defaults || []).some((d) => stripNo(d) === stripNo(cur));
    if (cur && !isDefault && (f.skipIfFilled || !opts.overwriteExisting) && stripNo(cur) !== stripNo(v)) {
      results[f.key] = { status: 'skipped', detail: 'D-Office đã có: ' + cur.slice(0, 60) };
      continue;
    }
    if (cur && stripNo(cur) === stripNo(v)) { results[f.key] = { status: 'skipped', detail: 'Đã đúng: ' + cur.slice(0, 60) }; continue; }

    if (root) {
      try {
        const r = await fillCombo(root, cands);
        mark(root, r.ok);
        results[f.key] = r.ok ? { status: 'filled', detail: r.text } : { status: 'nomatch', detail: `Không có lựa chọn khớp "${cands[0]}"` + (r.list && r.list.length ? ` (có: ${r.list.join('; ')})` : ' (danh sách trống)') };
      } catch (e) { results[f.key] = { status: 'error', detail: String(e && e.message || e) }; }
      await sleep(Number(f.waitAfterMs) || 200);
      continue;
    }

    try {
      if (el.tagName === 'SELECT') {
        const idx = pickOption(el, v);
        if (idx < 0) { mark(el, false); results[f.key] = { status: 'nomatch', detail: 'Không có lựa chọn khớp "' + v + '"' }; continue; }
        const optVal = el.options[idx].value;
        const kdd = $ && $(el).data && ($(el).data('kendoDropDownList') || $(el).data('kendoComboBox'));
        if (kdd) { kdd.value(optVal); kdd.trigger('change'); }
        else { el.selectedIndex = idx; setNative(el, optVal); }
        fire(el);
        mark(el, true);
        results[f.key] = { status: 'filled', detail: (el.options[idx].textContent || '').trim() };
      } else if (f.type === 'date') {
        const d = toDate(v);
        if (!d) { results[f.key] = { status: 'nomatch', detail: 'Ngày không hợp lệ: ' + v }; mark(el, false); continue; }
        const kdp = $ && $(el).data && $(el).data('kendoDatePicker');
        if (kdp) { kdp.value(new Date(+d.y, +d.m - 1, +d.d)); kdp.trigger('change'); }
        else if (el.type === 'date') setNative(el, `${d.y}-${d.m}-${d.d}`);
        else setNative(el, `${d.d}/${d.m}/${d.y}`);
        fire(el);
        try { if ($ && $(el).datepicker) $(el).datepicker('update'); } catch (_) {}
        mark(el, true);
        results[f.key] = { status: 'filled', detail: `${d.d}/${d.m}/${d.y}` };
      } else if (el.isContentEditable) {
        el.focus(); el.textContent = String(v); fire(el); mark(el, true);
        results[f.key] = { status: 'filled', detail: String(v).slice(0, 80) };
      } else {
        el.focus && el.focus();
        setNative(el, String(v));
        fire(el);
        mark(el, true);
        results[f.key] = { status: 'filled', detail: String(v).slice(0, 80) };
      }
    } catch (e) {
      results[f.key] = { status: 'error', detail: String(e && e.message || e) };
    }
    await sleep(Number(f.waitAfterMs) || 200);
  }
  return results;
}

// 5) Tô sáng các ô đã gắn để kiểm tra cấu hình
export function pageHighlight(fields, on) {
  document.querySelectorAll('.khpc-ai-badge').forEach((b) => b.remove());
  let n = 0;
  for (const f of fields) {
    if (!f.selector) continue;
    let el = null;
    try { el = document.querySelector(f.selector); } catch (_) {}
    if (!el) continue;
    n++;
    if (!on) { el.style.boxShadow = ''; continue; }
    el.style.boxShadow = '0 0 0 3px #1976d2';
    const r = el.getBoundingClientRect();
    const b = document.createElement('div');
    b.className = 'khpc-ai-badge';
    b.textContent = f.label;
    Object.assign(b.style, { position: 'absolute', left: (r.left + window.scrollX) + 'px', top: (r.top + window.scrollY - 18) + 'px',
      background: '#1976d2', color: '#fff', font: '11px Arial', padding: '1px 5px', borderRadius: '3px', zIndex: 2147483647, pointerEvents: 'none' });
    document.body.appendChild(b);
  }
  if (on) setTimeout(() => pageHighlightOffInner(), 8000);
  function pageHighlightOffInner() {
    document.querySelectorAll('.khpc-ai-badge').forEach((b) => b.remove());
    for (const f of fields) { try { const el = f.selector && document.querySelector(f.selector); if (el) el.style.boxShadow = ''; } catch (_) {} }
  }
  return n;
}

// 6) Chế độ "Chọn ô trên trang": di chuột để tô, bấm để chọn, Esc để hủy
export function pageStartPicker(fieldKey, fieldLabel) {
  if (window.__khpcPicker) window.__khpcPicker.stop();
  const box = document.createElement('div');
  Object.assign(box.style, { position: 'fixed', pointerEvents: 'none', border: '2px solid #f5a623', background: 'rgba(245,166,35,.15)', zIndex: 2147483646, display: 'none' });
  const tip = document.createElement('div');
  tip.textContent = `Bấm vào ô "${fieldLabel}" trên D-Office (Esc để hủy)`;
  Object.assign(tip.style, { position: 'fixed', top: '6px', left: '50%', transform: 'translateX(-50%)', background: '#0054a6', color: '#fff', font: '13px Arial', padding: '6px 12px', borderRadius: '4px', zIndex: 2147483647 });
  document.documentElement.append(box, tip);

  const resolve = (el) => {
    if (!el) return null;
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) || el.isContentEditable) return el;
    const lab = el.closest('label');
    if (lab && lab.control) return lab.control;
    const s2 = el.closest('.select2-container, .chosen-container');
    if (s2) {
      const prev = s2.previousElementSibling;
      if (prev && prev.tagName === 'SELECT') return prev;
      const id = (s2.id || '').replace(/^s2id_/, '').replace(/_chosen$/, '');
      if (id && document.getElementById(id)) return document.getElementById(id);
    }
    const kw = el.closest('.k-widget');
    if (kw) { const inner = kw.querySelector('input[data-role], select[data-role], input[id], select'); if (inner) return inner; }
    const inner = el.querySelector && el.querySelector('input:not([type=hidden]), select, textarea');
    return inner || null;
  };

  const cssEsc = (s) => (window.CSS && CSS.escape) ? CSS.escape(s) : s.replace(/[^a-zA-Z0-9_-]/g, '\\$&');
  const unique = (sel) => { try { return document.querySelectorAll(sel).length === 1; } catch (_) { return false; } };
  const selectorFor = (el) => {
    if (el.id && !/\d{5,}|^[0-9a-f-]{20,}$/i.test(el.id) && unique('#' + cssEsc(el.id))) return '#' + cssEsc(el.id);
    const name = el.getAttribute('name');
    if (name) { const s = `${el.tagName.toLowerCase()}[name="${name.replace(/"/g, '\\"')}"]`; if (unique(s)) return s; }
    for (const a of ['data-field', 'data-bind', 'formcontrolname', 'ng-model', 'aria-label', 'placeholder']) {
      const v = el.getAttribute(a);
      if (v) { const s = `${el.tagName.toLowerCase()}[${a}="${v.replace(/"/g, '\\"')}"]`; if (unique(s)) return s; }
    }
    const parts = [];
    let cur = el;
    while (cur && cur.nodeType === 1 && cur !== document.body) {
      if (cur.id && unique('#' + cssEsc(cur.id))) { parts.unshift('#' + cssEsc(cur.id)); break; }
      let p = cur.tagName.toLowerCase();
      const sibs = cur.parentElement ? Array.from(cur.parentElement.children).filter((c) => c.tagName === cur.tagName) : [];
      if (sibs.length > 1) p += `:nth-of-type(${sibs.indexOf(cur) + 1})`;
      parts.unshift(p);
      cur = cur.parentElement;
    }
    return parts.join(' > ');
  };
  const labelGuess = (el) => {
    if (el.labels && el.labels[0]) return el.labels[0].textContent.trim();
    const row = el.closest('tr, .form-group, .row, .k-form-field, div');
    if (row) { const l = row.querySelector('label, th, td'); if (l && l !== el) return (l.textContent || '').trim().slice(0, 60); }
    return '';
  };

  const onMove = (e) => {
    const el = resolve(e.target) || e.target;
    const r = el.getBoundingClientRect();
    Object.assign(box.style, { display: 'block', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
  };
  const onClick = (e) => {
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
    const el = resolve(e.target);
    if (!el) { tip.textContent = 'Chỗ này không phải ô nhập liệu — hãy bấm đúng vào ô cần điền'; return; }
    const sel = selectorFor(el);
    chrome.runtime.sendMessage({ type: 'KHPC_PICKED', fieldKey, selector: sel, tag: el.tagName.toLowerCase(),
      inputType: el.type || '', label: labelGuess(el), frameUrl: location.href });
    stop();
  };
  const onKey = (e) => { if (e.key === 'Escape') { chrome.runtime.sendMessage({ type: 'KHPC_PICK_CANCEL' }); stop(); } };
  function stop() {
    document.removeEventListener('mousemove', onMove, true);
    document.removeEventListener('click', onClick, true);
    document.removeEventListener('keydown', onKey, true);
    box.remove(); tip.remove();
    window.__khpcPicker = null;
  }
  document.addEventListener('mousemove', onMove, true);
  document.addEventListener('click', onClick, true);
  document.addEventListener('keydown', onKey, true);
  window.__khpcPicker = { stop };
  return true;
}

export function pageStopPicker() {
  if (window.__khpcPicker) window.__khpcPicker.stop();
  return true;
}

// 7) Tự tìm ô nhập theo NHÃN hiển thị trên form (không cần cấu hình)
//    Trả về { key: { selector, label } } cho các trường tìm thấy trong khung này.
export function pageAutoDetect(fields) {
  const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/[:*() ]/g, ' ').replace(/\s+/g, ' ').trim();
  const COMBO = '[role="combobox"]:not(input), .ant-select, nz-select, ng-select, p-dropdown, .p-dropdown, mat-select, .mat-mdc-select, .k-dropdownlist, .k-dropdown, .k-combobox, .dx-selectbox, .e-dropdownlist, .el-select, .v-select';
  const isControl = (el) => {
    if (!el) return false;
    if (el.matches && el.matches(COMBO)) return !el.parentElement.closest(COMBO); // khối ô chọn ngoài cùng
    if (el.closest && el.closest(COMBO)) return false; // ô con bên trong ô chọn
    if (el.disabled && el.tagName !== 'INPUT' && el.tagName !== 'TEXTAREA') return false;
    if (el.tagName === 'SELECT' || el.tagName === 'TEXTAREA') return true;
    if (el.isContentEditable && el.tagName !== 'BODY') return true;
    if (el.tagName !== 'INPUT') return false;
    if (/^(hidden|button|submit|reset|checkbox|radio|file|image)$/i.test(el.type)) return false;
    if (el.closest('.select2-container, .chosen-container')) return false; // ô tìm kiếm của select2
    return el.offsetParent !== null || el.getClientRects().length > 0;
  };
  const ctrlSel = 'input, select, textarea, [contenteditable="true"], ' + COMBO;
  const cssEsc = (s) => (window.CSS && CSS.escape) ? CSS.escape(s) : s;
  const unique = (sel) => { try { return document.querySelectorAll(sel).length === 1; } catch (_) { return false; } };
  const selectorFor = (el) => {
    if (el.id && unique('#' + cssEsc(el.id))) return '#' + cssEsc(el.id);
    for (const at of ['name', 'formcontrolname', 'ng-reflect-name', 'data-field', 'aria-label', 'placeholder']) {
      const v = el.getAttribute(at);
      if (v) { const s = `${el.tagName.toLowerCase()}[${at}="${v.replace(/"/g, '\\"')}"]`; if (unique(s)) return s; }
    }
    const parts = []; let cur = el;
    while (cur && cur.nodeType === 1 && cur !== document.body) {
      if (cur.id && unique('#' + cssEsc(cur.id))) { parts.unshift('#' + cssEsc(cur.id)); break; }
      let p = cur.tagName.toLowerCase();
      const sibs = cur.parentElement ? Array.from(cur.parentElement.children).filter((c) => c.tagName === cur.tagName) : [];
      if (sibs.length > 1) p += `:nth-of-type(${sibs.indexOf(cur) + 1})`;
      parts.unshift(p); cur = cur.parentElement;
    }
    return parts.join(' > ');
  };
  // Ô điều khiển đi kèm một nhãn
  const controlFor = (lab) => {
    if (lab.tagName === 'LABEL' && lab.control && isControl(lab.control)) return lab.control;
    const forId = lab.getAttribute && lab.getAttribute('for');
    if (forId) { const c = document.getElementById(forId); if (isControl(c)) return c; }
    const cell = lab.closest('td, th');
    if (cell) {
      let n = cell.nextElementSibling;
      for (let i = 0; n && i < 3; i++, n = n.nextElementSibling) {
        const c = Array.from(n.querySelectorAll(ctrlSel)).find(isControl);
        if (c) return c;
      }
    }
    // phần tử phía sau nhãn trong cùng khối (div/form-group…)
    let anc = lab;
    for (let up = 0; up < 3 && anc.parentElement; up++) {
      anc = anc.parentElement;
      const after = Array.from(anc.querySelectorAll(ctrlSel)).filter((c) => isControl(c)
        && (lab.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING));
      if (after.length) {
        // không vượt qua nhãn khác
        return after[0];
      }
    }
    return null;
  };

  // Gom các phần tử có thể là nhãn: chữ ngắn, không chứa ô nhập
  const cands = [];
  document.querySelectorAll('label, th, td, span, div, b, strong, p, dt').forEach((el) => {
    if (el.closest('.khpc-ai-badge')) return;
    const own = Array.from(el.childNodes).filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' ');
    const txt = (own.trim() ? own : (el.children.length <= 2 ? el.textContent : '')) || '';
    const t = norm(txt);
    if (!t || t.length > 45) return;
    if (el.querySelector(ctrlSel) && el.tagName !== 'LABEL') return;
    cands.push({ el, t });
  });

  // Chấm điểm: khớp tuyệt đối > bắt đầu bằng; ưu tiên tên dài (cụ thể) hơn
  const out = {}; const usedCtrl = new Set();
  const pairs = [];
  fields.forEach((f) => (f.labels || [f.label]).forEach((syn) => {
    const s = norm(syn);
    cands.forEach((c) => {
      let score = 0;
      if (c.t === s) score = 100 + s.length;
      else if (c.t.startsWith(s + ' ') && s.length >= 6) score = 50 + s.length;
      if (score) pairs.push({ f, c, score });
    });
  }));
  pairs.sort((a, b) => b.score - a.score);
  const doneKeys = new Set(); const usedLab = new Set();
  for (const p of pairs) {
    if (doneKeys.has(p.f.key) || usedLab.has(p.c.el)) continue;
    const ctrl = controlFor(p.c.el);
    if (!ctrl || usedCtrl.has(ctrl)) continue;
    out[p.f.key] = { selector: selectorFor(ctrl), label: p.c.el.textContent.trim().slice(0, 50) };
    doneKeys.add(p.f.key); usedLab.add(p.c.el); usedCtrl.add(ctrl);
  }
  return out;
}

// 8) Lấy nguyên file PDF từ trình xem PDF.js của trang (đọc đủ mọi trang, kể cả trang chưa cuộn tới)
//    Chạy ở world MAIN để truy cập PDFViewerApplication.
export async function pageViewerPdf() {
  try {
    const app = window.PDFViewerApplication;
    const doc = app && (app.pdfDocument || (app.initializedPromise && await app.initializedPromise && app.pdfDocument));
    if (!doc || !doc.getData) return null;
    const buf = await doc.getData();
    let bin = '';
    for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
    return { ok: true, b64: btoa(bin), url: app.url || location.href };
  } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
}

// 9) Chẩn đoán: liệt kê nhãn và ô nhập trên trang để Phòng VTCNTT/nhà phát triển điều chỉnh
export function pageDiagnose() {
  const ctrls = Array.from(document.querySelectorAll('input, select, textarea, [contenteditable="true"], [role="combobox"], [role="listbox"]'))
    .filter((e) => !/^(hidden|button|submit|reset|image)$/i.test(e.type || ''))
    .slice(0, 80)
    .map((e) => {
      let lab = '';
      if (e.labels && e.labels[0]) lab = e.labels[0].textContent;
      else {
        const td = e.closest('td'); const prev = td && td.previousElementSibling;
        if (prev) lab = prev.textContent;
        else { const g = e.closest('.form-group, .row, div'); const l = g && g.querySelector('label, span, b'); if (l) lab = l.textContent; }
      }
      return { tag: e.tagName.toLowerCase(), type: e.type || '', id: e.id || '', name: e.getAttribute('name') || '',
        cls: String(e.className || '').slice(0, 60), role: e.getAttribute('role') || '', ro: !!e.readOnly,
        visible: !!(e.offsetParent || e.getClientRects().length), label: (lab || '').replace(/\s+/g, ' ').trim().slice(0, 50),
        nOpts: e.tagName === 'SELECT' ? e.options.length : undefined };
    });
  return {
    url: location.href.replace(/([?&](token|sid|session)[^=]*=)[^&]+/gi, '$1***'),
    top: window === window.top, title: document.title,
    libs: ['jQuery', 'kendo', 'ASPx', 'DevExpress', 'angular', 'ng', 'Vue', 'React', 'PDFViewerApplication', 'Ext', 'dhtmlx', 'select2']
      .filter((k) => { try { return !!window[k]; } catch (_) { return false; } }),
    nTextLayer: document.querySelectorAll('.textLayer').length,
    ctrls,
  };
}

// 10) Sau khi điền: cuộn tới nút Lưu của D-Office và làm nổi bật để văn thư tự bấm (KHÔNG tự bấm)
export function pageShowSave(opt) {
  opt = opt || {};
  const LABELS = opt.labels || ['luu', 'ghi lai', 'luu lai', 'luu va dong', 'luu van ban', 'cap nhat'];
  const TIP_OK = opt.tip || '✔ Kiểm tra xong, bấm Lưu';
  const norm = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/\s+/g, ' ').trim();
  const shown = (e) => !!(e.offsetParent || e.getClientRects().length);
  const btns = Array.from(document.querySelectorAll('button, [role="button"], input[type="button"], input[type="submit"], a.btn, a.button, .dx-button'))
    .filter(shown).map((b) => ({ b, t: norm(b.value || b.innerText || b.textContent || b.getAttribute('title') || b.getAttribute('aria-label')) }));
  const pick = btns.find((x) => x.t === LABELS[0]) || btns.find((x) => LABELS.includes(x.t))
    || (opt.labels ? null : btns.find((x) => /^luu\b/.test(x.t) && x.t.length < 25));
  // các thông báo lỗi bắt buộc nhập còn hiển thị
  const errs = Array.from(document.querySelectorAll('.ant-form-item-explain-error, .invalid-feedback, .error-message, .text-danger, .dx-invalid-message-content, mat-error, .p-error, .k-form-error, .help-block'))
    .filter(shown).map((e) => e.textContent.trim()).filter((t) => t && t.length < 120);
  if (!pick) return { found: false, errs };
  const b = pick.b;
  if (!document.getElementById('khpc-save-style')) {
    const st = document.createElement('style'); st.id = 'khpc-save-style';
    st.textContent = '@keyframes khpcPulse{0%{box-shadow:0 0 0 0 rgba(46,125,50,.7)}70%{box-shadow:0 0 0 12px rgba(46,125,50,0)}100%{box-shadow:0 0 0 0 rgba(46,125,50,0)}}'
      + '.khpc-save-hl{outline:3px solid #2e7d32!important;outline-offset:2px;animation:khpcPulse 1.4s infinite}'
      + '.khpc-save-tip{position:fixed;z-index:2147483647;background:#2e7d32;color:#fff;font:600 12px Arial;padding:5px 9px;border-radius:4px;pointer-events:none;white-space:nowrap}';
    document.head.appendChild(st);
  }
  document.querySelectorAll('.khpc-save-tip').forEach((x) => x.remove());
  b.scrollIntoView({ block: 'center', behavior: 'auto' });
  b.classList.add('khpc-save-hl');
  setTimeout(() => {
    const r = b.getBoundingClientRect();
    const tip = document.createElement('div'); tip.className = 'khpc-save-tip';
    tip.textContent = errs.length ? '⚠ Còn ô bắt buộc chưa nhập' : TIP_OK;
    if (errs.length) tip.style.background = '#c62828';
    tip.style.left = Math.max(4, Math.min(r.left, window.innerWidth - 220)) + 'px'; tip.style.top = Math.max(4, r.top - 32) + 'px';
    document.body.appendChild(tip);
    const clear = () => { b.classList.remove('khpc-save-hl'); tip.remove(); };
    b.addEventListener('click', clear, { once: true });
    setTimeout(() => tip.remove(), 20000);
  }, 300);

  // Khung nổi (VD "Văn bản chờ nhập") che nút Lưu / Hủy → dời ra TRƯỚC nút Hủy (bên trái, cùng hàng nút)
  const CANCEL = ['huy', 'huy bo', 'dong', 'thoat', 'tra lai', 'cancel', 'close'];
  const cancelBtn = () => {
    const rb = b.getBoundingClientRect();
    return btns.map((x) => x.b).filter((e) => e !== b && shown(e) && CANCEL.includes(norm(e.value || e.innerText || e.textContent)))
      .map((e) => ({ e, r: e.getBoundingClientRect() }))
      .filter((x) => Math.abs((x.r.top + x.r.bottom) / 2 - (rb.top + rb.bottom) / 2) < 40)
      .sort((x, y) => Math.abs(x.r.left - rb.left) - Math.abs(y.r.left - rb.left))[0]?.e || null;
  };
  const hit = (a, c) => a.left < c.right && a.right > c.left && a.top < c.bottom && a.bottom > c.top;
  const floaters = () => {
    const anchors = [b, cancelBtn()].filter(Boolean).map((e) => e.getBoundingClientRect());
    return Array.from(document.body.querySelectorAll('*')).filter((e) => {
      if (e.classList.contains('khpc-save-tip') || e.contains(b) || !shown(e)) return false;
      const cs = getComputedStyle(e);
      if (cs.position !== 'fixed' && cs.position !== 'sticky') return false;
      const r = e.getBoundingClientRect();
      if (r.width * r.height > window.innerWidth * window.innerHeight * 0.4) return false; // không đụng nền mờ / hộp thoại
      return /van ban cho nhap|hang cho/.test(norm(e.innerText).slice(0, 80)) || e.dataset.khpcMoved === '1' || anchors.some((a) => hit(r, a));
    }).filter((e, _, all) => !all.some((o) => o !== e && o.contains(e))); // chỉ lấy khung ngoài cùng
  };
  const place = () => {
    const c = cancelBtn();
    const ref = (c || b).getBoundingClientRect();
    for (const f of floaters()) {
      f.dataset.khpcMoved = '1';
      const set = (k, v) => f.style.setProperty(k, v, 'important');
      set('position', 'fixed'); set('right', 'auto'); set('bottom', 'auto'); set('transform', 'none'); set('margin', '0');
      const room = ref.left - 12;
      if (f.dataset.khpcW === undefined) f.dataset.khpcW = String(f.getBoundingClientRect().width);
      // khung rộng hơn chỗ trống bên trái nút Hủy: thu hẹp lại cho vừa (tối thiểu 220px)
      if (Number(f.dataset.khpcW) > room && room >= 220) { set('width', room + 'px'); set('max-width', room + 'px'); set('min-width', '0'); set('box-sizing', 'border-box'); }
      const r = f.getBoundingClientRect();
      if (ref.left - 8 >= r.width) {
        // đủ chỗ: đặt ngay bên trái nút Hủy, đáy ngang đáy nút
        set('left', Math.round(ref.left - 8 - r.width) + 'px');
        set('top', Math.round(Math.max(4, ref.bottom - r.height)) + 'px');
      } else {
        // thiếu chỗ: đặt phía trên hàng nút, mép phải ngang nút Hủy
        set('left', Math.round(Math.max(4, ref.right - r.width)) + 'px');
        set('top', Math.round(Math.max(4, ref.top - 40 - r.height)) + 'px');
      }
    }
  };
  setTimeout(place, 350);
  clearInterval(window.__khpcPlaceTimer);
  if (window.__khpcPlaceFn) window.removeEventListener('resize', window.__khpcPlaceFn);
  window.__khpcPlaceFn = () => { try { place(); } catch (_) {} };
  window.addEventListener('resize', window.__khpcPlaceFn, { passive: true });
  let nPlace = 0;
  window.__khpcPlaceTimer = setInterval(() => {
    window.__khpcPlaceFn();
    if (++nPlace > 40 || !document.contains(b)) clearInterval(window.__khpcPlaceTimer);
  }, 500);
  return { found: true, text: (b.innerText || b.value || '').trim(), errs };
}

// 11) Dấu nhận dạng file PDF đang mở trong trình xem (để biết đã chuyển sang văn bản mới chưa)
export function pageViewerFp() {
  try {
    const app = window.PDFViewerApplication;
    const d = app && app.pdfDocument;
    if (!d) return '';
    return (d.fingerprints && d.fingerprints[0]) || d.fingerprint || app.url || 'doc';
  } catch (_) { return ''; }
}

// 12) Form "Chi tiết văn bản cấp số": tìm các ô, đánh dấu (data-khpc-capso) và đọc giá trị hiện tại
export function pageCapSoLocate() {
  const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
    .toLowerCase().replace(/[:*]/g, ' ').replace(/\s+/g, ' ').trim();
  const vis = (e) => !!(e && (e.offsetParent || e.getClientRects().length)) && getComputedStyle(e).visibility !== 'hidden';
  const COMBO = '.ant-select, nz-select, ng-select, .ng-select, .p-dropdown, p-dropdown, mat-select, .mat-mdc-select, .k-dropdownlist, .k-dropdown, .k-combobox, .dx-selectbox, .e-dropdownlist, .el-select, .v-select, .select2-container, [role="combobox"]:not(input)';
  const outer = (c) => { let r = c.closest(COMBO) || c; let p; while (r.parentElement && (p = r.parentElement.closest(COMBO))) r = p; return r; };
  const btns = Array.from(document.querySelectorAll('button, [role="button"], input[type="button"], a.btn')).filter(vis);
  const btnCap = btns.find((b) => norm(b.value || b.innerText || b.textContent) === 'cap so');
  const titleEl = Array.from(document.querySelectorAll('h1,h2,h3,h4,h5,h6,div,span,p,b,strong,label'))
    .find((e) => e.childElementCount <= 1 && vis(e) && norm(e.textContent) === 'chi tiet van ban cap so');
  if (!btnCap && !titleEl) return null;
  let root = null;
  if (btnCap && titleEl) { let a = titleEl.parentElement; while (a && !a.contains(btnCap)) a = a.parentElement; root = a; }
  if (!root && btnCap) root = btnCap.closest('[role="dialog"], .modal, .ant-modal, .p-dialog, .mat-mdc-dialog-container, .mat-dialog-container, .cdk-overlay-pane');
  root = root || document.body;

  const comboText = (r) => {
    if (r.tagName === 'SELECT') { const o = r.options[r.selectedIndex]; const t = o ? o.textContent.trim() : ''; return /^[-–—\s]*(chọn|chon|select)/i.test(t) ? '' : t; }
    const sel = r.querySelector('.ant-select-selection-item, .ng-value-label, .ng-value, .p-dropdown-label:not(.p-placeholder), .mat-mdc-select-value-text, .mat-select-value-text, .k-input-value-text, .k-input-inner, .dx-texteditor-input, .el-input__inner, .vs__selected, .select2-selection__rendered');
    let t = sel ? (sel.tagName === 'INPUT' ? sel.value : sel.textContent) : '';
    if (!t) { const inp = r.querySelector('input'); if (inp && inp.readOnly) t = inp.value; }
    if (!t && !r.querySelector('input, .ng-placeholder, .ant-select-selection-placeholder, .p-placeholder')) t = r.innerText || '';
    t = String(t || '').replace(/\s+/g, ' ').trim();
    return /^[-–—\s]*(chọn|chon|select|vui lòng)/i.test(t) ? '' : t;
  };
  const isCtrl = (e) => vis(e) && !e.closest('.khpc-capso-btn') && (e.matches(COMBO) || e.tagName === 'SELECT' || e.tagName === 'TEXTAREA'
    || (e.tagName === 'INPUT' && !/^(hidden|button|submit|checkbox|radio|file|image)$/i.test(e.type)));
  const valueOf = (c) => {
    if (!c) return '';
    if (c.matches(COMBO) || c.tagName === 'SELECT') return comboText(c);
    return String(c.value != null ? c.value : c.textContent || '').trim();
  };
  const ctrlSel = 'input, select, textarea, ' + COMBO;

  // nhãn → ô
  const labelEls = Array.from(root.querySelectorAll('label, span, div, p, b, strong, td, th, dt'))
    .filter((e) => vis(e) && e.childElementCount <= 2 && !e.closest('.khpc-capso-btn')).map((e) => {
      const own = Array.from(e.childNodes).filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' ');
      return { e, t: norm(own.trim() ? own : e.textContent) };
    }).filter((x) => x.t && x.t.length < 40);
  const ctrlAfter = (lab) => {
    let anc = lab;
    for (let up = 0; up < 3 && anc.parentElement && anc !== root; up++) {
      anc = anc.parentElement;
      const c = Array.from(anc.querySelectorAll(ctrlSel)).map((x) => (x.closest(COMBO) ? outer(x) : x))
        .find((x) => isCtrl(x) && (lab.compareDocumentPosition(x) & Node.DOCUMENT_POSITION_FOLLOWING) && !x.contains(lab));
      if (c) return c;
    }
    return null;
  };
  // không có nhãn nào khác nằm giữa nhãn và ô (tránh lấy nhầm ô của trường kế tiếp)
  const F = Node.DOCUMENT_POSITION_FOLLOWING;
  const adjacent = (lab, c) => !labelEls.some((x) => x.e !== lab && !x.e.contains(lab) && !lab.contains(x.e) && !c.contains(x.e)
    && x.t.length > 2 && (lab.compareDocumentPosition(x.e) & F) && (x.e.compareDocumentPosition(c) & F));
  const textAfter = (lab) => {
    let p = lab.parentElement;
    for (let k = 0; k < 2 && p; k++, p = p.parentElement) {
      const t = (p.innerText || '').replace(lab.innerText || '', '').replace(/\s+/g, ' ').trim();
      if (t) return t.slice(0, 200);
    }
    return '';
  };
  document.querySelectorAll('[data-khpc-capso]').forEach((e) => e.removeAttribute('data-khpc-capso'));
  const LABELS = { so: ['so van ban'], loai: ['loai van ban'], soDi: ['so di'], soKyHieu: ['so ky hieu', 'so/ky hieu'], ngayGui: ['ngay gui'],
    ngayVB: ['ngay van ban'], do_mat: ['do mat'], do_khan: ['do khan'], trich_yeu: ['trich yeu noi dung', 'trich yeu'] };
  const TEXTS = { lanhDaoKy: ['lanh dao ky', 'nguoi ky'], nguoiDuyet: ['nguoi duyet'] };
  const state = {}; const marked = []; const used = new Set();
  // dự phòng theo VỊ TRÍ trên màn hình: ô nằm ngay dưới nhãn (hoặc ngay bên phải, cùng hàng)
  const allCtrls = () => Array.from(root.querySelectorAll(ctrlSel)).map((x) => (x.closest(COMBO) ? outer(x) : x))
    .filter((x, i, a) => a.indexOf(x) === i && isCtrl(x));
  const geoCtrl = (lab) => {
    const lr = lab.getBoundingClientRect();
    let best = null, bd = 1e9;
    for (const c of allCtrls()) {
      if (used.has(c) || c.contains(lab)) continue;
      const r = c.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      const dy = r.top - lr.bottom;
      const below = dy >= -6 && dy < 70 && r.left < lr.left + 40 && r.right > lr.left;
      const right = Math.abs((r.top + r.bottom) / 2 - (lr.top + lr.bottom) / 2) < 14 && r.left >= lr.right - 6 && r.left - lr.right < 300;
      if (!below && !right) continue;
      const d = below ? dy : r.left - lr.right;
      if (d < bd) { bd = d; best = c; }
    }
    return best;
  };
  for (const [k, names] of Object.entries(LABELS)) {
    const labs = labelEls.filter((x) => names.includes(x.t));
    let c = null;
    for (const lab of labs) { const x = ctrlAfter(lab.e); if (x && !used.has(x) && adjacent(lab.e, x)) { c = x; break; } }
    if (!c) for (const lab of labs) { const x = geoCtrl(lab.e); if (x) { c = x; break; } }
    if (!c) continue;
    used.add(c);
    c.setAttribute('data-khpc-capso', k); marked.push(k);
    state[k] = valueOf(c);
  }
  for (const [k, names] of Object.entries(TEXTS)) {
    const lab = names.map((n) => labelEls.find((x) => x.t === n)).find(Boolean);
    if (lab) { const c = ctrlAfter(lab.e); state[k] = c && !used.has(c) && adjacent(lab.e, c) ? valueOf(c) : textAfter(lab.e); }
  }
  // dự phòng: tìm ô theo chữ gợi ý "---Chọn sổ văn bản---" / "---Chọn loại văn bản---"
  const clickable = (e) => e.closest(COMBO) ? outer(e) : (e.closest('[class*="select"], [class*="dropdown"], [class*="combo"], [role="button"]') || e.parentElement);
  for (const [k, re] of [['so', /chon so van ban/], ['loai', /chon loai van ban/]]) {
    if (marked.includes(k)) continue;
    const ph = Array.from(root.querySelectorAll('span, div, input, option, label')).find((e) => vis(e) && e.childElementCount === 0 && re.test(norm(e.value || e.getAttribute('placeholder') || e.textContent)));
    if (ph) { const c = clickable(ph); if (c && !used.has(c)) { used.add(c); c.setAttribute('data-khpc-capso', k); marked.push(k); state[k] = ''; } }
  }
  // Loại công tác: ô chọn không có nhãn, hiển thị "1.Công tác chuyên môn"
  const combos = Array.from(root.querySelectorAll(COMBO + ', select')).map(outer).filter((c, i, a) => a.indexOf(c) === i && vis(c) && !used.has(c));
  const ct = combos.find((c) => /^\d+\s*\.\s*/.test(comboText(c)) && /(cong tac|cong doan|doan thanh nien)/.test(norm(comboText(c))))
    || combos.find((c) => /(cong tac|cong doan|doan thanh nien)/.test(norm(comboText(c))));
  if (ct) { ct.setAttribute('data-khpc-capso', 'congtac'); marked.push('congtac'); state.congtac = comboText(ct); }
  state.files = Array.from(root.querySelectorAll('a')).filter((a) => /\.(pdf|docx?)\s*$/i.test(a.textContent.trim()) || /\.pdf(\?|#|$)/i.test(a.getAttribute('href') || ''))
    .map((a) => ({ name: a.textContent.trim(), href: a.href && !/^javascript/i.test(a.getAttribute('href') || '') ? a.href : '' }));
  const html = {};
  for (const k of ['congtac', 'so', 'loai']) { const e = root.querySelector(`[data-khpc-capso="${k}"]`); if (e) html[k] = e.outerHTML.replace(/\s+/g, ' ').slice(0, 700); }
  return { ok: true, marked, state, html, url: location.href.replace(/([?&](token|sid|session)[^=]*=)[^&]+/gi, '$1***') };
}

// 13) Chọn dự phòng cho ô chọn kiểu lạ: bấm ô, chờ danh sách hiện ra, bấm mục có chữ khớp
export async function pageCapSoPick(key, cands, waitMs) {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/^\s*\d+\s*[.)-]\s*/, '').replace(/\s+/g, ' ').trim();
  const exact = (s) => String(s || '').replace(/\s+/g, ' ').trim().toLowerCase();
  const vis = (e) => !!(e && (e.offsetParent || e.getClientRects().length)) && getComputedStyle(e).visibility !== 'hidden';
  const el = document.querySelector(`[data-khpc-capso="${key}"]`);
  if (!el) return { ok: false, why: 'không thấy ô' };
  const press = (e) => {
    const r = e.getBoundingClientRect(); const o = { bubbles: true, cancelable: true, view: window, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, button: 0 };
    try { e.dispatchEvent(new PointerEvent('pointerdown', o)); } catch (_) {}
    e.dispatchEvent(new MouseEvent('mousedown', o));
    try { e.dispatchEvent(new PointerEvent('pointerup', o)); } catch (_) {}
    e.dispatchEvent(new MouseEvent('mouseup', o)); e.dispatchEvent(new MouseEvent('click', o));
  };
  const before = new Set(Array.from(document.querySelectorAll('body *')).filter(vis));
  const real = cands.filter((c) => c && !String(c).startsWith('__'));
  const items = () => Array.from(document.querySelectorAll('li, div, span, a, td, [role="option"]'))
    .filter((e) => vis(e) && !before.has(e) && !el.contains(e) && e.childElementCount <= 2 && (e.textContent || '').trim().length < 80);
  for (const target of [el.querySelector('[class*="arrow"], [class*="caret"], [class*="trigger"], [class*="container"]') || el, el]) {
    press(target);
    const t0 = Date.now();
    while (Date.now() - t0 < (waitMs || 4000)) {
      await sleep(250);
      const list = items();
      if (!list.length) continue;
      let hit = null;
      for (const c of real) { hit = list.find((e) => exact(e.textContent) === exact(c)); if (hit) break; }
      if (!hit) for (const c of real) { hit = list.find((e) => norm(e.textContent) === norm(c)); if (hit) break; }
      if (hit) { hit.scrollIntoView({ block: 'nearest' }); press(hit); await sleep(300); return { ok: true, text: hit.textContent.trim() }; }
      if (Date.now() - t0 > 1500) return { ok: false, list: [...new Set(list.map((e) => e.textContent.trim()).filter(Boolean))].slice(0, 20) };
    }
  }
  return { ok: false, list: [] };
}

// 14) Form cấp số: tích ô "Xác nhận gửi đơn vị" (KHÔNG bấm Cấp số)
export async function pageCapSoConfirm(labelText) {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[đð]/g, 'd').replace(/[ĐÐ]/g, 'D').toLowerCase().replace(/\s+/g, ' ').trim();
  const vis = (e) => !!(e && (e.offsetParent || e.getClientRects().length)) && getComputedStyle(e).visibility !== 'hidden';
  const want = norm(labelText || 'Xác nhận gửi đơn vị');
  const txt = Array.from(document.querySelectorAll('label, span, div, p, td'))
    .filter((e) => vis(e) && e.childElementCount <= 3 && norm(e.textContent) === want)
    .sort((a, b) => a.childElementCount - b.childElementCount)[0];
  if (!txt) return { ok: false, why: 'không thấy ô "Xác nhận gửi đơn vị"' };
  const BOX = 'input[type="checkbox"], [role="checkbox"], mat-checkbox, .mat-mdc-checkbox, nz-checkbox, .ant-checkbox-wrapper, p-checkbox, .p-checkbox, .form-check, .custom-checkbox';
  // ô tích: bên trong nhãn, ngay trước/sau nhãn, hoặc trong khối cha gần nhất
  let box = txt.querySelector(BOX) || txt.closest(BOX);
  for (let a = txt, k = 0; !box && a && k < 3; a = a.parentElement, k++) {
    const sibs = [a.previousElementSibling, a.nextElementSibling].filter(Boolean);
    for (const s of sibs) { box = s.matches(BOX) ? s : s.querySelector(BOX); if (box) break; }
    if (!box && a.parentElement) { const c = Array.from(a.parentElement.querySelectorAll(BOX)); if (c.length === 1) box = c[0]; }
  }
  if (!box && txt.tagName === 'LABEL' && txt.control) box = txt.control;
  if (!box) return { ok: false, why: 'không thấy ô tích cạnh chữ "Xác nhận gửi đơn vị"' };
  const input = box.matches('input[type="checkbox"]') ? box : box.querySelector('input[type="checkbox"]');
  const isOn = () => {
    if (input) return input.checked;
    const r = box.matches('[role="checkbox"]') ? box : box.querySelector('[role="checkbox"]');
    if (r) return r.getAttribute('aria-checked') === 'true';
    return /(^|[\s-])(checked|active)(\s|$)|-checked\b/.test(String(box.className || '') + ' ' + String((box.querySelector('[class*="checked"]') || {}).className || ''));
  };
  if (isOn()) return { ok: true, already: true };
  // bấm như người dùng: ô tích hiển thị → nhãn → input
  const targets = [input && vis(input) ? input : null, box !== input ? box : null, txt, input].filter(Boolean);
  for (const t of targets) {
    t.click();
    await sleep(250);
    if (isOn()) break;
  }
  const ok = isOn();
  if (ok) { const m = vis(box) ? box : txt; m.style.outline = '2px solid #f5a623'; m.style.outlineOffset = '2px'; m.title = 'KHPC AI đã tích — vui lòng kiểm tra'; }
  return { ok, why: ok ? '' : 'đã bấm nhưng ô chưa được tích' };
}
