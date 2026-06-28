/* ============================================================================
   IPS ERP — Purchase Module Demo  |  core.js  (app framework, no libraries)
   Store + query engine + DataTable + forms + modal/drawer/offcanvas + ListPage
   Classic script (runs from file:// offline).
   ========================================================================== */
"use strict";

/* ----------------------------- tiny DOM utils --------------------------- */
function $(s, r) { return (r || document).querySelector(s); }
function $all(s, r) { return Array.from((r || document).querySelectorAll(s)); }
function elem(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }
function val(row, path) { return path.split(".").reduce((o, k) => (o == null ? undefined : o[k]), row); }
function debounce(fn, ms) { let t; return function () { const a = arguments, c = this; clearTimeout(t); t = setTimeout(() => fn.apply(c, a), ms || 220); }; }

/* ----------------------------- formatting ------------------------------- */
function money(n, cur) { const sym = cur === "USD" ? "US$" : cur === "AUD" ? "A$" : cur === "EUR" ? "€" : cur === "GBP" ? "£" : cur ? cur + " " : "$"; return sym + Number(n || 0).toLocaleString("en-AU", { maximumFractionDigits: 0 }); }
function fmtDate(d) { return d ? d : "—"; }
function stars(n) { const f = Math.round(n || 0); return '<span class="star">' + "★".repeat(f) + "☆".repeat(5 - f) + "</span> <span class=muted>" + Number(n || 0).toFixed(1) + "</span>"; }

/* lookups against DB */
function supName(id) { const s = (window.DB.suppliers).find(x => x.id === id); return s ? s.name : id || "—"; }
function supByName(n) { return window.DB.suppliers.find(x => x.name === n); }
function whCode(id) { const w = window.DB.warehouses.find(x => x.id === id); return w ? w.code : id || "—"; }
function whByCode(c) { return window.DB.warehouses.find(x => x.code === c); }
function prodName(code) { const p = window.DB.byCode[code]; return p ? p.name : code; }

/* badges */
function pill(text, color) { return '<span class="bdg b-' + (color || "grey") + '">' + esc(text) + "</span>"; }
function chip(text, cls) { return '<span class="chip ' + (cls || "c-manual") + '">' + esc(text) + "</span>"; }
function qcChip(v) { const m = { pass: ["qc-pass", "Pass"], fail: ["qc-fail", "Fail"], pending: ["qc-pending", "Pending"], partial: ["qc-partial", "Partial"], na: ["qc-na", "N/A"] }; const x = m[v] || ["qc-na", v]; return '<span class="qcchip ' + x[0] + '">' + esc(x[1]) + "</span>"; }
function inspChip(v) { return v === true ? '<span class="qcchip qc-pass">Pass</span>' : v === false ? '<span class="qcchip qc-fail">Fail</span>' : '<span class="qcchip qc-pending">Pending</span>'; }
function hashChips(arr) { return (arr || []).map(h => { const v = /AUS/i.test(h) ? " h-aus" : /US$/i.test(h) ? " h-us" : /RMA/i.test(h) ? " h-rma" : /RTV/i.test(h) ? " h-rtv" : ""; return '<span class="hash' + v + '">' + esc(h) + "</span>"; }).join(""); }
function labelOf(defKey, id) { const o = (window.DEF[defKey] || []).find(x => x.id === id); return o ? o.label : id; }

/* ----------------------------- Store ------------------------------------ */
const Store = {
  list(c) { return window.DB[c] || []; },
  get(c, id) { return this.list(c).find(r => r.id === id); },
  insert(c, rec) { this.list(c).unshift(rec); return rec; },
  update(c, id, patch) { const r = this.get(c, id); if (r) Object.assign(r, patch); return r; },
  remove(c, id) { const a = this.list(c); const i = a.findIndex(r => r.id === id); if (i >= 0) a.splice(i, 1); return i >= 0; },
  nextCode(c, prefix, field) {
    const nums = this.list(c).map(r => parseInt((String(r[field || "code"]).match(new RegExp(prefix.replace(/[-]/g, "\\-") + "(\\d+)")) || [])[1] || 0, 10));
    return prefix + String(Math.max(0, ...nums) + 1).padStart(7, "0");
  },
};

