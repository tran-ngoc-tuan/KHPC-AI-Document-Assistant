// Phân tích văn bản: (a) bằng AI, (b) bằng bộ quy tắc nhận dạng thể thức văn bản hành chính
// (dùng khi chưa có máy chủ AI được phép, hoặc làm dự phòng khi AI lỗi).

const DOC_TYPES = [
  'Quyết định', 'Thông báo', 'Tờ trình', 'Kế hoạch', 'Báo cáo', 'Giấy mời', 'Chỉ thị', 'Hướng dẫn',
  'Biên bản', 'Nghị quyết', 'Thông tư', 'Nghị định', 'Công điện', 'Chương trình', 'Đề án', 'Phương án',
  'Quy chế', 'Quy định', 'Giấy ủy quyền', 'Giấy giới thiệu', 'Thông tri', 'Kết luận', 'Hợp đồng', 'Công văn',
];

export const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/\s+/g, ' ').trim();

export function todayVN() {
  const d = new Date();
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

export function trimForAI(text, maxChars) {
  const t = String(text || '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  if (t.length <= maxChars) return t;
  const head = Math.floor(maxChars * 0.78);
  // giữ phần đầu (tiêu đề, số, ngày, trích yếu) và phần cuối (người ký, nơi nhận)
  return t.slice(0, head) + '\n\n[... lược bớt phần giữa ...]\n\n' + t.slice(-(maxChars - head));
}

// ---------- (a) AI ----------
export function buildMessages(text, fields, optionsByKey, meta) {
  const aiFields = fields.filter((f) => f.source === 'ai');
  const lines = aiFields.map((f) => {
    let l = `- "${f.key}": ${f.label}. ${f.aiHint || ''}`;
    const opts = optionsByKey[f.key];
    if (opts && opts.length) l += `\n  BẮT BUỘC chọn đúng nguyên văn một trong: ${JSON.stringify(opts.slice(0, 80))}`;
    if (f.type === 'date') l += ' (định dạng dd/mm/yyyy)';
    return l;
  }).join('\n');

  const system = [
    'Bạn là trợ lý văn thư của Công ty Cổ phần Điện lực Khánh Hòa (KHPC), thành thạo thể thức văn bản hành chính theo Nghị định 30/2020/NĐ-CP.',
    'Nhiệm vụ: đọc văn bản đến và trích xuất thông tin để văn thư vào sổ văn bản đến trên D-Office.',
    'Nguyên tắc: chỉ lấy thông tin có trong văn bản; không suy đoán. Trường nào không xác định được thì để chuỗi rỗng "".',
    'Giữ nguyên chính tả tiếng Việt có dấu. Ngày dùng dd/mm/yyyy.',
    'Chỉ trả về MỘT đối tượng JSON hợp lệ, không kèm giải thích, không dùng ```.',
  ].join('\n');

  const user = `Các trường cần trích xuất:
${lines}

Trả về JSON đúng cấu trúc:
{
  "fields": { ${aiFields.map((f) => `"${f.key}": "..."`).join(', ')} },
  "tom_tat": "Tóm tắt nội dung chính 3-5 ý ngắn, mỗi ý một dòng bắt đầu bằng '- '",
  "yeu_cau_chinh": "Việc KHPC được yêu cầu thực hiện và thời hạn (nếu có)",
  "de_xuat_don_vi": "Đơn vị/phòng của KHPC nên chủ trì xử lý nếu văn bản nêu rõ hoặc suy ra trực tiếp từ nội dung; không rõ thì để trống",
  "do_tin_cay": { "<key>": "cao|trung bình|thấp" },
  "ghi_chu": "Điểm văn thư cần lưu ý khi kiểm tra (nếu có)"
}
${meta?.pages ? `\nThông tin thêm: văn bản có ${meta.pages} trang.` : ''}
VĂN BẢN:
"""
${text}
"""`;
  return [{ role: 'system', content: system }, { role: 'user', content: user }];
}

export function parseAIJson(raw) {
  let t = String(raw || '').trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  const a = t.indexOf('{');
  const b = t.lastIndexOf('}');
  if (a < 0 || b < a) throw new Error('AI không trả về JSON. Phản hồi: ' + t.slice(0, 200));
  t = t.slice(a, b + 1);
  try { return JSON.parse(t); } catch (_) {
    // sửa lỗi phổ biến: dấu phẩy thừa
    return JSON.parse(t.replace(/,\s*([}\]])/g, '$1'));
  }
}

