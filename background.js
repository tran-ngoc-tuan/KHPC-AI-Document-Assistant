// KHPC AI Document Assistant — service worker
// Mở Side Panel khi cán bộ bấm biểu tượng extension, và thực hiện lời gọi AI
// (gọi từ service worker để không bị chặn CORS bởi trang D-Office).

import { loadSettings, saveSettings } from './lib/defaults.js';
import { isAllowedPage, checkAiEndpoint, aiOriginPattern } from './lib/security.js';
import { runAll, viewerFingerprint, runDistribute, loadPP, savePP, learn, runCapSo, learnCapSoStore } from './lib/pipeline.js';

chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
});
chrome.runtime.onStartup?.addListener(() => {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
});

// Trang ẩn để chạy PDF.js
async function ensureOffscreen() {
  if (await chrome.offscreen.hasDocument?.()) return;
  try {
    await chrome.offscreen.createDocument({ url: 'offscreen.html', reasons: ['WORKERS'], justification: 'Đọc nội dung file PDF văn bản đến' });
  } catch (e) { if (!/single offscreen|already/i.test(String(e?.message))) throw e; }
}
async function parsePdf(b64) {
  await ensureOffscreen();
  return chrome.runtime.sendMessage({ type: 'KHPC_OFFSCREEN_PDF', b64 });
}

let running = false;
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  // Chỉ nhận lệnh từ chính extension này; lệnh từ trang web chỉ nhận khi trang là D-Office
  if (sender.id !== chrome.runtime.id) return;
  const fromExt = String(sender.url || '').startsWith(chrome.runtime.getURL(''));
  if (!fromExt && sender.tab && !isAllowedPage(sender.url || sender.tab.url || '')) { sendResponse?.({ ok: false, error: 'Trang này không phải D-Office của KHPC.' }); return; }
  // Nút "Làm tất cả" trên từng dòng danh sách Văn bản đến qua mạng
  // Nút "AI phân phối" (Văn bản đến chưa chuyển): đọc văn bản, phân loại lĩnh vực, chọn sẵn lãnh đạo
  if (msg?.type === 'KHPC_DISTRIBUTE' && sender.tab) {
    if (running) { sendResponse({ ok: false, error: 'Đang xử lý một văn bản khác, vui lòng chờ.' }); return; }
    running = true;
    const tabId = sender.tab.id;
    (async () => runDistribute(tabId, msg.row, await loadSettings(), {
      parsePdf,
      progress: (m) => chrome.tabs.sendMessage(tabId, { type: 'KHPC_PROGRESS', text: m }, { frameId: sender.frameId || 0 }).catch(() => {}),
    }))()
      .then((r) => sendResponse(r))
      .catch((e) => sendResponse({ ok: false, error: String(e?.message || e) }))
      .finally(() => { running = false; });
    return true;
  }
  // Nút "AI cấp số" (form Chi tiết văn bản cấp số): đọc văn bản, chọn Loại công tác / Sổ / Loại văn bản
  if (msg?.type === 'KHPC_CAPSO' && sender.tab) {
    if (running) { sendResponse({ ok: false, error: 'Đang xử lý một văn bản khác, vui lòng chờ.' }); return; }
    running = true;
    const tabId = sender.tab.id;
    (async () => runCapSo(tabId, await loadSettings(), msg.row || null, {
      parsePdf,
      progress: (m) => chrome.tabs.sendMessage(tabId, { type: 'KHPC_PROGRESS', text: m }, { frameId: sender.frameId || 0 }).catch(() => {}),
    }))()
      .then((r) => sendResponse(r))
      .catch((e) => sendResponse({ ok: false, error: String(e?.message || e) }))
      .finally(() => { running = false; });
    return true;
  }
  // Văn thư bấm Cấp số: ghi nhớ nếu văn thư đã đổi Sổ / Loại văn bản so với đề xuất
  if (msg?.type === 'KHPC_CAPSO_LEARN') {
    learnCapSoStore(msg.key, msg.proposed, msg.final).then(() => sendResponse({ ok: true })).catch(() => sendResponse({ ok: false }));
    return true;
  }
  // Văn thư bấm Chuyển: ghi nhớ lãnh đạo đã chọn cho lĩnh vực này
  if (msg?.type === 'KHPC_LEARN') {
    loadPP().then((pp) => savePP(learn(pp, msg.lv, msg.sel))).then(() => sendResponse({ ok: true })).catch(() => sendResponse({ ok: false }));
    return true;
  }
  if (msg?.type === 'KHPC_FP' && sender.tab) {
    viewerFingerprint(sender.tab.id).then((fp) => sendResponse({ fp })).catch(() => sendResponse({ fp: '' }));
    return true;
  }
  if (msg?.type === 'KHPC_RUN_ALL' && sender.tab) {
    if (running) { sendResponse({ ok: false, error: 'Đang xử lý một văn bản khác, vui lòng chờ.' }); return; }
    running = true;
    const tabId = sender.tab.id;
    (async () => {
      const S = await loadSettings();
      const res = await runAll(tabId, msg.row, S, {
        parsePdf,
        callAI: (settings, messages, images) => callAI(settings, messages, images),
        progress: (m) => chrome.tabs.sendMessage(tabId, { type: 'KHPC_PROGRESS', text: m }, { frameId: sender.frameId || 0 }).catch(() => {}),
      });
      await saveSettings(S); // ghi nhớ lựa chọn
      return res;
    })()
      .then((r) => sendResponse(r))
      .catch((e) => sendResponse({ ok: false, error: String(e?.message || e) }))
      .finally(() => { running = false; });
    return true;
  }
  if (msg?.type === 'AI_CALL') {
    if (!fromExt) { sendResponse({ ok: false, error: 'Không cho phép.' }); return; }
    callAI(msg.settings, msg.messages, msg.images || [])
      .then((text) => sendResponse({ ok: true, text }))
      .catch((e) => sendResponse({ ok: false, error: String(e?.message || e) }));
    return true; // trả lời bất đồng bộ
  }
});