/* ----------------------------- query engine ----------------------------- */
/* opts: { where:{field:{op,v|from|to}}, search, searchFields, order, dir, page, limit } */
function runQuery(arr, opts) {
  opts = opts || {};
  let rows = arr.slice();
  const where = opts.where || {};
  Object.keys(where).forEach(field => {
    const c = where[field]; if (!c) return;
    const op = c.op;
    if (op === "eq") { if (c.v === "" || c.v == null) return; rows = rows.filter(r => String(val(r, field)) === String(c.v)); }
    else if (op === "in") { if (!c.v || !c.v.length) return; rows = rows.filter(r => { const rv = val(r, field); return Array.isArray(rv) ? rv.some(x => c.v.includes(x)) : c.v.includes(rv); }); }
    else if (op === "contains") { if (!c.v) return; const q = String(c.v).toLowerCase(); rows = rows.filter(r => String(val(r, field) == null ? "" : val(r, field)).toLowerCase().includes(q)); }
    else if (op === "dateEq") { if (!c.v) return; rows = rows.filter(r => (val(r, field) || "").slice(0, 10) === c.v); }
    else if (op === "range") {
      if (c.from != null && c.from !== "") rows = rows.filter(r => { const v = val(r, field); return v != null && +v >= +c.from || (isNaN(+c.from) && String(v) >= String(c.from)); });
      if (c.to != null && c.to !== "") rows = rows.filter(r => { const v = val(r, field); return v != null && +v <= +c.to || (isNaN(+c.to) && String(v) <= String(c.to)); });
    }
    else if (op === "daterange") {
      if (c.from) rows = rows.filter(r => (val(r, field) || "") >= c.from);
      if (c.to) rows = rows.filter(r => (val(r, field) || "") <= c.to);
    }
    else if (op === "has") { if (!c.v) return; rows = rows.filter(r => (val(r, field) || []).indexOf(c.v) >= 0); }
  });
  if (opts.search && opts.searchFields) {
    const q = String(opts.search).toLowerCase();
    rows = rows.filter(r => opts.searchFields.some(f => String(val(r, f) == null ? "" : (Array.isArray(val(r, f)) ? val(r, f).join(" ") : val(r, f))).toLowerCase().includes(q)));
  }
  const total = rows.length;
  if (opts.order) {
    const dir = opts.dir === "asc" ? 1 : -1;
    rows.sort((a, b) => { let x = val(a, opts.order), y = val(b, opts.order); if (x == null) x = ""; if (y == null) y = ""; if (typeof x === "number" && typeof y === "number") return (x - y) * dir; return String(x).localeCompare(String(y)) * dir; });
  }
  const page = opts.page || 1, limit = opts.limit || 25;
  return { rows: rows.slice((page - 1) * limit, page * limit), total, page, limit };
}

/* ----------------------------- DataTable -------------------------------- */
/* cfg: { columns:[{key,label,sortable,field,render,className,width}], result, state, onSort, onPage,
         selectable, selected:Set, onToggle, onToggleAll, actions:[{icon,title,cls,fn}], onRow } */