// Ánh xạ câu trả lời tự do về đúng lựa chọn của D-Office (phòng khi AI ghi gần đúng)
export function snapToOption(value, options) {
  if (!value || !options || !options.length) return value;
  const w = norm(value);
  const exact = options.find((o) => norm(o) === w);
  if (exact) return exact;
  const part = options.find((o) => norm(o).includes(w) || w.includes(norm(o)));
  return part || value;
}

// ---------- (b) Quy tắc ----------
export function ruleExtract(text, meta = {}) {
  // NFC: chữ Việt trích từ PDF thường ở dạng dấu rời (tổ hợp) → gộp lại; bỏ ký tự vô hình
  const t = String(text || '').normalize('NFC').replace(/\r/g, '').replace(/[\u00ad\u200b-\u200f\ufeff]/g, '')
    .replace(/\u00a0/g, ' ').replace(/[ \t]+/g, ' ')
    // chữ "Đ" trong PDF hay bị lưu thành ký tự Ð (U+00D0) / Ɖ (U+0189) trông giống hệt
    .replace(/[\u00D0\u0189]/g, 'Đ').replace(/[\u00F0\u0256]/g, 'đ');
  const lines = t.split('\n').map((l) => l.trim()).filter(Boolean);
  const r = {};

  // Số/Ký hiệu: dòng "Số: 3748/CSO-ĐĐ" ở phần đầu văn bản (không lấy "số 05/2025/TT-BCT" trong phần Căn cứ)
  const KH = '[0-9]{1,6}[a-zđ]?\\s*[\\/\\-–]\\s*[\\p{L}0-9][\\p{L}0-9\\-–\\/.&]*';
  const headTxt = lines.slice(0, 25).join('\n');
  const so = headTxt.match(new RegExp('(?:^|\\n|\\s)S[ốỐ]\\s*(?:hiệu|ký hiệu)?\\s*[:.]\\s*(' + KH + ')', 'u'))
    || headTxt.match(new RegExp('(?:^|\\n)S[ốỐ]\\s+(' + KH + ')', 'u'))
    || headTxt.match(new RegExp('(?:^|\\s)(' + '[0-9]{1,6}[\\/\\-][\\p{Lu}][\\p{L}0-9\\-–\\/.&]*\\/[\\p{L}0-9\\-–.&]+|[0-9]{1,6}\\/[\\p{Lu}]{2,}[\\p{L}0-9\\-–\\/.&]*' + ')', 'u'));
  if (so) {
    let kh = so[1].replace(/\s+/g, '').replace(/–/g, '-').replace(/[.\-\/,;]+$/, '');
    // phòng khi dính chữ của cột bên cạnh (VD "1112/TTr-ĐLCLĐà" → bỏ phần chữ Hoa+thường cuối có dấu)
    kh = kh.replace(/([\p{Lu}0-9])([\p{Lu}][a-zà-ỹđ]{1,}[\p{L}]*)$/u, (m, a, b) => (/^(Tr|Đ|Q)/u.test(b) ? m : a));
    r.so_ky_hieu = kh;
  }

  // Ngày văn bản
  // Ưu tiên dòng "<Địa danh>, ngày … tháng … năm …" (thể thức NĐ 30); tránh nhầm với ngày trong tiêu đề/nội dung
  const dRe = /(\d{1,2})\s*tháng\s*(\d{1,2})\s*năm\s*(\d{4})/u.source;
  const nd = t.match(new RegExp('[A-Za-zÀ-ỹĐđ.]\\s*,\\s*ngày\\s*' + dRe, 'iu'))
    || t.match(new RegExp('ngày\\s*' + dRe, 'iu'));
  if (nd) r.ngay_van_ban = `${nd[1].padStart(2, '0')}/${nd[2].padStart(2, '0')}/${nd[3]}`;

  // Tên loại / tiêu đề văn bản: dòng VIẾT HOA đầu tiên sau dòng ngày tháng (không phải tên cơ quan, Quốc hiệu)
  const head = lines.slice(0, 40);
  const di = head.findIndex((l) => /ngày\s*\d{1,2}\s*tháng/iu.test(l));
  const isUpper = (l) => l.length >= 5 && l === l.toUpperCase() && /[A-ZĐÀ-Ỹ]{2,}/u.test(l);
  const titleIdx = head.findIndex((l, i) => i > di && di >= 0 && i <= di + 6 && isUpper(l) && !/(GIÁM ĐỐC|TRƯỞNG|KT\.|TL\.|T\/M|TM\.|BÍ THƯ|NƠI NHẬN)/u.test(l) && !/CỘNG H|ĐỘC LẬP|^SỐ|KÍNH GỬI|^(KHẨN|THƯỢNG KHẨN|HỎA TỐC|MẬT|TỐI MẬT|TUYỆT MẬT)$/u.test(l));
  if (titleIdx >= 0) {
    let title = head[titleIdx];
    if (head[titleIdx + 1] && isUpper(head[titleIdx + 1])) title += ' ' + head[titleIdx + 1];
    r._title = title.charAt(0) + title.slice(1).toLowerCase();
  }
  for (const ty of DOC_TYPES) {
    if (ty === 'Công văn') continue;
    const up = ty.toUpperCase();
    if (head.some((l) => l === up || l.startsWith(up + ' ') && l.length < up.length + 25)) { r.loai_van_ban = ty; break; }
  }
  const vvTop = lines.slice(0, 15).some((l) => /^(V\/v|Về việc)\s/u.test(l)) || /V\/v\s/u.test(lines.slice(0, 15).join(' '));
  if (!r.loai_van_ban && vvTop) r.loai_van_ban = 'Công văn';
  if (!r.loai_van_ban && r._title) r.loai_van_ban = r._title.split(' ').slice(0, 2).join(' ');

  // Trích yếu: dòng bắt đầu bằng V/v (hoặc "Về việc") và các dòng nối tiếp
  const isStop = (l) => !l || /^(Kính gửi|Căn cứ|CỘNG H|Độc lập|Số\s*:|Nơi nhận)/u.test(l)
    || /^[A-ZĐÀ-Ỹ0-9 .,\-–]{3,}$/u.test(l) || /ngày\s*\d{1,2}\s*tháng/u.test(l);
  const vi = lines.findIndex((l) => /^(V\/v|Về việc)\s/u.test(l));
  if (vi >= 0) {
    const parts = [lines[vi]];
    for (let j = vi + 1; j < Math.min(lines.length, vi + 4) && !isStop(lines[j]); j++) parts.push(lines[j]);
    r.trich_yeu = parts.join(' ').replace(/\s+/g, ' ').trim();
  } else if (/(V\/v|Về việc)\s/u.test(t.slice(0, 4000))) {
    // dòng bị dính: lấy từ "V/v" tới "Kính gửi"/"Căn cứ"/Quốc hiệu
    const m = t.slice(0, 4000).match(/((?:V\/v|Về việc)\s[\s\S]{3,300}?)(?=\s*(?:Kính gửi|Căn cứ|CỘNG H|Độc lập|[A-ZĐ]{4,}\s[A-ZĐ]{3,})|\n\s*\n)/u);
    if (m) r.trich_yeu = m[1].replace(/\s+/g, ' ').trim();
  } else if (r.loai_van_ban) {
    const i = lines.findIndex((l) => l.toUpperCase() === r.loai_van_ban.toUpperCase());
    if (i >= 0 && lines[i + 1]) {
      let s = lines[i + 1];
      if (lines[i + 2] && !isStop(lines[i + 2])) s += ' ' + lines[i + 2];
      r.trich_yeu = `${r.loai_van_ban} ${s.charAt(0).toLowerCase()}${s.slice(1)}`.trim();
    }
  }

  // Cơ quan ban hành: các dòng VIẾT HOA phía trên dòng "Số:"/ngày tháng, không phải Quốc hiệu
  const stopI = lines.slice(0, 20).findIndex((l) => /^Số\s*[:.]|ngày\s*\d{1,2}\s*tháng/iu.test(l));
  const orgs = lines.slice(0, stopI > 0 ? stopI : 10).filter((l) => /^[A-ZĐÀ-Ỹ0-9 .,\-–()&]{4,}$/u.test(l)
    && !/CỘNG HÒA|CỘNG HOÀ|ĐỘC LẬP|^SỐ|KÍNH GỬI|^(KHẨN|THƯỢNG KHẨN|HỎA TỐC|MẬT)$/u.test(l));
  if (orgs.length) {
    const ORG_START = /^(TẬP ĐOÀN|TỔNG CÔNG TY|CÔNG TY|TRUNG TÂM|BAN|PHÒNG|VĂN PHÒNG|SỞ|ỦY BAN|UỶ BAN|UBND|HĐND|ĐIỆN LỰC|CỤC|BỘ|VIỆN|TRƯỜNG|HỘI|ĐẢNG|CÔNG ĐOÀN|ĐOÀN|XÍ NGHIỆP|CHI NHÁNH|NGÂN HÀNG|BAN QUẢN LÝ|CHI CỤC|THANH TRA|KHO BẠC|BẢO HIỂM|CÔNG AN|BỘ CHỈ HUY|TÒA ÁN|VIỆN KIỂM SÁT)\b/u;
    // ghép các dòng của cùng một tên cơ quan (dòng sau không bắt đầu bằng từ khóa cơ quan)
    const names = [];
    for (const l of orgs) { if (!names.length || ORG_START.test(l)) names.push(l); else names[names.length - 1] += ' ' + l; }
    let org = names[names.length - 1];
    if (names.length > 1 && /^(BAN|PHÒNG|VĂN PHÒNG)\s/u.test(org)) org = names[names.length - 2];
    r.co_quan_ban_hanh = titleCaseOrg(org);
  }

  // Độ khẩn / độ mật (đứng riêng một dòng)
  const top = lines.slice(0, 25).join('\n');
  r.do_khan = /^HỎA TỐC|^HOẢ TỐC/mu.test(top) ? 'Hỏa tốc' : /^THƯỢNG KHẨN/mu.test(top) ? 'Thượng khẩn' : /^KHẨN\b/mu.test(top) ? 'Khẩn' : 'Thường';
  r.do_mat = /^TUYỆT MẬT/mu.test(top) ? 'Tuyệt mật' : /^TỐI MẬT/mu.test(top) ? 'Tối mật' : /^MẬT$/mu.test(top) ? 'Mật' : 'Thường';

  // Người ký: (1) chữ ký số "Người ký: …/Ký bởi: …"; (2) họ tên ngay dưới dòng chức vụ ở khối chữ ký
  const nameRe = /^(?:[A-ZĐÀ-Ỹ][a-zà-ỹđ]+\s){1,4}[A-ZĐÀ-Ỹ][a-zà-ỹđ]+$/u;
  const nameUpRe = /^(?:[A-ZĐÀ-Ỹ]{1,7}\s){1,4}[A-ZĐÀ-Ỹ]{1,7}$/u;
  const roleRe = /(GIÁM ĐỐC|TRƯỞNG|CHỦ TỊCH|BÍ THƯ|PHÓ|KT\.|TL\.|TUQ\.|Q\.|THỦ TRƯỞNG|CHÁNH|ỦY VIÊN)/u;
  const roleTitleRe = /^(?:(?:KT|TL|TUQ|Q)\.\s*)?(?:Phó\s+)?(?:Tổng\s+)?(?:Giám đốc|Trưởng (?:phòng|ban|ngành)|Chủ tịch|Bí thư|Chánh văn phòng|Phó (?:phòng|ban)|Thủ trưởng|Giám đốc)\b/iu;
  const notName = /^(Nơi nhận|Như trên|Lưu|Trân Trọng|Kính Gửi|Cộng Hòa|Độc Lập)/iu;
  const fixRole = (l) => {
    if (l !== l.toUpperCase()) return l;
    const m = l.match(/^((?:KT|TL|TUQ|Q)\.\s*)?(.*)$/u);
    const body = m[2].toLowerCase();
    return (m[1] || '') + body.charAt(0).toUpperCase() + body.slice(1);
  };
  const toTitle = (n) => n.split(' ').map((w) => w.charAt(0) + w.slice(1).toLowerCase()).join(' ');
  const sig = t.match(/(?:Người ký|Ký bởi|Signed by|Được ký bởi)\s*:\s*([A-ZĐÀ-Ỹ][^\n,;:<]{3,40})/u);
  const blocks = [];
  lines.forEach((l, i) => {
    const isName = (nameRe.test(l) || (nameUpRe.test(l) && l.split(' ').length >= 2 && !roleRe.test(l))) && !notName.test(l);
    if (!isName) return;
    const roles = lines.slice(Math.max(0, i - 15), i).filter((x) => x.length < 60 && (roleRe.test(x) && x === x.toUpperCase() || roleTitleRe.test(x)));
    if (roles.length) blocks.push({ i, name: nameRe.test(l) ? l : toTitle(l), roles });
  });
  const noi = lines.findIndex((l) => /^Nơi nhận/u.test(l));
  const pick = blocks.find((b) => noi >= 0 && b.i > noi - 12) || blocks[blocks.length - 1];
  if (sig) r.nguoi_ky = sig[1].trim().replace(/\s+/g, ' ');
  else if (pick) r.nguoi_ky = pick.name;
  // chức vụ của chính người ký = dòng chức vụ cuối cùng (bỏ thẩm quyền KT./TL./TUQ.)
  if (pick) {
    const last = pick.roles[pick.roles.length - 1].replace(/^(?:KT|TL|TUQ|Q)\.\s*/u, '');
    r.chuc_vu_nguoi_ky = fixRole(last).replace(/\s+/g, ' ');
  }

  // Hạn xử lý
  const han = t.match(/(?:trước|chậm nhất|hạn chót|không muộn hơn)\s*(?:ngày|vào ngày)?\s*(\d{1,2})\/(\d{1,2})\/(\d{4})/iu)
    || t.match(/(?:trước|chậm nhất)\s*ngày\s*(\d{1,2})\s*tháng\s*(\d{1,2})\s*năm\s*(\d{4})/iu);
  if (han) r.han_xu_ly = `${han[1].padStart(2, '0')}/${han[2].padStart(2, '0')}/${han[3]}`;

  if (meta.pages) r.so_trang = String(meta.pages);

  // Loại văn bản công tác: có nội dung liên quan Đảng ủy/tổ chức Đảng → Công tác Đảng; ngược lại → Công tác chuyên môn
  r.loai_vb_cong_tac = loaiCongTac(t);

  applySignature(r, meta);

  const vvSum = r.trich_yeu ? `- ${r.trich_yeu}` : '';
  return {
    fields: r,
    tom_tat: vvSum ? vvSum + '\n- (Chế độ quy tắc: không tạo tóm tắt chi tiết — bật AI để có tóm tắt)' : '',
    yeu_cau_chinh: '', de_xuat_don_vi: '', do_tin_cay: {},
    ghi_chu: r._dateFromSig ? 'Ngày văn bản lấy theo NGÀY KÝ SỐ (không đọc được ngày trên văn bản) — văn thư đối chiếu lại.' : '',
  };
}

