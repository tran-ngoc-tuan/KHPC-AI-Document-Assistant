// KHPC AI Document Assistant — chính sách chống lộ lọt thông tin (bản 2.2.1)
//
// 1) Extension CHỈ làm việc trên trang D-Office của KHPC (ALLOWED_PAGE_HOSTS).
// 2) Nội dung văn bản CHỈ được gửi tới máy chủ AI trong MẠNG NỘI BỘ:
//    localhost, địa chỉ IP riêng (10.x, 172.16–31.x, 192.168.x), tên miền nội bộ
//    (.local, .lan, .internal, .intranet, .corp, .home.arpa) hoặc tên máy chủ
//    Phòng VTCNTT khai báo trong EXTRA_AI_HOSTS bên dưới.
//    Mọi máy chủ AI trên Internet (OpenAI, Anthropic, Gemini, Azure…) bị chặn cứng,
//    kể cả khi người dùng nhập tay hoặc nhập file cấu hình.
//
// Phòng VTCNTT: muốn cho phép thêm máy chủ AI nội bộ có tên miền riêng
// (VD "ai.khpc.vn" chỉ phân giải trong mạng nội bộ) thì thêm vào EXTRA_AI_HOSTS,
// rồi đóng gói lại extension. Không thêm tên miền của dịch vụ AI công cộng.

export const ALLOWED_PAGE_HOSTS = ['doffice.cpc.vn'];
// Trang thử nghiệm trong thư mục demo (python -m http.server) chạy trên chính máy này
export const DEMO_HOSTS = ['localhost', '127.0.0.1'];

export const EXTRA_AI_HOSTS = [];

const INTERNAL_SUFFIXES = ['.local', '.lan', '.internal', '.intranet', '.corp', '.home.arpa'];

export function isAllowedPage(url) {
  let u;
  try { u = new URL(url); } catch (_) { return false; }
  const h = u.hostname.toLowerCase();
  if (ALLOWED_PAGE_HOSTS.includes(h)) return u.protocol === 'https:';
  if (DEMO_HOSTS.includes(h)) return u.protocol === 'http:' || u.protocol === 'https:';
  return false;
}

function isPrivateIPv4(h) {
  const m = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return false;
  const [a, b] = [Number(m[1]), Number(m[2])];
  if (m.slice(1).some((x) => Number(x) > 255)) return false;
  return a === 10 || a === 127 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
}

function isPrivateIPv6(h) {
  const x = h.replace(/^\[|\]$/g, '').toLowerCase();
  return x === '::1' || /^f[cd][0-9a-f]{0,2}:/.test(x);
}

// Trả về null nếu hợp lệ, hoặc câu báo lỗi nếu bị chặn
export function checkAiEndpoint(url) {
  const s = String(url || '').trim();
  if (!s) return 'Chưa cấu hình địa chỉ máy chủ AI nội bộ.';
  let u;
  try { u = new URL(s); } catch (_) { return 'Địa chỉ máy chủ AI không hợp lệ.'; }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return 'Địa chỉ máy chủ AI phải bắt đầu bằng http:// hoặc https://';
  if (u.username || u.password) return 'Không ghi tài khoản/mật khẩu trong địa chỉ máy chủ AI.';
  const h = u.hostname.toLowerCase();
  const ok = h === 'localhost' || isPrivateIPv4(h) || isPrivateIPv6(h)
    || INTERNAL_SUFFIXES.some((sfx) => h.endsWith(sfx))
    || EXTRA_AI_HOSTS.some((x) => h === x.toLowerCase());
  if (!ok) return `Bị chặn để chống lộ lọt văn bản: "${h}" không phải máy chủ AI trong mạng nội bộ KHPC. Chỉ dùng máy chủ AI nội bộ (IP 10.x / 172.16–31.x / 192.168.x, localhost, tên miền .local…).`;
  return null;
}

export function isInternalAiUrl(url) { return checkAiEndpoint(url) === null; }

// Mẫu quyền (match pattern) cho máy chủ AI, VD "http://10.1.2.3/*"
export function aiOriginPattern(url) {
  const u = new URL(String(url).trim());
  return `${u.protocol}//${u.hostname}/*`;
}
