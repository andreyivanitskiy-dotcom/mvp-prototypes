/* DIS-507 · Sync quantities sold · static prototype (sample data only).
 * Built to FDD v3 (draft, Dec 7, 2026): Accounting Item as a mapping dimension, Find products,
 * settings with warnings, and summary results with Attention required. */
(function () {
'use strict';

// ---------------------------------------------------------------- sample data
const LEDGERS = {
  qbo:   { id: 'qbo',   name: 'QuickBooks Online', short: 'QBO', eligible: true },
  qbonu: { id: 'qbonu', name: 'QuickBooks Online', short: 'QBO (non-US)', eligible: false },
  xero:  { id: 'xero',  name: 'Xero', short: 'Xero', eligible: true },
  other: { id: 'other', name: 'Sage Intacct', short: 'Sage / NetSuite / Puzzle', eligible: false, hidden: true }
};
// Accounting items that track quantity (QBO type Inventory / Xero tracked items). Avg cost is used by Xero only.
const ITEMS = [
  { id: 'i1', name: 'Sourdough Loaf 800g', sku: 'SD-800', oh: 42, cost: 2.40 },
  { id: 'i2', name: 'Rye Loaf 700g', sku: 'RYE-700', oh: 18, cost: 2.10 },
  { id: 'i3', name: 'Baguette Classic', sku: 'BAG-01', oh: 64, cost: 0.60 },
  { id: 'i4', name: 'Croissant Box (6)', sku: 'CRO-6', oh: 25, cost: 3.30 },
  { id: 'i5', name: 'Croissant Box 6 pcs (old)', sku: 'CRO-6', oh: 0, cost: 0 },
  { id: 'i6', name: 'Bread Knife', sku: 'KNF-01', oh: 3, cost: 7.80 },
  { id: 'i7', name: 'Linen Bread Bag', sku: 'BAG-LIN', oh: 31, cost: 3.10 },
  { id: 'i8', name: 'Coffee Ethiopia 250g', sku: 'CF-250', oh: 20, cost: 5.20 },
  { id: 'i9', name: 'Coffee Colombia 250g', sku: 'CF-250', oh: 15, cost: 5.00 },
  { id: 'i10', name: 'Coffee House Blend 250g', sku: 'CF-250', oh: 40, cost: 4.60 },
  { id: 'i11', name: 'Sourdough Starter Kit', sku: 'STK-01', oh: 12, cost: 6.00 },
  { id: 'i12', name: 'Coffee Kenya AA 250g', sku: 'CF-KEN', oh: 0, cost: 0 }
];
// Synder products (datasource side). One Sales mapping row per product when grouping by product name/SKU is on.
const PRODUCTS = [
  { id: 'p1', name: 'Sourdough loaf 800 g', sku: 'SD-800', src: 'Shopify' },
  { id: 'p2', name: 'Sourdough loaf 800 g', sku: 'SD-800', src: 'Amazon' },
  { id: 'p3', name: 'Rye loaf', sku: 'RYE-700', src: 'Shopify' },
  { id: 'p4', name: 'Baguette', sku: 'BAG-01', src: 'Shopify' },
  { id: 'p5', name: 'Croissants, box of 6', sku: 'CRO-6', src: 'Shopify' },
  { id: 'p6', name: 'Bread knife', sku: 'KNIFE-1', src: 'Amazon' },
  { id: 'p7', name: 'Coffee beans 250 g', sku: 'CF-250', src: 'Shopify' },
  { id: 'p8', name: 'Linen bread bag', sku: 'BAG-LIN', src: 'Shopify' },
  { id: 'p9', name: 'Starter kit', sku: 'KIT-START', src: 'Shopify' },
  { id: 'p10', name: 'Gift card $50', sku: '', src: 'Shopify' }
];
const INTEGRATIONS = [
  { id: 'Shopify', label: 'my_great_bread (Shopify)', logo: ['S', '#95BF47'] },
  { id: 'Amazon', label: 'my_great_bread (Amazon)', logo: ['a', '#FF9900'] }
];
const QBO_COGS_ACCOUNTS = ['Cost of Goods Sold', 'Inventory Shrinkage', 'Supplies & Materials - COGS', 'Shipping, Freight & Delivery - COS'];
const QBO_DETAIL_TYPES = ['Supplies & Materials - COGS', 'Other Costs of Services - COS', 'Shipping, Freight & Delivery - COS', 'Equipment Rental - COS'];

const fmt = (n) => Number(n).toLocaleString('en-US');
const money = (n) => (n < 0 ? '−$' : '$') + Math.abs(n).toFixed(2);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const itemOf = (id) => ITEMS.find((x) => x.id === id);
const prodOf = (id) => PRODUCTS.find((x) => x.id === id);
const integ = (id) => INTEGRATIONS.find((x) => x.id === id);

// ---------------------------------------------------------------- state
let S;
let toastTimer;
function freshState(keep) {
  const k = keep || {};
  return {
    ledger: k.ledger || 'qbo',
    page: k.page || 'mapping',
    section: 'ps',
    on: false,                 // Sync quantities sold
    grouping: { product: false, category: false, region: false },
    cogs: { Shopify: true, Amazon: true },
    adjAcct: '',               // QBO Inventory adjustment account
    accts: QBO_COGS_ACCOUNTS.slice(),
    separate: false,           // false = Net per item, true = Separate increase and decrease documents
    map: {},                   // saved: productId -> itemId
    drafts: {},                // unsaved changes on the Mapping page
    onlyNot: false, q: '',
    dd: null, ddq: '',         // open Accounting item dropdown (product id) and its search text
    acctDD: false, acctErr: '',
    modal: null,
    sumSel: null, retried: false,
    toast: null
  };
}
const L = () => LEDGERS[S.ledger];
const featureVisible = () => !L().hidden;                 // Sage / NetSuite / Puzzle: setting not shown at all
const featureOn = () => S.on && L().eligible;
const isQbo = () => S.ledger === 'qbo' || S.ledger === 'qbonu';
const ledgerName = () => L().name;

function flash(text, kind) {
  S.toast = { text, kind: kind || 'success' };
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { S.toast = null; render(); }, 5000);
}
const value = (pid) => (Object.prototype.hasOwnProperty.call(S.drafts, pid) ? S.drafts[pid] : (S.map[pid] || ''));
const changed = (pid) => Object.prototype.hasOwnProperty.call(S.drafts, pid) && S.drafts[pid] !== (S.map[pid] || '');
const nChanges = () => PRODUCTS.filter((p) => changed(p.id)).length;
const mappedCount = () => PRODUCTS.filter((p) => S.map[p.id]).length;

// Find products: exact SKU match, else exact name match (case-insensitive). FDD 1.3.
function candidates(p) {
  const bySku = p.sku ? ITEMS.filter((i) => i.sku.toLowerCase() === p.sku.toLowerCase()) : [];
  if (bySku.length) return bySku;
  return ITEMS.filter((i) => i.name.toLowerCase() === p.name.toLowerCase());
}

// ---------------------------------------------------------------- shell
function protoBar() {
  const seg = (act, cur, opts) => `<span class="proto-seg">${opts.map(([v, label]) => `<button type="button" class="${cur === v ? 'on' : ''}" data-a="${act}" data-id="${v}">${label}</button>`).join('')}</span>`;
  return `<div class="proto-bar">
<a class="proto-link" href="../../">All prototypes</a>
<b>DIS-507 · Sync quantities sold</b>
<span>Demo ledger:</span>${seg('ledger', S.ledger, [['qbo', 'QBO (US)'], ['qbonu', 'QBO (non-US)'], ['xero', 'Xero'], ['other', 'Sage / NetSuite / Puzzle']])}
<span style="flex:1"></span>
<button type="button" class="proto-btn" data-a="guide">How to demo</button>
<button type="button" class="proto-btn" data-a="resetAll">Reset</button>
</div>`;
}
function sidebar() {
  const pg = S.page;
  const child = (label, a, on) => `<a class="sidebar-item sidebar-item--child ${on ? 'active' : ''}" href="#" data-a="${a}"><span>${label}</span></a>`;
  return `<nav class="sidebar sidebar--notch" aria-label="Main">
<a class="sidebar-item" href="#" data-a="noop"><span class="material-icons">dashboard</span><span>Dashboard</span></a>
<a class="sidebar-item sidebar-item--group open"><span class="material-icons">sync_alt</span><span>Mapping</span><span class="material-icons sidebar-chevron">expand_less</span></a>
${child('Mappings list', 'goMapping', pg === 'mapping')}
<a class="sidebar-item sidebar-item--child" href="#" data-a="noop"><span>Groups</span></a>
<a class="sidebar-item sidebar-item--group open"><span class="material-icons">swap_horiz</span><span>Summaries</span><span class="material-icons sidebar-chevron">expand_less</span></a>
${child('Summaries list', 'goSummaries', pg === 'summaries')}
<a class="sidebar-item sidebar-item--group" href="#" data-a="noop"><span class="material-icons">vertical_split</span><span>Reconciliation</span><span class="material-icons sidebar-chevron">expand_more</span></a>
<a class="sidebar-item" href="#" data-a="noop"><span class="material-icons">event</span><span>Period lock</span><span class="sidebar-badge sidebar-badge--beta">Beta</span></a>
<a class="sidebar-item" href="#" data-a="noProducts"><span class="material-icons">shopping_cart</span><span>Products and services</span></a>
<a class="sidebar-item sidebar-item--group" href="#" data-a="noop"><span class="material-icons">monetization_on</span><span>Revenue recognition</span><span class="material-icons sidebar-chevron">expand_more</span></a>
<a class="sidebar-item" href="#" data-a="noop"><span class="material-icons">smart_toy</span><span>AI workflows</span></a>
<a class="sidebar-item" href="#" data-a="goSettings"><span class="material-icons">settings</span><span>Settings</span></a>
</nav>`;
}

// ---------------------------------------------------------------- Mapping page
function mappingRows() {
  const rows = [
    { id: 'm-inv', group: 'Invoices', sub: 'Accounts Receivable', gw: 'Online Sales', integ: 'Shopify', acct: 'Accounts Receivable (A/R)' },
    { id: 'm-clr', group: 'Clearing', sub: 'Clearing', gw: 'Online Sales', integ: 'Shopify', acct: 'Shopify Clearing' },
    { id: 'm-fee', group: 'Fees', sub: 'Commissions and Fees', gw: 'Online Sales', integ: 'Shopify', acct: 'Merchant Fees' }
  ];
  if (S.grouping.product) {
    PRODUCTS.forEach((p) => rows.push({ id: 'm-' + p.id, group: 'Sales', sub: 'Income', gw: 'Online Sales', integ: p.src, acct: 'Sales of Product Income', product: p }));
  } else {
    rows.push({ id: 'm-sales', group: 'Sales', sub: 'Income', gw: 'Online Sales', integ: 'Shopify', acct: 'Sales of Product Income' });
    rows.push({ id: 'm-sales-a', group: 'Sales', sub: 'Income', gw: 'Online Sales', integ: 'Amazon', acct: 'Sales of Product Income' });
  }
  rows.push({ id: 'm-ref', group: 'Refunds', sub: 'Income', gw: 'Online Sales', integ: 'Shopify', acct: 'Refunds to Customers' });
  rows.push({ id: 'm-cogs', group: 'COGS', sub: 'Cost of Goods Sold', gw: 'Online Sales', integ: 'Shopify', acct: 'Cost of Goods Sold', cogs: true });
  rows.push({ id: 'm-invasset', group: 'Inventory', sub: 'Other Current Assets', gw: 'Online Sales', integ: 'Shopify', acct: 'Inventory Asset', cogs: true });
  return rows;
}
function itemDropdown(p) {
  const q = S.ddq.trim().toLowerCase();
  const match = (x) => !q || x.name.toLowerCase().includes(q) || x.sku.toLowerCase().includes(q);
  const list = ITEMS.filter(match);
  const kind = isQbo() ? 'Inventory' : 'Tracked';
  const opt = (x) => `<button type="button" class="dropdown-item dd-opt" role="option" data-a="pickItem" data-id="${x.id}"><span>${esc(x.name)}</span><span class="text-secondary">${esc(x.sku)} · ${kind} · On hand ${fmt(x.oh)}</span></button>`;
  return `<input class="input" id="dd-q" style="width:240px;border-color:var(--color-primary)" placeholder="Search by name or SKU" value="${esc(S.ddq)}" aria-label="Search accounting items">
<div class="dropdown-menu show" role="listbox">
<div class="dd-head">${isQbo() ? 'Active items of type Inventory' : 'Active items with Track inventory on'}</div>
${list.map(opt).join('') || `<div class="dd-head">No items match "${esc(S.ddq)}"</div>`}
${value(p.id) ? `<div class="dropdown-divider"></div><button type="button" class="dropdown-item dd-add" style="color:var(--text-primary)" data-a="clearItem"><span class="material-icons" style="font-size:20px">close</span>Clear accounting item</button>` : ''}
</div>`;
}
function mappingPage() {
  const acct = esc(ledgerName());
  const on = featureOn();
  const rows = mappingRows();
  const q = S.q.trim().toLowerCase();
  const notMapped = PRODUCTS.filter((p) => !value(p.id));
  let h = `<div class="synder-page-header"><div class="synder-page-header-text"><h1 class="synder-page-title">Mappings list</h1>
<p class="synder-page-subtitle">Create mappings between transactions and your Chart of Accounts${on ? `, and between the products you sell and your ${acct} items` : ''}.</p></div>
<div class="synder-page-actions">${on ? `<button type="button" class="btn-outlined" data-a="findProducts"><span class="material-icons" style="font-size:18px;margin-right:4px">search</span>Find products</button>` : ''}
<button type="button" class="btn-outlined" data-a="dims">Dimensions</button><button type="button" class="btn-outlined">Export CSV</button>
${nChanges() ? `<button type="button" class="btn" data-a="saveMap">Save changes (${nChanges()})</button>` : ''}</div></div><div class="synder-list-block">`;

  if (featureVisible() && !S.on) {
    h += `<div class="alert alert-info mb-12"><span class="material-icons">inventory_2</span><span style="flex:1">New: sync quantities sold to ${acct}, not only money. Turn it on in Settings › Products and services.</span><button type="button" class="btn-text" data-a="goSettings">Open settings</button></div>`;
  }
  if (on && notMapped.length) {
    h += `<div class="alert alert-warning mb-12"><span class="material-icons">warning</span><span style="flex:1">${notMapped.length} of ${PRODUCTS.length} products have no accounting item. No quantity will be posted for them. Click Find products, or pick an item in the Accounting item column.</span><button type="button" class="btn-text" data-a="onlyNotOn">Show only not mapped</button></div>`;
  }
  h += `<div class="synder-filter-bar" style="margin-bottom:12px"><div class="synder-filter-bar-fields">
<div class="form-field" style="width:260px"><label class="form-label" for="map-q">Product name/SKU</label><input class="input input-search" id="map-q" placeholder="Search" value="${esc(S.q)}"></div>
${on ? `<label style="display:flex;align-items:center;gap:8px;align-self:flex-end;padding-bottom:8px;cursor:pointer"><button type="button" class="toggle ${S.onlyNot ? 'on' : ''}" role="switch" aria-checked="${S.onlyNot}" data-a="onlyNot" aria-label="Show only not mapped"></button>Show only not mapped</label>` : ''}
</div></div>`;
  if (nChanges()) h += `<div class="alert alert-info mb-8"><span class="material-icons">info</span><span>${nChanges()} unsaved change${nChanges() === 1 ? '' : 's'}. Click Save changes to apply them.</span></div>`;

  const showItemCol = on;
  h += `<div class="table-wrap" style="overflow:visible"><table class="synder-table table--lg"><thead><tr>
<th>Group</th><th>Account subtype</th><th>Payment gateway</th>${S.grouping.product ? '<th>Product name/SKU</th>' : ''}<th>Integration</th><th>Account</th>
${showItemCol ? `<th><span class="tooltip-wrap">Accounting item<span class="sidebar-badge th-new">New</span><span class="tooltip">${isQbo() ? 'QuickBooks Online item of type Inventory' : 'Xero item with Track inventory on'}. Its quantity on hand moves with each summary.</span></span></th>` : ''}
</tr></thead><tbody>`;
  let shown = 0;
  rows.forEach((r) => {
    const p = r.product;
    if (q && !(p && (p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q)))) return;
    if (on && S.onlyNot && !(p && !value(p.id))) return;
    shown += 1;
    const v = p ? value(p.id) : '';
    const it = v ? itemOf(v) : null;
    const cls = p && changed(p.id) ? 'row-changed' : (on && p && !v) ? 'row-attn' : (r.cogs && on) ? 'row-off' : '';
    const ig = integ(r.integ);
    h += `<tr class="${cls}"><td>${r.group}${r.cogs && on ? `<span class="tooltip-wrap"><span class="chip-off">Off</span><span class="tooltip">Summary COGS is off while Sync quantities sold is on. The inventory adjustment books the cost, so these lines are not posted.</span></span>` : ''}</td>
<td>${r.sub}</td><td>${r.gw}</td>
${S.grouping.product ? `<td>${p ? `${esc(p.name)}<span class="cell-subtext">${esc(p.sku || 'No SKU')}</span>` : '<span class="na">All products</span>'}</td>` : ''}
<td><span style="display:inline-flex;align-items:center;gap:8px;white-space:nowrap"><span aria-hidden="true" style="width:20px;height:20px;border-radius:4px;display:inline-flex;align-items:center;justify-content:center;color:#fff;font-weight:700;font-size:14px;background:${ig.logo[1]}">${ig.logo[0]}</span>${esc(ig.label)}</span></td>
<td style="white-space:nowrap">${esc(r.acct)}</td>`;
    if (showItemCol) {
      if (!p) {
        h += `<td><span class="tooltip-wrap na">—<span class="tooltip">Accounting item applies to product rows only.</span></span></td>`;
      } else {
        h += `<td class="item-cell">`;
        if (S.dd === p.id) h += itemDropdown(p);
        else {
          h += `<button type="button" class="select item-btn" data-a="openItem" data-id="${p.id}" aria-haspopup="listbox" aria-label="Accounting item for ${esc(p.name)}">${it ? `<span>${esc(it.name)}</span>` : '<span class="ph">Select item</span>'}</button>`;
          h += it ? `<span class="cell-subtext">${esc(it.sku)} · On hand ${fmt(it.oh)}${changed(p.id) ? ' · Not saved' : ''}</span>`
            : `<span class="cell-subtext" style="color:var(--color-yellow)">Not mapped. No quantity will be posted.</span>`;
        }
        h += '</td>';
      }
    }
    h += '</tr>';
  });
  h += '</tbody></table>';
  if (!shown) h += `<div class="empty-state"><div class="material-icons empty-state-icon">check_circle</div><div class="empty-state-title">${S.onlyNot ? 'Every product has an accounting item' : 'No mappings match these filters'}</div></div>`;
  h += '</div>';
  if (on && !S.grouping.product) h += `<p class="text-secondary mt-8">Per-product grouping is off, so there are no product rows.</p>`;
  return h + '</div>';
}

