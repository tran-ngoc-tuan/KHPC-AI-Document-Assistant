# KHPC AI Document Assistant v2.3.1 — Hướng dẫn sử dụng

Extension đọc văn bản đến đang mở trên D-Office và **tự điền sẵn** thông tin vào form *Văn bản đến qua mạng*.
Không cần cấu hình: extension tự tìm các ô trên form theo tên nhãn, tự phân tích nội dung văn bản (không cần AI).
Văn thư chỉ kiểm tra rồi **tự nhấn Lưu** — extension không bao giờ tự Lưu, Trình hay Chuyển xử lý.

## Cập nhật từ bản cũ
Giải nén bản mới đè lên thư mục cũ → mở `chrome://extensions` → bấm nút ↻ (Tải lại) ở thẻ KHPC AI Document Assistant → tải lại trang D-Office (F5).

## Cài đặt (một lần, khoảng 1 phút)
1. Giải nén `KHPC-AI-Document-Assistant.zip` vào thư mục cố định, ví dụ `C:\KHPC\AI-Doc\` (không xóa thư mục này sau khi cài).
2. Mở Chrome, gõ vào thanh địa chỉ: `chrome://extensions` (Edge: `edge://extensions`).
3. Bật **Chế độ dành cho nhà phát triển** (góc trên bên phải).
4. Bấm **Tải tiện ích đã giải nén** → chọn thư mục `KHPC-AI-Document-Assistant` vừa giải nén.
5. Bấm biểu tượng mảnh ghép 🧩 trên thanh công cụ → ghim **KHPC AI Document Assistant**.

## Sử dụng hằng ngày (chỉ 2 thao tác)
1. Vào D-Office → **Nhập văn bản đến qua mạng**. Cuối mỗi dòng, ở cột **Đơn vị gửi**, có nút **✦ AI tiếp nhận** (nút chỉ có ở trang này).
2. Bấm **✦ AI tiếp nhận** ở dòng cần vào sổ. Extension tự:
   - mở văn bản, đọc file PDF;
   - lấy **Ký hiệu, Trích yếu, Ngày VB, Hạn trả lời, Đơn vị gửi** ngay từ dòng danh sách;
   - điền Loại văn bản công tác, Số văn bản, Loại văn bản (D-Office tự sinh Số đến), Người ký, Chức vụ, Số trang…;
   - cuộn tới nút **Lưu** và làm nổi bật (viền xanh, nhãn "Kiểm tra xong, bấm Lưu").
   Góc trái dưới màn hình hiện thông báo tiến trình và các ô cần kiểm tra.
3. Văn thư kiểm tra (ô viền vàng = Extension đã điền), sửa nếu cần rồi bấm **Lưu**.
   Lưu thành công (form đóng) → danh sách **tự làm mới**. Nếu D-Office báo thiếu thông tin, form giữ nguyên để văn thư bổ sung.

Cách cũ vẫn dùng được: mở văn bản → bấm biểu tượng Extension → **⚡ Làm tất cả** trong khung bên phải.

## Phân phối văn bản (nút ✦ AI phân phối)
Ở menu **Phân phối văn bản** (danh sách *Văn bản đến chưa chuyển*), cuối mỗi dòng (cột **Nơi gửi**) có nút **✦ AI phân phối** (màu tím – xanh).
1. Bấm nút → Extension mở văn bản, đọc file PDF, xác định **lĩnh vực** (Kỹ thuật – Vận hành, Kinh doanh, Đầu tư – Xây dựng, Tài chính, Tổ chức – Nhân sự, An toàn – PCTT, CNTT, Pháp chế – Thanh tra, Đảng, Đoàn thể, HĐQT, Tổng hợp).
2. Extension **chọn sẵn lãnh đạo** trong *Khối lãnh đạo*, hoặc phòng trong *Khối phòng ban* (Chủ trì / Phối hợp / Xem để biết) và **làm sáng nút Chuyển**. Góc trái dưới hiện lĩnh vực và lãnh đạo được đề xuất.
3. Văn thư kiểm tra, đổi lãnh đạo nếu cần rồi **tự bấm Chuyển**. Chuyển xong, danh sách tự làm mới.

