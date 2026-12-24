// Cấu hình mặc định. Văn thư/IT có thể chỉnh trong tab "Cấu hình" và xuất/nhập file JSON
// để dùng chung cho các máy.
//
// source:
//   ai     – AI (hoặc bộ quy tắc) đọc từ văn bản rồi điền
//   fixed  – luôn điền giá trị cố định (fixedValue)
//   today  – điền ngày hôm nay (dd/mm/yyyy)
//   auto   – để D-Office tự sinh (ví dụ Số đến); extension không ghi đè
//   skip   – không xử lý
// labels: các tên nhãn có thể có trên D-Office — extension tự tìm ô theo nhãn, không cần cấu hình.
// selector: (tùy chọn) bộ chọn CSS gắn cố định bằng nút "Chọn ô" nếu tự tìm không đúng.

export const DEFAULT_FIELDS = [
  {
    key: 'loai_vb_cong_tac', labels: ["loại văn bản công tác", "loại vb công tác", "loại công tác", "văn bản công tác"], label: 'Loại văn bản công tác', type: 'select', source: 'ai',
    selector: '', fixedValue: '', waitAfterMs: 600, skipIfFilled: false,
    defaults: ['1.Công tác chuyên môn', 'Công tác chuyên môn'], candidates: [],
    aiHint: 'Ghi "Công tác Đảng" nếu văn bản liên quan Đảng ủy/tổ chức Đảng (đảng ủy, chi bộ, cấp ủy, đảng viên…); "Công tác công đoàn" nếu liên quan Công đoàn/Liên đoàn lao động/nữ công; còn lại ghi "Công tác chuyên môn".',
  },
  {
    key: 'so_van_ban', labels: ["số văn bản", "sổ văn bản", "sổ vb", "số vb", "sổ đăng ký", "sổ"], label: 'Số văn bản (sổ văn bản đến)', type: 'select', source: 'fixed',
    selector: '', fixedValue: 'Số công văn đến công ty', variants: { congdoan: { value: 'Sổ văn bản đến Công đoàn công ty', candidates: ['Sổ văn bản đến Công đoàn công ty', 'Số công văn đến Công đoàn công ty', 'Sổ văn bản đến Công đoàn', 'Số công văn đến Công đoàn', 'Công văn đến Công đoàn', 'Công đoàn'] } }, waitAfterMs: 1500, skipIfFilled: false,
    candidates: ['Số công văn đến công ty', 'Công văn đến Công ty', 'Số đến Công ty', 'Văn bản đến Công ty', 'đến Công ty', 'Công văn đến', 'Văn bản đến'],
    aiHint: 'Sổ văn bản đến (số công văn đến Công ty). Chọn sổ Công văn đến Công ty. Sau khi chọn, D-Office hiện danh sách Loại văn bản và tự sinh Số đến.',
  },
  {
    key: 'loai_van_ban', labels: ["loại văn bản", "loại vb", "thể loại", "loại"], label: 'Loại văn bản', type: 'select', source: 'fixed',
    selector: '', fixedValue: 'Công văn', variants: { dang: { value: 'Công văn ĐU', candidates: ['Công văn ĐU', 'Công văn Đảng ủy', 'CV ĐU', 'Công văn Đảng'] }, congdoan: { value: 'Công văn CĐ', candidates: ['Công văn CĐ', 'Công văn Công đoàn', 'CV CĐ', 'Công văn CĐCS'] } }, waitAfterMs: 1500, skipIfFilled: false,
    aiHint: 'Thể loại văn bản hành chính: Công văn, Quyết định, Thông báo, Tờ trình, Kế hoạch, Báo cáo, Giấy mời, Hướng dẫn, Chỉ thị, Biên bản...',
  },
  {
    key: 'so_den', labels: ["số đến", "số vào sổ"], label: 'Số đến', type: 'text', source: 'auto',
    selector: '', fixedValue: '', waitAfterMs: 300, skipIfFilled: true,
    aiHint: 'Số đến do D-Office tự sinh theo Loại văn bản; không lấy từ văn bản.',
  },
  {
    key: 'so_ky_hieu', labels: ["số/ký hiệu", "số ký hiệu", "số/kí hiệu", "số kí hiệu", "số hiệu", "ký hiệu", "số hiệu văn bản", "số/ký hiệu văn bản"], label: 'Số/Ký hiệu', type: 'text', source: 'ai',
    selector: '', fixedValue: '', waitAfterMs: 200, skipIfFilled: false,
    aiHint: 'Số và ký hiệu ghi trên văn bản, ví dụ 1234/EVNCPC-KH.',
  },
  {
    key: 'ngay_van_ban', labels: ["ngày văn bản", "ngày ban hành", "ngày vb", "ngày ký", "ngày kí"], label: 'Ngày văn bản', type: 'date', source: 'ai',
    selector: '', fixedValue: '', waitAfterMs: 200, skipIfFilled: false,
    aiHint: 'Ngày ban hành ghi trên văn bản, định dạng dd/mm/yyyy.',
  },
  {
    key: 'ngay_den', labels: ["ngày đến", "ngày nhận"], label: 'Ngày đến', type: 'date', source: 'today',
    selector: '', fixedValue: '', waitAfterMs: 200, skipIfFilled: true,
    aiHint: 'Ngày văn bản đến công ty.',
  },
  {
    key: 'co_quan_ban_hanh', labels: ["cơ quan ban hành", "nơi gửi", "đơn vị ban hành", "nơi ban hành", "cơ quan gửi", "đơn vị gửi", "cơ quan"], label: 'Cơ quan ban hành / Nơi gửi', type: 'text', source: 'ai',
    selector: '', fixedValue: '', waitAfterMs: 200, skipIfFilled: false,
    aiHint: 'Tên cơ quan, đơn vị trực tiếp ban hành văn bản (đơn vị cấp thấp nhất ở góc trên bên trái).',
  },
  {
    key: 'nguoi_ky', labels: ["họ và tên người ký", "người ký văn bản", "họ tên người ký", "họ tên người ký văn bản", "người ký", "người kí"], label: 'Người ký', type: 'text', source: 'ai',
    selector: '', fixedValue: '', waitAfterMs: 200, skipIfFilled: false,
    aiHint: 'Họ tên người ký văn bản.',
  },
  {
    key: 'chuc_vu_nguoi_ky', labels: ["chức vụ người ký văn bản", "chức vụ", "chức vụ người ký"], label: 'Chức vụ người ký', type: 'text', source: 'ai',
    selector: '', fixedValue: '', waitAfterMs: 200, skipIfFilled: false,
    aiHint: 'Chức vụ người ký, kể cả thẩm quyền ký (KT., TL., TUQ.) nếu có.',
  },
  {
    key: 'trich_yeu', labels: ["trích yếu", "trích yếu nội dung", "nội dung trích yếu"], label: 'Trích yếu', type: 'textarea', source: 'ai',
    selector: '', fixedValue: '', waitAfterMs: 200, skipIfFilled: false,
    aiHint: 'Trích yếu nội dung, giữ nguyên câu chữ trên văn bản (thường bắt đầu bằng "V/v" hoặc "Về việc").',
  },
  {
    key: 'do_khan', labels: ["độ khẩn", "mức độ khẩn"], label: 'Độ khẩn', type: 'select', source: 'ai',
    selector: '', fixedValue: '', waitAfterMs: 200, skipIfFilled: false,
    defaults: ['Bình thường', 'Thường'], candidates: [],
    aiHint: 'Thường, Khẩn, Thượng khẩn, Hỏa tốc. Không ghi trên văn bản thì chọn Thường.',
  },
  {
    key: 'do_mat', labels: ["độ bảo mật", "độ mật", "mức độ mật"], label: 'Độ mật', type: 'select', source: 'ai',
    selector: '', fixedValue: '', waitAfterMs: 200, skipIfFilled: false,
    defaults: ['Bình thường', 'Thường'], candidates: [],
    aiHint: 'Thường, Mật, Tối mật, Tuyệt mật. Không ghi trên văn bản thì chọn Thường.',
  },
  {
    key: 'han_xu_ly', labels: ["hạn xử lý", "hạn giải quyết", "thời hạn xử lý", "hạn hoàn thành", "hạn trả lời"], label: 'Hạn xử lý', type: 'date', source: 'ai',
    selector: '', fixedValue: '', waitAfterMs: 200, skipIfFilled: false,
    aiHint: 'Thời hạn báo cáo/thực hiện nêu trong văn bản (dd/mm/yyyy). Không có thì để trống.',
  },
  {
    key: 'so_trang', labels: ["số trang", "số tờ"], label: 'Số trang', type: 'text', source: 'ai',
    selector: '', fixedValue: '', waitAfterMs: 200, skipIfFilled: false,
    aiHint: 'Số trang của văn bản.',
  },
];