function titleCaseOrg(s) {
  const keepUpper = /^(EVN[A-Z]*|NPC|CPC|SPC|HCMC|PC|UBND|HĐND|TP|KHPC|EVNCPC|EVNNPT|BCH|PCCC|ATVSLĐ|CNTT|VT|KH|KT|TC|TCKT)$/;
  return s.split(/\s+/).map((w) => keepUpper.test(w) ? w : w.charAt(0) + w.slice(1).toLowerCase()).join(' ');
}

// Suy luận các ô chọn dựa trên nội dung + danh sách lựa chọn thực tế của D-Office.
// fields: kết quả trích xuất (được sửa trực tiếp); options: {key: [lựa chọn]}; last: lựa chọn lần trước
export function inferSelects(fields, options, last = {}) {
  const find = (key, ...tests) => {
    const opts = options[key] || [];
    for (const t of tests) { const o = opts.find((x) => t(norm(x))); if (o) return o; }
    return '';
  };
  const issuer = norm(fields.co_quan_ban_hanh || '');

  // Sổ văn bản đến: ưu tiên sổ "Công văn đến Công ty"
  if (!fields.so_van_ban && options.so_van_ban) {
    fields.so_van_ban = find('so_van_ban',
      (o) => o.includes('cong ty') && (o.includes('den') || o.includes('cong van')),
      (o) => o.includes('van ban den') || o.includes('cong van den'));
  }

  // Loại văn bản công tác: theo cơ quan ban hành
  if (!fields.loai_vb_cong_tac && options.loai_vb_cong_tac && issuer) {
    const capTren = /\bevn|tap doan|tong cong ty|bo cong thuong|^bo |cuc dieu tiet/.test(issuer);
    const trucThuoc = /dien luc (?!khanh hoa)|doi |xi nghiep|phan xuong|trung tam/.test(issuer) && !capTren;
    if (capTren) fields.loai_vb_cong_tac = find('loai_vb_cong_tac', (o) => o.includes('cap tren'), (o) => o.includes('evn') || o.includes('trong nganh'));
    else if (trucThuoc) fields.loai_vb_cong_tac = find('loai_vb_cong_tac', (o) => o.includes('truc thuoc'), (o) => o.includes('cap duoi') || o.includes('noi bo'));
    else fields.loai_vb_cong_tac = find('loai_vb_cong_tac', (o) => o.includes('ngoai nganh'), (o) => o.includes('ben ngoai') || o.includes('dia phuong') || o.includes('ngoai'));
  }

  // Các ô chọn khác: khớp về đúng lựa chọn; không có giá trị thì lấy lựa chọn lần trước
  for (const key of Object.keys(options)) {
    if (fields[key]) fields[key] = snapToOption(fields[key], options[key]);
    if (!fields[key] && last[key] && options[key].includes(last[key])) fields[key] = last[key];
  }
  return fields;
}

