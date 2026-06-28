/* ============================================================================
   IPS ERP — Purchase Module Demo  |  app.js  (6 page controllers + flows)
   Depends on data.js + core.js. Classic script (offline).
   ========================================================================== */
"use strict";
const DB = window.DB, DEF = window.DEF, RTV_STEPS = window.RTV_STEPS;
const today = new Date(2026, 5, 28).toISOString().slice(0, 10);
function dateAhead(n) { const d = new Date(2026, 5, 28); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); }
const OPT = { warehouse: DB.warehouses.map(w => ({ id: w.id, label: w.code + " — " + w.name })) };

/* status → colour */
const PO_COLOR = { draft:"grey", sent:"purple", incoming:"amber", receiving:"blue", "partially received":"blue", received:"green", cancelled:"red" };
const PR_COLOR = { Draft:"grey", Submitted:"amber", Approved:"blue", Rejected:"red", "Converted to PO":"green" };
const DELIV_COLOR = { Draft:"grey", Incoming:"amber", Received:"green", Skipped:"grey" };
const SER_COLOR = { available:"green", unavailable:"red", "pending incoming":"amber", packed:"blue", transferring:"purple" };
const PRICE_COLOR = { Done:"green", Draft:"grey", Expired:"red" };
const poBadge = s => pill(labelOf("poStatus", s), PO_COLOR[s]);
const prBadge = s => pill(s, PR_COLOR[s]);
const delivBadge = s => pill(s, DELIV_COLOR[s]);
const serBadge = s => pill(labelOf("serialStatus", s), SER_COLOR[s]);
const priceBadge = s => pill(s, PRICE_COLOR[s]);
const trigBadge = t => pill(t, t === "Customer RMA" ? "amber" : t === "QC Fail" ? "red" : "grey");
const sourceChip = s => chip(s, s === "eBay" ? "c-ebay" : s === "PR" ? "c-pr" : "c-manual");
const tl = arr => '<ul class="tl">' + (arr || []).map(a => '<li class="' + (a.ok === false ? "bad" : "ok") + '"><div class="t">' + esc(a.text) + '</div><div class="m">' + esc((a.who ? a.who + " • " : "") + a.ts) + "</div></li>").join("") + "</ul>";

/* screen shell */
function screenShell(id, title, subtitle) {
  $("#screen-" + id).innerHTML = '<div class="page-head"><div><h2>' + esc(title) + '</h2><p>' + esc(subtitle) + "</p></div></div><div id=\"" + id + "-body\"></div>";
  return "#" + id + "-body";
}

/* ============================== DASHBOARD ============================== */
function renderDashboard() {
  const openPR = DB.purchaseRequests.filter(p => p.status === "Draft" || p.status === "Submitted").length;
  const openPO = DB.purchaseOrders.filter(p => !["received", "cancelled"].includes(p.status)).length;
  const toQC = DB.packagePo.filter(p => p.qc === "pending").length;
  const openRTV = DB.rtvCases.filter(r => r.step < 5).length;
  const apExceptions = DB.purchaseOrders.filter(p => p.bill && (p.bill.status === "On hold" || threeWayMatch(p).exceptions.length > 0)).length;
  const billsApproved = DB.purchaseOrders.filter(p => p.bill && p.bill.status === "Approved").length;
  const billsToMatch = DB.purchaseOrders.filter(p => p.bill && p.bill.status === "Recorded").length;
  const kpis = [
    ["Open PRs", openPR, "Draft / submitted", "var(--blue)", "#dff0fb", "pr"],
    ["Open POs", openPO, "Not yet received", "var(--purple)", "#e6e3f7", "po"],
    ["Pending QC", toQC, "Packages at dock", "var(--amber)", "#fdf3e0", "pkg"],
    ["Open RTV", openRTV, "Vendor returns", "var(--red)", "#fde4df", "rtv"],
    ["AP exceptions", apExceptions, "3-way mismatches", "var(--green)", "#d9f4ef", "po"],
  ];
  const flow = [["PR","done",DB.purchaseRequests.length+" reqs"],["RFQ","done",DB.purchaseRequests.filter(p=>p.quotes.length).length+" quoted"],
    ["PO","active",openPO+" open"],["ASN","active",DB.packagePo.filter(p=>p.statusDelivery==="Incoming").length+" inbound"],
    ["GR","active",DB.packagePo.filter(p=>p.statusDelivery==="Received").length+" received"],["QC","active",toQC+" pending"],
    ["3-Way","active",(apExceptions+billsToMatch)+" to match"],["AP Post","active",billsApproved+" approved"],["Pay","pending","batch"]];
  const bySrc = {}; DB.purchaseOrders.forEach(p => bySrc[p.source] = (bySrc[p.source] || 0) + 1);
  const srcMax = Math.max(1, ...Object.values(bySrc));
  const byStatus = {}; DB.purchaseOrders.forEach(p => byStatus[p.status] = (byStatus[p.status] || 0) + 1);
  const stMax = Math.max(1, ...Object.values(byStatus));
  const topSup = [...DB.suppliers].filter(s => !s.ebay).sort((a, b) => b.scorecard - a.scorecard).slice(0, 5);

  $("#screen-dashboard").innerHTML =
    '<div class="page-head"><div><h2>Purchase Dashboard</h2><p>Live overview — data migrated from legacy <b>ips_erp</b> collections</p></div></div>' +
    '<div class="grid kpis" style="margin-bottom:1rem">' + kpis.map(k =>
      '<div class="kpi" onclick="navigate(\'' + k[5] + '\')"><div class="ic" style="background:' + k[4] + ';color:' + k[3] + '"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 12h4l3 8 4-16 3 8h4"/></svg></div><div class="lbl">' + k[0] + '</div><div class="val">' + k[1] + '</div><div class="sub">' + k[2] + "</div></div>").join("") + "</div>" +
    '<div class="card" style="margin-bottom:1rem"><div class="card-h"><h3>Procure-to-Pay (P2P) flow</h3></div><div class="card-b"><div class="flow">' +
      flow.map((s, i) => '<div class="step ' + s[1] + '"><div class="dot">' + (i + 1) + '</div><div class="nm">' + s[0] + '</div><div class="cnt">' + s[2] + "</div></div>").join("") + "</div></div></div>" +
    '<div class="grid" style="grid-template-columns:1.5fr 1fr;margin-bottom:1rem">' +
      '<div class="card"><div class="card-h"><h3>POs awaiting action</h3><span class="spacer"></span><button class="btn btn-ghost btn-sm" onclick="navigate(\'po\')">View all →</button></div><div class="card-b nopad"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>PO No</th><th>Supplier</th><th>WH</th><th class="right">Total</th><th>Status</th></tr></thead><tbody>' +
        DB.purchaseOrders.filter(p => ["sent","incoming","receiving","partially received"].includes(p.status) || (p.status === "draft" && p.approval === "pending")).slice(0, 7).map(p => '<tr class="clk" onclick="openPO(\'' + p.id + '\')"><td class="id">' + p.code + " " + sourceChip(p.source) + '</td><td>' + esc(p.supplierName) + '</td><td>' + whCode(p.orgId) + '</td><td class="right">' + money(p.total, p.currency) + "</td><td>" + poBadge(p.status) + (p.approval === "pending" ? " " + pill("appr", "amber") : "") + "</td></tr>").join("") + "</tbody></table></div></div></div>" +
      '<div class="card"><div class="card-h"><h3>Recent activity</h3></div><div class="card-b">' + tl(DB.activity) + "</div></div></div>" +
    '<div class="grid" style="grid-template-columns:1fr 1fr 1fr">' +
      '<div class="card"><div class="card-h"><h3>POs by status</h3></div><div class="card-b"><div class="barlist">' + Object.keys(byStatus).map(s => '<div class="row"><span>' + poBadge(s) + '</span><div class="bar"><i style="width:' + Math.round(byStatus[s] / stMax * 100) + '%"></i></div><span class="right">' + byStatus[s] + "</span></div>").join("") + "</div></div></div>" +
      '<div class="card"><div class="card-h"><h3>POs by source</h3></div><div class="card-b"><div class="barlist">' + Object.keys(bySrc).map(s => '<div class="row"><span>' + sourceChip(s) + '</span><div class="bar"><i style="width:' + Math.round(bySrc[s] / srcMax * 100) + '%;background:var(--blue)"></i></div><span class="right">' + bySrc[s] + "</span></div>").join("") + "</div></div></div>" +
      '<div class="card"><div class="card-h"><h3>Top suppliers</h3></div><div class="card-b"><div class="barlist">' + topSup.map(s => '<div class="row"><span>' + esc(s.name) + '</span><div class="bar"><i style="width:' + Math.round(s.scorecard / 5 * 100) + '%;background:var(--green)"></i></div><span class="right">' + s.scorecard.toFixed(1) + "</span></div>").join("") + "</div></div></div></div>";
}

/* ============================== PURCHASE REQUESTS ===================== */
let prPage;
function buildPR() {
  prPage = ListPage({
    mount: screenShell("pr", "Purchase Requests", "Standard ERP intake — RFQ to suppliers, quote comparison, approval → PO"),
    collection: () => DB.purchaseRequests, searchFields: ["no", "title", "requester", "dept"],
    defaultOrder: "no", defaultDir: "desc", pageSize: 10,
    filters: [
      { type: "search", wide: true, placeholder: "Search PR no / title / requester…" },
      { field: "status", label: "Status", type: "select", defKey: "prStatus" },
      { field: "priority", label: "Priority", type: "select", defKey: "priority" },
      { field: "dept", label: "Dept", type: "select", defKey: "dept" },
    ],
    columns: [
      { label: "PR No", field: "no", render: r => '<span class="id">' + r.no + "</span>" },
      { label: "Title", field: "title", render: r => esc(r.title) + '<div class="sub">' + esc(r.dept) + " • WH " + r.warehouse + " • " + r.date + "</div>" },
      { label: "Requester", field: "requester" },
      { label: "Priority", field: "priority", render: r => pill(r.priority, r.priority === "Urgent" || r.priority === "High" ? "red" : r.priority === "Medium" ? "amber" : "grey") },
      { label: "RFQ", field: "rfq.received", sortable: false, render: r => r.rfq.sentTo ? (r.rfq.received + "/" + r.rfq.sentTo + " quotes") : '<span class="muted">—</span>' },
      { label: "Est. value", field: "estValue", className: "right", render: r => money(r.estValue, "AUD") },
      { label: "Status", field: "status", render: r => prBadge(r.status) + (r.poNo ? " " + pill("→ " + r.poNo, "green") : "") },
    ],
    toolbar: [
      { label: "ℹ Analysis &amp; flow", cls: "btn btn-ghost", fn: () => window.open("docs/purchase-request.html", "_blank") },
      { label: "+ New Purchase Request", cls: "btn btn-primary", fn: () => prForm() },
    ],
    actions: [
      { name: "edit", icon: "✎", title: "Edit", fn: id => prForm(id) },
      { name: "del", icon: "🗑", title: "Delete", cls: "del", fn: id => confirmDelete(Store.get("purchaseRequests", id).no, () => { Store.remove("purchaseRequests", id); prPage.refresh(); refreshPills(); toast("PR deleted"); }) },
    ],
    onRow: r => openPR(r.id),
  });
  prPage.mount();
}
function approvalTiers() {
  return [
    { th: "≤ A$1,000", role: "Team Lead", test: v => v <= 1000 },
    { th: "A$1,001 – 5,000", role: "Dept Head", test: v => v > 1000 && v <= 5000 },
    { th: "> A$5,000", role: "Director", test: v => v > 5000 },
  ];
}
function approvalMatrixHtml(estValue, status) {
  const tiers = approvalTiers(); const cur = tiers.findIndex(t => t.test(estValue || 0));
  const note = status === "Approved" ? '<div class="note ok">Approved — routed to PO.</div>'
    : status === "Rejected" ? '<div class="note warn">Rejected.</div>'
    : status === "Submitted" ? '<div class="note">Awaiting sign-off from <b>' + tiers[cur].role + "</b> for value " + money(estValue, "AUD") + ".</div>"
    : '<div class="note">Draft — submit to start value-based approval routing.</div>';
  return '<div class="sec-t">Approval matrix — routed by total value</div><div class="appr-matrix">' +
    tiers.map((t, i) => '<div class="appr-tier ' + (i === cur ? "on" : "") + '"><div class="th">' + (i === cur ? "Approver" : "—") + '</div><div class="rl">' + t.role + '</div><div class="rg">' + t.th + "</div></div>").join("") + "</div>" + note;
}
function openPR(id) {
  const p = Store.get("purchaseRequests", id); if (!p) return;
  const lines = '<table class="tbl"><thead><tr><th>Model</th><th>Description</th><th class="center">Qty</th><th>Cond.</th><th class="right">Est. unit</th><th class="right">Ext.</th></tr></thead><tbody>' +
    p.lines.map(l => "<tr><td class=id>" + esc(l.productModelId) + "</td><td>" + esc(l.desc) + '</td><td class=center>' + l.qty + "</td><td>" + esc(l.condition) + '</td><td class=right>' + money(l.estUnit, "AUD") + '</td><td class=right>' + money(l.qty * l.estUnit, "AUD") + "</td></tr>").join("") + "</tbody></table>";
  const quotes = p.quotes.length ?
    '<div class="note ok">✓ Captured quotes auto-save into <b>Supplier Pricing</b> with effective dates.</div><table class="tbl"><thead><tr><th>Supplier</th><th class="right">Unit</th><th>Lead</th><th>Terms</th><th>Scorecard</th></tr></thead><tbody>' +
      p.quotes.map(q => '<tr class="' + (q.recommended ? "reco-row" : "") + '"><td>' + (q.recommended ? "⭐ " : "") + esc(q.partner) + " " + (q.recommended ? pill("Recommended", "green") : "") + "</td><td class=right>" + money(q.unit, "AUD") + "</td><td>" + labelOf("leadTime", q.leadTime) + "</td><td>" + esc(q.terms) + "</td><td>" + stars(q.scorecard) + "</td></tr>").join("") + "</tbody></table>"
    : '<div class="note warn">No RFQ sent yet. Submit the PR to request quotes.</div>';
  const head = "<div><div class=muted style=font-size:.74rem>Purchase Request</div><h2 style='margin:.1rem 0;font-size:1.1rem'>" + p.no + "</h2><div>" + prBadge(p.status) + "</div></div>";
  const details = '<div class="hl-row"><div class="mini-stat"><div class="l">Requester</div><div class="v" style="font-size:.9rem">' + esc(p.requester) + '</div></div><div class="mini-stat"><div class="l">Dept</div><div class="v" style="font-size:.9rem">' + esc(p.dept) + '</div></div><div class="mini-stat"><div class="l">Priority</div><div class="v" style="font-size:.9rem">' + esc(p.priority) + '</div></div><div class="mini-stat"><div class="l">Est. value</div><div class="v">' + money(p.estValue, p.currency || "AUD") + "</div></div></div>" +
    "<dl class=dl><dt>Title</dt><dd>" + esc(p.title) + "</dd><dt>Warehouse</dt><dd>" + p.warehouse + "</dd><dt>Needed by</dt><dd>" + (p.neededBy || "—") + "</dd><dt>Currency</dt><dd>" + (p.currency || "AUD") + "</dd><dt>Created</dt><dd>" + p.date + "</dd>" + (p.poNo ? "<dt>Converted PO</dt><dd>" + pill("→ " + p.poNo, "green") + "</dd>" : "") + "<dt>Justification</dt><dd>" + esc(p.justification || "—") + "</dd></dl>";
  const approval = approvalMatrixHtml(p.estValue, p.status);
  let foot = '<button class="btn btn-ghost" onclick="closeDrawer()">Close</button>';
  if (p.status === "Submitted") foot += '<button class="btn btn-amber" onclick="rejectPR(\'' + p.id + '\')">Reject</button><button class="btn btn-green" onclick="approvePR(\'' + p.id + '\')">✓ Approve &amp; Convert to PO</button>';
  else if (p.status === "Draft") foot += '<button class="btn btn-primary" onclick="submitPR(\'' + p.id + '\')">Submit for approval</button>';
  else if (p.status === "Rejected") foot += '<button class="btn btn-primary" onclick="prForm(\'' + p.id + '\')">Revise &amp; edit</button>';
  drawer(head, [
    { id: "d", label: "Details", html: details },
    { id: "l", label: "Line items", html: lines },
    { id: "q", label: "RFQ &amp; Quotes", html: quotes },
    { id: "ap", label: "Approval", html: approval },
    { id: "a", label: "Activity", html: tl(p.activity) },
  ], foot, "d");
}
function prForm(id) {
  const ex = id ? Store.get("purchaseRequests", id) : null;
  const apprValue = ex ? ex.estValue : 0;
  const noteHtml = '<div class="note ok">Quotes entered here are <b>auto-saved into Supplier Pricing</b> (with effective dates &amp; history). Tick <b>Recommend</b> on the winning quote — it pre-fills the PO when approved.</div>';
  openForm({
    title: ex ? "Edit Purchase Request — " + ex.no : "New Purchase Request", width: "full", saveLabel: ex ? "Save changes" : "Create PR",
    tabs: [
      { label: "Details", fields: [
        { field: "title", label: "Title / summary", type: "text", required: true, width: 8 },
        { field: "priority", label: "Priority", type: "select", defKey: "priority", width: 4 },
        { field: "requester", label: "Requester", type: "text", required: true, width: 4 },
        { field: "dept", label: "Department", type: "select", defKey: "dept", width: 4 },
        { field: "warehouse", label: "Warehouse", type: "select", options: DB.warehouses.map(w => ({ id: w.code, label: w.code + " — " + w.name })), width: 4 },
        { field: "neededBy", label: "Needed by", type: "date", width: 4 },
        { field: "currency", label: "Currency", type: "currency", width: 4 },
        { field: "status", label: "Status", type: "select", defKey: "prStatus", width: 4 },
        { field: "justification", label: "Business justification", type: "textarea", rows: 3, width: 12 },
      ] },
      { label: "Line items", fields: [
        { field: "lines", label: "Requested items", type: "lines", width: 12, lines: { addLabel: "Add line", columns: [
          { key: "productModelId", label: "Model", type: "product" }, { key: "desc", label: "Description", type: "text" },
          { key: "qty", label: "Qty", type: "number", def: 1 }, { key: "condition", label: "Cond.", type: "select", defKey: "condition" },
          { key: "estUnit", label: "Est. unit", type: "number", def: 0 }, { key: "ext", label: "Ext.", calc: r => (r.qty || 0) * (r.estUnit || 0) },
        ] } },
      ] },
      { label: "RFQ & Quotes", fields: [
        { field: "__note", label: "", type: "html", width: 12 },
        { field: "quotes", label: "Supplier quotes (RFQ)", type: "lines", width: 12, lines: { addLabel: "Add quote", columns: [
          { key: "partner", label: "Supplier", type: "partner" }, { key: "unit", label: "Unit price", type: "number", def: 0 },
          { key: "leadTime", label: "Lead time", type: "select", defKey: "leadTime" }, { key: "terms", label: "Terms", type: "select", defKey: "paymentTerm" },
          { key: "scorecard", label: "Score", type: "number", def: 4 }, { key: "recommended", label: "Recommend", type: "check" },
        ] } },
      ] },
      { label: "Approval", fields: [{ field: "__appr", label: "", type: "html", width: 12 }] },
    ],
    values: ex
      ? Object.assign({}, ex, { __note: noteHtml, __appr: approvalMatrixHtml(apprValue, ex.status) })
      : { status: "Draft", priority: "Medium", warehouse: "AU", currency: "AUD", neededBy: "", justification: "",
          lines: [{ productModelId: "", desc: "", qty: 1, condition: "NIB", estUnit: 0 }], quotes: [],
          __note: noteHtml, __appr: approvalMatrixHtml(0, "Draft") },
    onSave: out => {
      const linesArr = (out.lines || []).filter(l => l.productModelId);
      linesArr.forEach(l => { if (l.productModelId && !l.desc) l.desc = prodName(l.productModelId); });
      const est = linesArr.reduce((s, l) => s + (l.qty || 0) * (l.estUnit || 0), 0);
      const quotes = (out.quotes || []).filter(q => q.partner).map(q => { const sup = supByName(q.partner); return { supplierId: sup ? sup.id : null, partner: q.partner, unit: +q.unit || 0, leadTime: q.leadTime, terms: q.terms, scorecard: +q.scorecard || 4, recommended: !!q.recommended }; });
      if (quotes.length && !quotes.some(q => q.recommended)) { quotes.reduce((a, b) => (b.unit < a.unit ? b : a)).recommended = true; }
      const base = { title: out.title, requester: out.requester, dept: out.dept, warehouse: out.warehouse, priority: out.priority, status: out.status, neededBy: out.neededBy || null, currency: out.currency, justification: out.justification || "", lines: linesArr, estValue: est, quotes, rfq: { sentTo: quotes.length ? Math.max(quotes.length, 2) : 0, received: quotes.length } };
      let rec;
      if (ex) { rec = Store.update("purchaseRequests", id, base); toast(ex.no + " updated"); }
      else { const no = Store.nextCode("purchaseRequests", "IPS-PR", "no"); rec = Store.insert("purchaseRequests", Object.assign({ id: no, no, poNo: null, date: today, approval: base.status === "Submitted" ? "pending" : "draft", activity: [{ ts: today + " 09:00", who: out.requester || "—", text: "PR created", ok: true }] }, base)); toast("PR " + no + " created"); }
      if (quotes.length) syncQuotesToPricing(rec);
      prPage.refresh(); refreshPills();
    },
  });
}
function syncQuotesToPricing(pr) {
  const model = pr.lines[0] ? pr.lines[0].productModelId : null; if (!model) return; let added = 0;
  (pr.quotes || []).forEach(q => {
    if (!q.partner) return;
    const found = DB.supplierPricing.find(r => r.model === model && r.partner === q.partner && r.source === "RFQ");
    if (found) { found.price = q.unit; found.leadTime = q.leadTime; return; }
    const no = Store.nextCode("supplierPricing", "WTB-", "wtbNo"); const sup = supByName(q.partner);
    Store.insert("supplierPricing", { id: no, wtbNo: no, model, brand: (DB.byCode[model] || {}).brand || "", partner: q.partner, partnerId: sup ? sup.id : null, orgId: (whByCode(pr.warehouse) || {}).id || DB.WH.AU, condition: pr.lines[0].condition || "NIB", requiredQty: pr.lines[0].qty || 1, availableQty: 0, price: q.unit, currency: pr.currency || "AUD", leadTime: q.leadTime, includeShipping: false, shippingFee: 25, expectedDate: today, dateReturn: today, status: "Draft", email: sup ? sup.email : "", source: "RFQ" });
    added++;
  });
  if (added && pricePage) pricePage.refresh();
}
function submitPR(id) { const p = Store.get("purchaseRequests", id); p.status = "Submitted"; p.approval = "pending"; if (!p.quotes.length) p.rfq = { sentTo: 3, received: 0 }; p.activity.unshift({ ts: today + " 10:00", who: p.requester, text: p.quotes.length ? "Submitted for approval" : "Submitted — RFQ sent to 3 suppliers", ok: true }); if (p.quotes.length) syncQuotesToPricing(p); closeDrawer(); prPage.refresh(); refreshPills(); toast(p.no + " submitted"); }
function rejectPR(id) {
  const p = Store.get("purchaseRequests", id);
  openForm({ title: "Reject " + p.no, width: "sm", saveLabel: "Reject PR", fields: [{ field: "reason", label: "Reason for rejection", type: "textarea", rows: 3, required: true, width: 12 }], values: {},
    onSave: out => { p.status = "Rejected"; p.approval = "rejected"; p.activity.unshift({ ts: today + " 10:00", who: "K. Nguyen", text: "PR rejected — " + out.reason, ok: false }); closeDrawer(); prPage.refresh(); refreshPills(); toast(p.no + " rejected"); } });
}
function approvePR(id) {
  const p = Store.get("purchaseRequests", id); const reco = p.quotes.find(q => q.recommended) || p.quotes[0] || {};
  const code = Store.nextCode("purchaseOrders", "IPS-PO", "code");
  p.status = "Converted to PO"; p.approval = "approved"; p.poNo = code; p.activity.unshift({ ts: today + " 11:00", who: "K. Nguyen", text: "Approved → PO " + code, ok: true });
  const subTot = p.lines.reduce((s, l) => s + l.qty * (reco.unit || l.estUnit), 0);
  const taxOpt = p.currency === "USD" ? "EXPORT" : "GST"; const taxAmt = taxOpt === "GST" ? Math.round(subTot * 0.10) : 0;
  Store.insert("purchaseOrders", { id: code, code, source: "PR", prNo: p.no, supplierId: reco.supplierId || null, supplierName: reco.partner || "(supplier)", orgId: (whByCode(p.warehouse) || {}).id, status: "sent", orderDate: today, receivedDate: null, currency: p.currency || "AUD", reference: p.title, paymentTerm: reco.terms || "Net 30", ebayOrderID: null, ebayBuyerID: null, xeroBill: null, buyersNote: "", subTotal: subTot, shippingFee: 0, taxOption: taxOpt, tax: taxAmt, total: subTot + taxAmt, lines: p.lines.map(l => ({ productModelId: l.productModelId, ebayTitle: "", quantity: l.qty, unitPrice: reco.unit || l.estUnit, condition: l.condition, serialNumbers: [] })), packages: [], quotes: p.quotes, files: [], activity: [{ ts: today + " 11:00", who: "System", text: "Generated from PR " + p.no + " (approved)", ok: true }] });
  syncQuotesToPricing(p);
  DB.activity.unshift({ ts: today + " 11:00", who: "System", text: "PR " + p.no + " approved → PO " + code, ok: true });
  closeDrawer(); prPage.refresh(); if (poPage) poPage.refresh(); refreshPills(); toast("PO " + code + " created from " + p.no); navigate("po"); openPO(code);
}