// ---------------------------------------------------------------- Summaries page
// Example results. They assume the products in them are already mapped, so they work before mapping in the demo.
function exampleSummaries() {
  return [
    { id: 's1', date: 'Dec 6, 2026', integ: 'Shopify', tx: 214, amount: 4812.40, status: 'ok',
      lines: [{ item: 'i1', sold: 14, ret: 2 }, { item: 'i3', sold: 40, ret: 0 }, { item: 'i2', sold: 6, ret: 1 }, { item: 'i7', sold: 3, ret: 0 }],
      notMapped: [{ p: 'p9', sold: 2, ret: 0 }] },
    { id: 's2', date: 'Dec 5, 2026', integ: 'Shopify', tx: 187, amount: 3990.15, status: 'attn',
      lines: [{ item: 'i1', sold: 11, ret: 0 }, { item: 'i3', sold: 35, ret: 4 }],
      failed: isQbo()
        ? [{ item: 'i6', qty: -5, kind: 'stock' }, { item: 'i4', qty: -8, kind: 'other', msg: 'The item is inactive' }]
        : [{ item: 'i6', qty: -5, kind: 'stock' }, { item: 'i12', qty: -2, kind: 'nocost' }],
      notMapped: [{ p: 'p10', sold: 3, ret: 0 }] },
    { id: 's3', date: 'Dec 4, 2026', integ: 'Amazon', tx: 96, amount: 1544.00, status: 'ok',
      lines: [{ item: 'i1', sold: 9, ret: 0 }, { item: 'i6', sold: 1, ret: 0 }],
      delta: { date: 'Dec 6, 2026', lines: [{ item: 'i1', sold: 2, ret: 0 }] }, notMapped: [] }
  ];
}
function errorText(f) {
  const it = itemOf(f.item); const led = ledgerName();
  if (f.kind === 'stock') return `Not enough stock for ${it.name} in ${led}: ${fmt(it.oh)} on hand, ${fmt(Math.abs(f.qty))} needed. Add stock in ${led}, then click Retry.`;
  if (f.kind === 'nocost') return `${it.name} has no quantity or cost in Xero, so we cannot price the adjustment. Record a purchase or opening quantity in Xero, then click Retry.`;
  return `${led} rejected the adjustment for ${it.name}: ${f.msg}. Fix it in ${led}, then click Retry.`;
}
// Build the inventory documents for a set of lines, by ledger and by the sold/returned option.
function buildDocs(lines, ref) {
  const net = !S.separate;
  const dec = []; const inc = [];
  lines.forEach((l) => {
    if (net) {
      const n = l.ret - l.sold;
      if (n < 0) dec.push({ item: l.item, qty: n }); else if (n > 0) inc.push({ item: l.item, qty: n });
    } else {
      if (l.sold) dec.push({ item: l.item, qty: -l.sold });
      if (l.ret) inc.push({ item: l.item, qty: l.ret });
    }
  });
  const docs = [];
  if (isQbo()) {
    const acct = S.adjAcct || 'Cost of Goods Sold';
    if (net) { if (dec.length || inc.length) docs.push({ title: 'Inventory adjustment ' + ref, kind: 'qbo', lines: dec.concat(inc), acct }); }
    else {
      if (dec.length) docs.push({ title: 'Inventory adjustment ' + ref + '-D (decreases)', kind: 'qbo', lines: dec, acct });
      if (inc.length) docs.push({ title: 'Inventory adjustment ' + ref + '-I (increases)', kind: 'qbo', lines: inc, acct });
    }
  } else {
    if (dec.length) docs.push({ title: 'Credit note CN-' + ref + ' (decrease)', kind: 'xcn', lines: dec });
    if (inc.length) docs.push({ title: '$0 bill BILL-' + ref + ' (increase)', kind: 'xbill', lines: inc });
  }
  return docs;
}
function docCard(d) {
  let t = '';
  if (d.kind === 'qbo') {
    t = `<table class="synder-table"><thead><tr><th>Item</th><th class="col-amount">Qty difference</th></tr></thead><tbody>${d.lines.map((l) => `<tr><td>${esc(itemOf(l.item).name)}<span class="cell-subtext">${esc(itemOf(l.item).sku)}</span></td><td class="col-amount">${l.qty > 0 ? '+' : ''}${fmt(l.qty)}</td></tr>`).join('')}</tbody></table>`;
    return `<div class="doc-card"><div class="doc-card-head"><div><div class="font-500">${esc(d.title)}</div><div class="kv">Inventory adjustment account: ${esc(d.acct)} · quantity only, ${esc(ledgerName())} books the cost</div></div><span class="status status-green">Synced</span></div>${t}</div>`;
  }
  const rows = [];
  d.lines.forEach((l) => {
    const it = itemOf(l.item); const q = Math.abs(l.qty); const amt = q * it.cost;
    rows.push(`<tr><td>${esc(it.name)}<span class="cell-subtext">${esc(it.sku)}</span></td><td>Inventory (item's inventory asset account)</td><td class="col-amount">${fmt(q)}</td><td class="col-amount">${money(it.cost)}</td><td class="col-amount">${money(amt)}</td></tr>`);
    rows.push(`<tr><td><span class="na">Inventory Adjustment</span></td><td>Cost of Goods Sold (item's COGS account)</td><td class="col-amount">${fmt(q)}</td><td class="col-amount">${money(-it.cost)}</td><td class="col-amount">${money(-amt)}</td></tr>`);
  });
  t = `<table class="synder-table"><thead><tr><th>Line</th><th>Account</th><th class="col-amount">Qty</th><th class="col-amount">Unit price (avg cost)</th><th class="col-amount">Amount</th></tr></thead><tbody>${rows.join('')}<tr><td colspan="4" class="font-500">Total</td><td class="col-amount font-500">$0.00</td></tr></tbody></table>`;
  return `<div class="doc-card"><div class="doc-card-head"><div><div class="font-500">${esc(d.title)}</div><div class="kv">Contact: Inventory Adjustments · ${d.kind === 'xcn' ? 'ACCPAYCREDIT' : 'ACCPAY'} · authorised · no tax</div></div><span class="status status-green">Synced</span></div>${t}</div>`;
}
function summariesPage() {
  const on = featureOn();
  const list = exampleSummaries();
  if (S.sumSel) return summaryDetails(list.find((s) => s.id === S.sumSel));
  let h = `<div class="synder-page-header"><div class="synder-page-header-text"><h1 class="synder-page-title">Summaries</h1><p class="synder-page-subtitle">${on ? 'Each summary posts the journal entry, then the inventory documents for quantities sold and returned.' : 'Each summary posts a journal entry.'}</p></div><div class="synder-page-actions"><button type="button" class="btn">Generate summary</button></div></div><div class="synder-list-block">`;
  if (!on) h += `<div class="alert alert-info mb-12"><span class="material-icons">info</span><span>${featureVisible() ? (L().eligible ? 'Sync quantities sold is off, so summaries post the journal entry only. Turn it on in Settings to see the inventory examples here.' : 'Sync quantities sold is not available for this QuickBooks company, so summaries post the journal entry only.') : 'Sync quantities sold is not offered for this ledger in iteration 1. Summaries post the journal entry only.'}</span></div>`;
  const attnCount = on && !S.retried ? 1 : 0;
  h += `<div class="tabs" role="tablist" style="margin-bottom:8px"><div class="tab active">All <span class="tab-count">3</span></div><div class="tab">Synced to your books <span class="tab-count">${3 - attnCount}</span></div><div class="tab">Partially synced <span class="tab-count" style="${attnCount ? 'background:var(--color-status-yellow-bg);color:var(--color-yellow)' : ''}">${attnCount}</span></div><div class="tab">Failed <span class="tab-count">0</span></div><div class="tab">Ready to sync <span class="tab-count">0</span></div><div class="tab">Rolled back <span class="tab-count">0</span></div></div>`;
  h += `<div class="table-wrap"><table class="synder-table table--lg"><thead><tr><th>Date</th><th>Integration</th><th class="col-amount">Transactions</th><th class="col-amount">Amount</th><th>Sync status</th>${on ? '<th>Inventory</th>' : ''}<th>Actions</th></tr></thead><tbody>`;
  list.forEach((s) => {
    const attn = on && s.status === 'attn' && !S.retried;
    const nDocs = on ? buildDocs(s.lines, '').length + (s.delta ? buildDocs(s.delta.lines, '').length : 0) : 0;
    h += `<tr class="${attn ? 'row-attn' : ''}"><td>${s.date}</td><td>${esc(integ(s.integ).label)}</td><td class="col-amount">${s.tx}</td><td class="col-amount">${money(s.amount)}</td>
<td>${attn ? '<span class="status status-yellow">Partially synced</span><span class="cell-subtext" style="color:var(--color-yellow)">Attention required</span>' : '<span class="status status-green">Synced</span>'}</td>
${on ? `<td>${attn ? `${s.failed.length} product lines skipped` : `${nDocs} document${nDocs === 1 ? '' : 's'} synced`}${s.delta ? '<span class="cell-subtext">Includes a synced adjustment</span>' : ''}</td>` : ''}
<td><button type="button" class="btn-text" data-a="openSummary" data-id="${s.id}">See details</button></td></tr>`;
  });
  h += '</tbody></table></div></div>';
  return h;
}
function summaryDetails(s) {
  const on = featureOn();
  const attn = on && s.status === 'attn' && !S.retried;
  let h = `<button type="button" class="back-link" data-a="closeSummary"><span class="material-icons" style="font-size:18px">arrow_back</span>Summaries</button>
<div class="synder-page-header"><div class="synder-page-header-text"><h1 class="synder-page-title">Summary ${s.date}</h1><p class="synder-page-subtitle">${esc(integ(s.integ).label)} · ${s.tx} transactions · ${money(s.amount)}</p></div>
<div class="synder-page-actions">${attn ? '<span class="status status-yellow">Partially synced</span>' : '<span class="status status-green">Synced</span>'}<button type="button" class="btn-outlined">Resync</button><button type="button" class="btn-outlined">Rollback</button></div></div><div class="synder-list-block">`;
  if (attn) {
    h += `<div class="alert alert-warning" style="flex-direction:column;align-items:stretch;gap:8px;margin-bottom:16px"><div style="display:flex;align-items:center;gap:10px"><span class="material-icons">warning</span><span class="alert-title" style="flex:1">Attention required: ${s.failed.length} product lines were skipped</span><button type="button" class="btn" data-a="retry">Retry</button></div>
<div style="color:var(--text-primary)">The journal entry and the other products synced. Retry posts only the skipped lines.</div>
<div class="table-wrap" style="background:#fff"><table class="synder-table"><thead><tr><th>Accounting item</th><th class="col-amount">Qty</th><th>Message</th></tr></thead><tbody>
${s.failed.map((f) => `<tr><td>${esc(itemOf(f.item).name)}<span class="cell-subtext">${esc(itemOf(f.item).sku)}</span></td><td class="col-amount">${fmt(f.qty)}</td><td style="white-space:normal">${esc(errorText(f))}</td></tr>`).join('')}
</tbody></table></div><div class="text-secondary" style="font-size:12px">Draft wording (FDD open item OI2).</div></div>`;
  }
  h += `<h2 class="text-subtitle1" style="margin:8px 0">Linked entities</h2>
<div class="doc-card"><div class="doc-card-head"><div><div class="font-500">Journal entry JE-${s.id === 's1' ? '1042' : s.id === 's2' ? '1041' : '1040'}</div><div class="kv">${on ? 'No Summary COGS lines: the inventory documents book the cost' : 'Includes Summary COGS lines'}</div></div><span class="status status-green">Synced</span></div></div>`;
  if (on) {
    const lines = s.lines.slice();
    if (S.retried && s.failed) s.failed.forEach((f) => lines.push({ item: f.item, sold: Math.abs(f.qty), ret: 0 }));
    buildDocs(lines, s.id === 's1' ? '0012' : s.id === 's2' ? '0011' : '0010').forEach((d) => { h += docCard(d); });
    if (s.delta) {
      h += `<h2 class="text-subtitle1" style="margin:16px 0 8px">Synced adjustment · ${s.delta.date}</h2><p class="text-secondary" style="margin:0 0 8px">A late sale arrived after this summary was posted. Only the difference was posted. The earlier documents were not touched.</p>`;
      buildDocs(s.delta.lines, '0013').forEach((d) => { h += docCard(d); });
    }
    if (s.notMapped && s.notMapped.length) {
      h += `<div class="alert alert-info mt-8"><span class="material-icons">info</span><span>Not mapped, no quantity posted: ${s.notMapped.map((n) => `${esc(prodOf(n.p).name)} (${esc(prodOf(n.p).sku || 'No SKU')}), ${n.sold} sold`).join('; ')}. Map them on the Mapping page.</span><button type="button" class="btn-text" data-a="goMapping">Open Mapping</button></div>`;
    }
    h += `<p class="text-secondary mt-8" style="font-size:12px">Sold and returned: ${S.separate ? 'Separate increase and decrease documents' : 'Net per item'} (Settings › Products and services). Example quantities.</p>`;
  }
  return h + '</div>';
}

