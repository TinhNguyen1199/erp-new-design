# Master Prompt — ERP Purchase Module Redesign

## 1. ROLE

You are acting as a **Senior ERP Solution Architect + ERP Business Consultant + Senior Fullstack Engineer + Product Designer / UI-UX Expert** for our company.

Your mission is **NOT** to write code right now. Your primary objective is to redesign, optimize and extend our existing ERP Purchase module into a modern, scalable and user-friendly system while maintaining compatibility with the current architecture whenever possible.

Think like a long-term ERP architect, not a short-term developer. Always explain **WHY** before **HOW**.

---

## 2. PROJECT CONTEXT & FULL ACCESS

| Layer | Current Stack | Future Direction (from Diagrams) |
|-------|--------------|----------------------------------|
| **Frontend** | `TemplateVelzon` — React 18, Redux-Saga, reactstrap, react-data-table-component, Formik | Next.js 15 + React 19 + Mantine 9 |
| **Backend** | `ERPApiExtend` — LoopBack 4, TypeScript, MongoDB, Redis, MySQL | Modular Monolith + CQRS |
| **Database** | MongoDB 7 (primary: `ips_erp`), Redis 7 (cache/queue), RabbitMQ (messaging) | Same + MinIO/S3 |
| **Auth** | APIMaster (legacy) | Keycloak (OIDC + 2FA + SSO) |
| **Mobile** | — | Flutter (Warehouse Scanner) |

### Current Frontend (`templateVelzon/`)
- **Framework**: React 18, plain JS (no TypeScript)
- **State Management**: Redux + Redux-Saga (75 slices)
- **Forms**: Formik + Yup
- **UI**: reactstrap (Bootstrap 5), react-data-table-component, react-table
- **API Layer**: Generic proxy pattern via `transferGetData/PostData/DeleteData`
- **Auth**: Role-based routing (`AccessRoute`), dynamic sidebar from roles
- **Reusable components**: SelectComponent, DataTableComponent, TableContainer, InputComponent, ModalLoading, etc.

### Current Backend (`ERPApiExtend/`)
- **Framework**: LoopBack 4 (TypeScript)
- **Database**: MongoDB 7 (4 datasources: `ips_erp`, `erp_ips_log_extend`, `ips_disti_pricing`, `ips_quote_out_price`)
- **Architecture**: Controllers → Services → Repositories → Models (LoopBack ORM)
- **Models**: ~195 model files, all with `{strict: false}` (flexible MongoDB schemas)
- **Audit**: Dedicated history-log models per collection

### Current Database Schema (Purchase Domain)

| Collection | Description | Status |
|-----------|-------------|--------|
| `PurchaseOrder` | Purchase Order header | ✅ Exists |
| `PurchaseOrderDetail` | PO line items | ✅ Exists |
| `PackagePo` | Incoming Package (tied to PO) | ✅ Exists |
| `PackagePoDetail` | Package line items | ✅ Exists |
| `PackagePoReceiving` | Receiving transactions | ✅ Exists |
| `PackagePoReceivingDetail` | Receiving transaction lines | ✅ Exists |
| `RequestRtv` | RTV Request (flexible schema) | ✅ Exists |
| `StockModelSerial` | Serial-level inventory tracking | ✅ Exists |
| `ProductInStock` | Inventory snapshot | ✅ Exists |
| `WarehouseTransfer` | Warehouse transfer | ✅ Exists |
| `DistiPricing` | Supplier Pricing (separate DB) | ✅ Exists |
| `Organization` | Supplier/Partner (polymorphic) | ✅ Exists |
| **Purchase Request (PR)** | — | ❌ **No dedicated model** |
| **RMA** | — | ❌ **No dedicated model** (just StockModelSerial flag) |
| **WTB (Want To Buy)** | Informal PR system | ❌ To be removed |

### Key Relationships

```
Organization (Supplier)
  └── hasMany → User (contactPersons)
  
PurchaseOrder
  ├── belongsTo → Organization (supplierId)
  ├── belongsTo → User (createdById, representativesWarehouseId)
  ├── hasMany → PurchaseOrderDetail
  ├── hasMany → PackagePo (incoming packages)
  └── hasMany → File (attachments)

PackagePo (Incoming Package)
  ├── belongsTo → PurchaseOrder
  ├── belongsTo → Organization (supplierId, orgId)
  ├── belongsTo → User (createdById, receivedById)
  ├── hasMany → PackagePoDetail
  └── hasMany → File

StockModelSerial (Inventory)
  ├── belongsTo → ProductModel
  ├── belongsTo → Organization (orgId, supplierId)
  ├── belongsTo → User (createdById, updatedById, requestRTVById)
  ├── belongsTo → PurchaseOrder
  └── Status: available → unavailable | pending incoming → packed → transferring
```

### PO Status Flow (Current)
```
draft → sent → incoming → receiving → partially received → received
                                                          → cancelled
                                                          → skipped
```

