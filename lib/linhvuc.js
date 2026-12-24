// Phân loại lĩnh vực của văn bản đến để đề xuất lãnh đạo xử lý.
// Từ khóa viết không dấu, chữ thường. Trích yếu + tiêu đề được tính điểm cao hơn nội dung.

export const LINH_VUC = [
  { id: 'dang', name: 'Công tác Đảng', kw: ['dang uy', 'dang bo', 'chi bo', 'cap uy', 'tinh uy', 'thanh uy', 'huyen uy', 'dang vien', 'dang cong san', 'ban thuong vu', 'xay dung dang', 'dai hoi dang', 'sinh hoat chi bo', 'ban tuyen giao', 'uy ban kiem tra'] },
  { id: 'doan_the', name: 'Công đoàn – Đoàn thanh niên – Đoàn thể', kw: ['cong doan', 'doan thanh nien', 'doan tncs', 'thanh nien', 'nu cong', 'cuu chien binh', 'ban nu cong', 'tuoi tre', 'phong trao'] },
  { id: 'hdqt', name: 'HĐQT – Cổ đông', kw: ['hoi dong quan tri', 'hdqt', 'dai hoi dong co dong', 'co dong', 'co phieu', 'co tuc', 'ban kiem soat', 'nguoi dai dien phan von'] },
  { id: 'ky_thuat', name: 'Kỹ thuật – Vận hành – Điều độ', kw: ['van hanh', 'luoi dien', 'tram bien ap', 'tba', 'duong day', 'xuat tuyen', 'thiet bi', 'sua chua', 'bao duong', 'su co', 'phuong thuc', 'dieu do', 'thi nghiem', 'ky thuat', '110kv', '220kv', '22kv', 'trung ap', 'ha ap', 'mat dien', 'cat dien', 'dong dien', 'danh so thiet bi', 'scada', 'tu dong hoa', 'rơle', 'role bao ve', 'nguon dien', 'dien mat troi', 'dien gio', 'nang luong tai tao', 'quy hoach luoi dien', 'luoi dien thong minh', 'sua chua lon', 'scl', 'vat tu', 'mba', 'may bien ap', 'qua tai', 'chong qua tai', 'dai tu', 'hoan chuyen', 'nang cong suat', 'nghiem thu dong dien', 'cong suat', 'phu tai', 'tin cay cung cap dien', 'saidi', 'saifi', 'thao tac'] },
  { id: 'an_toan', name: 'An toàn – PCCC – Phòng chống thiên tai', kw: ['an toan', 've sinh lao dong', 'atvsld', 'pccc', 'phong chay', 'chua chay', 'bao ho lao dong', 'thien tai', 'lut bao', 'phong chong lut', 'tim kiem cuu nan', 'pctt', 'tai nan', 'hanh lang an toan', 'mua bao', 'an toan dien', 'an toan giao thong', 'cuu nan cuu ho'] },
  { id: 'kinh_doanh', name: 'Kinh doanh – Dịch vụ khách hàng', kw: ['kinh doanh', 'khach hang', 'cong to', 'hoa don', 'tien dien', 'gia dien', 'ton that', 'dien thuong pham', 'cap dien', 'mua ban dien', 'hop dong mua ban', 'dich vu khach hang', 'tiet kiem dien', 'dien nang', 'thu tien', 'no dong', 'cham soc khach hang', 'chi so', 'ghi chi so', 'dau noi', 'dsm', 'dieu chinh phu tai', 'thi truong dien', 'gia ban dien', 'ban dien', 'bieu gia', 'cmis', 'kiem dinh', 'do dem', 'thiet bi do luong', 'su dung dien'] },
  { id: 'dau_tu', name: 'Đầu tư – Xây dựng', kw: ['dau tu', 'xay dung', 'du an', 'dau thau', 'lua chon nha thau', 'nha thau', 'ke hoach von', 'quyet toan cong trinh', 'giai phong mat bang', 'thiet ke', 'thi cong', 'nghiem thu', 'chu truong dau tu', 'bao cao kinh te ky thuat', 'ho so moi thau', 'tham dinh', 'dtxd', 'quan ly du an', 'thanh quyet toan', 'tu van xay dung'] },
  { id: 'tai_chinh', name: 'Tài chính – Kế toán', kw: ['tai chinh', 'ke toan', 'ngan sach', 'chi phi', 'thue', 'kiem toan', 'quyet toan tai chinh', 'thanh toan', 'kinh phi', 'cap kinh phi', 'tam ung', 'ngan hang', 'tin dung', 'khoan vay', 'gia thanh', 'doanh thu', 'loi nhuan', 'bao cao tai chinh', 'tai san', 'cong no'] },
  { id: 'to_chuc', name: 'Tổ chức – Nhân sự – Lao động', kw: ['nhan su', 'can bo', 'bo nhiem', 'mien nhiem', 'dieu dong', 'tuyen dung', 'tien luong', 'thi dua', 'khen thuong', 'ky luat', 'lao dong', 'bao hiem xa hoi', 'bhxh', 'to chuc bo may', 'nghi huu', 'nang bac', 'quy hoach can bo', 'bien che', 'dinh bien', 'cham cong', 'che do chinh sach'] },
  { id: 'cntt', name: 'CNTT – Viễn thông – Chuyển đổi số', kw: ['cong nghe thong tin', 'cntt', 'chuyen doi so', 'phan mem', 'vien thong', 'an toan thong tin', 'an ninh mang', 'he thong thong tin', 'du lieu', 'so hoa', 'chu ky so', 'email', 'mang lan', 'may chu', 'internet', 'ung dung', 'tri tue nhan tao', 'website', 'trang thong tin dien tu', 'fanpage', 'cap quang', 'cap vien thong'] },
  { id: 'phap_che', name: 'Pháp chế – Thanh tra – Kiểm tra', kw: ['thanh tra', 'kiem tra phap che', 'khieu nai', 'to cao', 'phap che', 'phap luat', 'phong chong tham nhung', 'tiep cong dan', 'xu phat', 'xu ly vi pham', 'giai quyet don'] },
  { id: 'dao_tao', name: 'Đào tạo – Phát triển nguồn nhân lực', kw: ['dao tao', 'boi duong', 'tap huan', 'phat trien nguon nhan luc', 'thi nang bac', 'nang bac nghe', 'boi duong nghe', 'hoc tap', 'khoa hoc dao tao', 'sat hach'] },
  { id: 'khcn', name: 'Khoa học công nghệ – Sáng kiến – ISO – Môi trường', kw: ['sang kien', 'khoa hoc cong nghe', 'nghien cuu khoa hoc', 'de tai', 'iso', 'he thong quan ly chat luong', 'bao ve moi truong', 'moi truong', 'tien bo khoa hoc ky thuat'] },
  { id: 'quoc_phong', name: 'Quân sự – Quốc phòng – An ninh', kw: ['quan su', 'quoc phong', 'an ninh quoc phong', 'dan quan tu ve', 'tu ve', 'ban chi huy quan su', 'nghia vu quan su', 'phong thu dan su'] },
  { id: 'kpi', name: 'Đánh giá KPI', kw: ['kpi', 'chi so danh gia hieu qua', 'danh gia ket qua thuc hien nhiem vu'] },
  { id: 'sxkd_khac', name: 'SXKD khác – Nhận thầu ngoài – Năng lượng mới', kw: ['san xuat kinh doanh khac', 'sxkd khac', 'nhan thau', 'cong trinh nhan thau ngoai', 'dich vu ngoai', 'dien mat troi mai nha', 'tram sac', 'xe dien'] },
  { id: 'phu_nu', name: 'Vì sự tiến bộ của phụ nữ – Bình đẳng giới', kw: ['tien bo cua phu nu', 'binh dang gioi', 'vi su tien bo'] },
  { id: 'tong_hop', name: 'Tổng hợp – Hành chính', kw: ['bao cao', 'ke hoach', 'hop', 'giao ban', 'so ket', 'tong ket', 'van thu', 'luu tru', 'hanh chinh', 'le tet', 'nghi le', 'cong tac van phong', 'thong bao ket luan'] },
];

