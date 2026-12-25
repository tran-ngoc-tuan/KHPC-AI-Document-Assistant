// Nghiệp vụ AI CẤP SỐ (văn bản đi) — form "Chi tiết văn bản cấp số" trên D-Office
// Thứ tự trên form: Loại công tác (góc trên) → Sổ văn bản → Loại văn bản (danh sách đổi theo sổ)
// → D-Office tự sinh Số đi, Số ký hiệu → văn thư kiểm tra, tự bấm "Cấp số".
// Extension KHÔNG BAO GIỜ tự bấm Cấp số (số đã cấp không lấy lại được).

import { norm, kyHieuKind } from './analyze.js';

export const CAPSO_KEY = 'khpc_capso';

// ---- Danh mục trên D-Office KHPC (theo ảnh chụp màn hình 08/12/2026) ----
export const CONGTAC = {
  chuyenmon: ['1.Công tác chuyên môn', 'Công tác chuyên môn'],
  dang: ['2.Công tác đảng', 'Công tác đảng'],
  congdoan: ['3.Công tác Công đoàn', 'Công tác Công đoàn'],
  congdoancq: ['5.Công đoàn Cơ quan', 'Công đoàn Cơ quan'],
  doan: ['6.Đoàn thanh niên', 'Đoàn thanh niên'],
};
export const CONGTAC_NAME = { chuyenmon: 'Công tác chuyên môn', dang: 'Công tác đảng', congdoan: 'Công tác Công đoàn', congdoancq: 'Công đoàn Cơ quan', doan: 'Đoàn thanh niên' };

// Sổ văn bản đi (công tác chuyên môn) theo mô tả nghiệp vụ của Phòng VTCNTT (08/12/2026).
// D-Office có 2 sổ gần trùng tên "Sổ Công văn đi HĐQT" và "Số công văn đi HĐQT" — extension khớp đúng
// từng chữ (có dấu) trước, ưu tiên "Sổ Công văn đi HĐQT" (tên trong mô tả nghiệp vụ).
// Đơn vị trực thuộc (Điện lực, Xí nghiệp, Trung tâm): sổ và loại văn bản có thêm cụm từ "SSN".
export const SO = {
  congty: ['Sổ công văn đi Công ty'],
  quyetdinh: ['Sổ Quyết định Công ty'],
  hdqt: ['Sổ Công văn đi HĐQT', 'Số công văn đi HĐQT'],
  bks: ['Sổ Công văn đi BKS'],
};
export const SO_NAME = { congty: 'Công ty', quyetdinh: 'Quyết định Công ty', hdqt: 'HĐQT', bks: 'Ban kiểm soát', ssn: 'Đơn vị trực thuộc (SSN)' };

// Loại văn bản: [mã, nhận dạng tiêu đề (không dấu), chữ viết tắt trong ký hiệu (NĐ 30/2020), tên trên D-Office]
export const TYPES = [
  ['quyetdinh', /^quyet dinh\b/, ['QĐ', 'QD'], 'Quyết định'],
  ['nghiquyet', /^nghi quyet\b/, ['NQ'], 'Nghị quyết'],
  ['thongbao', /^thong bao\b/, ['TB'], 'Thông báo'],
  ['totrinh', /^to trinh\b/, ['TTr'], 'Tờ trình'],
  ['kehoach', /^ke hoach\b/, ['KH'], 'Kế hoạch'],
  ['baocao', /^bao cao\b/, ['BC'], 'Báo cáo'],
  ['giaymoi', /^giay moi\b/, ['GM'], 'Giấy Mời công tác chuyên môn'],
  ['huongdan', /^huong dan\b/, ['HD'], 'Hướng dẫn'],
  ['quyche', /^quy che\b/, ['QC'], 'Quy chế'],
  ['quydinh', /^quy dinh\b/, ['QyĐ', 'QYĐ'], 'Quy định'],
  ['chuongtrinh', /^chuong trinh\b/, ['CTr'], 'Chương trình'],
  ['giayuyquyen', /^giay (uy|uy) quyen\b/, ['GUQ'], 'Giấy ủy quyền'],
  ['congdien', /^cong dien\b/, ['CĐ'], 'Công điện'],
  ['bienban', /^(bien ban|ban cam ket)\b/, ['BB'], 'Biên bản'],
  ['congvan', null, [], 'Công Văn'],
];
const typeOf = (k) => TYPES.find((t) => t[0] === k) || TYPES[TYPES.length - 1];
// Loại văn bản BKS có trên D-Office
const BKS_TYPES = { congvan: 'Công văn BKS', totrinh: 'Tờ trình BKS', chuongtrinh: 'Chương trình BKS', kehoach: 'Kế hoạch BKS', baocao: 'Báo cáo BKS' };