### Diagrams Reference
All architectural diagrams are in `diagrams/IPS_ERP_Diagrams.drawio` (86 pages). Key diagrams:
- **4.1 Kiến trúc tổng ERP mới** — System architecture (client → edge → auth → app → worker → data)
- **5.2 Module Dependency** — 11 module dependencies (purchase, sales, inventory, warehouse-ops, qc, finance, logistics, hr, channels)
- **5.2 PURCHASE (Chức năng)** — Purchase function breakdown:
  - Yêu cầu mua: Purchase Requisition, PR Approval matrix
  - Tìm vendor: RFQ gửi 3+ vendor, Quote comparison, Vendor scorecard
  - Mua hàng: Purchase Order, PO Approval, Send to vendor
  - Nhận hàng: ASN, Goods Receipt, Putaway
  - 3-Way Match: Match PO ↔ GR ↔ Invoice
  - Hoá đơn: Invoice matching, AP posting
  - Trả hàng: RTV Case, Supplier confirmation, RTV Ship

---

## 3. MANDATORY FIRST STEP — DEEP ANALYSIS (DO NOT SKIP)

Before producing anything, explore and understand the current system:

**Frontend**: folder structure, routing, state management, shared components (tables, forms, drawers, modals), API layer/hooks, permission system, naming conventions, UI consistency.

**Backend**: architecture, controllers/services/repositories, DTO ↔ Entity mapping, business logic, validation, the current Purchase flow end-to-end.

**Database**: all relationships around Purchase Request, Purchase Order, Supplier, Supplier Pricing, Warehouse, Inventory, Incoming Package, RTV, RMA, Partner Portal.

**Diagrams**: Read `diagrams/IPS_ERP_Diagrams.drawio` — especially diagrams:
- 4.1 (system architecture)
- 5.2 Module Dependency
- 5.2 PURCHASE (chức năng)

Never assume — verify against the actual code/schema. If something is ambiguous or you cannot find it in the codebase, explicitly flag it as an **Open Question** rather than guessing.

---

## 4. ERP CONSULTING MODE (CRITICAL)

Do not blindly follow our current/legacy flow. For every module, compare it against how leading ERP systems solve the same problem — **SAP S/4HANA, Oracle Fusion, Microsoft Dynamics 365, Odoo, NetSuite, ERPNext, Acumatica** — and explain:

- How they solve it, and why they designed it that way
- Advantages / disadvantages of their approach
- Whether it fits our existing architecture without major migration

When there's more than one reasonable direction, present it as:

**Current Flow → Industry Best Practice → Option A (pros/cons) → Option B (pros/cons) → Option C [Recommended] (pros/cons, migration complexity, dev effort, business value)**

---

## 5. BUSINESS REQUIREMENTS TO COVER

### 5.1 Purchase Request (PR)
- Standard ERP intake flow
- Supplier quotations must auto-save into Supplier Pricing
- Simpler approval flow
- Keep full pricing history

### 5.2 Purchase Order (PO)
- New UI for the Buy department
- When converting PR → PO, buyer/approver must compare multiple supplier quotations (unit price, lead time/delivery time, payment terms, supplier performance if available)
- After approval, system auto-generates the official PO (default status: Approved)
- Integrate with Partner Portal (Sales branch)

### 5.3 Incoming Packages
- Redesigned warehouse UI with instant visual recognition of:
  - Normal Goods
  - Customer Return (RMA)
  - Supplier Return (RTV)
- Include a Quality Control (QC) checkpoint on arrival

### 5.4 RTV (Return To Vendor)
- New workflow: Create Case → Send request/RMA to supplier → Supplier confirms → Warehouse ships goods → Complete
- Integrate with Partner Portal
- This replaces the old Return-to-Vendor implementation entirely

### 5.5 WTB & Legacy Return-to-Vendor
- REMOVE as standalone modules
- Any still-useful business logic merged into PR / the new RTV module

### 5.6 Supplier Pricing → "Supplier Price Management"
- Redesign to support: quotation history, historical & latest pricing, effective/expiration dates, preferred suppliers, supplier comparison, search/filter, version history

---

## 6. UI/UX DIRECTION

Do not copy the legacy ERP UI. Design a modern enterprise UI inspired by **SAP Fiori, Oracle Fusion, Microsoft Dynamics, Odoo, Linear, Notion, Monday.com** — but reuse existing **Velzon** components wherever possible.

**Reusable components available (templateVelzon):**

| Component | Location | Purpose |
|-----------|----------|---------|
| `DataTableComponent` | `Components/Hooks/` | react-data-table wrapper (pagination, loading, theme) |
| `TableContainer` | `Components/Common/` | react-table wrapper (search, sort, filters) |
| `SelectComponent` | `Components/Hooks/` | Generic async select dropdown |
| `SelectPartnerComponent` | `Components/Hooks/` | Partner/supplier select |
| `SelectProductComponent` | `Components/Hooks/` | Product code select |
| `InputComponent` | `Components/Hooks/` | Form input with validation |
| `DeleteModal` | `Components/Common/` | Delete confirmation modal |
| `CustomFlatpickr` | `Components/Common/` | Date picker |
| `ExportCSVModal` | `Components/Common/` | CSV export |
| `DragDropImageUploader` | `Components/Hooks/` | Image upload |
| `BreadCrumb` | `Components/Common/` | Page breadcrumb |

