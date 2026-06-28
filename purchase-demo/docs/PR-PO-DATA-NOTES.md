# PR & PO — Ghi chú đối chiếu Demo ↔ Dữ liệu thật (BE/DB/FE)

> **Mục đích:** Tư liệu tham chiếu để các lần chạy sau (agent hoặc người) chỉnh trang demo
> `purchase-demo` **bám sát dữ liệu thật đang dùng**. Ghi chú tách riêng cho từng trang: **Purchase Request (PR)** và **Purchase Order (PO)**.
>
> **Nguồn đối chiếu:**
> - **`../../data-reference/`** — schema thật (kiểu + ví dụ) lấy từ dump DB `../../data/*.txt` + FE. **Đọc trước khi đụng SN.**
> - BE LoopBack 4: `ERPApiExtend/apis/src/{models,controllers,libs}` (MongoDB, model `{strict:false}` → field thật nằm ở controller + payload FE, KHÔNG ở model).
> - FE React/Velzon: `templateVelzon/src/pages/{PurchaseOrder, WantToBuy, ReturnWantToBuy, PriceQuoteOut}` + `src/store/*`.
> - Demo: `purchase-demo/{data.js, app.js, core.js}` + `docs/*.html`.
> - Enum: `ERPApiExtend/apis/src/libs/definination.ts`.
> - Yêu cầu nghiệp vụ: `ERP_DESIGN.md`.
>
> **Quy ước cột "Loại":** `THẬT` = field có trong BE/FE production · `MỚI` = khái niệm demo đề xuất (chưa có trong legacy) · `KHÁC TÊN` = có thật nhưng demo đặt tên khác.
>
> Cập nhật: 2026-06-28.
>
> **🔄 2026-06-28 — Sửa hiển thị Serial Number (SN) cho bám sát thật:**
> - SN giờ **chỉ sinh theo số đã nhận** (`l.received`): PO `draft/sent/incoming/receiving` → `serialNumbers: []`;
>   `partially received` → SN một phần; `received` → đủ. Mỗi line giữ `_serialsAll` (full) để màn QC/kiện vẫn quét được.
> - Tab **Line items** của PO (drawer) đã thêm **cột "Serial Number"** (chip), render giống FE thật
>   (`PODetails/TableRows.js`: 8 cái đầu + "Show more"), kèm chỉ báo `received` ở cột Qty.
> - Chi tiết schema SN + format thật (`FOC19110PWP`, auto-gen `{CODE}-{YYYYMMDD}-{HHMM}`): `../../data-reference/serial-number.md`.

---

## 0. Bối cảnh quan trọng (đọc trước khi sửa)

1. **Model BE là `{strict:false}`** → file `*.model.ts` chỉ khai báo `id` + quan hệ (`@belongsTo/@hasMany`). Toàn bộ field nghiệp vụ là dynamic, phải lấy từ:
   - Controller (`getModelSchemaRef`, các `include`, payload `data-save`).
   - Payload FE gửi đi (`store/*/action`, form Add/Edit).
2. **PR (Purchase Request) KHÔNG tồn tại trong legacy.** Đây là module **MỚI** theo `ERP_DESIGN.md`. Dữ liệu gần nhất trong hệ thống thật:
   - `WtbQuote` + `WtbQuoteDetail` = phiếu "Want To Buy" (buyer hỏi mua) → tương ứng **phần header + dòng hàng của PR**.
   - `WtbQuoteResultDetail` = báo giá NCC trả về → tương ứng **tab "RFQ & Quotes" của PR**.
   - `ERP_DESIGN.md` yêu cầu: bỏ module WTB, gộp logic vào PR.