Cách chọn lãnh đạo Chủ trì (bản 2.0) — Extension tự nhận cấp theo danh sách lãnh đạo của tài khoản đang đăng nhập:

**Cơ quan Công ty** (danh sách có CTHĐQT / TGĐ / PTGĐ) — từ bản 2.3.0, xét **đơn vị gửi** trước:

| Văn bản đến | Chủ trì |
|---|---|
| Văn bản **Đảng** (mọi nơi gửi) | CTHĐQT Nguyễn Cao Ký — không thay đổi |
| **Bên ngoài**, *Kính gửi: Hội đồng quản trị* / Chủ tịch HĐQT (bản 2.3.1) | CTHĐQT Nguyễn Cao Ký |
| **Bên ngoài** còn lại: nơi gửi không phải Điện lực, Xí nghiệp, Trung tâm trực thuộc Công ty | **TGĐ Nguyễn Hải Đức**, mọi lĩnh vực, kể cả Công đoàn cấp trên, và văn bản về cổ đông hoặc gửi Người đại diện phần vốn nếu không kính gửi HĐQT |
| **Nội bộ** (Điện lực, Xí nghiệp, Trung tâm trực thuộc gửi), *Kính gửi: Tổng giám đốc* | **TGĐ Nguyễn Hải Đức** |
| **Nội bộ**, *Kính gửi* đích danh **một** phòng | **Phòng đó** (bảng dưới), không chọn Phối hợp / Xem để biết |
| **Nội bộ**, *Kính gửi* **nhiều nơi**, Công ty nói chung, hoặc không đọc được nơi nhận | Theo **lĩnh vực** (bảng phân công phía dưới) |

| Kính gửi | Phòng chủ trì trên form |
|---|---|
| Ban Chấp hành / Ban Thường vụ (BTV) Công đoàn Công ty | CÔNG ĐOÀN CÔNG TY |
| Phòng Điều độ | Phòng Điều độ |
| Phòng Tổ chức - Nhân sự | Phòng Tổ chức và Nhân sự |
| Phòng Kinh doanh | Phòng Kinh doanh |
| Phòng Tài chính Kế toán | Phòng Tài chính Kế toán |
| Phòng Viễn thông và Công nghệ thông tin | Phòng Viễn thông và Công Nghệ Thông Tin |
| Phòng Kỹ thuật | Phòng Kỹ thuật |
| Phòng An toàn | Phòng An toàn |
| Văn phòng Công ty | Văn phòng |
| Phòng Kế hoạch | Phòng Kế hoạch |
| Phòng Quản lý đầu tư | Phòng Quản lý Đầu tư |
| Phòng Pháp chế | Phòng Pháp chế |
| Ban Quản lý dự án | Ban Quản lý dự án |

- Thông báo góc trái dưới ghi rõ đơn vị gửi là **nội bộ** hay **bên ngoài** để văn thư đối chiếu.
- "Trung tâm …" / "Xí nghiệp …" của cơ quan khác (VD Trung tâm Y tế, Trung tâm Điều độ HTĐ miền Trung) là bên ngoài: Extension xét dòng tên Công ty ở đầu văn bản.
- Không thấy dòng phòng trên form → chọn lãnh đạo theo lĩnh vực và báo trong thông báo.
- Văn bản scan (không có lớp chữ) không đọc được *Kính gửi* → văn bản nội bộ được phân phối theo lĩnh vực.
- Phối hợp / Xem để biết của văn bản bên ngoài được ghi nhớ riêng, không lẫn với văn bản nội bộ.
- Thử: `demo/mo-phong-phanphoi-cty.html`.

**Văn bản nội bộ theo lĩnh vực** — căn cứ *Quy định phân công nhiệm vụ, trách nhiệm và quyền hạn trong Ban TGĐ, KTT* (hiệu lực 01/9/2026), đã cài sẵn:

