/* ============================================================================
   IPS ERP — Purchase Module Demo  |  data.js
   window.DEF (enums) + window.DB (master data + generated transactional data).
   Field names & enum values mirror the real legacy MongoDB collections
   (LoopBack `{strict:false}` — shapes taken from controller aggregations /
   data-save payloads). All values fictional, for demo only.
   ========================================================================== */
(function () {
  "use strict";

  /* ---------- helpers ---------- */
  const pad = (n, l) => String(n).padStart(l, "0");
  const BASE = new Date(2026, 5, 28); // 2026-06-28 (month is 0-based)
  function daysAgo(n) { const d = new Date(BASE); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); }
  function daysAhead(n) { const d = new Date(BASE); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); }
  const pick = (arr, i) => arr[i % arr.length];

  /* ---------- DEF: enum option lists ({id,label}) ---------- */
  const def = (pairs) => pairs.map(p => Array.isArray(p) ? { id: p[0], label: p[1] } : { id: p, label: p });
  const DEF = {
    poStatus: def([["draft","Draft"],["sent","Sent"],["incoming","Incoming"],["receiving","Receiving"],
      ["partially received","Partially Received"],["received","Received"],["cancelled","Cancelled"]]),
    deliveryStatus: def([["Draft","Draft"],["Incoming","Incoming"],["Received","Received"],["Skipped","Skipped"]]),
    serialStatus: def([["available","Available"],["unavailable","Unavailable"],["pending incoming","Pending Incoming"],
      ["packed","Packed"],["transferring","Transferring"]]),
    condition: def([["NIB","NIB — New In Box"],["NOB","NOB — New Open Box"],["REF","REF — Refurbished"],
      ["USEA","USE-A — Used (A)"],["USEB","USE-B — Used (B)"],["USEC","USE-C — Used (C)"],["PART","PART — For Parts"]]),
    currency: def(["USD","AUD","NZD","EUR","GBP"]),
    courier: def(["Fedex","DHL","Auspost","StarTrack","TNT","UPS","USPS","Aramex","Sendle","CouriersPlease"]),
    tax: def([["GST","GST (10%)"],["GST_INCLUDED","GST incl. (10%)"],["EXPORT","Export (0%)"]]),
    shipping: def([["TBA","TBA"],["PRICE","Pick up ($0)"],["FLAT_RATE","Flat rate"],["CUSTOM","Custom"],
      ["CUSTOMERACC","On customer account"],["FREESHIPPING","Free shipping"]]),
    hashtags: def(["#RMA","#RTV","#REPAIRED","#DEFECTIVE","#COVERED"]),
    leadTime: def([["1w","1 week"],["2w","2 weeks"],["4w","4 weeks"],["6w","6 weeks"],["8w","8 weeks"]]),
    paymentTerm: def([["Prepaid","Prepaid"],["COD","COD"],["Net 7","Net 7"],["Net 15","Net 15"],
      ["Net 30","Net 30"],["Net 45","Net 45"],["Net 60","Net 60"]]),
    priority: def([["Low","Low"],["Medium","Medium"],["High","High"],["Urgent","Urgent"]]),
    prStatus: def([["Draft","Draft"],["Submitted","Submitted"],["Approved","Approved"],
      ["Rejected","Rejected"],["Converted to PO","Converted to PO"]]),
    poSource: def([["Manual","Manual"],["eBay","eBay"],["PR","PR"]]),
    rtvTrigger: def([["Customer RMA","Customer RMA"],["QC Fail","QC Fail"],["Stock Defect","Stock Defect"]]),
    dept: def(["Sales","IT","Warehouse","Finance","Operations"]),
    yesno: def([["1","Yes"],["0","No"]]),
    testlog: def([["with","With test log"],["without","Without test log"]]),
  };
  const RTV_STEPS = ["Create Case", "Request RA#", "Vendor Confirms", "Ship RTV_OUT", "Resolve", "Complete"];

  /* ---------- master data ---------- */
  const warehouses = [
    { id: "5fadc798f070e4b64b53ac9c", code: "AU", name: "Australia" },
    { id: "5fadc7b0f070e4b64b53ac9d", code: "US", name: "United States" },
    { id: "63815fd83ee5681c087692c6", code: "VN", name: "Vietnam" },
  ];
  const WH = { AU: warehouses[0].id, US: warehouses[1].id, VN: warehouses[2].id };

  const suppliers = [
    { id: "org-dicker", code: "SUP-0012", name: "Dicker Data",         type: "partner", country: "AU", currency: "AUD", paymentTerm: "Net 30", warranty: "12 months", scorecard: 4.6, onTime: 96, ebay: false, email: "orders@dickerdata.com.au" },
    { id: "org-ingram", code: "SUP-0007", name: "Ingram Micro",        type: "partner", country: "AU", currency: "AUD", paymentTerm: "Net 45", warranty: "12 months", scorecard: 4.3, onTime: 91, ebay: false, email: "au.orders@ingrammicro.com" },
    { id: "org-synnex", code: "SUP-0021", name: "Synnex / TD",         type: "partner", country: "AU", currency: "AUD", paymentTerm: "Net 30", warranty: "12 months", scorecard: 4.1, onTime: 88, ebay: false, email: "sales@au.tdsynnex.com" },
    { id: "org-cisco",  code: "SUP-0003", name: "Cisco Direct AU",     type: "partner", country: "AU", currency: "AUD", paymentTerm: "Net 30", warranty: "36 months", scorecard: 4.8, onTime: 98, ebay: false, email: "directau@cisco.com" },
    { id: "org-westcon",code: "SUP-0015", name: "Westcon-Comstor",     type: "partner", country: "AU", currency: "AUD", paymentTerm: "Net 45", warranty: "12 months", scorecard: 4.2, onTime: 90, ebay: false, email: "au@westcon.com" },
    { id: "org-king",   code: "SUP-0030", name: "Kingston AU",         type: "partner", country: "AU", currency: "AUD", paymentTerm: "Prepaid", warranty: "Lifetime", scorecard: 4.5, onTime: 94, ebay: false, email: "sales@kingston.com.au" },
    { id: "org-leader", code: "SUP-0041", name: "Leader Systems",      type: "partner", country: "AU", currency: "AUD", paymentTerm: "Net 30", warranty: "12 months", scorecard: 4.0, onTime: 86, ebay: false, email: "orders@leadersystems.com.au" },
    { id: "org-bluechip",code:"SUP-0052", name: "BlueChip IT",         type: "partner", country: "AU", currency: "AUD", paymentTerm: "Net 30", warranty: "12 months", scorecard: 3.9, onTime: 84, ebay: false, email: "sales@bluechip-it.com.au" },
    { id: "org-comworth",code:"SUP-0063", name: "Comworth Systems",    type: "partner", country: "AU", currency: "AUD", paymentTerm: "Net 30", warranty: "12 months", scorecard: 4.0, onTime: 87, ebay: false, email: "sales@comworth.com.au" },
    { id: "org-ebay1", code: "SUP-EB01", name: "eBay — ccnxlabs-2",    type: "partner", country: "US", currency: "USD", paymentTerm: "Prepaid", warranty: "30 days", scorecard: 3.7, onTime: 80, ebay: true,  email: "via eBay" },
    { id: "org-ebay2", code: "SUP-EB02", name: "eBay — ipsupply_com_au", type: "partner", country: "AU", currency: "AUD", paymentTerm: "Prepaid", warranty: "30 days", scorecard: 3.8, onTime: 82, ebay: true, email: "via eBay" },
    { id: "org-ebay3", code: "SUP-EB03", name: "eBay — usa_networksz", type: "partner", country: "US", currency: "USD", paymentTerm: "Prepaid", warranty: "30 days", scorecard: 3.6, onTime: 79, ebay: true,  email: "via eBay" },
  ];
  const nonEbay = suppliers.filter(s => !s.ebay);
  const ebaySup = suppliers.filter(s => s.ebay);

  // attach contact persons (address lives on contacts, not the org — matches legacy Organization→contactPersons)
  const CITY = [["Sydney", "NSW", "2000"], ["Melbourne", "VIC", "3000"], ["Brisbane", "QLD", "4000"], ["Perth", "WA", "6000"], ["Adelaide", "SA", "5000"], ["Auckland", "NZ", "1010"]];
  suppliers.forEach((s, i) => {
    if (s.ebay) { s.contactPersons = []; return; }
    const c = CITY[i % CITY.length]; const dom = (s.email.split("@")[1] || "supplier.com");
    s.contactPersons = [
      { id: s.id + "-c1", fullName: "Sales Desk", position: "Account Manager", email: "sales@" + dom, tel: "+61 2 " + (8000 + i * 7) + " " + pad(1000 + i, 4), address1: (10 + i) + " Distribution Way", address2: "Unit " + (1 + i % 9), city: c[0], state: c[1], postCode: c[2], country: "Australia", shipTo: "1", billTo: "0" },
      { id: s.id + "-c2", fullName: "Accounts Payable", position: "Finance", email: "accounts@" + dom, tel: "+61 2 " + (8000 + i * 7) + " " + pad(2000 + i, 4), address1: (10 + i) + " Distribution Way", address2: "Level 2", city: c[0], state: c[1], postCode: c[2], country: "Australia", shipTo: "0", billTo: "1" },
    ];
  });

  const products = [
    { id:"pm01", code:"C9200L-24P-4G",      name:"Cisco Catalyst 9200L 24-port PoE+ 4x1G", brand:"Cisco",    category:"Switch",   price:1240, snp:"FOC" },
    { id:"pm02", code:"C9300-48U-A",        name:"Cisco Catalyst 9300 48-port UPoE",       brand:"Cisco",    category:"Switch",   price:2450, snp:"FCW" },
    { id:"pm03", code:"C9300-24T-A",        name:"Cisco Catalyst 9300 24-port Data",       brand:"Cisco",    category:"Switch",   price:1980, snp:"FCW" },
    { id:"pm04", code:"WS-C2960X-48FPS-L",  name:"Cisco Catalyst 2960X 48-port PoE",       brand:"Cisco",    category:"Switch",   price:1450, snp:"FDO" },
    { id:"pm05", code:"JL667A",             name:"Aruba 2930F 48G PoE+ 4SFP+",             brand:"Aruba",    category:"Switch",   price:1820, snp:"SG"  },
    { id:"pm06", code:"JL678A",             name:"Aruba 2930F 8G PoE+ 2SFP+",              brand:"Aruba",    category:"Switch",   price:980,  snp:"SG"  },
    { id:"pm07", code:"J9772A",             name:"Aruba 2530 48G PoE+",                    brand:"Aruba",    category:"Switch",   price:760,  snp:"CN"  },
    { id:"pm08", code:"EX2300-24T",         name:"Juniper EX2300 24-port",                 brand:"Juniper",  category:"Switch",   price:1320, snp:"JN"  },
    { id:"pm09", code:"MX204",              name:"Juniper MX204 Router",                   brand:"Juniper",  category:"Router",   price:9800, snp:"JN"  },
    { id:"pm10", code:"KSM32RD8/32HCR",     name:"Kingston 32GB DDR4-3200 ECC RDIMM",      brand:"Kingston", category:"Memory",   price:400,  snp:"KX"  },
    { id:"pm11", code:"KSM26RD4/32HAI",     name:"Kingston 32GB DDR4-2666 ECC RDIMM",      brand:"Kingston", category:"Memory",   price:320,  snp:"KX"  },
    { id:"pm12", code:"SRT3000RMXLI",       name:"APC Smart-UPS SRT 3000VA RM",            brand:"APC",      category:"Power",    price:1500, snp:"AS"  },
    { id:"pm13", code:"SMT1500RMI2U",       name:"APC Smart-UPS 1500VA RM",                brand:"APC",      category:"Power",    price:720,  snp:"AS"  },
    { id:"pm14", code:"SFP-10G-SR",         name:"Cisco 10GBASE-SR SFP+ Module",           brand:"Cisco",    category:"Optic",    price:50,   snp:"OPT" },
    { id:"pm15", code:"SFP-10G-LR",         name:"Cisco 10GBASE-LR SFP+ Module",           brand:"Cisco",    category:"Optic",    price:120,  snp:"OPT" },
    { id:"pm16", code:"QSFP-40G-SR4",       name:"Cisco 40GBASE-SR4 QSFP Module",          brand:"Cisco",    category:"Optic",    price:180,  snp:"OPT" },
    { id:"pm17", code:"MR46-HW",            name:"Meraki MR46 Wi-Fi 6 AP",                 brand:"Meraki",   category:"Wireless", price:1100, snp:"Q2"  },
    { id:"pm18", code:"MS225-48LP-HW",      name:"Meraki MS225 48-port PoE",               brand:"Meraki",   category:"Switch",   price:2600, snp:"Q2"  },
    { id:"pm19", code:"U6-PRO",             name:"Ubiquiti UniFi U6 Pro AP",               brand:"Ubiquiti", category:"Wireless", price:240,  snp:"UI"  },
    { id:"pm20", code:"R740",               name:"Dell PowerEdge R740 Server",             brand:"Dell",     category:"Server",   price:5200, snp:"DL"  },
  ];
  const byCode = {}; products.forEach(p => byCode[p.code] = p);

  const configurationTerms = [
    { id:"t1", type:"payment_terms", name:"Net 30", days:30 }, { id:"t2", type:"payment_terms", name:"Net 45", days:45 },
    { id:"t3", type:"payment_terms", name:"Net 60", days:60 }, { id:"t4", type:"payment_terms", name:"Prepaid", days:0 },
    { id:"t5", type:"warranty_terms", name:"12 months", days:365 }, { id:"t6", type:"warranty_terms", name:"36 months", days:1095 },
  ];

  /* ---------- serial number generator ---------- */
  const ALNUM = "0123456789ABCDEFGHJKLMNPRSTUVWXYZ";
  function snFor(prefix, seed) {
    let s = prefix;
    for (let k = 0; k < 8; k++) s += ALNUM[(seed * 7 + k * 13 + prefix.length * 5) % ALNUM.length];
    return s;
  }
  const CONDS = ["NIB", "NOB", "REF", "USEA", "USEB", "USEC"];

  /* ---------- generate Purchase Orders (~30) ---------- */
  const statusPlan = ["incoming","receiving","partially received","received","incoming","sent",
    "incoming","receiving","partially received","received","draft","cancelled"];
  const delivFromStatus = (st) => st === "received" ? "Received"
    : (st === "receiving" || st === "partially received" || st === "incoming") ? "Incoming"
    : st === "cancelled" ? "Skipped" : "Draft";

  const purchaseOrders = [];
  for (let i = 0; i < 30; i++) {
    const num = 42 - i;
    const code = "IPS-PO" + pad(num, 7);
    const source = pick(["Manual", "eBay", "PR", "Manual", "eBay", "Manual"], i);
    const sup = source === "eBay" ? pick(ebaySup, i) : pick(nonEbay, i);
    const wh = pick([WH.AU, WH.AU, WH.US, WH.AU, WH.VN, WH.AU], i);
    const status = pick(statusPlan, i);
    const p1 = pick(products, i);
    const qty = 2 + (i % 5);
    const cond = pick(CONDS, i);
    // _serialsAll = full set of serials the line WILL have once fully received (kept for package/QC gen).
    // Real data: a line only carries serialNumbers AFTER goods are received & scanned — see data-reference/serial-number.md.
    const lines = [{ productModelId: p1.code, ebayTitle: source === "eBay" ? (p1.name + " ×" + qty) : "",
      quantity: qty, unitPrice: p1.price, condition: cond, serialNumbers: [],
      _serialsAll: Array.from({ length: qty }, (_, k) => snFor(p1.snp, i * 31 + k)) }];
    if (i % 4 === 1) { // second line on some
      const p2 = pick(products, i + 7); const q2 = 1 + (i % 3);
      lines.push({ productModelId: p2.code, ebayTitle: "", quantity: q2, unitPrice: p2.price, condition: cond,
        serialNumbers: [], _serialsAll: Array.from({ length: q2 }, (_, k) => snFor(p2.snp, i * 17 + k)) });
    }
    // per-line received (source of truth for receipt progress); SN reflect ONLY the received qty (matches real BE)
    lines.forEach(l => {
      l.received = status === "received" ? l.quantity : status === "partially received" ? Math.ceil(l.quantity / 2) : 0;
      l.serialNumbers = (l._serialsAll || []).slice(0, l.received);
    });
    const total = lines.reduce((s, l) => s + l.quantity * l.unitPrice, 0);
    const orderDate = daysAgo(2 + i);
    const hasReceived = (status === "received" || status === "partially received" || status === "receiving");
    const receivedDate = hasReceived ? daysAgo(1 + (i % 3)) : null;
    const courier = pick(DEF.courier.map(c => c.id), i);
    const pkgDeliv = delivFromStatus(status);
    const shippingFee = i % 4 === 0 ? 0 : 25 + (i % 3) * 15;
    const taxOption = sup.currency === "USD" ? "EXPORT" : "GST";
    const tax = taxOption === "GST" ? Math.round((total + shippingFee) * 0.10) : 0;
    const grandTotal = total + shippingFee + tax;
    purchaseOrders.push({
      id: code, code, source, supplierId: sup.id, supplierName: sup.name, orgId: wh,
      status, orderDate, receivedDate, currency: sup.currency, reference: source === "eBay" ? ("EBAY-ORD-" + (90 + i)) : (p1.category.toUpperCase() + "-" + (100 + i)),
      paymentTerm: sup.paymentTerm,
      addressShipToId: ((sup.contactPersons || []).find(c => c.shipTo === "1") || (sup.contactPersons || [])[0] || {}).id || null,
      addressBillToId: ((sup.contactPersons || []).find(c => c.billTo === "1") || (sup.contactPersons || [])[0] || {}).id || null,
      ebayOrderID: source === "eBay" ? ("22-" + (10000 + i * 37) + "-" + (50000 + i * 11)) : null,
      ebayBuyerID: source === "eBay" ? sup.name.replace("eBay — ", "") : null,
      xeroBill: (status === "received" && i % 3 === 0) ? ("BILL-" + (4400 + i)) : null,
      buyersNote: source === "eBay" && i % 5 === 0 ? "Please ship ASAP" : "",
      subTotal: total, shippingFee, taxOption, tax, total: grandTotal,
      lines,
      packages: [{ packagePoNo: code + "-P01", trackingNumber: courier.slice(0, 2).toUpperCase() + pad(9900000 + i * 137, 8),
        courier, statusDelivery: pkgDeliv, receivedDate, receivedBy: receivedDate ? "Trevor Ng" : null }],
      files: i % 3 === 0 ? [{ name: code.toLowerCase() + ".pdf", type: "pdf", size: (60 + i) + " KB" }] : [],
      activity: [{ ts: orderDate + " 09:00", who: source === "eBay" ? "System" : "Daniel Pham",
        text: source === "eBay" ? "Synced from eBay & auto-approved" : "PO created (" + source + ")", ok: true }],
    });
  }

  /* ---------- approval: Manual POs need approval (tiered); PR/eBay auto ---------- */
  purchaseOrders.forEach(p => {
    p.approval = p.source !== "Manual" ? "auto" : (p.status === "draft" ? "pending" : "approved");
    p.dropShip = false; p.salesOrderRef = null; p.shipToCustomer = null;
    p.asn = (p.status === "incoming") ? { confirmedAt: daysAgo(2), eta: daysAhead(3), trackingNumber: (p.packages[0] || {}).trackingNumber || "—", courier: (p.packages[0] || {}).courier || "Auspost" } : null;
  });
  const _mkManualPO = (code, prod, qty, ship, ref) => {
    const prd = byCode[prod]; const sub = prd.price * qty; const tax = Math.round((sub + ship) * 0.10);
    return { id: code, code, source: "Manual", supplierId: "org-dicker", supplierName: "Dicker Data", orgId: WH.AU, status: "draft", orderDate: daysAgo(0), receivedDate: null, currency: "AUD", reference: ref, paymentTerm: "Net 30", addressShipToId: "org-dicker-c1", addressBillToId: "org-dicker-c2", ebayOrderID: null, ebayBuyerID: null, xeroBill: null, buyersNote: "", subTotal: sub, shippingFee: ship, taxOption: "GST", tax: tax, total: sub + ship + tax, lines: [{ productModelId: prod, ebayTitle: "", quantity: qty, received: 0, unitPrice: prd.price, condition: "NIB", serialNumbers: [] }], packages: [], quotes: [], files: [], activity: [{ ts: daysAgo(0) + " 09:00", who: "Daniel Pham", text: "PO created (Manual) — awaiting approval", ok: true }], approval: "pending" };
  };
  purchaseOrders.push(_mkManualPO("IPS-PO0000043", "C9300-48U-A", 4, 0, "Catalyst 9300 (Director approval)"));
  purchaseOrders.push(_mkManualPO("IPS-PO0000044", "SFP-10G-SR", 12, 25, "Optics buffer (Team Lead tier)"));
  // drop-ship PO: supplier ships direct to customer, linked to a sales order
  purchaseOrders.push((function () { const prod = byCode["JL667A"]; const qty = 3, ship = 0; const sub = prod.price * qty; const tax = Math.round((sub + ship) * 0.10); return { id: "IPS-PO0000045", code: "IPS-PO0000045", source: "Manual", supplierId: "org-ingram", supplierName: "Ingram Micro", orgId: WH.AU, status: "sent", orderDate: daysAgo(1), receivedDate: null, currency: "AUD", reference: "Drop-ship for ACME", paymentTerm: "Net 45", addressShipToId: "org-ingram-c1", addressBillToId: "org-ingram-c2", ebayOrderID: null, ebayBuyerID: null, xeroBill: null, buyersNote: "", subTotal: sub, shippingFee: ship, taxOption: "GST", tax: tax, total: sub + ship + tax, lines: [{ productModelId: "JL667A", ebayTitle: "", quantity: qty, received: 0, unitPrice: prod.price, condition: "NIB", serialNumbers: [] }], packages: [], quotes: [], files: [], approval: "approved", dropShip: true, salesOrderRef: "SO-2026-118", shipToCustomer: "ACME Pty Ltd, 5 George St, Sydney NSW", asn: null, activity: [{ ts: daysAgo(1) + " 09:00", who: "Daniel Pham", text: "Drop-ship PO created (SO-2026-118)", ok: true }] }; })());

  /* ---------- seed supplier bills on a few received POs (3-way match demo) ---------- */
  const recvPOs = purchaseOrders.filter(p => p.status === "received");
  if (recvPOs[0]) { const p = recvPOs[0]; p.bill = { billNo: "BILL-4500", date: daysAgo(1), status: "Approved", note: "", lines: p.lines.map(l => ({ model: l.productModelId, qty: l.received, unitPrice: l.unitPrice })) }; p.xeroBill = p.bill.billNo; }
  if (recvPOs[1]) { const p = recvPOs[1]; p.bill = { billNo: "BILL-4501", date: daysAgo(1), status: "On hold", note: "Supplier price higher than PO", lines: p.lines.map((l, ix) => ({ model: l.productModelId, qty: l.received, unitPrice: ix === 0 ? Math.round(l.unitPrice * 1.08) : l.unitPrice })) }; p.xeroBill = p.bill.billNo; }
  if (recvPOs[2]) { const p = recvPOs[2]; p.bill = { billNo: "BILL-4502", date: daysAgo(2), status: "On hold", note: "Billed more than received", lines: p.lines.map((l, ix) => ({ model: l.productModelId, qty: l.received + (ix === 0 ? 2 : 0), unitPrice: l.unitPrice })) }; p.xeroBill = p.bill.billNo; }

  /* ---------- generate Incoming Packages (PackagePo) (~22) ---------- */
  const packagePo = [];
  // normal packages derived from first 18 POs
  const FILE_KINDS = ["image", "label", "box"];
  function genFiles(no, n) {
    return Array.from({ length: n }, (_, f) => {
      const kind = FILE_KINDS[f % FILE_KINDS.length], pdf = kind === "label";
      return { name: no.toLowerCase() + "-" + kind + (pdf ? ".pdf" : ".jpg"), kind, type: pdf ? "application/pdf" : "image/jpeg", isImage: !pdf, url: "" };
    });
  }
  purchaseOrders.slice(0, 18).forEach((po, i) => {
    const pk = po.packages[0]; if (!pk) return;
    const qc = pk.statusDelivery === "Received" ? (i % 7 === 0 ? "fail" : "pass") : "pending";
    const details = po.lines.map((l, li) => ({
      productModelId: l.productModelId, condition: l.condition, quantity: l.quantity, isRAM: false,
      ebayItemId: po.source === "eBay" ? ("2" + pad(50000 + i * 37 + li * 7, 11)) : null,
      // package = the physical box being received → list the FULL set of serials to QC (not just PO-confirmed ones)
      serials: (l._serialsAll || l.serialNumbers).map((sn, k) => ({
        serialNumberA: sn,
        optionVisualInspection: {
          statusPortsPOE: qc === "pending" ? null : (qc === "fail" && k === 0 ? false : true),
          statusChassis: qc === "pending" ? null : (qc === "fail" && k === 0 ? false : true),
        },
        hasScanLog: i % 2 === 0,
      })),
    }));
    // package-level QC aggregate (mirrors BE statusPortsPOE / statusChassis / hasTestLog booleans)
    const aggPorts = qc === "pending" ? null : qc !== "pass" ? false : true;
    const aggChassis = aggPorts, hasTestLog = i % 2 === 0;
    const listFiles = genFiles(pk.packagePoNo, (i % 3) + 1);
    const hashtags = i % 4 === 0 ? [po.orgId === WH.US ? "#2US" : "#2AUS"] : [];
    const aiInfo = po.source === "eBay" ? po.lines.map(l => ({ qty: l.quantity, brand: (byCode[l.productModelId] || {}).brand || "—", partNumber: l.productModelId, condition: l.condition })) : [];
    const info = po.source === "eBay" ? ((byCode[po.lines[0].productModelId] || {}).name + " ×" + po.lines[0].quantity) : po.reference;
    const shipping = pk.statusDelivery === "Received"
      ? { status: "Delivered", estimatedDelivery: pk.receivedDate, details: [
          { eventDescription: "Delivered — signed by " + (pk.receivedBy || "warehouse"), time: (pk.receivedDate || po.orderDate) + " 10:02" },
          { eventDescription: "Out for delivery", time: daysAgo(2 + (i % 3)) + " 07:30" },
          { eventDescription: "Arrived at local depot", time: daysAgo(3 + (i % 3)) + " 21:10" }] }
      : { status: "In transit", estimatedDelivery: daysAhead(1 + (i % 3)), details: [
          { eventDescription: "In transit to destination", time: daysAgo(1) + " 14:00" },
          { eventDescription: "Shipment picked up by " + pk.courier, time: daysAgo(2) + " 09:00" }] };
    packagePo.push({
      id: pk.packagePoNo, packagePoNo: pk.packagePoNo, purchaseOrderId: po.code, supplierId: po.supplierId,
      supplierName: po.supplierName, seller: { name: po.supplierName }, orgId: po.orgId,
      trackingNumber: pk.trackingNumber, courier: pk.courier,
      statusDelivery: pk.statusDelivery, receivedDate: pk.receivedDate, receivedBy: pk.receivedBy,
      totalQty: po.lines.reduce((s, l) => s + l.quantity, 0), isReturned: 0, type: "normal",
      qc, statusPortsPOE: aggPorts, statusChassis: aggChassis, hasTestLog,
      notesOfBuyer: po.buyersNote, notes: i % 5 === 0 ? "Repacked at dock — outer box damaged in transit" : "",
      info, filesCount: i % 3, listFiles, hashtags, infoEstReceivedAi: aiInfo, statusShipping: shipping,
      details, rtvNo: null,
      activity: [{ ts: (pk.receivedDate || po.orderDate) + " 10:00", who: "Warehouse",
        text: pk.statusDelivery === "Received" ? ("Received — QC " + qc.toUpperCase()) : "In transit (ASN)", ok: qc !== "fail" }],
    });
  });
  // a few returns (RMA / RTV)
  const returns = [
    { type: "rma", supplierName: "Customer: ACME Pty Ltd", p: "C9200L-24P-4G", cond: "USEB", note: "Customer reports PoE dead on ports 1-12" },
    { type: "rtv", supplierName: "Return to: Cisco Direct AU", p: "C9300-48U-A", cond: "REF", note: "Vendor replacement inbound (RA-EB-77120)" },
    { type: "rma", supplierName: "Customer: Telco North", p: "JL667A", cond: "USEC", note: "DOA on arrival to customer" },
  ];
  returns.forEach((r, i) => {
    const no = (r.type === "rma" ? "RMA-CUST-" : "RTV-IN-") + pad(70 + i, 6);
    const prod = byCode[r.p];
    packagePo.push({
      id: no, packagePoNo: no, purchaseOrderId: "—", supplierId: null, supplierName: r.supplierName,
      seller: { name: r.supplierName }, orgId: WH.AU, trackingNumber: "—", courier: "Customer drop-off",
      statusDelivery: "Incoming", receivedDate: daysAgo(2 + i), receivedBy: null, totalQty: 1,
      isReturned: 1, type: r.type, qc: "pending",
      statusPortsPOE: null, statusChassis: null, hasTestLog: true,
      notesOfBuyer: "", notes: r.note, info: prod.name + " — " + (r.type === "rma" ? "customer return" : "vendor return"),
      filesCount: 2, listFiles: genFiles(no, 2), hashtags: [r.type === "rma" ? "#RMA" : "#RTV"],
      infoEstReceivedAi: [], rtvNo: null,
      statusShipping: { status: "Received at warehouse", estimatedDelivery: daysAgo(2 + i), details: [
        { eventDescription: r.type === "rma" ? "Customer drop-off logged" : "Vendor return inbound", time: daysAgo(2 + i) + " 15:00" }] },
      details: [{ productModelId: r.p, condition: r.cond, quantity: 1, isRAM: false, ebayItemId: null,
        serials: [{ serialNumberA: snFor(prod.snp, 900 + i), optionVisualInspection: { statusPortsPOE: null, statusChassis: null }, hasScanLog: true, note: r.note }] }],
      activity: [{ ts: daysAgo(2 + i) + " 15:00", who: "Sales", text: r.type === "rma" ? "Customer return logged (RMA)" : "Supplier return inbound (RTV)", ok: true }],
    });
  });

  /* ---------- generate StockModelSerial (~42) ---------- */
  const SER_STATUS = ["available","available","available","unavailable","packed","pending incoming","transferring","available"];
  const stockModelSerial = [];
  for (let i = 0; i < 42; i++) {
    const prod = pick(products, i);
    const sup = pick(nonEbay, i);
    const wh = pick([WH.AU, WH.AU, WH.US, WH.VN], i);
    const status = pick(SER_STATUS, i);
    const tags = i % 7 === 0 ? ["#RMA"] : i % 11 === 0 ? ["#RTV"] : i % 13 === 0 ? ["#DEFECTIVE"] : i % 17 === 0 ? ["#COVERED"] : [];
    const po = pick(purchaseOrders, i);
    stockModelSerial.push({
      id: "sn" + i, serialNumberA: snFor(prod.snp, 1000 + i), condition: pick(CONDS, i), status,
      productModelId: prod.code, infoModel: { code: prod.code, name: prod.name }, supplierId: sup.id, supplierName: sup.name,
      orgId: wh, location: String.fromCharCode(65 + (i % 6)) + "-" + (1 + i % 20) + "-" + (1 + i % 4),
      hashtags: tags, dateIn: daysAgo(3 + i),
      optionVisualInspection: { statusPortsPOE: i % 3 !== 0, statusChassis: i % 4 !== 0 },
      parentSN: null, listChildSN: [], purchaseOrderId: po.code,
      requestRTVFlag: tags.indexOf("#RTV") >= 0, requestRTVConfirm: false,
      hasScanLog: i % 2 === 0, notes: tags.length ? ("Flagged " + tags.join(",")) : "",
    });
  }
  // a RAM parent/child bundle example
  stockModelSerial.push({
    id: "sn-ram", serialNumberA: "KIT-DDR4-8841", condition: "NIB", status: "available",
    productModelId: "KSM32RD8/32HCR", infoModel: { code: "KSM32RD8/32HCR", name: "Kingston 32GB DDR4-3200 ECC" },
    supplierId: "org-king", supplierName: "Kingston AU", orgId: WH.US, location: "B-2-1", hashtags: [], dateIn: daysAgo(4),
    optionVisualInspection: { statusPortsPOE: true, statusChassis: true },
    parentSN: "KIT-DDR4-8841", listChildSN: ["KX-3200-0001", "KX-3200-0002", "KX-3200-0003", "KX-3200-0004"],
    purchaseOrderId: "IPS-PO0000041", requestRTVFlag: false, requestRTVConfirm: false, hasScanLog: false,
    notes: "4×32GB RAM kit (parent serial)",
  });

  /* ---------- RTV cases (formal lifecycle) (~8) ---------- */
  const rtvCases = [
    { trigger: "Customer RMA", sup: "org-cisco", po: "IPS-PO0000028", model: "C9200L-24P-4G", step: 1, ra: "(pending)", res: null, reason: "Customer return — PoE controller failure (vendor fault)" },
    { trigger: "QC Fail", sup: "org-ebay1", po: "IPS-PO0000037", model: "JL667A", step: 3, ra: "RA-EB-77120", res: "Replacement", reason: "QC fail on receipt — chassis damaged" },
    { trigger: "Stock Defect", sup: "org-king", po: "IPS-PO0000019", model: "KSM32RD8/32HCR", step: 5, ra: "RA-KN-5521", res: "Credit", reason: "DOA module found during cycle count" },
    { trigger: "QC Fail", sup: "org-ingram", po: "IPS-PO0000040", model: "C9300-48U-A", step: 2, ra: "(pending)", res: null, reason: "Port bank 2 not linking at 1G" },
    { trigger: "Customer RMA", sup: "org-westcon", po: "IPS-PO0000031", model: "MS225-48LP-HW", step: 4, ra: "RA-WC-3320", res: "Replacement", reason: "Customer RMA — fan failure" },
    { trigger: "Stock Defect", sup: "org-dicker", po: "IPS-PO0000026", model: "C9300-24T-A", step: 0, ra: "(pending)", res: null, reason: "Cosmetic dents found in stock" },
    { trigger: "QC Fail", sup: "org-synnex", po: "IPS-PO0000022", model: "SRT3000RMXLI", step: 5, ra: "RA-SX-1180", res: "Credit", reason: "UPS battery dead on arrival" },
    { trigger: "Customer RMA", sup: "org-cisco", po: "IPS-PO0000015", model: "C9300-48U-A", step: 3, ra: "RA-CS-9901", res: "Replacement", reason: "Customer RMA — boot loop" },
  ].map((c, i) => {
    const s = suppliers.find(x => x.id === c.sup);
    const tl = [{ ts: daysAgo(10 - i) + " 09:00", text: "Case created (" + c.trigger + ")", ok: true }];
    if (c.step >= 1) tl.push({ ts: daysAgo(9 - i) + " 10:00", text: "RA# requested from vendor", ok: true });
    if (c.step >= 2 && c.ra !== "(pending)") tl.push({ ts: daysAgo(8 - i) + " 11:00", text: "RA# " + c.ra + " received", ok: true });
    if (c.step >= 3 && c.res) tl.push({ ts: daysAgo(7 - i) + " 09:30", text: "Vendor confirmed → " + c.res, ok: true });
    if (c.step >= 4) tl.push({ ts: daysAgo(6 - i) + " 14:00", text: "Shipped RTV_OUT", ok: true });
    if (c.step >= 5) tl.push({ ts: daysAgo(5 - i) + " 10:00", text: "Resolved & completed", ok: true });
    return {
      id: "IPS-RTV" + pad(8 - i + 0, 7), no: "IPS-RTV" + pad(20 - i, 7), supplierId: c.sup, supplierName: s.name,
      trigger: c.trigger, poNo: c.po, model: c.model, serials: [snFor(byCode[c.model].snp, 500 + i)],
      reason: c.reason, ra: c.ra, step: c.step, resolution: c.res, value: byCode[c.model].price, date: daysAgo(10 - i),
      timeline: tl.reverse(),
    };
  });

  /* ---------- Supplier Pricing (wtbquote-result) (~26) ---------- */
  const PSTATUS = ["Done", "Draft", "Expired"];
  const supplierPricing = [];
  for (let i = 0; i < 26; i++) {
    const prod = pick(products, i);
    const sup = pick(nonEbay, i);
    const wh = pick([WH.AU, WH.US, WH.VN], i);
    supplierPricing.push({
      id: "wtb" + i, wtbNo: "WTB-" + pad(2200 - i, 5), model: prod.code, brand: prod.brand,
      partnerId: sup.id, partner: sup.name, orgId: wh, condition: pick(CONDS, i),
      requiredQty: 1 + (i % 8), availableQty: 5 + (i * 3) % 60,
      price: Math.round(prod.price * (0.92 + (i % 9) * 0.02)), currency: sup.currency,
      leadTime: pick(["1w", "2w", "4w", "6w"], i), includeShipping: i % 3 === 0,
      shippingFee: i % 3 === 0 ? 0 : 25 + (i % 4) * 15,
      expectedDate: daysAhead(3 + (i % 14)), dateReturn: daysAhead(30 + (i % 20)),
      status: pick(PSTATUS, i), email: sup.email, source: pick(["UNEDA", "BrokerBin", "Direct", "Disti feed"], i),
      preferred: false,
    });
  }
  // mark the cheapest offer per model as preferred
  const _bestByModel = {};
  supplierPricing.forEach(r => { if (!_bestByModel[r.model] || r.price < _bestByModel[r.model].price) _bestByModel[r.model] = r; });
  Object.keys(_bestByModel).forEach(m => { _bestByModel[m].preferred = true; });
  // per-model comparison view (offers + history + disti feed) for first 8 models
  const pricingByModel = products.slice(0, 8).map(prod => {
    const offers = nonEbay.slice(0, 3 + (prod.id.charCodeAt(2) % 2)).map((s, k) => ({
      partner: s.name, price: Math.round(prod.price * (0.95 + k * 0.03)), currency: "AUD",
      availQty: 10 + k * 12, reqQty: 5, leadTime: pick(["1w","2w","4w"], k), terms: s.paymentTerm,
      condition: "NIB", eff: daysAgo(20 + k * 5), exp: daysAhead(60 - k * 10), scorecard: s.scorecard, preferred: k === 0,
    }));
    return {
      model: prod.code, desc: prod.name, brand: prod.brand, offers,
      disti: [
        { sku: prod.code, source: "Dicker Data", brand: prod.brand.toUpperCase(), price: offers[0].price, priceRrp: Math.round(prod.price * 1.35), currency: "AUD", priceUsd: Math.round(offers[0].price * 0.655), qty: 40, importedAt: daysAgo(0) + " 02:00" },
        { sku: prod.code, source: "Synnex / TD", brand: prod.brand.toUpperCase(), price: Math.round(prod.price * 1.02), priceRrp: Math.round(prod.price * 1.35), currency: "AUD", priceUsd: Math.round(prod.price * 1.02 * 0.655), qty: 12, importedAt: daysAgo(0) + " 02:00" },
      ],
      history: [
        { date: daysAgo(5), partner: offers[0].partner, price: offers[0].price, by: "RFQ capture", current: true },
        { date: daysAgo(35), partner: offers[0].partner, price: Math.round(prod.price * 1.02), by: "Disti feed", current: false },
        { date: daysAgo(65), partner: offers[Math.min(1, offers.length - 1)].partner, price: Math.round(prod.price * 1.05), by: "Manual", current: false },
      ],
    };
  });

  /* ---------- Purchase Requests (new intake) (~8) ---------- */
  const purchaseRequests = [
    { title: "Catalyst 9200L for ACME rollout", req: "Daniel Pham", dept: "Sales", wh: "AU", prio: "High", status: "Submitted",
      model: "C9200L-24P-4G", qty: 5, poNo: null,
      quotes: [["org-dicker", 1240, "2w", "Net 30", 4.6, true], ["org-cisco", 1250, "1w", "Net 30", 4.8, false], ["org-ingram", 1290, "1w", "Net 45", 4.3, false]] },
    { title: "DDR4 ECC RAM — US stock top-up", req: "Lena Vo", dept: "IT", wh: "US", prio: "Medium", status: "Approved",
      model: "KSM32RD8/32HCR", qty: 8, poNo: "IPS-PO0000041",
      quotes: [["org-king", 400, "1w", "Prepaid", 4.5, true], ["org-synnex", 412, "2w", "Net 30", 4.1, false]] },
    { title: "10G SFP+ optics buffer stock", req: "Trevor Ng", dept: "Warehouse", wh: "AU", prio: "Low", status: "Draft",
      model: "SFP-10G-SR", qty: 20, poNo: null, quotes: [] },
    { title: "UPS units for server room", req: "Frank Li", dept: "Operations", wh: "AU", prio: "High", status: "Submitted",
      model: "SRT3000RMXLI", qty: 3, poNo: null,
      quotes: [["org-synnex", 1500, "2w", "Net 30", 4.1, true], ["org-leader", 1540, "4w", "Net 30", 4.0, false]] },
    { title: "Meraki APs for new office", req: "Daniel Pham", dept: "Sales", wh: "AU", prio: "Medium", status: "Approved",
      model: "MR46-HW", qty: 6, poNo: null,
      quotes: [["org-cisco", 1100, "2w", "Net 30", 4.8, true], ["org-westcon", 1135, "4w", "Net 45", 4.2, false]] },
    { title: "Juniper EX2300 spares", req: "Kay Nguyen", dept: "IT", wh: "AU", prio: "Low", status: "Rejected",
      model: "EX2300-24T", qty: 2, poNo: null, quotes: [["org-bluechip", 1380, "6w", "Net 30", 3.9, true]] },
    { title: "Aruba 2930F for Telco North", req: "Lena Vo", dept: "Sales", wh: "AU", prio: "Urgent", status: "Submitted",
      model: "JL667A", qty: 4, poNo: null,
      quotes: [["org-ingram", 1820, "1w", "Net 45", 4.3, true], ["org-westcon", 1860, "2w", "Net 45", 4.2, false]] },
    { title: "Dell R740 for virtualization", req: "Frank Li", dept: "Operations", wh: "US", prio: "High", status: "Draft",
      model: "R740", qty: 1, poNo: null, quotes: [] },
  ].map((r, i) => {
    const prod = byCode[r.model];
    const est = prod.price * r.qty;
    return {
      id: "IPS-PR" + pad(15 - i, 7), no: "IPS-PR" + pad(15 - i, 7), title: r.title, requester: r.req, dept: r.dept,
      warehouse: r.wh, priority: r.prio, status: r.status, estValue: est, poNo: r.poNo, date: daysAgo(2 + i),
      neededBy: daysAhead(7 + (i % 14)), currency: "AUD",
      justification: r.title + " — required for " + r.dept + " operations.",
      lines: [{ productModelId: r.model, desc: prod.name, qty: r.qty, condition: "NIB", estUnit: prod.price }],
      rfq: { sentTo: r.quotes.length ? Math.max(r.quotes.length, 2) : 0, received: r.quotes.length },
      quotes: r.quotes.map(q => ({ supplierId: q[0], partner: suppliers.find(s => s.id === q[0]).name, unit: q[1], leadTime: q[2], terms: q[3], scorecard: q[4], recommended: q[5] })),
      approval: r.status === "Approved" ? "approved" : r.status === "Rejected" ? "rejected" : r.status === "Submitted" ? "pending" : "draft",
      activity: [{ ts: daysAgo(2 + i) + " 09:00", who: r.req, text: "PR created", ok: true }],
    };
  });

  /* ---------- Dashboard activity ---------- */
  const activity = [
    { ts: daysAgo(0) + " 08:10", who: "System", text: "PO IPS-PO0000042 synced from eBay & auto-approved", ok: true },
    { ts: daysAgo(1) + " 14:05", who: "System", text: "PR IPS-PR0000015 — 3 quotes captured to Supplier Pricing", ok: true },
    { ts: daysAgo(2) + " 16:00", who: "Buyer", text: "RTV IPS-RTV0000020 opened from customer RMA (vendor fault)", ok: false },
    { ts: daysAgo(2) + " 11:00", who: "US Warehouse", text: "Package IPS-PO0000041-P01 received, QC passed", ok: true },
    { ts: daysAgo(3) + " 09:00", who: "System", text: "PR IPS-PR0000014 approved → PO IPS-PO0000041", ok: true },
    { ts: daysAgo(6) + " 10:20", who: "QC", text: "QC fail on JL667A → RTV (Replacement)", ok: false },
  ];

  /* ---------- expose ---------- */
  window.DEF = DEF;
  window.RTV_STEPS = RTV_STEPS;
  window.DB = {
    warehouses, WH, suppliers, products, byCode, configurationTerms,
    purchaseRequests, purchaseOrders, packagePo, stockModelSerial, rtvCases, supplierPricing, pricingByModel, activity,
  };
})();