const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
  .toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();

// head: trích yếu / tiêu đề / nơi gửi (điểm x3); body: nội dung văn bản
export function classify(head, body) {
  const h = ' ' + norm(head) + ' ';
  const b = ' ' + norm(String(body || '').slice(0, 20000)) + ' ';
  const scores = LINH_VUC.map((lv) => {
    const hits = [];
    let score = 0, headScore = 0;
    for (const k of lv.kw) {
      const re = new RegExp('(^|\\s)' + norm(k).replace(/\s+/g, '\\s+') + '(?=\\s|$)', 'g');
      const nh = (h.match(re) || []).length;
      const nb = Math.min((b.match(re) || []).length, 5);
      if (nh || nb) { score += nh * 3 + nb; headScore += nh; hits.push(k); }
    }
    // "tổng hợp" chỉ thắng khi không có lĩnh vực chuyên môn nào
    if (lv.id === 'tong_hop') score *= 0.4;
    return { id: lv.id, name: lv.name, score, headScore, hits };
  }).sort((a, b) => b.score - a.score);
  const top = scores[0];
  if (!top || top.score <= 0) return { id: 'tong_hop', name: 'Tổng hợp – Hành chính', score: 0, headScore: 0, hits: [], ranking: scores };
  return { ...top, ranking: scores };
}