// Văn bản liên quan công tác Đảng (Đảng ủy, chi bộ, cấp ủy, đảng viên…)
export function isPartyDoc(text) {
  const n = norm(text);
  const hits = n.match(/dang uy|dang bo|chi bo|cap uy|tinh uy|thanh uy|huyen uy|thi uy|quan uy|dang cong san|ban thuong vu|ban chap hanh dang|uy ban kiem tra (dang|tinh uy|dang uy)|ban tuyen giao|ban to chuc (tinh|thanh|dang)|dang vien|nghi quyet (dang|dai hoi dang)|bi thu (dang|chi bo)|dai hoi dang|sinh hoat chi bo|xay dung dang/g) || [];
  return hits.length >= 1;
}

// Bổ sung từ chữ ký số khi nội dung không có (bản scan, font lỗi…)
export function applySignature(r, meta = {}) {
  const sig = meta.sig;
  if (!sig) return r;
  const title = (n) => n === n.toUpperCase() ? n.toLowerCase().replace(/(^|\s)(\p{L})/gu, (m, a, b) => a + b.toUpperCase()) : n;
  if (!r.nguoi_ky && sig.signer) r.nguoi_ky = title(sig.signer);
  if (!r.ngay_van_ban && sig.signerDate) { r.ngay_van_ban = sig.signerDate; r._dateFromSig = true; }
  if (!r.co_quan_ban_hanh && sig.org) r.co_quan_ban_hanh = sig.org;
  return r;
}