const lines = (t) => String(t || '').split('\n').map((l) => l.trim()).filter(Boolean);

// Ký hiệu trên văn bản: "Số: 123/TB-KHPC" hoặc chưa có số "Số:     /TB-KHPC"
export function pdfKyHieu(text) {
  const head = lines(text).slice(0, 25).join('\n');
  const m = head.match(/S[ốỐo]\s*(?:hiệu)?\s*[:.]?\s*([0-9]*)\s*[ .…_]*\/\s*([\p{L}0-9][\p{L}0-9\-–.&\/]*)/u);
  return m ? { so: m[1] || '', kh: m[2].replace(/–/g, '-').replace(/[.\-]+$/, '') } : null;
}

// Mã loại văn bản theo chữ viết tắt (TB, QĐ…)
function typeByAbbr(abbr) {
  if (!abbr) return '';
  const a = norm(abbr).replace(/[^a-z]/g, '');
  const all = TYPES.flatMap((t) => t[2].map((x) => [norm(x).replace(/[^a-z]/g, ''), t[0]])).sort((x, y) => y[0].length - x[0].length);
  const hit = all.find(([x]) => a === x);
  return hit ? hit[1] : '';
}
function typeByAbbrPrefix(token) {
  const a = norm(token).replace(/[^a-z]/g, '');
  const all = TYPES.flatMap((t) => t[2].map((x) => [norm(x).replace(/[^a-z]/g, ''), t[0]])).sort((x, y) => y[0].length - x[0].length);
  const hit = all.find(([x]) => a.startsWith(x));
  return hit ? hit[1] : '';
}

// Xác định loại văn bản: (1) tên loại trên văn bản (THÔNG BÁO, QUYẾT ĐỊNH…) → (2) ký hiệu "/TB-KHPC"
// → (3) tên file (KHPC-TBKL-…) → (4) loại người soạn đã chọn trên D-Office → (5) Công văn (có V/v)
export function detectType({ fields = {}, text = '', state = {} }) {
  const cands = [fields.loai_van_ban, fields._title].filter(Boolean).map(norm);
  for (const c of cands) for (const t of TYPES) if (t[1] && t[1].test(c)) return { key: t[0], from: 'tiêu đề văn bản' };
  // tên loại IN HOA ở phần đầu văn bản (sau dòng "Số:"), chịu được khoảng trắng thừa / chữ cách
  const ls0 = lines(text).slice(0, 40);
  const soI0 = ls0.findIndex((l) => /^S[ốỐo]\s*(hiệu)?\s*[:.]/iu.test(l));
  for (const l of ls0.slice(Math.max(0, soI0 + 1))) {
    if (!(l === l.toUpperCase() && /\p{Lu}{2,}/u.test(l))) continue;
    const n = norm(l).replace(/[:.]/g, ' ').replace(/\s+/g, ' ').trim();
    const n2 = n.replace(/\b(\p{L}) (?=\p{L}\b)/gu, '$1'); // "q u y e t" → "quyet"
    for (const t of TYPES) if (t[1] && (t[1].test(n) || t[1].test(n2))) return { key: t[0], from: 'tiêu đề văn bản' };
  }
  const kh = pdfKyHieu(text);
  if (kh) {
    const first = kh.kh.split('-')[0];
    const k = typeByAbbr(first);
    if (k) return { key: k, from: 'ký hiệu trên văn bản' };
  }
  for (const f of state.files || []) {
    const m = String(f.name || '').match(/KHPC[-_ ]+([A-Za-zĐđ]+)/u) || String(f.name || '').match(/(?:^|[\s\/_-])([A-ZĐ][A-Za-zĐđ]{1,3})-KHPC/u);
    const k = m && typeByAbbrPrefix(m[1]);
    if (k) return { key: k, from: 'tên file' };
  }
  if (state.loai) {
    const n = norm(state.loai).replace(/\b(hdqt|bks)\b/g, '').trim();
    for (const t of TYPES) if (t[1] && t[1].test(n)) return { key: t[0], from: 'loại người soạn đã chọn' };
    if (/^cong van/.test(n)) return { key: 'congvan', from: 'loại người soạn đã chọn' };
  }
  return { key: 'congvan', from: /(^|\n)\s*(V\/v|Về việc)\s/u.test(text) ? 'có dòng V/v' : 'mặc định' };
}

