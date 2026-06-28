# PurchaseOrderDetail (dòng hàng PO) — cấu trúc thật

> Nguồn: `purchaseOrderDetails[]` trong `../data/*.txt` (64 dòng từ 50 PO).
> BE: `models/purchase-order-detail.model.ts`.
> FE: `templateVelzon/src/pages/PurchaseOrder/PurchaseOrderAction/PODetails/TableRows.js`.

## Field thật

```
id               : string(ObjectID) | 64/64 | "6a405d235c5e4420969efe49"
purchaseOrderId  : string(ObjectID) | 64/64 | "6a405d235c5e4420969efe48"
productModelId   : string(ObjectID) | 37/64 | "6a3ee0f011a7f32070643fb5"   ← ObjectID, KHÁC productModelCode
productModelCode : string           | 37/64 | "SAS-BACKPLANE"              ← mã model (chuỗi)
quantity         : string|number    | 64/64 | "1"   ← lưu STRING ở dòng eBay, number ở dòng thêm tay
price            : string           | 37/64 | "350.0"   ← lưu STRING
originalItemPrice: string|null      | 37/64 | "395.0"
condition        : string|null      | 64/64 | "USEB"   (enum PRODUCT_CONDITION; null ở dòng eBay chưa map)
conditionDisplayName : null         | 37/64 | (thường null)
shortDescription : null|string      | 28/64 | (mô tả ngắn buyer nhập)
ebayTitle        : string           | 37/64 | "2x Samsung 64GB 2Rx4 PC4- 2933Y-RA2-12-DC1"
ebayItemId       : string           | 37/64 | "327234726713"
transactionID    : string           | 37/64 | "10082843855006"
orderLineItemID  : string           | 37/64 | "327234726713-10082843855006"
site             : string           | 37/64 | "ebay.de"
status           : string           | 64/64 | "active"
addFromPackage   : string(ObjectID) | 28/64 | "6a34b1d09465b22f1a5041df"   ← dòng được TẠO khi nhận kiện
orgId/rootOrgId  : string(ObjectID)
createdById/updatedById : string(ObjectID)
createdAt/updatedAt : string(ISO) | _iid : number
```

## Serial number trên dòng PO

Trong endpoint **get-info** (`pucrchase_order_edit.txt`), mỗi dòng còn có:

```
serialNumbers     : string[]   ← mảng chuỗi SN đã xác nhận, vd ["FOC19110PWP","LIT2747AKMV"]
serialNumbersInfo : object[]   ← mảng OBJECT đầy đủ (serialNumberA, condition, notes, parentSN…) — xem serial-number.md
serialNumbersCopy : string[]   ← bản sao phục vụ so sánh khi edit
```

> ⚠️ Trong dump get-info hiện tại các mảng này **rỗng `[]`** vì PO mẫu là *incoming* (chưa nhận).
> SN chỉ điền sau khi nhận hàng & QC. Đây chính là điểm demo cũ làm sai (sinh SN cho mọi PO).
>
> Endpoint **get-list** KHÔNG trả 3 field này (đã lược bỏ cho nhẹ).

### Cách FE render cột "Serial Number" (PODetails/TableRows.js → `ListSerialNumber`)

1. Nếu có `serialNumbersInfo[]`: render từng `serialNumberA` (in đậm), thêm `(notes)` nếu có note.
   - Nhóm parent/child (RAM kit, `newParentSN`/`parentSN`) → bảng con **Model · Cond · Serial Number** (nền `#fce5cd`).
2. Nếu chỉ có `serialNumbers[]` (chuỗi): render từng chuỗi, dedup bằng `[...new Set()]`.
3. **Hiện 8 SN đầu**, còn lại ẩn sau nút **"Show more / Show less"**.

### Cột Qty hiển thị `parentSN / childSN`

Ở dòng đã đóng kiện (`isPacked`), Qty hiển thị dạng **`{qtyParentSN} / {qtyChildSN}`** (vd `1 / 0`):
- `qtyParentSN` = số serial cha (thiết bị chính)
- `qtyChildSN`  = số serial con (module bên trong, vd thanh RAM trong 1 kit)
- Hàng thường: `1 / 0`. Kit RAM 1 parent + 4 thanh: `1 / 4`.

## Đối chiếu với demo (`po.lines[]`)

| Demo | Thật | Ghi chú |
|---|---|---|
| `productModelId` (chứa CODE) | `productModelCode` (+ `productModelId` ObjectID) | demo gộp; thật tách 2 |
| `unitPrice` | `price` (string) (+ `amount` = price×qty) | |
| `quantity` | `quantity` (string) | |
| `condition` | `condition` (+ `conditionDisplayName`) | |
| `serialNumbers[]` (chuỗi) | `serialNumbers[]` + `serialNumbersInfo[]` | demo dùng mảng chuỗi (đúng dạng fallback) |
| `received` (MỚI) | (suy từ PackagePo) | BE không có `received` theo dòng |
| (thiếu) | `addFromPackage`, `ebayItemId`, `transactionID`, `site` | |