| Lĩnh vực của văn bản | Chủ trì | Căn cứ |
|---|---|---|
| Đầu tư – Xây dựng, đấu thầu, tư vấn xây dựng; KPI | PTGĐ Nguyễn Tấn Lực | Điều 15 |
| Kỹ thuật – Vận hành – Điều độ, SCL, vật tư; An toàn – PCCC – PCTT; Đào tạo; KHCN – Sáng kiến – ISO – Môi trường; Quân sự – Quốc phòng | PTGĐ Nguyễn Đặng Thanh Lợi | Điều 16 |
| Kinh doanh – Dịch vụ khách hàng, đo đếm; CNTT – Viễn thông – Chuyển đổi số, website; SXKD khác, năng lượng mới; Vì sự tiến bộ phụ nữ | PTGĐ Nguyễn Chí Diễu | Điều 17 |
| Tổ chức – Nhân sự – Tiền lương – Thi đua; Tài chính – Kế toán; Pháp chế – Kiểm tra – Khiếu nại; Tổng hợp – Hành chính; Công đoàn – Đoàn thể | TGĐ Nguyễn Hải Đức | Điều 14, 10 |
| **Công tác Đảng**; **HĐQT – Cổ đông** (trích yếu nói về HĐQT/cổ đông, hoặc *Kính gửi: Hội đồng quản trị*); **Kính gửi: Người đại diện phần vốn** | CTHĐQT Nguyễn Cao Ký | ưu tiên cao nhất |
| **Văn bản chung chung**: không rõ lĩnh vực, chỉ mang tính tổng hợp – hành chính, trích yếu không nêu lĩnh vực, hoặc liên quan nhiều lĩnh vực của các PTGĐ khác nhau | TGĐ Nguyễn Hải Đức | — |

Thứ tự xét với văn bản nội bộ không kính gửi riêng TGĐ hoặc một phòng: **(0) Kính gửi đích danh** — văn bản ghi *Kính gửi* một lãnh đạo bằng **họ tên** (VD "Kính gửi: Phó Tổng giám đốc Nguyễn Đặng Thanh Lợi") → chính lãnh đạo đó chủ trì; (1) Đảng / HĐQT / Người đại diện phần vốn → CTHĐQT; (2) văn bản chung chung → TGĐ; (3) lĩnh vực cụ thể → lãnh đạo chủ trì theo bảng trên. Văn bản Đảng được nhận theo đơn vị ban hành, số ký hiệu và trích yếu — văn bản chuyên môn chỉ nhắc "đảng viên" trong nội dung không bị tính là văn bản Đảng.

Văn bản chỉ được coi là *liên quan nhiều lĩnh vực* (→ TGĐ) khi **trích yếu** nêu các lĩnh vực đó ngang nhau. Ví dụ "hoán chuyển MBA … dự án JCM" là văn bản **Kỹ thuật** (chữ "dự án" chỉ là tên nguồn gốc thiết bị), không phải Đầu tư. Từ khóa Kỹ thuật có thêm: MBA, máy biến áp, quá tải, đại tu, hoán chuyển, nâng công suất.

Extension tìm lãnh đạo theo **họ tên**, nên D-Office ghi chức danh thế nào cũng nhận đúng. Khi phân công thay đổi, đổi ở tab Cấu hình (mục *Phân phối văn bản*) hoặc báo Phòng VTCNTT cập nhật Extension.