// ===== Nhận diện ĐƠN VỊ BAN HÀNH (bản 1.9.3) =====
// Chỉ dựa vào: (1) KHỐI CHỮ KÝ (người ký), (2) TÊN ĐƠN VỊ góc trên trái / Quốc hiệu–tiêu ngữ, (3) KÝ HIỆU văn bản.
// KHÔNG dò trong phần nội dung (tránh nhầm "đang bổ sung" → Đảng bộ, "Kính gửi: Hội đồng quản trị" → HĐQT).
const isUp = (l) => l.length >= 2 && l === l.toUpperCase() && /\p{Lu}{2,}/u.test(l);
const clean = (s) => norm(s).replace(/[.,;:()\/]/g, ' ').replace(/\s+/g, ' ').trim();

// Phần đầu văn bản: các dòng trước dòng "Số:" (tên đơn vị, Quốc hiệu/tiêu ngữ)
function headerText(ls) {
  const soI = ls.slice(0, 20).findIndex((l) => /^S[ốỐo]\s*(hiệu)?\s*[:.]/iu.test(l));
  return clean((soI > 0 ? ls.slice(0, soI) : ls.slice(0, 6)).join(' '));
}
// Khối chữ ký: các dòng IN HOA quanh "Nơi nhận" (bỏ các dòng nơi nhận "- …")
export function signBlock(text) {
  const ls = lines(text);
  let noi = -1; ls.forEach((l, i) => { if (/^Nơi nhận/u.test(l)) noi = i; });
  const soI = ls.slice(0, 20).findIndex((l) => /^S[ốỐo]\s*(hiệu)?\s*[:.]/iu.test(l));
  const win = noi >= 0 ? ls.slice(Math.max(0, noi - 8, soI + 1), noi + 25) : ls.slice(-30);
  return win.filter((l) => isUp(l) && !/^[-+•–]/.test(l) && !/^NƠI NHẬN/u.test(l)).map(clean).join(' | ');
}
// Dòng thẩm quyền ngay dưới tên loại (VD dưới "QUYẾT ĐỊNH": "TỔNG GIÁM ĐỐC CÔNG TY CỔ PHẦN ĐIỆN LỰC KHÁNH HÒA")
function authorityText(ls) {
  const ti = ls.slice(0, 40).findIndex((l) => /^(QUYẾT ĐỊNH|NGHỊ QUYẾT)\b/u.test(l));
  if (ti < 0) return '';
  return clean(ls.slice(ti + 1, ti + 7).filter(isUp).join(' '));
}