// Người chủ trì theo bảng phân công (để so 2 lĩnh vực có cùng một lãnh đạo hay không)
const ownerOf = (id) => { const p = PHAN_CONG_CONG_TY[id] || {}; return p.person || p.role || 'tgd'; };

/**
 * Văn bản "chung chung" — không phân biệt rõ một lĩnh vực cụ thể → TGĐ.
 * • không có từ khóa chuyên môn, hoặc chỉ thuộc nhóm Tổng hợp – Hành chính;
 * • trích yếu/tiêu đề không nói lĩnh vực nào và nội dung chỉ nhắc thoáng qua (điểm thấp);
 * • nhiều lĩnh vực của các lãnh đạo KHÁC NHAU có điểm gần ngang nhau.
 * Trả về lý do (chuỗi) hoặc ''.
 */
export function generalReason(cls) {
  if (!cls || !(cls.score > 0)) return 'không xác định được lĩnh vực cụ thể';
  if (cls.id === 'tong_hop') return 'nội dung tổng hợp – hành chính chung';
  const r = (cls.ranking || []).filter((x) => x.score > 0 && x.id !== 'tong_hop');
  const top = r[0];
  if (!top) return 'không xác định được lĩnh vực cụ thể';
  if (!top.headScore && top.score < 4) return 'trích yếu không nêu lĩnh vực cụ thể, nội dung chỉ nhắc thoáng qua';
  // chỉ coi là "nhiều lĩnh vực" khi lĩnh vực kia có điểm gần ngang VÀ trích yếu cũng nhắc tới nó ngang bằng
  // (VD "MBA … dự án JCM": "dự án" chỉ là tên nguồn gốc thiết bị, không phải văn bản Đầu tư)
  const rivals = r.slice(1).filter((x) => ownerOf(x.id) !== ownerOf(top.id) && x.score >= top.score * 0.7 && x.headScore >= top.headScore);
  if (rivals.length) return 'nội dung liên quan nhiều lĩnh vực (' + [top, ...rivals].slice(0, 3).map((x) => x.name.split(' – ')[0]).join(', ') + ')';
  return '';
}

/**
 * Văn bản phải chuyển CTHĐQT: công tác Đảng (xét riêng bằng workGroup), HĐQT – cổ đông,
 * hoặc kính gửi Người đại diện phần vốn. Trả về lý do (chuỗi) hoặc ''.
 */
export function chairReason(text, head, cls) {
  const h = ' ' + norm(head) + ' ';
  const t = norm(String(text || '').slice(0, 30000));
  const NDD = /nguoi dai dien (quan ly )?(phan )?von|nguoi dai dien theo uy quyen (doi voi )?(phan )?von|ndd (phan )?von/;
  // đoạn "Kính gửi …" (tới "Căn cứ", "Thực hiện", "Theo"… hoặc 400 ký tự)
  const m = t.match(/kinh gui\s*([\s\S]{0,400})/);
  const kg = m ? m[1].split(/\s(can cu|thuc hien|theo de nghi|theo|ngay \d|vua qua|nham)\s/)[0] : '';
  if (NDD.test(kg) || NDD.test(h)) return 'kính gửi Người đại diện phần vốn';
  if (/hoi dong quan tri|hdqt/.test(kg)) return 'kính gửi Hội đồng quản trị';
  const hd = (cls?.ranking || []).find((x) => x.id === 'hdqt');
  if (cls?.id === 'hdqt' || (hd && hd.headScore > 0)) return 'văn bản HĐQT – cổ đông';
  return '';
}

export const lvName = (id) => (LINH_VUC.find((l) => l.id === id) || {}).name || id;