/* ============================== PURCHASE ORDERS ====================== */
let poPage;
function buildPO() {
  poPage = ListPage({
    mount: screenShell("po", "Purchase Orders", "From PR / eBay / manual — receiving, tracking, eBay & Xero integration"),
    collection: () => DB.purchaseOrders, searchFields: ["code", "supplierName", "reference", "ebayBuyerID"],
    defaultOrder: "orderDate", defaultDir: "desc", pageSize: 10,
    filters: [
      { type: "search", wide: true, placeholder: "Search PO no / reference / buyer…" },
      { field: "orgId", label: "Warehouse", type: "select", options: OPT.warehouse },
      { field: "supplierName", label: "Supplier", type: "partner" },
      { field: "status", label: "Status", type: "multiselect", defKey: "poStatus", default: ["incoming", "receiving", "partially received"] },
      { field: "orderDate", label: "Order date", type: "date" },
    ],
    advanced: [
      { field: "packages.0.trackingNumber", label: "Tracking number", type: "text" },
      { field: "packages.0.courier", label: "Courier", type: "select", defKey: "courier" },
      { field: "lines.0.productModelId", label: "Model", type: "text" },
      { field: "reference", label: "Reference", type: "text" },
      { field: "ebayBuyerID", label: "Buyer (eBay)", type: "text" },
      { field: "source", label: "Source", type: "select", defKey: "poSource" },
      { field: "approval", label: "Approval", type: "select", options: [{ id: "pending", label: "Pending" }, { id: "approved", label: "Approved" }, { id: "auto", label: "Auto-approved" }, { id: "rejected", label: "Rejected" }] },
      { field: "orderDate", label: "Order date range", type: "daterange" },
      { field: "receivedDate", label: "Received date range", type: "daterange" },
    ],
    columns: [
      { label: "PO No", field: "code", render: r => '<span class="id">' + r.code + "</span><div>" + sourceChip(r.source) + (r.xeroBill ? " " + chip("Xero", "c-xero") : "") + "</div>" },
      { label: "Shipping", sortable: false, render: r => { const k = firstPkg(r); return k ? esc(k.courier) + '<div class="sub mono">' + esc(k.trackingNumber) + "</div>" : '<span class="muted">—</span>'; } },
      { label: "WH", field: "orgId", render: r => whCode(r.orgId) },
      { label: "Model", sortable: false, render: r => '<span class="mono">' + esc(r.lines[0] ? r.lines[0].productModelId : "—") + "</span>" + (r.lines.length > 1 ? ' <span class="tag">+' + (r.lines.length - 1) + "</span>" : "") + (r.dropShip ? ' <span class="chip c-pr">drop-ship</span>' : "") },
      { label: "Reference", field: "reference" },
      { label: "Supplier", field: "supplierName" },
      { label: "Order date", field: "orderDate" },
      { label: "Received", field: "receivedDate", render: r => r.receivedDate || '<span class="muted">—</span>' },
      { label: "Buyer", field: "ebayBuyerID", render: r => r.ebayBuyerID || '<span class="muted">—</span>' },
      { label: "Status", field: "status", render: r => poBadge(r.status) + (r.approval === "pending" ? " " + pill("appr", "amber") : r.approval === "rejected" ? " " + pill("rej", "red") : "") },
    ],
    toolbar: [
      { label: "ℹ Analysis &amp; flow", cls: "btn btn-ghost", fn: () => window.open("docs/purchase-order.html", "_blank") },
      { label: "+ New PO", cls: "btn btn-primary", fn: () => poForm() },
    ],
    actions: [
      { name: "edit", icon: "✎", title: "Edit", fn: id => poForm(id) },
      { name: "del", icon: "🗑", title: "Delete", cls: "del", fn: id => confirmDelete(Store.get("purchaseOrders", id).code, () => { Store.remove("purchaseOrders", id); poPage.refresh(); refreshPills(); toast("PO deleted"); }) },
    ],
    onRow: r => openPO(r.id),
  });
  poPage.mount();
}
function poTotals(subTotal, shippingFee, taxOption) { const ship = +shippingFee || 0; const tax = (taxOption === "GST" || taxOption === "GST_INCLUDED") ? Math.round((subTotal + ship) * 0.10) : 0; return { subTotal, shippingFee: ship, tax, total: subTotal + ship + tax }; }
function poReceipt(po) {
  const rows = po.lines.map(l => { const got = Math.min(l.received || 0, l.quantity); return { model: l.productModelId, ordered: l.quantity, received: got, outstanding: l.quantity - got, pct: l.quantity ? Math.round(got / l.quantity * 100) : 0 }; });
  const allReceived = rows.length > 0 && rows.every(r => r.received >= r.ordered);
  const anyReceived = rows.some(r => r.received > 0);
  return { rows, allReceived, anyReceived };
}
function poApplyReceiptStatus(po) {
  const rc = poReceipt(po);
  if (rc.allReceived) { po.status = "received"; if (!po.receivedDate) po.receivedDate = today; }
  else if (rc.anyReceived) { po.status = "partially received"; }
}
const PRICE_TOL = 0.05;
function threeWayMatch(po) {
  const bill = po.bill || null;
  const rows = po.lines.map(l => {
    const ordered = l.quantity, received = Math.min(l.received || 0, l.quantity), orderedUnit = l.unitPrice || 0;
    const bl = bill ? (bill.lines || []).find(x => x.model === l.productModelId) : null;
    const billedQty = bl ? (+bl.qty || 0) : 0, billedUnit = bl ? (+bl.unitPrice || 0) : 0;
    const deltaPct = orderedUnit ? (billedUnit - orderedUnit) / orderedUnit : 0;
    let status = "Matched", exception = "";
    if (!bill) status = "No bill";
    else if (billedQty > received) { status = "Exception"; exception = "Over-billed (" + billedQty + " > received " + received + ")"; }
    else if (billedQty > ordered) { status = "Exception"; exception = "Over-billed (> ordered)"; }
    else if (Math.abs(deltaPct) > PRICE_TOL) { status = "Exception"; exception = "Price variance " + (deltaPct > 0 ? "+" : "") + Math.round(deltaPct * 100) + "%"; }
    else if (Math.abs(deltaPct) > 0.0001) status = "Within tolerance";
    return { model: l.productModelId, ordered, received, billedQty, orderedUnit, billedUnit, deltaPct, status, exception };
  });
  const hasBill = !!bill;
  const exceptions = rows.filter(r => r.status === "Exception");
  const matched = hasBill && rows.every(r => r.status === "Matched");
  const withinTol = hasBill && exceptions.length === 0 && rows.some(r => r.status === "Within tolerance");
  const anyReceived = rows.some(r => r.received > 0);
  return { rows, hasBill, exceptions, matched, withinTol, anyReceived, canApprove: hasBill && exceptions.length === 0 && anyReceived };
}
function firstPkg(po) { return DB.packagePo.find(k => k.purchaseOrderId === po.code) || (po.packages || [])[0] || null; }
function nextPkgNo(po) { const n = DB.packagePo.filter(k => k.purchaseOrderId === po.code).length + 1; return po.code + "-P" + String(n).padStart(2, "0"); }
function poNeedsApproval(po) { return po.source === "Manual"; }
function poApprovalTier(total) { return approvalTiers().find(t => t.test(total || 0)) || approvalTiers()[0]; }
function poApprovalMatrixHtml(po) {
  if (!poNeedsApproval(po)) return '<div class="note ok">Auto-approved — ' + (po.source === "eBay" ? "eBay channel order" : "generated from an approved PR") + ".</div>";
  const tiers = approvalTiers(); const cur = tiers.findIndex(t => t.test(po.total || 0));
  const note = po.approval === "approved" ? '<div class="note ok">Approved by <b>' + tiers[cur].role + "</b> — ready to send to vendor.</div>"
    : po.approval === "rejected" ? '<div class="note warn">Rejected — revise &amp; resubmit for approval.</div>'
    : '<div class="note">Cần phê duyệt bởi <b>' + tiers[cur].role + "</b> (giá trị " + money(po.total, po.currency) + ") trước khi gửi NCC.</div>";
  return '<div class="sec-t">Approval matrix — Manual PO theo giá trị</div><div class="appr-matrix">' + tiers.map((t, i) => '<div class="appr-tier ' + (i === cur ? "on" : "") + '"><div class="th">' + (i === cur ? "Approver" : "—") + '</div><div class="rl">' + t.role + '</div><div class="rg">' + t.th + "</div></div>").join("") + "</div>" + note;
}
function applyReceipt(poId, hdr, rows) {
  const po = Store.get("purchaseOrders", poId); if (!po) return;
  const details = []; let totalQty = 0;
  (rows || []).forEach(r => {
    const now = Math.max(0, Math.min(+r.now || 0, (+r.ordered || 0) - (+r.already || 0)));
    if (now <= 0) return;
    const line = po.lines.find(l => l.productModelId === r.model);
    if (line) line.received = (line.received || 0) + now;
    totalQty += now;
    details.push({ productModelId: r.model, condition: r.condition || "NIB", quantity: now, isRAM: false, serials: String(r.serials || "").split(",").map(s => s.trim()).filter(Boolean).map(sn => ({ serialNumberA: sn, optionVisualInspection: { statusPortsPOE: null, statusChassis: null }, hasScanLog: false })) });
  });
  if (!totalQty) { toast("Nothing to receive"); return; }
  const no = nextPkgNo(po);
  Store.insert("packagePo", { id: no, packagePoNo: no, purchaseOrderId: po.code, supplierId: po.supplierId, supplierName: po.supplierName, seller: { name: po.supplierName }, orgId: hdr.orgId || po.orgId, trackingNumber: hdr.trackingNumber || "—", courier: hdr.courier || "Auspost", statusDelivery: "Received", receivedDate: today, receivedBy: "Daniel Pham", totalQty, isReturned: hdr.isReturned ? 1 : 0, type: hdr.isReturned ? "rtv" : "normal", qc: "pending", statusPortsPOE: null, statusChassis: null, hasTestLog: false, notesOfBuyer: hdr.notes || "", notes: "", info: po.reference || "", hashtags: [], listFiles: [], filesCount: 0, infoEstReceivedAi: [], statusShipping: { status: "Delivered", estimatedDelivery: today, details: [{ eventDescription: "Goods receipt at warehouse", time: today + " 12:00" }] }, rtvNo: null, details, activity: [{ ts: today + " 12:00", who: "Receiver", text: "Goods receipt against " + po.code, ok: true }] });
  po.packages = po.packages || []; po.packages.unshift({ packagePoNo: no, courier: hdr.courier || "Auspost", trackingNumber: hdr.trackingNumber || "—", statusDelivery: "Received", receivedDate: today });
  po.activity.unshift({ ts: today + " 12:00", who: "Receiver", text: "Goods receipt " + no + " (" + totalQty + " unit)", ok: true });
  DB.activity.unshift({ ts: today + " 12:00", who: "Receiver", text: "GR " + no + " against " + po.code, ok: true });
  poApplyReceiptStatus(po);
  poPage.refresh(); if (pkgPage) pkgPage.refresh(); renderDashboard(); refreshPills(); openPO(po.id, "p");
  toast(po.code + ": received " + totalQty + " unit → " + no);
}
function openReceiveModal(poId) {
  const po = Store.get("purchaseOrders", poId); if (!po) return;
  const rows = po.lines.map(l => { const got = Math.min(l.received || 0, l.quantity); return { model: l.productModelId, ordered: l.quantity, already: got, now: l.quantity - got, condition: l.condition || "NIB", serials: "" }; });
  openForm({
    title: "Receive shipment — " + po.code, width: "full", saveLabel: "Receive",
    tabs: [
      { label: "Shipment", fields: [
        { field: "trackingNumber", label: "Tracking number", type: "text", width: 4 },
        { field: "courier", label: "Courier", type: "select", defKey: "courier", width: 4 },
        { field: "orgId", label: "Warehouse", type: "select", options: OPT.warehouse, width: 4 },
        { field: "isReturned", label: "Is a return", type: "checkbox", width: 4 },
        { field: "notes", label: "Notes", type: "textarea", rows: 2, width: 12 },
        { field: "__n", label: "", type: "html", width: 12 },
        { field: "rows", label: "Lines to receive", type: "lines", width: 12, lines: { noAdd: true, columns: [
          { key: "model", label: "Model", readonly: true }, { key: "ordered", label: "Ordered", readonly: true }, { key: "already", label: "Received", readonly: true },
          { key: "now", label: "Receive now", type: "number" }, { key: "condition", label: "Cond.", type: "select", defKey: "condition" }, { key: "serials", label: "Serials (comma-sep)", type: "text" },
        ] } },
      ] },
    ],
    values: { orgId: po.orgId, courier: (firstPkg(po) || {}).courier || "Auspost", isReturned: false, notes: "", rows: rows, __n: '<div class="note">Nhập SL nhận lần này theo từng dòng (mặc định = còn thiếu). Tạo 1 kiện nhận → vào Incoming &amp; QC để QC; PO tự chuyển <b>partially received</b> / <b>received</b>.</div>' },
    onSave: out => { applyReceipt(po.id, { trackingNumber: out.trackingNumber, courier: out.courier, orgId: out.orgId, isReturned: out.isReturned, notes: out.notes }, out.rows); },
  });
}
// Serial Number cell for a PO line — mirrors real PODetails: list serialNumberA, first 8 then "+N more".
// SN only exist for the received qty (see data-reference/serial-number.md).
function poSnCell(l) {
  const sns = l.serialNumbers || [];
  if (!sns.length) return '<span class="muted">' + (l.quantity ? "— pending receipt" : "—") + "</span>";
  const chip = s => '<span class="sn-chip">' + esc(s) + "</span>";
  const first = sns.slice(0, 8).map(chip).join(" ");
  if (sns.length <= 8) return '<div class="sn-list">' + first + "</div>";
  return '<div class="sn-list">' + first + '<details class="sn-more"><summary>+' + (sns.length - 8) + " more</summary>" + sns.slice(8).map(chip).join(" ") + "</details></div>";
}
function openPO(id, tab) {
  const p = Store.get("purchaseOrders", id); if (!p) return;
  const sub = p.subTotal != null ? p.subTotal : (p.lines || []).reduce((s, l) => s + l.quantity * l.unitPrice, 0);
  const t = poTotals(sub, p.shippingFee || 0, p.taxOption || "GST");
  const totbox = '<div class="totbox"><div class="tr"><span class="muted">Subtotal</span><span>' + money(sub, p.currency) + '</span></div><div class="tr"><span class="muted">Shipping</span><span>' + money(t.shippingFee, p.currency) + '</span></div><div class="tr"><span class="muted">' + (p.taxOption === "EXPORT" ? "Tax (Export 0%)" : "GST (10%)") + '</span><span>' + money(t.tax, p.currency) + '</span></div><div class="tr big"><span>Total</span><span>' + money(t.total, p.currency) + "</span></div></div>";
  const statStrip = '<div class="hl-row"><div class="mini-stat"><div class="l">Supplier</div><div class="v" style="font-size:.9rem">' + esc(p.supplierName) + '</div></div><div class="mini-stat"><div class="l">Warehouse</div><div class="v" style="font-size:.9rem">' + whCode(p.orgId) + '</div></div><div class="mini-stat"><div class="l">Order date</div><div class="v" style="font-size:.9rem">' + p.orderDate + '</div></div><div class="mini-stat"><div class="l">Total</div><div class="v">' + money(t.total, p.currency) + "</div></div></div>";
  const apprBadge = !poNeedsApproval(p) ? pill("Auto-approved", "grey") : p.approval === "approved" ? pill("Approved", "blue") : p.approval === "rejected" ? pill("Rejected", "red") : pill("Pending — " + poApprovalTier(p.total).role, "amber");
  const orderInfo = '<div class="dcard"><h4>Order info</h4><dl class=dl><dt>Reference</dt><dd>' + esc(p.reference) + "</dd><dt>Order date</dt><dd>" + p.orderDate + "</dd><dt>Received</dt><dd>" + (p.receivedDate || "—") + "</dd><dt>Payment term</dt><dd>" + esc(p.paymentTerm || "—") + "</dd><dt>Currency</dt><dd>" + esc(p.currency) + "</dd><dt>Source</dt><dd>" + sourceChip(p.source) + (p.prNo ? " from <b>" + esc(p.prNo) + "</b>" : "") + "</dd><dt>Approval</dt><dd>" + apprBadge + "</dd>" + (p.dropShip ? "<dt>Drop-ship</dt><dd>" + pill("Yes", "purple") + "</dd><dt>Sales order</dt><dd>" + esc(p.salesOrderRef || "—") + "</dd><dt>Customer ship-to</dt><dd>" + esc(p.shipToCustomer || "—") + "</dd>" : "") + "<dt>Status</dt><dd>" + poBadge(p.status) + "</dd></dl></div>";
  const financials = '<div class="dcard"><h4>Financials</h4>' + totbox + "</div>";
  const integration = (p.ebayOrderID || p.xeroBill) ? '<div class="dcard full"><h4>Integration</h4><dl class=dl>' + (p.ebayOrderID ? "<dt>eBay order</dt><dd class=mono>" + esc(p.ebayOrderID) + "</dd><dt>eBay buyer</dt><dd>" + esc(p.ebayBuyerID) + "</dd>" : "") + (p.xeroBill ? "<dt>Xero bill</dt><dd>" + chip("Xero", "c-xero") + " " + esc(p.xeroBill) + "</dd>" : "") + "</dl></div>" : "";
  const details = statStrip + '<div class="dcards">' + orderInfo + financials + integration + "</div>" + (poNeedsApproval(p) ? poApprovalMatrixHtml(p) : "");
  const rc = poReceipt(p);
  const tw = threeWayMatch(p);
  const bill = p.bill;
  const overall = !tw.hasBill ? pill("Awaiting bill", "grey") : bill.status === "Approved" ? pill("Approved for payment", "green") : tw.exceptions.length ? pill("Exception (" + tw.exceptions.length + ")", "red") : tw.withinTol ? pill("Within tolerance", "amber") : pill("Matched", "green");
  const billChip = !tw.hasBill ? pill("Bill pending", "grey") : pill("Bill " + esc(bill.billNo) + (bill.status === "On hold" ? " · on hold" : bill.status === "Approved" ? " · approved" : ""), bill.status === "Approved" ? "green" : bill.status === "On hold" ? "red" : "blue");
  const chain = '<div style="margin-bottom:.7rem">' + pill("PO created", "green") + " &nbsp;→&nbsp; " + (rc.anyReceived ? pill("Goods received", rc.allReceived ? "green" : "amber") : pill("Goods pending", "grey")) + " &nbsp;→&nbsp; " + billChip + "&nbsp;&nbsp;" + overall + "</div>";
  let actions = '<div style="margin-bottom:.7rem;display:flex;gap:.5rem;flex-wrap:wrap">';
  if (!tw.hasBill) actions += '<button class="btn btn-primary btn-sm" onclick="recordBillModal(\'' + p.id + '\')">+ Record supplier bill</button>';
  else {
    actions += '<button class="btn btn-ghost btn-sm" onclick="recordBillModal(\'' + p.id + '\')">Edit bill</button>';
    if (bill.status !== "Approved") actions += '<button class="btn btn-green btn-sm" ' + (tw.canApprove ? "" : "disabled title=\"Resolve exceptions / receive goods first\"") + ' onclick="approveBill(\'' + p.id + '\')">✓ Approve for payment</button>';
    if (bill.status !== "Approved") actions += '<button class="btn btn-red btn-sm" onclick="flagBillException(\'' + p.id + '\')">Flag exception (hold)</button>';
  }
  actions += "</div>";
  const matchRows = tw.rows.map(r => {
    const cls = r.status === "Exception" ? "exc-row" : r.status === "Matched" ? "reco-row" : "";
    const stBadge = r.status === "Exception" ? pill("Exception", "red") : r.status === "Within tolerance" ? pill("Within tol", "amber") : r.status === "Matched" ? pill("Matched", "green") : '<span class="muted">no bill</span>';
    const dlt = tw.hasBill ? ((r.deltaPct > 0 ? "+" : "") + Math.round(r.deltaPct * 100) + "%") : "—";
    return '<tr class="' + cls + '"><td class=mono>' + esc(r.model) + "</td><td class=center>" + r.ordered + "</td><td class=center>" + r.received + "</td><td class=center>" + (tw.hasBill ? r.billedQty : "—") + '</td><td class=right>' + money(r.orderedUnit, p.currency) + "</td><td class=right>" + (tw.hasBill ? money(r.billedUnit, p.currency) : "—") + '</td><td class=center>' + dlt + "</td><td>" + stBadge + (r.exception ? '<div class="sub" style="color:#c0563c">' + esc(r.exception) + "</div>" : "") + "</td></tr>";
  }).join("");
  const receiptTab = '<div class="sec-t">3-Way match — PO ↔ Goods Receipt ↔ Bill</div>' + chain + actions +
    '<table class="tbl"><thead><tr><th>Model</th><th class="center">PO</th><th class="center">GR</th><th class="center">Bill</th><th class="right">PO unit</th><th class="right">Bill unit</th><th class="center">Δ%</th><th>Status</th></tr></thead><tbody>' + matchRows + "</tbody></table>" +
    '<div class="note">Tolerance: đơn giá lệch ≤ ±5% = trong ngưỡng; billed qty phải ≤ đã nhận (GR). Vượt ngưỡng → exception, chặn duyệt thanh toán.</div>' +
    (bill && bill.note ? '<div class="note warn">Note: ' + esc(bill.note) + "</div>" : "");
  const lines = '<table class="tbl"><thead><tr><th>Model</th><th>Description</th><th>Serial Number</th><th class="center">Qty</th><th>Cond.</th><th class="right">Unit</th><th class="right">Ext.</th></tr></thead><tbody>' +
    p.lines.map(l => {
      const got = Math.min(l.received || 0, l.quantity);
      const qtyCell = l.quantity + (got > 0 && got < l.quantity ? '<div class="sub">' + got + " received</div>"
        : got >= l.quantity && l.quantity ? '<div class="sub" style="color:var(--green)">✓ received</div>'
        : l.quantity ? '<div class="sub muted">pending</div>' : "");
      return "<tr><td class=id>" + esc(l.productModelId) + "</td><td>" + esc(prodName(l.productModelId)) + (l.ebayTitle ? '<div class="sub">' + esc(l.ebayTitle) + "</div>" : "") + "</td><td>" + poSnCell(l) + "</td><td class=center>" + qtyCell + "</td><td>" + esc(l.condition) + "</td><td class=right>" + money(l.unitPrice, p.currency) + "</td><td class=right>" + money(l.quantity * l.unitPrice, p.currency) + "</td></tr>";
    }).join("") + "</tbody></table>" +
    '<div class="note">Serial number chỉ xuất hiện sau khi hàng được <b>nhận &amp; quét QC</b> (giống dữ liệu thật) — dòng chưa nhận hiển thị <i>pending receipt</i>. Xem chi tiết QC từng serial ở tab <b>Packages</b> / màn <b>Incoming &amp; QC</b>.</div>';
  const pkgList = DB.packagePo.filter(k => k.purchaseOrderId === p.code);
  const recvProgress = '<div class="sec-t">Receipt progress (per line)</div><table class="tbl"><thead><tr><th>Model</th><th class="center">Ordered</th><th class="center">Received</th><th class="center">Outstanding</th><th>Progress</th></tr></thead><tbody>' + rc.rows.map(r => "<tr><td class=mono>" + esc(r.model) + "</td><td class=center>" + r.ordered + "</td><td class=center>" + r.received + "</td><td class=center>" + r.outstanding + '</td><td><div class="bar" style="height:8px;border-radius:5px;background:var(--border)"><i style="display:block;height:100%;border-radius:5px;background:' + (r.pct >= 100 ? "var(--green)" : "var(--blue)") + ";width:" + r.pct + '%"></i></div></td></tr>').join("") + "</tbody></table>";
  const pkgsTable = pkgList.length ? '<div class="sec-t">Packages received</div><table class="tbl"><thead><tr><th>Package No</th><th>Courier</th><th>Tracking</th><th>Delivery</th><th>QC</th><th class="center">Qty</th><th>Received</th></tr></thead><tbody>' + pkgList.map(k => '<tr class="clk" onclick="navigate(\'pkg\');closeDrawer();openPkg(\'' + k.id + '\')"><td class=id>' + esc(k.packagePoNo) + "</td><td>" + esc(k.courier) + "</td><td class=mono>" + esc(k.trackingNumber) + "</td><td>" + delivBadge(k.statusDelivery) + "</td><td>" + qcChip(k.qc) + "</td><td class=center>" + (k.totalQty || 0) + "</td><td>" + (k.receivedDate || "—") + "</td></tr>").join("") + "</tbody></table>" : '<div class="note">Chưa có kiện nào — bấm "Receive shipment" để nhận hàng.</div>';
  const asnBanner = p.asn ? '<div class="note ok">📦 ASN confirmed by supplier — ETA <b>' + p.asn.eta + "</b>, " + esc(p.asn.courier) + ' <span class="mono">' + esc(p.asn.trackingNumber) + "</span> (confirmed " + p.asn.confirmedAt + ").</div>" : "";
  const canReceive = !p.dropShip && !rc.allReceived && ["incoming", "receiving", "partially received"].includes(p.status);
  const pkgs = p.dropShip
    ? '<div class="note warn">Drop-ship — NCC giao thẳng cho khách (' + esc(p.shipToCustomer || p.salesOrderRef || "customer") + "). Không nhập kho (no goods receipt).</div>" + recvProgress
    : asnBanner + (canReceive ? '<button class="btn btn-primary" style="margin-bottom:.9rem" onclick="openReceiveModal(\'' + p.id + '\')">+ Receive shipment</button>' : "") + recvProgress + pkgsTable;
  const sup = DB.suppliers.find(s => s.id === p.supplierId); const contacts = (sup && sup.contactPersons) || [];
  const addressTab = contacts.length
    ? '<div class="note">Chọn địa chỉ giao (Ship-To) &amp; xuất hoá đơn (Bill-To) cho NCC <b>' + esc(p.supplierName) + "</b>.</div>" + '<table class="tbl"><thead><tr><th>Contact</th><th>Email / Tel</th><th>Address</th><th class="center">Ship-To</th><th class="center">Bill-To</th></tr></thead><tbody>' +
      contacts.map(c => "<tr><td><b>" + esc(c.fullName) + '</b><div class="sub">' + esc(c.position) + '</div></td><td class="sub">' + esc(c.email) + "<br>" + esc(c.tel) + '</td><td class="sub">' + esc([c.address1, c.address2, (c.city + " " + c.state + " " + c.postCode).trim(), c.country].filter(Boolean).join(", ")) + "</td><td class=center>" + (p.addressShipToId === c.id ? pill("Ship-To", "green") : '<button class="btn btn-light btn-sm" onclick="setPoShipTo(\'' + p.id + "','" + c.id + "')\">Set</button>") + "</td><td class=center>" + (p.addressBillToId === c.id ? pill("Bill-To", "purple") : '<button class="btn btn-light btn-sm" onclick="setPoBillTo(\'' + p.id + "','" + c.id + "')\">Set</button>") + "</td></tr>").join("") + "</tbody></table>"
    : '<div class="note warn">NCC này chưa có thông tin liên hệ/địa chỉ trên hệ thống (vd: kênh eBay).</div>';
  const quotes = p.quotes && p.quotes.length ? '<div class="note">Quote comparison locked from the originating PR.</div><table class="tbl"><thead><tr><th>Supplier</th><th class="right">Unit</th><th>Lead</th><th>Terms</th><th>Scorecard</th></tr></thead><tbody>' +
    p.quotes.map(q => '<tr class="' + (q.recommended ? "reco-row" : "") + '"><td>' + (q.recommended ? "⭐ " : "") + esc(q.partner) + "</td><td class=right>" + money(q.unit, "AUD") + "</td><td>" + labelOf("leadTime", q.leadTime) + "</td><td>" + esc(q.terms) + "</td><td>" + stars(q.scorecard) + "</td></tr>").join("") + "</tbody></table>" : '<div class="note warn">' + (p.source === "eBay" ? "eBay channel order — no RFQ (auto-approved)." : "Direct/manual PO — no quote comparison.") + "</div>";
  const files = p.files.length ? '<table class="tbl"><tbody>' + p.files.map(f => "<tr><td>📎 " + esc(f.name) + "</td><td>" + esc(f.type) + "</td><td class=right>" + esc(f.size) + "</td></tr>").join("") + "</tbody></table>" : '<div class="note">No attachments.</div>';
  const head = "<div><div class=muted style=font-size:.74rem>Purchase Order • " + esc(p.source) + "</div><h2 style='margin:.1rem 0;font-size:1.1rem'>" + p.code + "</h2><div>" + poBadge(p.status) + " " + sourceChip(p.source) + (p.xeroBill ? " " + chip("Xero", "c-xero") : "") + (p.approval === "pending" ? " " + pill("Approval pending", "amber") : p.approval === "rejected" ? " " + pill("Rejected", "red") : "") + (p.dropShip ? " " + pill("Drop-ship", "purple") : "") + "</div></div>";
  let foot = '<button class="btn btn-ghost" onclick="closeDrawer()">Close</button><button class="btn btn-ghost" onclick="printPO(\'' + p.id + '\')">🖨 Print PO</button>';
  if (p.status === "draft") {
    if (poNeedsApproval(p) && p.approval === "pending") foot += '<button class="btn btn-red" onclick="poReject(\'' + p.id + '\')">Reject</button><button class="btn btn-green" onclick="poApprove(\'' + p.id + '\')">✓ Approve PO</button>';
    else if (poNeedsApproval(p) && p.approval === "rejected") foot += '<button class="btn btn-ghost" onclick="poForm(\'' + p.id + '\')">Edit</button><button class="btn btn-primary" onclick="poResubmit(\'' + p.id + '\')">Resubmit for approval</button>';
    else foot += '<button class="btn btn-green" onclick="sendPOtoVendor(\'' + p.id + '\')">Send to vendor →</button>';
  }
  else if (p.status === "sent") foot += p.dropShip ? '<button class="btn btn-green" onclick="confirmDropShip(\'' + p.id + '\')">Confirm drop-shipment ✓</button>' : '<button class="btn btn-primary" onclick="confirmASN(\'' + p.id + '\')">Confirm ASN (portal) →</button>';
  else if (p.status === "incoming") foot += '<button class="btn btn-ghost" onclick="navigate(\'pkg\');closeDrawer()">Open Receiving →</button>';
  else if (p.status === "receiving" || p.status === "partially received") foot += '<button class="btn btn-green" onclick="poTo(\'' + p.id + "','received','Fully received')\">Mark received</button>";
  drawer(head, [
    { id: "d", label: "Details", html: details },
    { id: "addr", label: "Address", html: addressTab },
    { id: "l", label: "Line items", html: lines },
    { id: "p", label: "Packages", html: pkgs },
    { id: "rc", label: "3-Way Match", html: receiptTab },
    { id: "q", label: "Quote comparison", html: quotes },
    { id: "f", label: "Files", html: files },
    { id: "act", label: "Activity", html: tl(p.activity) },
  ], foot, tab || "d");
}
function poTo(id, status, msg) { const p = Store.get("purchaseOrders", id); p.status = status; if (status === "received") p.receivedDate = today; p.activity.unshift({ ts: today + " 12:00", who: "Daniel Pham", text: msg, ok: true }); poPage.refresh(); renderDashboard(); refreshPills(); openPO(id); toast(p.code + ": " + msg); }
function poApprove(id) { const p = Store.get("purchaseOrders", id); const role = poApprovalTier(p.total).role; p.approval = "approved"; p.activity.unshift({ ts: today + " 12:00", who: role, text: "PO approved (" + role + ")", ok: true }); DB.activity.unshift({ ts: today + " 12:00", who: role, text: "PO " + p.code + " approved", ok: true }); poPage.refresh(); renderDashboard(); refreshPills(); openPO(id); toast(p.code + ": approved by " + role); }
function poReject(id) { const p = Store.get("purchaseOrders", id); openForm({ title: "Reject " + p.code, width: "sm", saveLabel: "Reject PO", fields: [{ field: "reason", label: "Reason for rejection", type: "textarea", rows: 3, required: true, width: 12 }], values: {}, onSave: out => { p.status = "draft"; p.approval = "rejected"; p.activity.unshift({ ts: today + " 12:00", who: "Manager", text: "PO rejected — " + out.reason, ok: false }); poPage.refresh(); renderDashboard(); refreshPills(); openPO(id); toast(p.code + ": rejected (back to draft)"); } }); }
function poResubmit(id) { const p = Store.get("purchaseOrders", id); p.approval = "pending"; p.activity.unshift({ ts: today + " 12:00", who: "Daniel Pham", text: "Resubmitted for approval", ok: true }); poPage.refresh(); renderDashboard(); refreshPills(); openPO(id); toast(p.code + ": resubmitted for approval"); }
function poContact(po, id) { const sup = DB.suppliers.find(s => s.id === po.supplierId); return sup && (sup.contactPersons || []).find(c => c.id === id); }
function contactBlock(c) { return c ? esc(c.fullName) + "<br>" + esc([c.address1, c.address2, (c.city + " " + c.state + " " + c.postCode).trim(), c.country].filter(Boolean).join(", ")) + "<br>" + esc(c.email) : "—"; }
function sendPOtoVendor(id) { const p = Store.get("purchaseOrders", id); const sup = DB.suppliers.find(s => s.id === p.supplierId); p.status = "sent"; p.activity.unshift({ ts: today + " 12:00", who: "Daniel Pham", text: "PO emailed to vendor (" + ((sup && sup.email) || "supplier") + ") & sent", ok: true }); poPage.refresh(); renderDashboard(); refreshPills(); openPO(id); toast(p.code + ": emailed & sent to vendor"); }
function confirmASN(id) { const p = Store.get("purchaseOrders", id); const tn = (firstPkg(p) || {}).trackingNumber || ("ASN" + (10000 + (parseInt(p.code.replace(/\D/g, ""), 10) % 89999))); const cr = (firstPkg(p) || {}).courier || "Auspost"; p.asn = { confirmedAt: today, eta: dateAhead(7), trackingNumber: tn, courier: cr }; p.status = "incoming"; p.activity.unshift({ ts: today + " 12:00", who: "Supplier (Partner Portal)", text: "ASN confirmed — ETA " + p.asn.eta + ", " + cr + " " + tn, ok: true }); poPage.refresh(); renderDashboard(); refreshPills(); openPO(id, "p"); toast(p.code + ": supplier confirmed ASN"); }
function confirmDropShip(id) { const p = Store.get("purchaseOrders", id); p.status = "received"; p.receivedDate = today; p.lines.forEach(l => l.received = l.quantity); p.activity.unshift({ ts: today + " 12:00", who: "Supplier", text: "Drop-shipped direct to customer (" + (p.salesOrderRef || "SO") + ")", ok: true }); DB.activity.unshift({ ts: today + " 12:00", who: "Supplier", text: p.code + " drop-shipped to customer", ok: true }); poPage.refresh(); renderDashboard(); refreshPills(); openPO(id); toast(p.code + ": drop-shipment confirmed"); }
function printPO(id) {
  const p = Store.get("purchaseOrders", id); if (!p) return;
  const shipTo = poContact(p, p.addressShipToId), billTo = poContact(p, p.addressBillToId);
  const sub = p.subTotal != null ? p.subTotal : p.lines.reduce((s, l) => s + l.quantity * l.unitPrice, 0);
  const t = poTotals(sub, p.shippingFee || 0, p.taxOption || "GST");
  const rows = p.lines.map(l => "<tr><td>" + esc(l.productModelId) + "</td><td>" + esc(prodName(l.productModelId)) + "</td><td style='text-align:center'>" + l.quantity + "</td><td>" + esc(l.condition) + "</td><td style='text-align:right'>" + money(l.unitPrice, p.currency) + "</td><td style='text-align:right'>" + money(l.quantity * l.unitPrice, p.currency) + "</td></tr>").join("");
  const css = "body{font-family:Arial,Helvetica,sans-serif;color:#222;margin:32px;font-size:13px}h1{font-size:20px;margin:0}.muted{color:#777}table{width:100%;border-collapse:collapse;margin-top:14px}th,td{border:1px solid #ddd;padding:6px 8px}th{background:#f3f3f9;text-align:left;font-size:11px;text-transform:uppercase}.tot{margin-top:12px;margin-left:auto;width:280px}.tot div{display:flex;justify-content:space-between;padding:3px 0}.tot .b{font-weight:700;border-top:1px solid #ccc;margin-top:4px;padding-top:6px}.row{display:flex;justify-content:space-between;gap:24px}.box{flex:1}.btn{margin-top:18px;padding:8px 16px;border:0;background:#405189;color:#fff;border-radius:6px;cursor:pointer}@media print{.btn{display:none}}";
  const html = "<!DOCTYPE html><html><head><meta charset='UTF-8'><title>" + p.code + "</title><style>" + css + "</style></head><body>" +
    "<div class=row><div><h1>IP Supply</h1><div class=muted>Purchase Order</div></div><div style='text-align:right'><div><b>" + p.code + "</b></div><div class=muted>Date: " + p.orderDate + "</div>" + (p.salesOrderRef ? "<div class=muted>SO: " + esc(p.salesOrderRef) + "</div>" : "") + "</div></div>" +
    "<div class=row style='margin-top:16px'><div class=box><b>Supplier</b><br>" + esc(p.supplierName) + "</div><div class=box><b>" + (p.dropShip ? "Customer ship-to" : "Ship to") + "</b><br>" + (p.dropShip ? esc(p.shipToCustomer || "—") : contactBlock(shipTo)) + "</div><div class=box><b>Bill to</b><br>" + contactBlock(billTo) + "</div></div>" +
    "<div class=muted style='margin-top:10px'>Warehouse: " + whCode(p.orgId) + " &nbsp;·&nbsp; Payment: " + esc(p.paymentTerm || "—") + " &nbsp;·&nbsp; Currency: " + esc(p.currency) + (p.dropShip ? " &nbsp;·&nbsp; <b>DROP-SHIP</b>" : "") + "</div>" +
    "<table><thead><tr><th>Model</th><th>Description</th><th style='text-align:center'>Qty</th><th>Cond.</th><th style='text-align:right'>Unit</th><th style='text-align:right'>Amount</th></tr></thead><tbody>" + rows + "</tbody></table>" +
    "<div class=tot><div><span>Subtotal</span><span>" + money(sub, p.currency) + "</span></div><div><span>Shipping</span><span>" + money(t.shippingFee, p.currency) + "</span></div><div><span>" + (p.taxOption === "EXPORT" ? "Tax (Export 0%)" : "GST (10%)") + "</span><span>" + money(t.tax, p.currency) + "</span></div><div class=b><span>Total</span><span>" + money(t.total, p.currency) + "</span></div></div>" +
    "<button class=btn onclick='window.print()'>Print</button></body></html>";
  const w = window.open("", "_blank"); if (!w) { toast("Popup blocked"); return; }
  w.document.write(html); w.document.close();
}
function setPoShipTo(poId, cid) { const p = Store.get("purchaseOrders", poId); p.addressShipToId = cid; openPO(poId, "addr"); toast("Ship-To address set"); }
function setPoBillTo(poId, cid) { const p = Store.get("purchaseOrders", poId); p.addressBillToId = cid; openPO(poId, "addr"); toast("Bill-To address set"); }
function recordBillModal(poId) {
  const p = Store.get("purchaseOrders", poId); if (!p) return;
  const ex = p.bill;
  const rows = p.lines.map(l => { const got = Math.min(l.received || 0, l.quantity); const bl = ex ? (ex.lines || []).find(x => x.model === l.productModelId) : null; return { model: l.productModelId, ordered: l.quantity, received: got, billQty: bl ? bl.qty : got, billUnit: bl ? bl.unitPrice : l.unitPrice }; });
  openForm({
    title: (ex ? "Edit bill — " : "Record supplier bill — ") + p.code, width: "full", saveLabel: ex ? "Save bill" : "Record bill",
    fields: [
      { field: "billNo", label: "Bill / invoice no", type: "text", width: 4, required: true },
      { field: "date", label: "Bill date", type: "date", width: 4 },
      { field: "note", label: "Note", type: "text", width: 4 },
      { field: "__n", label: "", type: "html", width: 12 },
      { field: "rows", label: "Billed lines", type: "lines", width: 12, lines: { noAdd: true, columns: [
        { key: "model", label: "Model", readonly: true }, { key: "ordered", label: "Ordered", readonly: true }, { key: "received", label: "Received (GR)", readonly: true },
        { key: "billQty", label: "Bill qty", type: "number" }, { key: "billUnit", label: "Bill unit price", type: "number" },
      ] } },
    ],
    values: { billNo: ex ? ex.billNo : "BILL-" + (4600 + DB.purchaseOrders.filter(x => x.bill).length), date: ex ? ex.date : today, note: ex ? ex.note : "", rows: rows, __n: '<div class="note">Nhập SL &amp; đơn giá theo hoá đơn NCC. Hệ thống đối chiếu PO ↔ GR ↔ Bill (đơn giá ±5%, qty ≤ đã nhận).</div>' },
    onSave: out => {
      p.bill = { billNo: out.billNo, date: out.date || today, status: "Recorded", note: out.note || "", lines: (out.rows || []).map(r => ({ model: r.model, qty: +r.billQty || 0, unitPrice: +r.billUnit || 0 })) };
      p.xeroBill = out.billNo;
      p.activity.unshift({ ts: today + " 15:00", who: "AP Clerk", text: "Supplier bill " + out.billNo + " recorded", ok: true });
      poPage.refresh(); renderDashboard(); refreshPills(); openPO(poId, "rc"); toast(p.code + ": bill " + out.billNo + " recorded");
    },
  });
}
function approveBill(poId) {
  const p = Store.get("purchaseOrders", poId); if (!p || !p.bill) return;
  const tw = threeWayMatch(p);
  if (!tw.canApprove) { toast("Cannot approve — resolve exceptions / receive goods first"); return; }
  p.bill.status = "Approved";
  p.activity.unshift({ ts: today + " 15:30", who: "AP Manager", text: "Bill " + p.bill.billNo + " approved for payment (3-way matched)", ok: true });
  DB.activity.unshift({ ts: today + " 15:30", who: "AP Manager", text: "Bill " + p.bill.billNo + " approved (" + p.code + ")", ok: true });
  poPage.refresh(); renderDashboard(); refreshPills(); openPO(poId, "rc"); toast(p.code + ": bill approved for payment");
}
function flagBillException(poId) {
  const p = Store.get("purchaseOrders", poId); if (!p || !p.bill) return;
  const tw = threeWayMatch(p);
  const reasons = tw.exceptions.map(e => e.model + ": " + e.exception).join("; ") || "manual hold";
  p.bill.status = "On hold";
  p.activity.unshift({ ts: today + " 15:30", who: "AP Clerk", text: "AP exception — bill on hold (" + reasons + ")", ok: false });
  DB.activity.unshift({ ts: today + " 15:30", who: "AP Clerk", text: "AP exception on " + p.code + " — " + reasons, ok: false });
  poPage.refresh(); renderDashboard(); refreshPills(); openPO(poId, "rc"); toast(p.code + ": bill flagged on hold");
}
function poForm(id) {
  const ex = id ? Store.get("purchaseOrders", id) : null;
  openForm({
    title: ex ? "Edit PO — " + ex.code : "New Purchase Order", width: "full", saveLabel: ex ? "Save changes" : "Create PO",
    tabs: [
      { label: "Details", fields: [
        { field: "supplierName", label: "Supplier", type: "partner", required: true, width: 6 },
        { field: "reference", label: "Reference", type: "text", width: 6 },
        { field: "orgId", label: "Warehouse", type: "select", options: OPT.warehouse, width: 4, required: true },
        { field: "status", label: "Status", type: "select", defKey: "poStatus", width: 4 },
        { field: "orderDate", label: "Order date", type: "date", width: 4 },
        { field: "receivedDate", label: "Received date", type: "date", width: 4 },
        { field: "currency", label: "Currency", type: "currency", width: 4 },
        { field: "paymentTerm", label: "Payment term", type: "select", defKey: "paymentTerm", width: 4 },
        { field: "shippingFee", label: "Shipping fee", type: "number", width: 4 },
        { field: "taxOption", label: "Tax", type: "select", defKey: "tax", width: 4 },
        { field: "dropShip", label: "Drop-ship (supplier → customer)", type: "checkbox", width: 4 },
        { field: "salesOrderRef", label: "Sales order ref", type: "text", width: 4 },
        { field: "shipToCustomer", label: "Customer ship-to", type: "text", width: 4 },
      ] },
      { label: "Line items", fields: [
        { field: "lines", label: "Products", type: "lines", width: 12, lines: { addLabel: "Add model", columns: [
          { key: "productModelId", label: "Model", type: "product" }, { key: "condition", label: "Cond.", type: "select", defKey: "condition" },
          { key: "quantity", label: "Qty", type: "number", def: 1 }, { key: "unitPrice", label: "Unit price", type: "number", def: 0 },
          { key: "amount", label: "Amount", calc: r => (r.quantity || 0) * (r.unitPrice || 0) },
        ] } },
      ] },
    ],
    values: ex ? Object.assign({}, ex) : { source: "Manual", status: "draft", currency: "AUD", orderDate: today, orgId: DB.WH.AU, paymentTerm: "Net 30", shippingFee: 0, taxOption: "GST", dropShip: false, salesOrderRef: "", shipToCustomer: "", lines: [{ productModelId: "", condition: "NIB", quantity: 1, unitPrice: 0 }] },
    onSave: out => {
      const sub = (out.lines || []).reduce((s, l) => s + (l.quantity || 0) * (l.unitPrice || 0), 0);
      const tt = poTotals(sub, out.shippingFee, out.taxOption);
      const sup = supByName(out.supplierName);
      // source is system-derived (Manual for new, preserved on edit); eBay/Xero are integration/AP data — never typed here
      const base = { supplierName: out.supplierName, supplierId: sup ? sup.id : null, reference: out.reference, orgId: out.orgId, source: ex ? ex.source : "Manual", status: out.status, orderDate: out.orderDate, receivedDate: out.receivedDate || null, currency: out.currency, paymentTerm: out.paymentTerm, shippingFee: tt.shippingFee, taxOption: out.taxOption, tax: tt.tax, lines: out.lines.filter(l => l.productModelId).map(l => ({ productModelId: l.productModelId, condition: l.condition, quantity: +l.quantity || 0, unitPrice: +l.unitPrice || 0, received: ex ? ((ex.lines.find(x => x.productModelId === l.productModelId) || {}).received || 0) : 0, ebayTitle: "", serialNumbers: [] })), subTotal: sub, total: tt.total, dropShip: !!out.dropShip, salesOrderRef: out.salesOrderRef || null, shipToCustomer: out.shipToCustomer || null };
      if (ex) { Store.update("purchaseOrders", id, base); toast(ex.code + " updated"); }
      else { const code = Store.nextCode("purchaseOrders", "IPS-PO", "code"); Store.insert("purchaseOrders", Object.assign({ id: code, code, ebayOrderID: null, ebayBuyerID: null, xeroBill: null, buyersNote: "", packages: [], quotes: [], files: [], approval: "pending", asn: null, activity: [{ ts: today + " 09:00", who: "Daniel Pham", text: "PO created (Manual) — awaiting approval", ok: true }] }, base)); toast("PO " + code + " created — pending approval"); }
      poPage.refresh(); renderDashboard(); refreshPills();
    },
  });
}