function renderTable(mount, cfg) {
  const { columns, result } = cfg;
  const { rows, total, page, limit } = result;
  const start = total ? (page - 1) * limit + 1 : 0, end = Math.min(page * limit, total), pages = Math.max(1, Math.ceil(total / limit));
  let h = '<div class="tbl-wrap"><table class="tbl"><thead><tr>';
  if (cfg.selectable) h += '<th style="width:34px"><input type="checkbox" data-all ' + (rows.length && rows.every(r => cfg.selected.has(r.id)) ? "checked" : "") + "></th>";
  columns.forEach(c => {
    const sortable = c.sortable !== false && (c.field || c.key);
    const active = cfg.state && cfg.state.order === (c.field || c.key);
    const arrow = active ? (cfg.state.dir === "asc" ? " ▲" : " ▼") : "";
    h += "<th " + (c.width ? 'style="width:' + c.width + '"' : "") + (sortable ? ' class="srt" data-sort="' + (c.field || c.key) + '"' : "") + ">" + esc(c.label) + arrow + "</th>";
  });
  if (cfg.actions) h += "<th>Action</th>";
  h += "</tr></thead><tbody>";
  if (!rows.length) h += '<tr><td colspan="' + (columns.length + (cfg.selectable ? 1 : 0) + (cfg.actions ? 1 : 0)) + '" class="empty">No records match the current filters.</td></tr>';
  rows.forEach(r => {
    h += '<tr data-id="' + esc(r.id) + '"' + (cfg.onRow ? ' class="clk"' : "") + ">";
    if (cfg.selectable) h += '<td><input type="checkbox" data-row="' + esc(r.id) + '" ' + (cfg.selected.has(r.id) ? "checked" : "") + "></td>";
    columns.forEach(c => { h += '<td class="' + (c.className || "") + '">' + (c.render ? c.render(r) : esc(val(r, c.field || c.key))) + "</td>"; });
    if (cfg.actions) { h += '<td class="actions">' + cfg.actions.map(a => '<button class="iconbtn ' + (a.cls || "") + '" data-act="' + a.name + '" title="' + esc(a.title) + '">' + a.icon + "</button>").join("") + "</td>"; }
    h += "</tr>";
  });
  h += "</tbody></table></div>";
  h += '<div class="tbl-foot"><span class="muted">Showing ' + start + "–" + end + " of " + total + "</span>" +
    '<span class="spacer"></span>' +
    '<label class="muted" style="font-size:.78rem">Rows: <select data-limit>' + [10, 25, 50].map(n => '<option ' + (n === limit ? "selected" : "") + ">" + n + "</option>").join("") + "</select></label>" +
    '<button class="btn btn-light btn-sm" data-pg="prev" ' + (page <= 1 ? "disabled" : "") + ">‹ Prev</button>" +
    '<span class="muted" style="font-size:.78rem">Page ' + page + " / " + pages + "</span>" +
    '<button class="btn btn-light btn-sm" data-pg="next" ' + (page >= pages ? "disabled" : "") + ">Next ›</button></div>";
  mount.innerHTML = h;

  $all("th.srt", mount).forEach(th => th.addEventListener("click", () => cfg.onSort(th.dataset.sort)));
  if (cfg.selectable) {
    const all = $("[data-all]", mount); if (all) all.addEventListener("change", () => cfg.onToggleAll(all.checked, rows));
    $all("[data-row]", mount).forEach(cb => cb.addEventListener("change", () => cfg.onToggle(cb.dataset.row, cb.checked)));
  }
  if (cfg.onRow) $all("tbody tr[data-id]", mount).forEach(tr => tr.addEventListener("dblclick", () => cfg.onRow(Store_rowById(cfg, tr.dataset.id))));
  if (cfg.actions) $all("[data-act]", mount).forEach(b => b.addEventListener("click", e => {
    e.stopPropagation(); const id = b.closest("tr").dataset.id; const a = cfg.actions.find(x => x.name === b.dataset.act); a.fn(id);
  }));
  $("[data-limit]", mount).addEventListener("change", e => cfg.onPage("limit", +e.target.value));
  const pv = $('[data-pg="prev"]', mount), nx = $('[data-pg="next"]', mount);
  if (pv) pv.addEventListener("click", () => cfg.onPage("page", page - 1));
  if (nx) nx.addEventListener("click", () => cfg.onPage("page", page + 1));
}
function Store_rowById(cfg, id) { return (cfg.allRows || []).find(r => r.id === id) || { id }; }

