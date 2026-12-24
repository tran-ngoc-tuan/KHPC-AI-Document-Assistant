// Chuyển văn bản dùng bảng mã cũ (TCVN3/ABC – font .VnTime, và VNI – font VNI-Times) sang Unicode.
// Văn bản soạn bằng font cũ rồi xuất PDF/ký số: chữ trích ra bị "méo" (VD "Sè", "ngµy", "th¸ng"),
// nên phải chuyển về Unicode trước khi nhận dạng.

const TCVN3 = {
  'µ': 'à', '\u03bc': 'à', '\u039c': 'À', '¸': 'á', '¶': 'ả', '·': 'ã', '¹': 'ạ',
  '¨': 'ă', '»': 'ằ', '¾': 'ắ', '¼': 'ẳ', '½': 'ẵ', 'Æ': 'ặ',
  '©': 'â', 'Ç': 'ầ', 'Ê': 'ấ', 'È': 'ẩ', 'É': 'ẫ', 'Ë': 'ậ',
  '®': 'đ',
  'Ì': 'è', 'Ð': 'é', 'Î': 'ẻ', 'Ï': 'ẽ', 'Ñ': 'ẹ',
  'ª': 'ê', 'Ò': 'ề', 'Õ': 'ế', 'Ó': 'ể', 'Ô': 'ễ', 'Ö': 'ệ',
  '×': 'ì', 'Ý': 'í', 'Ø': 'ỉ', 'Ü': 'ĩ', 'Þ': 'ị',
  'ß': 'ò', 'ã': 'ó', 'á': 'ỏ', 'â': 'õ', 'ä': 'ọ',
  '«': 'ô', 'å': 'ồ', 'è': 'ố', 'æ': 'ổ', 'ç': 'ỗ', 'é': 'ộ',
  '¬': 'ơ', 'ê': 'ờ', 'í': 'ớ', 'ë': 'ở', 'ì': 'ỡ', 'î': 'ợ',
  'ï': 'ù', 'ó': 'ú', 'ñ': 'ủ', 'ò': 'ũ', 'ô': 'ụ',
  '­': 'ư', 'õ': 'ừ', 'ø': 'ứ', 'ö': 'ử', '÷': 'ữ', 'ù': 'ự',
  'ú': 'ỳ', 'ý': 'ý', 'û': 'ỷ', 'ü': 'ỹ', 'þ': 'ỵ',
  '¡': 'Ă', '¢': 'Â', '§': 'Đ', '£': 'Ê', '¤': 'Ô', '¥': 'Ơ', '¦': 'Ư',
};

// VNI: nguyên âm + dấu (2 ký tự) → 1 ký tự Unicode
const VNI_MARK = {
  a: { 'ø': 'à', 'ù': 'á', 'û': 'ả', 'õ': 'ã', 'ï': 'ạ', 'â': 'â', 'à': 'ầ', 'á': 'ấ', 'å': 'ẩ', 'ã': 'ẫ', 'ä': 'ậ', 'ê': 'ă', 'è': 'ằ', 'é': 'ắ', 'ú': 'ẳ', 'ü': 'ẵ', 'ë': 'ặ' },
  e: { 'ø': 'è', 'ù': 'é', 'û': 'ẻ', 'õ': 'ẽ', 'ï': 'ẹ', 'â': 'ê', 'à': 'ề', 'á': 'ế', 'å': 'ể', 'ã': 'ễ', 'ä': 'ệ' },
  o: { 'ø': 'ò', 'ù': 'ó', 'û': 'ỏ', 'õ': 'õ', 'ï': 'ọ', 'â': 'ô', 'à': 'ồ', 'á': 'ố', 'å': 'ổ', 'ã': 'ỗ', 'ä': 'ộ' },
  'ô': { 'ø': 'ờ', 'ù': 'ớ', 'û': 'ở', 'õ': 'ỡ', 'ï': 'ợ' },
  u: { 'ø': 'ù', 'ù': 'ú', 'û': 'ủ', 'õ': 'ũ', 'ï': 'ụ' },
  'ö': { 'ø': 'ừ', 'ù': 'ứ', 'û': 'ử', 'õ': 'ữ', 'ï': 'ự' },
  y: { 'ø': 'ỳ', 'ù': 'ý', 'û': 'ỷ', 'õ': 'ỹ' },
};
const VNI_SINGLE = { 'ô': 'ơ', 'ö': 'ư', 'ì': 'ì', 'í': 'í', 'æ': 'ỉ', 'ó': 'ĩ', 'ò': 'ị', 'î': 'ỵ', 'ñ': 'đ', 'Ñ': 'Đ' };