3. **PO (Purchase Order) tồn tại thật** và đang chạy: `PurchaseOrder` + `PurchaseOrderDetail` + `PackagePo` (+ `PackagePoDetail`).
4. **`source` (Manual/eBay/PR) KHÔNG phải field thật của PO.** Hệ thống thật phân biệt eBay bằng sự hiện diện của `ebayOrderID/ebayBuyerID`. Demo thêm `source` cho dễ minh hoạ — nếu bám sát thật thì nên **suy ra** từ `ebayOrderID != null`.
5. **Đừng đổi tên key trong `data.js`/`app.js` chỉ để "đúng tên thật"** — nhiều hàm trong `app.js` phụ thuộc key demo (`courier`, `unitPrice`, `xeroBill`…). Nếu muốn bám tên thật thì phải sửa đồng bộ cả `app.js`. Bảng mapping dưới đây cho biết cặp tên demo ↔ thật để khi cần refactor không sai.

---

# ============ TRANG 1: PURCHASE REQUEST (PR) ============

**Demo:** `app.js → buildPR()/openPR()/prForm()` · data `DB.purchaseRequests` (`data.js` ~dòng 352–389) · doc `docs/purchase-request.html`.
**Thật (gần nhất):** `WtbQuote` (header), `WtbQuoteDetail` (dòng hàng), `WtbQuoteResultDetail` (báo giá NCC).

### 1.1 Model thật — WtbQuote (header)
File: `models/wtb-quote.model.ts`, `controllers/wtb-quote.controller.ts`, FE `pages/WantToBuy/WantToBuy.js`.

| Field thật | Kiểu | Ý nghĩa |
|---|---|---|
| `id` | ObjectID | khoá |
| `wtbNum` | string | mã phiếu WTB (FE hiển thị "WTB Number") |
| `status` | enum | `WTBQUOTE_STATUSES` = `draft · done · expired · deleted` |
| `orgWHId` | ref → Organization (warehouse) | kho nhận; quan hệ tên `warehouse` |
| `createdById` | ref → User | người tạo (= "requester") |
| `partnerId` | ref → Organization | NCC (ở list 1 phiếu có thể gắn partner) |
| `expectedDate` | date | ngày mong nhận |
| `estimatedDate` | date | ngày dự kiến |
| `reference` | string | tham chiếu |
| `currency` | string | tiền tệ |
| `note` | string | ghi chú |
| `wtbQuoteDetails[]` | array | dòng hàng (hasMany WtbQuoteDetail) |
| WTB option | enum | `WTB_OPTIONS` = `BROKERBIN · UNEDA · CHINA · SKYPE` (kênh hỏi giá) |

**WtbQuoteDetail** (dòng hàng): `wtbQuoteId`, `productModelCode`, `productId`, `condition`, `total` (số lượng cần), … (`{strict:false}`).

**WtbQuoteResultDetail** (báo giá NCC trả về) — file `models/wtb-quote-result-detail.model.ts`:
`partnerId`, `productId`, `wtbQuoteId`, `qty`, `price`, `currency`, `shippingTime` (ref Dictionary, quan hệ `shippingTimeInfo`), `shippingIncluded` (0/1), `source[]`, `condition`, `seller`.
→ FE `pages/ReturnWantToBuy/ReturnWantToBuy.js` đang render bảng này làm "Supplier pricing".

### 1.2 Mapping Demo (`DB.purchaseRequests`) ↔ Thật