// ---------------------------------------------------------------- Settings
function acctPicker(disabled) {
  const sel = S.adjAcct;
  let h = `<div class="form-field"><label class="form-label req" for="adj-btn">Inventory adjustment account</label><div class="picker">
<button type="button" id="adj-btn" class="select picker-btn" data-a="${disabled ? 'noop' : 'acctDD'}" ${disabled ? 'disabled' : ''} aria-haspopup="listbox" style="${S.acctErr ? 'border-color:var(--color-red)' : ''}">${sel ? esc(sel) : '<span style="color:var(--text-placeholder)">Select account</span>'}</button>`;
  if (S.acctDD) {
    h += `<div class="dropdown-menu show" role="listbox"><div class="dd-head">Cost of Goods Sold accounts</div>${S.accts.map((a) => `<button type="button" class="dropdown-item dd-opt" data-a="pickAcct" data-id="${esc(a)}"><span>${esc(a)}</span><span class="text-secondary">Cost of Goods Sold</span></button>`).join('')}
<div class="dropdown-divider"></div><button type="button" class="dropdown-item dd-add" data-a="createAcct"><span class="material-icons" style="font-size:20px">add</span>Create new account</button></div>`;
  }
  h += `</div><div class="form-hint">This account will be used to adjust inventory in case of shrinkage or different write-offs</div>`;
  if (S.acctErr) h += `<div class="err-text"><span class="material-icons">error</span>${esc(S.acctErr)}</div>`;
  return h + '</div>';
}
function qtySettingBox() {
  if (!featureVisible()) return '';
  const acct = esc(ledgerName());
  const eligible = L().eligible;
  const q = isQbo();
  const desc = q
    ? `When enabled, each summary also moves quantity on hand in ${acct}: one inventory adjustment is posted next to the journal entry. Map your products to ${acct} items on the Mapping page.`
    : `When enabled, each summary also moves quantity on hand in Xero: a credit note for quantities sold and a $0 bill for quantities returned to stock, next to the journal entry. Map your products to Xero items on the Mapping page.`;
  let h = `<div class="set-box"><div class="set-box-head"><div style="display:flex;gap:8px;align-items:center"><span class="font-500">Quantities sold</span><span class="badge-new">New</span></div><div class="text-secondary">${desc}</div></div>`;
  if (q && eligible) h += `<div class="set-sub">${acctPicker(false)}</div>`;
  if (!q) h += `<div class="set-sub text-secondary" style="display:flex;gap:8px;align-items:flex-start"><span class="material-icons" style="font-size:18px">info</span><span>No account to choose. Each line uses the item's own inventory asset account and COGS account in Xero.</span></div>`;
  h += `<div class="set-row ${eligible ? '' : 'disabled'}"><div><div>Sync quantities sold</div>${eligible ? '' : `<div style="font-size:12px;line-height:16px;margin-top:2px;color:var(--text-secondary)">Not available for this QuickBooks company: inventory adjustments through the API need a US company on QuickBooks Plus or Advanced.</div>`}</div>
<button type="button" class="toggle ${featureOn() ? 'on' : ''}" role="switch" aria-checked="${featureOn()}" aria-label="Sync quantities sold" data-a="toggleQty" ${eligible ? '' : 'disabled'}></button></div>`;
  if (featureOn()) {
    h += `<div class="set-row"><div><div>Post sold and returned quantities separately</div><div class="text-secondary" style="font-size:12px;line-height:16px;margin-top:2px">${S.separate
      ? 'On: separate increase and decrease documents. Example: 2 sold and 10 returned post as −2 in a decrease document and +10 in an increase document.'
      : 'Off: net per item. Example: 2 sold and 10 returned post as +8. One document per direction.'}</div></div>
<button type="button" class="toggle ${S.separate ? 'on' : ''}" role="switch" aria-checked="${S.separate}" aria-label="Post sold and returned quantities separately" data-a="toggleSep"></button></div>`;
    h += `<div class="set-sub" style="display:flex;flex-direction:column;gap:8px">
<div class="alert alert-warning"><span class="material-icons">warning</span><span>Summary COGS is off. The inventory adjustment replaces the COGS entry, so Summary COGS would book the cost twice.</span></div>
<div class="alert alert-warning"><span class="material-icons">warning</span><span>Set opening quantities in your accounting before the first summary syncs.</span></div>
<div style="display:flex;align-items:center;gap:8px"><span class="lock-note"><span class="material-icons">lock</span>Per-product grouping is on and locked while this setting is on.</span><button type="button" class="btn-text" data-a="section" data-id="mapping">Settings › Mapping</button></div>
<div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap"><span>${mappedCount()} of ${PRODUCTS.length} products have an accounting item. The others get no quantity posted.</span><button type="button" class="btn-outlined" data-a="goMapping">Go to Mapping</button></div></div>`;
  }
  return h + '</div>';
}
function cogsBox() {
  const locked = featureOn();
  let h = `<div class="set-box"><div class="set-box-head"><div class="font-500">COGS</div></div>`;
  if (locked) h += `<div class="set-sub"><div class="alert alert-info"><span class="material-icons">lock</span><span>Turned off and locked while Sync quantities sold is on. The inventory adjustment replaces the COGS entry, so Summary COGS would book the cost twice.</span></div></div>`;
  INTEGRATIONS.forEach((i) => {
    const v = S.cogs[i.id];
    h += `<div class="set-row ${locked ? 'disabled' : ''}"><span style="display:inline-flex;align-items:center;gap:8px"><span aria-hidden="true" style="width:20px;height:20px;border-radius:4px;display:inline-flex;align-items:center;justify-content:center;color:#fff;font-weight:700;font-size:14px;background:${i.logo[1]}">${i.logo[0]}</span>${esc(i.label)}</span>
<button type="button" class="toggle ${v ? 'on' : ''}" role="switch" aria-checked="${v}" aria-label="COGS for ${esc(i.label)}" data-a="toggleCogs" data-id="${i.id}" ${locked ? 'disabled' : ''}></button></div>`;
  });
  return h + '</div>';
}
function settingsPage() {
  const sec = S.section;
  let body = '';
  if (sec === 'ps') {
    body = `<h2 class="set-title">Products and services</h2><p class="set-desc">Use this feature to track the costs of the goods you're selling and map those costs to the relevant accounts in your books. <a class="link" href="#" data-a="noop">Learn more</a></p>
${cogsBox()}
<div class="set-box"><div class="set-box-head"><div class="font-500">Unverified products</div><div class="text-secondary">When enabled, summaries with unverified products will be flagged as 'Attention required' and won't sync until those products are verified on the Products and services tab.</div></div><div class="set-row"><span>Block sync for summaries with unverified products</span><button type="button" class="toggle" role="switch" aria-checked="false" data-a="noop" aria-label="Block sync for summaries with unverified products"></button></div></div>
${qtySettingBox()}`;
  } else if (sec === 'mapping') {
    const lock = featureOn();
    const g = S.grouping;
    const row = (key, label, extra, disabled) => `<div class="set-row ${disabled ? 'disabled' : ''}"><div><div>${label}</div>${extra || ''}</div><button type="button" class="toggle ${g[key] ? 'on' : ''}" role="switch" aria-checked="${g[key]}" aria-label="${label}" data-a="toggleGroup" data-id="${key}" ${disabled ? 'disabled' : ''}></button></div>`;
    body = `<h2 class="set-title">Mapping</h2><p class="set-desc">Customize mapping for your needs: make it more or less detailed and map the categories you need for your specific accounting flow.</p>
<div class="set-box"><div class="set-box-head"><div class="font-500">Grouping settings</div><div class="text-secondary">How summary lines are grouped for mapping.</div></div>
${row('product', 'Group by product name/SKU', lock ? '<span class="lock-note"><span class="material-icons">lock</span>Locked on while Sync quantities sold is on. Quantities are counted per product.</span>' : '', lock)}
${row('category', 'Group by product category', lock ? '<span class="lock-note">Not available while grouping by product name/SKU is locked on.</span>' : '', lock)}
${row('region', 'Group by region', '', false)}</div>`;
  } else {
    body = `<h2 class="set-title">General</h2><p class="set-desc">Unchanged in this prototype. See Products and services and Mapping.</p>`;
  }
  const nav = (id, label) => `<button type="button" class="navbtn ${sec === id ? 'active' : ''}" data-a="section" data-id="${id}">${label}</button>`;
  return `<div class="overlay overlay--below-bar"><div class="overlay-header"><div class="overlay-header-left"><button type="button" class="btn-icon" aria-label="Close settings" data-a="closeSettings"><span class="material-icons">close</span></button><span class="overlay-header-divider"></span><span class="overlay-header-title">Settings (My Great Bread)</span></div></div>
<div class="overlay-body" style="display:flex;gap:48px;flex-wrap:wrap"><div style="flex:0 0 220px;padding-top:8px">${nav('general', 'General')}${nav('mapping', 'Mapping')}${nav('ps', 'Products and services')}<div class="navbtn" style="margin-top:40px">Go to Organization settings</div></div>
<div style="flex:999 1 480px;min-width:0;max-width:760px;padding-top:8px">${body}</div></div></div>`;
}