const TCVN3_HINT = /ng[µ\u03bc]y|ho[µ\u03bc]|th¸ng|n¨m|Sè\s*:|C«ng|c«ng|§iÖn|®iÖn|ViÖt|Céng|hoµ|Hµ|v¨n|b¶n|§éc|lËp|H¹nh|phóc|kÝnh|KÝnh|göi|NguyÔn|Gi¸m|®èc|§èc/g;
const VNI_HINT = /ngaøy|thaùng|naêm|Soá\s*:|Coâng|coâng|Ñieän|ñieän|Vieät|Coäng|Ñoäc|laäp|Haïnh|phuùc|Kính göûi|Nguyeãn|Giaùm|ñoác|Ñoác/g;

export function detectLegacy(text) {
  const t = String(text || '');
  // đã là Unicode tiếng Việt chuẩn thì không chuyển
  const uni = (t.match(/[ạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/g) || []).length;
  const tc = (t.match(TCVN3_HINT) || []).length;
  const vn = (t.match(VNI_HINT) || []).length;
  if (tc >= 2 && tc > uni / 5) return 'tcvn3';
  if (vn >= 2 && vn > uni / 5) return 'vni';
  return null;
}

function fixCase(s) {
  // cả dòng viết bằng font chữ hoa: mọi chữ cái ASCII đều hoa → viết hoa cả dòng
  const asciiLine = s.replace(/[^A-Za-z]/g, '');
  if (asciiLine.length >= 4 && asciiLine === asciiLine.toUpperCase()) return s.toUpperCase();
  // font chữ hoa (.VnTimeH, VNI-TimesH) dùng mã chữ thường cho chữ có dấu:
  // từ có ≥2 chữ cái ASCII và tất cả đều hoa (VD "CéNG", "HOµ") → viết hoa cả từ
  return s.replace(/[\p{L}]+/gu, (w) => {
    const ascii = w.replace(/[^A-Za-z]/g, '');
    return ascii.length >= 2 && ascii === ascii.toUpperCase() ? w.toUpperCase() : w;
  });
}

export function tcvn3ToUnicode(s) {
  let out = '';
  for (const ch of String(s)) out += TCVN3[ch] ?? ch;
  return out.split('\n').map(fixCase).join('\n');
}

export function vniToUnicode(s) {
  const src = String(s);
  let out = '';
  for (let i = 0; i < src.length; i++) {
    const c = src[i], n = src[i + 1];
    const lc = c.toLowerCase();
    const up = c !== lc;
    const m = VNI_MARK[lc];
    if (m && n && m[n.toLowerCase()]) { const r = m[n.toLowerCase()]; out += up ? r.toUpperCase() : r; i++; continue; }
    if (VNI_SINGLE[c]) { out += VNI_SINGLE[c]; continue; }
    if (VNI_SINGLE[lc] && up) { out += VNI_SINGLE[lc].toUpperCase(); continue; }
    out += c;
  }
  return out.split('\n').map(fixCase).join('\n');
}

// Chuyển từng dòng: chỉ chuyển dòng có dấu hiệu bảng mã cũ (văn bản có thể lẫn Unicode, VD phần chữ ký số)
export function toUnicode(text) {
  const kind = detectLegacy(text);
  if (!kind) return { text: String(text || ''), kind: null };
  const conv = kind === 'tcvn3' ? tcvn3ToUnicode : vniToUnicode;
  const lines = String(text).split('\n').map((l) => {
    const hasUni = /[ạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹơưđĐ]/.test(l);
    return hasUni ? l : conv(l);
  });
  return { text: lines.join('\n'), kind };
}