export function classifyIssuer({ text = '', state = {}, typeKey = '' }) {
  const ls = lines(text);
  const header = headerText(ls);
  const sig = signBlock(text);
  const auth = authorityText(ls);
  const kh = clean(((pdfKyHieu(text) || {}).kh || '').replace(/[-\/]/g, ' '));
  const r = { ct: 'chuyenmon', org: '', unit: false, why: '', who: '' };

  // (1) Người ký
  let who = '';
  // HĐQT: "TM. HỘI ĐỒNG QUẢN TRỊ / CHỦ TỊCH" hoặc "TM. NHÓM NGƯỜI ĐẠI DIỆN VỐN CỦA EVNCPC / NGƯỜI ĐẠI DIỆN PHỤ TRÁCH CHUNG"
  if (/tm hoi dong quan tri|nhom nguoi dai dien von|nguoi dai dien phu trach chung|chu tich hoi dong quan tri|chu tich hdqt/.test(sig)) who = 'hdqt';
  else if (/tong giam doc/.test(sig)) who = 'congty';
  else if (/hoi dong quan tri|\bhdqt\b/.test(sig)) who = 'hdqt';
  else if (/ban kiem soat|\bbks\b/.test(sig)) who = 'bks';
  else if (/cong doan/.test(sig)) who = /cong doan co quan/.test(sig) ? 'congdoancq' : 'congdoan';
  else if (/doan thanh nien|doan tncs|ban chap hanh doan|bi thu doan/.test(sig)) who = 'doan';
  else if (/dang uy|dang bo|ban thuong vu|chi bo|\bbi thu\b/.test(sig)) who = 'dang';
  else if (/\bgiam doc\b/.test(sig)) who = 'giamdoc';
  // (2) Tên đơn vị góc trên trái / tiêu ngữ
  let hdr = '';
  if (/dang cong san viet nam|\bdang bo\b|\bdang uy\b/.test(header)) hdr = 'dang';
  else if (/cong doan/.test(header)) hdr = /cong doan co quan/.test(header) ? 'congdoancq' : 'congdoan';
  else if (/doan tncs|doan thanh nien/.test(header)) hdr = 'doan';
  else if (/hoi dong quan tri|nhom nguoi dai dien von/.test(header)) hdr = 'hdqt';
  else if (/ban kiem soat/.test(header)) hdr = 'bks';
  // (3) Ký hiệu: …/ĐU, …-HĐQT, …-BKS
  let khg = '';
  const khk = kyHieuKind((pdfKyHieu(text) || {}).kh ? '/' + (pdfKyHieu(text) || {}).kh : '');
  if (khk === 'congdoan') khg = 'congdoan';
  else if (/\bdu\b/.test(kh)) khg = 'dang';
  else if (/\bhdqt\b/.test(kh)) khg = 'hdqt';
  else if (/\bbks\b/.test(kh)) khg = 'bks';

  r.who = who;
  const GROUPS = ['dang', 'congdoan', 'congdoancq', 'doan'];
  const NAME = { hdqt: 'Hội đồng quản trị', bks: 'Ban kiểm soát', dang: 'Đảng ủy', congdoan: 'Công đoàn', congdoancq: 'Công đoàn cơ quan', doan: 'Đoàn thanh niên' };
  if (who === 'congty') {
    // Tổng giám đốc (hoặc KT./TL./Q. Tổng giám đốc) ký → văn bản CÔNG TY, công tác chuyên môn
    r.why = 'người ký: Tổng giám đốc → văn bản Công ty';
    return r;
  }
  const g = GROUPS.includes(hdr) ? hdr : GROUPS.includes(who) ? who : (khg === 'dang' || khg === 'congdoan') ? khg : '';
  if (g) { r.ct = g; r.why = (GROUPS.includes(hdr) ? 'tên đơn vị ở đầu văn bản' : GROUPS.includes(who) ? 'người ký' : 'ký hiệu văn bản') + ': ' + NAME[g]; return r; }

  if (who === 'hdqt' || who === 'bks') { r.org = who; r.why = 'người ký: ' + (who === 'hdqt' && /nguoi dai dien/.test(sig) ? 'Nhóm Người đại diện vốn của EVNCPC (HĐQT)' : NAME[who]); return r; }
  r.unit = detectUnit(text);
  if (r.unit) { r.why = 'tên đơn vị trực thuộc ở đầu văn bản'; return r; }

  if (false) {}
  else if (hdr === 'hdqt' || hdr === 'bks') { r.org = hdr; r.why = 'tên đơn vị ở đầu văn bản: ' + NAME[hdr]; }
  else if (khg === 'hdqt' || khg === 'bks') { r.org = khg; r.why = 'ký hiệu văn bản: ' + NAME[khg]; }
  else if ((typeKey === 'quyetdinh' || typeKey === 'nghiquyet') && new RegExp('hoi dong quan tri ' + KHPC_RE).test(auth)) { r.org = 'hdqt'; r.why = 'thẩm quyền ban hành: Hội đồng quản trị'; }
  else if (typeKey === 'congvan' && /\bchu tich\b/.test(sig) && /kinh gui ong tong giam doc cong ty/.test(clean(ls.slice(0, 40).join(' ')))) {
    // HĐQT gửi Tổng giám đốc: CÔNG VĂN, "Kính gửi: Ông Tổng giám đốc Công ty", Chủ tịch ký
    // (Tờ trình / văn bản của các phòng gửi Tổng giám đốc KHÔNG thuộc sổ HĐQT)
    r.org = 'hdqt'; r.why = 'công văn "Kính gửi: Ông Tổng giám đốc Công ty" do Chủ tịch ký';
  }
  else r.why = who === 'giamdoc' ? 'người ký: Giám đốc' : 'văn bản Công ty (mặc định)';
  return r;
}