// Văn bản Công đoàn (Công đoàn Công ty, Công đoàn cơ sở, Liên đoàn Lao động, Ban nữ công…)
const UNION_RE = /cong doan|lien doan lao dong|ban nu cong|doan vien cong doan|cdcs|cd co so/g;
export function isUnionDoc(text, head = '') {
  if (norm(head).match(UNION_RE)) return true;
  if (norm(String(text).slice(0, 700)).match(UNION_RE)) return true; // cơ quan ban hành, số ký hiệu, trích yếu
  // phần nội dung trước "Nơi nhận" (không tính khi Công đoàn chỉ có tên trong danh sách nơi nhận)
  const body = norm(String(text).split(/N[ơo]i nh[ậa]n\s*:/i)[0].slice(0, 8000));
  return (body.match(UNION_RE) || []).length >= 2;
}

// Nhóm công tác: 'dang' | 'congdoan' | ''
// Thứ tự xét: (1) đơn vị ban hành/đơn vị gửi → (2) số ký hiệu + trích yếu → (3) nội dung (trước "Nơi nhận")
// "công đoạn" (bước công việc) bỏ dấu trùng với "công đoàn" → loại trước khi nhận dạng
const noStage = (s) => String(s || '').normalize('NFC').replace(/c[ôÔ]ng\s+đo[ạẠ]n/giu, 'cong-stage');
export function workGroup(text, head = '', opts = {}) {
  // (0) số ký hiệu: …/CĐKHPC → Công đoàn; …/CĐ-… (Công điện) → chuyên môn; …/ĐU → Đảng
  const khList = [...String(head || '').split(' . '), kyHieuInText(text)];
  const khKind = khList.map(kyHieuKind).find(Boolean) || '';
  if (khKind === 'congdoan' || khKind === 'dang') return khKind;
  if (khKind === 'congdien') return '';
  // đã có SỐ KÝ HIỆU (VD …/TB-EVNCPC) → căn cứ ký hiệu, đơn vị gửi, trích yếu; KHÔNG dò nội dung
  // (VD thông báo KPI ghi "để … Chủ tịch Công đoàn các đơn vị biết" không phải văn bản Công đoàn)
  if (khList.some(hasKyHieu)) opts = { ...opts, body: false };
  const t = noStage(text);
  head = noStage(head);
  const lines = t.split('\n').map((l) => l.trim()).filter(Boolean);
  const kind = (s) => { const n = norm(s); return n.match(UNION_RE) ? 'congdoan' : isPartyDoc(s) ? 'dang' : ''; };
  // (1) đơn vị: phần head (dòng danh sách: Đơn vị gửi trước) và các dòng trước "Số:"
  const soIdx = lines.slice(0, 15).findIndex((l) => /^S[ốỐo]\s*(hiệu)?\s*[:.]/iu.test(l));
  const issuer = (soIdx > 0 ? lines.slice(0, soIdx) : lines.slice(0, 4)).join(' ').replace(/CỘNG H[OÒ]A.*|Độc lập.*|ĐẢNG CỘNG SẢN VIỆT NAM/giu, ' ');
  const headParts = String(head || '').split(' . ');
  for (const part of [headParts[0] || '', issuer]) { const k = kind(part); if (k) return k; }
  // (2) số ký hiệu + trích yếu (tới "Kính gửi" / "Căn cứ")
  const from = Math.max(soIdx, 0);
  let to = lines.slice(from, from + 15).findIndex((l) => /^(Kính gửi|Căn cứ|Thực hiện)/iu.test(l));
  to = to < 0 ? from + 8 : from + to;
  const k2 = kind(headParts.slice(1).join(' ') + ' ' + lines.slice(from, to).join(' '));
  if (k2) return k2;
  if (opts.body === false) return ''; // chỉ xét đơn vị ban hành + ký hiệu + trích yếu
  // (3) nội dung trước "Nơi nhận"
  const body = t.split(/N[ơo]i nh[ậa]n\s*:/i)[0];
  if (isPartyDoc(body)) return 'dang';
  if ((norm(body.slice(0, 8000)).match(UNION_RE) || []).length >= 2) return 'congdoan';
  return '';
}