/* ============================== INCOMING & QC ======================== */
/* ---- Incoming & QC : PO-grouped accordion (mirrors templateVelzon ReceivingV2) ---- */
let pkgPage, pkgListEl;
const pkgView = { mode: "list", page: 1, search: "", snOnly: false, where: {}, collapsed: {} };
const PKG_GROUP_SIZE = 8;
const PKG_COUNTRIES = Array.from(new Set(DB.suppliers.map(s => s.country))).map(c => ({ id: c, label: c }));
const pkgFilters = [
  { type: "search", wide: true, placeholder: "Search package / tracking / PO / model…" },
  { field: "supplierName", label: "Supplier / source", type: "partner" },
  { field: "statusDelivery", label: "Delivery", type: "multiselect", defKey: "deliveryStatus", default: ["Incoming"] },
  { field: "receivedDate", label: "Received date", type: "date" },
  { field: "ebayBuyerID", label: "eBay buyer", type: "text" },
  { field: "notesOfBuyer", label: "Buyer note", type: "text" },
];
const pkgAdvanced = [
  { field: "trackingNumber", label: "Tracking number", type: "text" },
  { field: "courier", label: "Courier", type: "select", defKey: "courier" },
  { field: "notes", label: "Note (package)", type: "text" },
  { field: "info", label: "Title / reference", type: "text" },
  { field: "_serials", label: "Serial number", type: "text" },
  { field: "details.0.productModelId", label: "Product model", type: "text" },
  { field: "details.0.condition", label: "Condition", type: "select", defKey: "condition" },
  { field: "totalQty", label: "Qty (received)", type: "numrange" },
  { field: "orderTotal", label: "Order total", type: "numrange" },
  { field: "orderDate", label: "Order date", type: "daterange" },
  { field: "_country", label: "Country (ship-to)", type: "select", options: PKG_COUNTRIES },
  { field: "_portsPOE", label: "Ports/POE pass", type: "bool" },
  { field: "_chassis", label: "Chassis pass", type: "bool" },
  { field: "_testLog", label: "Has test log", type: "bool" },
  { field: "isReturned", label: "Is a return", type: "bool" },
];