const ONLY = '__ONLY__'; // danh sách chỉ có 1 lựa chọn → chọn luôn
// chọn lựa chọn gần giống nhất có chứa cụm từ bắt buộc (VD "SSN"): '__BEST__:<tên gốc>|<từ bắt buộc>'
const best = (base, must = 'ssn') => `__BEST__:${base}|${must}`;
const KHPC_RE = 'cong ty (co phan|cp) dien luc khanh hoa';

// Các dòng chữ IN HOA ở phần đầu văn bản (tên loại, thẩm quyền ban hành), nối liền, không dấu
function upperText(text) {
  return norm(lines(text).slice(0, 60).filter((l) => l.length >= 3 && l === l.toUpperCase() && /\p{Lu}{2,}/u.test(l)).join(' '))
    .replace(/[.,;:]/g, ' ').replace(/\s+/g, ' ');
}

// Văn bản của đơn vị trực thuộc (Điện lực …, Xí nghiệp …, Trung tâm …): dòng tên đơn vị ở góc trên trái
export function detectUnit(text) {
  const ls = lines(text);
  const soI = ls.slice(0, 15).findIndex((l) => /^S[ốỐo]\s*(hiệu)?\s*[:.]/iu.test(l));
  const head = soI > 0 ? ls.slice(0, soI) : ls.slice(0, 6);
  // tên đơn vị trực thuộc nằm SAU dòng tên Công ty ("ĐIỆN LỰC KHÁNH HÒA"); bỏ tên cấp trên
  // ("TỔNG CÔNG TY / ĐIỆN LỰC MIỀN TRUNG") đứng phía trên tên Công ty
  const ci = head.findIndex((l) => /(^|\s)dien luc khanh hoa$/.test(norm(l).replace(/[.,]/g, '').trim()));
  return head.some((l, i) => {
    const n = norm(l).replace(/[.,]/g, '').trim();
    if (l !== l.toUpperCase() || !/^(dien luc|xi nghiep|trung tam)\b/.test(n)) return false;
    if (/^dien luc (khanh hoa|mien trung|mien nam|mien bac|viet nam)$/.test(n)) return false;
    if (i > 0 && /^tong cong ty$/.test(norm(head[i - 1]).trim())) return false;
    return ci < 0 || i > ci;
  });
}

