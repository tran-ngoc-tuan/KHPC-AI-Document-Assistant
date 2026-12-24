// Trích chữ từ PDF bằng PDF.js: gom theo dòng (toạ độ y), tách cột khi khoảng trống ngang lớn
export function makePdfToText(pdfjs) {
  return async function pdfToText(bytes) {
  const doc = await pdfjs.getDocument({ data: bytes, isEvalSupported: false, useSystemFonts: true }).promise;
  const pages = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const tc = await page.getTextContent({ disableNormalization: true }); // giữ nguyên ký tự font cũ (TCVN3: µ, ­…)
    // gom các mảnh chữ theo dòng (toạ độ y), tách cột khi khoảng trống ngang lớn
    const rows = new Map();
    for (const it of tc.items) {
      if (!it.str) continue;
      const y = Math.round(it.transform[5] / 3) * 3;
      if (!rows.has(y)) rows.set(y, []);
      rows.get(y).push({ x: it.transform[4], w: it.width, s: it.str, fs: Math.hypot(it.transform[0], it.transform[1]) || 10 });
    }
    const lines = [...rows.entries()].sort((a, b) => b[0] - a[0]).map(([, items]) => {
      items.sort((a, b) => a.x - b.x);
      let line = '', end = null;
      for (const it of items) {
        if (end !== null) line += (it.x - end > Math.max(4, it.fs * 0.45)) ? '\n' : (it.x - end > it.fs * 0.12 ? ' ' : '');
        line += it.s; end = it.x + it.w;
      }
      return line;
    });
    pages.push(lines.join('\n').replace(/[ \t]+/g, ' '));
  }
  return { doc, text: pages.join('\n\n').trim(), pages: doc.numPages };
};
}