function buildPkg() {
  const mountSel = screenShell("pkg", "Incoming & QC", "Goods receipt grouped by Purchase Order — per-serial QC (Ports/POE & Chassis), returns & test report");
  const c = $(mountSel); c.innerHTML = "";
  if (!pkgView.where.statusDelivery) pkgView.where.statusDelivery = { op: "in", v: ["Incoming"] };
  const apply = () => { pkgView.page = 1; renderIncomingList(); };
  const bar = elem("div", "toolbar");
  const searchScope = { get __search() { return pkgView.search; }, set __search(v) { pkgView.search = v; } };
  pkgFilters.forEach(f => bar.appendChild(makeControl(f, f.type === "search" ? searchScope : pkgView.where, apply)));
  // SN-only toggle
  const snWrap = elem("div", "fctl"); snWrap.appendChild(elem("label", "fctl-l", "Search mode"));
  const snLab = elem("label", "chk"); const snI = elem("input"); snI.type = "checkbox"; snI.checked = pkgView.snOnly;
  snI.addEventListener("change", () => { pkgView.snOnly = snI.checked; apply(); });
  snLab.appendChild(snI); snLab.appendChild(document.createTextNode(" SN only")); snWrap.appendChild(snLab); bar.appendChild(snWrap);
  bar.appendChild(elem("span", "spacer"));
  const fb = elem("button", "btn btn-ghost", '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" style="vertical-align:-2px"><path d="M3 5h18M6 12h12M10 19h4"/></svg> Filters');
  fb.addEventListener("click", openPkgAdvanced); bar.appendChild(fb);
  const rb = elem("button", "btn btn-ghost", pkgView.mode === "report" ? "≣ List view" : "🧪 Test report");
  rb.addEventListener("click", () => { pkgView.mode = pkgView.mode === "report" ? "list" : "report"; pkgView.page = 1; rb.innerHTML = pkgView.mode === "report" ? "≣ List view" : "🧪 Test report"; renderIncomingList(); });
  bar.appendChild(rb);
  const info = elem("button", "btn btn-ghost", "ℹ Analysis &amp; flow"); info.addEventListener("click", () => window.open("docs/incoming-qc.html", "_blank")); bar.appendChild(info);
  const add = elem("button", "btn btn-primary", "+ New Incoming Package"); add.addEventListener("click", () => pkgForm()); bar.appendChild(add);
  c.appendChild(bar);
  pkgListEl = elem("div"); c.appendChild(pkgListEl);
  pkgPage = { refresh: renderIncomingList, state: pkgView };
  renderIncomingList();
}
function openPkgAdvanced() {
  const body = elem("div", "adv-grid");
  const apply = () => { pkgView.page = 1; renderIncomingList(); };
  pkgAdvanced.forEach(f => body.appendChild(makeControl(f, pkgView.where, apply)));
  const foot = elem("div");
  const clear = elem("button", "btn btn-ghost", "Clear all");
  clear.addEventListener("click", () => { pkgView.where = { statusDelivery: { op: "in", v: ["Incoming"] } }; pkgView.search = ""; pkgView.snOnly = false; closeOffcanvas(); buildPkg(); });
  const ap = elem("button", "btn btn-primary", "Apply"); ap.addEventListener("click", () => { closeOffcanvas(); apply(); });
  foot.appendChild(clear); foot.appendChild(ap);
  openOffcanvas("Advanced filters", body, foot);
}
// join each package with its parent PO + flattened fields for search/filter
function joinPkg(pkg) {
  const po = DB.purchaseOrders.find(p => p.code === pkg.purchaseOrderId) || null;
  const sup = pkg.supplierId ? DB.suppliers.find(s => s.id === pkg.supplierId) : (po ? DB.suppliers.find(s => s.id === po.supplierId) : null);
  return Object.assign({}, pkg, {
    _po: po, _code: po ? po.code : "—", _isReturn: !po,
    orderDate: po ? po.orderDate : (pkg.receivedDate || ""),
    orderTotal: po ? po.total : 0,
    currency: po ? po.currency : "AUD",
    ebayBuyerID: po ? (po.ebayBuyerID || "") : "",
    source: po ? po.source : "Return",
    _models: pkg.details.map(d => d.productModelId).join(" "),
    _serials: pkg.details.reduce((a, d) => a.concat(d.serials.map(s => s.serialNumberA)), []).join(" "),
    _country: sup ? sup.country : "",
    _portsPOE: pkg.statusPortsPOE === true ? 1 : pkg.statusPortsPOE === false ? 0 : "",
    _chassis: pkg.statusChassis === true ? 1 : pkg.statusChassis === false ? 0 : "",
    _testLog: pkg.hasTestLog ? 1 : 0,
  });
}
function groupDate(g) { if (g.po) return g.po.orderDate || ""; return g.pkgs.reduce((m, p) => (p.receivedDate || "") > m ? (p.receivedDate || "") : m, ""); }
function whCell(orgId) { const code = whCode(orgId); return '<span class="wh-chip wh-' + esc(code) + '">' + esc(code) + "</span>"; }
function inspMini(v) { return v === true ? '<span class="im ok">✓</span>' : v === false ? '<span class="im bad">✕</span>' : '<span class="im na">·</span>'; }
function fileThumb(f, big) {
  const P = { image: ["#dff0fb", "#2589c2", "🖼"], label: ["#e6e3f7", "#5346b8", "🏷"], box: ["#fdf3e0", "#cf9430", "📦"], attachment_file: ["#eef0f3", "#74808f", "📎"] };
  const p = P[f.kind] || P.attachment_file;
  return '<div class="pkg-thumb' + (big ? " big" : "") + '" style="background:' + p[0] + ';color:' + p[1] + '" title="' + esc(f.name) + '"><span>' + p[2] + "</span></div>";
}
function renderIncomingList() {
  const mount = pkgListEl; if (!mount) return;
  const joined = DB.packagePo.map(joinPkg);
  const searchFields = pkgView.snOnly ? ["_serials"] : ["packagePoNo", "trackingNumber", "supplierName", "purchaseOrderId", "info", "_models", "_serials"];
  const matched = runQuery(joined, { where: pkgView.where, search: pkgView.search, searchFields, order: "receivedDate", dir: "desc", page: 1, limit: 100000 }).rows;
  if (pkgView.mode === "report") return renderTestReport(mount, matched);
  // group by PO code; returns ("—") collapse into one group
  const order = [], map = {};
  matched.forEach(jr => { const k = jr._code; if (!map[k]) { map[k] = { key: k, po: jr._po, isReturn: jr._isReturn, pkgs: [] }; order.push(k); } map[k].pkgs.push(jr); });
  const groups = order.map(k => map[k]).sort((a, b) => groupDate(b).localeCompare(groupDate(a)));
  const totalG = groups.length, pages = Math.max(1, Math.ceil(totalG / PKG_GROUP_SIZE));
  if (pkgView.page > pages) pkgView.page = pages; if (pkgView.page < 1) pkgView.page = 1;
  const pageGroups = groups.slice((pkgView.page - 1) * PKG_GROUP_SIZE, pkgView.page * PKG_GROUP_SIZE);
  const totalPkgs = matched.length;
  let h = totalG ? pageGroups.map(accCard).join("")
    : '<div class="card"><div class="card-b"><div class="empty" style="text-align:center;color:var(--muted);padding:2rem">No incoming packages match the current filters.</div></div></div>';
  h += '<div class="tbl-foot acc-foot"><span class="muted">' + totalG + " PO group(s) · " + totalPkgs + ' package(s)</span><span class="spacer"></span>' +
    '<button class="btn btn-light btn-sm" data-pg="prev" ' + (pkgView.page <= 1 ? "disabled" : "") + ">‹ Prev</button>" +
    '<span class="muted" style="font-size:.78rem">Page ' + pkgView.page + " / " + pages + "</span>" +
    '<button class="btn btn-light btn-sm" data-pg="next" ' + (pkgView.page >= pages ? "disabled" : "") + ">Next ›</button></div>";
  mount.innerHTML = h;
  $all(".acc-head", mount).forEach(hd => hd.addEventListener("click", () => { const card = hd.closest(".acc-card"); const key = card.dataset.key; pkgView.collapsed[key] = !pkgView.collapsed[key]; card.classList.toggle("open"); }));
  $all(".acc-pkg-row", mount).forEach(rw => rw.addEventListener("click", () => openPkg(rw.dataset.id)));
  const pv = $('[data-pg="prev"]', mount), nx = $('[data-pg="next"]', mount);
  if (pv) pv.addEventListener("click", () => { pkgView.page--; renderIncomingList(); });
  if (nx) nx.addEventListener("click", () => { pkgView.page++; renderIncomingList(); });
}
function accCard(g) {
  const open = !pkgView.collapsed[g.key], po = g.po;
  let head;
  if (po) {
    head = '<span class="acc-cell wh">' + whCell(po.orgId) + "</span>" +
      '<span class="acc-cell grow"><span class="acc-code">' + esc(po.code) + "</span> " + sourceChip(po.source) + (po.xeroBill ? " " + chip("Xero", "c-xero") : "") + "</span>" +
      '<span class="acc-cell"><span class="lbl">Order date</span>' + esc(po.orderDate) + "</span>" +
      '<span class="acc-cell"><span class="lbl">eBay buyer</span>' + (po.ebayBuyerID ? esc(po.ebayBuyerID) : '<span class="muted">—</span>') + "</span>" +
      '<span class="acc-cell"><span class="lbl">Order total</span><b>' + money(po.total, po.currency) + "</b></span>" +
      '<span class="acc-cell st">' + poBadge(po.status) + (po.receivedDate ? '<div class="sub muted">' + esc(po.receivedDate) + "</div>" : "") + "</span>";
  } else {
    const wh = (g.pkgs[0] || {}).orgId;
    head = '<span class="acc-cell wh">' + whCell(wh) + "</span>" +
      '<span class="acc-cell grow"><span class="acc-code">Returns</span> ' + pill("RMA / RTV", "amber") + "</span>" +
      '<span class="acc-cell"><span class="lbl">Source</span>Customer / Vendor</span>' +
      '<span class="acc-cell"></span>' +
      '<span class="acc-cell"></span>' +
      '<span class="acc-cell st">' + pill("Incoming", "amber") + "</span>";
  }
  return '<div class="acc-card' + (open ? " open" : "") + '" data-key="' + esc(g.key) + '">' +
    '<div class="acc-head"><span class="acc-caret">▸</span>' + head + '<span class="acc-count">' + g.pkgs.length + " pkg</span></div>" +
    '<div class="acc-body">' + g.pkgs.map(pkgRow).join("") + "</div></div>";
}
function pkgRow(jr) {
  const po = jr._po;
  const ordered = po ? po.lines.reduce((s, l) => s + l.quantity, 0) : jr.totalQty;
  const recv = jr.totalQty || 0, d0 = jr.details[0] || {};
  const modelTxt = '<span class="mono">' + esc(d0.productModelId || "—") + "</span>" + (jr.details.length > 1 ? ' <span class="tag">+' + (jr.details.length - 1) + "</span>" : "");
  const thumb = jr.listFiles && jr.listFiles.length ? fileThumb(jr.listFiles.find(f => f.isImage) || jr.listFiles[0], false) : '<div class="pkg-thumb empty">—</div>';
  const typePill = pill(labelOf2(jr.type), jr.type === "rma" ? "amber" : jr.type === "rtv" ? "red" : "blue");
  const notesline = (jr.notes ? "<span>" + esc(jr.notes) + "</span>" : "") + (jr.notesOfBuyer ? ' <span class="buyer-note">“' + esc(jr.notesOfBuyer) + "”</span>" : "");
  const qcCell = qcChip(jr.qc) + ' <span class="insp">P' + inspMini(jr.statusPortsPOE) + " C" + inspMini(jr.statusChassis) + "</span>" + (jr.hasTestLog ? ' <span class="tlog" title="Test log present">🧪</span>' : "");
  return '<div class="acc-pkg-row" data-id="' + esc(jr.id) + '">' +
    '<div class="pr-thumb">' + thumb + "</div>" +
    '<div class="pr-main"><div class="pr-no mono">' + esc(jr.packagePoNo) + " " + typePill + "</div>" +
      '<div class="pr-model">' + modelTxt + ' · <span class="muted">Recv</span> ' + recv + "/" + ordered + "</div>" +
      (notesline ? '<div class="pr-notes">' + notesline + "</div>" : "") + "</div>" +
    '<div class="pr-track"><div class="mono">' + esc(jr.trackingNumber) + '</div><div class="muted">' + esc(jr.courier) + "</div>" +
      (jr.hashtags && jr.hashtags.length ? "<div>" + hashChips(jr.hashtags) + "</div>" : "") + "</div>" +
    '<div class="pr-qc">' + qcCell + "</div>" +
    '<div class="pr-act" onclick="event.stopPropagation()">' +
      '<button class="iconbtn" title="Create to-do" onclick="pkgTodo(\'' + jr.id + '\')">🗒</button>' +
      '<button class="iconbtn" title="Edit" onclick="pkgForm(\'' + jr.id + '\')">✎</button>' +
      '<button class="iconbtn" title="Add hashtag" onclick="addPkgHashtag(\'' + jr.id + '\')">#</button>' +
      '<button class="iconbtn" title="Skip" onclick="skipPkg(\'' + jr.id + '\')">⏭</button>' +
      '<button class="iconbtn del" title="Delete" onclick="delPkg(\'' + jr.id + '\')">🗑</button>' +
    "</div></div>";
}
function renderTestReport(mount, rows) {
  let h = '<div class="card"><div class="card-b nopad"><div class="tbl-wrap"><table class="tbl"><thead><tr>' +
    "<th>Package No</th><th>Reference (PO)</th><th>Model</th><th>Serials</th><th>Ports/POE</th><th>Chassis</th><th>Test log</th><th>QC</th></tr></thead><tbody>";
  if (!rows.length) h += '<tr><td colspan="8" class="empty">No records match the current filters.</td></tr>';
  rows.forEach(jr => {
    const nser = jr.details.reduce((s, d) => s + d.serials.length, 0);
    h += '<tr class="clk" data-id="' + esc(jr.id) + '"><td class="id mono">' + esc(jr.packagePoNo) + "</td>" +
      "<td>" + esc(jr.purchaseOrderId) + "</td>" +
      '<td class="mono">' + esc((jr.details[0] || {}).productModelId || "—") + (jr.details.length > 1 ? ' <span class="tag">+' + (jr.details.length - 1) + "</span>" : "") + "</td>" +
      "<td>" + nser + "</td>" +
      "<td>" + inspChip(jr.statusPortsPOE) + "</td><td>" + inspChip(jr.statusChassis) + "</td>" +
      "<td>" + (jr.hasTestLog ? '<span class="qcchip qc-pass">Yes</span>' : '<span class="muted">—</span>') + "</td>" +
      "<td>" + qcChip(jr.qc) + "</td></tr>";
  });
  h += "</tbody></table></div></div></div>";
  mount.innerHTML = h;
  $all("tbody tr[data-id]", mount).forEach(tr => tr.addEventListener("click", () => openPkg(tr.dataset.id)));
}
function skipPkg(id) { const k = Store.get("packagePo", id); if (!k) return; k.statusDelivery = "Skipped"; k.activity.unshift({ ts: today + " 12:00", who: "Warehouse", text: "Package skipped", ok: true }); renderIncomingList(); refreshPills(); toast(k.packagePoNo + " skipped"); }
function delPkg(id) { const k = Store.get("packagePo", id); if (!k) return; confirmDelete(k.packagePoNo, () => { Store.remove("packagePo", id); renderIncomingList(); refreshPills(); toast("Package deleted"); }); }
function addPkgHashtag(id) { const k = Store.get("packagePo", id); if (!k) return; k.hashtags = k.hashtags || []; const tag = whCode(k.orgId) === "US" ? "#2US" : "#2AUS"; if (k.hashtags.includes(tag)) { toast(tag + " already set"); return; } k.hashtags.push(tag); renderIncomingList(); toast("Added " + tag); }
function pkgTodo(id) { const k = Store.get("packagePo", id); if (!k) return; toast("To-do created for " + k.packagePoNo + " — Test SN / Take photo"); }
function openImg(id, idx) {
  const k = Store.get("packagePo", id); if (!k || !k.listFiles) return; const f = k.listFiles[idx]; if (!f) return;
  const body = elem("div", "", '<div style="text-align:center">' + fileThumb(f, true) + '<div style="margin-top:.7rem;font-weight:600">' + esc(f.name) + '</div><div class="muted" style="font-size:.8rem">' + esc(f.kind) + " · " + esc(f.type) + "</div></div>");
  modal("File preview", body, null, "sm");
}
function labelOf2(t) { return t === "rma" ? "Customer Return (RMA)" : t === "rtv" ? "Supplier Return (RTV)" : "Normal goods"; }
function openPkg(id) {
  const k = Store.get("packagePo", id); if (!k) return;
  const po = DB.purchaseOrders.find(p => p.code === k.purchaseOrderId) || null;
  const ordered = po ? po.lines.reduce((s, l) => s + l.quantity, 0) : k.totalQty;
  let pkg = "<dl class=dl>" +
    "<dt>Type</dt><dd>" + pill(labelOf2(k.type), k.type === "rma" ? "amber" : k.type === "rtv" ? "red" : "blue") + (k.isReturned ? " " + pill("Return", "amber") : "") + "</dd>" +
    "<dt>Source / seller</dt><dd>" + esc((k.seller && k.seller.name) || k.supplierName) + "</dd>" +
    "<dt>PO ref</dt><dd>" + esc(k.purchaseOrderId) + (po ? " · " + sourceChip(po.source) : "") + "</dd>" +
    (po && po.ebayBuyerID ? "<dt>eBay buyer</dt><dd>" + esc(po.ebayBuyerID) + "</dd>" : "") +
    (k.details[0] && k.details[0].ebayItemId ? "<dt>eBay item</dt><dd class=mono>" + esc(k.details[0].ebayItemId) + "</dd>" : "") +
    "<dt>Tracking</dt><dd>" + esc(k.courier) + (k.trackingNumber && k.trackingNumber !== "—" ? ' <span class="mono">' + esc(k.trackingNumber) + "</span>" : "") + "</dd>" +
    "<dt>Warehouse</dt><dd>" + whCode(k.orgId) + "</dd>" +
    "<dt>Quantity</dt><dd>" + k.totalQty + " received" + (po ? " / " + ordered + " ordered" : "") + "</dd>" +
    "<dt>Delivery</dt><dd>" + delivBadge(k.statusDelivery) + "</dd>" +
    "<dt>QC</dt><dd>" + qcChip(k.qc) + "</dd>" +
    (k.hashtags && k.hashtags.length ? "<dt>Hashtags</dt><dd>" + hashChips(k.hashtags) + "</dd>" : "") +
    (k.info ? "<dt>Reference / title</dt><dd>" + esc(k.info) + "</dd>" : "") +
    (k.notes ? "<dt>Note</dt><dd>" + esc(k.notes) + "</dd>" : "") +
    (k.notesOfBuyer ? "<dt>Buyer note</dt><dd><i>“" + esc(k.notesOfBuyer) + "”</i></dd>" : "") +
    "</dl>";
  if (k.infoEstReceivedAi && k.infoEstReceivedAi.length)
    pkg += '<div class="note">🤖 <b>AI detected (eBay):</b> ' + k.infoEstReceivedAi.map(a => esc(a.qty + "× " + a.brand + " " + a.partNumber + " · " + a.condition)).join("; ") + "</div>";
  if (k.listFiles && k.listFiles.length)
    pkg += '<div class=sec-t>Files &amp; images (' + k.listFiles.length + ')</div><div class="thumb-row">' +
      k.listFiles.map((f, ix) => '<div class="thumb-item" onclick="openImg(\'' + k.id + "'," + ix + ')">' + fileThumb(f, false) + '<div class="tn">' + esc(f.name) + "</div></div>").join("") + "</div>";
  if (k.rtvNo) pkg += '<div class="note warn">QC failure created RTV case <b>' + esc(k.rtvNo) + "</b>.</div>";
  let nTot = 0, nFail = 0, nPass = 0, nPend = 0;
  k.details.forEach(d => d.serials.forEach(s => { nTot++; const vp = s.optionVisualInspection.statusPortsPOE, vc = s.optionVisualInspection.statusChassis; const failed = vp === false || vc === false; const inspected = vp != null || vc != null; if (failed) nFail++; else if (inspected) nPass++; else nPend++; }));
  const summary = '<div class="hl-row"><div class="mini-stat"><div class="l">Serials</div><div class="v">' + nTot + '</div></div><div class="mini-stat"><div class="l">Passed</div><div class="v" style="color:var(--green)">' + nPass + '</div></div><div class="mini-stat"><div class="l">Failed</div><div class="v" style="color:var(--red)">' + nFail + '</div></div><div class="mini-stat"><div class="l">Pending</div><div class="v" style="color:var(--amber)">' + nPend + "</div></div></div>";
  const aggRow = '<div class="hl-row"><div class="mini-stat"><div class="l">Ports/POE</div><div class="v">' + inspChip(k.statusPortsPOE) + '</div></div><div class="mini-stat"><div class="l">Chassis</div><div class="v">' + inspChip(k.statusChassis) + '</div></div><div class="mini-stat"><div class="l">Test log</div><div class="v">' + (k.hasTestLog ? '<span class="qcchip qc-pass">Yes</span>' : '<span class="muted">—</span>') + "</div></div></div>";
  const qcNote = k.qc === "pending" ? '<div class="note">QC checkpoint — chấm <b>Ports/POE</b> &amp; <b>Chassis</b> từng serial. Pass → nhập kho; Fail → tự mở RTV.</div>' : k.qc === "fail" ? '<div class="note warn">Cả kiện QC fail → đã chuyển RTV.</div>' : k.qc === "partial" ? '<div class="note warn">QC một phần — serial lỗi đã chuyển RTV, serial đạt đã nhập kho.</div>' : '<div class="note ok">QC đạt — đã nhập kho available.</div>';
  const serials = summary + aggRow + qcNote + k.details.map(d => "<div class=sec-t>" + esc(d.productModelId) + " — " + esc(d.condition) + (d.isRAM ? " " + pill("RAM bundle", "purple") : "") + "</div><table class=tbl><thead><tr><th>Serial (serialNumberA)</th><th>Ports/POE</th><th>Chassis</th><th>Test log</th></tr></thead><tbody>" +
    d.serials.map(s => "<tr><td class=mono>" + esc(s.serialNumberA) + (s.note ? '<div class="sub" style="color:#c0563c">' + esc(s.note) + "</div>" : "") + "</td><td>" + inspChip(s.optionVisualInspection.statusPortsPOE) + "</td><td>" + inspChip(s.optionVisualInspection.statusChassis) + "</td><td>" + (s.hasScanLog ? '<a class="copy">view</a>' : '<span class="muted">—</span>') + "</td></tr>").join("") + "</tbody></table>").join("");
  const shipHtml = k.statusShipping ? '<div class=sec-t>' + esc(k.statusShipping.status) + (k.statusShipping.estimatedDelivery ? " · ETA " + esc(k.statusShipping.estimatedDelivery) : "") + "</div>" + tl((k.statusShipping.details || []).map(d => ({ ts: d.time, who: k.courier, text: d.eventDescription, ok: true }))) : '<div class="muted">No tracking events.</div>';
  const head = "<div><div class=muted style=font-size:.74rem>Incoming package</div><h2 style='margin:.1rem 0;font-size:1.1rem' class=mono>" + esc(k.packagePoNo) + "</h2><div>" + pill(labelOf2(k.type), k.type === "rma" ? "amber" : k.type === "rtv" ? "red" : "blue") + " " + qcChip(k.qc) + "</div></div>";
  let foot = '<button class="btn btn-ghost" onclick="closeDrawer()">Close</button>';
  if (k.qc === "pending" || k.qc === "partial") foot = '<button class="btn btn-ghost" onclick="closeDrawer()">Close</button><button class="btn btn-light" onclick="qcPass(\'' + k.id + '\')">✓ Pass all → putaway</button><button class="btn btn-primary" onclick="runQC(\'' + k.id + '\')">Run QC (per serial) →</button>';
  drawer(head, [
    { id: "p", label: "Package", html: pkg },
    { id: "s", label: "Serials &amp; QC", html: serials },
    { id: "sh", label: "Shipping", html: shipHtml },
    { id: "act", label: "Activity", html: tl(k.activity) },
  ], foot, "p");
}
const QC3 = [{ id: "pass", label: "Pass" }, { id: "fail", label: "Fail" }, { id: "na", label: "N/A" }];
function runQC(id) {
  const k = Store.get("packagePo", id); if (!k) return;
  const rows = [];
  k.details.forEach(d => d.serials.forEach(s => { const vp = s.optionVisualInspection.statusPortsPOE, vc = s.optionVisualInspection.statusChassis; rows.push({ serial: s.serialNumberA, model: d.productModelId, ports: vp === true ? "pass" : vp === false ? "fail" : "na", chassis: vc === true ? "pass" : vc === false ? "fail" : "na" }); }));
  openForm({
    title: "QC inspection — " + k.packagePoNo, width: "full", saveLabel: "Save QC result",
    fields: [
      { field: "__n", label: "", type: "html", width: 12 },
      { field: "rows", label: "Serial inspection", type: "lines", width: 12, lines: { noAdd: true, columns: [
        { key: "serial", label: "Serial", readonly: true }, { key: "model", label: "Model", readonly: true },
        { key: "ports", label: "Ports/POE", type: "select", options: QC3 }, { key: "chassis", label: "Chassis", type: "select", options: QC3 },
      ] } },
    ],
    values: { rows: rows, __n: '<div class="note">Chấm QC từng serial — Ports/POE &amp; Chassis. Serial <b>Fail</b> sẽ tự mở RTV; serial <b>Pass</b> nhập kho available.</div>' },
    onSave: out => { applyQC(id, out.rows); },
  });
}
function applyQC(id, rows) {
  const k = Store.get("packagePo", id); if (!k) return;
  const map = {}; (rows || []).forEach(r => { map[r.serial] = { ports: r.ports, chassis: r.chassis }; });
  const failed = [];
  k.details.forEach(d => d.serials.forEach(s => {
    const r = map[s.serialNumberA]; if (!r) return;
    s.optionVisualInspection.statusPortsPOE = r.ports === "pass" ? true : r.ports === "fail" ? false : null;
    s.optionVisualInspection.statusChassis = r.chassis === "pass" ? true : r.chassis === "fail" ? false : null;
    if (r.ports === "fail" || r.chassis === "fail") failed.push({ sn: s.serialNumberA, model: d.productModelId });
  }));
  const totalSer = k.details.reduce((n, d) => n + d.serials.length, 0);
  k.statusDelivery = "Received"; if (!k.receivedDate) k.receivedDate = today;
  if (failed.length === 0) { k.qc = "pass"; k.activity.unshift({ ts: today + " 13:00", who: "QC", text: "QC passed (" + totalSer + " serial) — putaway", ok: true }); toast(k.packagePoNo + ": QC passed"); }
  else {
    k.qc = failed.length < totalSer ? "partial" : "fail";
    const po = Store.get("purchaseOrders", k.purchaseOrderId); const no = Store.nextCode("rtvCases", "IPS-RTV", "no"); k.rtvNo = no;
    Store.insert("rtvCases", { id: no, no, supplierId: po ? po.supplierId : null, supplierName: po ? po.supplierName : k.supplierName, trigger: "QC Fail", poNo: k.purchaseOrderId, model: failed[0].model, serials: failed.map(f => f.sn), reason: "QC fail on receipt (" + failed.length + " serial)", ra: "(pending)", step: 1, resolution: null, value: po && po.lines[0] ? po.lines[0].unitPrice : 0, date: today, timeline: [{ ts: today + " 13:05", text: "Auto-created from QC fail on " + k.packagePoNo, ok: true }] });
    k.activity.unshift({ ts: today + " 13:05", who: "QC", text: "QC: " + failed.length + "/" + totalSer + " fail → RTV " + no, ok: false });
    DB.activity.unshift({ ts: today + " 13:05", who: "QC", text: "QC fail on " + k.packagePoNo + " → RTV " + no, ok: false });
    toast(k.packagePoNo + ": " + failed.length + " failed → " + no); if (rtvPage) rtvPage.refresh();
  }
  closeModal(); pkgPage.refresh(); renderDashboard(); refreshPills(); openPkg(id);
}
function qcPass(id) { const k = Store.get("packagePo", id); k.qc = "pass"; k.statusDelivery = "Received"; k.receivedDate = today; k.details.forEach(d => d.serials.forEach(s => { if (s.optionVisualInspection.statusPortsPOE == null) s.optionVisualInspection.statusPortsPOE = true; if (s.optionVisualInspection.statusChassis == null) s.optionVisualInspection.statusChassis = true; })); k.activity.unshift({ ts: today + " 13:00", who: "QC", text: "QC passed — putaway to stock", ok: true }); pkgPage.refresh(); renderDashboard(); refreshPills(); openPkg(id); toast(k.packagePoNo + ": QC passed"); }
function qcFail(id) {
  const k = Store.get("packagePo", id); k.qc = "fail"; let failSn = "(serial)", model = k.details[0] ? k.details[0].productModelId : "";
  k.details.forEach(d => d.serials.forEach(s => { if (s.optionVisualInspection.statusChassis == null) s.optionVisualInspection.statusChassis = false; if (s.optionVisualInspection.statusChassis === false) { failSn = s.serialNumberA; model = d.productModelId; } }));
  const po = Store.get("purchaseOrders", k.purchaseOrderId); const no = Store.nextCode("rtvCases", "IPS-RTV", "no"); k.rtvNo = no;
  Store.insert("rtvCases", { id: no, no, supplierId: po ? po.supplierId : null, supplierName: po ? po.supplierName : k.supplierName, trigger: "QC Fail", poNo: k.purchaseOrderId, model, serials: [failSn], reason: "QC fail on receipt (chassis/ports)", ra: "(pending)", step: 1, resolution: null, value: po && po.lines[0] ? po.lines[0].unitPrice : 0, date: today, timeline: [{ ts: today + " 13:05", text: "Auto-created from QC fail on " + k.packagePoNo, ok: true }] });
  k.activity.unshift({ ts: today + " 13:05", who: "QC", text: "QC failed → RTV " + no, ok: false });
  DB.activity.unshift({ ts: today + " 13:05", who: "QC", text: "QC fail on " + k.packagePoNo + " → RTV " + no, ok: false });
  pkgPage.refresh(); if (rtvPage) rtvPage.refresh(); renderDashboard(); refreshPills(); toast("QC failed → " + no + " created"); navigate("rtv"); openRTV(no);
}
const COURIER_PREFIX = [["FE", "Fedex"], ["FX", "Fedex"], ["DH", "DHL"], ["JD", "DHL"], ["AP", "Auspost"], ["ST", "StarTrack"], ["TN", "TNT"], ["1Z", "UPS"], ["UP", "UPS"], ["US", "USPS"], ["AR", "Aramex"], ["SE", "Sendle"], ["CP", "CouriersPlease"]];
function detectCourier(tracking, fallback) {
  const t = String(tracking || "").toUpperCase().trim(); if (!t) return fallback;
  const hit = COURIER_PREFIX.find(p => t.startsWith(p[0]));
  return hit ? hit[1] : fallback;
}
const FILE_KIND_OPTS = [{ id: "image", label: "Image" }, { id: "label", label: "Label" }, { id: "box", label: "Box" }, { id: "attachment_file", label: "Attachment" }];
function pkgForm(id) {
  const ex = id ? Store.get("packagePo", id) : null;
  openForm({
    title: ex ? "Edit Package — " + ex.packagePoNo : "New Incoming Package", width: "full", saveLabel: ex ? "Save changes" : "Create package",
    tabs: [
      { label: "Details", fields: [
        { field: "supplierName", label: "Supplier / source", type: "partner", required: true, width: 6 },
        { field: "purchaseOrderId", label: "PO reference", type: "text", width: 6 },
        { field: "orgId", label: "Warehouse", type: "select", options: OPT.warehouse, width: 4, required: true },
        { field: "trackingNumber", label: "Tracking number", type: "text", width: 4, help: "Courier auto-detected from prefix on save (FE→Fedex, DH→DHL…)" },
        { field: "courier", label: "Courier", type: "select", defKey: "courier", width: 4 },
        { field: "type", label: "Type", type: "select", options: [{ id: "normal", label: "Normal goods" }, { id: "rma", label: "Customer Return (RMA)" }, { id: "rtv", label: "Supplier Return (RTV)" }], width: 4 },
        { field: "statusDelivery", label: "Delivery", type: "select", defKey: "deliveryStatus", width: 4, help: "Auto → Received when every line has serials & not a return" },
        { field: "receivedDate", label: "Received date", type: "date", width: 4 },
        { field: "isReturned", label: "Is a return", type: "checkbox", width: 4 },
        { field: "info", label: "Title / reference", type: "text", width: 6 },
        { field: "hashtags", label: "Hashtags (comma-sep)", type: "text", width: 6, placeholder: "#2AUS, #2US" },
        { field: "notes", label: "Note (package — required if not a return)", type: "textarea", rows: 2, width: 6 },
        { field: "notesOfBuyer", label: "Buyer note", type: "textarea", rows: 2, width: 6 },
      ] },
      { label: "List Products", fields: [
        { field: "details", label: "Products & serials", type: "lines", width: 12, lines: { addLabel: "Add product", columns: [
          { key: "productModelId", label: "Model", type: "product" }, { key: "condition", label: "Cond.", type: "select", defKey: "condition" },
          { key: "quantity", label: "Qty", type: "number", def: 1 }, { key: "serials", label: "Serials (comma-sep)", type: "text" },
        ] } },
      ] },
      { label: "Images & files", fields: [
        { field: "__fn", label: "", type: "html", width: 12 },
        { field: "files", label: "Attachments (image / label / box / doc)", type: "lines", width: 12, lines: { addLabel: "Add file", columns: [
          { key: "name", label: "File name", type: "text" }, { key: "kind", label: "Kind", type: "select", options: FILE_KIND_OPTS },
        ] } },
      ] },
    ],
    values: ex ? Object.assign({}, ex, {
      details: ex.details.map(d => ({ productModelId: d.productModelId, condition: d.condition, quantity: d.quantity, serials: d.serials.map(s => s.serialNumberA).join(", ") })),
      hashtags: (ex.hashtags || []).join(", "), notes: ex.notes || "", info: ex.info || "",
      files: (ex.listFiles || []).map(f => ({ name: f.name, kind: f.kind })), isReturned: !!ex.isReturned,
      __fn: '<div class="note">Demo: nhập tên file + loại để tạo thumbnail (không upload thật). Ảnh hiển thị dưới dạng placeholder offline.</div>',
    }) : { type: "normal", statusDelivery: "Incoming", orgId: DB.WH.AU, courier: "Auspost", receivedDate: "", notes: "", notesOfBuyer: "", info: "", hashtags: "", details: [{ productModelId: "", condition: "NIB", quantity: 1, serials: "" }], files: [], isReturned: false, __fn: '<div class="note">Demo: nhập tên file + loại để tạo thumbnail (không upload thật).</div>' },
    onSave: out => {
      const details = (out.details || []).filter(d => d.productModelId).map(d => ({ productModelId: d.productModelId, condition: d.condition, quantity: +d.quantity || 0, isRAM: false, ebayItemId: null, serials: String(d.serials || "").split(",").map(s => s.trim()).filter(Boolean).map(sn => ({ serialNumberA: sn, optionVisualInspection: { statusPortsPOE: null, statusChassis: null }, hasScanLog: false })) }));
      const totalQty = details.reduce((s, d) => s + d.quantity, 0);
      const isRet = out.isReturned ? 1 : 0;
      if (!isRet && !String(out.notes || "").trim()) { toast("Note is required (unless it's a return)"); return false; }
      const sup = supByName(out.supplierName);
      const courier = detectCourier(out.trackingNumber, out.courier);
      const hashtags = String(out.hashtags || "").split(",").map(s => s.trim()).filter(Boolean);
      const listFiles = (out.files || []).filter(f => f.name).map(f => ({ name: f.name, kind: f.kind || "attachment_file", type: f.kind === "label" ? "application/pdf" : f.kind === "attachment_file" ? "application/octet-stream" : "image/jpeg", isImage: f.kind !== "label" && f.kind !== "attachment_file", url: "" }));
      const allHaveSn = details.length > 0 && details.every(d => d.serials.length > 0);
      const statusDelivery = (!isRet && allHaveSn) ? "Received" : (out.statusDelivery || "Draft");
      const base = { supplierName: out.supplierName, supplierId: sup ? sup.id : null, seller: { name: out.supplierName }, purchaseOrderId: out.purchaseOrderId || "—", orgId: out.orgId, trackingNumber: out.trackingNumber || "—", courier, type: out.type, statusDelivery, receivedDate: statusDelivery === "Received" ? (out.receivedDate || today) : (out.receivedDate || null), notes: out.notes || "", notesOfBuyer: out.notesOfBuyer || "", info: out.info || "", hashtags, listFiles, filesCount: listFiles.length, isReturned: isRet, details, totalQty };
      if (ex) { Store.update("packagePo", id, base); toast(ex.packagePoNo + " updated"); }
      else { const no = Store.nextCode("packagePo", "IPS-PKG", "packagePoNo"); const rec = Object.assign({ id: no, packagePoNo: no, qc: "pending", statusPortsPOE: null, statusChassis: null, hasTestLog: false, infoEstReceivedAi: [], statusShipping: { status: statusDelivery === "Received" ? "Delivered" : "Incoming", estimatedDelivery: null, details: [] }, receivedBy: null, rtvNo: null, activity: [{ ts: today + " 09:00", who: "Warehouse", text: "Package created", ok: true }] }, base); Store.insert("packagePo", rec); toast("Package " + no + " created"); }
      pkgPage.refresh(); renderDashboard(); refreshPills();
    },
  });
}