// ---------------------------------------------------------------- modals
function modal() {
  const m = S.modal; if (!m) return '';
  const wrap = (title, body, footer, size) => `<div class="synder-overlay"><div class="modal ${size || 'modal-md'}" role="dialog" aria-label="${esc(title)}"><div class="synder-modal-header"><span>${title}</span><button type="button" class="modal-close" aria-label="Close" data-a="closeModal"><span class="material-icons">close</span></button></div><div class="synder-modal-body">${body}</div><div class="synder-modal-footer">${footer}</div></div></div>`;
  if (m.type === 'confirmOn') {
    const items = [];
    if (m.grouping) items.push('<li>Per-product grouping stays on and locked while Sync quantities sold is on, because quantities are counted per product. Changing the grouping may require additional mapping.</li>');
    if (m.cogs) items.push('<li>Summary COGS will be turned off for all integrations. The inventory adjustment replaces the COGS entry, so Summary COGS would book the cost twice.</li>');
    return wrap('Turn on Sync quantities sold?', `<p style="margin:0 0 8px">${m.grouping ? 'This will also turn on per-product grouping.' : 'Summary COGS will be turned off.'}</p><ul style="margin:0;padding-left:20px;color:var(--text-secondary)">${items.join('')}</ul>`,
      '<button type="button" class="btn-outlined" data-a="closeModal">Cancel</button><button type="button" class="btn" data-a="confirmOn">Confirm</button>', 'modal-confirm');
  }
  if (m.type === 'choose') {
    const blocks = m.ids.map((pid) => {
      const p = prodOf(pid);
      return `<div class="choose-block"><div class="font-500">${esc(p.name)} <span class="text-secondary" style="font-weight:400">· ${esc(p.sku || 'No SKU')} · ${esc(integ(p.src).label)}</span></div><div class="text-secondary" style="margin:2px 0 4px">${candidates(p).length} items match. Choose one.</div>
${candidates(p).map((it) => `<label class="cand"><input type="radio" name="c-${pid}" data-a="choose" data-id="${pid}|${it.id}" ${m.picks[pid] === it.id ? 'checked' : ''}><span>${esc(it.name)}<span class="cell-subtext">${esc(it.sku)} · On hand ${fmt(it.oh)}</span></span></label>`).join('')}</div>`;
    }).join('');
    const n = Object.keys(m.picks).length;
    return wrap('Choose an item', `<p style="margin:0 0 4px">${m.found ? `${m.found} product${m.found === 1 ? '' : 's'} matched one item and ${m.found === 1 ? 'is' : 'are'} now mapped. ` : ''}These products match several items in ${esc(ledgerName())}. Nothing is saved for a product until you choose.</p>${blocks}`,
      `<button type="button" class="btn-outlined" data-a="closeModal">Skip for now</button><button type="button" class="btn" data-a="applyChoices" ${n ? '' : 'disabled'}>Use selected (${n})</button>`);
  }
  if (m.type === 'createAcct') {
    return wrap('Create new account', `<div style="display:flex;flex-direction:column;gap:16px"><div class="form-field"><label class="form-label req" for="na-name">Account name</label><input class="input" id="na-name" value="${esc(m.name)}"></div>
<div class="form-field"><label class="form-label" for="na-type">Account type</label><input class="input" id="na-type" value="Cost of Goods Sold" readonly style="background:var(--color-grey-5)"></div>
<div class="form-field"><label class="form-label" for="na-detail">Detail type</label><select class="select" id="na-detail">${QBO_DETAIL_TYPES.map((d) => `<option>${esc(d)}</option>`).join('')}</select></div></div>`,
      '<button type="button" class="btn-outlined" data-a="closeModal">Cancel</button><button type="button" class="btn" data-a="doCreateAcct">Create</button>');
  }
  if (m.type === 'dims') {
    const on = featureOn();
    const d = (label, checked, note, locked) => `<label class="dropdown-item" style="cursor:${locked ? 'default' : 'pointer'}"><input class="checkbox" type="checkbox" ${checked ? 'checked' : ''} ${locked ? 'disabled' : ''}><span style="flex:1">${label}</span>${note ? `<span class="text-secondary" style="font-size:12px">${note}</span>` : ''}</label>`;
    return wrap('Dimensions', `<div>${d('Account', true, 'Required', true)}${isQbo() ? d('Class', false) + d('Location', false) : d('Tracking category', false)}${d('Tax code', false)}
${featureVisible() ? d('Accounting item <span class="sidebar-badge">New</span>', on, on ? 'On while Sync quantities sold is on' : 'Turns on with Sync quantities sold', true) : ''}</div>`,
      '<button type="button" class="btn-outlined" data-a="closeModal">Cancel</button><button type="button" class="btn" data-a="closeModal">Apply</button>');
  }
  if (m.type === 'guide') {
    return wrap('How to demo', `<div class="guide"><p style="margin:0">Sample company My Great Bread. All names, SKUs and amounts are invented. Built to FDD v3 (draft).</p><ol>
<li><b>Settings</b> (sidebar › Settings › Products and services). Pick an Inventory adjustment account (QBO), then turn on <b>Sync quantities sold</b>. Try the toggle without an account first to see the required message.</li>
<li>The confirm dialog turns on per-product grouping and turns off Summary COGS. COGS toggles lock; Settings › Mapping shows grouping locked on.</li>
<li><b>Mapping</b> (sidebar › Mappings list). Accounting item is a new column on the Sales rows. Click <b>Find products</b>: single matches are used right away; products with several matches open <b>Choose an item</b>; no match stays blank and shows that no quantity will be posted.</li>
<li><b>Summaries</b> › Dec 5 › See details: Attention required with skipped lines and Retry. Dec 4 shows a synced adjustment for a late sale. Flip "Post sold and returned quantities separately" in Settings and reopen a summary to see the documents change.</li>
<li>Switch the demo ledger in the top bar: QBO (non-US) shows the toggle disabled with a reason; Xero has no account picker and posts a credit note and a $0 bill; Sage / NetSuite / Puzzle hides the setting.</li></ol></div>`,
      '<button type="button" class="btn" data-a="closeModal">Got it</button>');
  }
  return '';
}

