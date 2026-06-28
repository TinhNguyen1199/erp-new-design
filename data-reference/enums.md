# Enum thật — module Purchase

> Nguồn: `ERPApiExtend/apis/src/libs/definination.ts`. Trích các enum liên quan PO/Package/SN.

## Trạng thái Purchase Order — `PURCHASE_ORDER_STATUSES`
```
draft · sent · incoming · receiving · partially received · received · cancelled · skipped
```
> Default khi tạo = `draft`. Demo `DEF.poStatus` từng thiếu `skipped`.

## Trạng thái kiện — `PACKAGE_PO_STATUSES`
```
Draft · Incoming · Received · Skipped
```

## Trạng thái Serial trong kho — `STATUES_STOCK_MODEL_SERIAL`
```
available · unavailable · pending incoming · packed · transferring
```
> FE map nhãn: available→"In Stock" · locked→"Locked" · sold→"Sold" · (khác)→"Out Stock".
> (Demo `SER_STATUS` đã dùng đúng tập này.)

## Trạng thái kiểm SN — `STATUSES_OF_SERIAL_NUMBER`
```
OK · ERROR
```

## Quan hệ SN cha/con — `STOCK_MODEL_SERIAL_OPTIONS`
```
Parent · Child
```
> Dùng cho RAM kit: 1 serial cha (parent) chứa nhiều serial con (child). Qty hiển thị `parent / child`.

## Điều kiện hàng — `PRODUCT_CONDITION`
```
NIB · NOB · REF · USEA · USEB · USEC · PART
```
> Viết tắt trong log: `UB` ≈ USEB. FE PODetails dropdown: `NIB (F/S)` · `NOB` · `USED`.

## Cảnh báo SN (chuỗi message FE dùng)
```
SN not in stock · SN is out stock · SN in stock · Different warehouse detected · Look like MAC Address, please check
```

## Kho mặc định — `DEFAULT_ORG_ID`
```
AU   = 5fadc798f070e4b64b53ac9c
US   = 5fadc7b0f070e4b64b53ac9d
VN   = 63815fd83ee5681c087692c6
ROOT = 5fadc73ff070e4b64b53ac94
```
> Trong dump thật, các PO đều `orgId = US (5fadc7b0…)` hoặc `AU`.
