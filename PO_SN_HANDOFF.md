# HANDOFF — Purchase Order + Serial Number (IPS ERP Purchase Suite)

> **File tổng hợp cho lần chạy sau.** Dán/đọc file này khi mở phiên mới để tiếp tục mà không phải dò lại từ đầu.
> Bao quát: cấu trúc dự án · việc ĐÃ làm (session 2026-06-28) · sự thật dữ liệu "chuẩn" · cách verify · **planning còn lại**.
>
> Handoff con (chi tiết theo trang): `purchase-demo/INCOMING_QC_HANDOFF.md` (trang Incoming & QC).
> Schema thật: `data-reference/`. Mapping demo↔thật: `purchase-demo/docs/PR-PO-DATA-NOTES.md`.
>
> Cập nhật: 2026-06-28.

---

## 0. TL;DR — bắt đầu phiên mới theo thứ tự
1. Đọc file này + `data-reference/serial-number.md` + `purchase-demo/docs/PR-PO-DATA-NOTES.md` (§2 PO).
2. Nắm pattern code: `purchase-demo/app.js` (`openPO`, `poSnCell`, `buildPO`) + `core.js` (primitive) + `data.js` (sinh `purchaseOrders`).
3. Hỏi user muốn làm **nhóm planning nào** (§6) → làm từng mục nhỏ → **verify (§5)** → checkpoint ngắn.
4. **KHÔNG** sửa `ERPApiExtend/` và `templateVelzon/` (chỉ đọc). **KHÔNG** kết nối DB sống. Xem §7.

---

## 1. Cấu trúc dự án (5 thành phần tại `D:\newDEsign`)

| Thư mục | Là gì | Quyền |
|---|---|---|
| `purchase-demo/` | **Demo vanilla JS** (HTML + `data.js` mock + `core.js` framework tự viết + `app.js` 6 trang + `styles.css`). Chạy offline `file://`, KHÔNG framework/build/backend. | **SỬA** |
| `data/` | **Dump DB thật** user trích ra: `pucrchase_order_list.txt` (get-list, 50 PO), `pucrchase_order_edit.txt` (get-info, 1 PO đầy đủ). | đọc |
| `data-reference/` | **Schema thật** (kiểu + ví dụ) chắt từ `data/` + FE/BE. Nguồn sự thật khi chỉnh demo. | **SỬA** (tài liệu) |
| `templateVelzon/` | **FE React thật (Velzon)** — đối chiếu "chuẩn" UI/logic. | CHỈ ĐỌC |
| `ERPApiExtend/apis/` | **BE thật LoopBack4 + MongoDB** — schema/nghiệp vụ/enum. | CHỈ ĐỌC |

**File FE thật cần đối chiếu cho PO/SN:**
- `templateVelzon/src/pages/PurchaseOrder/PurchaseOrderAction/PODetails/TableRows.js` — cột Serial Number trên dòng PO.
- `.../Packages/{TableSerialRows.js, ListSerialTable.js}` — bảng quét SN + QC khi nhận kiện.
- `.../PurchaseOrderEdit.js` — form edit PO (tab PO Details/Address/Package/Other Info).
- Enum: `ERPApiExtend/apis/src/libs/definination.ts`.

---

## 2. ĐÃ LÀM trong session 2026-06-28 (đừng làm lại)

**Vấn đề user báo:** "dữ liệu của các SN thể hiện chưa chuẩn". → Root cause: (a) demo sinh SN cho MỌI PO bất kể trạng thái; (b) tab Line items của PO **thiếu cột Serial Number**.

### 2.1 Tạo `data-reference/` (theo yêu cầu user "lưu cấu trúc data từ database")
| File | Nội dung |
|---|---|
| `README.md` | tổng quan + cách dùng + 6 khác biệt demo↔thật |
| `purchase-order.md` | PurchaseOrder header (53 field, khối eBay/Xero) |
| `purchase-order-detail.md` | PurchaseOrderDetail + serialNumbers/serialNumbersInfo + cách FE render cột SN |
| `package-po.md` | PackagePo + PackagePoDetail + luồng nhận/QC |
| `serial-number.md` | **Mô hình SN** (StockModelSerial/serialNumbersInfo), field QC, **format SN thật** |
| `enums.md` | PURCHASE_ORDER_STATUSES, PACKAGE_PO_STATUSES, STATUES_STOCK_MODEL_SERIAL, STATUSES_OF_SERIAL_NUMBER, PRODUCT_CONDITION… |
| `samples/po-partially-received.json` | 1 PO thật rút gọn (partially received, có SN trong log) |