/* ----------------------------- filter controls -------------------------- */
/* f: {field,label,type,options,placeholder,defKey}  scope: where-object; onChange() */
function optList(f) { return f.options || (f.defKey ? window.DEF[f.defKey] : []) || []; }
function makeControl(f, scope, onChange) {
  const wrap = elem("div", "fctl" + (f.wide ? " wide" : ""));
  if (f.label) wrap.appendChild(elem("label", "fctl-l", esc(f.label)));
  const fire = debounce(onChange, 200);

  if (f.type === "search") {
    const i = elem("input", "filter"); i.placeholder = f.placeholder || "Search…";
    i.value = (scope.__search || "");
    i.addEventListener("input", () => { scope.__search = i.value; fire(); });
    wrap.appendChild(i);
  } else if (f.type === "text") {
    const i = elem("input", "filter"); i.placeholder = f.placeholder || "";
    i.addEventListener("input", () => { scope[f.field] = { op: "contains", v: i.value }; fire(); });
    wrap.appendChild(i);
  } else if (f.type === "select") {
    const s = elem("select", "filter");
    s.innerHTML = '<option value="">All</option>' + optList(f).map(o => '<option value="' + esc(o.id) + '">' + esc(o.label) + "</option>").join("");
    s.addEventListener("change", () => { scope[f.field] = { op: "eq", v: s.value }; onChange(); });
    wrap.appendChild(s);
  } else if (f.type === "bool") {
    const s = elem("select", "filter");
    s.innerHTML = '<option value="">All</option><option value="1">Yes</option><option value="0">No</option>';
    s.addEventListener("change", () => { scope[f.field] = { op: "eq", v: s.value }; onChange(); });
    wrap.appendChild(s);
  } else if (f.type === "multiselect") {
    const box = elem("div", "chips");
    const cur = (scope[f.field] && scope[f.field].v) || f.default || [];
    optList(f).forEach(o => {
      const c = elem("span", "chip-opt" + (cur.includes(o.id) ? " on" : ""), esc(o.label));
      c.addEventListener("click", () => {
        let arr = (scope[f.field] && scope[f.field].v) ? scope[f.field].v.slice() : (f.default ? f.default.slice() : []);
        const ix = arr.indexOf(o.id); if (ix >= 0) arr.splice(ix, 1); else arr.push(o.id);
        scope[f.field] = { op: "in", v: arr }; c.classList.toggle("on"); onChange();
      });
      box.appendChild(c);
    });
    if (f.default && !scope[f.field]) scope[f.field] = { op: "in", v: f.default.slice() };
    wrap.appendChild(box);
  } else if (f.type === "date") {
    const i = elem("input", "filter"); i.type = "date";
    i.addEventListener("change", () => { scope[f.field] = { op: "dateEq", v: i.value }; onChange(); });
    wrap.appendChild(i);
  } else if (f.type === "daterange") {
    const a = elem("input", "filter sm"); a.type = "date"; const b = elem("input", "filter sm"); b.type = "date";
    const upd = () => { scope[f.field] = { op: "daterange", from: a.value, to: b.value }; onChange(); };
    a.addEventListener("change", upd); b.addEventListener("change", upd);
    const row = elem("div", "rngrow"); row.appendChild(a); row.appendChild(elem("span", "muted", "→")); row.appendChild(b); wrap.appendChild(row);
  } else if (f.type === "numrange") {
    const a = elem("input", "filter sm"); a.type = "number"; a.placeholder = "min"; const b = elem("input", "filter sm"); b.type = "number"; b.placeholder = "max";
    const upd = () => { scope[f.field] = { op: "range", from: a.value, to: b.value }; fire(); };
    a.addEventListener("input", upd); b.addEventListener("input", upd);
    const row = elem("div", "rngrow"); row.appendChild(a); row.appendChild(elem("span", "muted", "→")); row.appendChild(b); wrap.appendChild(row);
  } else if (f.type === "partner") {
    const i = elem("input", "filter"); i.placeholder = "Supplier…"; i.setAttribute("list", "dl-suppliers");
    i.addEventListener("input", () => { scope[f.field] = { op: "contains", v: i.value }; fire(); });
    wrap.appendChild(i);
  }
  return wrap;
}