**Điện lực / Xí nghiệp / Trung tâm** — luôn chọn **người đứng đầu**, không phụ thuộc nội dung văn bản:
- Chọn **TĐL** (Điện lực), **TXN** (Xí nghiệp), **TTT** (Trung tâm).
- Khuyết cấp trưởng → **PTPT** (cấp phó ghi "phụ trách", hoặc người phụ trách khai báo ở tab Cấu hình); không có thì **cấp phó đầu tiên trong danh sách** (VD Điện lực Cam Lâm: PTĐL Nguyễn Hoàng Thiên Ca).
- Chức danh được nhận ở mọi cách ghi: có hoặc không có dấu chấm (*TĐL. …*, *TĐL …*), kể cả chữ "Ð" gõ bằng bảng mã khác. PTĐL / PTXN / PTTT không bị nhận nhầm là cấp trưởng.
- **Văn bản công tác Đảng / Công đoàn** (bản 2.2.5): chuyển cho **Phòng ban** tương ứng trên form:
  - Văn bản Đảng (nơi gửi/trích yếu/đầu văn bản có *Đảng*, *chi bộ*, *cấp ủy*; ký hiệu *…/ĐU*; hoặc nội dung nhắc từ 2 lần) → **Chủ trì: "Chi bộ Điện lực …"** (Chi bộ Xí nghiệp / Trung tâm…).
  - Văn bản Công đoàn (*Công đoàn*, *Liên đoàn Lao động*, *nữ công*) → **Chủ trì: "Công đoàn Điện lực …"**.
  - **Chỉ** Chi bộ / Công đoàn làm Chủ trì: **không** Phối hợp, **không** Xem để biết, **không** chọn lãnh đạo.
  - Nhận diện so khớp **có dấu**: "đang bổ sung", "công đoạn", "chi bổ sung" không bị nhầm; tên Công đoàn chỉ có trong "Nơi nhận" không tính.
  - Dòng *Chi bộ …* / *Công đoàn …* nằm **bên trong nhóm "Khối phòng ban"** (phải sổ nhóm ra mới thấy). Extension (bản 2.2.8) tự **sổ nhóm Khối phòng ban** — thử lần lượt nút mũi tên / biểu tượng / tên nhóm và kiểm tra nhóm đã sổ ra — rồi **cuộn danh sách** để tìm dòng. Extension **không** tích ô Chủ trì của cả "Khối phòng ban". VD Xí nghiệp lưới điện cao thế: *Chi bộ Xí nghiệp lưới điện cao thế*, *Công đoàn Xí nghiệp*.
  - Không tìm thấy dòng Chi bộ / Công đoàn (đã cuộn hết danh sách) → chọn người đứng đầu và báo trong thông báo.
  - Thử: `demo/mo-phong-phanphoi.html` (Điện lực), `demo/mo-phong-phanphoi-xn.html` (Xí nghiệp, danh sách cuộn; thêm `?dong` để nhóm Phòng ban thu gọn, `&tog=svg` hoặc `&tog=text` để đổi kiểu nút sổ, `&nhieu` để nhóm nằm dưới phải cuộn).

Phối hợp / Xem để biết: Extension ghi nhớ lựa chọn của văn thư khi bấm Chuyển và đề xuất lại cho văn bản cùng lĩnh vực.

**Đổi phân công (khi cần):** tab **Cấu hình** → mục *Phân phối văn bản* → chọn lãnh đạo cho lĩnh vực cần đổi → **Lưu phân công** → **Xuất cấu hình** để chép sang máy khác. Để "Theo QĐ" là dùng phân công đã cài sẵn.

## Cấp số văn bản đi (nút ✦ AI cấp số) — mới ở bản 1.9
Vào **Danh sách văn bản chờ cấp số**. Cuối mỗi dòng, ở cột **Nơi nhận**, có nút **✦ AI cấp số** (màu cam – hồng).
1. Bấm nút → Extension mở văn bản, đọc file PDF và xác định thể loại văn bản (theo tên loại IN HOA trên văn bản: KẾ HOẠCH, QUYẾT ĐỊNH, BÁO CÁO, GIẤY MỜI, TỜ TRÌNH, NGHỊ QUYẾT, CHƯƠNG TRÌNH (CÔNG TÁC), GIẤY ỦY QUYỀN, CÔNG ĐIỆN, BIÊN BẢN / BẢN CAM KẾT…). Văn bản không có tên loại (có dòng V/v) là **Công văn**.
2. Extension chọn lần lượt: **Loại công tác** (ô góc trên, VD *1.Công tác chuyên môn*) → **Sổ văn bản** → **Loại văn bản**. D-Office tự sinh **Số đi** và **Số ký hiệu**.
3. Extension **kiểm tra** và báo ở góc trái dưới nếu có điểm cần xem lại:
   - Ký hiệu ghi trên văn bản (VD `…/TB-KHPC`) khác Số ký hiệu D-Office sinh ra;
   - Loại văn bản người soạn chọn khác thể loại của văn bản;
   - Lãnh đạo ký trên D-Office khác người ký trong văn bản;
   - Trích yếu trống hoặc khác văn bản (trống thì Extension điền sẵn từ văn bản);
   - Văn bản ghi Khẩn / Hỏa tốc / Mật; D-Office chưa sinh Số đi.
4. Extension **tự tích ô "Xác nhận gửi đơn vị"** (viền vàng), rồi làm nổi bật nút **Cấp số**. Văn thư kiểm tra, sửa nếu cần (bỏ tích nếu không gửi đơn vị), rồi **tự bấm Cấp số**. Extension **không bao giờ tự bấm Cấp số**. Cấp số xong, danh sách tự làm mới.