export const DEFAULT_SETTINGS = {
  version: 7,
  mode: 'rules', // 'rules' (mặc định, không cần AI) | 'ai' (không dùng AI, chỉ dùng quy tắc nhận dạng)
  ai: {
    provider: 'openai', // 'openai' (chuẩn OpenAI, gồm máy chủ nội bộ) | 'anthropic'
    endpoint: '',
    model: '',
    apiKey: '',
    authHeader: 'bearer', // 'bearer' | 'api-key' (Azure)
    jsonMode: false,
    timeoutSec: 90,
    sendImagesIfScanned: false, // mặc định không gửi ảnh văn bản scan
    maxChars: 16000,
  },
  fill: {
    highlight: true,
    overwriteExisting: false, // false: không ghi đè ô văn thư đã nhập tay
  },
  fields: DEFAULT_FIELDS,
  lastValues: {}, // giá trị văn thư đã chọn lần trước cho các ô chọn
};

import { isInternalAiUrl } from './security.js';

export const STORAGE_KEY = 'khpc_ai_doc_settings';

export async function loadSettings() {
  const got = await chrome.storage.local.get(STORAGE_KEY);
  const s = got[STORAGE_KEY];
  if (!s) return structuredClone(DEFAULT_SETTINGS);
  // bổ sung khóa mới nếu bản cấu hình cũ thiếu
  return sanitizeSettings({
    ...structuredClone(DEFAULT_SETTINGS),
    ...s,
    ai: { ...DEFAULT_SETTINGS.ai, ...(s.ai || {}) },
    fill: { ...DEFAULT_SETTINGS.fill, ...(s.fill || {}) },
    fields: migrateFields(s),
    version: DEFAULT_SETTINGS.version,
    lastValues: s.lastValues || {},
  });
}