// Lập phương án chọn
export function planCapSo({ fields = {}, text = '', state = {}, learned = {} }) {
  const ty = detectType({ fields, text, state });
  const t = typeOf(ty.key);
  const iss = classifyIssuer({ text, state, typeKey: ty.key });
  const { unit, org, ct } = iss;
  const base = t[3] === 'Công Văn' ? 'Công văn' : t[3];
  // Quyết định do Tổng giám đốc ban hành ("TỔNG GIÁM ĐỐC CÔNG TY CỔ PHẦN ĐIỆN LỰC KHÁNH HÒA") → Sổ Quyết định Công ty
  // Quyết định do Tổng giám đốc ký (kể cả KT./TL./Q. Tổng giám đốc), hoặc có dòng thẩm quyền
  // "TỔNG GIÁM ĐỐC CÔNG TY CỔ PHẦN ĐIỆN LỰC KHÁNH HÒA" → Sổ Quyết định Công ty / Quyết định
  // (không đọc được người ký: Quyết định mang tên Công ty, không phải HĐQT/BKS/Đảng/Đoàn thể/đơn vị → cũng là của TGĐ)
  const tgdQD = ty.key === 'quyetdinh' && (iss.who === 'congty'
    || new RegExp('(^| )tong giam doc ' + KHPC_RE).test(authorityText(lines(text)))
    || (!iss.who && !org && !unit && ct === 'chuyenmon'));
  let so, loai, soKey = '';
  if (ct === 'chuyenmon') {
    if (org === 'hdqt') {
      soKey = 'hdqt'; so = [...SO.hdqt];
      loai = [ty.key === 'quyetdinh' ? 'Quyết định HĐQT' : ty.key === 'nghiquyet' ? 'Nghị quyết HĐQT' : 'Công văn HĐQT', 'Công văn HĐQT'];
    } else if (org === 'bks') {
      soKey = 'bks'; so = [...SO.bks];
      loai = [BKS_TYPES[ty.key] || t[3], t[3], 'Công văn BKS'];
    } else if (tgdQD && !unit) {
      soKey = 'quyetdinh'; so = [...SO.quyetdinh]; loai = ['Quyết định'];
    } else {
      // văn bản thường của Công ty (kể cả Quyết định không do TGĐ ban hành) → Sổ công văn đi Công ty
      soKey = 'congty'; so = [...SO.congty]; loai = [t[3]];
      if (ty.key === 'giaymoi') loai.push('Giấy mời');
    }
    if (unit) {
      // đơn vị trực thuộc: sổ / loại văn bản có thêm "SSN"
      soKey = 'ssn';
      so = ['Sổ công văn đi SSN', 'Sổ công văn đi Công ty SSN', best('Sổ công văn đi'), best('Sổ công văn đi Công ty'), ...so];
      loai = [`${base} SSN`, `${t[3]} SSN`, best(t[3]), best(base), ...(ty.key === 'giaymoi' ? ['Giấy mời SSN', best('Giấy mời')] : []), ...loai];
    } else {
      // phòng khi tài khoản là của đơn vị nhưng văn bản không ghi tên đơn vị
      so.push(best(so[0]), best('Sổ công văn đi'));
      loai.push(best(t[3]), best(base));
    }
  } else {
    // Đảng / Công đoàn / Đoàn thanh niên: chưa có ảnh danh sách sổ — chọn theo từ khóa, hoặc sổ duy nhất
    const kw = { dang: ['Sổ công văn đi Đảng ủy', 'Sổ văn bản đi Đảng ủy', 'Công văn đi Đảng ủy', 'Đảng ủy', 'Đảng'],
      congdoan: ['Sổ công văn đi Công đoàn', 'Sổ văn bản đi Công đoàn', 'Công văn đi Công đoàn', 'Công đoàn'],
      congdoancq: ['Sổ công văn đi Công đoàn cơ quan', 'Công đoàn cơ quan', 'Công đoàn'],
      doan: ['Sổ công văn đi Đoàn thanh niên', 'Đoàn thanh niên', 'Đoàn TN', 'Đoàn'] }[ct];
    so = [...kw, ONLY];
    const suf = { dang: ['ĐU', 'Đảng ủy'], congdoan: ['CĐ', 'Công đoàn'], congdoancq: ['CĐ', 'Công đoàn'], doan: ['ĐTN', 'Đoàn'] }[ct];
    loai = [...suf.map((s) => `${base} ${s}`), base, ONLY];
  }
  const key = [ct, org || soKey, ty.key].join('|');
  const l = learned?.[key];
  const plan = {
    key, typeKey: ty.key, typeName: t[3] === 'Công Văn' ? 'Công văn' : t[3], typeFrom: ty.from, abbr: t[2][0] || '',
    org, unit, soKey, issuerWhy: iss.why, soName: SO_NAME[soKey] || CONGTAC_NAME[ct], congtacKey: ct,
    congtac: [...CONGTAC[ct]], so, loai, learned: false,
  };
  if (l) {
    // văn thư đã sửa lựa chọn cho loại văn bản này trước đây → ưu tiên lựa chọn của văn thư
    const n0 = [plan.congtac[0], plan.so[0], plan.loai[0]].map(norm).join('|');
    if (l.congtac) plan.congtac.unshift(l.congtac);
    if (l.so) plan.so.unshift(l.so);
    // chỉ dùng lại Loại văn bản đã ghi nhớ khi cùng thể loại với văn bản (tránh một lần chọn nhầm lặp lại mãi)
    const lt = l.loai ? detectType({ state: { loai: l.loai } }) : null;
    if (l.loai && (lt.from !== 'loại người soạn đã chọn' || lt.key === ty.key)) plan.loai.unshift(l.loai);
    plan.learned = [plan.congtac[0], plan.so[0], plan.loai[0]].map(norm).join('|') !== n0;
  }
  return plan;
}