// ---------------------------------------------------------------- render
function render() {
  const app = document.getElementById('app');
  const focusId = document.activeElement && document.activeElement.id;
  const caret = focusId && document.activeElement.selectionStart;
  let h = protoBar();
  if (S.page === 'settings') h += settingsPage();
  else {
    h += `<div class="synder-app"><header class="topbar topbar--app"><div class="topbar-org"><span class="sidebar-org-avatar">MG</span><span class="topbar-org-name">My Great Bread</span><span class="material-icons">expand_more</span></div><div class="topbar-right"><span class="text-secondary" style="margin-right:16px">Accounting: ${esc(L().id === 'other' ? 'Sage Intacct (also NetSuite, Puzzle)' : ledgerName() + (S.ledger === 'qbonu' ? ' (UK company)' : S.ledger === 'qbo' ? ' (US, Plus)' : ''))}</span><div class="topbar-balance"><span>Balance:</span> <b>10,000</b></div></div></header>
<div class="synder-layout">${sidebar()}<main class="synder-page">${S.page === 'summaries' ? summariesPage() : mappingPage()}</main></div></div>`;
  }
  h += modal();
  if (S.toast) h += `<div class="synder-toast-stack"><div class="synder-toast synder-toast-${S.toast.kind}"><span class="material-icons">${S.toast.kind === 'success' ? 'check_circle' : 'info'}</span><span>${esc(S.toast.text)}</span></div></div>`;
  app.innerHTML = h;
  document.title = 'DIS-507 · ' + (S.page === 'settings' ? 'Settings' : S.page === 'summaries' ? 'Summaries' : 'Mapping') + ' · Sync quantities sold';
  const f = focusId && document.getElementById(focusId);
  if (f) { f.focus(); if (typeof caret === 'number' && f.setSelectionRange) try { f.setSelectionRange(caret, caret); } catch (e) { /* not a text input */ } }
}
function setHash() {
  const h = '#' + S.page;
  if (location.hash !== h) history.replaceState(null, '', location.pathname + location.search + h);
}
function pageFromHash() {
  const h = (location.hash || '').replace('#', '');
  return h === 'summaries' || h === 'settings' ? h : 'mapping';   // #ignat and anything else open Mapping
}