| Field demo | Loại | Field thật tương ứng | Ghi chú |
|---|---|---|---|
| `no` (`IPS-PR0000015`) | KHÁC TÊN | `wtbNum` | Mã `IPS-PR…` là demo tự đặt; thật là `wtbNum`. Không có chuỗi sinh mã PR trong BE. |
| `status` (Draft/Submitted/Approved/Rejected/Converted to PO) | MỚI | `WtbQuote.status` (draft/done/expired/deleted) | **Vòng đời PR là MỚI** (hướng phê duyệt), KHÔNG map 1-1 với WTB. Đây là điểm khác biệt lớn nhất. |
| `requester` | KHÁC TÊN | `createdById` (User.fullName) | demo lưu tên hiển thị; thật là ref User. |
| `warehouse` (code AU/US/VN) | KHÁC TÊN | `orgWHId` (ref Organization) | demo lưu code; thật lưu ObjectID kho. |
| `lines[].productModelId` | KHÁC TÊN | `WtbQuoteDetail.productModelCode` | **demo lưu CODE vào `productModelId`** (sai khái niệm: thật `productModelId`=ObjectID, `productModelCode`=string). |
| `lines[].qty` | KHÁC TÊN | `WtbQuoteDetail.total` | |
| `lines[].condition` | THẬT | `WtbQuoteDetail.condition` | enum `PRODUCT_CONDITION` (NIB/NOB/REF/USEA/USEB/USEC/PART). |
| `quotes[]` | THẬT (đổi tên) | `WtbQuoteResultDetail[]` | xem mapping con bên dưới |
| `quotes[].partner` / `supplierId` | THẬT | `WtbQuoteResultDetail.partnerId` | |
| `quotes[].unit` | KHÁC TÊN | `WtbQuoteResultDetail.price` | |
| `quotes[].leadTime` (1w/2w…) | KHÁC TÊN | `WtbQuoteResultDetail.shippingTime` (Dictionary `leadTime`) | thật là ref Dictionary, không phải enum chuỗi. |
| `quotes[].terms` | MỚI | (không có ở result detail) | payment term gắn ở NCC/PO, không ở báo giá WTB. |
| `quotes[].scorecard` | MỚI | — | điểm NCC: chưa có trong BE. |
| `quotes[].recommended` | MỚI | — | cờ "chọn báo giá": MỚI. |
| `rfq {sentTo, received}` | MỚI | — | theo dõi RFQ: MỚI. |
| `neededBy` | KHÁC TÊN | `expectedDate` / `estimatedDate` | nên dùng `expectedDate` của WTB. |
| `currency` | THẬT | `currency` | |
| `priority` (Low/Med/High/Urgent) | MỚI | — | KHÔNG có trong WTB. |
| `dept` | MỚI | — | KHÔNG có. |
| `title` | MỚI | (≈ `note`/`reference`) | KHÔNG có field title riêng. |
| `justification` | MỚI | (≈ `note`) | |
| `estValue` | MỚI (suy ra) | — | tự tính từ dòng hàng. |
| `poNo` | MỚI | — | liên kết PR→PO: MỚI (legacy không có PR nên không có link). |
| `approval` | MỚI | — | trạng thái phê duyệt: MỚI. |
| `activity[]` | KHÁC TÊN | `QuoteHistory`/log | audit trail; PO thật có `LogService`, WTB không có activity nhúng. |

### 1.3 Khác biệt / việc cần làm (PR)
- **[CAO] Status không khớp thật.** Demo dùng vòng đời phê duyệt (Submitted/Approved/Converted). Đây là đề xuất MỚI hợp lý theo `ERP_DESIGN.md` nhưng cần **ghi rõ là mới**, không nói là "field thật". (Đã sửa nhãn trong `purchase-request.html`.)
- **[CAO] `lines[].productModelId` đang chứa CODE.** Khi bám sát thật, nên tách: `productModelId` (ObjectID) + `productModelCode` (string). Hiện demo gộp 1 field.
- **[TB] Lead time** nên là tham chiếu Dictionary (`leadTime`), không phải enum `1w/2w`.
- **[TB] Báo giá** demo đặt `quotes[]` (đúng nghiệp vụ) ↔ thật `WtbQuoteResultDetail[]`. Tên field con (`unit`→`price`, `leadTime`→`shippingTime`, thêm `shippingIncluded/source/qty/seller`) cần khớp khi nối API.
- **[GIỮ NGUYÊN] Các field MỚI** (`priority`, `dept`, `title`, `justification`, `estValue`, `rfq`, `scorecard`, `recommended`, `approval`, `poNo`) là giá trị nghiệp vụ tăng thêm theo `ERP_DESIGN.md` — giữ, nhưng đánh dấu MỚI trong tài liệu để lần sau biết phải tạo bảng/field mới ở BE.

