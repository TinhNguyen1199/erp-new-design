# HANDOFF PROMPT — Trang "Incoming & QC" (purchase-demo) · IPS ERP Purchase Suite

> Dán toàn bộ file này vào phiên Claude Code mới để tiếp tục công việc. Đây là prompt agentic có quyền sửa file thật — đọc kỹ phần **Scope lock / Forbidden / Stop conditions** trước khi hành động.

---

## Context (carry forward — đọc trước tiên)

- **Bạn là** senior frontend engineer làm việc trên **demo vanilla JS thuần** (chạy offline từ `file://`, KHÔNG framework, KHÔNG build step, KHÔNG backend).
- **Dự án:** IPS ERP Purchase Suite tại `D:\newDEsign` (Windows). 3 thành phần độc lập:
  1. `purchase-demo/` — **demo vanilla JS** (nơi bạn làm việc). HTML + `data.js` (mock) + `core.js` (framework tự viết) + `app.js` (6 trang) + `styles.css`.
  2. `ERPApiExtend/apis/` — **BE thật** LoopBack4 (TypeScript) + MongoDB. CHỈ ĐỌC để lấy schema/nghiệp vụ. KHÔNG sửa.
  3. `templateVelzon/` — **frontend React thật** (Velzon). CHỈ ĐỌC để đối chiếu "chuẩn". KHÔNG sửa.
- **Việc đã hoàn thành:** Trang **Incoming & QC** trong `purchase-demo` đã được dựng lại cho khớp trang thật `templateVelzon/src/pages/Receiving/ReceivingV2.js`: **list gom theo Purchase Order dạng accordion**, dữ liệu **mock bám đúng schema BE**, **giữ lớp QC theo từng serial** (Run QC) của demo.
- **3 quyết định đã chốt (KHÔNG đảo ngược nếu không có yêu cầu mới):**
  1. List **PO-grouped accordion** (không phải bảng phẳng).
  2. Mô hình QC = **kết hợp**: field gốc BE (`isReturned`, `statusPortsPOE`/`statusChassis`/`hasTestLog`, hashtags, Test Report) + GIỮ QC per-serial + tổng kết + auto-RTV của demo.
  3. Dữ liệu = **mock trung thực theo schema BE**, chạy offline. KHÔNG kết nối MongoDB sống (`mongodb://10.20.2.26:27017/ips_erp` — IP nội bộ/production, không kết nối khi chưa có quyền).
- **Ràng buộc nền tảng:** mọi giá trị render phải qua `esc()`; render bằng HTML-string rồi gắn event sau `innerHTML` (đúng pattern `renderTable`/`drawer` sẵn có); `data.js` chỉ **THÊM** field, KHÔNG xoá field cũ (tránh vỡ các trang khác dùng chung `DB.packagePo`).

---

## 1. Kiến trúc demo (cần nắm để sửa đúng)

`purchase-demo/index.html` nạp script theo thứ tự: `data.js` → `core.js` → `app.js`. Khởi động bằng `init()` cuối `app.js`.

