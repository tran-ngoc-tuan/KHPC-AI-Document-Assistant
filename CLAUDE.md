# CLAUDE.md

Hướng dẫn cho Claude Code khi làm việc trong repo này.

## Dự án

Extension Chrome/Edge (Manifest V3) hỗ trợ Văn thư KHPC trên D-Office (`https://doffice.cpc.vn`). Extension đọc file PDF của văn bản, nhận dạng bằng bộ quy tắc và điền sẵn form; **văn thư kiểm tra rồi tự bấm nút cuối**.

| Màn hình D-Office | Nút | Message | Hàm trong `lib/pipeline.js` | Nút văn thư tự bấm |
|---|---|---|---|---|
| Nhập văn bản đến qua mạng | ✦ AI tiếp nhận | `KHPC_RUN_ALL` | `runAll` | Lưu |
| Văn bản đến chưa chuyển | ✦ AI phân phối | `KHPC_DISTRIBUTE` | `runDistribute` | Chuyển |
| Danh sách văn bản chờ cấp số | ✦ AI cấp số | `KHPC_CAPSO` | `runCapSo` | Cấp số |

JavaScript thuần: không có bước build, `package.json`, dependency hay bộ test tự động. Chrome nạp thẳng thư mục gốc của repo.

Đặc tả nghiệp vụ chi tiết (bảng sổ, loại văn bản, phân công lãnh đạo, thứ tự xét) nằm trong `HUONG-DAN.md`. Đọc phần liên quan trước khi sửa quy tắc.

## Nguyên tắc bắt buộc

1. **Không bao giờ tự bấm Lưu, Trình, Chuyển hoặc Cấp số.** Số đã cấp không lấy lại được. `pageShowSave` chỉ cuộn tới và làm nổi bật nút. Ngoại lệ đã được chấp nhận: `pageCapSoConfirm` tự tích ô "Xác nhận gửi đơn vị".
2. **Không để nội dung văn bản ra khỏi mạng nội bộ.**
   - Mọi lời gọi AI phải đi qua `callAI` trong `background.js`: `checkAiEndpoint` → kiểm tra quyền → `SAFE_FETCH` (không cookie, không Referer, `redirect: 'error'`). Không nới lỏng các bước này.
   - Không thêm dịch vụ AI công cộng vào `EXTRA_AI_HOSTS`. Không thêm telemetry, CDN hay script từ xa.
   - `pageFetchPdf` chỉ tải file cùng nguồn, `blob:` hoặc `https://*.cpc.vn`.
   - Thông tin chẩn đoán không được chứa nội dung văn bản, trích yếu hay người ký. Chẩn đoán cấp số phải đi qua `capsoDiag` (`lib/capso.js`): chỉ ô trong `DIAG_FIELDS` được chép giá trị.
3. **Mặc định không dùng AI** (`mode: 'rules'`). Tính năng mới phải chạy được khi không có máy chủ AI. Phân phối và cấp số hiện chỉ dùng quy tắc.
4. **Không ghi đè dữ liệu văn thư đã nhập** khi tiếp nhận (`overwriteExisting: false`). Không chắc thì để trống hoặc cảnh báo, không đoán.
5. **Không đưa văn bản thật, API key hay file cấu hình đã xuất vào repo.** Dữ liệu trong `demo/` phải là hư cấu.

## Kiến trúc

```
content.js ──message──> background.js ──> lib/pipeline.js ──executeScript──> lib/page.js (trong trang)
(chèn nút, thông báo)   (service worker)        │
                              │                 └─> analyze / linhvuc / capso / vnenc / pdfsig
                              └─> offscreen.js (PDF.js) ─> lib/pdftext.js
sidepanel.js: luồng thủ công "Làm tất cả" và tab Cấu hình
```

| File | Vai trò |
|---|---|
| `content.js` | Nhận biết màn hình (`PAGES`, `COLS`), chèn nút vào từng dòng, mở văn bản, hiện thông báo, theo dõi nút cuối để ghi nhớ và làm mới danh sách |
| `background.js` | Nhận message, khóa `running` (mỗi lúc một văn bản), gọi AI, tạo trang offscreen |
| `lib/pipeline.js` | Điều phối 3 luồng; `pickPlan` chọn lãnh đạo; `orgKindOf` nhận văn bản Đảng/Công đoàn ở đơn vị |
| `lib/page.js` | Các hàm `page*` chạy trong trang: đọc, tìm ô, điền, làm nổi bật |
| `lib/leaders-dom.js` | Đọc/chọn lãnh đạo trên form Chuyển, dùng chung qua `self.KHPC_LEADERS` |
| `lib/analyze.js` | `ruleExtract` (trích thông tin), `workGroup`, `kyHieuKind`, prompt AI |
| `lib/linhvuc.js` | Từ khóa lĩnh vực (`LINH_VUC`), phân công lãnh đạo (`PHAN_CONG_CONG_TY`) |
| `lib/capso.js` | Danh mục sổ/loại (`CONGTAC`, `SO`, `TYPES`), `classifyIssuer`, `planCapSo`, `capsoChecks` |
| `lib/defaults.js` | Danh sách trường, cấu hình mặc định, chuyển đổi cấu hình cũ |
| `lib/security.js` | Trang được phép chạy, máy chủ AI được phép |
| `lib/vnenc.js`, `lib/pdfsig.js` | Chuyển TCVN3/VNI sang Unicode; đọc chữ ký số |
| `lib/pdf*.min.mjs` | PDF.js 4.10.38, thư viện ngoài: **không sửa**; nâng cấp thì thay cả hai file cùng phiên bản |