/* ============================== RETURN TO VENDOR ===================== */
let rtvPage;
function buildRTV() {
  rtvPage = ListPage({
    mount: screenShell("rtv", "Return to Vendor", "Formal RTV case lifecycle — RA# request, vendor confirmation, credit or replacement"),
    collection: () => DB.rtvCases, searchFields: ["no", "supplierName", "poNo", "model"],
    defaultOrder: "date", defaultDir: "desc", pageSize: 10,
    filters: [
      { type: "search", wide: true, placeholder: "Search RTV / PO / serial…" },
      { field: "supplierName", label: "Supplier", type: "partner" },
      { field: "trigger", label: "Trigger", type: "select", defKey: "rtvTrigger" },
      { field: "resolution", label: "Resolution", type: "select", options: [{ id: "Credit", label: "Credit" }, { id: "Replacement", label: "Replacement" }] },
    ],
    advanced: [
      { field: "model", label: "Model", type: "text" },
      { field: "value", label: "Value range", type: "numrange" },
      { field: "date", label: "Created date range", type: "daterange" },
    ],
    columns: [
      { label: "RTV No", field: "no", render: r => '<span class="id">' + r.no + "</span>" },
      { label: "Supplier", field: "supplierName" },
      { label: "Trigger", field: "trigger", render: r => trigBadge(r.trigger) },
      { label: "Linked PO", field: "poNo" },
      { label: "Serial", sortable: false, render: r => '<span class="mono">' + esc(r.serials.join(", ")) + "</span>" },
      { label: "RA#", field: "ra", render: r => r.ra === "(pending)" ? '<span class="muted">pending</span>' : '<span class="mono">' + esc(r.ra) + "</span>" },
      { label: "Resolution", field: "resolution", render: r => r.resolution ? pill(r.resolution, "purple") : '<span class="muted">—</span>' },
      { label: "Status", field: "step", render: r => r.step >= 5 ? pill("Completed", "green") : pill((r.step + 1) + "/6 " + RTV_STEPS[r.step], "blue") },
    ],
    toolbar: [
      { label: "ℹ Analysis &amp; flow", cls: "btn btn-ghost", fn: () => window.open("docs/return-to-vendor.html", "_blank") },
      { label: "+ New RTV Case", cls: "btn btn-primary", fn: () => rtvForm() },
    ],
    actions: [
      { name: "edit", icon: "✎", title: "Edit", fn: id => rtvForm(id) },
      { name: "del", icon: "🗑", title: "Delete", cls: "del", fn: id => confirmDelete(Store.get("rtvCases", id).no, () => { Store.remove("rtvCases", id); rtvPage.refresh(); refreshPills(); toast("RTV deleted"); }) },
    ],
    onRow: r => openRTV(r.id),
  });
  rtvPage.mount();
}
function openRTV(id) {
  const r = Store.get("rtvCases", id); if (!r) return;
  const caseTab = '<div class="hl-row"><div class="mini-stat"><div class="l">Supplier</div><div class="v" style="font-size:.9rem">' + esc(r.supplierName) + '</div></div><div class="mini-stat"><div class="l">Trigger</div><div class="v" style="font-size:.9rem">' + esc(r.trigger) + '</div></div><div class="mini-stat"><div class="l">Linked PO</div><div class="v" style="font-size:.9rem">' + esc(r.poNo) + '</div></div><div class="mini-stat"><div class="l">Value</div><div class="v">' + money(r.value, "AUD") + "</div></div></div>" +
    '<div class="note">' + esc(r.reason) + "</div><div class=sec-t>Lifecycle</div><div class=stepper>" + RTV_STEPS.map((s, i) => '<div class="s ' + (i < r.step ? "done" : i === r.step ? "cur" : "") + '"><div class="n">' + (i + 1) + "</div>" + s + "</div>").join("") + "</div>" +
    (r.resolution ? '<div class="note ok">Vendor resolution: <b>' + esc(r.resolution) + "</b> — " + (r.resolution === "Credit" ? "AP Credit Memo offsets the next supplier bill." : "replacement received, QC'd & stocked-in with a new serial.") + "</div>" : "") +
    (r.trigger === "Customer RMA" ? '<div class="note warn">Triggered by a customer RMA — on completion the system resumes the RMA to ship the replacement to the customer.</div>' : "");
  const items = "<table class=tbl><thead><tr><th>Serial</th><th>Model</th></tr></thead><tbody>" + r.serials.map(s => "<tr><td class=mono>" + esc(s) + "</td><td>" + esc(r.model) + "</td></tr>").join("") + "</tbody></table>";
  const vendor = "<dl class=dl><dt>Supplier</dt><dd>" + esc(r.supplierName) + "</dd><dt>RA#</dt><dd>" + (r.ra === "(pending)" ? '<span class="muted">awaiting vendor</span>' : '<span class="mono">' + esc(r.ra) + "</span>") + "</dd><dt>Stage</dt><dd>" + RTV_STEPS[Math.min(r.step, 5)] + "</dd></dl><div class=note>Vendors respond via the Partner Portal (RTV branch): issue the RA# and pick Credit or Replacement.</div>";
  const resolution = r.resolution
    ? '<div class="note ok">Resolution: <b>' + esc(r.resolution) + "</b></div>" + (r.resolution === "Credit" ? '<p style="font-size:.85rem">AP Credit Memo cấn trừ hoá đơn NCC kỳ tới (giá trị ' + money(r.value, "AUD") + ").</p>" : '<p style="font-size:.85rem">NCC gửi hàng đổi → tạo kiện <b>Replacement inbound</b> vào Incoming &amp; QC → nhận &amp; QC → nhập kho serial mới.</p>') + (r.trigger === "Customer RMA" ? '<div class="note warn">Trigger là RMA của khách — khi hoàn tất sẽ <b>resume RMA</b> để ship hàng đổi cho khách.</div>' : "")
    : '<div class="note warn">Chọn hướng xử lý khi NCC xác nhận: Credit memo hoặc Replacement.</div>';
  const head = "<div><div class=muted style=font-size:.74rem>Return to Vendor • " + esc(r.trigger) + "</div><h2 style='margin:.1rem 0;font-size:1.1rem'>" + r.no + "</h2><div>" + (r.step >= 5 ? pill("Completed", "green") : pill("In progress", "blue")) + (r.resolution ? " " + pill(r.resolution, "purple") : "") + "</div></div>";
  let foot = '<button class="btn btn-ghost" onclick="closeDrawer()">Close</button>';
  if (r.step === 0) foot += '<button class="btn btn-primary" onclick="rtvAdvance(\'' + r.id + "',1,'RA# requested from vendor')\">Request RA# →</button>";
  else if (r.step === 1) foot += '<button class="btn btn-primary" onclick="rtvRA(\'' + r.id + '\')">Mark RA# received →</button>';
  else if (r.step === 2) foot = '<button class="btn btn-ghost" onclick="rtvResolve(\'' + r.id + "','Credit')\">Vendor: Credit memo</button><button class=\"btn btn-green\" onclick=\"rtvResolve('" + r.id + "','Replacement')\">Vendor: Replacement</button>";
  else if (r.step === 3) foot += '<button class="btn btn-primary" onclick="rtvAdvance(\'' + r.id + "',4,'Shipped to vendor (RTV_OUT)')\">Ship RTV_OUT →</button>";
  else if (r.step === 4) foot += '<button class="btn btn-green" onclick="rtvComplete(\'' + r.id + '\')">Resolve &amp; Complete ✓</button>';
  drawer(head, [
    { id: "c", label: "Case", html: caseTab },
    { id: "i", label: "Items", html: items },
    { id: "v", label: "Vendor &amp; RA#", html: vendor },
    { id: "r", label: "Resolution", html: resolution },
    { id: "act", label: "Activity", html: tl(r.timeline) },
  ], foot, "c");
}
function rtvAdvance(id, step, msg) { const r = Store.get("rtvCases", id); r.step = step; r.timeline.unshift({ ts: today + " 14:00", text: msg, ok: true }); rtvPage.refresh(); renderDashboard(); refreshPills(); openRTV(id); toast(r.no + ": " + msg); }
function rtvRA(id) { const r = Store.get("rtvCases", id); r.ra = "RA-" + (10000 + (parseInt(r.no.replace(/\D/g, ""), 10) % 89999)); r.step = 2; r.timeline.unshift({ ts: today + " 14:00", text: "RA# " + r.ra + " received", ok: true }); rtvPage.refresh(); openRTV(id); toast(r.no + ": RA# " + r.ra + " received"); }
function rtvResolve(id, res) { const r = Store.get("rtvCases", id); r.resolution = res; r.step = 3; r.timeline.unshift({ ts: today + " 14:00", text: "Vendor confirmed → " + res, ok: true }); rtvPage.refresh(); renderDashboard(); refreshPills(); openRTV(id); toast(r.no + ": vendor chose " + res); }
function rtvComplete(id) {
  const r = Store.get("rtvCases", id); if (!r) return; r.step = 5;
  if (r.resolution === "Replacement") {
    const no = Store.nextCode("packagePo", "IPS-PKG", "packagePoNo");
    Store.insert("packagePo", { id: no, packagePoNo: no, purchaseOrderId: r.poNo, supplierId: r.supplierId, supplierName: r.supplierName, orgId: DB.WH.AU, trackingNumber: "—", courier: "Vendor replacement", statusDelivery: "Incoming", receivedDate: null, receivedBy: null, totalQty: r.serials.length || 1, isReturned: 1, type: "rtv", qc: "pending", notesOfBuyer: "Replacement for " + r.no, filesCount: 0, rtvNo: r.no, details: [{ productModelId: r.model, condition: "REF", quantity: r.serials.length || 1, isRAM: false, serials: (r.serials.length ? r.serials : ["(new)"]).map(() => ({ serialNumberA: "(new on receipt)", optionVisualInspection: { statusPortsPOE: null, statusChassis: null }, hasScanLog: false })) }], activity: [{ ts: today + " 14:00", who: "System", text: "Replacement inbound from " + r.supplierName + " (RTV " + r.no + ")", ok: true }] });
    r.timeline.unshift({ ts: today + " 14:00", text: "Completed — replacement inbound " + no + " (QC pending)", ok: true });
    if (pkgPage) pkgPage.refresh();
    toast(r.no + ": completed → replacement " + no + " inbound");
  } else if (r.resolution === "Credit") {
    const cm = "CM-" + (10000 + (parseInt(r.no.replace(/\D/g, ""), 10) % 89999));
    r.timeline.unshift({ ts: today + " 14:00", text: "Completed — AP Credit Memo " + cm + " applied (" + money(r.value, "AUD") + ")", ok: true });
    toast(r.no + ": completed → credit memo " + cm);
  } else { r.timeline.unshift({ ts: today + " 14:00", text: "Case completed", ok: true }); toast(r.no + ": completed"); }
  if (r.trigger === "Customer RMA") r.timeline.unshift({ ts: today + " 14:05", text: "RMA resumed — ship replacement to customer", ok: true });
  DB.activity.unshift({ ts: today + " 14:00", who: "Buyer", text: "RTV " + r.no + " completed (" + (r.resolution || "—") + ")", ok: true });
  rtvPage.refresh(); renderDashboard(); refreshPills(); openRTV(id);
}
function rtvForm(id) {
  const ex = id ? Store.get("rtvCases", id) : null;
  openForm({
    title: ex ? "Edit RTV — " + ex.no : "New RTV Case", width: "full", saveLabel: ex ? "Save changes" : "Create RTV case",
    tabs: [
      { label: "Case", fields: [
        { field: "supplierName", label: "Supplier", type: "partner", required: true, width: 6 },
        { field: "trigger", label: "Trigger", type: "select", defKey: "rtvTrigger", width: 6 },
        { field: "poNo", label: "Linked PO", type: "text", width: 4 },
        { field: "model", label: "Model", type: "product", width: 4 },
        { field: "value", label: "Value (each)", type: "number", width: 4 },
        { field: "reason", label: "Reason", type: "textarea", rows: 3, required: true, width: 12 },
      ] },
      { label: "Items (serials)", fields: [
        { field: "__n", label: "", type: "html", width: 12 },
        { field: "serialRows", label: "Serials to return", type: "lines", width: 12, lines: { addLabel: "Add serial", columns: [
          { key: "sn", label: "Serial", type: "text" }, { key: "model", label: "Model", type: "product" }, { key: "condition", label: "Cond.", type: "select", defKey: "condition" },
        ] } },
      ] },
    ],
    values: ex
      ? Object.assign({}, ex, { __n: '<div class="note">Serial cần trả NCC.</div>', serialRows: (ex.serials || []).map(s => ({ sn: s, model: ex.model, condition: "REF" })) })
      : { trigger: "QC Fail", value: 0, model: "", __n: '<div class="note">Thêm serial cần trả. Gợi ý: serial gắn cờ #RTV / #DEFECTIVE trong kho.</div>', serialRows: [{ sn: "", model: "", condition: "REF" }] },
    onSave: out => {
      const serials = (out.serialRows || []).map(r => r.sn).filter(Boolean);
      const model = out.model || (out.serialRows && out.serialRows[0] && out.serialRows[0].model) || "";
      const sup = supByName(out.supplierName);
      const base = { supplierName: out.supplierName, supplierId: sup ? sup.id : null, trigger: out.trigger, poNo: out.poNo || "—", model, serials, reason: out.reason, value: +out.value || 0 };
      if (ex) { Store.update("rtvCases", id, base); toast(ex.no + " updated"); }
      else { const no = Store.nextCode("rtvCases", "IPS-RTV", "no"); Store.insert("rtvCases", Object.assign({ id: no, no, ra: "(pending)", step: 0, resolution: null, date: today, timeline: [{ ts: today + " 09:00", text: "Case created (" + out.trigger + ")", ok: true }] }, base)); toast("RTV " + no + " created"); }
      rtvPage.refresh(); renderDashboard(); refreshPills();
    },
  });
}

