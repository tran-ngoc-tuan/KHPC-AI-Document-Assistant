// Đọc và chọn lãnh đạo trên form "Chuyển văn bản" (mục Phân phối văn bản) của D-Office.
// Nạp sẵn như content script (cùng "thế giới" với content.js) → dùng chung qua self.KHPC_LEADERS.
// Bảng: tên đơn vị/lãnh đạo | Chủ trì (ô tròn) | Phối hợp (ô vuông) | Xem để biết (ô vuông)
(() => {
  if (self.KHPC_LEADERS) return;
  // "Ð" (U+00D0) / "ð" trông giống hệt "Đ"/"đ" nhưng là ký tự khác — hay gặp trong dữ liệu D-Office (VD "PTÐL")
  const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[đðɖ]/g, 'd').replace(/[ĐÐƉ]/g, 'D')
    .toLowerCase().replace(/\s+/g, ' ').trim();
  const shown = (e) => !!(e && e.getClientRects().length) && getComputedStyle(e).visibility !== 'hidden';
  const CTRL = 'input[type="radio"], input[type="checkbox"], [role="radio"], [role="checkbox"], .ant-radio, .ant-checkbox, .mat-mdc-radio-button, .mat-mdc-checkbox, .mat-radio-button, .mat-checkbox, .p-radiobutton, .p-checkbox, .e-radio-wrapper, .e-checkbox-wrapper, .dx-radiobutton, .dx-checkbox';

  // Chức danh viết tắt đứng đầu tên (CTHĐQT Nguyễn …, TGĐ …, PTGĐ …, GĐ …, PGĐ …)
  const ROLES = [
    ['pcthdqt', 'Phó Chủ tịch HĐQT', 'deputy_chair'], ['cthdqt', 'Chủ tịch HĐQT', 'chair'], ['tvhdqt', 'Thành viên HĐQT', 'board'], ['tv hdqt', 'Thành viên HĐQT', 'board'],
    ['ptgd', 'Phó Tổng giám đốc', 'deputy'], ['tgd', 'Tổng giám đốc', 'head'], ['pgd', 'Phó Giám đốc', 'deputy'], ['gd', 'Giám đốc', 'head'],
    // đơn vị trực thuộc: Trưởng Điện lực / Trưởng Trung tâm / Trưởng Xí nghiệp và cấp phó
    ['ptpt', 'Phó trưởng phụ trách', 'deputy'],
    ['ptdl', 'Phó Trưởng Điện lực', 'deputy'], ['tdl', 'Trưởng Điện lực', 'head'],
    ['pttt', 'Phó Trưởng Trung tâm', 'deputy'], ['ttt', 'Trưởng Trung tâm', 'head'],
    ['ptxn', 'Phó Trưởng Xí nghiệp', 'deputy'], ['txn', 'Trưởng Xí nghiệp', 'head'],
    ['pbt', 'Phó Bí thư', 'party_deputy'], ['bt', 'Bí thư', 'party'], ['pct', 'Phó Chủ tịch', 'deputy_chair'], ['ct', 'Chủ tịch', 'chair'],
    ['ktt', 'Kế toán trưởng', 'other'], ['tp', 'Trưởng phòng', 'other'], ['pp', 'Phó phòng', 'other'],
  ];
  function roleOf(label) {
    const r = roleOf0(label);
    // "PTĐL phụ trách" / "Phó … phụ trách": cấp phó được giao phụ trách đơn vị (dùng làm Chủ trì khi đơn vị không có cấp trưởng)
    if (r.code === 'deputy' && (r.abbr === 'ptpt' || /phu trach/.test(norm(label)))) r.inCharge = true;
    return r;
  }
  function roleOf0(label) {
    let n = norm(label).replace(/^[\s\-–•*.:]+/, '');
    // "P.TĐL", "P. TĐL", "Phó TĐL" → "ptdl"
    n = n.replace(/^p\.\s*(?=(tdl|ttt|txn|tgd|gd)\b)/, 'p').replace(/^pho\s+(?=(tdl|ttt|txn|tgd|gd)\b)/, 'p');
    for (const [ab, name, code] of ROLES) {
      if (n === ab || n.startsWith(ab + ' ') || n.startsWith(ab + '.') || n.startsWith(ab + '-') || n.startsWith(ab + ':') || n.startsWith(ab + ',') || n.startsWith(ab + '(')) return { abbr: ab, roleName: name, code };
    }
    // chức danh đứng sau tên: "Nguyễn Văn A - PTĐL", "Nguyễn Văn A (PTĐL)"
    const tokens = n.split(/[^a-z0-9]+/).filter(Boolean);
    for (const [ab, name, code] of ROLES) {
      if (ab.length >= 3 && !ab.includes(' ') && tokens.includes(ab)) return { abbr: ab, roleName: name, code };
    }
    if (/(^|[^a-z])pho truong dien luc/.test(n)) return { abbr: 'ptdl', roleName: 'Phó Trưởng Điện lực', code: 'deputy' };
    if (/(^|[^a-z])truong dien luc/.test(n)) return { abbr: 'tdl', roleName: 'Trưởng Điện lực', code: 'head' };
    if (/^(tong giam doc)/.test(n)) return { abbr: 'tgd', roleName: 'Tổng giám đốc', code: 'head' };
    if (/^(pho tong giam doc)/.test(n)) return { abbr: 'ptgd', roleName: 'Phó Tổng giám đốc', code: 'deputy' };
    if (/^(giam doc)/.test(n)) return { abbr: 'gd', roleName: 'Giám đốc', code: 'head' };
    if (/^(pho truong (dien luc|trung tam|xi nghiep))/.test(n)) return { abbr: 'pt', roleName: 'Cấp phó', code: 'deputy' };
    if (/^(truong (dien luc|trung tam|xi nghiep))/.test(n)) return { abbr: 't', roleName: 'Trưởng đơn vị', code: 'head' };
    if (/^(pho giam doc)/.test(n)) return { abbr: 'pgd', roleName: 'Phó Giám đốc', code: 'deputy' };
    return { abbr: '', roleName: '', code: '' };
  }
  // Cấp của danh sách lãnh đạo: có CTHĐQT / TGĐ / PTGĐ → Cơ quan Công ty; còn lại → Điện lực / Xí nghiệp / Trung tâm
  const COMPANY_ABBR = ['cthdqt', 'pcthdqt', 'tvhdqt', 'tv hdqt', 'tgd', 'ptgd'];
  const levelOf = (leaders) => (leaders.some((l) => COMPANY_ABBR.includes(l.abbr)) ? 'company' : 'unit');

  // Vị trí ngang (tâm) của các tiêu đề cột Chủ trì / Phối hợp / Xem để biết
  function headerCols(root) {
    const want = { chuTri: 'chu tri', phoiHop: 'phoi hop', xem: 'xem de biet' };
    const out = {};
    for (const e of root.querySelectorAll('th, td, div, span, label, p, b, strong')) {
      if (e.childElementCount > 2 || !shown(e)) continue;
      const t = norm(e.innerText || e.textContent);
      for (const [k, w] of Object.entries(want)) {
        if (!out[k] && t === w) { const r = e.getBoundingClientRect(); out[k] = { x: r.left + r.width / 2, y: r.bottom, el: e }; }
      }
    }
    return out.chuTri ? out : null;
  }

  function controls(root) {
    const all = Array.from(root.querySelectorAll(CTRL)).filter(shown);
    // bỏ phần tử bao ngoài nếu bên trong đã có ô nhập thật
    return all.filter((c) => !all.some((o) => o !== c && c.contains(o)));
  }
  function isChecked(c) {
    if (c.tagName === 'INPUT') return !!c.checked;
    if (!c.matches(CTRL)) return isOn(c);
    if (c.getAttribute('aria-checked') === 'true') return true;
    const inp = c.querySelector('input'); if (inp) return !!inp.checked;
    return /(checked|highlight|e-check|dx-checkbox-checked|ant-radio-checked)/.test(c.className || '') ||
      !!c.closest('.ant-radio-wrapper-checked, .ant-checkbox-wrapper-checked, .mat-mdc-radio-checked, .mat-radio-checked, .mat-mdc-checkbox-checked');
  }
  function clickCtrl(c) {
    try { c.scrollIntoView({ block: 'nearest' }); } catch (_) {}
    if (c.tagName === 'INPUT') { c.click(); return; }
    let target = c;
    if (c.tagName !== 'INPUT' && !c.matches(CTRL)) {
      // ô vẽ bằng biểu tượng: bấm vào đúng điểm giữa (phần tử thật nhận sự kiện)
      const r = c.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      if (hit && (c.contains(hit) || hit.contains(c))) target = hit;
      const inp = c.querySelector('input'); if (inp) { inp.click(); return; }
    }
    const r = target.getBoundingClientRect();
    const o = { bubbles: true, cancelable: true, view: window, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, button: 0 };
    try { target.dispatchEvent(new PointerEvent('pointerdown', o)); } catch (_) {}
    target.dispatchEvent(new MouseEvent('mousedown', o));
    try { target.dispatchEvent(new PointerEvent('pointerup', o)); } catch (_) {}
    target.dispatchEvent(new MouseEvent('mouseup', o));
    target.dispatchEvent(new MouseEvent('click', o));
  }

  // Chữ của dòng: bỏ ô chọn và chữ của biểu tượng (expand_more, chevron_right…)
  function labelOf(row) {
    const clone = row.cloneNode(true);
    clone.querySelectorAll(CTRL + ', mat-icon, .material-icons, .material-symbols-outlined, i[class*="icon"], .mat-icon, button svg').forEach((x) => x.remove());
    return (clone.textContent || '').replace(/\s+/g, ' ').trim();
  }

  // Đọc tất cả các dòng trong bảng chuyển văn bản
  function readRows(root = document) {
    const cols = headerCols(root);
    if (!cols) return null;
    // khối bảng: phần tử cha của tiêu đề "Chủ trì" có chứa nhiều ô chọn
    let box = cols.chuTri.el.parentElement;
    for (let k = 0; k < 10 && box && controls(box).length < 3; k++) box = box.parentElement;
    if (!box || controls(box).length < 3) return geoRows(cols);
    const ctrls = controls(box);
    const rows = [];
    const seen = new Set();
    for (const c of ctrls) {
      // dòng = phần tử cha nhỏ nhất chứa ≥ 2 ô chọn
      let row = c.parentElement;
      for (let k = 0; k < 8 && row; k++, row = row.parentElement) if (controls(row).length >= 2) break;
      if (!row) continue;
      // tên lãnh đạo có thể nằm ở thẻ bên cạnh khối ô chọn (D-Office: <p>Tên</p><div>ô chọn</div>)
      // → đi lên tiếp tới khi có chữ, miễn là không gộp sang dòng khác
      const n0 = controls(row).length;
      for (let k = 0; k < 5 && !labelOf(row) && row.parentElement && controls(row.parentElement).length === n0; k++) row = row.parentElement;
      if (seen.has(row)) continue;
      seen.add(row);
      const cs = controls(row);
      const label = labelOf(row);
      const slot = {};
      for (const x of cs) {
        const r = x.getBoundingClientRect(); const cx = r.left + r.width / 2;
        let best = null, bd = 1e9;
        for (const [k, v] of Object.entries(cols)) { if (!v || !v.x) continue; const d = Math.abs(v.x - cx); if (d < bd) { bd = d; best = k; } }
        if (best && bd < 60 && !slot[best]) slot[best] = x;
      }
      if (!label || !slot.chuTri && !slot.phoiHop) continue;
      const r = row.getBoundingClientRect();
      rows.push({ label, el: row, slot, top: r.top, ...roleOf(label) });
    }
    rows.sort((a, b) => a.top - b.top);
    return rows;
  }

  // ---- Cách 2: theo VỊ TRÍ — mọi phần tử nhỏ nằm thẳng cột dưới tiêu đề Chủ trì / Phối hợp / Xem để biết
  // (dùng khi D-Office vẽ ô chọn bằng biểu tượng, không phải ô chọn chuẩn)
  function isOn(e) {
    if (e.getAttribute('aria-checked') === 'true' || e.getAttribute('aria-selected') === 'true') return true;
    const inp = e.matches('input') ? e : e.querySelector('input[type=radio], input[type=checkbox]');
    if (inp) return !!inp.checked;
    const all = [e, ...e.querySelectorAll('*')];
    for (const x of all) {
      const cls = String((x.className && x.className.baseVal != null) ? x.className.baseVal : x.className || '');
      if (/(^|[\s_-])(checked|is-checked|active|selected|sel|on|tick|chosen)([\s_-]|$)/i.test(cls) && !/unchecked|inactive/i.test(cls)) return true;
      const t = (x.childElementCount === 0 ? (x.textContent || '') : '').trim();
      if (/^(radio_button_checked|check_box|check|done|task_alt)$/.test(t)) return true;
      if (/fa-(dot-circle|check-square|check-circle|square-check|circle-dot)/.test(cls)) return true;
    }
    return false;
  }
  function geoRows(cols) {
    cols = { ...cols };
    const xs = Object.entries(cols).filter(([, v]) => v && v.x);
    const hb = cols.chuTri.y;
    const minX = Math.min(...xs.map(([, v]) => v.x));
    let box = cols.chuTri.el.parentElement;
    for (let k = 0; k < 12 && box && box.getBoundingClientRect().height < 160; k++) box = box.parentElement;
    if (!box) return null;
    // phần tử ô chọn: nhỏ, nằm dưới tiêu đề, tâm ngang trùng cột
    let cands = Array.from(box.querySelectorAll('*')).filter((e) => {
      if (!shown(e)) return false;
      const r = e.getBoundingClientRect();
      if (r.top < hb - 2 || r.width < 8 || r.height < 8 || r.width > 64 || r.height > 64) return false;
      const t = (e.innerText || '').trim();
      if (t.length > 3 && !/^(radio_button|check_box|check|done|circle)/.test(t)) return false;
      const cx = r.left + r.width / 2;
      return cx > minX - 120; // vùng bên phải, quanh các cột
    });
    cands = cands.filter((c) => !cands.some((o) => o !== c && o.contains(c))); // giữ phần tử ngoài cùng
    // Xác định cột theo các cụm ô thẳng hàng dọc (tiêu đề và thân bảng có thể lệch nhau)
    const clusters = [];
    for (const c of cands) {
      const r = c.getBoundingClientRect(); const cx = r.left + r.width / 2;
      const cl = clusters.find((k) => Math.abs(k.x - cx) < 12);
      if (cl) { cl.items.push(c); cl.x = (cl.x * (cl.items.length - 1) + cx) / cl.items.length; } else clusters.push({ x: cx, items: [c] });
    }
    const good = clusters.filter((k) => k.items.length >= 2).sort((a, b) => a.x - b.x);
    if (good.length >= xs.length) {
      // ghép cột theo thứ tự trái → phải với tiêu đề (lấy các cụm ngoài cùng bên phải)
      const use = good.slice(good.length - xs.length);
      const ordered = xs.slice().sort((a, b) => a[1].x - b[1].x);
      ordered.forEach(([k], i) => { cols[k] = { ...cols[k], x: use[i].x }; });
      xs.splice(0, xs.length, ...Object.entries(cols).filter(([, v]) => v && v.x));
      cands = use.flatMap((k) => k.items);
    } else {
      cands = cands.filter((c) => { const r = c.getBoundingClientRect(); const cx = r.left + r.width / 2; return xs.some(([, v]) => Math.abs(v.x - cx) < 30); });
    }
    // chữ (tên lãnh đạo) nằm bên trái cột Chủ trì
    const texts = [];
    const tw = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
    for (let n = tw.nextNode(); n; n = tw.nextNode()) {
      const v = n.textContent.replace(/\s+/g, ' ').trim();
      if (!v) continue;
      const rg = document.createRange(); rg.selectNodeContents(n);
      for (const r of rg.getClientRects()) if (r.width && r.top >= hb - 2 && r.right < cols.chuTri.x - 18) texts.push({ v, y: r.top + r.height / 2, x: r.left, r });
    }
    // gom theo dòng
    const rows = [];
    for (const c of cands) {
      const r = c.getBoundingClientRect(); const cy = r.top + r.height / 2, cx = r.left + r.width / 2;
      let row = rows.find((x) => Math.abs(x.cy - cy) < 10);
      if (!row) { row = { cy, slot: {}, els: [] }; rows.push(row); }
      let best = null, bd = 1e9;
      for (const [k, v] of xs) { const d = Math.abs(v.x - cx); if (d < bd) { bd = d; best = k; } }
      if (best && !row.slot[best]) row.slot[best] = c;
      row.els.push(c);
    }
    const out = [];
    for (const row of rows) {
      if (!row.slot.chuTri && !row.slot.phoiHop) continue;
      // tên có thể xuống 2 dòng: lấy chữ trong khoảng ±22px quanh tâm dòng
      const parts = texts.filter((t) => Math.abs(t.y - row.cy) < 22).sort((a, b) => a.y - b.y || a.x - b.x);
      const label = [...new Set(parts.map((p) => p.v))].join(' ').replace(/\s+/g, ' ').trim();
      if (!label) continue;
      // phần tử dòng: cha chung của các ô chọn
      let el = row.els[0];
      while (el && el.parentElement && !row.els.every((x) => el.contains(x))) el = el.parentElement;
      out.push({ label, el: el || row.els[0], slot: row.slot, top: row.cy, geo: true, ...roleOf(label) });
    }
    out.sort((a, b) => a.top - b.top);
    return out;
  }

  const GROUP = /^(khoi|phong|ban|doi|xi nghiep|trung tam|dien luc|van phong|to |cong ty|chi nhanh|cac |don vi)/;
  // Lãnh đạo: các dòng thuộc nhóm "Khối lãnh đạo" (hoặc dòng có chức danh lãnh đạo)
  function readLeaders(root = document) {
    const rows = readRows(root);
    if (!rows) return null;
    let leaders = [];
    const gi = rows.findIndex((r) => norm(r.label).startsWith('khoi lanh dao') || norm(r.label) === 'lanh dao' || norm(r.label).startsWith('ban giam doc') || norm(r.label).startsWith('ban lanh dao'));
    if (gi >= 0) {
      for (let i = gi + 1; i < rows.length; i++) {
        const n = norm(rows[i].label);
        if (!rows[i].code && GROUP.test(n)) break;
        leaders.push(rows[i]);
      }
    }
    if (!leaders.length) leaders = rows.filter((r) => ['head', 'deputy', 'chair', 'deputy_chair', 'party', 'party_deputy', 'board'].includes(r.code));
    return leaders.map((r) => ({
      name: r.label, roleName: r.roleName, code: r.code, abbr: r.abbr || '', inCharge: !!r.inCharge,
      chuTri: !!(r.slot.chuTri && isChecked(r.slot.chuTri)),
      phoiHop: !!(r.slot.phoiHop && isChecked(r.slot.phoiHop)),
      xem: !!(r.slot.xem && isChecked(r.slot.xem)),
      _row: r,
    }));
  }

  // Dòng tổ chức Đảng / Công đoàn trong nhóm Phòng ban (VD "Chi bộ Điện lực Cam Lâm", "Công đoàn Điện lực Cam Lâm")
  const ORG_RE = /^(chi bo|dang bo|dang uy|cong doan)\b/;
  // tên dòng bỏ ký hiệu / chữ của biểu tượng ở đầu ("› Khối Phòng ban", "expand_more Khối Phòng ban")
  const bare = (s) => norm(s).replace(/^((expand_(more|less)|chevron_(right|left)|keyboard_arrow_(down|right|up)|arrow_(right|drop_down|drop_up)|add|remove)\s+)+/, '').replace(/^[^a-z0-9]+/, '');
  function orgRows(root = document) {
    return (readRows(root) || []).filter((r) => ORG_RE.test(bare(r.label)) && (r.slot.chuTri || r.slot.phoiHop || r.slot.xem));
  }
  // Tìm dòng Chi bộ / Công đoàn kể cả khi chưa hiện trên trang:
  // (1) dòng đang hiển thị → (2) cuộn dần khung danh sách xuống (danh sách chỉ vẽ dòng đang nhìn thấy)
  // → (3) mở nhóm Phòng ban đang thu gọn rồi tìm lại. Chỉ cuộn / mở nhóm trên form — không gửi dữ liệu đi đâu.
  const ORG_KIND_RE = { dang: /^(chi bo|dang bo|dang uy)\b/, congdoan: /^cong doan\b/ };
  // Phòng/ban ở Công ty (văn bản kính gửi đích danh phòng) — cùng id với PHONG_BAN trong lib/linhvuc.js.
  // Khớp TRỌN tên dòng: "Phòng Kỹ thuật" không được nhầm sang dòng khác có chứa chữ đó
  const DEPT_ROW = {
    cong_doan: /^cong doan cong ty$/, dieu_do: /^phong dieu do$/, to_chuc: /^phong to chuc (va )?nhan su$/,
    kinh_doanh: /^phong kinh doanh$/, tai_chinh: /^phong tai chinh (va )?ke toan$/,
    cntt: /^phong vien thong (va )?cong nghe thong tin$/, ky_thuat: /^phong ky thuat$/, an_toan: /^phong an toan$/,
    van_phong: /^(phong )?van phong$/, ke_hoach: /^phong ke hoach$/, dau_tu: /^phong quan ly dau tu$/,
    phap_che: /^phong phap che$/, qlda: /^ban quan ly (cac )?du an$/,
  };
  const deptName = (s) => { const n = bare(s).replace(/[^a-z0-9]+/g, ' ').trim(); return n === 'cong doan cong ty' ? n : n.replace(/ cong ty$/, ''); };
  function scrollerOf(el) {
    for (let e = el && el.parentElement; e && e !== document.documentElement; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (/(auto|scroll|overlay)/.test(cs.overflowY) && e.scrollHeight > e.clientHeight + 10) return e;
    }
    return null;
  }
  // Các phần tử có thể là nút sổ nhóm (theo thứ tự thử): aria-expanded, biểu tượng (chữ/ký hiệu/hình vẽ),
  // lớp CSS dạng expand/arrow/chevron/caret/icon… — KHÔNG gồm ô chọn và nhãn bao ô chọn
  function toggleCands(row) {
    const ok = (x) => x && shown(x) && !x.closest(CTRL) && !(x.closest('label') && x.closest('label').querySelector(CTRL));
    const els = [row.el, ...row.el.querySelectorAll('*')].filter(ok);
    const cls = (x) => String((x.className && x.className.baseVal != null) ? x.className.baseVal : x.className || '');
    const out = [];
    const add = (x) => { if (x && !out.includes(x)) out.push(x); };
    els.filter((x) => x.getAttribute && x.getAttribute('aria-expanded') != null).forEach(add);
    els.filter((x) => x.childElementCount === 0 && /^(›|‹|>|\+|▸|▶|▾|▼|⌄|˅|v|chevron_right|chevron_left|keyboard_arrow_(right|down|up)|arrow_(right|drop_down|drop_up)|expand_(more|less)|add)$/.test((x.textContent || '').trim())).forEach(add);
    els.filter((x) => x.tagName && x.tagName.toLowerCase() === 'svg').forEach((x) => add(x.closest('button, [role="button"], span, i') && row.el.contains(x.closest('button, [role="button"], span, i')) ? x.closest('button, [role="button"], span, i') : x));
    els.filter((x) => /(expand|toggle|arrow|chevron|caret|collapse|tree-toggle|node-toggle|icon|anticon|mat-icon|fa-|bi-|down|right)/i.test(cls(x))).forEach(add);
    // cuối cùng: chữ tên nhóm (nhiều bảng cây bấm vào tên nhóm để sổ ra)
    const tw = document.createTreeWalker(row.el, NodeFilter.SHOW_TEXT);
    for (let n = tw.nextNode(); n; n = tw.nextNode()) if (/phong ban|khoi/i.test(norm(n.textContent)) && ok(n.parentElement)) { add(n.parentElement); break; }
    return out;
  }
  // Mở nhóm "Khối phòng ban" (nếu đang thu gọn): bấm thử từng nút sổ, kiểm tra số dòng tăng lên
  async function expandOrgGroup(root = document) {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const rs = readRows(root) || [];
    for (let i = 0; i < rs.length; i++) {
      if (!/^(khoi )?(phong ban|cac phong|to chuc doan the|doan the|cac to)\b/.test(bare(rs[i].label))) continue;
      const next = rs[i + 1];
      // nhóm là dòng cuối ĐANG VẼ nhưng danh sách còn cuộn được: chưa biết đang mở hay thu gọn → cuộn tiếp, không bấm
      // (bấm nhầm sẽ thu gọn nhóm đang mở)
      const sc = next ? null : scrollerOf(rs[i].el);
      if (sc && sc.scrollTop + sc.clientHeight < sc.scrollHeight - 4) return false;
      if (next && !/^(khoi|phong ban|ban |cac |lanh dao)/.test(bare(next.label))) return true; // đang mở sẵn
      const groupRadio = rs[i].slot.chuTri;
      const radioWas = groupRadio ? isChecked(groupRadio) : false;
      const n0 = rs.length;
      for (const t of toggleCands(rs[i])) {
        clickCtrl(t);
        await sleep(450);
        const now = readRows(root) || [];
        if (now.length > n0) return true;
        // bấm nhầm làm chọn ô của cả khối → dừng, không bấm thêm
        if (groupRadio && !radioWas && isChecked(groupRadio)) return false;
      }
    }
    return false;
  }
  async function findOrg(kind, root = document) {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const re = ORG_KIND_RE[kind], dept = DEPT_ROW[kind];
    if (!re && !dept) return null;
    const pick = () => (dept ? (readRows(root) || []).find((r) => r.slot.chuTri && dept.test(deptName(r.label)))
      : orgRows(root).find((r) => re.test(bare(r.label))));
    let o = pick();
    if (o) return o;
    const scan = async () => {
      // tìm khung cuộn mỗi lần quét (sau khi mở nhóm, danh sách dài ra mới có khung cuộn)
      const rows = readRows(root) || [];
      const sc = rows.length ? scrollerOf(rows[rows.length - 1].el) : null;
      if (!sc) return null;
      const start = sc.scrollTop;
      for (let k = 0; k < 40; k++) {
        const before = sc.scrollTop;
        sc.scrollTop = before + Math.max(60, sc.clientHeight * 0.6);
        sc.dispatchEvent(new Event('scroll', { bubbles: true }));
        await sleep(250);
        let f = pick();
        if (!f && await expandOrgGroup(root)) f = pick(); // gặp nhóm Khối phòng ban đang thu gọn → sổ ra
        if (f) { try { f.el.scrollIntoView({ block: 'center' }); } catch (_) {} await sleep(150); return pick() || f; }
        if (sc.scrollTop === before) break; // đã tới cuối
      }
      sc.scrollTop = start;
      await sleep(250); // chờ vẽ lại các dòng lãnh đạo để chọn phương án thay thế
      return null;
    };
    // (1) sổ nhóm "Khối phòng ban" → (2) tìm dòng đang hiện → (3) cuộn danh sách, vừa cuộn vừa sổ nhóm nếu gặp
    if (await expandOrgGroup(root)) { await sleep(200); o = pick(); if (o) return o; }
    return await scan();
  }

  function selection(root = document) {
    const L = readLeaders(root);
    if (!L) return null;
    return {
      orgs: orgRows(root).map((r) => r.label),
      level: levelOf(L),
      leaders: L.map((l) => ({ name: l.name, roleName: l.roleName, code: l.code, abbr: l.abbr, inCharge: !!l.inCharge })),
      chuTri: (L.find((l) => l.chuTri) || {}).name || '',
      phoiHop: L.filter((l) => l.phoiHop).map((l) => l.name),
      xem: L.filter((l) => l.xem).map((l) => l.name),
    };
  }

  // Chọn theo kế hoạch { chuTri: tên, phoiHop: [tên], xem: [tên] } — KHÔNG bấm nút Chuyển
  async function apply(plan, root = document) {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    let L = readLeaders(root);
    if (!L || !L.length) return { ok: false, error: 'Không thấy danh sách lãnh đạo trên form' };
    const same = (a, b) => norm(a) === norm(b);
    const done = [];
    if (plan.chuTri) {
      const t = L.find((l) => same(l.name, plan.chuTri));
      if (t && t._row.slot.chuTri && !t.chuTri) { clickCtrl(t._row.slot.chuTri); await sleep(150); }
      if (t) done.push('Chủ trì: ' + t.name);
    }
    L = readLeaders(root);
    for (const [k, title] of [['phoiHop', 'Phối hợp'], ['xem', 'Xem để biết']]) {
      const want = (plan[k] || []).map(norm);
      for (const l of L) {
        const slot = l._row.slot[k];
        if (!slot) continue;
        const should = want.includes(norm(l.name)) && !same(l.name, plan.chuTri || '');
        if (should !== l[k]) { clickCtrl(slot); await sleep(120); }
        if (should) done.push(title + ': ' + l.name);
      }
    }
    // Phòng ban: { kind: 'dang' | 'congdoan' | id trong DEPT_ROW, col: 'chuTri' } — chỉ tích Chủ trì ở dòng đó
    let orgName = '', orgMissing = false;
    if (plan.org && plan.org.kind) {
      const o = await findOrg(plan.org.kind, root);
      const slot = o && o.slot[plan.org.col || 'chuTri'];
      if (slot) {
        if (!isChecked(slot)) { clickCtrl(slot); await sleep(150); }
        o.el.style.boxShadow = 'inset 4px 0 0 #00897b'; o.el.style.background = 'rgba(0,137,123,.08)';
        orgName = o.label;
        done.push('Chủ trì: ' + o.label);
      } else {
        // không có dòng phòng ban cần tìm → lãnh đạo thay thế làm Chủ trì
        orgMissing = true;
        const h = plan.fallbackChuTri && readLeaders(root).find((l) => same(l.name, plan.fallbackChuTri));
        if (h && h._row.slot.chuTri && !h.chuTri) { clickCtrl(h._row.slot.chuTri); await sleep(150); }
        if (h) done.push('Chủ trì: ' + h.name);
      }
    }
    // làm nổi bật các ô đã chọn
    for (const l of readLeaders(root)) {
      const on = l.chuTri || l.phoiHop || l.xem;
      l._row.el.style.boxShadow = on ? 'inset 4px 0 0 #00897b' : '';
      l._row.el.style.background = on ? 'rgba(0,137,123,.08)' : '';
    }
    return { ok: true, done, orgName, orgMissing, selection: selection(root) };
  }

  // Thông tin chẩn đoán: cấu trúc khối "Phòng ban thực hiện" (không gồm mật khẩu/cookie)
  function diagnose() {
    const out = { url: location.href.split('?')[0], frame: window === window.top ? 'top' : 'iframe', title: document.title };
    const hc = headerCols(document);
    out.header = hc ? Object.fromEntries(Object.entries(hc).map(([k, v]) => [k, v && { x: Math.round(v.x), y: Math.round(v.y), tag: v.el.tagName, cls: String(v.el.className || '').slice(0, 60) }])) : null;
    const texts = Array.from(document.querySelectorAll('body *')).filter((e) => e.childElementCount <= 2 && shown(e))
      .map((e) => norm(e.innerText || e.textContent)).filter((t) => /chu tri|phoi hop|xem de biet|khoi lanh dao|phong ban thuc hien/.test(t) && t.length < 40);
    out.texts = [...new Set(texts)].slice(0, 12);
    out.nInputs = document.querySelectorAll('input[type=radio], input[type=checkbox]').length;
    const start = hc ? hc.chuTri.el : Array.from(document.querySelectorAll('body *')).find((e) => e.childElementCount <= 2 && /^chu tri$/.test(norm(e.innerText || e.textContent)));
    if (start) {
      let box = start;
      for (let k = 0; k < 10 && box.parentElement; k++) { box = box.parentElement; if (box.getBoundingClientRect().height > 250 && /khoi lanh dao|tgd|tdl|ttt|txn/.test(norm(box.innerText))) break; }
      const ser = (e, d) => {
        if (d > 9) return '';
        const a = [e.tagName.toLowerCase()];
        const cls = String((e.className && e.className.baseVal != null) ? e.className.baseVal : e.className || '');
        if (cls) a.push('.' + cls.trim().split(/\s+/).slice(0, 4).join('.'));
        for (const at of ['role', 'type', 'aria-checked', 'aria-selected', 'checked', 'name']) if (e.hasAttribute && e.hasAttribute(at)) a.push(`[${at}=${e.getAttribute(at)}]`);
        if (e.tagName === 'INPUT') a.push(`{${e.checked ? 'ON' : 'off'}}`);
        const own = Array.from(e.childNodes).filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(' ').trim();
        let str = a.join('') + (own ? ` "${own.slice(0, 40)}"` : '');
        if (e.tagName === 'svg') return str;
        const kids = Array.from(e.children).map((c) => ser(c, d + 1)).filter(Boolean);
        return kids.length ? str + '(' + kids.join(',') + ')' : str;
      };
      out.html = ser(box, 0).slice(0, 9000);
    }
    return out;
  }

  self.KHPC_LEADERS = { levelOf, readLeaders, selection, apply, orgRows, findOrg, roleOf, headerCols, diagnose, _geo: geoRows, _rows: readRows };
})();