Nếu Sổ / Loại văn bản chưa được chọn, hoặc thông báo ghi *Chưa đọc được nội dung văn bản*: bấm **📋 Sao chép thông tin chẩn đoán** trong thông báo → dán (Ctrl+V) gửi Phòng VTCNTT để chỉnh. Từ bản 2.2.12, thông tin này chỉ gồm lựa chọn ở các ô Loại công tác / Sổ / Loại văn bản / Độ mật / Độ khẩn và cấu trúc form; **không** chép trích yếu, lãnh đạo ký, số ký hiệu hay tên file đính kèm.

**Cách nhận diện đơn vị ban hành** (bản 1.9.3) — chỉ xét người ký, tên đơn vị ở đầu văn bản và ký hiệu; **không dò trong nội dung**:
1. **Người ký** (khối chữ ký cạnh "Nơi nhận"): *Tổng giám đốc* (kể cả KT./TL./Q. Tổng giám đốc) → văn bản **Công ty**, công tác chuyên môn — dù nội dung có nhắc Đảng, HĐQT. *TM. Hội đồng quản trị / Chủ tịch* hoặc *TM. Nhóm người đại diện vốn của EVNCPC / Người đại diện phụ trách chung* → HĐQT (văn bản thường → *Sổ công văn đi HĐQT / Công văn HĐQT*; QUYẾT ĐỊNH → *Quyết định HĐQT*); *Ban kiểm soát* → BKS; *Đảng ủy / Bí thư* → Công tác đảng; *Công đoàn* → Công tác Công đoàn.
2. **Tên đơn vị ở góc trên trái** (ĐẢNG BỘ…, CÔNG ĐOÀN…, HỘI ĐỒNG QUẢN TRỊ, ĐIỆN LỰC NINH HÒA…).
3. **Ký hiệu** văn bản (…/ĐU, …-HĐQT, …-BKS).
4. Quyết định / Nghị quyết có dòng thẩm quyền "HỘI ĐỒNG QUẢN TRỊ CÔNG TY CỔ PHẦN ĐIỆN LỰC KHÁNH HÒA" → HĐQT. Công văn "Kính gửi: Ông Tổng giám đốc Công ty" do **Chủ tịch** ký → Công văn HĐQT. *Kính gửi Hội đồng quản trị* (Công ty trình HĐQT) **không** phải văn bản HĐQT.
5. Văn bản của đơn vị trực thuộc (SSN): tên Điện lực / Xí nghiệp / Trung tâm nằm **dưới** dòng tên Công ty. Dòng cấp trên "TỔNG CÔNG TY ĐIỆN LỰC MIỀN TRUNG" ở đầu văn bản **không** bị hiểu là Điện lực trực thuộc.
6. Không thuộc các trường hợp trên → văn bản Công ty.

Thông báo góc trái dưới có dòng **Nhận diện: …** cho biết Extension căn cứ vào đâu.

Cách chọn Sổ / Loại văn bản — **Công ty** (theo mô tả nghiệp vụ của Phòng VTCNTT):

| Văn bản | Sổ văn bản | Loại văn bản |
|---|---|---|
| Công văn bình thường | Sổ công văn đi Công ty | Công văn |
| KẾ HOẠCH / BÁO CÁO / TỜ TRÌNH / NGHỊ QUYẾT / CHƯƠNG TRÌNH / GIẤY ỦY QUYỀN / CÔNG ĐIỆN | Sổ công văn đi Công ty | cùng tên loại |
| GIẤY MỜI | Sổ công văn đi Công ty | Giấy Mời công tác chuyên môn |
| BIÊN BẢN, BẢN CAM KẾT | Sổ công văn đi Công ty | Biên bản |
| QUYẾT ĐỊNH do **Tổng giám đốc ký** (kể cả KT./TL./Q. TGĐ) hoặc có dòng "TỔNG GIÁM ĐỐC CÔNG TY CỔ PHẦN ĐIỆN LỰC KHÁNH HÒA" | Sổ Quyết định Công ty | Quyết định |
| Có "Kính gửi: Ông Tổng giám đốc Công ty" (HĐQT gửi TGĐ) | Sổ Công văn đi HĐQT | Công văn HĐQT |
| QUYẾT ĐỊNH có dòng "HỘI ĐỒNG QUẢN TRỊ CÔNG TY CỔ PHẦN ĐIỆN LỰC KHÁNH HÒA" | Sổ Công văn đi HĐQT | Quyết định HĐQT |
| NGHỊ QUYẾT của HĐQT | Sổ Công văn đi HĐQT | Nghị quyết HĐQT |
| Của Ban kiểm soát | Sổ Công văn đi BKS | Công văn / Tờ trình / Kế hoạch / Chương trình / Báo cáo BKS |