// Trích yếu đề xuất khi form để trống: "Thông báo kết luận …" / "V/v …"
export function trichYeuFrom(fields, plan) {
  if (fields.trich_yeu) return fields.trich_yeu.replace(/^(V\/v|Về việc)\s*/u, '').replace(/^./, (c) => c.toUpperCase());
  if (fields._title) {
    const t = fields._title.replace(/\s+/g, ' ').trim();
    return t.charAt(0).toUpperCase() + t.slice(1);
  }
  return '';
}

const tokens = (s) => new Set(norm(s).replace(/[^a-z0-9 ]/g, ' ').split(' ').filter((w) => w.length > 1));
function overlap(a, b) {
  const A = tokens(a), B = tokens(b);
  if (!A.size || !B.size) return 1;
  let n = 0; A.forEach((w) => { if (B.has(w)) n++; });
  return n / Math.min(A.size, B.size);
}

// Kiểm tra trước khi Cấp số. Trả về danh sách cảnh báo (chuỗi).
export function capsoChecks({ plan, fields = {}, text = '', before = {}, after = {}, meta = {} }) {
  const w = [];
  if (!text || text.replace(/\s/g, '').length < 80) w.push(meta.scanned ? 'File PDF là ảnh scan — không đọc được chữ, chỉ chọn theo tên file / loại người soạn đã chọn.' : 'Không đọc được nội dung file PDF — văn thư kiểm tra kỹ Sổ và Loại văn bản.');
  // loại người soạn đã chọn khác với văn bản
  if (before.loai) {
    const b = detectType({ state: { loai: before.loai } });
    if (b.from === 'loại người soạn đã chọn' && b.key !== plan.typeKey && plan.typeFrom !== 'mặc định')
      w.push(`Người soạn chọn Loại văn bản "${before.loai}" nhưng văn bản là ${plan.typeName.toUpperCase()} (${plan.typeFrom}).`);
  }
  // ký hiệu trên văn bản và ký hiệu D-Office sinh ra
  const pk = pdfKyHieu(text);
  const kh = String(after.soKyHieu || '').trim();
  const khSuffix = kh.includes('/') ? kh.slice(kh.indexOf('/') + 1) : '';
  // D-Office có thể ghép thêm đơn vị phối hợp: "…/KHPC-KD" → "5816/KHPC-KD+KT" (không phải sai)
  if (pk && pk.kh && khSuffix && norm(pk.kh) !== norm(khSuffix) && norm(pk.kh) !== norm(khSuffix.split('+')[0]))
    w.push(`Ký hiệu trên văn bản là "…/${pk.kh}" nhưng D-Office sinh "${kh}".`);
  else if (!pk && plan.abbr && khSuffix && !new RegExp('^' + norm(plan.abbr).replace(/[^a-z]/g, '') + '-').test(norm(khSuffix).replace(/[^a-z-]/g, '')))
    w.push(`Văn bản là ${plan.typeName} nhưng Số ký hiệu D-Office sinh "${kh}" không có chữ viết tắt "${plan.abbr}".`);
  if (pk && pk.so && after.soDi && String(pk.so) !== String(after.soDi).trim())
    w.push(`Văn bản đã ghi sẵn số ${pk.so}, khác Số đi D-Office sinh (${after.soDi}).`);
  // số đi
  if (!after.soDi || /^0*$/.test(String(after.soDi).trim())) w.push('D-Office chưa sinh Số đi — kiểm tra lại Sổ văn bản.');
  // lãnh đạo ký
  const ky = String(after.lanhDaoKy || before.lanhDaoKy || '').trim();
  if (ky && fields.nguoi_ky && !norm(ky).includes(norm(fields.nguoi_ky)) && !norm(fields.nguoi_ky).includes(norm(ky)))
    w.push(`Lãnh đạo ký trên D-Office là "${ky}" nhưng khối chữ ký trong văn bản là "${fields.nguoi_ky}".`);
  // trích yếu
  const ty = String(after.trich_yeu || after.trichYeu || '').trim();
  const pdfTy = trichYeuFrom(fields, plan);
  if (!ty) w.push('Trích yếu nội dung đang trống.');
  else if (pdfTy && overlap(ty, pdfTy) < 0.5) w.push(`Trích yếu trên D-Office có vẻ khác văn bản ("${pdfTy.slice(0, 90)}").`);
  // độ khẩn / mật
  if (fields.do_khan && fields.do_khan !== 'Thường') w.push(`Văn bản ghi độ khẩn: ${fields.do_khan.toUpperCase()}.`);
  if (fields.do_mat && fields.do_mat !== 'Thường') w.push(`Văn bản ghi độ mật: ${fields.do_mat.toUpperCase()}.`);
  return w;
}