### 1.4 API thật (tham chiếu khi nối)
- `POST /api/wtbquote/get-list` · `GET /api/wtbquote/get-info/{id}` · `POST /api/wtbquote/data-save` · `DELETE /api/wtbquote/delete/{id}` · `POST /api/wtbquote/send-email` · `GET /api/wtbquote/create-email/{id}`.
- Báo giá: `POST /api/wtbquote-result/get-result-list` · `…/data-save` · `…/delete/{id}`.
- Filter list WTB (FE `WantToBuy.js`): `orgWHId, productModelCode, createdById, estFrom, estTo, partnerId, status, dateFrom, dateTo`.

---

# ============ TRANG 2: PURCHASE ORDER (PO) ============

**Demo:** `app.js → buildPO()/openPO()/poForm()` · data `DB.purchaseOrders` (`data.js` ~dòng 123–200) · doc `docs/purchase-order.html`.
**Thật:** `PurchaseOrder` + `PurchaseOrderDetail` + `PackagePo` (+ `PackagePoDetail`).

### 2.1 Model thật — PurchaseOrder (header)
File: `models/purchase-order.model.ts`, `controllers/purchase-order.controller.ts`, FE `pages/PurchaseOrder/*` + `store/purchaseOrders/*`.

| Field thật | Kiểu | Ý nghĩa |
|---|---|---|
| `id` | ObjectID | khoá |
| `code` | string | mã PO, sinh tự động `'IPS-PO' + pad7` (controller dòng ~129). VD `IPS-PO0000042`. |
| `status` | enum | `PURCHASE_ORDER_STATUSES` = `draft · sent · incoming · receiving · partially received · received · cancelled · skipped`. Default khi tạo = `draft`. |
| `supplierId` | ref → Organization | NCC (quan hệ `supplier`) |
| `orgId` | ref → Organization | kho (quan hệ `org`) |
| `createdById` | ref → User | người tạo (`createdBy`) |
| `paymentTermId` | ref → ConfigurationTerm | điều khoản TT (`paymentTerm`) |
| `representativesWarehouseId` | ref → User | đại diện kho |
| `representativesPartnerId` | ref → User | đại diện NCC |
| `addressShipToId` | ref → User | địa chỉ giao (Ship-To) |
| `addressBillToId` | ref → User | địa chỉ hoá đơn (Bill-To) |
| `purchaseTeam` | string/ref | nhóm mua (FE form gửi `purchaseTeam`) |
| `orderDate` | date (UTC) | ngày đặt |
| `receivedDate` | date (UTC) | ngày nhận |
| `reference` | string | tham chiếu |
| `currency` | string | tiền tệ |
| `subTotal` | number | tổng dòng hàng |
| `totalTax` | object | thuế (lưu dạng object — xem Quote model) |
| `shippingFee` | object/number | phí ship (FE form gửi `shippingFee`) |
| `total` | number | tổng cuối |
| `ebayOrderID` | string | đơn eBay (null nếu không phải eBay) |
| `ebayBuyerID` | string | tài khoản eBay (FE cột "Buyer") |
| `ebayBuyerEmail` | string | email buyer (filter `buyer`) |
| `transactionId` | string | mã giao dịch eBay |
| `noteToEbay` / `notesEbay` | array/string | note đẩy ngược lên eBay |
| `xeroBillId` | string | hoá đơn Xero (FE cột "Xero Bill") |
| `trackingNumbers[]` | array | `[{code}]` (search `trackingNumbers.code`) |
| `purchaseOrderDetails[]` | array | dòng hàng |
| `packagePo[]` | array | kiện nhận hàng |
| `listFiles[]` | array (File) | đính kèm (collectionName `PurchaseOrder`) |

### 2.2 Model thật — PurchaseOrderDetail (dòng hàng)
File: `models/purchase-order-detail.model.ts`, FE `pages/PurchaseOrder/PurchaseOrderAction/PODetails/TableRows.js`.

