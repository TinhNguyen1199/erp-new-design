# PackagePo (kiện nhận) + PackagePoDetail — cấu trúc thật

> Nguồn: `packagePo[]` trong `../data/*.txt` (51 kiện) + `packagePoDetails[]` (từ get-info).
> BE: `models/package-po.model.ts`, `package-po-detail.model.ts`, `controllers/package-po*.controller.ts`.
> FE: `templateVelzon/src/pages/PurchaseOrder/PurchaseOrderAction/Packages/*` (ListSerialTable.js, TableSerialRows.js).

## PackagePo (header kiện)

```
id               : string(ObjectID) | 51/51 | "6a405d2d5c5e4420969efe4a"
packagePoNo      : string           | 51/51 | "06-14832-73748-P01"   ← {PO code}-P{nn}
purchaseOrderId  : string(ObjectID) | 51/51 | "6a405d235c5e4420969efe48"
supplierId       : string(ObjectID) | 51/51
seller           : object           | 51/51 | {id, name:"raffnix4711"}   ← eBay seller
orgId            : string(ObjectID) | 51/51 | "5fadc7b0f070e4b64b53ac9d"
statusDelivery   : string(enum)     | 51/51 | "Incoming" | "Received"   (PACKAGE_PO_STATUSES, xem enums.md)
type             : string|null      | 51/51 | "Incoming"
status           : string           | 51/51 | "active"
statusVerified   : boolean          | 51/51 | false
trackingNumber   : string           | 51/51 | "9400108106245282043986" | "Tracking number not provided"
courierName      : string|null      | 51/51 | "USPS" | "DHL Germany"
totalQty         : number           | 23/51 | 2
receivedById     : string(ObjectID) | 23/51 |     ← người nhận (FE "Received by")
receivedDate     : string(ISO)      | 23/51 | "2026-06-26T21:03:10.027Z"
packagePoDate    : string(ISO)      | 49/51
orderDateOfPO    : string(ISO)      | 51/51
checkedItemId    : string           | 38/51 | "327234726713"
ebayOrderID      : string           | 38/51 | "06-14832-73748"
estimatedDeliveryTimeMin/Max : string(ISO) | 38/51
info             : string           | 51/51 | "2x Samsung 64GB 2Rx4 PC4- 2933Y-RA2-12-DC1"
infoEstReceivedAi: object[]         | 38/51 | [{qty,partNumber,brand,specs,condition}]   ← AI bóc tách từ title eBay
notes            : string           | 23/51 | "Returned from Abacus Hardware, LLC"
notesOfBuyer     : string|null      | 51/51 | "#2AUS"   ← hashtag điều phối kho (KHÁC: demo để ở header PO)
notesEbay        : string           | 23/51 | "2026-06-27 1x SAS-BACKPLANE; PBYFU0BTM3F0MO; UB; partially received; …"
                                              └─ LOG nhận hàng, CHỨA serial number (xem serial-number.md §log)
snNotUpdateList  : string[]         | 23/51 | []   ← SN quét nhưng chưa cập nhật được vào kho
extraProduct     : string           | 23/51 | ""   ← sản phẩm phát sinh ngoài đơn
isReturned       : number(0/1)      | 23/51 | 0    ← 1 = kiện trả hàng (RMA/RTV)
isReport/isAppOrigin/isDownloadImagesEbay : boolean
noImageInvoice/noImageLabel : number(0/1)
statusShipping   : object           | 23/51 | {recipientId,details[],estimatedDeliveryMin/Max,warning}
listFiles        : object[]         | 1/51  | [{id,parentId,collectionName:"PackagePurchaseOrder",kind,...}]
                                              kind ∈ image/label/box/invoice/attachment_file
packagePoDetails : object[]         | (get-info) | xem dưới
createdAt/updatedAt/createdById/updatedById/_iid
```

## PackagePoDetail (dòng trong kiện)

```
id               : string(ObjectID) | "6a405d2d5c5e4420969efe4b"
packagePoId      : string(ObjectID)
purchaseOrderId  : string(ObjectID)
productModelId   : string(ObjectID|"")    ← có thể rỗng nếu chưa map model
productModelCode : string|null            ← "SAS-BACKPLANE"…
qty              : number            | 1
price            : number            | 350
amount           : number            | 350
condition        : string                 ← enum PRODUCT_CONDITION
ebayItemId       : string | ebayTitle : string | transactionID : string | orderLineItemID : string
site             : string | status : string
serialNumbers     : string[]   ← SN quét trong kiện (mảng chuỗi)
serialNumbersInfo : object[]   ← SN object đầy đủ + QC (xem serial-number.md)
createdAt/updatedAt/_iid
```

## Luồng nhận hàng & SN (tóm tắt)

```
PO incoming  → kiện PackagePo (statusDelivery=Incoming, serialNumbers rỗng)
   → mở kiện ở màn Receiving/QC → quét SN từng cái → chấm QC (Ports/POE, Chassis)
   → PASS: SN vào kho (StockModelSerial.status=available) + ghi vào PO line serialNumbers
   → FAIL: tự mở RTV
   → kiện statusDelivery=Received, PO status=partially received/received
```

## Đối chiếu với demo (`DB.packagePo[]`)

| Demo | Thật | Ghi chú |
|---|---|---|
| `courier` | `courierName` | |
| `receivedBy` | `receivedById` (→ `receivedBy.fullName`) | |
| `details[].serials[].serialNumberA` + `optionVisualInspection` | `packagePoDetails[].serialNumbersInfo[]` | demo đã đúng dạng object |
| `notesOfBuyer` | `notesOfBuyer` | thật nằm ở kiện ✓ |
| `hashtags` | (suy từ `notesOfBuyer` "#2AUS") | |
| `infoEstReceivedAi` | `infoEstReceivedAi` | ✓ |
| `isReturned` | `isReturned` | ✓ |