- **`data.js`** — IIFE expose `window.DEF` (enum) + `window.DB` (master data + transactional data sinh sẵn). Collections chính: `warehouses, suppliers, products, byCode, purchaseOrders, packagePo, stockModelSerial, rtvCases, supplierPricing, purchaseRequests, activity`.
- **`core.js`** — framework tự viết, các primitive **tái dùng tối đa**:
  - `Store` (list/get/insert/update/remove/nextCode), `runQuery(arr,{where,search,searchFields,order,dir,page,limit})` (ops: `eq,in,contains,dateEq,range,daterange,has`).
  - `ListPage(cfg)` + `renderTable(mount,cfg)` (bảng phẳng — KHÔNG dùng cho trang incoming nữa).
  - `makeControl(f,scope,onChange)` (filter: search/text/select/bool/multiselect/date/daterange/numrange/partner).
  - `openForm({title,width,saveLabel,fields|tabs,values,onSave})` + `lineGrid` (grid dòng động).
  - `drawer(title,tabs,footHtml,activeId)` / `switchTab` / `closeDrawer`; `modal/closeModal`; `openOffcanvas/closeOffcanvas`; `toast`; `confirmDelete`.
  - Helper format/badge: `pill(text,color)`, `chip(text,cls)`, `qcChip(v)`, `inspChip(v)`, `hashChips(arr)` (đã tô màu biến thể #2AUS/#2US/#RMA/#RTV), `money(n,cur)`, `whCode(id)`, `esc`, `elem`, `$`, `$all`, `val(row,path)`.
- **`app.js`** — 6 trang qua `buildPage(s)` (lazy, cache trong `built{}`) + `navigate(s)`; helper: `today`, `OPT.warehouse`, `poBadge/delivBadge/sourceChip/tl`, `screenShell(id,title,subtitle)`, `refreshPills`, `renderDashboard`. Trang incoming = screen id `"pkg"`.

---

## 2. Mô hình dữ liệu `DB.packagePo` (sau khi đã làm giàu theo BE)

Mỗi record (sinh trong `data.js`, vòng `purchaseOrders.slice(0,18)` cho hàng thường + khối `returns` cho RMA/RTV):

```js
{
  id, packagePoNo,                         // "IPS-PO0000042-P01"
  purchaseOrderId,                          // "IPS-PO..." hoặc "—" (returns)
  supplierId, supplierName, seller:{name},  // seller = người bán (eBay)
  orgId, trackingNumber, courier,
  statusDelivery,                           // Draft|Incoming|Received|Skipped
  receivedDate, receivedBy, totalQty,
  isReturned,                               // 0/1  (field GỐC BE cho RMA/RTV)
  type,                                     // normal|rma|rtv (nhãn hiển thị suy ra)
  qc,                                       // pending|pass|partial|fail (lớp demo)
  statusPortsPOE, statusChassis, hasTestLog,// QC tổng kiện (boolean, theo BE)
  hashtags:[],                              // #2AUS|#2US|#RMA|#RTV
  listFiles:[{name,kind,type,isImage,url}], // kind: image|label|box|attachment_file
  infoEstReceivedAi:[{qty,brand,partNumber,condition}], // AI detect (eBay)
  info, notes, notesOfBuyer, filesCount,
  statusShipping:{status,estimatedDelivery,details:[{eventDescription,time}]},
  rtvNo,
  details:[{ productModelId, condition, quantity, isRAM, ebayItemId,
             serials:[{ serialNumberA,
                        optionVisualInspection:{statusPortsPOE,statusChassis}, // QC từng serial
                        hasScanLog, note }] }],
  activity:[{ts,who,text,ok}]
}
```

Header PO lấy từ `DB.purchaseOrders` (join theo `purchaseOrderId`): `code, status, source, orderDate, total, currency, ebayBuyerID, ebayOrderID, xeroBill, reference, lines[]`.

---

## 3. Những file ĐÃ sửa (đừng làm lại từ đầu, hãy build tiếp lên)

| File | Đã làm |
|---|---|
| `purchase-demo/data.js` | Làm giàu `packagePo` (normal + returns): thêm `notes, info, hashtags, listFiles, infoEstReceivedAi, seller, statusPortsPOE/statusChassis/hasTestLog, statusShipping, ebayItemId`. Có helper `genFiles(no,n)`. Giữ nguyên field cũ. |
| `purchase-demo/app.js` | Viết lại `buildPkg` → **accordion gom PO** (state `pkgView`; config `pkgFilters`/`pkgAdvanced`; `PKG_COUNTRIES`); helper `joinPkg, groupDate, whCell, inspMini, fileThumb, renderIncomingList, accCard, pkgRow, renderTestReport, openPkgAdvanced`; handlers `skipPkg, delPkg, addPkgHashtag, pkgTodo, openImg`. Nâng cấp `openPkg` (4 tab: Package/Serials&QC/Shipping/Activity). Nâng cấp `pkgForm` (3 tab: Details/List Products/Images&files; `detectCourier` + `COURIER_PREFIX`; `FILE_KIND_OPTS`; rule statusDelivery Received/Draft). Cập nhật `applyReceipt` (thêm field mới khi tạo package từ trang PO). Thêm handler mới vào `Object.assign(window,{...})`. Giữ nguyên `runQC/applyQC/qcPass/qcFail` (vẫn gọi `pkgPage.refresh` = `renderIncomingList`). |
| `purchase-demo/core.js` | `hashChips` tô màu biến thể (#2AUS xanh / #2US lam / #RMA-#RTV). |
| `purchase-demo/styles.css` | Class `.acc-card/.acc-head/.acc-caret/.acc-body/.acc-cell/.acc-code/.acc-count/.acc-foot`, `.wh-chip(.wh-AU/.wh-US/.wh-VN)`, `.acc-pkg-row` + con (`.pr-thumb/.pr-main/.pr-no/.pr-model/.pr-notes/.buyer-note/.pr-track/.pr-qc/.pr-act`), `.im`, `.pkg-thumb(.big/.empty)`, `.thumb-row/.thumb-item`, `.hash.h-aus/.h-us/.h-rma/.h-rtv`. |
| `purchase-demo/docs/incoming-qc.html` | Cập nhật bảng mô hình dữ liệu + mục "đã làm tốt". |

**Hợp đồng quan trọng:** biến module `pkgPage = { refresh: renderIncomingList, state: pkgView }` PHẢI luôn tồn tại — nhiều nơi khác gọi `pkgPage.refresh()` (`applyQC/qcPass/qcFail/applyReceipt/pkgForm`).

---

## 4. Cách chạy & verify (BẮT BUỘC sau mỗi thay đổi)

1. Syntax: `cd /d/newDEsign/purchase-demo && node --check app.js && node --check data.js && node --check core.js`.
2. Mở `file:///D:/newDEsign/purchase-demo/index.html` (hoặc Chrome DevTools MCP) → menu **Incoming & QC**.
3. Kiểm: console KHÔNG có error/warn; accordion gom PO hiện đúng; filter mặc định `Incoming`; đổi `Received` thấy QC Pass + P✓C✓; toggle **Test report**; click dòng → drawer 4 tab + **Run QC** (fail → tự tạo RTV ở trang Return to Vendor); form `+ New Incoming Package` 3 tab, courier auto-detect.
4. **Regression:** mở Dashboard / Purchase Orders / Return to Vendor / Supplier Pricing — phải không vỡ (vì `data.js` chỉ thêm field).

---

## 5. CÒN THIẾU so với ReceivingV2 thật (việc tiếp theo — làm theo nhóm)

Đối chiếu với `templateVelzon/src/pages/Receiving/{ReceivingV2.js, Accodion.js, ListReport.js, ReceivingAdd.js, components/RenderTd.js, ListProduct/*, Image.js, Attachment.js, AddNewSn.js}`.

### Nhóm 1 — Quick wins (UI, làm offline được ngay)
- Badge **đếm số filter** đang bật trên nút Filters.
- Pagination: thêm **chọn rows/page** + nút **first/last** (hiện chỉ prev/next theo nhóm PO).
- **Copy-to-clipboard** cho tracking / order code / item id / seller / serial.
- **Highlight từ khoá** tìm kiếm trong kết quả (xem `HighlightText.js`).
- Hiển thị **Item ID / Title(info) / Seller / AI box ngay trên dòng package** (hiện chỉ trong drawer) + **link eBay item/seller/order** + **link tra cứu tracking theo hãng** + **link Xero**.
- **Inline-edit Notes** (double-click) trên dòng (xem `EditableText.js`).
- **Xóa hashtag** bằng popover xác nhận (hiện chỉ thêm).
- Lọc **Warehouse** (nút ALL + từng kho) và **Received by**.
- **Chọn nhiều dòng + Delete hàng loạt**.
- **Add Notice** (ghi chú cấp PO — xem `AddNotice.js`).
- Account/eBay buyer chuyển từ ô text → **multi-select**.

### Nhóm 2 — Test Report đầy đủ
- Mở rộng từ 8 cột → ~21 cột như `ListReport.js`: Partner, Reference, **Buyer, Note, Title, Condition, SN list, Note-SN**, Ports/POE, Chassis, Scan log, **WH, Status, Received date, Received by, Returned, Shipping, Buyer notes**.
- **Sort theo cột** + (tuỳ chọn) sửa inline từng ô + dropdown action mỗi dòng.

### Nhóm 3 — Sâu, mô phỏng ở mức demo (vốn cần backend)
- **Upload ảnh thật + camera + 3 nhóm (Label/Invoice/Other) + bắt buộc chụp + preview/xoá** (xem `Image.js`, `ModalTakePhoto.js`) → demo: giả lập, không upload thật.
- **Attachment**: nhiều định dạng + download/preview (`Attachment.js`).
- **AddNewSn**: nhập serial bằng paste/scan + **QC từng serial trong form** (model/condition/supplier/**cảnh báo SN trùng/khác kho**/checkbox Ports+Chassis + "check all"/**parent-child SN**) — xem `AddNewSn.js`, `ListSerialTable.js`, `TableSerialRows.js`.
- **Modal xác nhận trùng SN** (`ModalConfirmSave.js`), confirm khi đóng form, **Ctrl+Enter** lưu.
- **To-Do @mention + priority + view/edit task** thật (hiện là toast giả).
- Realtime / phân quyền (RECEIVING_VIEW/ADD/EDIT/DELETE/SKIPPED) — chỉ mô phỏng tối giản nếu cần.

---

## 6. Scope lock / Forbidden / Stop conditions (BẮT BUỘC)

**Chỉ được sửa trong** `D:\newDEsign\purchase-demo\` (`data.js`, `app.js`, `core.js`, `styles.css`, `docs/incoming-qc.html`, `INCOMING_QC_HANDOFF.md`).

**TUYỆT ĐỐI KHÔNG:**
- Sửa/đụng `ERPApiExtend/` hoặc `templateVelzon/` (chỉ đọc tham chiếu).
- Kết nối / truy vấn MongoDB sống `10.20.2.26` hoặc bất kỳ mạng/đầu ra ngoài.
- Thêm thư viện/framework/bước build; demo phải chạy nguyên `file://`.
- Xoá field cũ trong `data.js`; đổi tên/bỏ `pkgPage.refresh`; phá hợp đồng các hàm global đã expose.
- Đảo 3 quyết định đã chốt (PO-grouped / kết hợp QC / mock offline) khi chưa được yêu cầu.
- Over-engineer: chỉ làm đúng nhóm/việc được yêu cầu, không tự refactor rộng.

**DỪNG và HỎI người dùng trước khi:** xoá file; thay đổi diện rộng `core.js` ảnh hưởng trang khác; đổi schema `DB.packagePo` theo hướng phá tương thích; bắt đầu Nhóm 3 (khối lượng lớn).

**Checkpoint:** sau mỗi nhóm/việc, chạy mục **§4 verify** rồi báo cáo ngắn: `✅ [đã xong gì] · [file đã đổi] · [kết quả verify]`. Mặc định làm **Nhóm 1 trước**, mỗi lần một mục nhỏ, verify xong mới qua mục kế.

---

## 7. Khi bắt đầu phiên mới — làm theo thứ tự
1. Đọc file này + mở `purchase-demo/app.js` (hàm `buildPkg`, `renderIncomingList`, `accCard`, `pkgRow`, `openPkg`, `pkgForm`) và `core.js` (primitive) để nắm pattern.
2. Đọc `templateVelzon/src/pages/Receiving/ReceivingV2.js` (vùng toolbar/header/row) cho mục đang làm.
3. Hỏi người dùng muốn làm nhóm nào (mặc định Nhóm 1) → làm từng mục nhỏ → verify (§4) → checkpoint.