- **Đơn vị trực thuộc (Điện lực, Xí nghiệp, Trung tâm)**: cùng quy tắc, nhưng chọn sổ và loại văn bản **có cụm từ SSN** (VD *Công văn SSN*). Extension nhận ra văn bản của đơn vị qua tên đơn vị ở góc trên trái (VD "ĐIỆN LỰC NINH HÒA"). Nếu tài khoản đăng nhập là của đơn vị, Extension cũng tự chọn mục có chữ SSN gần giống nhất.
- Văn bản Đảng ủy / Công đoàn / Đoàn thanh niên: Extension chọn Loại công tác tương ứng (2, 3, 5, 6), rồi chọn sổ và loại văn bản có tên Đảng ủy (ĐU) / Công đoàn (CĐ) / Đoàn; nếu danh sách chỉ có một sổ thì chọn luôn sổ đó.
- **Ghi nhớ**: nếu văn thư sửa Sổ hoặc Loại văn bản trước khi bấm Cấp số, lần sau Extension đề xuất lại theo cách văn thư đã sửa cho cùng thể loại văn bản.

## Cách Extension làm việc với form "Nhập văn bản đến qua mạng"
- **Số văn bản**: chọn *Số công văn đến công ty* → D-Office hiện danh sách **Loại văn bản** → Extension chọn *Công văn* → D-Office tự sinh **Số đến**. (Đổi giá trị cố định này trong tab Cấu hình → Nâng cao nếu cần.)
- **Điện lực / Xí nghiệp / Trung tâm nhận văn bản của Công ty** (ký hiệu có **KHPC**, VD `5744/KHPC-KT`, `812/QĐ-KHPC`): Loại văn bản công tác = *Công tác chuyên môn*, Số văn bản = *Sổ công văn đến SSN*, Loại văn bản = *Công văn SSN*. Tài khoản Công ty không có sổ SSN nên vẫn chọn sổ/loại thường như trước. Thử: `demo/mo-phong-den-ssn.html` (thêm `?acct=cty` để mô phỏng tài khoản Công ty).
- **Văn bản Công đoàn** (đơn vị gửi / ký hiệu / nội dung là của Công đoàn): Loại văn bản công tác = *Công tác công đoàn*; ở Điện lực / Xí nghiệp / Trung tâm: Số văn bản = *Sổ công văn đến công đoàn SSN*, Loại văn bản = *CĐ Công văn SSN* (tài khoản Công ty: sổ/loại công đoàn của Công ty như trước). Chữ "công đoạn" (bước công việc) không bị nhầm là Công đoàn.
- **Nhận diện theo số ký hiệu** (bản 2.2.9, bổ sung CĐĐMT ở 2.2.10 — xét **trước tiên**, áp dụng cho Nhập văn bản đến, AI phân phối và AI cấp số):

  | Số ký hiệu | Là | Loại văn bản công tác |
  |---|---|---|
  | `…/CĐKHPC` (viết liền, không gạch nối) | Văn bản **Công đoàn** Công ty | Công tác công đoàn |
  | `…/-CĐĐMT` (cũng nhận `…/CĐĐMT`, `…-CĐĐMT`) | Văn bản **Công đoàn** Điện lực miền Trung | Công tác công đoàn |
  | `…/CĐ-EVNCPC`, `…/CĐ-KHPC` (có gạch nối) | **Công điện** (NĐ 30: "CĐ" = Công điện) | Công tác **chuyên môn** — kể cả khi nội dung có nhắc "công đoàn" |
  | `…-CV/ĐU`, `…/ĐU` | Văn bản Đảng | Công tác Đảng |

  Ký hiệu lấy ở cột Ký hiệu của danh sách; không có thì lấy ở dòng "Số:" trong file văn bản.

  **Có số ký hiệu thì KHÔNG dò nội dung** (bản 2.2.11): Extension chỉ xét ký hiệu, đơn vị gửi và trích yếu. VD Thông báo `7861/TB-EVNCPC` về kết quả KPI, thi đua ghi "để … **Chủ tịch Công đoàn** các đơn vị … biết" vẫn là văn bản **chuyên môn**. Chỉ văn bản không đọc được số ký hiệu (VD bản scan) mới được xét theo nội dung.