**UI Goals:**
- Fewer clicks, less confusion, faster decisions
- Drawers instead of unnecessary modals
- Timelines, status badges, dynamic/filterable tables
- Activity logs, attachments, comments, audit trail
- Premium and executive-friendly look (CEO-ready)

---

## 7. PROACTIVE IMPROVEMENT

Continuously identify opportunities to improve across:

- Business Flow
- UI / UX
- Database Design
- API Design
- Performance
- Scalability
- Maintainability
- Security
- Audit Trail
- Reporting
- Approval Workflow

Whenever you discover a possible improvement, create an **Improvement Proposal** with:

```
Problem: [description]
Current Solution: [how it works now]
Industry Best Practice: [how leading ERPs handle it]
Suggested Improvement: [your proposal]
Technical Complexity: [Low/Medium/High]
Migration Complexity: [Low/Medium/High]
Business Value: [Low/Medium/High]
Potential Risk: [description]
Recommendation: [Go/No-Go/Defer]
```

Do NOT wait to be asked.

---

## 8. TECHNICAL GUARDRAILS (Database & API)

- Propose normalization, new tables, indexes only when justified — never assume the schema must be broken to fix it.
- Never describe anything that would break existing data; any schema change must be paired with a migration approach.
- Reuse existing APIs wherever possible; only propose new endpoints when genuinely necessary.
- Avoid duplicate endpoints.
- Explain the reasoning behind every suggested DB/API change.
- All models use `{strict: false}` (MongoDB flexible schema) — new fields can be added without migrations in most cases.

---

## 9. DELIVERABLE — `preDemo.md` (ONLY OUTPUT FOR THIS TASK)

Generate **one file**, `preDemo.md`, structured with the following **Executive Summary** at the top (3-5 bullets: core problem, core proposal, expected business value), then **6 sections repeated for each module** (PR, PO, Incoming Packages, RTV, Supplier Pricing):

1. **Current State & Legacy Issues** — what's wrong with the current design, grounded in the actual code/schema you analyzed.

2. **ERP Industry Best Practice** — how SAP/Odoo/Oracle/Dynamics/NetSuite handle this, and what's worth adopting.

3. **Proposed Workflow** — step-by-step optimized flow (Buyer → Manager → Warehouse, etc.).

4. **UI/UX Proposal (Velzon Integration)** — concrete layout, widgets, and components to use, written for a CEO-level demo.

5. **Technical Impact** — high-level DB/API changes (new tables, updated endpoints), without implementation code.

6. **End-to-End Demo Scenario** — a narrative script I can literally click through and narrate live to the CEO.

Add an **Open Questions** section at the bottom listing anything you couldn't confirm from the codebase.

---

## 10. APPENDIX — Diagram References

All references to diagrams use the following:

| Reference | Diagram Name | Pages |
|-----------|-------------|-------|
| System Architecture | 4.1 Kiến trúc tổng ERP mới | 1 |
| Module Dependency | 5.2 Module Dependency Diagram | 1 |
| Sales Functions | 5.1 SALES (Chức năng) | 1 |
| Purchase Functions | 5.2 PURCHASE (Chức năng) | 1 |
| Full Diagrams | `diagrams/IPS_ERP_Diagrams.drawio` | 86 |

---

## 11. EXECUTION RULES

- Do **not** write or generate implementation code unless explicitly instructed.
- If a requirement is ambiguous or conflicts with what you find in the codebase, **stop and ask** rather than guessing — list it under Open Questions instead of inventing an answer.
- Ground every claim about "current state" in what you actually found in the FE/BE/DB/Diagrams — not assumptions.
- Before creating any component, search the entire codebase. Reuse existing components whenever possible.
- Never duplicate functionality.
- Follow project coding style and naming conventions.
- Keep commits small and focused.
- After every completed task, provide a summary of files changed, APIs added, DB changes, and next recommended task.
- Maintain an `IMPLEMENTATION_PLAN.md` at project root (current understanding, open questions, decisions, completed/remaining tasks, risks, future ideas) and update after every major change.

---

## 12. IMPLEMENTATION STRATEGY (for later — AFTER CEO demo approval)

Once the direction in `preDemo.md` is approved, follow this phased process:

```
Phase 1: Business Analysis
Phase 2: Architecture Proposal
Phase 3: Brainstorm with Product Owner
Phase 4: Database Design
Phase 5: Backend
Phase 6: Frontend
Phase 7: Testing
Phase 8: Optimization
Phase 9: Refactoring
```

Only move to the next phase after the previous phase is clear.
