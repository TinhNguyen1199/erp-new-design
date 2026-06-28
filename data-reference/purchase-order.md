# PurchaseOrder (header) — cấu trúc thật

> Nguồn: `../data/pucrchase_order_list.txt` (50 PO) + `../data/pucrchase_order_edit.txt`.
> BE: `ERPApiExtend/apis/src/models/purchase-order.model.ts` + `controllers/purchase-order.controller.ts`.
> FE: `templateVelzon/src/pages/PurchaseOrder/*` + `store/purchaseOrders/*`.
>
> Toàn bộ 50 PO trong dump là **eBay-sync hoặc partially-received eBay** → các field eBay xuất hiện ~37/50.
> 13/50 PO không có khối eBay (là PO tạo từ nhận hàng/manual).

## Field thật

```
id               : string(ObjectID)  | 50/50 | "6a405d235c5e4420969efe48"
code             : string            | 50/50 | "06-14832-73748"   ← eBay: = ebayOrderID; manual: "IPS-PO0000042"
status           : string(enum)      | 50/50 | "incoming" | "partially received"   (xem enums.md)
source           : string            | 37/50 | "ebay"             ← chỉ có khi đơn từ eBay
supplierId       : string(ObjectID)  | 50/50 | "6a3f27dad1b5b320bb9eb8b4"
supplier         : object            | 50/50 | {id,name,code,status,source[]}   ← include; name = eBay seller username
orgId            : string(ObjectID)  | 50/50 | "5fadc7b0f070e4b64b53ac9d"   (kho; xem enums.md DEFAULT_ORG_ID)
org              : object            | 50/50 | {id,name:"US",code:"US",status:"active"}
rootOrgId        : string(ObjectID)  | 37/50 | "5fadc73ff070e4b64b53ac94"
stockOrgId       : string(ObjectID)  | 37/50 | "5fadc7b0f070e4b64b53ac9d"
sharingWithOrgIds: string[]          | 37/50 | ["5fadc7b0...","5fadc73f..."]
createdById      : string(ObjectID)  | 45/50 | "6512819a6a804c58ffb15483"
updatedById      : string(ObjectID)  | 23/50 | "63ef356949608a2f433d323a"
orderDate        : string(ISO date)  | 50/50 | "2026-06-27T23:27:48.000Z"
receivedDate     : string(ISO date)  | 23/50 | "2026-06-26T21:03:10.976Z"   ← chỉ khi đã/đang nhận
currency         : string            | 37/50 | "EUR" | "USD"
subTotal         : number            | 37/50 | 350
total            : number            | 37/50 | 356.19
paymentTerms     : string            | 37/50 | "PayPal"             ← eBay; manual dùng paymentTermId (ref)
shippingFee      : object            | 37/50 | {qty:1, option:"CUSTOM", value:6.19, amount:6.19}
trackingNumbers  : object[]          | 37/50 | [{code:"354487460719", courierName:"DHL Germany"}]
purchaseOrderDetails : object[]      | 50/50 | [ … ]  ← xem purchase-order-detail.md
packagePo            : object[]      | 50/50 | [ … ]  ← xem package-po.md
```

### Khối eBay (chỉ có khi `source = "ebay"`, ~37/50)

```
ebayOrderID      : string  | "06-14832-73748"   (= code)
ebaySellerId     : string  | "raffnix4711"
ebayBuyerID      : string  | "ryancisco2"       ← FE cột "Buyer"
ebayBuyerEmail   : string  | "buy2@ipsupply.com.au"
transactionId    : string  | "10082843855006"
orderLineItemId  : string  | "327234726713-10082843855006"
site             : string  | "ebay.de" | "ebay.com"
countryShipTo    : string  | "GER" | "USA"
ebayShippingAddress      : object | {Name,Street1,CityName,StateOrProvince,Country,CountryName,Phone,PostalCode,AddressOwner}
ebayShippingFee  : number  | 6.19
ebayPaidTime     : string(ISO) | "2026-06-27T23:27:48.106Z"
ebayShippedTime  : string|null | "2026-06-22T11:39:03.000Z"
amountPaid       : string  | "356.19"            ← lưu dạng string
amountPaidEbay   : number  | 356.19
totalEbay        : number  | 356.19
taxesEbay        : number  | 0
adjustmentAmount : number  | 0
amountSaved      : number  | 0
hasItemDiscount  : boolean | false
checkoutStatusEbay        : object | {eBayPaymentStatus,LastModifiedTime,PaymentMethod,Status,...}
shippingServiceSelectedEbay : object | {ShippingService,ShippingServiceCost,ShippingPackageInfo?}
shippingService  : string  | "DE_DHLPaket" | "USPSParcel"
paymentTerms     : string  | "PayPal"
noteToEbay       : object[] | [{transactionID,itemID,account,offerID,receivedDate,note,updatedAt}]
                            └─ "note" = log nhận hàng có chứa SN (xem serial-number.md)
```

### Khối Xero (hiếm, ~2/50)

```
xeroBillId       : string   | "1bf4bc1b-0ba8-40ec-a044-0abe826fdbec"   ← FE cột "Xero Bill"
xeroAttachmentsId: string[] | ["7e25e1c5-ee69-4200-bd21-52a4d75657cc"]
xeroError        : null
ebayInvoicePdf   : string   | "/pdf/purchaseorder/eBay_Invoice_04-14788-09069.pdf"
```

### Audit
```
createdAt : string(ISO) | updatedAt : string(ISO) | _iid : number (internal incrementing id)
```

## Đối chiếu nhanh với demo (`DB.purchaseOrders`)

| Demo | Thật | Ghi chú |
|---|---|---|
| `code` "IPS-PO0000042" | `code` (eBay = mã đơn eBay) | eBay PO **không** dùng IPS-PO |
| `source` "Manual/eBay/PR" | `source` "ebay" / (vắng) | thật chỉ có "ebay"; manual = không có field |
| `supplierName` | `supplier.name` | eBay = seller username |
| `paymentTerm` (chuỗi) | `paymentTerms` (eBay) / `paymentTermId` (manual ref) | |
| `tax` + `taxOption` | `totalTax`(object) | demo đơn giản hoá |
| `shippingFee` (số) | `shippingFee` (object {qty,option,value,amount}) | |
| `xeroBill` | `xeroBillId` | |
| `buyersNote` (header) | `notesOfBuyer` (ở **kiện** PackagePo) | sai vị trí ở demo |

Chi tiết mapping đầy đủ: `../purchase-demo/docs/PR-PO-DATA-NOTES.md` §2.4.
