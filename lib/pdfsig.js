// Đọc thông tin chữ ký số trong file PDF (không cần thư viện ngoài):
//  - /Name, /M (thời gian ký), /Reason, /Location của từ điển chữ ký
//  - Tên chủ thể (CN) trong chứng thư số nằm ở /Contents
// Dùng để bổ sung Người ký / Ngày ký khi nội dung văn bản không đọc được (bản scan, font lỗi…).

function latin1(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return s;
}

function decodePdfString(raw) {
  // raw: nội dung giữa ( ) đã bỏ ngoặc, hoặc chuỗi hex
  let bytes = [];
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i];
    if (c === '\\') {
      const n = raw[++i];
      if (/[0-7]/.test(n)) { let o = n; while (o.length < 3 && /[0-7]/.test(raw[i + 1])) o += raw[++i]; bytes.push(parseInt(o, 8)); }
      else bytes.push({ n: 10, r: 13, t: 9, b: 8, f: 12 }[n] ?? n.charCodeAt(0));
    } else bytes.push(c.charCodeAt(0));
  }
  return decodeBytes(bytes);
}
function decodeHex(hex) {
  const h = hex.replace(/[^0-9a-f]/gi, '');
  const bytes = [];
  for (let i = 0; i + 1 < h.length; i += 2) bytes.push(parseInt(h.slice(i, i + 2), 16));
  return decodeBytes(bytes);
}
function decodeBytes(bytes) {
  if (bytes[0] === 0xfe && bytes[1] === 0xff) {
    let s = ''; for (let i = 2; i + 1 < bytes.length; i += 2) s += String.fromCharCode((bytes[i] << 8) | bytes[i + 1]); return s;
  }
  try { return new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(bytes)); }
  catch (_) { return String.fromCharCode(...bytes); }
}

function readStringAfter(win, key) {
  const m = win.match(new RegExp('\\/' + key + '\\s*(\\((?:\\\\.|[^\\\\)])*\\)|<[0-9A-Fa-f\\s]*>)'));
  if (!m) return '';
  const v = m[1];
  return v[0] === '(' ? decodePdfString(v.slice(1, -1)) : decodeHex(v.slice(1, -1));
}

// Lấy các CN (2.5.4.3) trong chứng thư (DER, dạng hex)
function certCNs(hex) {
  const out = [];
  const h = hex.toLowerCase();
  let i = h.indexOf('0603550403');
  while (i >= 0 && out.length < 12) {
    const p = i + 10;
    const tag = parseInt(h.slice(p, p + 2), 16);
    let len = parseInt(h.slice(p + 2, p + 4), 16), q = p + 4;
    if (len === 0x81) { len = parseInt(h.slice(q, q + 2), 16); q += 2; }
    const bytes = [];
    for (let k = 0; k < len; k++) bytes.push(parseInt(h.slice(q + k * 2, q + k * 2 + 2), 16));
    let s;
    if (tag === 0x1e) { s = ''; for (let k = 0; k + 1 < bytes.length; k += 2) s += String.fromCharCode((bytes[k] << 8) | bytes[k + 1]); }
    else s = decodeBytes(bytes);
    if (s && !out.includes(s)) out.push(s.trim());
    i = h.indexOf('0603550403', q);
  }
  return out;
}

const IS_CA = /\b(CA|Certification|Authority|Root|Chứng thực|chung thuc|phục vụ|phuc vu|Viettel-CA|VNPT|BKAV|FPT|MISA|NewTel|SmartSign|CA2|EasyCA|Vina-CA|VGCA)\b/i;
const IS_ORG = /(công ty|cong ty|tổng công ty|tập đoàn|trung tâm|ủy ban|uỷ ban|ubnd|sở |bộ |cục |ban |phòng |điện lực|dien luc|văn phòng|chi nhánh|ngân hàng|trường|viện|đảng|đoàn|EVN|CPC|PC[A-Z]|\bTCT\b|corporation|company)/i;

export function readSignatures(bytes) {
  const s = latin1(bytes);
  const sigs = [];
  let i = s.indexOf('/ByteRange');
  while (i >= 0 && sigs.length < 10) {
    // phạm vi đúng đối tượng chứa từ điển chữ ký: từ "obj" trước đó tới "endobj" sau đó
    const objStart = s.lastIndexOf('obj', i);
    const objEnd = s.indexOf('endobj', i);
    const win = s.slice(objStart > 0 && i - objStart < 200000 ? objStart : Math.max(0, i - 3000), objEnd > 0 && objEnd - i < 200000 ? objEnd : i + 3000);
    const name = readStringAfter(win, 'Name');
    const reason = readStringAfter(win, 'Reason');
    const location = readStringAfter(win, 'Location');
    const mm = readStringAfter(win, 'M').match(/D:(\d{4})(\d{2})(\d{2})/);
    const cm = win.match(/\/Contents\s*<([0-9A-Fa-f]+)>/);
    const cns = cm ? certCNs(cm[1]).filter((x) => !IS_CA.test(x)) : [];
    sigs.push({
      name: name.trim(), reason: reason.trim(), location: location.trim(),
      date: mm ? `${mm[3]}/${mm[2]}/${mm[1]}` : '',
      subject: cns[0] || '',
    });
    i = s.indexOf('/ByteRange', i + 10);
  }
  // bỏ trùng
  const seen = new Set();
  return sigs.filter((x) => { const k = x.name + x.subject + x.date; if (seen.has(k)) return false; seen.add(k); return true; });
}

// Chọn người ký (cá nhân) và cơ quan ký trong danh sách chữ ký
export function summarizeSignatures(sigs) {
  const person = (n) => n && !IS_ORG.test(n) && !IS_CA.test(n) && n.split(/\s+/).length >= 2 && n.split(/\s+/).length <= 6 && !/\d|@/.test(n);
  let signer = '', signerDate = '', org = '';
  for (const g of sigs) {
    for (const cand of [g.name, g.subject]) {
      const c = (cand || '').replace(/^(CN=)/, '').trim();
      if (!signer && person(c)) { signer = c; signerDate = g.date; }
      if (!org && c && IS_ORG.test(c)) org = c;
    }
  }
  const firstDate = (sigs.find((g) => g.date) || {}).date || '';
  return { signer, signerDate: signerDate || firstDate, org, count: sigs.length };
}