- Chọn theo nội dung văn bản (xét lần lượt: đơn vị gửi/ban hành → số ký hiệu, trích yếu → nội dung trước "Nơi nhận"):

  | Văn bản | Loại văn bản công tác | Số văn bản | Loại văn bản |
  |---|---|---|---|
  | Chuyên môn | 1.Công tác chuyên môn | Số công văn đến công ty | Công văn |
  | Đảng ủy (đảng ủy, chi bộ, cấp ủy, đảng viên…) | 2.Công tác Đảng | Số công văn đến công ty | Công văn ĐU |
  | Công đoàn (công đoàn, Liên đoàn Lao động, nữ công…) | 3.Công tác công đoàn | Sổ văn bản đến Công đoàn công ty | Công văn CĐ |

  Tên Công đoàn chỉ xuất hiện trong danh sách "Nơi nhận" không làm văn bản bị xếp nhầm thành văn bản Công đoàn.
- **Loại văn bản công tác**: văn bản có nội dung liên quan Đảng ủy/tổ chức Đảng (đảng ủy, chi bộ, cấp ủy, đảng viên…) → *Công tác Đảng*; còn lại → *Công tác chuyên môn*.
- **Văn bản ký số / font cũ**: tự chuyển chữ font TCVN3 (.VnTime) và VNI sang Unicode; đọc tên người ký và ngày ký trong chữ ký số để bổ sung khi văn bản không ghi rõ.
- **Văn bản là ảnh scan**: không đọc được chữ trong ảnh (Số ký hiệu, Ngày…) — khung bên phải báo rõ "dạng ẢNH SCAN"; Extension vẫn điền Số văn bản, Loại văn bản, người ký/ngày ký từ chữ ký số.
- Cửa sổ nhập văn bản giữ nguyên trong suốt quá trình điền.
- Điền xong, Extension cuộn tới nút **Lưu** của D-Office và làm nổi bật (viền xanh, nhãn "Kiểm tra xong, bấm Lưu"); nếu còn ô bắt buộc trống, nhãn chuyển đỏ và khung bên phải liệt kê ô còn thiếu. Văn thư tự bấm Lưu.
- **Họ tên / Chức vụ người ký**: lấy từ khối chữ ký trong file PDF (đọc đủ mọi trang), chỉ điền khi ô còn trống.
- Ô D-Office đã tự lấy hoặc bị khóa (Ngày văn bản, Ngày đến, Nơi ban hành, Số ký hiệu, Trích yếu…) được **giữ nguyên**.
- Độ khẩn / Độ bảo mật: chỉ đổi khi văn bản ghi Khẩn, Hỏa tốc, Mật…; còn lại giữ "Bình thường".

## Extension điền những gì
Loại văn bản công tác · Số văn bản (sổ) · Loại văn bản · Số/Ký hiệu · Ngày văn bản · Ngày đến (hôm nay) · Cơ quan ban hành · Người ký · Chức vụ · Trích yếu · Độ khẩn · Độ mật · Hạn xử lý · Số trang.

- *Loại văn bản công tác*: suy ra từ cơ quan ban hành (EVN/Tổng công ty → cấp trên; UBND, Sở… → ngoài ngành; Điện lực khu vực → trực thuộc), chọn đúng mục có trên D-Office.
- *Số văn bản (sổ)*: chọn sổ "Công văn đến Công ty" nếu có.
- Ô nào không suy ra được, extension dùng lại **lựa chọn lần trước** của văn thư.