// ---------------------------------------------------------------- actions
function turnOnNow() {
  S.on = true; S.grouping.product = true; S.grouping.category = false;
  S.cogs = { Shopify: false, Amazon: false };
  S.modal = null; S.acctErr = '';
  flash('Sync quantities sold is on. Map your products on the Mapping page.');
}
const A = {
  noop() {},
  noProducts() { flash('Products and services page is unchanged in this iteration. Mapping happens on the Mapping page.', 'info'); },
  guide() { S.modal = { type: 'guide' }; },
  resetAll() { S = freshState({ ledger: S.ledger, page: S.page }); },
  ledger(id) { const keep = { on: S.on, map: S.map, grouping: S.grouping, cogs: S.cogs, adjAcct: S.adjAcct, accts: S.accts, separate: S.separate, retried: S.retried };
    S.ledger = id; S.dd = null; S.acctDD = false; S.acctErr = ''; S.modal = null; Object.assign(S, keep);
    if (!L().eligible) S.cogs = { Shopify: true, Amazon: true };
    else if (S.on) S.cogs = { Shopify: false, Amazon: false };
    if (S.page === 'settings') S.section = 'ps'; },
  goMapping() { S.page = 'mapping'; S.sumSel = null; },
  goSummaries() { S.page = 'summaries'; S.sumSel = null; },
  goSettings() { S.back = S.page === 'settings' ? 'mapping' : S.page; S.page = 'settings'; S.section = 'ps'; S.modal = null; },
  closeSettings() { S.page = S.back || 'mapping'; S.acctDD = false; },
  section(id) { S.section = id; S.acctDD = false; if (S.page !== 'settings') { S.back = S.page; S.page = 'settings'; } },
  closeModal() { S.modal = null; },
  closeDD() { S.dd = null; S.ddq = ''; S.acctDD = false; },
  // settings
  acctDD() { S.acctDD = !S.acctDD; },
  pickAcct(a) { S.adjAcct = a; S.acctDD = false; S.acctErr = ''; },
  createAcct() { S.acctDD = false; S.modal = { type: 'createAcct', name: 'Cost of Goods Sold - Inventory' }; },
  doCreateAcct() { const el = document.getElementById('na-name'); const n = (el && el.value.trim()) || 'New COGS account';
    if (!S.accts.includes(n)) S.accts.push(n); S.adjAcct = n; S.acctErr = ''; S.modal = null; flash(n + ' was created in QuickBooks Online and selected.'); },
  toggleQty() {
    if (!L().eligible) return;
    if (S.on) {
      S.on = false;
      flash('Sync quantities sold is off. Per-product grouping is unlocked and stays on. COGS stays off until you turn it on.', 'info');
      return;
    }
    if (isQbo() && !S.adjAcct) { S.acctErr = 'Choose an Inventory adjustment account first.'; return; }
    const cogsOn = INTEGRATIONS.some((i) => S.cogs[i.id]);
    if (!S.grouping.product || cogsOn) { S.modal = { type: 'confirmOn', grouping: !S.grouping.product, cogs: cogsOn }; return; }
    turnOnNow();
  },
  confirmOn() { turnOnNow(); },
  toggleSep() { S.separate = !S.separate; },
  toggleCogs(id) { if (featureOn()) return; S.cogs[id] = !S.cogs[id]; },
  toggleGroup(k) {
    if (featureOn() && (k === 'product' || k === 'category')) return;
    S.grouping[k] = !S.grouping[k];
    if (k === 'product' && S.grouping.product) S.grouping.category = false;
    if (k === 'category' && S.grouping.category) S.grouping.product = false;
  },
  // mapping
  dims() { S.modal = { type: 'dims' }; },
  onlyNot() { S.onlyNot = !S.onlyNot; },
  onlyNotOn() { S.onlyNot = true; },
  openItem(id) { S.dd = id; S.ddq = ''; setTimeout(() => { const el = document.getElementById('dd-q'); if (el) el.focus(); }, 0); },
  pickItem(itemId) { S.drafts[S.dd] = itemId; S.dd = null; S.ddq = ''; },
  clearItem() { S.drafts[S.dd] = ''; S.dd = null; S.ddq = ''; },
  saveMap() { const n = nChanges(); PRODUCTS.forEach((p) => { if (changed(p.id)) { if (S.drafts[p.id]) S.map[p.id] = S.drafts[p.id]; else delete S.map[p.id]; } }); S.drafts = {}; flash('Saved ' + n + ' mapping' + (n === 1 ? '' : 's') + '.'); },
  findProducts() {
    if (!S.grouping.product) { flash('Turn on per-product grouping first.', 'info'); return; }
    let found = 0; const several = []; let none = 0;
    PRODUCTS.forEach((p) => {
      if (value(p.id)) return;                    // already mapped: unchanged (FDD 1.3 scenario 4)
      const c = candidates(p);
      if (c.length === 1) { S.map[p.id] = c[0].id; delete S.drafts[p.id]; found += 1; }
      else if (c.length > 1) several.push(p.id);
      else none += 1;
    });
    if (several.length) S.modal = { type: 'choose', ids: several, picks: {}, found };
    else if (found || none) flash(`Find products: ${found} mapped${none ? `, ${none} with no match (map them by hand)` : ''}.`);
    else flash('Every product already has an accounting item.', 'info');
  },
  choose(v) { const [pid, iid] = v.split('|'); S.modal.picks[pid] = iid; },
  applyChoices() { const picks = S.modal.picks; const n = Object.keys(picks).length; Object.keys(picks).forEach((pid) => { S.map[pid] = picks[pid]; delete S.drafts[pid]; }); S.modal = null; flash(n + ' product' + (n === 1 ? '' : 's') + ' mapped.'); },
  // summaries
  openSummary(id) { S.sumSel = id; },
  closeSummary() { S.sumSel = null; },
  retry() { S.retried = true; flash('Retry posted the skipped lines. Attention required is cleared.'); }
};
document.addEventListener('click', (e) => {
  if ((S.dd || S.acctDD) && !e.target.closest('.item-cell, .picker')) { S.dd = null; S.ddq = ''; S.acctDD = false; render(); return; }
  const el = e.target.closest('[data-a]');
  if (!el || el.disabled) return;
  if (el.tagName === 'A' || el.tagName === 'BUTTON') e.preventDefault();
  const fn = A[el.dataset.a];
  if (fn) { fn(el.dataset.id); setHash(); render(); }
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'dd-q') { S.ddq = e.target.value; render(); }
  else if (e.target.id === 'map-q') { S.q = e.target.value; render(); }
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { S.dd = null; S.acctDD = false; S.modal = null; render(); } });
window.addEventListener('hashchange', () => { const p = pageFromHash(); if (p !== S.page) { if (p === 'settings') { S.back = S.page; } S.page = p; S.sumSel = null; render(); } });

S = freshState({ page: pageFromHash() });
setHash();
render();
})();