Dữ liệu lưu trong `chrome.storage.local`: `khpc_ai_doc_settings` (cấu hình), `khpc_phanphoi` (phân công, lựa chọn đã ghi nhớ), `khpc_capso` (sổ/loại đã ghi nhớ).

## Những chỗ dễ sai

- **Hàm trong `lib/page.js` phải tự chứa toàn bộ mã.** Chrome tuần tự hóa từng hàm rồi chạy trong trang, nên không dùng được import, hằng số hay hàm khác của module. Việc `norm`, `sleep`, `vis` lặp lại trong từng hàm là cố ý, đừng gộp. Tham số và kết quả phải tuần tự hóa được.
- **Chọn đúng world.** Cần đối tượng JS của trang (PDFViewerApplication, jQuery, Kendo…) thì dùng `'MAIN'`. `KHPC_LEADERS` chỉ có ở `'ISOLATED'`.
- **`content.js` và `lib/leaders-dom.js` là script thường (IIFE)**, không dùng `import`/`export`. Trong manifest, `leaders-dom.js` phải đứng trước `content.js`.
- **Script chạy trong mọi iframe.** Kết quả `executeScript` là mảng theo khung; phải lọc hoặc gộp.
- **Form vẽ lại khi đổi sổ/loại.** Phải điền theo thứ tự Loại công tác → Sổ → Loại văn bản, chờ, rồi tìm lại ô. Không giữ tham chiếu phần tử cũ.
- **Tiếp nhận có hai luồng.** `runAll` (nút trên dòng) và `sidepanel.js` (`readDocument` → `analyze` → `fill`) là hai bản riêng. Quy tắc sổ SSN hiện chỉ có trong `runAll`. Khi sửa quy tắc tiếp nhận, xem xét cả hai.
- **Nhận diện Đảng/Công đoàn nằm ở nhiều nơi:** `workGroup` (tiếp nhận, phân phối), `orgKindOf` (phân phối ở đơn vị), `classifyIssuer` (cấp số). Cả ba dùng chung `kyHieuKind`.
- `injectCapSo`/`onCapSo` trong `content.js` không còn được gọi từ bản 1.9.2.

### Tiếng Việt

- So khớp thường qua `norm` (bỏ dấu, chữ thường); từ khóa trong `linhvuc.js` viết không dấu. Các bản `norm` hơi khác nhau giữa các file, hãy xem bản đang dùng.
- Bỏ dấu gây nhầm: "công đoạn"/"công đoàn", "đang bổ sung"/"Đảng bộ". Những chỗ này phải so khớp **có dấu**.
- Dữ liệu D-Office có thể dùng `Ð` (U+00D0) thay cho `Đ` (U+0110). Chuẩn hóa cả hai, và dùng NFC khi so khớp có dấu.
- Với regex có dấu, dùng cờ `u` và `\p{L}`; `\b` không hiểu chữ có dấu.

### Quy tắc nghiệp vụ hay bị phá vỡ

- Số ký hiệu được xét trước tiên: `…/CĐKHPC`, `…/CĐĐMT` là Công đoàn; `…/CĐ-EVNCPC` là **Công điện** (chuyên môn); `…/ĐU` là Đảng.
- Đã có số ký hiệu thì **không dò nội dung** để xác định Đảng/Công đoàn.
- Cấp số: đơn vị ban hành xác định theo khối chữ ký, tên đơn vị đầu văn bản và ký hiệu, không theo nội dung.
- Phân phối ở cấp Công ty: nơi gửi bên ngoài → TGĐ (Đảng, kính gửi HĐQT → CTHĐQT); nội bộ (Điện lực/Xí nghiệp/Trung tâm gửi, xem `senderKind`) kính gửi đúng một phòng → phòng đó, còn lại theo lĩnh vực. Id phòng trong `PHONG_BAN` (`linhvuc.js`) và `DEPT_ROW` (`leaders-dom.js`) phải khớp nhau. Ở đơn vị: Điện lực/Xí nghiệp/Trung tâm chọn người đứng đầu.
- "Số…" và "Sổ…" trong tên sổ là tên thật trên D-Office, không phải lỗi chính tả. Không tự sửa.
- `__BEST__:<tên gốc>|<từ bắt buộc>` và `__ONLY__` trong danh sách ứng viên là cú pháp đặc biệt, do `pageFill` xử lý.