`purchaseOrderId`, `productModelId` (ObjectID), `productModelCode` (string), `serialNumbers[]`, `serialNumbersInfo[]`, `condition`, `conditionDisplayName`, `price`, `amount`, `quantity`, `isPacked`, `shortDescription`, `ebayTitle`, `ebayItemId`, `transactionID`, `site`, `status`.
> Lưu ý: trong BE **không có field `received` theo dòng** — tiến độ nhận tính từ `PackagePo`/`PackagePoDetail`. `received` của demo là khái niệm MỚI để tính "nhận một phần" cho gọn.

### 2.3 Model thật — PackagePo (kiện nhận) + PackagePoDetail
File: `models/package-po.model.ts`, `package-po-detail.model.ts`, `controllers/package-po.controller.ts`.

**PackagePo:** `id`, `packagePoNo`, `purchaseOrderId` (ref), `supplierId` (ref), `orgId` (ref), `createdById`, `receivedById` (`receivedBy`), `updatedById`, `trackingNumber`, `courierName`, `notes`, `notesOfBuyer`, `notesEbay`, `statusDelivery` (enum `PACKAGE_PO_STATUSES` = `Draft · Incoming · Received · Skipped`), `receivedDate`, `packagePoDetails[]`, `listFiles[]` (collectionName `PackagePurchaseOrder`, kind: image/label/box/other/attachment_file).
**PackagePoDetail:** `packagePoId`, `productModelCode`, `productModelId`, `condition`, `qty`, `serialNumbers[]`, `serialNumbersInfo[]`, `ebayItemId`, `transactionID`, `ebayTitle`.

### 2.4 Mapping Demo (`DB.purchaseOrders`) ↔ Thật

| Field demo | Loại | Field thật | Ghi chú |
|---|---|---|---|
| `code` | THẬT | `code` | format `IPS-PO0000042` đúng thật. |
| `status` | THẬT | `status` | demo `DEF.poStatus` thiếu `skipped` (thật có). Còn lại khớp. |
| `supplierId` | THẬT | `supplierId` | demo dùng id giả `org-dicker`; thật là ObjectID. |
| `supplierName` | KHÁC TÊN | `supplier.name` (quan hệ) | thật lấy qua include `supplier`. |
| `orgId` | THẬT | `orgId` | demo dùng ObjectID kho thật (`5fadc798…` = AU) ✓ khớp `DEFAULT_ORG_ID`. |
| `orderDate` / `receivedDate` | THẬT | giống | |
| `reference` | THẬT | `reference` | |
| `currency` | THẬT | `currency` | |
| `paymentTerm` (chuỗi "Net 30") | KHÁC TÊN | `paymentTermId` (ref ConfigurationTerm) | demo lưu chuỗi; thật lưu ref → `paymentTerm.name`. |
| `lines[].productModelId` (chứa CODE) | KHÁC TÊN | `productModelCode` (+ `productModelId` ObjectID) | **demo gộp code vào `productModelId`** giống PR. Khi bám sát: tách 2 field. |
| `lines[].unitPrice` | KHÁC TÊN | `price` (+ `amount`) | thật là `price`; `amount`=price×qty. |
| `lines[].quantity` | THẬT | `quantity` | |
| `lines[].condition` | THẬT | `condition` (+ `conditionDisplayName`) | |
| `lines[].ebayTitle` | THẬT | `ebayTitle` | |
| `lines[].serialNumbers[]` | THẬT | `serialNumbers[]` (+ `serialNumbersInfo[]`) | **Chỉ điền theo số đã nhận** (`received`); chưa nhận → `[]`. Hiển thị ở cột "Serial Number" tab Line items. |
| `lines[]._serialsAll` | MỚI (demo-internal) | — | full SN dự kiến của line, dùng để màn QC/kiện quét; KHÔNG phải field thật. |
| `lines[].received` | MỚI | — (tính từ PackagePo) | nhận một phần: MỚI (xem 2.2). Gate `serialNumbers`. |
| `packages[].courier` | KHÁC TÊN | `PackagePo.courierName` | demo `courier`, thật `courierName`. |
| `packages[].trackingNumber` | THẬT | `trackingNumber` | |
| `packages[].statusDelivery` | THẬT | `statusDelivery` | enum Draft/Incoming/Received/Skipped ✓. |
| `packages[].receivedBy` | KHÁC TÊN | `receivedById` (`receivedBy.fullName`) | |
| `packages[].packagePoNo` | THẬT | `packagePoNo` | |
| `buyersNote` (trên header) | KHÁC TÊN/SAI CHỖ | `PackagePo.notesOfBuyer` | thật `notesOfBuyer` nằm trên **kiện**, không trên header PO. |
| `ebayOrderID` / `ebayBuyerID` | THẬT | giống | |
| `xeroBill` | KHÁC TÊN | `xeroBillId` | |
| `source` (Manual/eBay/PR) | MỚI | — | **không phải field thật**; thật suy từ `ebayOrderID != null`. |
| `tax` (number) + `taxOption` (GST/EXPORT) | KHÁC TÊN | `totalTax` (object) | thật lưu object thuế; demo đơn giản hoá. |
| `shippingFee` | THẬT (kiểu khác) | `shippingFee` | thật có thể là object. |
| `subTotal` / `total` | THẬT | giống | |
| `addressShipToId` / `addressBillToId` | THẬT | giống (ref User) | demo trỏ vào `contactPersons` của NCC; thật ref User. |
| `approval` (auto/pending/approved/rejected) | MỚI | — | duyệt PO theo ngưỡng: MỚI (legacy không có). |
| `prNo` | MỚI | — | link PR→PO: MỚI. |
| `dropShip` / `salesOrderRef` / `shipToCustomer` | MỚI | — | drop-ship: MỚI (cần Sales module). |
| `asn {confirmedAt,eta,trackingNumber,courier}` | MỚI | — | Partner Portal ASN: MỚI. |
| `bill {billNo,date,status,lines[]}` | MỚI | (≈ `XeroBill`/3-way) | hoá đơn NCC cho 3-way match: MỚI ở demo; thật dùng `xeroBillId` + module Xero. |
| `quotes[]` | MỚI (kế thừa từ PR) | — | so sánh báo giá copy từ PR. |
| `activity[]` | KHÁC TÊN | `LogService` log | thật ghi log riêng, không nhúng. |
| (thiếu) | — | `createdById`, `representativesWarehouseId`, `representativesPartnerId`, `purchaseTeam`, `transactionId`, `ebayBuyerEmail`, `trackingNumbers[].code` | demo chưa có các field này. |