/* ----------------------------- ListPage --------------------------------- */
function ListPage(cfg) {
  const state = { search: "", where: {}, order: cfg.defaultOrder, dir: cfg.defaultDir || "desc", page: 1, limit: cfg.pageSize || 25, selected: new Set() };
  // seed multi-select defaults
  (cfg.filters || []).concat(cfg.advanced || []).forEach(f => { if (f.type === "multiselect" && f.default) state.where[f.field] = { op: "in", v: f.default.slice() }; });
  let tableEl;

  function effectiveWhere() { const w = Object.assign({}, state.where); if (cfg.defaultWhere) Object.assign(w, cfg.defaultWhere); delete w.__search; return w; }
  function getResult() {
    const r = runQuery(cfg.collection(), { where: effectiveWhere(), search: state.search, searchFields: cfg.searchFields, order: state.order, dir: state.dir, page: state.page, limit: state.limit });
    return r;
  }
  function refresh() {
    const result = getResult();
    renderTable(tableEl, {
      columns: cfg.columns, result, state, allRows: cfg.collection(),
      selectable: cfg.selectable, selected: state.selected,
      onSort: f => { if (state.order === f) state.dir = state.dir === "asc" ? "desc" : "asc"; else { state.order = f; state.dir = "asc"; } refresh(); },
      onPage: (k, v) => { if (k === "limit") { state.limit = v; state.page = 1; } else state.page = v; refresh(); },
      onToggle: (id, on) => { on ? state.selected.add(id) : state.selected.delete(id); if (cfg.onSelectionChange) cfg.onSelectionChange(state); },
      onToggleAll: (on, rows) => { rows.forEach(r => on ? state.selected.add(r.id) : state.selected.delete(r.id)); refresh(); if (cfg.onSelectionChange) cfg.onSelectionChange(state); },
      actions: cfg.actions, onRow: cfg.onRow,
    });
  }
  function applyChange() { state.page = 1; refresh(); }

  function mount() {
    const c = $(cfg.mount); c.innerHTML = "";
    // toolbar row
    const bar = elem("div", "toolbar");
    const search = (cfg.filters || []).find(f => f.type === "search");
    (cfg.filters || []).forEach(f => bar.appendChild(makeControl(f, f.type === "search" ? { get __search() { return state.search; }, set __search(v) { state.search = v; } } : state.where, applyChange)));
    const spacer = elem("span", "spacer"); bar.appendChild(spacer);
    if (cfg.advanced && cfg.advanced.length) {
      const fb = elem("button", "btn btn-ghost", '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" style="vertical-align:-2px"><path d="M3 5h18M6 12h12M10 19h4"/></svg> Filters');
      fb.addEventListener("click", () => openAdvanced()); bar.appendChild(fb);
    }
    (cfg.toolbar || []).forEach(t => { const b = elem("button", t.cls || "btn btn-primary", t.label); b.addEventListener("click", t.fn); bar.appendChild(b); });
    c.appendChild(bar);
    const card = elem("div", "card"); const body = elem("div", "card-b nopad"); tableEl = elem("div"); body.appendChild(tableEl); card.appendChild(body); c.appendChild(card);
    refresh();
  }
  function openAdvanced() {
    const body = elem("div", "adv-grid");
    cfg.advanced.forEach(f => body.appendChild(makeControl(f, state.where, applyChange)));
    const foot = elem("div");
    const clear = elem("button", "btn btn-ghost", "Clear all");
    clear.addEventListener("click", () => { state.where = {}; closeOffcanvas(); mount(); });
    const apply = elem("button", "btn btn-primary", "Apply"); apply.addEventListener("click", () => { closeOffcanvas(); applyChange(); });
    foot.appendChild(clear); foot.appendChild(apply);
    openOffcanvas("Advanced filters", body, foot);
  }
  return { mount, refresh, state, getResult };
}

/* ----------------------------- forms ------------------------------------ */
/* field: {field,label,type,options,defKey,required,width,readonly,placeholder,min,max,help,lines}
   lines: {columns:[{key,label,type,options,defKey,width,readonly,calc}], addLabel} */