### 2.2 Sửa demo (`purchase-demo`)
| File | Thay đổi |
|---|---|
| `data.js` (~138–154) | `lines[].serialNumbers` **gate theo `received`** (chưa nhận → `[]`). Mỗi line giữ `_serialsAll` (full SN dự kiến, demo-internal) để màn QC/kiện vẫn quét được. |
| `data.js` (~224) | packagePo `details[].serials` đọc từ `_serialsAll` (kiện = hàng vật lý để QC, không phụ thuộc số PO đã confirm). |
| `app.js` (trước `openPO`) | thêm helper **`poSnCell(l)`** — render chip SN, 8 cái đầu + `<details>` "+N more" (giống FE thật). |
| `app.js` (`openPO` → `lines`) | tab Line items thêm **cột "Serial Number"** + chỉ báo `received` ở Qty + note giải thích. |
| `styles.css` (sau `.mono`) | class `.sn-list / .sn-chip / .sn-more`. |
| `docs/PR-PO-DATA-NOTES.md` | thêm khối "🔄 Sửa SN" + cập nhật §2.4/§2.5 + trỏ `data-reference/`. |
| `docs/purchase-order.html` | thêm item "Serial number hiển thị chưa chuẩn → Đã sửa". |

**Đã verify (Chrome DevTools MCP, `file://`):** 0 lỗi console · 0 vi phạm (số SN luôn = `received`) · incoming/draft→"pending receipt", partial→một phần, received→đủ · 21/21 kiện vẫn QC được · chip đúng prefix hãng (Cisco FOC/FCW, Kingston KX, Meraki Q2).

**Hợp đồng đã giữ:** `_serialsAll` chỉ là field demo-internal (prefix `_`); KHÔNG đổi tên key cũ; không phá `pkgPage.refresh`.

---

## 3. Sự thật dữ liệu "CHUẨN" (rút gọn — chi tiết ở `data-reference/`)

1. **SN chỉ có sau khi NHẬN + quét QC.** PO `draft/sent/incoming/receiving` → `serialNumbers: []`. (Đã áp dụng.)
2. **Mã PO eBay = mã đơn eBay** (vd `13-14785-15968`), KHÔNG phải `IPS-PO…` (chỉ manual mới `IPS-PO`).
3. **`productModelId` (ObjectID) ≠ `productModelCode` (chuỗi)** — 2 field tách. Demo đang gộp code vào `productModelId`.
4. **`quantity`/`price` lưu dạng STRING** trong DB (`"1"`, `"350.0"`).
5. **Cột Serial Number nằm trong bảng PO Details** ở FE thật; SN render: 8 đầu + "Show more"; có `(notes)`; nhóm parent/child RAM thành bảng con.
6. **Qty hiển thị `qtyParentSN / qtyChildSN`** (vd `1 / 0`) ở dòng đã đóng kiện — khái niệm RAM parent/child.
7. **Object SN**: `serialNumberA` + `condition` + `productModel.code` + `supplier` + `status`(available/locked/sold/unavailable→In Stock/…) + `org`+`location` (W:/L:) + `statusSN`(OK/ERROR) + `optionVisualInspection.{statusPortsPOE,statusChassis}` + `notes` + `parentSN/listChildSN` + cờ RMA/RTV.
8. **Format SN thật:** thiết bị (`FOC19110PWP`,`LIT2747AKMV`,`KR2ABQ6134`) **hoặc** auto-gen `{CODE}-{YYYYMMDD}-{HHMM}` (vd `FB-20260622-0833`).
9. **`trackingNumbers: [{code, courierName}]`** · **`shippingFee: {qty, option, value, amount}`** · log nhận hàng có SN ở `PackagePo.notesEbay` / `PurchaseOrder.noteToEbay[].note`.

---

## 4. Truy cập tham chiếu thật

- **Staging (đối chiếu UI):** `https://stage.nswteam.net/buys/purchaseorder` · user/pass: lấy từ secret nội bộ (đã loại bỏ khỏi repo — không commit credential).
  - PO list: `…/buys/purchaseorder` · PO edit: `…/buys/purchaseorder/edit/{id}` (lấy {id} từ link hàng).
  - PO "Partially received" có SN để xem: lọc Status = Partially received.
- **Gotcha Chrome DevTools MCP:** nếu báo *"browser already running for …chrome-devtools-mcp\chrome-profile"* → kill tiến trình chrome cũ của profile đó rồi `navigate` lại:
  `Get-CimInstance Win32_Process -Filter "Name='chrome.exe'" | Where-Object { $_.CommandLine -like '*chrome-devtools-mcp*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }` (an toàn — KHÔNG phải Chrome cá nhân).
- **Parse dump thật nhanh:** `node -e '…JSON.parse(fs.readFileSync("data/pucrchase_order_list.txt"))…'`.

---

## 5. Verify (BẮT BUỘC sau mỗi thay đổi demo)

