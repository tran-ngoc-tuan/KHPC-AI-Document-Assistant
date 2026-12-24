// Trang ẩn: đọc chữ trong file PDF bằng PDF.js (service worker không chạy được PDF.js)
import * as pdfjs from './lib/pdf.min.mjs';
import { makePdfToText } from './lib/pdftext.js';
pdfjs.GlobalWorkerOptions.workerSrc = chrome.runtime.getURL('lib/pdf.worker.min.mjs');
const pdfToText = makePdfToText(pdfjs);

function b64ToBytes(b64) { const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }

chrome.runtime.onMessage.addListener((msg, _s, send) => {
  if (msg?.type !== 'KHPC_OFFSCREEN_PDF') return;
  pdfToText(b64ToBytes(msg.b64))
    .then(({ text, pages }) => send({ ok: true, text, pages }))
    .catch((e) => send({ ok: false, error: String(e?.message || e) }));
  return true;
});