### 2.5 Khác biệt / việc cần làm (PO)
- **[CAO] `lines[].productModelId` chứa CODE** (giống PR) → khi bám sát thật tách `productModelId` (ObjectID) + `productModelCode`.
- **[CAO] `lines[].received` không có ở BE.** Tiến độ nhận thật suy từ `PackagePo`/`PackagePoDetail`. Demo dùng `received` để minh hoạ "partially received" — giữ nhưng đánh dấu MỚI.
- **[ĐÃ SỬA 2026-06-28] SN bám theo `received`.** `serialNumbers` chỉ chứa SN của số đã nhận (đơn chưa nhận = rỗng, đúng dữ liệu thật). Line giữ `_serialsAll` cho màn QC. Tab Line items có cột "Serial Number". Xem `../../data-reference/serial-number.md`.
- **[TB] `courier` → `courierName`**, **`xeroBill` → `xeroBillId`**, **`buyersNote` (header) → `notesOfBuyer` (kiện)**, **`tax/taxOption` → `totalTax` (object)**, **`paymentTerm` (chuỗi) → `paymentTermId` (ref)**: lệch tên/vị trí; sửa khi nối API thật.
- **[TB] `source` là field MỚI** — nếu muốn 100% bám sát, bỏ và suy ra từ `ebayOrderID`.
- **[GIỮ NGUYÊN, đánh dấu MỚI] các nâng cấp theo `ERP_DESIGN.md`:** `approval` (ma trận duyệt), `asn` (Partner Portal), `dropShip`, `bill`/3-way match, `quotes` (kế thừa PR), `prNo`.
- **[THẤP] bổ sung field thật còn thiếu** vào demo nếu cần realistic hơn: `createdById`, `representativesWarehouseId/PartnerId`, `purchaseTeam`, `transactionId`, `ebayBuyerEmail`.