1. Syntax: `cd /d/newDEsign/purchase-demo && node --check app.js && node --check data.js && node --check core.js`.
2. Mở `file:///D:/newDEsign/purchase-demo/index.html` → **Purchase Orders**.
3. Kiểm SN: mở PO `incoming` → cột Serial Number = "pending receipt"; PO `partially received` → SN một phần + "received"; PO `received` → đủ SN; >8 SN → nút "Show more".
4. Console KHÔNG error/warn. Kiểm nhanh bằng evaluate_script:
   `DB.purchaseOrders.flatMap(p=>p.lines).filter(l=>(l.serialNumbers||[]).length!==(l.received||0))` → phải rỗng.
5. **Regression:** Incoming & QC mở kiện vẫn có SN để QC; Dashboard / Return to Vendor / Supplier Pricing không vỡ.

---

## 6. PLANNING — việc còn lại để PO page bám 100% thật (ưu tiên giảm dần)

> Làm **từng mục nhỏ**, verify, checkpoint. Hỏi user chọn nhóm trước khi bắt đầu.

### Nhóm A — Hoàn thiện hiển thị SN (tiếp nối session này)
- [ ] **Nhóm parent/child RAM** trong cột Serial Number: render bảng con (Model·Cond·Serial) khi line có SN con — giống `PODetails/TableRows.js → renderTable`. (Demo có sẵn ví dụ `stockModelSerial` RAM kit `KIT-DDR4-8841` + 4 child.)
- [ ] **Qty dạng `parent / child`** cho dòng RAM (hiện hiển thị received/ordered).
- [ ] Enrich line SN từ `string[]` → cân nhắc object `{serialNumberA, condition, notes, statusSN, optionVisualInspection}` để hiện `(notes)` + trạng thái QC ngay trên dòng PO (bám `serialNumbersInfo`).
- [ ] Auto-gen một phần SN theo format `{CODE}-{YYYYMMDD}-{HHMM}` để minh hoạ hàng "không có SN in sẵn" (hiện toàn device-serial).

### Nhóm B — Bám tên/giá trị thật cho PO (cần sửa đồng bộ `app.js`)
- [ ] **Tách `productModelId`(ObjectID) + `productModelCode`** thay vì gộp CODE (ảnh hưởng nhiều nơi → grep kỹ trước).
- [ ] **eBay PO `code` = mã đơn eBay** (không `IPS-PO`); thêm cột **Buyer** + Supplier = eBay seller username ở list (đối chiếu ảnh staging).
- [ ] `quantity`/`price` để string khi mô phỏng payload; `shippingFee` object `{qty,option,value,amount}`; `trackingNumbers:[{code,courierName}]`.
- [ ] `buyersNote`(header demo) → `notesOfBuyer`(kiện); `tax/taxOption` → `totalTax`(object); `paymentTerm`(chuỗi) → `paymentTermId`(ref).
- [ ] Thêm `skipped` vào `DEF.poStatus`.

### Nhóm C — Form Edit PO bám `PurchaseOrderEdit.js`
- [ ] Tab **PO Details** dạng bảng có cột Serial Number + Shipping fee là 1 dòng trong bảng + khối Amount before Tax/Tax/Total (xem ảnh `data-reference/screenshots/staging-po-details-serial-column.png`).
- [ ] Tab **Address / Package / Other Info** khớp bố cục thật.
- [ ] Receiving: bảng quét SN đầy đủ cột (Status SN OK/ERROR, Supplier, Status/W/L, warning + RMA/RTV, Visual Inspection, Note) — phần lớn demo đã có ở màn Incoming & QC, cần đồng bộ.

### Nhóm D — Sâu (cần backend, chỉ mô phỏng)
- [ ] Barcode scan SN (logic `handleAddWithoutS`: S+11 / 13S+10), cảnh báo SN trùng/khác kho, modal confirm.
- [ ] Log nhận hàng `notesEbay` sinh đúng format `{date} {qty}x {code}; {sn}; {cond}; {status}`.

---

## 7. Scope lock / Forbidden / Stop conditions

**Chỉ sửa trong** `purchase-demo/` (`data.js, app.js, core.js, styles.css, docs/*.html, *_HANDOFF.md`) và `data-reference/` (tài liệu).

**TUYỆT ĐỐI KHÔNG:** sửa `ERPApiExtend/` hoặc `templateVelzon/` · kết nối MongoDB sống (`10.20.2.26`) · thêm thư viện/framework/build (demo phải chạy `file://`) · xoá field cũ trong `data.js` · phá `pkgPage.refresh`/global đã expose · over-engineer ngoài việc được yêu cầu.

**DỪNG và HỎI trước khi:** xoá file · sửa diện rộng `core.js` · đổi schema `DB.purchaseOrders/packagePo` theo hướng phá tương thích · bắt đầu Nhóm C/D (khối lượng lớn).

**Checkpoint sau mỗi việc:** `✅ [đã xong gì] · [file đổi] · [kết quả verify]`.