async function callAI(s, messages, images) {
  // Chống lộ lọt: chỉ gửi tới máy chủ AI trong mạng nội bộ
  const why = checkAiEndpoint(s?.endpoint);
  if (why) throw new Error(why);
  if (!(await chrome.permissions.contains({ origins: [aiOriginPattern(s.endpoint)] })))
    throw new Error('Chưa cấp quyền kết nối máy chủ AI nội bộ: vào tab Cấu hình, bấm "Lưu cấu hình" hoặc "Thử kết nối" để cấp quyền.');
  const timeoutMs = (Number(s.timeoutSec) || 90) * 1000;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    if (s.provider === 'anthropic') return await callAnthropic(s, messages, images, ctrl.signal);
    return await callOpenAICompatible(s, messages, images, ctrl.signal);
  } catch (e) {
    if (e?.name === 'AbortError') throw new Error(`AI không phản hồi sau ${timeoutMs / 1000} giây`);
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

// Không gửi cookie, không gửi Referer, KHÔNG đi theo chuyển hướng (tránh bị chuyển tiếp ra máy chủ bên ngoài)
const SAFE_FETCH = { credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error', cache: 'no-store' };

// Chuẩn OpenAI Chat Completions — dùng được cho máy chủ AI nội bộ (vLLM, Ollama,
// LM Studio, LiteLLM...), Azure OpenAI, OpenAI, Gemini (endpoint tương thích OpenAI)...
async function callOpenAICompatible(s, messages, images, signal) {
  let url = (s.endpoint || '').trim();
  if (!url) throw new Error('Chưa cấu hình địa chỉ máy chủ AI (tab Cấu hình).');
  if (!/\/chat\/completions(\?|$)/.test(url)) url = url.replace(/\/+$/, '') + '/chat/completions';

  const msgs = messages.map((m) => ({ ...m }));
  if (images.length) {
    const last = msgs[msgs.length - 1];
    last.content = [
      { type: 'text', text: last.content },
      ...images.map((b64) => ({ type: 'image_url', image_url: { url: `data:image/jpeg;base64,${b64}` } })),
    ];
  }
  const headers = { 'Content-Type': 'application/json' };
  if (s.apiKey) {
    if (s.authHeader === 'api-key') headers['api-key'] = s.apiKey; // Azure OpenAI
    else headers['Authorization'] = `Bearer ${s.apiKey}`;
  }
  const body = { model: s.model, messages: msgs, temperature: 0 };
  if (s.jsonMode) body.response_format = { type: 'json_object' };

  const res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body), signal, ...SAFE_FETCH });
  const raw = await res.text();
  if (!res.ok) throw new Error(`Máy chủ AI báo lỗi ${res.status}: ${raw.slice(0, 300)}`);
  const data = JSON.parse(raw);
  const text = data?.choices?.[0]?.message?.content;
  if (!text) throw new Error('AI trả về rỗng.');
  return Array.isArray(text) ? text.map((p) => p.text || '').join('') : text;
}

// Chuẩn Anthropic Messages — CHỈ qua cổng/proxy AI nội bộ (không gọi thẳng api.anthropic.com)
async function callAnthropic(s, messages, images, signal) {
  const url = (s.endpoint || '').trim();
  if (!url) throw new Error('Chưa cấu hình địa chỉ máy chủ AI nội bộ (tab Cấu hình).');
  const system = messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n\n');
  const rest = messages.filter((m) => m.role !== 'system').map((m) => ({ role: m.role, content: m.content }));
  if (images.length) {
    const last = rest[rest.length - 1];
    last.content = [
      ...images.map((b64) => ({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: b64 } })),
      { type: 'text', text: last.content },
    ];
  }
  const res = await fetch(url, {
    method: 'POST',
    signal,
    ...SAFE_FETCH,
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': s.apiKey || '',
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({ model: s.model, max_tokens: 2000, temperature: 0, system, messages: rest }),
  });
  const raw = await res.text();
  if (!res.ok) throw new Error(`Máy chủ AI báo lỗi ${res.status}: ${raw.slice(0, 300)}`);
  const data = JSON.parse(raw);
  return (data.content || []).map((c) => c.text || '').join('');
}