### 2.6 API thật (tham chiếu)
- `GET /api/purchase-orders/get-list` · `GET /api/purchase-orders/get-info/{id}` · `POST /api/purchase-orders/data-save` (id rỗng = tạo, có id = update) · `DELETE /api/purchase-orders/delete/{id}` · `GET /api/purchase-orders/send-report/{id}` · `GET /api/purchase-orders/list-combo-box` · `POST /api/purchase-orders/update-note-to-ebay`.
- Filter list (FE): `_q, trackingNumber, courierName, productModelCode, reference, ebayBuyerID, buyerNote, supplierId, warehouseId[], status[], orderDate, receivedDate, orderDateFrom/To, receivedDateFrom/To`.
- Nhận hàng/kiện: `controllers/package-po.controller.ts`, `package-po-receiving.controller.ts`.

---

## 3. Enum thật (libs/definination.ts) — dùng cho cả PR & PO

| Enum | Giá trị |
|---|---|
| `PURCHASE_ORDER_STATUSES` | draft · sent · incoming · receiving · partially received · received · cancelled · skipped |
| `PACKAGE_PO_STATUSES` | Draft · Incoming · Received · Skipped |
| `WTBQUOTE_STATUSES` | draft · done · expired · deleted |
| `QUOTE_STATUSES` | Draft · Cancelled · Quote Sent · Ordered |
| `PRODUCT_CONDITION` | NIB · NOB · REF · USEA · USEB · USEC · PART |
| `WTB_OPTIONS` | BROKERBIN · UNEDA · CHINA · SKYPE |
| `TYPES_CONFIGURETERM` | payment_terms · warranty_terms |
| `DEFAULT_ORG_ID` | AU `5fadc798f070e4b64b53ac9c` · US `5fadc7b0f070e4b64b53ac9d` · VN `63815fd83ee5681c087692c6` · ROOT `5fadc73ff070e4b64b53ac94` |
| `STATUSES` (chung) | active · inactive · deleted · available · unavailable · raw |

> Demo `data.js → DEF`/`WH` đã dùng đúng ObjectID kho thật và đúng phần lớn enum. Sai lệch chính: PR status (mới), thiếu `skipped` ở `poStatus`, lead time/condition labels dạng tự chế.

---

## 4. Checklist cho lần chạy sau

**Nếu mục tiêu = giữ demo nhưng tài liệu đúng:** chỉ cần đảm bảo `docs/*.html` ghi rõ field nào THẬT / MỚI / KHÁC TÊN (đã làm). Không động `data.js`/`app.js`.

**Nếu mục tiêu = refactor demo bám 100% tên thật:**
1. PR: đổi `no→wtbNum`, tách `productModelId`/`productModelCode`, `unit→price`, `leadTime→shippingTime`, `warehouse→orgWHId`, `requester→createdById`; giữ field MỚI và đánh dấu.
2. PO: đổi `courier→courierName`, `xeroBill→xeroBillId`, `unitPrice→price(+amount)`, `paymentTerm→paymentTermId`, chuyển `buyersNote→notesOfBuyer` (kiện), `tax/taxOption→totalTax`, tách `productModelId/productModelCode`, bỏ/suy ra `source`.
3. **Sửa đồng bộ `app.js`** mọi nơi tham chiếu key cũ (grep từng key trước khi đổi) — nếu không demo sẽ vỡ.
4. Cập nhật lại file này + 2 file `docs/*.html` sau mỗi vòng.

**File cần đụng:** `purchase-demo/data.js` (data), `purchase-demo/app.js` (render/logic), `purchase-demo/docs/purchase-request.html` & `purchase-order.html` (tài liệu trang), `purchase-demo/docs/PR-PO-DATA-NOTES.md` (file này).
