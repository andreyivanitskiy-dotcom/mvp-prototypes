/* DIS-507 · Sync quantities sold · static prototype (sample data only).
 * Built to FDD v3 (draft): Accounting Item as a dimension in the expanded Mapping row, Find products
 * with a scalable search, settings with warnings, and summary results with Attention required. */
(function () {
'use strict';

// ---------------------------------------------------------------- sample data
const LEDGERS = {
  qbo:   { id: 'qbo',   name: 'QuickBooks Online', short: 'QBO', eligible: true },
  qbonu: { id: 'qbonu', name: 'QuickBooks Online', short: 'QBO (non-US)', eligible: false },
  xero:  { id: 'xero',  name: 'Xero', short: 'Xero', eligible: true },
  other: { id: 'other', name: 'Sage Intacct', short: 'Sage / NetSuite / Puzzle', eligible: false, hidden: true }
};
// Hand-made accounting items (used by the summary examples and the first products).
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
const CATEGORIES = {
  Bread: { pre: 'BRD', nouns: ['Focaccia', 'Ciabatta', 'Brioche', 'Pretzel', 'Bagel', 'Naan', 'Pita', 'Cornbread', 'Challah'], sizes: ['400g', '600g', 'Large', 'Mini'] },
  Coffee: { pre: 'COF', nouns: ['Costa Rica', 'Sumatra', 'Rwanda', 'Peru', 'Honduras', 'Mexico', 'Java', 'Panama', 'Burundi'], sizes: ['250g', '500g', '1kg'] },
  Pastry: { pre: 'PST', nouns: ['Eclair', 'Danish', 'Scone', 'Muffin', 'Cinnamon Roll', 'Palmier', 'Tart', 'Brownie', 'Cookie Tin'], sizes: ['Box of 4', 'Box of 12', 'Single'] },
  Bakeware: { pre: 'BKW', nouns: ['Loaf Pan', 'Dough Scraper', 'Banneton', 'Cooling Rack', 'Pastry Brush', 'Scoring Lame', 'Dutch Oven', 'Sheet Pan', 'Rolling Pin'], sizes: ['Small', 'Medium', 'Steel'] },
  Merch: { pre: 'MRC', nouns: ['Apron', 'Tote Bag', 'Mug', 'Cap', 'T-shirt', 'Tea Towel', 'Sticker Pack', 'Poster', 'Recipe Book'], sizes: ['Black', 'Cream', 'Navy'] },
  Subscriptions: { pre: 'SUB', nouns: ['Weekly Box', 'Monthly Box', 'Coffee Club', 'Bread Club', 'Pastry Club', 'Office Box', 'Family Box', 'Starter Box', 'Premium Box'], sizes: ['Plan A', 'Plan B', 'Plan C'] }
};
const CAT_NAMES = Object.keys(CATEGORIES);
const SRC = ['Shopify', 'Amazon', 'Square'];
const INTEGRATIONS = [
  { id: 'Shopify', label: 'my_great_bread (Shopify)', logo: ['S', '#95BF47'] },
  { id: 'Amazon', label: 'my_great_bread (Amazon)', logo: ['a', '#FF9900'] },
  { id: 'Square', label: 'London (Square)', logo: ['■', '#1A1A1A'] }
];
const COGS_TOGGLES = INTEGRATIONS.slice(0, 2);
// Synder products. The first ten are hand-made; the rest are generated so the list needs real pagination.
const PRODUCTS = [
  { id: 'p1', name: 'Sourdough loaf 800 g', sku: 'SD-800', src: 'Shopify', cat: 'Bread' },
  { id: 'p2', name: 'Sourdough loaf 800 g', sku: 'SD-800', src: 'Amazon', cat: 'Bread' },
  { id: 'p3', name: 'Rye loaf', sku: 'RYE-700', src: 'Shopify', cat: 'Bread' },
  { id: 'p4', name: 'Baguette', sku: 'BAG-01', src: 'Shopify', cat: 'Bread' },
  { id: 'p5', name: 'Croissants, box of 6', sku: 'CRO-6', src: 'Shopify', cat: 'Pastry' },
  { id: 'p6', name: 'Bread knife', sku: 'KNIFE-1', src: 'Amazon', cat: 'Bakeware' },
  { id: 'p7', name: 'Coffee beans 250 g', sku: 'CF-250', src: 'Shopify', cat: 'Coffee' },
  { id: 'p8', name: 'Linen bread bag', sku: 'BAG-LIN', src: 'Shopify', cat: 'Bakeware' },
  { id: 'p9', name: 'Starter kit', sku: 'KIT-START', src: 'Shopify', cat: 'Bakeware' },
  { id: 'p10', name: 'Gift card $50', sku: '', src: 'Shopify', cat: 'Merch' }
];
const LEDGER_ITEMS = ITEMS.slice();           // every item in the (fake) ledger: searched "server-side", never rendered in full
(function generate() {
  for (let k = 0; k < 62; k += 1) {
    const cat = CAT_NAMES[k % CAT_NAMES.length]; const c = CATEGORIES[cat];
    const name = c.nouns[Math.floor(k / CAT_NAMES.length) % c.nouns.length] + ' ' + c.sizes[k % c.sizes.length];
    const sku = c.pre + '-' + (100 + k);
    PRODUCTS.push({ id: 'p' + (11 + k), name, sku, src: SRC[k % SRC.length], cat, gw: k % 3 === 2 ? 'Card payments' : 'Online Sales' });
    if (k % 9 === 4) continue;                                   // not found in the ledger
    const copies = k % 8 === 3 ? 2 + (k % 3) : 1;                // several items share the SKU
    for (let j = 0; j < copies; j += 1) {
      LEDGER_ITEMS.push({ id: 'g' + k + '-' + j, name: name + (j ? [' (old)', ' (bundle)', ' (wholesale)'][j - 1] : ''), sku, oh: (k * 7 + j * 5) % 60, cost: 1 + (k % 9) });
    }
  }
  const adj = ['Heritage', 'Artisan', 'Classic', 'Seasonal', 'Organic', 'Rustic', 'Deluxe', 'Everyday'];
  const things = ['Flour 5kg', 'Yeast Pack', 'Butter Block', 'Sugar 1kg', 'Salt Jar', 'Oat Bar', 'Jam Jar', 'Honey Pot', 'Cocoa Tin', 'Cheese Wedge', 'Olive Oil', 'Seed Mix', 'Tea Box', 'Napkins', 'Gift Box', 'Candle'];
  for (let n = 0; n < 340; n += 1) {
    LEDGER_ITEMS.push({ id: 'f' + n, name: adj[n % adj.length] + ' ' + things[Math.floor(n / adj.length) % things.length] + (n >= 128 ? ' ' + (Math.floor(n / 128) + 1) : ''), sku: 'ITM-' + (1000 + n), oh: (n * 3) % 80, cost: 1 + (n % 7) });
  }
})();
const SEARCH_TOP = 8;                      // the server returns at most this many matches
const QBO_DETAIL_TYPES = ['Supplies & Materials - COGS', 'Other Costs of Services - COS', 'Shipping, Freight & Delivery - COS', 'Equipment Rental - COS'];
const BASE_ACCTS = ['Inventory Shrinkage', 'Supplies & Materials - COGS', 'Shipping, Freight & Delivery - COS'];
const COGS_ACCT = 'Cost of Goods Sold';
const PER_PAGE = [10, 25, 50];

const fmt = (n) => Number(n).toLocaleString('en-US');
const money = (n) => (n < 0 ? '−$' : '$') + Math.abs(n).toFixed(2);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const itemOf = (id) => LEDGER_ITEMS.find((x) => x.id === id);
const prodOf = (id) => PRODUCTS.find((x) => x.id === id);
const integ = (id) => INTEGRATIONS.find((x) => x.id === id);

// ---------------------------------------------------------------- state
let S;
let toastTimer; let searchTimer;
function acctList(has) { return (has ? [COGS_ACCT] : []).concat(BASE_ACCTS); }
function freshState(keep) {
  const k = keep || {};
  return {
    ledger: k.ledger || 'qbo',
    page: k.page || 'mapping',
    section: 'ps',
    on: false,                 // Sync quantities sold
    grouping: { product: false, category: true, region: false },
    cogs: { Shopify: true, Amazon: true },
    hasCogsAcct: true,         // demo switch: does the QBO company have an account named "Cost of Goods Sold"?
    adjAcct: '',               // QBO Inventory adjustment account (chosen only after the setting is on)
    accts: acctList(true),
    separate: false,           // false = Net per item, true = Separate increase and decrease documents
    map: { p1: 'i1', p2: 'i1', p3: 'i2' },   // saved: productId -> itemId
    drafts: {},                // unsaved changes on the Mapping page
    run: null,                 // result of Find products: { matched, status:{pid}, cand:{pid:[itemId]} }
    filter: 'all',             // all | unmapped | choice | none
    q: '', pageNo: 1, perPage: 25, exp: {}, sel: {},
    dd: null, ddq: '', ddLoading: false, ddRes: null,
    acctDD: false,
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
const acctMissing = () => featureOn() && isQbo() && !S.adjAcct;

function flash(text, kind) {
  S.toast = { text, kind: kind || 'success' };
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { S.toast = null; render(); }, 5000);
}
const value = (pid) => (Object.prototype.hasOwnProperty.call(S.drafts, pid) ? S.drafts[pid] : (S.map[pid] || ''));
const changed = (pid) => Object.prototype.hasOwnProperty.call(S.drafts, pid) && S.drafts[pid] !== (S.map[pid] || '');
const nChanges = () => PRODUCTS.filter((p) => changed(p.id)).length;
const mappedCount = () => PRODUCTS.filter((p) => value(p.id)).length;

// Find products: ONLY exactly one SKU match is used. Several SKU matches need a choice. No SKU match: not found.
const skuMatches = (p) => (p.sku ? LEDGER_ITEMS.filter((i) => i.sku.toLowerCase() === p.sku.toLowerCase()) : []);
// Simulated server-side search: top N by name or SKU, plus the total count.
function serverSearch(q) {
  const t = q.trim().toLowerCase();
  if (!t) return { total: LEDGER_ITEMS.length, top: [], empty: true };
  const all = LEDGER_ITEMS.filter((i) => i.name.toLowerCase().includes(t) || i.sku.toLowerCase().includes(t));
  return { total: all.length, top: all.slice(0, SEARCH_TOP) };
}

// ---------------------------------------------------------------- shell
function protoBar() {
  const seg = (act, cur, opts) => `<span class="proto-seg">${opts.map(([v, label]) => `<button type="button" class="${cur === v ? 'on' : ''}" data-a="${act}" data-id="${v}">${label}</button>`).join('')}</span>`;
  return `<div class="proto-bar">
<a class="proto-link" href="../../">All prototypes</a>
<b>DIS-507 · Sync quantities sold</b>
<span>Demo ledger:</span>${seg('ledger', S.ledger, [['qbo', 'QBO (US)'], ['qbonu', 'QBO (non-US)'], ['xero', 'Xero'], ['other', 'Sage / NetSuite / Puzzle']])}
${S.ledger === 'qbo' ? `<span>Account "Cost of Goods Sold" exists:</span>${seg('hasCogs', String(S.hasCogsAcct), [['true', 'Yes'], ['false', 'No']])}` : ''}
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
const classValue = (r) => (r.integ === 'Square' ? 'Physical Retail:London H…' : r.integ === 'Amazon' ? 'Online:Marketplace' : 'Online:Webshop');
function mappingRows() {
  const rows = [
    { id: 'm-inv', group: 'Invoices', sub: 'Accounts Receivable', gw: 'Online Sales', cat: '', integ: 'Shopify', acct: '1100 - Accounts Receivable (A/R)' },
    { id: 'm-clr', group: 'Clearing', sub: 'Clearing', gw: 'Online Sales', cat: '', integ: 'Shopify', acct: '1250 - Shopify Clearing' },
    { id: 'm-fee', group: 'Fees', sub: 'Commissions and Fees', gw: 'Online Sales', cat: '', integ: 'Shopify', acct: '6120 - Merchant Fees' }
  ];
  const sales = []; const refunds = [];
  if (S.grouping.product) {
    PRODUCTS.forEach((p) => {
      sales.push({ id: 'ms-' + p.id, group: 'Sales', sub: 'Income', gw: p.gw || 'Online Sales', cat: p.cat, integ: p.src, acct: '4000 - ' + p.cat + ' Sales', product: p });
      refunds.push({ id: 'mr-' + p.id, group: 'Refunds', sub: 'Income', gw: p.gw || 'Online Sales', cat: p.cat, integ: p.src, acct: '4900 - Refunds to Customers', product: p, refund: true });
    });
  } else {
    const seen = {};
    PRODUCTS.forEach((p) => { seen[p.cat + '|' + p.src + '|' + (p.gw || 'Online Sales')] = p; });
    Object.keys(seen).sort().forEach((key) => {
      const p = seen[key];
      sales.push({ id: 'ms-' + key, group: 'Sales', sub: 'Income', gw: p.gw || 'Online Sales', cat: p.cat, integ: p.src, acct: '4000 - ' + p.cat + ' Sales' });
      refunds.push({ id: 'mr-' + key, group: 'Refunds', sub: 'Income', gw: p.gw || 'Online Sales', cat: p.cat, integ: p.src, acct: '4900 - Refunds to Customers', refund: true });
    });
  }
  return rows.concat(sales, refunds);
}
function productState(p) {          // for the row hint
  if (value(p.id)) return 'mapped';
  if (S.run && S.run.status[p.id]) return S.run.status[p.id];
  return 'unmapped';
}
function filterCounts() {
  const c = { choice: 0, none: 0, unmapped: 0 };
  PRODUCTS.forEach((p) => { const st = productState(p); if (st === 'choice') c.choice += 1; else if (st === 'none') c.none += 1; if (st !== 'mapped') c.unmapped += 1; });
  return c;
}
function itemDropdown(p) {
  const it = value(p.id) ? itemOf(value(p.id)) : null;
  const kind = isQbo() ? 'Inventory' : 'Tracked';
  const opt = (x) => `<button type="button" class="dropdown-item dd-opt" role="option" data-a="pickItem" data-id="${x.id}"><span>${esc(x.name)}</span><span class="text-secondary">${esc(x.sku)} · ${kind} · On hand ${fmt(x.oh)}</span></button>`;
  const pinned = (S.run && S.run.cand[p.id]) ? S.run.cand[p.id].map(itemOf) : [];
  let h = `<div class="dd-search"><input class="input" id="dd-q" placeholder="Search all ${fmt(LEDGER_ITEMS.length)} items by name or SKU" value="${esc(S.ddq)}" aria-label="Search accounting items" autocomplete="off"></div>
<div class="dropdown-menu show" role="listbox">`;
  if (pinned.length) h += `<div class="dd-head">${pinned.length} matches for SKU ${esc(p.sku)}</div>${pinned.map(opt).join('')}<div class="dropdown-divider"></div>`;
  h += `<div class="dd-head">${isQbo() ? 'All items of type Inventory' : 'All items with Track inventory on'}</div>`;
  if (S.ddLoading) h += `<div class="dd-note"><span class="spinner" style="width:16px;height:16px"></span>Searching ${esc(ledgerName())}…</div>`;
  else if (!S.ddq.trim()) h += `<div class="dd-note">Type a name or SKU to search. Results come from ${esc(ledgerName())}, not from a list loaded here.</div>`;
  else if (S.ddRes) {
    if (!S.ddRes.top.length) h += `<div class="dd-note">No items match "${esc(S.ddq)}".</div>`;
    else {
      h += S.ddRes.top.map(opt).join('');
      h += `<div class="dd-note">${S.ddRes.total > SEARCH_TOP ? `Showing ${SEARCH_TOP} of ${fmt(S.ddRes.total)} matches. Keep typing to narrow.` : `${S.ddRes.total} match${S.ddRes.total === 1 ? '' : 'es'}.`}</div>`;
    }
  }
  if (it) h += `<div class="dropdown-divider"></div><button type="button" class="dropdown-item dd-add" style="color:var(--text-primary)" data-a="clearItem"><span class="material-icons" style="font-size:20px">close</span>Clear accounting item</button>`;
  return h + '</div>';
}
function dimField(label, inner, extra) {
  return `<div class="dim-field"><div class="dim-label">${label}</div>${inner}${extra || ''}</div>`;
}
function expandedPanel(r, on) {
  const p = r.product;
  const classLabel = isQbo() ? 'Class' : 'Tracking category';
  let h = `<div class="dim-panel">`;
  h += dimField(classLabel, `<div class="dim-box"><span class="dim-val">${esc(classValue(r))}</span><span class="material-icons dim-x" aria-label="Clear">close</span><span class="dim-sep"></span><span class="material-icons dim-arrow">expand_more</span></div>`);
  if (on && p && !r.refund) {
    const v = value(p.id); const it = v ? itemOf(v) : null; const st = productState(p);
    let box;
    if (S.dd === p.id) box = `<div class="dim-box open">${itemDropdown(p)}</div>`;
    else box = `<button type="button" class="dim-box dim-btn" data-a="openItem" data-id="${p.id}" aria-haspopup="listbox" aria-label="Accounting item for ${esc(p.name)}"><span class="dim-val ${it ? '' : 'ph'}">${it ? esc(it.name) : 'Select item'}</span>${it ? '<span class="material-icons dim-x" data-a="clearItemNow" data-id="' + p.id + '" aria-label="Clear">close</span><span class="dim-sep"></span>' : ''}<span class="material-icons dim-arrow">expand_more</span></button>`;
    let sub = '';
    if (it) sub = `<span class="cell-subtext">${esc(it.sku)} · On hand ${fmt(it.oh)}${changed(p.id) ? ' · Not saved' : ''}</span>`;
    else if (st === 'choice') sub = `<span class="cell-subtext" style="color:var(--color-yellow)">${S.run.cand[p.id].length} items match SKU ${esc(p.sku)}. Open the list to choose one.</span>`;
    else if (st === 'none') sub = `<span class="cell-subtext" style="color:var(--color-yellow)">Not found in ${esc(ledgerName())}. Search for an item. No quantity will be posted until you map it.</span>`;
    else sub = `<span class="cell-subtext" style="color:var(--color-yellow)">Not mapped. No quantity will be posted.</span>`;
    h += dimField('Accounting item <span class="sidebar-badge" style="margin-left:0">New</span>', box, S.dd === p.id ? '' : sub);
  } else if (on && p && r.refund) {
    h += dimField('Accounting item <span class="sidebar-badge" style="margin-left:0">New</span>', `<div class="dim-box" style="background:transparent;border-style:dashed"><span class="dim-val ph">Set on the Sales row of this product</span></div>`);
  }
  return h + '</div>';
}
function pager(total) {
  const pages = Math.max(1, Math.ceil(total / S.perPage));
  const cur = Math.min(S.pageNo, pages);
  const from = total ? (cur - 1) * S.perPage + 1 : 0; const to = Math.min(total, cur * S.perPage);
  const nums = []; const want = new Set([1, pages, cur - 1, cur, cur + 1]);
  for (let i = 1; i <= pages; i += 1) if (want.has(i)) nums.push(i);
  let btns = ''; let prev = 0;
  nums.forEach((n) => { if (n - prev > 1) btns += '<span style="padding:0 4px">…</span>'; btns += `<button type="button" data-a="gotoPage" data-id="${n}" ${n === cur ? 'aria-current="page"' : ''}>${n}</button>`; prev = n; });
  return `<div class="synder-pagination synder-pagination--spaced"><span class="synder-pagination-rows">Rows per page: <select id="pp" aria-label="Rows per page">${PER_PAGE.map((n) => `<option ${n === S.perPage ? 'selected' : ''}>${n}</option>`).join('')}</select></span>
<span class="synder-pagination-range">${from}-${to} of ${fmt(total)}</span>
<span class="synder-pagination-pages"><button type="button" data-a="gotoPage" data-id="${cur - 1}" ${cur <= 1 ? 'disabled' : ''} aria-label="Previous page"><span class="material-icons">chevron_left</span></button>${btns}<button type="button" data-a="gotoPage" data-id="${cur + 1}" ${cur >= pages ? 'disabled' : ''} aria-label="Next page"><span class="material-icons">chevron_right</span></button></span></div>`;
}
function mappingPage() {
  const acct = esc(ledgerName());
  const on = featureOn();
  const rows = mappingRows();
  const q = S.q.trim().toLowerCase();
  const fc = filterCounts();
  let h = `<div class="synder-page-header"><div class="synder-page-header-text"><h1 class="synder-page-title">Mappings list</h1>
<p class="synder-page-subtitle">Create mappings between transactions and your Chart of Accounts${on ? `, and between the products you sell and your ${acct} items` : ''}.</p></div>
<div class="synder-page-actions">${on ? `<button type="button" class="btn-outlined" data-a="findProducts"><span class="material-icons" style="font-size:18px;margin-right:4px">search</span>Find products</button>` : ''}
<button type="button" class="btn-outlined" data-a="dims">Dimensions</button><button type="button" class="btn-outlined">Export CSV</button>
${nChanges() ? `<button type="button" class="btn" data-a="saveMap">Save changes (${nChanges()})</button>` : ''}</div></div><div class="synder-list-block">`;

  if (featureVisible() && !S.on) {
    h += `<div class="alert alert-info mb-12"><span class="material-icons">inventory_2</span><span style="flex:1">New: sync quantities sold to ${acct}, not only money. Turn it on in Settings › Products and services.</span><button type="button" class="btn-text" data-a="goSettings">Open settings</button></div>`;
  }
  if (on && !S.run && fc.unmapped) {
    h += `<div class="alert alert-warning mb-12"><span class="material-icons">warning</span><span style="flex:1">${fc.unmapped} of ${PRODUCTS.length} products have no accounting item. No quantity will be posted for them. Click Find products, or expand a row and pick an Accounting item.</span><button type="button" class="btn-text" data-a="setFilter" data-id="unmapped">Show only not mapped</button></div>`;
  }
  if (on && S.run) {
    const chip = (id, label, n) => `<button type="button" class="chip-btn ${S.filter === id ? 'on' : ''}" data-a="setFilter" data-id="${id}">${label}${n === undefined ? '' : ' <b>' + n + '</b>'}</button>`;
    h += `<div class="alert alert-info mb-12" style="flex-wrap:wrap"><span class="material-icons">travel_explore</span><span style="flex:1;min-width:280px"><b>${S.run.matched} matched · ${fc.choice} need a choice · ${fc.none} not found</b><br>Products with exactly one SKU match were mapped. For the others, expand the row and use the Accounting item dropdown. Unmapped products get no quantity posted.</span><span style="display:inline-flex;gap:8px">${chip('choice', 'Needs a choice', fc.choice)}${chip('none', 'Not found', fc.none)}${chip('all', 'All')}</span></div>`;
  }
  h += `<div class="synder-filter-bar" style="margin-bottom:12px"><div class="synder-filter-bar-fields">
<div class="form-field" style="width:260px"><label class="form-label" for="map-q">Product name/SKU</label><input class="input input-search" id="map-q" placeholder="Search" value="${esc(S.q)}"></div>
</div></div>`;
  if (nChanges()) h += `<div class="alert alert-info mb-8"><span class="material-icons">info</span><span>${nChanges()} unsaved change${nChanges() === 1 ? '' : 's'}. Click Save changes to apply them.</span></div>`;

  const list = rows.filter((r) => {
    const p = r.product;
    if (q && !(p && (p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q)))) return false;
    if (on && S.filter !== 'all') {
      if (!p || r.refund) return false;
      const st = productState(p);
      if (S.filter === 'unmapped') return st !== 'mapped';
      return st === S.filter;
    }
    return true;
  });
  const total = list.length;
  const pages = Math.max(1, Math.ceil(total / S.perPage));
  if (S.pageNo > pages) S.pageNo = pages;
  const pageRows = list.slice((S.pageNo - 1) * S.perPage, S.pageNo * S.perPage);
  const pg = S.grouping.product;
  const colN = 9 + (pg ? 1 : 0) - 1;
  const allSel = pageRows.length > 0 && pageRows.every((r) => S.sel[r.id]);
  h += `<div class="table-wrap" style="overflow:visible"><table class="synder-table table--lg map-table"><thead><tr>
<th class="col-chev"></th><th class="col-check"><input class="checkbox" type="checkbox" aria-label="Select all on page" data-a="selAll" ${allSel ? 'checked' : ''}></th>
<th>Group</th><th>Account subtype</th><th>Payment gateway</th><th>Product category</th>${pg ? '<th>Product name/SKU</th>' : ''}<th>Integration</th><th>Account</th></tr></thead><tbody>`;
  pageRows.forEach((r) => {
    const p = r.product;
    const open = !!S.exp[r.id];
    const st = p ? productState(p) : 'mapped';
    const attn = on && p && !r.refund && st !== 'mapped';
    const cls = p && changed(p.id) && !r.refund ? 'row-changed' : attn ? 'row-attn' : '';
    const ig = integ(r.integ);
    let hint = '';
    if (on && p && !r.refund) {
      if (st === 'choice') hint = `<span class="status status-yellow" style="margin-left:6px">${S.run.cand[p.id].length} matches</span>`;
      else if (st === 'none') hint = `<span class="status status-grey" style="margin-left:6px">Not found</span>`;
    }
    h += `<tr class="${cls} ${open ? 'row-open' : ''}"><td class="col-chev"><button type="button" class="btn-icon" data-a="toggleRow" data-id="${r.id}" aria-expanded="${open}" aria-label="${open ? 'Collapse' : 'Expand'} row"><span class="material-icons">${open ? 'expand_less' : 'expand_more'}</span></button></td>
<td class="col-check"><input class="checkbox" type="checkbox" aria-label="Select row" data-a="sel" data-id="${r.id}" ${S.sel[r.id] ? 'checked' : ''}></td>
<td>${r.group}</td><td style="white-space:nowrap">${r.sub} <span class="material-icons help-icon">help_outline</span></td><td>${r.gw}</td><td>${esc(r.cat || '')}</td>
${pg ? `<td>${p ? `${esc(p.name)}${hint}<span class="cell-subtext">${esc(p.sku || 'No SKU')}</span>` : '<span class="na">All products</span>'}</td>` : ''}
<td><span style="display:inline-flex;align-items:center;gap:8px;white-space:nowrap"><span aria-hidden="true" style="width:20px;height:20px;border-radius:4px;display:inline-flex;align-items:center;justify-content:center;color:#fff;font-weight:700;font-size:14px;background:${ig.logo[1]}">${ig.logo[0]}</span>${esc(ig.label)}</span></td>
<td><select class="select" style="width:240px" aria-label="Account"><option>${esc(r.acct)}</option><option>4010 - Other Sales</option></select></td></tr>`;
    if (open) h += `<tr class="exp-row"><td colspan="${colN + 1}" style="padding:0;border-top:0">${expandedPanel(r, on)}</td></tr>`;
  });
  h += '</tbody></table>';
  if (!total) h += `<div class="empty-state"><div class="material-icons empty-state-icon">check_circle</div><div class="empty-state-title">${S.filter === 'all' ? 'No mappings match these filters' : 'Nothing in this list'}</div></div>`;
  h += pager(total) + '</div>';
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
  if (acctMissing()) h += `<div class="alert alert-warning mb-12"><span class="material-icons">warning</span><span style="flex:1">No Inventory adjustment account is chosen, so no inventory adjustments are posted. Journal entries still sync.</span><button type="button" class="btn-text" data-a="goSettings">Choose account</button></div>`;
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
  if (acctMissing()) {
    h += `<div class="alert alert-warning mt-8"><span class="material-icons">warning</span><span style="flex:1">Nothing was posted for quantities: no Inventory adjustment account is chosen in Settings.</span><button type="button" class="btn-text" data-a="goSettings">Choose account</button></div>`;
  } else if (on) {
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
// ---------------------------------------------------------------- Settings
function acctPicker() {
  const sel = S.adjAcct; const miss = !sel;
  let h = `<div class="form-field"><label class="form-label req" for="adj-btn">Inventory adjustment account</label><div class="picker">
<button type="button" id="adj-btn" class="select picker-btn" data-a="acctDD" aria-haspopup="listbox" style="${miss ? 'border-color:var(--color-red)' : ''}">${sel ? esc(sel) : '<span style="color:var(--text-placeholder)">Select account</span>'}</button>`;
  if (S.acctDD) {
    h += `<div class="dropdown-menu show" role="listbox"><div class="dd-head">Cost of Goods Sold accounts</div>${S.accts.map((a) => `<button type="button" class="dropdown-item dd-opt" data-a="pickAcct" data-id="${esc(a)}"><span>${esc(a)}</span><span class="text-secondary">Cost of Goods Sold</span></button>`).join('')}
<div class="dropdown-divider"></div><button type="button" class="dropdown-item dd-add" data-a="createAcct"><span class="material-icons" style="font-size:20px">add</span>Create new account</button></div>`;
  }
  h += `</div><div class="form-hint">This account will be used to adjust inventory in case of shrinkage or different write-offs</div>`;
  if (miss) h += `<div class="err-text"><span class="material-icons">error</span>Choose an Inventory adjustment account. Until you do, no inventory adjustments are posted.</div>`;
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
  h += `<div class="set-row ${eligible ? '' : 'disabled'}"><div><div>Sync quantities sold</div>${eligible ? '' : `<div style="font-size:12px;line-height:16px;margin-top:2px;color:var(--text-secondary)">Not available for this QuickBooks company: inventory adjustments through the API need a US company on QuickBooks Plus or Advanced.</div>`}</div>
<button type="button" class="toggle ${featureOn() ? 'on' : ''}" role="switch" aria-checked="${featureOn()}" aria-label="Sync quantities sold" data-a="toggleQty" ${eligible ? '' : 'disabled'}></button></div>`;
  if (featureOn() && q) h += `<div class="set-sub">${acctPicker()}</div>`;
  if (featureOn() && !q) h += `<div class="set-sub text-secondary" style="display:flex;gap:8px;align-items:flex-start"><span class="material-icons" style="font-size:18px">info</span><span>No account to choose. Each line uses the item's own inventory asset account and COGS account in Xero.</span></div>`;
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
  COGS_TOGGLES.forEach((i) => {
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
    if (m.category) items.push('<li>Group by product category will be turned off. You can group mapping either by product/SKU or by product category.</li>');
    if (m.cogs) items.push('<li>Summary COGS will be turned off for all integrations. The inventory adjustment replaces the COGS entry, so Summary COGS would book the cost twice.</li>');
    return wrap('Turn on Sync quantities sold?', `<p style="margin:0 0 8px">${m.grouping ? 'This will also turn on per-product grouping.' : 'Summary COGS will be turned off.'}</p><ul style="margin:0;padding-left:20px;color:var(--text-secondary)">${items.join('')}</ul>`,
      '<button type="button" class="btn-outlined" data-a="closeModal">Cancel</button><button type="button" class="btn" data-a="confirmOn">Confirm</button>', 'modal-confirm');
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
    return wrap('Dimensions', `<div>${d('Account', true, 'Required', true)}${isQbo() ? d('Class', true) + d('Location', false) : d('Tracking category', true)}${d('Tax code', false)}
${featureVisible() ? d('Accounting item <span class="sidebar-badge">New</span>', on, on ? 'Shown in the expanded row' : 'Turns on with Sync quantities sold', true) : ''}</div>`,
      '<button type="button" class="btn-outlined" data-a="closeModal">Cancel</button><button type="button" class="btn" data-a="closeModal">Apply</button>');
  }
  if (m.type === 'guide') {
    return wrap('How to demo', `<div class="guide"><p style="margin:0">Sample company My Great Bread. All names, SKUs and amounts are invented. Built to FDD v3 (draft).</p><ol>
<li><b>Settings</b> (sidebar › Settings › Products and services). The "Quantities sold" box has the description and the <b>Sync quantities sold</b> toggle. QBO: no account picker yet. Turn the toggle on.</li>
<li>The confirm dialog explains that per-product grouping turns on (and category grouping off) and Summary COGS turns off. After <b>Confirm</b>: COGS toggles lock, and below the toggle the required <b>Inventory adjustment account</b> picker appears, preselected with "Cost of Goods Sold". In the top bar set "Account Cost of Goods Sold exists: No" first, to see it empty with the required error (and summaries posting nothing).</li>
<li><b>Mapping</b> (sidebar › Mappings list). The table follows the real page: chevron, checkbox, Group, Account subtype, Payment gateway, Product category, Integration, Account, paging at the bottom (72 products, so several pages). <b>Expand a row</b> (chevron): the grey panel shows Class and, with the setting on, the new <b>Accounting item</b> dropdown next to it.</li>
<li>Click <b>Find products</b>. Only products with exactly one SKU match are mapped. The banner shows "matched · need a choice · not found" with the filters Needs a choice / Not found / All. Rows with several SKU matches show a "3 matches" tag.</li>
<li>Expand a "matches" row and open Accounting item: the matches are pinned on top, with a search box below. Type (for example "flour" or "ITM-10"): a short loading state, then only the top 8 results and "Keep typing to narrow". Not-found rows get the same search without pinned matches. Choose, then <b>Save changes</b>.</li>
<li><b>Summaries</b> › Dec 5 › See details: Attention required with skipped lines and Retry. Dec 4 shows a synced adjustment for a late sale. Flip "Post sold and returned quantities separately" in Settings to see the documents change.</li>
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
  if (isQbo() && !S.adjAcct && S.accts.includes(COGS_ACCT)) S.adjAcct = COGS_ACCT;   // preselect "Cost of Goods Sold" if it exists
  S.modal = null; S.pageNo = 1;
  flash(isQbo() && !S.adjAcct ? 'Sync quantities sold is on. Choose an Inventory adjustment account.' : 'Sync quantities sold is on. Map your products on the Mapping page.');
}
function closeDD() { S.dd = null; S.ddq = ''; S.ddLoading = false; S.ddRes = null; S.acctDD = false; clearTimeout(searchTimer); }
const A = {
  noop() {},
  noProducts() { flash('Products and services page is unchanged in this iteration. Mapping happens on the Mapping page.', 'info'); },
  guide() { S.modal = { type: 'guide' }; },
  resetAll() { S = freshState({ ledger: S.ledger, page: S.page }); },
  ledger(id) {
    const keep = { on: S.on, map: S.map, drafts: S.drafts, run: S.run, grouping: S.grouping, cogs: S.cogs, adjAcct: S.adjAcct, hasCogsAcct: S.hasCogsAcct, accts: S.accts, separate: S.separate, retried: S.retried, exp: S.exp };
    S.ledger = id; closeDD(); S.modal = null; Object.assign(S, keep);
    if (!L().eligible) S.cogs = { Shopify: true, Amazon: true };
    else if (S.on) S.cogs = { Shopify: false, Amazon: false };
    if (S.page === 'settings') S.section = 'ps';
  },
  hasCogs(v) { S.hasCogsAcct = v === 'true'; S.accts = acctList(S.hasCogsAcct).concat(S.accts.filter((a) => !BASE_ACCTS.includes(a) && a !== COGS_ACCT));
    if (S.adjAcct && !S.accts.includes(S.adjAcct)) S.adjAcct = '';
    if (S.on && isQbo() && !S.adjAcct && S.hasCogsAcct) S.adjAcct = COGS_ACCT; },
  goMapping() { S.page = 'mapping'; S.sumSel = null; },
  goSummaries() { S.page = 'summaries'; S.sumSel = null; },
  goSettings() { S.back = S.page === 'settings' ? 'mapping' : S.page; S.page = 'settings'; S.section = 'ps'; S.modal = null; },
  closeSettings() { S.page = S.back || 'mapping'; S.acctDD = false; },
  section(id) { S.section = id; S.acctDD = false; if (S.page !== 'settings') { S.back = S.page; S.page = 'settings'; } },
  closeModal() { S.modal = null; },
  // settings
  acctDD() { S.acctDD = !S.acctDD; },
  pickAcct(a) { S.adjAcct = a; S.acctDD = false; },
  createAcct() { S.acctDD = false; S.modal = { type: 'createAcct', name: S.accts.includes(COGS_ACCT) ? 'Cost of Goods Sold - Inventory' : COGS_ACCT }; },
  doCreateAcct() { const el = document.getElementById('na-name'); const n = (el && el.value.trim()) || 'New COGS account';
    if (!S.accts.includes(n)) S.accts.push(n); S.adjAcct = n; S.modal = null; flash(n + ' was created in QuickBooks Online and selected.'); },
  toggleQty() {
    if (!L().eligible) return;
    if (S.on) {
      S.on = false; S.dd = null;
      flash('Sync quantities sold is off. Per-product grouping is unlocked and stays on. COGS stays off until you turn it on.', 'info');
      return;
    }
    const cogsOn = COGS_TOGGLES.some((i) => S.cogs[i.id]);
    if (!S.grouping.product || cogsOn) { S.modal = { type: 'confirmOn', grouping: !S.grouping.product, category: S.grouping.category, cogs: cogsOn }; return; }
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
    S.pageNo = 1;
  },
  // mapping
  dims() { S.modal = { type: 'dims' }; },
  setFilter(f) { S.filter = f; S.pageNo = 1; },
  toggleRow(id) { if (S.exp[id]) { delete S.exp[id]; closeDD(); } else S.exp[id] = true; },
  sel(id) { S.sel[id] = !S.sel[id]; },
  selAll() { const rows = visiblePageRowIds(); const on = !rows.every((i) => S.sel[i]); rows.forEach((i) => { S.sel[i] = on; }); },
  gotoPage(n) { S.pageNo = Math.max(1, Number(n)); closeDD(); },
  openItem(id) { closeDD(); S.dd = id; setTimeout(() => { const el = document.getElementById('dd-q'); if (el) el.focus(); }, 0); },
  pickItem(itemId) { S.drafts[S.dd] = itemId; closeDD(); },
  clearItem() { S.drafts[S.dd] = ''; closeDD(); },
  clearItemNow(pid) { S.drafts[pid] = ''; closeDD(); },
  saveMap() { const n = nChanges(); PRODUCTS.forEach((p) => { if (changed(p.id)) { if (S.drafts[p.id]) S.map[p.id] = S.drafts[p.id]; else delete S.map[p.id]; } }); S.drafts = {}; flash('Saved ' + n + ' mapping' + (n === 1 ? '' : 's') + '.'); },
  findProducts() {
    if (!S.grouping.product) { flash('Turn on per-product grouping first.', 'info'); return; }
    const run = { matched: 0, status: {}, cand: {} };
    PRODUCTS.forEach((p) => {
      if (value(p.id)) return;                    // already mapped: unchanged (FDD 1.3 scenario 4)
      const c = skuMatches(p);
      if (c.length === 1) { S.map[p.id] = c[0].id; delete S.drafts[p.id]; run.matched += 1; }
      else if (c.length > 1) { run.status[p.id] = 'choice'; run.cand[p.id] = c.map((x) => x.id); }
      else run.status[p.id] = 'none';
    });
    S.run = run; S.filter = 'all'; S.pageNo = 1;
    const ch = Object.keys(run.status).filter((k) => run.status[k] === 'choice').length;
    flash(`Find products: ${run.matched} matched, ${ch} need a choice, ${Object.keys(run.status).length - ch} not found.`);
  },
  // summaries
  openSummary(id) { S.sumSel = id; },
  closeSummary() { S.sumSel = null; },
  retry() { S.retried = true; flash('Retry posted the skipped lines. Attention required is cleared.'); }
};
function visiblePageRowIds() { return Array.from(document.querySelectorAll('input[data-a="sel"]')).map((el) => el.dataset.id); }
document.addEventListener('click', (e) => {
  if ((S.dd || S.acctDD) && !e.target.closest('.dim-box.open, .picker')) { closeDD(); render(); return; }
  const el = e.target.closest('[data-a]');
  if (!el || el.disabled) return;
  if (el.tagName === 'A' || el.tagName === 'BUTTON') e.preventDefault();
  const fn = A[el.dataset.a];
  if (fn) { fn(el.dataset.id); setHash(); render(); }
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'dd-q') {
    S.ddq = e.target.value; S.ddRes = null;
    clearTimeout(searchTimer);
    if (S.ddq.trim()) {
      S.ddLoading = true;
      searchTimer = setTimeout(() => { S.ddLoading = false; S.ddRes = serverSearch(S.ddq); render(); }, 450);   // simulated server round trip
    } else S.ddLoading = false;
    render();
  } else if (e.target.id === 'map-q') { S.q = e.target.value; S.pageNo = 1; render(); }
});
document.addEventListener('change', (e) => { if (e.target.id === 'pp') { S.perPage = Number(e.target.value); S.pageNo = 1; render(); } });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeDD(); S.modal = null; render(); } });
window.addEventListener('hashchange', () => { const p = pageFromHash(); if (p !== S.page) { if (p === 'settings') { S.back = S.page; } S.page = p; S.sumSel = null; render(); } });

S = freshState({ page: pageFromHash() });
setHash();
render();
})();