function fieldControl(f, value) {
  const w = elem("div", "fld"); w.style.gridColumn = "span " + (f.width || 6);
  if (f.type !== "checkbox" && f.label) w.appendChild(elem("label", "fld-l", esc(f.label) + (f.required ? ' <span class="req">*</span>' : "")));
  let read = () => undefined;
  if (f.type === "lines") { const lg = lineGrid(f, value || []); w.appendChild(lg.el); read = lg.read; }
  else if (f.type === "textarea") { const i = elem("textarea", "inp"); i.rows = f.rows || 3; i.value = value || ""; if (f.readonly) i.disabled = true; i.dataset.f = f.field; w.appendChild(i); read = () => i.value; }
  else if (f.type === "select" || f.type === "currency") {
    const i = elem("select", "inp"); const opts = f.type === "currency" ? window.DEF.currency : optList(f);
    i.innerHTML = (f.allowEmpty ? '<option value="">—</option>' : "") + opts.map(o => '<option value="' + esc(o.id) + '">' + esc(o.label) + "</option>").join("");
    i.value = value != null ? value : (opts[0] && opts[0].id); w.appendChild(i); read = () => i.value;
  } else if (f.type === "multiselect") {
    const box = elem("div", "chips"); const cur = value || [];
    optList(f).forEach(o => { const c = elem("span", "chip-opt" + (cur.includes(o.id) ? " on" : ""), esc(o.label)); c.addEventListener("click", () => c.classList.toggle("on")); c.dataset.v = o.id; box.appendChild(c); });
    w.appendChild(box); read = () => $all(".chip-opt.on", box).map(c => c.dataset.v);
  } else if (f.type === "checkbox") {
    const lab = elem("label", "chk"); const i = elem("input"); i.type = "checkbox"; i.checked = !!value; lab.appendChild(i); lab.appendChild(document.createTextNode(" " + (f.label || ""))); w.appendChild(lab); read = () => i.checked;
  } else if (f.type === "partner" || f.type === "product") {
    const i = elem("input", "inp"); i.value = value || ""; i.setAttribute("list", f.type === "partner" ? "dl-suppliers" : "dl-products"); i.placeholder = f.placeholder || ""; if (f.readonly) i.disabled = true; w.appendChild(i); read = () => i.value;
  } else if (f.type === "static") { w.appendChild(elem("div", "inp static", esc(value || ""))); read = () => value; }
  else if (f.type === "html") { const d = elem("div"); d.innerHTML = value || ""; w.appendChild(d); read = () => value; }
  else { const i = elem("input", "inp"); i.type = f.type === "number" ? "number" : f.type === "date" ? "date" : "text"; if (f.min != null) i.min = f.min; if (f.max != null) i.max = f.max; i.value = value != null ? value : ""; if (f.readonly) i.disabled = true; i.placeholder = f.placeholder || ""; w.appendChild(i); read = () => f.type === "number" ? (i.value === "" ? null : +i.value) : i.value; }
  if (f.help) w.appendChild(elem("div", "fld-help muted", esc(f.help)));
  w._read = read; w._field = f;
  return w;
}
function lineGrid(f, initial) {
  const cols = f.lines.columns; let rows = (initial && initial.length ? initial.map(r => Object.assign({}, r)) : []);
  const el = elem("div", "linegrid");
  function recalc() { rows.forEach(r => cols.forEach(c => { if (c.calc) r[c.key] = c.calc(r); })); }
  function render() {
    recalc();
    let h = '<table class="tbl mini"><thead><tr>' + cols.map(c => "<th>" + esc(c.label) + "</th>").join("") + "<th></th></tr></thead><tbody>";
    rows.forEach((r, i) => {
      h += "<tr>" + cols.map(c => {
        const v = r[c.key] == null ? "" : r[c.key];
        if (c.readonly || c.calc) return '<td class="lg-ro">' + esc(v) + "</td>";
        if (c.type === "select") return "<td><select data-i=" + i + " data-k=" + c.key + ">" + (window.DEF[c.defKey] || c.options || []).map(o => '<option value="' + esc(o.id) + '"' + (o.id === v ? " selected" : "") + ">" + esc(o.label) + "</option>").join("") + "</select></td>";
        if (c.type === "product") return '<td><input list="dl-products" data-i=' + i + " data-k=" + c.key + ' value="' + esc(v) + '"></td>';
        if (c.type === "partner") return '<td><input list="dl-suppliers" data-i=' + i + " data-k=" + c.key + ' value="' + esc(v) + '"></td>';
        if (c.type === "check") return '<td style="text-align:center"><input type="checkbox" data-i=' + i + " data-k=" + c.key + (v ? " checked" : "") + "></td>";
        return "<td><input data-i=" + i + " data-k=" + c.key + ' type="' + (c.type === "number" ? "number" : "text") + '" value="' + esc(v) + '"></td>';
      }).join("") + '<td><button class="iconbtn del" data-del=' + i + ' title="Remove">✕</button></td></tr>';
    });
    h += "</tbody></table>" + (f.lines.noAdd ? "" : "<button class=\"btn btn-light btn-sm\" data-add>+ " + esc(f.lines.addLabel || "Add row") + "</button>");
    el.innerHTML = h;
    $all("input[data-i],select[data-i]", el).forEach(inp => { const upd = () => { const i = +inp.dataset.i, k = inp.dataset.k; rows[i][k] = inp.type === "checkbox" ? inp.checked : inp.type === "number" ? (inp.value === "" ? null : +inp.value) : inp.value; if (cols.some(c => c.calc)) render(); }; inp.addEventListener("input", upd); if (inp.type === "checkbox") inp.addEventListener("change", upd); });
    $all("[data-del]", el).forEach(b => b.addEventListener("click", () => { rows.splice(+b.dataset.del, 1); render(); }));
    var addBtn = $("[data-add]", el); if (addBtn) addBtn.addEventListener("click", () => { const nr = {}; cols.forEach(c => nr[c.key] = c.def != null ? c.def : (c.type === "number" ? 0 : c.type === "check" ? false : "")); rows.push(nr); render(); });
  }
  render();
  return { el, read: () => { recalc(); return rows.slice(); } };
}