// Chống lộ lọt: cấu hình cũ / file cấu hình nhập vào có địa chỉ AI bên ngoài → xóa, quay về chế độ không dùng AI
export function sanitizeSettings(s) {
  if (s.ai && s.ai.endpoint && !isInternalAiUrl(s.ai.endpoint)) {
    s.ai.endpoint = '';
    s.ai.apiKey = '';
    s.mode = 'rules';
  }
  if (s.ai && !s.ai.endpoint) s.mode = 'rules';
  return s;
}

export async function saveSettings(s) {
  await chrome.storage.local.set({ [STORAGE_KEY]: sanitizeSettings(s) });
}

// Bản cấu hình cũ: lấy danh sách trường mới nhất, chỉ giữ lại ô đã gắn tay (selector) và trường tự thêm
function migrateFields(s) {
  const stored = Array.isArray(s.fields) ? s.fields : [];
  if ((s.version || 1) >= DEFAULT_SETTINGS.version && stored.length) {
    return stored.map((f) => ({ ...(DEFAULT_FIELDS.find((d) => d.key === f.key) || {}), ...f }));
  }
  const out = structuredClone(DEFAULT_FIELDS).map((d) => {
    const old = stored.find((f) => f.key === d.key);
    return old && old.selector ? { ...d, selector: old.selector } : d;
  });
  stored.filter((f) => !DEFAULT_FIELDS.some((d) => d.key === f.key)).forEach((f) => out.push(f));
  return out;
}