// Ghi nhớ khi văn thư đổi lựa chọn của extension
export function learnCapSo(store, key, proposed = {}, final = {}) {
  if (!key || !final) return store;
  const same = (a, b) => norm(a) === norm(b);
  const changed = ['congtac', 'so', 'loai'].some((k) => final[k] && proposed[k] && !same(final[k], proposed[k]));
  store.learned = store.learned || {};
  if (changed) store.learned[key] = { congtac: final.congtac || '', so: final.so || '', loai: final.loai || '', t: Date.now() };
  store.count = (store.count || 0) + 1;
  return store;
}

// ===== Thông tin chẩn đoán gửi Phòng VTCNTT (bản 2.2.12) =====
// Chống lộ lọt: chỉ chép giá trị của các ô DANH MỤC dưới đây. Mọi ô khác (trích yếu, lãnh đạo ký, người duyệt,
// số ký hiệu, ngày…) chỉ ghi "có" / "trống"; file đính kèm chỉ ghi số lượng. Ô mới thêm mặc định KHÔNG được chép.
const DIAG_FIELDS = ['congtac', 'so', 'loai', 'do_mat', 'do_khan'];
const diagState = (state) => {
  const out = {};
  for (const [k, v] of Object.entries(state || {})) {
    if (k === 'files') out.files = { tong: (v || []).length, coDuongDan: (v || []).filter((f) => f.href).length };
    else out[k] = DIAG_FIELDS.includes(k) ? String(v || '').slice(0, 80) : (v ? 'có' : 'trống');
  }
  return out;
};
// Chỉ giữ cấu trúc thẻ (đoạn HTML có thể bị cắt giữa chừng): bỏ chữ hiển thị và thuộc tính chứa chữ
const diagHtml = (h) => String(h || '')
  .replace(/\s(value|title|aria-label|placeholder|alt|href|src|ng-reflect-[\w-]+|data-(?!khpc)[\w-]+)=("[^"]*("|$)|'[^']*('|$))/gi, '')
  .replace(/>[^<]+/g, '>');
export function capsoDiag({ ver = '', plan = {}, before, after, report = [], html = {}, read = {} }) {
  return {
    ver, read,
    plan: { key: plan.key, typeFrom: plan.typeFrom, so: (plan.so || []).slice(0, 3), loai: (plan.loai || []).slice(0, 3) },
    before: diagState(before), after: diagState(after),
    report: report.map((r) => ({ key: r.key, status: r.status, ...(DIAG_FIELDS.includes(r.key) ? { detail: r.detail } : {}) })),
    html: Object.fromEntries(Object.entries(html).map(([k, v]) => [k, diagHtml(v)])),
  };
}