/* openForm({title,width,saveLabel,fields|tabs,values,onSave}) */
function openForm(cfg) {
  const values = cfg.values || {};
  const fieldEls = {};
  let bodyHtml;
  const container = elem("div");
  function buildFields(fields, mountTo) { const grid = elem("div", "form-grid"); fields.forEach(f => { const fe = fieldControl(f, values[f.field]); if (f.field) fieldEls[f.field] = fe; grid.appendChild(fe); }); mountTo.appendChild(grid); }

  if (cfg.tabs) {
    const tabsBar = elem("div", "ftabs"); const panes = elem("div");
    cfg.tabs.forEach((t, i) => {
      const b = elem("button", "ftab" + (i === 0 ? " on" : ""), esc(t.label)); b.dataset.t = i; tabsBar.appendChild(b);
      const pane = elem("div", "fpane" + (i === 0 ? " on" : "")); pane.dataset.p = i; buildFields(t.fields, pane); panes.appendChild(pane);
    });
    tabsBar.addEventListener("click", e => { const b = e.target.closest(".ftab"); if (!b) return; $all(".ftab", tabsBar).forEach(x => x.classList.toggle("on", x === b)); $all(".fpane", panes).forEach(p => p.classList.toggle("on", p.dataset.p === b.dataset.t)); });
    container.appendChild(tabsBar); container.appendChild(panes);
  } else { buildFields(cfg.fields, container); }

  const foot = elem("div");
  const cancel = elem("button", "btn btn-ghost", "Cancel"); cancel.addEventListener("click", closeModal);
  const save = elem("button", "btn btn-primary", cfg.saveLabel || "Save");
  save.addEventListener("click", () => {
    const out = {}; let bad = null;
    Object.keys(fieldEls).forEach(k => { const fe = fieldEls[k]; out[k] = fe._read(); if (fe._field.required && (out[k] == null || out[k] === "" || (Array.isArray(out[k]) && !out[k].length))) { bad = fe; fe.classList.add("err"); } else fe.classList.remove("err"); });
    if (bad) { toast("Please fill required fields"); return; }
    const r = cfg.onSave(out); if (r !== false) closeModal();
  });
  foot.appendChild(cancel); foot.appendChild(save);
  modal(cfg.title, container, foot, cfg.width || "lg");
}

