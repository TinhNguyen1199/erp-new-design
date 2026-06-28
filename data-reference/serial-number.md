# Serial Number (SN) — mô hình dữ liệu thật

> **Đây là phần demo đang hiển thị chưa chuẩn.** File này mô tả SN thật để sửa demo cho đúng.
>
> Nguồn:
> - FE: `templateVelzon/src/pages/PurchaseOrder/PurchaseOrderAction/Packages/{TableSerialRows.js, ListSerialTable.js}`
>   + `PODetails/TableRows.js` (cột Serial Number) + `pages/TestReport/*`.
> - DB: `serialNumbersInfo[]` trên `PurchaseOrderDetail` / `PackagePoDetail`; collection gốc **StockModelSerial**.
> - Log nhận hàng có SN: `PackagePo.notesEbay` / `PurchaseOrder.noteToEbay[].note` trong `../data/*.txt`.

---

## 1. SN nằm ở đâu

| Vị trí | Dạng | Ý nghĩa |
|---|---|---|
| `StockModelSerial` (collection kho) | object đầy đủ | **bản ghi gốc** mỗi serial trong kho |
| `PurchaseOrderDetail.serialNumbers[]` | `string[]` | SN đã xác nhận vào dòng PO (sau khi nhận) |
| `PurchaseOrderDetail.serialNumbersInfo[]` | `object[]` | SN object đầy đủ (FE ưu tiên dùng cái này) |
| `PackagePoDetail.serialNumbers[] / serialNumbersInfo[]` | `string[]` / `object[]` | SN quét trong từng kiện lúc nhận/QC |

> **Nguyên tắc số 1:** SN **chỉ tồn tại sau khi NHẬN hàng + quét/QC**. PO `draft/sent/incoming`
> có `serialNumbers: []`. Đã kiểm chứng trong dump thật (đơn incoming đều rỗng).

---

## 2. Object `serialNumbersInfo[]` / StockModelSerial — các field

(Suy ra từ FE `TableSerialRows.js` — các field được destructure & render)

```
serialNumberA        : string    ← SN chính (vd "FOC19110PWP"); cột "Serial number"
condition            : string    ← enum PRODUCT_CONDITION (NIB/NOB/REF/USEA…); cột "Condition"
productModelId       : string(ObjectID)
productModel         : object    ← {id, code, condition, conditionSN}; FE hiển thị productModel.code
supplierId/supplier  : string/object  ← {id, name}; cột "Supplier"
status               : string    ← available | locked | sold | unavailable
                                   FE map → "In Stock" | "Locked" | "Sold" | "Out Stock"
orgId/org            : string/object  ← {code}; FE hiển thị "W: {org.code}"
location             : string    ← vị trí kho; FE hiển thị "L: {location}" (vd "B-2-1")
statusSN             : string    ← "OK" | "ERROR"  (enum STATUSES_OF_SERIAL_NUMBER)
optionVisualInspection : object  ← KIỂM TRA QC HÌNH THỨC:
        ├─ statusPortsPOE : boolean|null   ← checkbox "Ports/POE"  (null=chưa chấm)
        └─ statusChassis  : boolean|null   ← checkbox "Chassis/overall"
notes                : string    ← ghi chú QC từng SN
isConfirm            : boolean   ← đã confirm vào kho chưa
isNew                : boolean   ← SN mới thêm trong phiên
parentSN / newParentSN : string  ← SN cha (RAM kit) — SN này là con của parentSN
listChildSN          : string[]  ← (ở bản ghi cha) danh sách SN con
warning / warningKey : string[]  ← cảnh báo ("SN not in stock","Different warehouse detected","Look like MAC Address"…)
confirmRMA / confirmRTV / confirmRtvREPAIRED : boolean  ← cờ trả hàng
updatedBy / updatedAt : object/string  ← audit
packageSaleInfo      : object[]  ← SN đã nằm trong package bán khác (cảnh báo trùng)
```

### Bảng SN ở màn Receiving/QC (cột thật, theo `TableSerialRows.js`)

```
Serial number | Model | Condition | Supplier | Status (In Stock / W:.. / L:..) | Status SN (OK/ERROR)
              | Warning + [RMA][RTV][REPAIRED] | Visual Inspection (☑Chassis ☑Ports/POE) | Note | Actions
```

---

## 3. Format serial number thật (ví dụ lấy từ DB)

SN thật là **chuỗi hoa-số 8–16 ký tự**, theo nhà sản xuất:

| Loại | Ví dụ thật (từ `notesEbay` trong dump) |
|---|---|
| Cisco (FOC/LIT/FGL/FCW) | `FOC19110PWP` · `LIT2747AKMV` · `LIT2643DC5Q` · `FGL2414L3FR` |
| HP / khác | `PBYFU0BTM3F0MO` · `KR2ABQ6134` |
| Số thuần (nhập tay) | `1234567890` · `23454323456666` |

**Auto-gen khi hàng KHÔNG có SN in sẵn** → hệ thống tự sinh `{CODE}-{YYYYMMDD}-{HHMM}`:

| Ví dụ | Diễn giải |
|---|---|
| `FB-20260622-0833` | model code `FB`, nhận ngày 2026-06-22 lúc 08:33 |
| `UX-20260619-0934` · `HE-20260611-0947` · `OOS-20260626-0850` | tương tự |

**Barcode quét** (logic `handleAddWithoutS` trong FE):
- dài 12, ký tự đầu = `S` → bỏ `S`, lấy 11 ký tự sau.
- dài 13, 3 ký tự đầu = `13S` → lấy 10 ký tự sau.

---

## 4. Log nhận hàng có SN (`PackagePo.notesEbay`)

Định dạng mỗi mục, ngăn cách bằng `; `:
```
{date} {qty}x {productCode}; {serialNumber}; {conditionShort}; {receiptStatus}
```
Ví dụ thật:
```
2026-06-27 1x SAS-BACKPLANE; PBYFU0BTM3F0MO; UB; partially received; 1x 633540-001; KR2ABQ6134; UB; partially received
```
(`UB` = USED-B; cũng xuất hiện trong `noteToEbay[].note` của PurchaseOrder để đẩy ngược lên eBay.)

---

## 5. Đối chiếu với demo

| Demo (`stockModelSerial`, `packagePo.details[].serials`) | Thật | Trạng thái |
|---|---|---|
| `serialNumberA` | `serialNumberA` | ✓ đúng |
| `optionVisualInspection.{statusPortsPOE,statusChassis}` | giống | ✓ đúng |
| `status` (available/unavailable/packed/…) | `status` + map nhãn | ✓ gần đúng |
| `parentSN` / `listChildSN` | `parentSN`/`newParentSN` + `listChildSN` | ✓ |
| `productModelId` (chứa CODE) | `productModelId`(ObjectID) + `productModel.code` | ✗ demo gộp code |
| `hasScanLog` | (≈ liên kết TestReport/scan log) | demo-only flag |
| **(thiếu)** | hiển thị SN trên **PO Line items** | ✗ demo cũ thiếu cột → **đã thêm** |
| sinh SN cho mọi PO | SN chỉ sau khi nhận | ✗ demo cũ sai → **đã sửa: bám theo `received`** |

> Sau khi sửa: demo sinh SN theo **đúng số đã nhận** (`received`); PO chưa nhận → không SN;
> dùng format SN thật (device-style + auto-gen `{CODE}-{date}-{time}`); và **cột Serial Number**
> được render trong tab Line items y như FE thật (8 cái đầu + "Show more").
