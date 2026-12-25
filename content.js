// KHPC AI Document Assistant — chạy sẵn trên trang D-Office
// • Trang "Nhập văn bản đến qua mạng": nút "AI tiếp nhận" → đọc, điền form tiếp nhận → sáng nút Lưu
// • Trang "Văn bản đến chưa chuyển" (Phân phối văn bản): nút "AI phân phối" → đọc, phân loại lĩnh vực,
//   chọn sẵn lãnh đạo Chủ trì/Phối hợp/Xem để biết → sáng nút Chuyển
// • Form "Chi tiết văn bản cấp số" (văn bản đi): nút "AI cấp số" cạnh nút Cấp số → đọc văn bản, chọn Loại công tác,
//   Sổ văn bản, Loại văn bản, kiểm tra Số ký hiệu / Lãnh đạo ký / Trích yếu → sáng nút Cấp số
// Văn thư luôn là người bấm Lưu/Chuyển. Sau khi Lưu/Chuyển thành công (form đóng) → tự làm mới danh sách.
(() => {
  if (window.__khpcContent) return;
  window.__khpcContent = true;

  const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
    .toLowerCase().replace(/[:* ]/g, ' ').replace(/\s+/g, ' ').trim();
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const vis = (e) => !!(e && (e.offsetParent || e.getClientRects().length)) && getComputedStyle(e).visibility !== 'hidden';
  const COLS = { kyHieu: ['ky hieu', 'so ky hieu', 'so/ky hieu'], trichYeu: ['trich yeu noi dung', 'trich yeu'], ngayGui: ['ngay gui'],
    ngayVB: ['ngay vb', 'ngay van ban', 'ngay ban hanh'], hanTraLoi: ['han tra loi', 'han xu ly'], donViGui: ['don vi gui', 'co quan ban hanh', 'noi ban hanh'],
    noiGui: ['noi gui'], soDen: ['so den'], ngayNhan: ['ngay nhan'], soVanBan: ['so van ban'],
    noiNhan: ['noi nhan'], lanhDaoKy: ['lanh dao ky'], nguoiTrinh: ['nguoi trinh'], phongTrinh: ['phong/ban trinh', 'phong ban trinh', 'don vi trinh'] };

  // Các màn hình có nút AI
  const PAGES = [
    { id: 'tiepnhan', titles: ['nhap van ban den qua mang'], label: 'AI tiếp nhận', cls: '', msg: 'KHPC_RUN_ALL',
      need: (i) => i.kyHieu != null && i.trichYeu != null && i.donViGui != null && (i.ngayGui != null || i.hanTraLoi != null),
      anchor: 'donViGui', formLabels: ['so van ban', 'loai van ban'], actionLabel: 'luu',
      tip: 'KHPC AI: mở văn bản, đọc và điền sẵn thông tin vào form tiếp nhận' },
    { id: 'phanphoi', titles: ['van ban den chua chuyen', 'phan phoi van ban'], label: 'AI phân phối', cls: 'pp', msg: 'KHPC_DISTRIBUTE',
      need: (i) => i.kyHieu != null && i.trichYeu != null && i.noiGui != null,
      anchor: 'noiGui', formLabels: ['chu tri', 'phoi hop', 'xem de biet'], actionLabel: 'chuyen',
      tip: 'KHPC AI: mở văn bản, phân loại lĩnh vực và chọn sẵn lãnh đạo để văn thư bấm Chuyển' },
    { id: 'capso', titles: ['danh sach van ban cho cap so', 'van ban cho cap so', 'cho cap so'], label: 'AI cấp số', cls: 'cs', msg: 'KHPC_CAPSO',
      need: (i) => i.trichYeu != null && i.noiNhan != null,
      anchor: 'noiNhan', formLabels: ['so van ban', 'loai van ban', 'so di'], actionLabel: 'cap so',
      tip: 'KHPC AI: mở văn bản, chọn sẵn Loại công tác, Sổ văn bản, Loại văn bản và kiểm tra để văn thư bấm Cấp số' },
  ];
  const CAPSO_PAGE = PAGES.find((p) => p.id === 'capso');
  let busy = false;

  // ---------------- Thông báo nhỏ góc màn hình ----------------
  let toastHost = null, toastBox = null, toastTimer = null;
  function toast(html, kind = 'info', ms = 0) {
    if (!toastHost) {
      toastHost = document.createElement('div');
      toastHost.style.cssText = 'position:fixed;left:16px;bottom:16px;z-index:2147483647;pointer-events:none;'; // góc trái dưới: không che nút Lưu
      const sh = toastHost.attachShadow({ mode: 'open' });
      sh.innerHTML = `<style>
        .b{pointer-events:auto;font:13px/1.45 "Segoe UI",Arial,sans-serif;max-width:380px;background:#fff;border-radius:8px;box-shadow:0 4px 18px rgba(0,0,0,.25);padding:10px 30px 10px 12px;border-left:4px solid #0054a6;color:#1f2933;position:relative}
        .b.ok{border-left-color:#2e7d32}.b.err{border-left-color:#c62828}.b.warn{border-left-color:#f5a623}
        .t{font-weight:600;color:#0054a6;margin-bottom:3px}.x{position:absolute;right:8px;top:6px;cursor:pointer;color:#888;border:0;background:none;font-size:15px}
        ul{margin:4px 0 0;padding-left:16px}li{margin:1px 0}</style><div class="b"><button class="x" title="Đóng">✕</button><div class="t">KHPC AI Document Assistant</div><div class="c"></div></div>`;
      toastBox = sh.querySelector('.b');
      sh.querySelector('.x').onclick = () => { toastHost.style.display = 'none'; };
      document.documentElement.appendChild(toastHost);
    }
    toastHost.style.display = '';
    toastBox.className = 'b ' + kind;
    toastBox.querySelector('.c').innerHTML = html;
    clearTimeout(toastTimer);
    if (ms) toastTimer = setTimeout(() => { toastHost.style.display = 'none'; }, ms);
  }
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // ---------------- Tìm bảng danh sách và chèn nút ----------------
  function headerCells(container) {
    return Array.from(container.querySelectorAll('thead th, [role="columnheader"]')).filter((h) => !h.closest('.ant-table-measure-row'));
  }
  function colIndex(headers) {
    const idx = {};
    let pos = 0;
    headers.forEach((h) => {
      const t = norm(h.innerText || h.textContent);
      const tc = t.replace(/[\s/]/g, ''); // tiêu đề cột bị xuống dòng từng chữ (VD "S ố đ ế n")
      for (const [k, names] of Object.entries(COLS)) if (idx[k] == null && names.some((n) => t === n || tc === n.replace(/[\s/]/g, '') || (t.startsWith(n) && t.length < n.length + 6))) idx[k] = pos;
      pos += Number(h.colSpan) || 1;
    });
    return idx;
  }
  function findLists() {
    const out = [];
    const seen = new Set();
    document.querySelectorAll('table, [role="grid"], [role="table"], [role="treegrid"]').forEach((t) => {
      const hs = headerCells(t);
      if (!hs.length) return;
      const idx = colIndex(hs);
      // danh sách cần cột Trích yếu và Ký hiệu (văn bản đến) hoặc Nơi nhận (văn bản chờ cấp số)
      if (idx.trichYeu == null || (idx.kyHieu == null && idx.noiNhan == null)) return;
      // bảng có phần tiêu đề và thân tách rời (Ant/PrimeNG…): lấy khối bao chung
      const wrap = t.closest('.ant-table, .p-datatable, .mat-mdc-table, .mat-table, .k-grid, .dx-datagrid, .e-grid, .table-responsive') || t;
      if (seen.has(wrap)) return;
      seen.add(wrap);
      out.push({ wrap, idx });
    });
    return out;
  }
  function bodyRows(wrap) {
    return Array.from(wrap.querySelectorAll('tbody tr, [role="row"]')).filter((r) =>
      !r.closest('thead') && !r.querySelector('th, [role="columnheader"]') && !/measure-row|placeholder|empty/.test(r.className || '')
      && r.querySelectorAll(':scope > td, :scope > [role="gridcell"]').length >= 3);
  }
  const cellsOf = (tr) => Array.from(tr.querySelectorAll(':scope > td, :scope > [role="gridcell"]'));
  function cellAt(tr, pos) {
    let p = 0;
    for (const c of cellsOf(tr)) { if (p === pos) return c; p += Number(c.colSpan) || 1; if (p > pos) return c; }
    return null;
  }
  function rowData(tr, idx) {
    const d = {};
    for (const k of Object.keys(COLS)) if (idx[k] != null) {
      const c = cellAt(tr, idx[k]);
      if (c) d[k] = (c.innerText || c.textContent || '').replace(/✦?\s*AI (tiếp nhận|phân phối|cấp số)/g, '').replace(/\s+/g, ' ').trim();
    }
    return d;
  }

  // Kiểu nút: nền xanh dương → xanh ngọc, chữ trắng (khác màu cam của cột Đơn vị gửi)
  function ensureStyle() {
    if (document.getElementById('khpc-row-btn-style')) return;
    const st = document.createElement('style');
    st.id = 'khpc-row-btn-style';
    st.textContent = `.khpc-row-btn{margin-left:10px;padding:3px 11px;font:600 12px/1.4 "Segoe UI",Arial,sans-serif;color:#fff;
      background:linear-gradient(135deg,#1565c0 0%,#00897b 100%);border:0;border-radius:14px;cursor:pointer;white-space:nowrap;
      vertical-align:middle;box-shadow:0 1px 3px rgba(21,101,192,.35);transition:filter .15s,box-shadow .15s,transform .05s}
      .khpc-row-btn:hover{filter:brightness(1.1);box-shadow:0 2px 6px rgba(0,137,123,.45)}
      .khpc-row-btn:active{transform:translateY(1px)}
      .khpc-row-btn.pp{background:linear-gradient(135deg,#5e35b1 0%,#1e88e5 100%);box-shadow:0 1px 3px rgba(94,53,177,.35)}
      .khpc-row-btn.pp:hover{box-shadow:0 2px 6px rgba(94,53,177,.45)}
      .khpc-row-btn.cs{display:inline-block;margin:4px 0 0 0;background:linear-gradient(135deg,#ef6c00 0%,#d81b60 100%);box-shadow:0 1px 3px rgba(216,27,96,.35)}
      .khpc-row-btn.cs:hover{box-shadow:0 2px 6px rgba(216,27,96,.45)}
      .khpc-row-btn:disabled{opacity:.5;cursor:wait}
      .khpc-capso-btn{margin:0 10px;padding:7px 14px;font:600 13px/1.4 "Segoe UI",Arial,sans-serif;color:#fff;
      background:linear-gradient(135deg,#ef6c00 0%,#d81b60 100%);border:0;border-radius:8px;cursor:pointer;white-space:nowrap;
      vertical-align:middle;box-shadow:0 1px 4px rgba(216,27,96,.35);transition:filter .15s,box-shadow .15s}
      .khpc-capso-btn:hover{filter:brightness(1.1);box-shadow:0 2px 8px rgba(216,27,96,.45)}
      .khpc-capso-btn:disabled{opacity:.5;cursor:wait}`;
    document.head.appendChild(st);
  }

  // Nhận biết màn hình: (a) bảng có đúng bộ cột; (b) tiêu đề trang (chữ to/đậm GẦN NHẤT phía trên bảng,
  // cùng cột ngang, không phải menu/thẻ tab/liên kết) trùng tên màn hình.
  const NOT_TITLE = 'a, button, li, nav, aside, header nav, [role="navigation"], [role="menu"], [role="menuitem"], [role="tab"], [role="tablist"], [role="treeitem"], [role="option"], [role="dialog"], .ant-modal, .ant-tabs-tab, .ant-breadcrumb, [class*="menu"], [class*="Menu"], [class*="nav"], [class*="Nav"], [class*="tab-"], [class*="-tab"], [class*="tabs"], [class*="breadcrumb"], [class*="sidebar"], [class*="sider"], [class*="sidenav"], [class*="drawer"], [class*="tree"]';
  function pageTitleAbove(wrap) {
    const tr = wrap.getBoundingClientRect();
    if (!tr.width) return '';
    let best = '', bestDist = Infinity;
    let anc = wrap.parentElement;
    const known = PAGES.flatMap((p) => p.titles);
    for (let k = 0; k < 8 && anc && anc !== document.documentElement; k++, anc = anc.parentElement) {
      for (const e of anc.querySelectorAll('h1,h2,h3,h4,h5,h6,span,div,p,b,strong,label')) {
        if (wrap.contains(e) || e.childElementCount > 2 || !vis(e) || e.closest(NOT_TITLE)) continue;
        const t = norm(e.innerText || e.textContent);
        if (t.length < 4 || t.length > 80) continue;
        const r = e.getBoundingClientRect();
        const dist = tr.top - r.bottom;
        if (dist < -4 || dist > 250) continue;
        if (!(r.left >= tr.left - 60 && r.left < tr.right && r.right > tr.left)) continue;
        const cs = getComputedStyle(e);
        const fs = parseFloat(cs.fontSize) || 0, fw = parseInt(cs.fontWeight, 10) || 400;
        const heading = /^H[1-6]$/.test(e.tagName) || fs >= 16 || (fw >= 600 && fs >= 14);
        if (!heading) continue;
        if (dist < bestDist - 2 || (Math.abs(dist - bestDist) <= 2 && known.includes(t))) { best = t; bestDist = dist; }
      }
    }
    return best;
  }
  function pageOf(wrap, idx) {
    const t = pageTitleAbove(wrap);
    return PAGES.find((p) => p.titles.includes(t) && p.need(idx)) || null;
  }

  function inject() {
    // (bản 1.9.2: bỏ nút AI cấp số cạnh nút Cấp số — chỉ dùng nút trên từng dòng danh sách chờ cấp số)
    document.querySelectorAll('.khpc-capso-btn').forEach((b) => b.remove());
    const lists = findLists();
    lists.forEach((l) => { l.page = pageOf(l.wrap, l.idx); });
    const ok = new Set(lists.filter((l) => l.page).map((l) => l.wrap));
    // gỡ nút ở các bảng không thuộc trang Nhập văn bản đến qua mạng (D-Office chuyển trang không tải lại)
    document.querySelectorAll('.khpc-row-btn').forEach((b) => { if (![...ok].some((w) => w.contains(b))) b.remove(); });
    if (ok.size) ensureStyle();
    for (const { wrap, idx, page } of lists) {
      if (!page) continue;
      const target = idx[page.anchor] != null ? idx[page.anchor] : Math.max(...Object.values(idx));
      for (const tr of bodyRows(wrap)) {
        const cell = cellAt(tr, target);
        if (!cell) continue;
        const old = cell.querySelector('.khpc-row-btn');
        if (old && old.dataset.page === page.id) continue;
        if (old) old.remove();
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'khpc-row-btn ' + page.cls;
        b.dataset.page = page.id;
        b.innerHTML = '<span style="font-size:11px;margin-right:4px">✦</span>' + page.label;
        b.title = page.tip;
        const stop = (e) => { e.stopPropagation(); e.stopImmediatePropagation(); };
        ['mousedown', 'mouseup', 'pointerdown', 'pointerup', 'dblclick'].forEach((t) => b.addEventListener(t, stop, true));
        b.addEventListener('click', (e) => { stop(e); e.preventDefault(); onRowButton(tr, idx, page); }, true);
        cell.appendChild(b);
      }
    }
  }
  // ---------------- Form "Chi tiết văn bản cấp số": nút AI cấp số cạnh nút Cấp số ----------------
  function injectCapSo() {
    const btns = Array.from(document.querySelectorAll('button, [role="button"], input[type="button"]')).filter(vis);
    const cap = btns.find((b) => !b.classList.contains('khpc-capso-btn') && norm(b.value || b.innerText || b.textContent) === 'cap so');
    const mine = document.querySelector('.khpc-capso-btn');
    if (!cap) { if (mine && !vis(mine)) mine.remove(); return; }
    const isForm = Array.from(document.querySelectorAll('h1,h2,h3,h4,h5,h6,div,span,p,b,strong,label'))
      .some((e) => e.childElementCount <= 1 && vis(e) && norm(e.textContent) === 'chi tiet van ban cap so');
    if (!isForm) return;
    if (mine && vis(mine)) return;
    if (mine) mine.remove();
    ensureStyle();
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'khpc-capso-btn';
    b.innerHTML = '<span style="font-size:11px;margin-right:4px">✦</span>AI cấp số';
    b.title = 'KHPC AI: đọc văn bản, chọn sẵn Loại công tác, Sổ văn bản, Loại văn bản và kiểm tra trước khi văn thư bấm Cấp số';
    const stop = (e) => { e.stopPropagation(); e.stopImmediatePropagation(); };
    ['mousedown', 'mouseup', 'pointerdown', 'pointerup', 'dblclick'].forEach((t) => b.addEventListener(t, stop, true));
    b.addEventListener('click', (e) => { stop(e); e.preventDefault(); onCapSo(b); }, true);
    cap.parentElement.insertBefore(b, cap);
  }
  async function onCapSo(btn) {
    if (busy) { toast('Đang xử lý văn bản khác, vui lòng chờ…', 'warn', 3000); return; }
    busy = true; btn.disabled = true;
    try {
      toast('Đang đọc văn bản cần cấp số…');
      const res = await chrome.runtime.sendMessage({ type: 'KHPC_CAPSO' });
      showCapSo(res);
      if (res?.ok) armWatch(CAPSO_PAGE, res);
    } catch (e) {
      toast('Lỗi: ' + esc(e?.message || e) + '<br>Nếu vừa cập nhật extension, hãy nhấn F5 để tải lại trang.', 'err');
    } finally { busy = false; btn.disabled = false; }
  }
  function diagButton(data) {
    const b = toastBox.querySelector('.cp');
    if (!b) return;
    const txt = JSON.stringify(data);
    b.onclick = async () => {
      try { await navigator.clipboard.writeText(txt); }
      catch (_) { const ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); }
      b.textContent = '✔ Đã sao chép — chỉ gửi Phòng VTCNTT qua kênh nội bộ';
    };
  }
  const CP_BTN = '<br><button class="cp" style="margin-top:6px;padding:3px 9px;border:1px solid #0054a6;background:#eef5fc;color:#0054a6;border-radius:4px;cursor:pointer;font-size:12px">📋 Sao chép thông tin chẩn đoán</button>';
  function showCapSo(res) {
    if (!res?.ok) { toast('Không hoàn tất: ' + esc(res?.error || 'lỗi không rõ') + CP_BTN, 'err'); diagButton({ ver: chrome.runtime.getManifest().version, res }); return; }
    const p = res.plan || {};
    let html = `Văn bản: <b>${esc((p.typeName || '').toUpperCase())}</b>${p.org === 'hdqt' ? ' của <b>HĐQT</b>' : p.org === 'bks' ? ' của <b>Ban kiểm soát</b>' : ''}`
      + ` <span style="color:#6b7785">(theo ${esc(p.typeFrom || '')})</span>`
      + (p.issuerWhy ? `<br><span style="color:#6b7785">Nhận diện: ${esc(p.issuerWhy)}.</span>` : '');
    const rd = res.read || {};
    html += rd.ok ? `<br><span style="color:#6b7785">Đã đọc văn bản (${esc(rd.src)}${rd.pages ? ', ' + rd.pages + ' trang' : ''}).</span>`
      : `<br><b style="color:#c62828">⚠ Chưa đọc được nội dung văn bản${rd.scanned ? ' (file là ảnh scan)' : ''}</b> — đang chọn theo tên file / loại người soạn chọn.`;
    html += `<ul><li>Loại công tác: <b>${esc(res.final.congtac || '—')}</b></li><li>Sổ văn bản: <b>${esc(res.final.so || '—')}</b></li>`
      + `<li>Loại văn bản: <b>${esc(res.final.loai || '—')}</b></li>`
      + `<li>Số đi: <b>${esc(res.after.soDi || '—')}</b> · Số ký hiệu: <b>${esc(res.after.soKyHieu || '—')}</b></li></ul>`;
    html += res.confirm?.ok ? '✔ Đã tích <b>Xác nhận gửi đơn vị</b>.<br>' : `<b style="color:#c62828">⚠ Chưa tích được "Xác nhận gửi đơn vị"</b> (${esc(res.confirm?.why || '')}) — văn thư tự tích.<br>`;
    if (p.learned) html += '<span style="color:#6b7785">Đã áp dụng lựa chọn văn thư sửa lần trước cho loại văn bản này.</span><br>';
    if (res.problems?.length) html += 'Chưa chọn được:<ul>' + res.problems.map((x) => `<li>${esc(x.label)}: ${esc(x.detail || STATUS[x.status] || x.status)}</li>`).join('') + '</ul>';
    if (res.checks?.length) html += '<b style="color:#c62828">⚠ Cần kiểm tra:</b><ul>' + res.checks.map((c) => `<li>${esc(c)}</li>`).join('') + '</ul>';
    if (res.note) html += `<i>${esc(res.note)}</i><br>`;
    html += 'Văn thư kiểm tra rồi bấm <b>Cấp số</b>.';
    if (res.problems?.length || !rd.ok) html += CP_BTN;
    toast(html, res.problems?.length || res.checks?.length || !rd.ok || !res.confirm?.ok ? 'warn' : 'ok');
    diagButton(res.diag || { ver: chrome.runtime.getManifest().version }); // không chép cả res: có trích yếu, lãnh đạo ký
  }
  function markedText(k) {
    const e = document.querySelector(`[data-khpc-capso="${k}"]`);
    if (!e) return '';
    if (e.tagName === 'SELECT') { const o = e.options[e.selectedIndex]; return o ? o.textContent.trim() : ''; }
    const v = e.querySelector('.ng-value-label, .ant-select-selection-item, .p-dropdown-label, .mat-mdc-select-value-text, .mat-select-value-text, .k-input-value-text, .select2-selection__rendered');
    return String((v ? v.textContent : e.innerText) || '').replace(/\s+/g, ' ').trim();
  }

  let injTimer = null;
  const mo = new MutationObserver(() => { clearTimeout(injTimer); injTimer = setTimeout(inject, 250); });
  mo.observe(document.documentElement, { childList: true, subtree: true });
  setTimeout(inject, 500);

  // ---------------- Mở văn bản của dòng ----------------
  function formOpen(page) {
    // form của màn hình đang mở: VD tiếp nhận có nhãn "Số văn bản", "Loại văn bản";
    // phân phối có cột "Chủ trì", "Phối hợp", "Xem để biết"
    const want = (page || PAGES[0]).formLabels;
    const labs = new Set(Array.from(document.querySelectorAll('label, span, div, td, th, p, b, strong'))
      .filter((e) => e.childElementCount <= 2 && vis(e) && (page && page.id === 'phanphoi' ? !e.closest('.khpc-list') : !e.closest('thead')))
      .map((e) => norm(e.innerText || e.textContent)));
    return want.every((w) => labs.has(w));
  }
  function press(el, dbl = false) {
    const r = el.getBoundingClientRect();
    const o = { bubbles: true, cancelable: true, view: window, clientX: r.left + Math.min(20, r.width / 2), clientY: r.top + r.height / 2, button: 0 };
    try { el.dispatchEvent(new PointerEvent('pointerdown', o)); } catch (_) {}
    el.dispatchEvent(new MouseEvent('mousedown', o));
    try { el.dispatchEvent(new PointerEvent('pointerup', o)); } catch (_) {}
    el.dispatchEvent(new MouseEvent('mouseup', o));
    el.dispatchEvent(new MouseEvent('click', o));
    if (dbl) el.dispatchEvent(new MouseEvent('dblclick', { ...o, detail: 2 }));
  }
  async function waitFor(fn, ms) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (fn()) return true; await sleep(200); } return false; }
  async function openRow(tr, idx, page) {
    if (formOpen(page)) return true;
    const ty = cellAt(tr, idx.trichYeu);
    const kh = cellAt(tr, idx.kyHieu);
    const targets = (page && page.id === 'capso'
      // danh sách chờ cấp số: bấm vào Trích yếu (tránh liên kết ở cột Nơi nhận)
      ? [ty && (ty.querySelector('a, span, div') || ty), ty, tr]
      : [tr.querySelector('a[href]:not([href^="javascript:void"]), a'), ty && (ty.querySelector('a, span, div') || ty), kh && (kh.querySelector('a, span, div') || kh), tr]).filter(Boolean);
    for (const t of targets) {
      press(t);
      if (await waitFor(() => formOpen(page), 3000)) return true;
    }
    for (const t of targets) {
      press(t, true);
      if (await waitFor(() => formOpen(page), 3000)) return true;
    }
    return false;
  }

  // ---------------- Bấm nút AI trên dòng ----------------
  async function onRowButton(tr, idx, page) {
    if (busy) { toast('Đang xử lý văn bản khác, vui lòng chờ…', 'warn', 3000); return; }
    busy = true;
    document.querySelectorAll('.khpc-row-btn').forEach((b) => { b.disabled = true; });
    try {
      const row = rowData(tr, idx);
      const what = row.kyHieu || (row.trichYeu || '').slice(0, 60);
      toast(`Đang mở văn bản <b>${esc(what)}</b>…`);
      try { row.prevFp = formOpen(page) ? '' : ((await chrome.runtime.sendMessage({ type: 'KHPC_FP' }))?.fp || ''); } catch (_) { row.prevFp = ''; }
      if (!(await openRow(tr, idx, page))) {
        toast(`Không mở được văn bản tự động. Hãy bấm mở văn bản như thường lệ, rồi bấm lại nút <b>${esc(page.label)}</b> trên dòng đó.`, 'err');
        return;
      }
      toast(`Đang đọc văn bản <b>${esc(what)}</b>…`);
      const res = await chrome.runtime.sendMessage({ type: page.msg, row });
      if (page.id === 'phanphoi') showDistribute(res); else if (page.id === 'capso') showCapSo(res); else showResult(res);
      if (res?.ok) armWatch(page, res);
    } catch (e) {
      toast('Lỗi: ' + esc(e?.message || e) + '<br>Nếu vừa cập nhật extension, hãy nhấn F5 để tải lại trang.', 'err');
    } finally {
      busy = false;
      document.querySelectorAll('.khpc-row-btn').forEach((b) => { b.disabled = false; });
    }
  }
  const STATUS = { nomatch: 'không có lựa chọn khớp', notfound: 'không thấy ô', error: 'lỗi', empty: 'chưa có thông tin — nhập tay' };
  function showResult(res) {
    if (!res?.ok) { toast('Không hoàn tất: ' + esc(res?.error || 'lỗi không rõ'), 'err'); return; }
    const probs = res.problems.filter((p) => p.status !== 'empty' || /so_ky_hieu|nguoi_ky|chuc_vu|trich_yeu|ngay_van_ban/.test(p.key));
    let html = `✔ Đã điền <b>${res.filled}</b> ô.`;
    if (res.note) html += `<br><i>${esc(res.note)}</i>`;
    if (probs.length) html += '<br>Cần kiểm tra:<ul>' + probs.map((p) => `<li>${esc(p.label)}: ${esc(STATUS[p.status] || p.status)}</li>`).join('') + '</ul>';
    if (res.errs?.length) html += '<br>⚠ Còn ô bắt buộc trống:<ul>' + res.errs.map((e) => `<li>${esc(e)}</li>`).join('') + '</ul>';
    html += `<br>Văn thư kiểm tra rồi bấm <b>${esc(res.saveText || 'Lưu')}</b>.`;
    toast(html, res.errs?.length || probs.length ? 'warn' : 'ok');
  }
  const SOURCE = {
    phancong: 'theo Quy định phân công nhiệm vụ trong Ban TGĐ, KTT',
    manual: 'theo bảng phân công khai báo trong Cấu hình',
    ngoai: 'văn bản từ bên ngoài → TGĐ', kinhgui_tgd: '→ TGĐ', org_phong: '→ phòng được kính gửi đích danh',
    chair: '→ CTHĐQT', org_dang: '→ Phòng ban Chi bộ', org_congdoan: '→ Phòng ban Công đoàn', kinhgui: '— văn bản kính gửi đích danh lãnh đạo này', general: 'văn bản chung, không rõ lĩnh vực cụ thể → TGĐ',
    first_deputy: 'đơn vị khuyết cấp trưởng → cấp phó đầu tiên trong danh sách',
    role: 'văn bản HĐQT / cổ đông → Chủ tịch HĐQT', party: 'văn bản công tác Đảng / Đảng ủy → CTHĐQT',
    tgd_default: 'lĩnh vực này chưa khai báo trong bảng phân công → TGĐ', tgd_unclear: 'không xác định rõ lĩnh vực → TGĐ',
    head: 'người đứng đầu đơn vị (TĐL / TXN / TTT)', deputy: 'đơn vị khuyết cấp trưởng → cấp phó phụ trách (PTPT)',
    phutrach: 'đơn vị khuyết cấp trưởng → người phụ trách khai báo trong Cấu hình',
    none: 'đơn vị chưa có cấp trưởng và chưa khai báo người phụ trách — văn thư tự chọn Chủ trì',
    none_multi: 'có nhiều người đứng đầu trong danh sách — văn thư tự chọn Chủ trì',
    current: 'giữ lựa chọn sẵn của D-Office (không nhận ra chức danh)',
  };
  function showDistribute(res) {
    if (!res?.ok) {
      const diag = JSON.stringify({ ver: chrome.runtime.getManifest().version, diag: res?.diag || [] });
      toast('Không hoàn tất: ' + esc(res?.error || 'lỗi không rõ') +
        '<br><button class="cp" style="margin-top:6px;padding:4px 10px;border:1px solid #0054a6;background:#eef5fc;color:#0054a6;border-radius:4px;cursor:pointer">📋 Sao chép thông tin chẩn đoán</button>' +
        '<br><span style="color:#6b7785">Chỉ gửi Phòng VTCNTT qua kênh nội bộ — không dán vào ChatGPT/Claude/Zalo.</span>', 'err');
      const b = toastBox.querySelector('.cp');
      if (b) b.onclick = async () => {
        try { await navigator.clipboard.writeText(diag); b.textContent = '✔ Đã sao chép'; }
        catch (_) { const ta = document.createElement('textarea'); ta.value = diag; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); b.textContent = '✔ Đã sao chép'; }
      };
      return;
    }
    const p = res.plan || {};
    let html = `<b>${esc(res.kyHieu)}</b>${res.trichYeu ? ' — ' + esc(res.trichYeu.slice(0, 140)) : ''}`;
    if (res.level === 'company') html += (res.sender ? `<br>Đơn vị gửi: <b>${res.sender === 'noibo' ? 'nội bộ (Điện lực / Xí nghiệp / Trung tâm)' : 'bên ngoài'}</b>` : '') + `<br>Lĩnh vực: <b>${esc(res.lvName)}</b>`;
    else html += p.org ? `<br>Cấp đơn vị (ĐL / XN / TT): <b>${esc(res.basis || '')}</b>` : `<br>Cấp đơn vị (ĐL / XN / TT): chọn người đứng đầu`;
    html += p.org && p.org.col === 'chuTri' ? `<ul><li>Chủ trì: <b>${esc(p.org.name)}</b></li>` : `<ul><li>Chủ trì: <b>${esc(p.chuTri || '—')}</b></li>`;
    if (p.org && p.org.col === 'phoiHop') html += `<li>Phối hợp: <b>${esc(p.org.name)}</b></li>`;
    if (p.phoiHop?.length) html += `<li>Phối hợp: ${esc(p.phoiHop.join('; '))}</li>`;
    if (p.xem?.length) html += `<li>Xem để biết: ${esc(p.xem.join('; '))}</li>`;
    html += `</ul><span style="color:#6b7785">Đề xuất ${esc(SOURCE[res.source] || '')}${res.basis ? ' (' + esc(res.basis) + ')' : ''}.</span>`;
    if (!p.chuTri && res.candidates?.length) html += `<br>⚠ Chọn Chủ trì trong: <b>${esc(res.candidates.join('; '))}</b>`;
    if (res.note) html += `<br><i>${esc(res.note)}</i>`;
    html += `<br>Văn thư kiểm tra rồi bấm <b>${esc(res.saveText || 'Chuyển')}</b>.`;
    toast(html, (['current', 'none', 'none_multi', 'tgd_default', 'tgd_unclear'].includes(res.source) || (!p.chuTri && !p.org)) ? 'warn' : 'ok');
  }

  // ---------------- Sau khi bấm Lưu / Chuyển: ghi nhớ + làm mới danh sách ----------------
  function findActionButton(page) {
    const hl = document.querySelector('.khpc-save-hl');
    if (hl && vis(hl)) return hl;
    const btns = Array.from(document.querySelectorAll('button, [role="button"], input[type="button"], input[type="submit"]')).filter(vis);
    return btns.find((b) => norm(b.value || b.innerText || b.textContent) === page.actionLabel) || null;
  }
  function findRefreshButton() {
    const btns = Array.from(document.querySelectorAll('button, [role="button"], a, span[class*="icon"], i')).filter(vis);
    const byText = btns.find((b) => /^(lam moi|tai lai|refresh|reload)$/.test(norm(b.getAttribute('title') || b.getAttribute('aria-label') || b.innerText)));
    if (byText) return byText;
    const byIcon = btns.find((b) => /(reload|refresh|sync|redo|rotate)/i.test((b.className && b.className.baseVal != null ? b.className.baseVal : b.className) + ' ' + (b.querySelector('[class*="reload"],[class*="refresh"],[class*="sync"],[class*="redo"],[data-icon*="reload"],[data-icon*="refresh"],[data-icon*="sync"]') ? 'reload' : '')));
    if (byIcon) return byIcon.closest('button, [role="button"], a') || byIcon;
    // nút chỉ có biểu tượng đặt ngay sau ô tìm kiếm
    const search = Array.from(document.querySelectorAll('input')).find((i) => /tim kiem/.test(norm(i.placeholder)) && vis(i));
    if (search) {
      let n = search.closest('div, span, nz-input-group, .ant-input-affix-wrapper') || search;
      for (let k = 0; k < 3 && n; k++, n = n.parentElement) {
        const b = Array.from(n.querySelectorAll('button')).find((x) => vis(x) && !norm(x.innerText) && x !== search);
        if (b) return b;
      }
    }
    return null;
  }
  let watching = null;
  function armWatch(page, res) {
    const btn = findActionButton(page);
    if (!btn || watching === btn) return;
    watching = btn;
    const what = page.id === 'phanphoi' ? 'chuyển' : page.id === 'capso' ? 'cấp số' : 'lưu';
    btn.addEventListener('click', async () => {
      // Cấp số: ghi nhớ nếu văn thư đổi Loại công tác / Sổ / Loại văn bản so với đề xuất
      if (page.id === 'capso' && res?.plan) {
        try { chrome.runtime.sendMessage({ type: 'KHPC_CAPSO_LEARN', key: res.plan.key, proposed: res.final, final: { congtac: markedText('congtac'), so: markedText('so'), loai: markedText('loai') } }); } catch (_) {}
      }
      // Phân phối: ghi nhớ lãnh đạo văn thư đã chọn (đọc ngay khi bấm, trước khi form đóng)
      if (page.id === 'phanphoi' && res?.lv && self.KHPC_LEADERS) {
        try { const sel = self.KHPC_LEADERS.selection(); if (sel) chrome.runtime.sendMessage({ type: 'KHPC_LEARN', lv: res.learnKey || res.lv, sel }); } catch (_) {}
      }
      // chờ D-Office xử lý xong: form đóng lại
      const closed = await waitFor(() => !document.contains(btn) || !vis(btn) || !formOpen(page), 15000);
      watching = null;
      if (!closed) {
        if (page.id === 'capso') { toast('Form cấp số vẫn mở — xem thông báo của D-Office (đã cấp số thành công thì đóng form).', 'warn', 8000); return; }
        toast(`Chưa ${what} được — kiểm tra thông báo trên form rồi bấm lại.`, 'warn', 8000); armWatch(page, res); return;
      }
      await sleep(600);
      const rb = findRefreshButton();
      if (rb) { press(rb); toast(`✔ Đã ${what}. Đang làm mới danh sách…`, 'ok', 4000); }
      else { toast(`✔ Đã ${what}. Đang tải lại trang…`, 'ok', 3000); setTimeout(() => location.reload(), 800); }
    }, { once: true, capture: true });
  }

  // Ẩn hẳn khung nổi "Văn bản chờ nhập … Hàng chờ trống / Dọn" (che nút Hủy / Lưu của D-Office)
  const QUEUE_RE = /^van ban cho nhap\b/;
  function hideQueueBox(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const hits = [];
    for (let n = walker.nextNode(); n; n = walker.nextNode()) if (QUEUE_RE.test(norm(n.textContent))) hits.push(n.parentElement);
    for (const el of hits) {
      if (!el || (toastHost && (el.getRootNode()?.host === toastHost))) continue;
      // leo lên khung ngoài cùng: phần tử nổi (fixed/absolute/sticky) còn nhỏ hơn 40% màn hình
      let box = null;
      for (let a = el; a && a !== document.body && a !== document.documentElement; a = a.parentElement || a.getRootNode()?.host) {
        if (!(a instanceof Element)) break;
        const pos = getComputedStyle(a).position;
        const r = a.getBoundingClientRect();
        if (r.width * r.height > innerWidth * innerHeight * 0.4) break;
        if (pos === 'fixed' || pos === 'absolute' || pos === 'sticky') box = a;
      }
      if (box && box.dataset.khpcHidden !== '1') { box.dataset.khpcHidden = '1'; box.style.setProperty('display', 'none', 'important'); }
    }
    // khung nằm trong shadow DOM (mở) của extension/thành phần khác
    root.querySelectorAll?.('*').forEach((e) => { if (e.shadowRoot) hideQueueBox(e.shadowRoot); });
  }
  let qTimer = 0;
  const scheduleHide = () => { if (qTimer) return; qTimer = setTimeout(() => { qTimer = 0; try { hideQueueBox(document.body); } catch (_) {} }, 150); };
  if (document.body) { scheduleHide(); new MutationObserver(scheduleHide).observe(document.documentElement, { childList: true, subtree: true, characterData: true }); }

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg?.type === 'KHPC_PROGRESS') toast(esc(msg.text));
    if (msg?.type === 'KHPC_ARM_SAVE') armWatch(PAGES[0], null);
  });
})();