/* ============================== SUPPLIER PRICING ==================== */
let pricePage;
function buildPricing() {
  pricePage = ListPage({
    mount: screenShell("pricing", "Supplier Pricing", "Unified supplier offers + Disti feed — comparison, history, preferred supplier"),
    collection: () => DB.supplierPricing, searchFields: ["model", "wtbNo", "partner", "brand"],
    defaultOrder: "wtbNo", defaultDir: "desc", pageSize: 10,
    filters: [
      { type: "search", wide: true, placeholder: "Search model / WTB no / partner…" },
      { field: "partner", label: "Partner", type: "partner" },
      { field: "status", label: "Status", type: "select", options: [{ id: "Done", label: "Done" }, { id: "Draft", label: "Draft" }, { id: "Expired", label: "Expired" }] },
      { field: "condition", label: "Condition", type: "select", defKey: "condition" },
      { field: "preferred", label: "Preferred", type: "select", options: [{ id: "true", label: "Preferred only" }, { id: "false", label: "Not preferred" }] },
    ],
    advanced: [
      { field: "orgId", label: "Warehouse", type: "select", options: OPT.warehouse },
      { field: "leadTime", label: "Lead time", type: "select", defKey: "leadTime" },
      { field: "includeShipping", label: "Include shipping", type: "bool" },
      { field: "price", label: "Price range", type: "numrange" },
      { field: "requiredQty", label: "Required qty range", type: "numrange" },
      { field: "availableQty", label: "Available qty range", type: "numrange" },
      { field: "expectedDate", label: "Expected date range", type: "daterange" },
      { field: "dateReturn", label: "Return date range", type: "daterange" },
    ],
    columns: [
      { label: "Model", field: "model", render: r => (r.preferred ? '<span class="star">★</span> ' : "") + '<span class="id mono">' + r.model + "</span>" },
      { label: "WTB No", field: "wtbNo", render: r => '<span class="mono">' + r.wtbNo + "</span>" },
      { label: "WH", field: "orgId", render: r => whCode(r.orgId) },
      { label: "Expected", field: "expectedDate" },
      { label: "Status", field: "status", render: r => priceBadge(r.status) },
      { label: "Cond.", field: "condition" },
      { label: "Req", field: "requiredQty", className: "center" },
      { label: "Partner", field: "partner" },
      { label: "Avail", field: "availableQty", className: "center" },
      { label: "Price", field: "price", className: "right", render: r => money(r.price, r.currency) },
      { label: "Incl. ship", field: "includeShipping", render: r => r.includeShipping ? "Yes" : "No" },
      { label: "Lead", field: "leadTime", render: r => labelOf("leadTime", r.leadTime) },
      { label: "Return", field: "dateReturn" },
    ],
    toolbar: [
      { label: "ℹ Analysis &amp; flow", cls: "btn btn-ghost", fn: () => window.open("docs/supplier-pricing.html", "_blank") },
      { label: "+ Add Pricing", cls: "btn btn-primary", fn: () => priceForm() },
    ],
    actions: [
      { name: "edit", icon: "✎", title: "Edit", fn: id => priceForm(id) },
      { name: "del", icon: "🗑", title: "Delete", cls: "del", fn: id => confirmDelete(Store.get("supplierPricing", id).wtbNo, () => { Store.remove("supplierPricing", id); pricePage.refresh(); toast("Pricing deleted"); }) },
    ],
    onRow: r => openPricingModel(r.model),
  });
  pricePage.mount();
}
function openPricingModel(model) {
  const pm = (DB.pricingByModel || []).find(x => x.model === model);
  const desc = (pm && pm.desc) || prodName(model);
  const brand = (pm && pm.brand) || (DB.byCode[model] || {}).brand || "";
  // live offers built from the actual supplierPricing rows (incl. RFQ-synced)
  const offers = DB.supplierPricing.filter(r => r.model === model).map(r => ({ partner: r.partner, price: r.price, currency: r.currency, availQty: r.availableQty, reqQty: r.requiredQty, leadTime: r.leadTime, condition: r.condition, source: r.source, preferred: !!r.preferred, scorecard: (supByName(r.partner) || {}).scorecard || 4 }));
  const best = offers.length ? Math.min(...offers.map(o => o.price)) : 0;
  const worst = offers.length ? Math.max(...offers.map(o => o.price)) : 0;
  const cur0 = offers[0] ? offers[0].currency : "AUD";
  const summary = offers.length ? '<div class="hl-row"><div class="mini-stat"><div class="l">Suppliers</div><div class="v">' + offers.length + '</div></div><div class="mini-stat"><div class="l">Best price</div><div class="v">' + money(best, cur0) + '</div></div><div class="mini-stat"><div class="l">Max savings</div><div class="v" style="color:var(--green)">' + money(worst - best, cur0) + '</div></div><div class="mini-stat"><div class="l">Preferred</div><div class="v" style="font-size:.9rem">' + esc((offers.find(o => o.preferred) || {}).partner || "—") + "</div></div></div>" : "";
  const comparison = summary + (offers.length
    ? '<div class="note">So sánh báo giá thực tế (gồm cả RFQ từ PR). Giá tốt nhất tô xanh; ★ = NCC ưu tiên.</div><table class=tbl><thead><tr><th>Supplier</th><th class="right">Unit</th><th class="right">Save</th><th class="center">Avail/Req</th><th>Lead</th><th>Cond.</th><th>Source</th><th>Score</th><th></th></tr></thead><tbody>' +
      offers.map(o => '<tr class="' + (o.price === best ? "reco-row" : "") + '"><td>' + (o.preferred ? '<span class="star">★</span> ' : "") + esc(o.partner) + " " + (o.price === best ? pill("Best", "green") : "") + "</td><td class=right>" + money(o.price, o.currency) + "</td><td class='right muted'>" + (worst > o.price ? "−" + money(worst - o.price, o.currency) : "—") + "</td><td class=center>" + o.availQty + "/" + o.reqQty + "</td><td>" + labelOf("leadTime", o.leadTime) + "</td><td>" + esc(o.condition) + '</td><td><span class="tag">' + esc(o.source || "—") + "</span></td><td>" + stars(o.scorecard) + "</td><td>" + (o.preferred ? pill("Preferred", "purple") : '<button class="btn btn-light btn-sm" onclick="setPreferred(\'' + esc(model) + "','" + esc(o.partner) + "')\">Set preferred</button>") + "</td></tr>").join("") + "</tbody></table>"
    : '<div class="note warn">Chưa có báo giá cho model này.</div>');
  const disti = pm && pm.disti && pm.disti.length ? '<div class="note">Automated DistiPricing sync (12h); USD-converted.</div><table class=tbl><thead><tr><th>SKU</th><th>Source</th><th class="right">Price</th><th class="right">RRP</th><th class="right">USD</th><th class="center">Qty</th><th>Imported</th></tr></thead><tbody>' +
    pm.disti.map(d => "<tr><td class=mono>" + esc(d.sku) + "</td><td>" + esc(d.source) + "</td><td class=right>" + money(d.price, d.currency) + "</td><td class='right muted'>" + money(d.priceRrp, d.currency) + "</td><td class=right>" + money(d.priceUsd, "USD") + "</td><td class=center>" + d.qty + "</td><td class=sub>" + esc(d.importedAt) + "</td></tr>").join("") + "</tbody></table>" : '<div class="note">Chưa có dữ liệu Disti feed cho model này.</div>';
  const history = pm && pm.history && pm.history.length ? '<ul class="tl">' + pm.history.map((h, i) => '<li class="' + (i === 0 ? "ok" : "") + '"><div class="t">' + money(h.price, "AUD") + " — " + esc(h.partner) + " " + (i === 0 ? pill("Current", "green") : "") + '</div><div class="m">Effective ' + h.date + " • " + esc(h.by) + "</div></li>").join("") + "</ul>" : '<div class="note">Chưa có lịch sử giá.</div>';
  const head = "<div><div class=muted style=font-size:.74rem>Supplier Price Management • " + esc(brand) + "</div><h2 style='margin:.1rem 0;font-size:1.1rem' class=mono>" + esc(model) + "</h2><div class=muted>" + esc(desc) + "</div></div>";
  drawer(head, [
    { id: "c", label: "Comparison", html: comparison },
    { id: "d", label: "Disti Feed", html: disti },
    { id: "h", label: "Price History", html: history },
  ], '<button class="btn btn-ghost" onclick="closeDrawer()">Close</button>', "c");
}
function setPreferred(model, partner) {
  let n = 0; DB.supplierPricing.forEach(r => { if (r.model === model) { r.preferred = (r.partner === partner); n++; } });
  pricePage.refresh(); openPricingModel(model); toast(partner + " set as preferred for " + model);
}
function priceForm(id) {
  const ex = id ? Store.get("supplierPricing", id) : null;
  openForm({
    title: ex ? "Edit Pricing — " + ex.wtbNo : "Add Supplier Pricing", width: "full", saveLabel: ex ? "Save changes" : "Add pricing",
    fields: [
      { field: "partner", label: "Partner", type: "partner", required: true, width: 6 },
      { field: "model", label: "Product code", type: "product", required: true, width: 6 },
      { field: "condition", label: "Condition", type: "select", defKey: "condition", width: 3 },
      { field: "requiredQty", label: "Required qty", type: "number", width: 3 },
      { field: "availableQty", label: "Available qty", type: "number", width: 3 },
      { field: "price", label: "Price", type: "number", required: true, width: 3 },
      { field: "currency", label: "Currency", type: "currency", width: 3 },
      { field: "leadTime", label: "Lead time", type: "select", defKey: "leadTime", width: 3 },
      { field: "orgId", label: "Warehouse", type: "select", options: OPT.warehouse, width: 3 },
      { field: "status", label: "Status", type: "select", options: [{ id: "Draft", label: "Draft" }, { id: "Done", label: "Done" }, { id: "Expired", label: "Expired" }], width: 3 },
      { field: "source", label: "Source", type: "select", options: [{ id: "Manual", label: "Manual" }, { id: "RFQ", label: "RFQ" }, { id: "Disti feed", label: "Disti feed" }, { id: "UNEDA", label: "UNEDA" }, { id: "BrokerBin", label: "BrokerBin" }], width: 3 },
      { field: "includeShipping", label: "Include shipping", type: "checkbox", width: 3 },
      { field: "shippingFee", label: "Shipping fee", type: "number", width: 3 },
      { field: "expectedDate", label: "Expected date", type: "date", width: 3 },
      { field: "dateReturn", label: "Return date", type: "date", width: 3 },
    ],
    values: ex ? Object.assign({}, ex) : { condition: "NIB", currency: "AUD", leadTime: "2w", status: "Draft", source: "Manual", orgId: DB.WH.AU, requiredQty: 1, availableQty: 0, price: 0, shippingFee: 25, includeShipping: false, expectedDate: today },
    onSave: out => {
      const sup = supByName(out.partner);
      const base = { partner: out.partner, partnerId: sup ? sup.id : null, model: out.model, brand: (DB.byCode[out.model] || {}).brand || "", condition: out.condition, requiredQty: +out.requiredQty || 0, availableQty: +out.availableQty || 0, price: +out.price || 0, currency: out.currency, leadTime: out.leadTime, orgId: out.orgId, status: out.status, includeShipping: !!out.includeShipping, shippingFee: +out.shippingFee || 0, expectedDate: out.expectedDate, dateReturn: out.dateReturn || today, email: sup ? sup.email : "", source: out.source || "Manual", preferred: ex ? !!ex.preferred : false };
      if (ex) { Store.update("supplierPricing", id, base); toast(ex.wtbNo + " updated"); }
      else { const no = Store.nextCode("supplierPricing", "WTB-", "wtbNo"); Store.insert("supplierPricing", Object.assign({ id: no, wtbNo: no }, base)); toast("Pricing " + no + " added"); }
      pricePage.refresh();
    },
  });
}