## Kiểm tra thay đổi

Kiểm tra cú pháp (Git Bash):

```bash
for f in *.js lib/*.js; do node --check "$f" || echo "LỖI: $f"; done
```

Các quy tắc là hàm thuần, chạy được bằng Node. Khi sửa quy tắc, thử cả trường hợp mới lẫn các trường hợp dễ nhầm ở trên:

```bash
node --input-type=module -e "
import { kyHieuKind } from './lib/analyze.js';
for (const k of ['12/CĐKHPC', '12/CĐ-EVNCPC', '5-CV/ĐU', '7861/TB-EVNCPC']) console.log(k, kyHieuKind(k));"
# congdoan, congdien, dang, (rỗng)
```

Thử giao diện trên trang mô phỏng:

1. `npx http-server demo -p 8765` (hoặc `python -m http.server 8765` trong thư mục `demo`).
2. Mở `chrome://extensions`, bật chế độ nhà phát triển, **Tải tiện ích đã giải nén**, chọn thư mục gốc của repo.
3. Mở `http://localhost:8765/<trang>`. Sau mỗi lần sửa mã: bấm ↻ ở thẻ extension rồi F5 trang.

| Trang trong `demo/` | Thử |
|---|---|
| `mo-phong-doffice.html` | Tiếp nhận, tài khoản Công ty |
| `mo-phong-den-ssn.html` | Tiếp nhận ở đơn vị (`?acct=cty`: tài khoản Công ty) |
| `mo-phong-phanphoi-cty.html` | Phân phối ở Công ty: bên ngoài, nội bộ, kính gửi phòng (`?dong`, `&tog=svg`, `&tog=text`, `?thieu`) |
| `mo-phong-phanphoi.html` | Phân phối ở Điện lực |
| `mo-phong-phanphoi-xn.html` | Phân phối ở Xí nghiệp (`?dong`, `&tog=svg`, `&tog=text`, `&nhieu`) |
| `mo-phong-capso.html` | Cấp số, 8 văn bản mẫu |

Trang mô phỏng không thay được D-Office thật. Nếu chưa thử trên D-Office, hãy nói rõ khi báo kết quả.

## Các thay đổi thường gặp

- **Đổi phân công lãnh đạo:** `PHAN_CONG_CONG_TY` trong `lib/linhvuc.js` và bảng trong `HUONG-DAN.md`.
- **Thêm lĩnh vực:** `LINH_VUC` và `PHAN_CONG_CONG_TY` (cùng `id`).
- **Thêm sổ/loại cấp số:** `SO`, `TYPES`, `planCapSo` trong `lib/capso.js`. Ghi đúng từng chữ như trên D-Office.
- **Đổi trường tiếp nhận:** `DEFAULT_FIELDS` trong `lib/defaults.js`, và **tăng `DEFAULT_SETTINGS.version`**; nếu không, máy đã cài vẫn dùng giá trị cũ đã lưu.
- **Đổi địa chỉ D-Office:** `ALLOWED_PAGE_HOSTS` trong `lib/security.js` và mọi `matches`/`host_permissions` trong `manifest.json`.

## Phát hành

1. Tăng `version` trong `manifest.json` và ở tiêu đề `HUONG-DAN.md`; cập nhật nội dung hướng dẫn nếu hành vi thay đổi.
2. Kiểm tra như trên, rồi commit.
3. Đóng gói từ commit (Git Bash, thay `X.Y.Z`):

```bash
git -c core.autocrlf=false archive --format=zip --prefix=KHPC-AI-Document-Assistant/ \
  -o "Claude outputs/KHPC-AI-Document-Assistant-vX.Y.Z.zip" HEAD -- . ':!.gitignore' ':!CLAUDE.md'
```

`Claude outputs/` chứa các bản đã phát hành và không đưa lên git. Không xóa hay ghi đè bản cũ.

## Quy ước

- Giao diện, comment, tài liệu và commit viết bằng tiếng Việt. Comment nêu lý do nghiệp vụ, kèm ví dụ văn bản hoặc số bản khi cần.
- Theo phong cách sẵn có: ES module, thụt 2 dấu cách, nháy đơn, có dấu chấm phẩy. Không thêm framework, bundler hay dependency khi chưa được yêu cầu.
- Dữ liệu từ trang hoặc văn bản phải qua `esc()` trước khi đưa vào `innerHTML`.
- Mã chạy trong trang phải chịu được nhiều thư viện giao diện (Ant, PrimeNG, Material, Kendo…): tìm ô theo nhãn hiển thị, tránh selector cứng.