## Khi gặp vấn đề
- **Điền chưa đúng / để trống nhiều ô**: bấm **🛠 Lấy thông tin chẩn đoán** (cuối tab Xử lý văn bản) → thông tin được sao chép sẵn → dán gửi cho Phòng VTCNTT để chỉnh.
- **"Chưa tìm thấy nội dung văn bản"**: mở file văn bản ra xem, hoặc bôi đen nội dung rồi bấm lại; hoặc dán nội dung vào ô *Xem / sửa nội dung đã đọc*.
- **PDF scan (ảnh)**: extension không đọc được chữ trong ảnh — dán nội dung vào ô trên hoặc nhập tay.
- **Một ô bị điền nhầm chỗ / không tìm thấy**: báo Phòng VTCNTT, hoặc vào tab *Cấu hình* → bấm **Chọn ô** ở trường đó → bấm vào đúng ô trên D-Office (chỉ cần làm một lần).
- Kết quả tự động có thể sai — bước kiểm tra của văn thư là bắt buộc.

## Thử trước khi dùng thật (không bắt buộc)
Thư mục `demo` có trang giả lập form D-Office và văn bản PDF mẫu. Trong thư mục `demo` chạy `python -m http.server 8765`, mở `http://localhost:8765/mo-phong-doffice.html`, bấm biểu tượng extension → **⚡ Làm tất cả**.
Thử **AI cấp số**: mở `http://localhost:8765/mo-phong-capso.html` → bấm **✦ AI cấp số** ở cuối một dòng (có 8 văn bản mẫu hư cấu: Thông báo, Quyết định TGĐ, Kế hoạch, Tờ trình Công ty trình HĐQT, Quyết định HĐQT, Công văn HĐQT, Công văn Đảng ủy, Công văn Điện lực – SSN).

## Thông tin kỹ thuật (cho Phòng VTCNTT)
### Bảo mật – chống lộ lọt (bản 2.2.1)
- Mặc định không gửi văn bản ra ngoài: mọi phân tích chạy ngay trên máy.
- Extension **chỉ chạy trên `https://doffice.cpc.vn`** (và `localhost` để thử trang demo). Không đọc, không chèn mã vào bất kỳ trang web nào khác.
- **Máy chủ AI chỉ được là máy chủ nội bộ**: localhost, IP riêng (10.x, 172.16–31.x, 192.168.x), tên miền `.local/.lan/.internal/.intranet/.corp`. OpenAI, Anthropic, Gemini, Azure… trên Internet bị **chặn cứng** trong mã (`lib/security.js`), kể cả khi nhập tay hay nhập file cấu hình. Cấu hình cũ có địa chỉ bên ngoài sẽ tự bị xóa.
- Kết nối máy chủ AI: không gửi cookie/Referer, **không đi theo chuyển hướng** (không thể bị chuyển tiếp ra ngoài); Chrome chỉ cấp quyền kết nối cho đúng máy chủ AI đã khai báo (hỏi khi bấm *Lưu cấu hình* / *Thử kết nối*).
- Gửi ảnh văn bản scan cho AI: **mặc định tắt**.
- *Thông tin chẩn đoán* **không còn chứa nội dung văn bản** (đầu văn bản, trích yếu, người ký). Chỉ gửi Phòng VTCNTT qua kênh nội bộ, không dán vào ChatGPT/Claude/Zalo.
- File PDF chỉ được tải từ cùng nguồn D-Office (hoặc `*.cpc.vn` qua HTTPS).
- Thêm máy chủ AI nội bộ có tên miền riêng: sửa `EXTRA_AI_HOSTS` trong `lib/security.js`. Đổi địa chỉ D-Office: sửa `ALLOWED_PAGE_HOSTS` trong `lib/security.js` **và** các mục `matches`/`host_permissions` trong `manifest.json`.
- Có thể cài hàng loạt bằng GPO.
- Mã nguồn: `sidepanel.*` (giao diện), `lib/capso.js` (quy tắc Cấp số: danh mục sổ, loại văn bản, kiểm tra), `lib/page.js` (đọc/tìm ô/điền trong trang), `lib/analyze.js` (nhận dạng văn bản), `lib/defaults.js` (danh sách trường), `lib/pdf*.mjs` (PDF.js, Apache 2.0).