/* ============================== NAV / INIT ========================== */
const TITLES = { dashboard: ["Purchase Dashboard", "Purchase / Dashboard"], pr: ["Purchase Requests", "Purchase / Requests"], po: ["Purchase Orders", "Purchase / Orders"], pkg: ["Incoming & QC", "Purchase / Incoming"], rtv: ["Return to Vendor", "Purchase / RTV"], pricing: ["Supplier Pricing", "Purchase / Pricing"] };
const built = {};
function buildPage(s) {
  if (built[s]) return; built[s] = true;
  if (s === "dashboard") renderDashboard();
  else if (s === "pr") buildPR(); else if (s === "po") buildPO(); else if (s === "pkg") buildPkg();
  else if (s === "rtv") buildRTV(); else if (s === "pricing") buildPricing();
}
function navigate(s) {
  buildPage(s);
  if (s === "dashboard") renderDashboard();
  $all('.nav a[data-screen]').forEach(a => a.classList.toggle("active", a.dataset.screen === s));
  $all("section.screen").forEach(sec => sec.classList.remove("active"));
  $("#screen-" + s).classList.add("active");
  $("#title").textContent = TITLES[s][0]; $("#crumb").textContent = TITLES[s][1];
  window.scrollTo(0, 0);
}
function refreshPills() {
  const openPO = DB.purchaseOrders.filter(p => !["received", "cancelled"].includes(p.status)).length;
  const toQC = DB.packagePo.filter(p => p.qc === "pending").length;
  const openRTV = DB.rtvCases.filter(r => r.step < 5).length;
  $("#pill-po").textContent = openPO || ""; $("#pill-pkg").textContent = toQC || ""; $("#pill-rtv").textContent = openRTV || "";
}

/* expose for inline handlers */
Object.assign(window, { navigate, openPR, prForm, submitPR, rejectPR, approvePR, openPO, poTo, poApprove, poReject, poResubmit, printPO, sendPOtoVendor, confirmASN, confirmDropShip, poForm, openReceiveModal, applyReceipt, setPoShipTo, setPoBillTo, recordBillModal, approveBill, flagBillException, openPkg, qcPass, qcFail, runQC, pkgForm, skipPkg, delPkg, addPkgHashtag, pkgTodo, openImg, openRTV, rtvAdvance, rtvRA, rtvResolve, rtvComplete, rtvForm, openPricingModel, setPreferred, priceForm, closeDrawer, closeModal });

function init() {
  buildDatalists();
  $all('.nav a[data-screen]').forEach(a => a.addEventListener("click", () => navigate(a.dataset.screen)));
  buildPage("dashboard"); navigate("dashboard"); refreshPills();
}
init();