// Phân công lãnh đạo chủ trì ở cấp Công ty — theo Quy định phân công nhiệm vụ, trách nhiệm và quyền hạn
// trong Ban TGĐ, KTT KHPC (hiệu lực 01/9/2026, thay QĐ 525/QĐ-KHPC ngày 10/4/2026).
// person: tìm theo họ tên (không phụ thuộc chức danh ghi trên D-Office); role: theo chức danh.
// Văn thư có thể ghi đè từng lĩnh vực ở tab Cấu hình.
export const PHAN_CONG_CONG_TY = {
  dau_tu:     { person: 'Nguyễn Tấn Lực', basis: 'Điều 15 — PTGĐ phụ trách ĐTXD, đấu thầu' },
  kpi:        { person: 'Nguyễn Tấn Lực', basis: 'Điều 15 khoản 3 — KPI toàn Công ty' },
  ky_thuat:   { person: 'Nguyễn Đặng Thanh Lợi', basis: 'Điều 16 — PTGĐ phụ trách Kỹ thuật sản xuất' },
  an_toan:    { person: 'Nguyễn Đặng Thanh Lợi', basis: 'Điều 16 khoản 1b, 2, 8 — ATVSLĐ, PCCC, PCTT' },
  dao_tao:    { person: 'Nguyễn Đặng Thanh Lợi', basis: 'Điều 16 khoản 4 — đào tạo phát triển nguồn nhân lực' },
  khcn:       { person: 'Nguyễn Đặng Thanh Lợi', basis: 'Điều 16 khoản 1b, 7, 8 — KHCN, sáng kiến, ISO, môi trường' },
  quoc_phong: { person: 'Nguyễn Đặng Thanh Lợi', basis: 'Điều 16 khoản 6 — an ninh quốc phòng, BCH quân sự' },
  kinh_doanh: { person: 'Nguyễn Chí Diễu', basis: 'Điều 17 khoản 1 — kinh doanh, dịch vụ khách hàng' },
  cntt:       { person: 'Nguyễn Chí Diễu', basis: 'Điều 17 khoản 3, 5 — chuyển đổi số, viễn thông, CNTT, website' },
  sxkd_khac:  { person: 'Nguyễn Chí Diễu', basis: 'Điều 17 khoản 2, 4 — SXKD khác, năng lượng mới' },
  phu_nu:     { person: 'Nguyễn Chí Diễu', basis: 'Điều 17 khoản 6 — Ban vì sự tiến bộ của phụ nữ' },
  to_chuc:    { role: 'tgd', basis: 'Điều 14 khoản 2, 7 — tổ chức cán bộ, lao động tiền lương, thi đua khen thưởng' },
  tai_chinh:  { role: 'tgd', basis: 'Điều 14 khoản 3 — tài chính' },
  phap_che:   { role: 'tgd', basis: 'Điều 14 khoản 5 — pháp chế, kiểm tra, khiếu nại tố cáo' },
  tong_hop:   { role: 'tgd', basis: 'Điều 14 — TGĐ điều hành chung' },
  doan_the:   { role: 'tgd', basis: 'Điều 10 — TGĐ phối hợp với Công đoàn Công ty' },
  hdqt:       { role: 'chair', basis: 'Văn bản HĐQT / cổ đông → Chủ tịch HĐQT' },
  dang:       { role: 'chair', basis: 'Văn bản công tác Đảng → CTHĐQT' },
};


// Đoạn "Kính gửi: …" của văn bản (không dấu), tới "Căn cứ", "Thực hiện", "Theo"… hoặc 250 ký tự
export function kinhGuiText(text) {
  const t = norm(String(text || '').slice(0, 30000));
  const m = t.match(/kinh gui\s*([\s\S]{0,250})/);
  return m ? m[1].split(/\s(can cu|thuc hien|theo de nghi|theo|ngay \d|vua qua|nham|ve viec)\s/)[0].trim() : '';
}

// Lãnh đạo được KÍNH GỬI ĐÍCH DANH (theo họ tên) trong văn bản, VD "Kính gửi: Phó Tổng giám đốc Nguyễn Đặng Thanh Lợi"
const ROLE_TOKENS = new Set(['cthdqt', 'pcthdqt', 'tvhdqt', 'tv', 'hdqt', 'ct', 'pct', 'tgd', 'ptgd', 'gd', 'pgd', 'ktt', 'tdl', 'ptdl', 'txn', 'ptxn', 'ttt', 'pttt', 'tp', 'pp', 'ong', 'ba']);
export function addresseeLeader(kg, leaders) {
  if (!kg) return null;
  const k = ' ' + kg + ' ';
  let best = null, at = 1e9;
  for (const l of leaders || []) {
    const words = norm(l.name).split(' ').filter((w) => w && !ROLE_TOKENS.has(w));
    if (words.length < 2) continue;
    const i = k.indexOf(' ' + words.join(' ') + ' ');
    if (i >= 0 && i < at) { at = i; best = l; }
  }
  return best;
}
