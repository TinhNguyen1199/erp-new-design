# data-reference — Cấu trúc dữ liệu thật của module Purchase (DB/BE/FE)

> **Mục đích:** Thư mục này lưu **kiểu dữ liệu & cấu trúc thật** của các collection liên quan
> tới Purchase Order, lấy trực tiếp từ:
> - **Dump DB thật** ở `../data/` (`pucrchase_order_list.txt` = endpoint `get-list` 50 PO,
>   `pucrchase_order_edit.txt` = endpoint `get-info` 1 PO đầy đủ).
> - **FE production** `../templateVelzon/src/pages/PurchaseOrder/**`.
> - **BE LoopBack4** `../ERPApiExtend/apis/src/**`.
>
> Dùng nó làm "nguồn sự thật" khi chỉnh trang demo `../purchase-demo` để **bám sát dữ liệu thật**,
> đặc biệt là **serial number (SN)** — phần đang hiển thị chưa chuẩn ở demo.
>
> Tạo: 2026-06-28. Đối chiếu với `../purchase-demo/docs/PR-PO-DATA-NOTES.md` (mapping demo↔thật).

---

## Cách dữ liệu thật được tổ chức

```
PurchaseOrder (header)          ← đơn mua: eBay-sync hoặc manual
 ├─ purchaseOrderDetails[]      ← dòng hàng đặt mua (PurchaseOrderDetail)
 │    └─ serialNumbers[] / serialNumbersInfo[]   ← SN đã xác nhận vào PO (sau khi nhận)
 └─ packagePo[]                 ← kiện hàng nhận về (PackagePo)
      └─ packagePoDetails[]     ← dòng hàng trong kiện (PackagePoDetail)
           └─ serialNumbers[] / serialNumbersInfo[]  ← SN quét/QC trong lúc nhận kiện
```

SN **bản chất nằm ở cấp StockModelSerial** (kho), và được tham chiếu vào PO/Package qua
`serialNumbersInfo[]` (mảng object) + `serialNumbers[]` (mảng chuỗi rút gọn).

## Quy ước đọc schema

Mỗi file `*.md` liệt kê field theo dạng:

```
fieldName : kiểu   | seen X/N (số bản ghi có field)   | ví dụ thật
```

- Kiểu lấy từ introspect dump thật → có thể khác kiểu khai báo trong `*.model.ts`
  (model BE là `{strict:false}`, field nghiệp vụ là dynamic).
- **Cảnh báo kiểu:** nhiều field số trong DB lưu dưới dạng **string** (`quantity:"1"`, `price:"350.0"`).

## Mục lục

| File | Nội dung |
|---|---|
| [purchase-order.md](purchase-order.md) | PurchaseOrder (header) — 53 field thật, eBay vs manual |
| [purchase-order-detail.md](purchase-order-detail.md) | PurchaseOrderDetail (dòng hàng) + serialNumbers/serialNumbersInfo |
| [package-po.md](package-po.md) | PackagePo (kiện nhận) + PackagePoDetail |
| [serial-number.md](serial-number.md) | **Mô hình SN** (StockModelSerial / serialNumbersInfo), format SN thật, field QC |
| [enums.md](enums.md) | Enum thật: status PO/Package/SN, condition, … |
| [samples/po-partially-received.json](samples/po-partially-received.json) | 1 PO thật (rút gọn) — partially received, có SN trong log |
| [screenshots/](screenshots/) | Ảnh tham chiếu: `staging-po-list.png`, `staging-po-details-serial-column.png` (UI thật) + `demo-po-lineitems-after-fix.png` (demo sau sửa) |

## Điểm khác biệt quan trọng demo ↔ thật (tóm tắt)

1. **SN chỉ có sau khi NHẬN hàng.** Đơn `incoming/sent/draft` có `serialNumbers: []` rỗng.
   Demo cũ sinh SN cho mọi PO bất kể trạng thái → **chưa chuẩn**. Đã sửa: SN bám theo số đã nhận.
2. **Mã PO eBay = mã đơn eBay** (vd `13-14785-15968`), KHÔNG phải `IPS-PO…`. `IPS-PO…` chỉ dùng cho PO manual.
3. **`productModelId` (ObjectID) và `productModelCode` (chuỗi) là 2 field tách biệt.** Demo gộp code vào `productModelId`.
4. **`quantity`/`price` lưu dạng string** trong DB.
5. **Cột Serial Number nằm ngay trong bảng PO Details** ở FE thật — demo trước thiếu cột này (đã bổ sung).
6. Format SN thật: SN thiết bị (`FOC19110PWP`, `LIT2747AKMV`, `KR2ABQ6134`) **hoặc** auto-gen
   `{CODE}-{YYYYMMDD}-{HHMM}` (vd `FB-20260622-0833`) khi hàng không có SN in sẵn.