// Giá trị ô "Loại văn bản công tác"
export function loaiCongTac(text, head = '', opts = {}) {
  const g = workGroup(text, head, opts);
  return g === 'dang' ? 'Công tác Đảng' : g === 'congdoan' ? 'Công tác công đoàn' : 'Công tác chuyên môn';
}

// Nhóm theo giá trị Loại văn bản công tác đã chọn (để áp giá trị riêng cho Sổ văn bản / Loại văn bản)
export function groupOfCongTac(v) {
  const n = norm(v);
  return /cong doan/.test(n) ? 'congdoan' : /dang/.test(n) ? 'dang' : '';
}


// ===== Nhận diện theo SỐ KÝ HIỆU (bản 2.2.9, theo mô tả của Phòng VTCNTT) =====
//  …/CĐKHPC  (viết liền)          → văn bản CÔNG ĐOÀN (Công đoàn Công ty); …/CĐCS → Công đoàn cơ sở
//  …/-CĐĐMT, …/CĐĐMT, …-CĐĐMT      → văn bản CÔNG ĐOÀN (Công đoàn Điện lực miền Trung)
//  …/CĐ-EVNCPC, …/CĐ-KHPC, …/CĐ-… → CÔNG ĐIỆN (Nghị định 30: "CĐ" = Công điện) → văn bản CHUYÊN MÔN
//  …-CV/ĐU, …/ĐU                   → văn bản ĐẢNG
// Trả về 'congdoan' | 'congdien' | 'dang' | ''
export function kyHieuKind(kh) {
  const s = String(kh || '').normalize('NFC').replace(/[\u00D0\u0189]/g, 'Đ').replace(/[\u00F0\u0256]/g, 'đ').toUpperCase().replace(/\s+/g, '');
  if (!s) return '';
  if (/[\/\-–]CĐĐMT(?![\p{L}])/u.test(s)) return 'congdoan';
  if (/\/CĐ[-–]/u.test(s)) return 'congdien';
  if (/\/(CĐKHPC|CĐCS)(?![\p{L}])/u.test(s) || /\/CĐKHPC/u.test(s)) return 'congdoan';
  if (/[-\/]ĐU(?![\p{L}])/u.test(s)) return 'dang';
  return '';
}
// Có số ký hiệu dạng "123/…" hoặc "123-…/…" (không tính trích yếu, tên đơn vị)
export function hasKyHieu(s) {
  return /^\s*\d{1,6}\s*[a-zđ]?\s*[-\/]\s*\S*[\p{Lu}]{2,}/u.test(String(s || '').normalize('NFC'));
}
// Số ký hiệu ở dòng "Số: …" phần đầu văn bản
export function kyHieuInText(text) {
  const lines = String(text || '').normalize('NFC').split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 15);
  const l = lines.find((x) => /^S[ốỐo]\s*(hiệu)?\s*[:.]/iu.test(x));
  const m = l && l.match(/S[ốỐo]\s*(?:hiệu)?\s*[:.]\s*([^\s,;]*\/[^\s,;]+)/iu);
  return m ? m[1] : '';
}