/* ----------------------------- modal / drawer / offcanvas / toast ------- */
function modal(title, bodyEl, footEl, width) {
  closeModal();
  const back = elem("div", "m-back show");
  const m = elem("div", "m-box " + (width || "lg"));
  const h = elem("div", "m-h"); h.innerHTML = "<h3>" + esc(title) + "</h3>"; const x = elem("button", "m-x", "×"); x.addEventListener("click", closeModal); h.appendChild(x);
  const b = elem("div", "m-b"); if (typeof bodyEl === "string") b.innerHTML = bodyEl; else b.appendChild(bodyEl);
  m.appendChild(h); m.appendChild(b);
  if (footEl) { const f = elem("div", "m-f"); f.appendChild(footEl); m.appendChild(f); }
  back.appendChild(m); back.addEventListener("click", e => { if (e.target === back) closeModal(); });
  document.body.appendChild(back); back.id = "modalHost";
}
function closeModal() { const m = $("#modalHost"); if (m) m.remove(); }

function drawer(title, tabs, footHtml, activeId) {
  const host = $("#drawer-host");
  host.innerHTML = '<div class="backdrop show" id="dwback"></div><aside class="drawer show"><div class="d-h"><div>' + title + '</div><button class="x" id="dwx">×</button></div>' +
    '<div class="tabs">' + tabs.map(t => '<button data-tab="' + t.id + '">' + t.label + "</button>").join("") + "</div>" +
    '<div class="d-b">' + tabs.map(t => '<div class="tabpane" data-pane="' + t.id + '">' + t.html + "</div>").join("") + "</div>" +
    '<div class="d-f">' + (footHtml || "") + "</div></aside>";
  $("#dwx").addEventListener("click", closeDrawer); $("#dwback").addEventListener("click", closeDrawer);
  $all("#drawer-host .tabs button").forEach(b => b.addEventListener("click", () => switchTab(b.dataset.tab)));
  switchTab(activeId || tabs[0].id);
}
function switchTab(id) { $all("#drawer-host .tabs button").forEach(b => b.classList.toggle("on", b.dataset.tab === id)); $all("#drawer-host .tabpane").forEach(p => p.classList.toggle("on", p.dataset.pane === id)); }
function closeDrawer() { const h = $("#drawer-host"); if (h) h.innerHTML = ""; }

function openOffcanvas(title, bodyEl, footEl) {
  const host = $("#oc-host");
  host.innerHTML = '<div class="backdrop show" id="ocback"></div><aside class="offcanvas show"><div class="oc-h"><h3>' + esc(title) + '</h3><button class="x" id="ocx">×</button></div><div class="oc-b"></div><div class="oc-f"></div></aside>';
  $(".oc-b", host).appendChild(bodyEl); if (footEl) $(".oc-f", host).appendChild(footEl);
  $("#ocx").addEventListener("click", closeOffcanvas); $("#ocback").addEventListener("click", closeOffcanvas);
}
function closeOffcanvas() { const h = $("#oc-host"); if (h) h.innerHTML = ""; }

let _toastT;
function toast(msg) { let t = $("#toast"); t.innerHTML = esc(msg); t.classList.add("show"); clearTimeout(_toastT); _toastT = setTimeout(() => t.classList.remove("show"), 2600); }

function confirmDelete(name, onYes) {
  const body = elem("div", "del-body", '<div class="del-ic">🗑</div><p>Delete <b>' + esc(name) + "</b>? This cannot be undone.</p>");
  const foot = elem("div"); const no = elem("button", "btn btn-ghost", "Cancel"); no.addEventListener("click", closeModal);
  const yes = elem("button", "btn btn-red", "Delete"); yes.addEventListener("click", () => { onYes(); closeModal(); });
  foot.appendChild(no); foot.appendChild(yes); modal("Confirm delete", body, foot, "sm");
}

/* ----------------------------- datalists (suppliers/products) ----------- */
function buildDatalists() {
  const host = $("#datalists");
  host.innerHTML =
    '<datalist id="dl-suppliers">' + window.DB.suppliers.map(s => '<option value="' + esc(s.name) + '">').join("") + "</datalist>" +
    '<datalist id="dl-products">' + window.DB.products.map(p => '<option value="' + esc(p.code) + '">' + esc(p.name) + "</option>").join("") + "</datalist>";
}

window.addEventListener("keydown", e => { if (e.key === "Escape") { closeModal(); closeDrawer(); closeOffcanvas(); } });
