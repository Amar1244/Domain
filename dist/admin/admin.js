'use strict';
// HiNexus admin. All data comes from /api/admin/* (worker/admin.js); nothing is kept in the browser.
// Anything a visitor or client typed is added with textContent, never as HTML.
// Layout and styles follow the approved preview design (admin.css).

const view = document.getElementById('view');
const STAGES = {new: 'New', contacted: 'Contacted', quoted: 'Quoted', won: 'Won', lost: 'Lost', spam: 'Spam'};
const STAGE_TONE = {new: 'blue', contacted: 'orange', quoted: 'violet', won: 'green', lost: '', spam: 'red'};
const WORK = {not_started: 'Not started', in_progress: 'In progress', client_review: 'Client review', submitted: 'Submitted', completed: 'Completed'};
const WORK_TONE = {not_started: '', in_progress: 'blue', client_review: 'violet', submitted: 'orange', completed: 'green'};
const KINDS = {advance: 'Advance', part: 'Part payment', final: 'Final payment'};
const SOURCES = {enquiry: 'Website form', chat: 'Chat', manual: 'Added by hand'};
const SERVICES = ['Website development', 'Software & Chatbots', 'AI Applications', 'AI Automations', 'Still deciding', 'AI', 'Other'];
const METHODS = ['UPI', 'Bank', 'Cash', 'Other'];
const OPEN = ['new', 'contacted', 'quoted'];

// ---- Small helpers ----

function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props || {})) {
    if (value == null || value === false) continue;
    if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else if (key === 'class') el.className = value;
    else el.setAttribute(key, value === true ? '' : value);
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid != null && kid !== false) el.append(kid instanceof Node ? kid : String(kid));
  }
  return el;
}

// Fixed icon shapes from the design (no user text goes in here).
const ICONS = {
  dash: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  people: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-4"/><circle cx="9" cy="7" r="4"/><path d="M16 3a4 4 0 0 1 0 8"/>',
  client: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M6 16a3 3 0 0 1 6 0m3-7h3m-3 5h3"/>',
  box: '<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18m-11 0v2h4v-2"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  bill: '<path d="M6 3h8l4 4v14H6V3Zm8 0v5h4m-9 4h6m-6 4h6"/>',
  cash: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01m11.99 0h.01"/>',
  chart: '<path d="M3 3v18h18M8 16v-3m5 3V9m5 7V5"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .4 1.9l.1.1a2 2 0 0 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.4 1.7 1.7 0 0 0-1.1 1.6v.1a2 2 0 0 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.6 1.7 1.7 0 0 0-1.9.4l-.1.1a2 2 0 0 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .4-1.9 1.7 1.7 0 0 0-1.6-1.1h-.1a2 2 0 0 1 0-4h.1a1.7 1.7 0 0 0 1.6-1.1 1.7 1.7 0 0 0-.4-1.9l-.1-.1a2 2 0 0 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.4 1.7 1.7 0 0 0 1.1-1.6v-.1a2 2 0 0 1 4 0v.1a1.7 1.7 0 0 0 1.1 1.6 1.7 1.7 0 0 0 1.9-.4l.1-.1a2 2 0 0 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.4 1.9 1.7 1.7 0 0 0 1.6 1.1h.1a2 2 0 0 1 0 4H21a1.7 1.7 0 0 0-1.6 1.1Z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  alert: '<path d="M12 8v5m0 3h.01"/><circle cx="12" cy="12" r="9"/>',
  print: '<path d="M6 9V3h12v6m-12 8H4a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2M6 14h12v7H6zM6 12h.01"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  note: '<path d="M4 4h16v12H8l-4 4z"/>',
  back: '<path d="M19 12H5m6-6-6 6 6 6"/>',
  trend: '<path d="m3 17 6-6 4 4 8-8"/><path d="M14 7h7v7"/>',
  trash: '<path d="M4 7h16M10 11v6m4-6v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  more: '<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>',
};
function icon(name, size = 17) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  for (const [k, v] of Object.entries({width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
    'stroke-width': 1.65, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true'})) svg.setAttribute(k, v);
  svg.innerHTML = ICONS[name] || '';
  return svg;
}

const inr = amount => '₹' + Number(amount || 0).toLocaleString('en-IN');
const when = stamp => stamp ? new Date(stamp.replace(' ', 'T') + 'Z').toLocaleString('en-IN', {
  timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit'
}) : '';
const day = date => date ? new Date(date + 'T00:00:00Z').toLocaleDateString('en-IN', {timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric'}) : '';
const dayOf = stamp => stamp ? new Date(new Date(stamp.replace(' ', 'T') + 'Z').getTime() + 330 * 60e3).toISOString().slice(0, 10) : '';
const monthName = month => new Date(month + '-01T00:00:00Z').toLocaleDateString('en-IN', {timeZone: 'UTC', month: 'short'});
const todayIndia = () => new Date(Date.now() + 330 * 60e3).toISOString().slice(0, 10);
const plural = (n, word, many) => `${n} ${n === 1 ? word : many || word + 's'}`;
const badge = (label, tone) => h('span', {class: 'badge ' + (tone || '')}, label);
const stageBadge = key => badge(STAGES[key] || key, STAGE_TONE[key]);
const workBadge = key => badge(WORK[key] || key, WORK_TONE[key]);
const link = (href, label, cls) => h('a', {class: cls || 'text-link', href}, label);
const sum = list => list.reduce((total, n) => total + (n || 0), 0);

// A missing agreed price means the balance is unknown, even when payments exist.
const balanceOf = deal => deal.agreed_amount == null ? null : Math.max(deal.agreed_amount - deal.received, 0);
const balanceCell = deal => deal.agreed_amount == null ? badge('Unknown', 'orange') : inr(balanceOf(deal));
const agreedCell = deal => deal.agreed_amount == null ? badge('Not set', 'orange') : inr(deal.agreed_amount);
const projectTitle = deal => deal.client_name || deal.business || deal.name || '(no name)';
const isOverdue = deal => deal.due_date && deal.due_date < todayIndia() && !['submitted', 'completed'].includes(deal.work_status);

function invoiceState(inv) {
  if (inv.status === 'void') return ['Void', ''];
  if (inv.status === 'draft') return ['Draft', ''];
  const due = Math.max(inv.total - inv.paid, 0);
  if (inv.total > 0 && due === 0) return ['Paid', 'green'];
  if (inv.due_date && inv.due_date < todayIndia()) return ['Overdue', 'red'];
  return inv.paid > 0 ? ['Part paid', 'orange'] : ['Unpaid', 'blue'];
}
const invoiceBadge = inv => badge(...invoiceState(inv));

function pagehead(kicker, title, desc, ...tools) {
  document.title = title + ' | HiNexus admin';
  return h('header', {class: 'pagehead'},
    h('div', {}, h('div', {class: 'section-kicker'}, kicker), h('h1', {}, title), desc ? h('p', {}, desc) : null),
    tools.length ? h('div', {class: 'action-row'}, tools) : null);
}
function panel(title, sub, body, action) {
  return h('section', {class: 'panel'},
    h('div', {class: 'panel-head'}, h('div', {}, h('h2', {}, title), sub ? h('p', {}, sub) : null), action || null), body);
}
const empty = message => h('p', {class: 'empty'}, message);
function stat(href, label, value, note, iconName, tone, noteClass) {
  return h('a', {class: 'stat', href},
    h('div', {class: 'stat-top'}, label, h('span', {class: 'stat-icon ' + (tone || '')}, icon(iconName))),
    h('div', {class: 'stat-value'}, value), h('span', {class: 'stat-note' + (noteClass ? ' ' + noteClass : '')}, note));
}
function queueItem(href, title, sub, iconName, tone, tag) {
  return h('a', {class: 'queue-item', href}, h('span', {class: 'tileicon ' + (tone || '')}, icon(iconName)),
    h('span', {class: 'queue-text'}, h('b', {}, title), h('span', {}, sub)), tag || null);
}
function table(headers, rows, caption) {
  if (!rows.length) return empty('Nothing to show yet.');
  return h('div', {class: 'table-scroll'}, h('table', {class: 'rows', 'aria-label': caption || 'Records'},
    h('thead', {}, h('tr', {}, headers.map(([label, money]) => h('th', {scope: 'col', class: money ? 'currency' : null}, label)))),
    h('tbody', {}, rows.map(cells => h('tr', {}, cells.map((cell, i) => h('td', {class: headers[i]?.[1] ? 'currency' : null}, cell)))))));
}
const field = (label, control, wide) => h('label', {class: wide ? 'span2' : null}, label, control);
function input(name, value, attrs) {
  const el = h('input', {name, ...attrs});
  el.value = value ?? '';
  return el;
}
const amountInput = (name, value, attrs) => input(name, value, {type: 'number', min: 0, max: 1000000000, step: 1, inputmode: 'numeric', ...attrs});
function textarea(name, value, attrs) {
  const el = h('textarea', {name, rows: 3, ...attrs});
  el.value = value ?? '';
  return el;
}
function select(name, options, value, attrs) {
  const el = h('select', {name, ...attrs}, options.map(([key, label]) => h('option', {value: key}, label)));
  el.value = value ?? '';
  return el;
}
function serviceSelect(value) {
  const options = SERVICES.includes(value) || !value ? SERVICES : [value, ...SERVICES];
  return select('service', [['', 'Not set'], ...options.map(s => [s, s])], value);
}

function toast(message) {
  const box = document.getElementById('toast');
  box.textContent = message;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { box.textContent = ''; }, 3400);
}

class SignedOut extends Error {}

async function api(path, body) {
  let response;
  try {
    response = await fetch('/api/admin/' + path, body === undefined
      ? {cache: 'no-store'}
      : {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)});
  } catch {
    throw new SignedOut('offline');
  }
  if (response.status === 503) throw new SignedOut('setup');
  if (response.status === 401 || !(response.headers.get('Content-Type') || '').includes('application/json')) throw new SignedOut('signin');
  const data = await response.json().catch(() => null);
  if (!response.ok || !data?.ok) {
    if (response.status === 409 && data?.message) throw new Error(data.message);
    throw new Error(response.status === 409 && data?.error === 'has_money' ? 'This lead has payments or invoices, so it can’t be deleted. Archive it instead.'
      : response.status === 400 ? 'Please check the details and try again.' : response.status === 404 ? 'That item no longer exists.' : 'Something went wrong. Please try again.');
  }
  return data;
}

function signInForm() {
  document.title = 'Sign in | HiNexus admin';
  document.body.classList.add('signed-out');
  const message = h('p', {class: 'form-error', role: 'alert'});
  const button = h('button', {type: 'submit', class: 'btn primary'}, 'Sign in');
  const form = h('form', {class: 'panel login'},
    h('img', {src: '/admin/hinexus-logo.png', alt: 'HiNexus', width: 150, height: 41}),
    h('h1', {}, 'Sign in'),
    h('div', {class: 'form-grid'},
      field('Username', input('username', '', {autocomplete: 'username', autocapitalize: 'none', spellcheck: 'false', required: true})),
      field('Password', input('password', '', {type: 'password', autocomplete: 'current-password', required: true}))),
    message,
    h('div', {class: 'dialog-actions'}, button));
  form.addEventListener('submit', async event => {
    event.preventDefault();
    button.disabled = true;
    message.textContent = '';
    try {
      const response = await fetch('/api/admin/login', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(Object.fromEntries(new FormData(form)))});
      if (response.ok) {
        document.body.classList.remove('signed-out');
        render.last = null;
        await render();
        return;
      }
      message.textContent = response.status === 429 ? 'Too many wrong tries. Wait 15 minutes, then try again.'
        : response.status === 401 ? 'Wrong username or password.' : 'Could not sign in. Please try again.';
    } catch {
      message.textContent = 'Could not reach the server. Check your connection and try again.';
    }
    form.elements.password.value = '';
    button.disabled = false;
  });
  return form;
}

async function signOut() {
  try { await fetch('/api/admin/logout', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: '{}'}); } catch { /* the page reloads either way */ }
  location.hash = '#/';
  location.reload();
}

function errorBox(error) {
  if (error instanceof SignedOut && error.message === 'signin') return signInForm();
  const message = error instanceof SignedOut
    ? error.message === 'setup' ? 'The admin sign-in is not set up yet. Add the three admin secrets to the Worker, then reload this page.'
      : 'Could not reach the server. Check your connection, then reload.'
    : error.message || 'Something went wrong.';
  return h('div', {class: 'callout'}, icon('alert'), h('span', {}, message, ' ',
    h('button', {type: 'button', class: 'btn small', onclick: () => location.reload()}, 'Reload')));
}

function fail(error) {
  if (error instanceof SignedOut) { closeDialog(); view.replaceChildren(errorBox(error)); }
  else toast(error.message || 'Something went wrong.');
}

// A button that stays disabled while its action runs.
function action(label, cls, run, iconName) {
  const button = h('button', {type: 'button', class: 'btn ' + (cls || '')}, iconName ? icon(iconName) : null, label);
  button.addEventListener('click', async () => {
    button.disabled = true;
    try { await run(); } catch (error) { fail(error); }
    button.disabled = false;
  });
  return button;
}

function onSubmit(form, run) {
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = form.querySelector('[type=submit]');
    if (button) button.disabled = true;
    try { await run(Object.fromEntries(new FormData(form)), form); } catch (error) { fail(error); }
    if (button) button.disabled = false;
  });
}

// Only the fields that differ from what is saved.
function changedFields(saved, data) {
  const changes = {};
  for (const [key, value] of Object.entries(data)) {
    if (String(saved[key] ?? '') !== String(value).trim()) changes[key] = value;
  }
  return changes;
}

// ---- Dialog and printing ----

const dialogBox = document.getElementById('dialog');
function openDialog(title, body, {wide = false} = {}) {
  dialogBox.classList.toggle('wide', wide);
  dialogBox.replaceChildren(
    h('div', {class: 'dialog-head'}, h('h2', {id: 'dialog-title'}, title),
      h('button', {type: 'button', class: 'btn', 'aria-label': 'Close', onclick: closeDialog}, icon('close'))),
    h('div', {class: 'dialog-body'}, body));
  if (!dialogBox.open) dialogBox.showModal();
  dialogBox.querySelector('input, select, textarea')?.focus();
}
function closeDialog() { if (dialogBox.open) dialogBox.close(); }

async function printDocument(paper) {
  const area = document.getElementById('print');
  area.replaceChildren(paper);
  for (const img of area.querySelectorAll('img')) { try { await img.decode(); } catch { /* print anyway */ } }
  window.print();
}

function paperDocument({title, number, settings, partyLabel, party, partyLines, dates, rows, totals, notes, isVoid}) {
  const s = settings || {};
  const brandName = s.business_name && s.business_name !== 'HiNexus' ? h('div', {class: 'paper-brand'}, s.business_name)
    : h('img', {class: 'invoice-logo', src: '/admin/hinexus-logo.png', alt: 'HiNexus', width: 154, height: 42});
  const from = [s.address, s.phone, s.email, s.website || 'hinexus.in', s.gstin ? 'GSTIN: ' + s.gstin : null].filter(Boolean).join('\n');
  return h('article', {class: 'paper'},
    h('div', {class: 'paper-top'},
      h('div', {}, brandName, h('small', {class: 'paper-lines'}, from)),
      h('div', {class: 'paper-title'}, h('h2', {}, title), h('strong', {}, number), isVoid ? h('div', {}, h('span', {class: 'void-stamp'}, 'VOID')) : null)),
    h('div', {class: 'paper-meta'},
      h('div', {}, h('h3', {}, partyLabel), h('b', {}, party), partyLines ? h('br') : null, partyLines ? h('small', {class: 'paper-lines'}, partyLines) : null),
      h('dl', {}, dates.flatMap(([label, value]) => [h('dt', {}, label), h('dd', {}, value)]))),
    h('table', {class: 'paper-items'},
      h('thead', {}, h('tr', {}, h('th', {scope: 'col'}, 'Services provided'), h('th', {scope: 'col', class: 'currency'}, 'Qty'),
        h('th', {scope: 'col', class: 'currency'}, 'Rate'), h('th', {scope: 'col', class: 'currency'}, 'Amount'))),
      h('tbody', {}, rows.map(r => h('tr', {}, h('td', {}, r.description), h('td', {class: 'currency'}, r.qty),
        h('td', {class: 'currency'}, inr(r.rate)), h('td', {class: 'currency'}, inr(r.qty * r.rate)))))),
    h('table', {class: 'paper-totals'}, h('tbody', {}, totals.map(([label, value]) => h('tr', {}, h('td', {}, label), h('td', {class: 'currency'}, value))))),
    notes.length ? h('div', {class: 'paper-note'}, notes.map(([label, value]) => h('p', {}, h('strong', {}, label + ': '), h('span', {class: 'paper-lines'}, value)))) : null);
}

// Issued invoices print the details saved when they were issued; drafts use today's.
function invoiceParts(detail) {
  const snap = detail.snapshot;
  return snap ? {client: snap.client?.name ? snap.client : null, deal: snap.deal, settings: snap.settings, frozen: snap.at}
    : {client: detail.client, deal: detail.deal, settings: detail.settings, frozen: null};
}
function invoicePaper(detail) {
  const {invoice: inv, items} = detail;
  const {client, deal, settings} = invoiceParts(detail);
  const due = Math.max(inv.total - inv.paid, 0);
  return paperDocument({
    title: inv.status === 'draft' ? 'Draft invoice' : 'Invoice', number: inv.number, settings, isVoid: inv.status === 'void',
    partyLabel: 'Bill to', ...billToParty(client, deal),
    dates: [['Issue date', day(inv.issue_date)], ['Due date', inv.due_date ? day(inv.due_date) : 'On receipt']],
    rows: items,
    totals: [['Invoice total', inr(inv.total)], ['Received', inr(inv.paid)], ['Balance due', inr(due)]],
    notes: [inv.terms ? ['Payment terms', inv.terms] : null, settings?.payment_details ? ['How to pay', settings.payment_details] : null].filter(Boolean),
  });
}

// A receipt shows this payment and where the whole project stands after it.
function receiptPaper({payment, deal, client, received_to_date: toDate, settings}) {
  const agreed = deal.agreed_amount;
  const totals = [['Amount received', inr(payment.amount)]];
  if (agreed != null) totals.push(['Project total', inr(agreed)], ['Received to date', inr(toDate)], ['Balance remaining', inr(Math.max(agreed - toDate, 0))]);
  else totals.push(['Received to date', inr(toDate)]);
  return paperDocument({
    title: 'Payment receipt', number: 'RCPT-' + String(payment.id).padStart(4, '0'), settings,
    partyLabel: 'Received from', ...billToParty(client, deal),
    dates: [['Date received', day(payment.paid_on)], ['Method', payment.method || 'Not recorded'], ...(payment.invoice_number ? [['Against invoice', payment.invoice_number]] : [])],
    rows: [{description: `${KINDS[payment.kind]} for ${deal.project_name || deal.service || 'the project'}`, qty: 1, rate: payment.amount}],
    totals,
    notes: payment.note ? [['Note', payment.note]] : [],
  });
}

// ---- Bill-to details, shared by invoices and receipts ----

const BILL_KEYS = ['name', 'business', 'phone', 'email', 'city'];
function billToParty(client, deal) {
  // The client record wins; anything it lacks comes from the original lead.
  const c = Object.fromEntries(BILL_KEYS.map(key => [key, client?.[key] || (key === 'name' ? projectTitle(deal) : deal[key])]));
  const name = c.name;
  return {party: name, partyLines: [c.business && c.business !== name ? c.business : null, c.phone, c.email, c.city, deal.project_name || deal.service]
    .filter(Boolean).join('\n')};
}
function billToFields(client, deal) {
  const value = key => client?.[key] || (key === 'name' ? projectTitle(deal) : deal[key]);
  return h('fieldset', {class: 'form-section'}, h('legend', {}, 'Bill to'),
    h('div', {class: 'form-grid'},
      field('Client name *', input('bill_name', value('name'), {maxlength: 100, required: true})),
      field('Business', input('bill_business', value('business'), {maxlength: 120})),
      field('Phone', input('bill_phone', value('phone'), {maxlength: 32, type: 'tel'})),
      field('Email', input('bill_email', value('email'), {maxlength: 200, type: 'email'})),
      field('City', input('bill_city', value('city'), {maxlength: 80}))),
    h('p', {class: 'form-note'}, client ? 'Changes here are saved to the client record, so every invoice and receipt uses them.'
      : 'This project has no client record, so these details are not saved.'));
}
async function saveBillTo(client, data) {
  if (!client) return;
  const changes = changedFields(client, Object.fromEntries(BILL_KEYS.map(key => [key, data['bill_' + key] ?? ''])));
  if (Object.keys(changes).length) await api('client-save', {id: client.id, changes});
}

// Editable invoice lines with a running total.
function lineEditor(items, onChange) {
  const lines = h('div', {});
  const addLine = item => {
    const row = h('div', {class: 'item-fields'},
      h('label', {}, 'Description', input('description', item?.description, {maxlength: 200, required: true})),
      h('label', {}, 'Qty', input('qty', item?.qty ?? 1, {type: 'number', min: 1, max: 10000, step: 1, required: true, inputmode: 'numeric'})),
      h('label', {}, 'Rate (₹)', amountInput('rate', item?.rate ?? '', {required: true})),
      h('button', {type: 'button', class: 'btn small quiet danger', 'aria-label': 'Remove line', onclick: () => { if (lines.children.length > 1) { row.remove(); onChange?.(); } }}, icon('close', 15)));
    lines.append(row);
  };
  (items.length ? items : [null]).forEach(addLine);
  lines.addEventListener('input', () => onChange?.());
  const read = () => [...lines.querySelectorAll('.item-fields')].map(row => ({
    description: row.querySelector('[name=description]').value, qty: Number(row.querySelector('[name=qty]').value), rate: row.querySelector('[name=rate]').value}));
  return {
    element: h('div', {}, lines, h('div', {class: 'line-actions'}, h('button', {type: 'button', class: 'btn small', onclick: () => { addLine(null); onChange?.(); }}, icon('plus'), 'Add line'))),
    read,
    total: () => sum(read().map(r => (r.qty || 0) * (Number(r.rate) || 0))),
  };
}
const totalsList = pairs => h('dl', {class: 'review-totals'}, pairs.flatMap(([label, value]) => [h('dt', {}, label), h('dd', {}, value)]));
const addDays = n => new Date(Date.now() + 330 * 60e3 + n * 864e5).toISOString().slice(0, 10);
function reviewChecks(list) {
  if (!list.length) return h('p', {class: 'review-ok'}, icon('check', 16), 'Everything looks ready.');
  return h('ul', {class: 'review-checks'}, list.map(([tone, message, fix]) => h('li', {class: tone}, icon(tone === 'warn' ? 'alert' : 'note', 16), h('span', {}, message), fix || null)));
}

// ---- Shared forms ----

function paymentForm(deal, {invoiceId, unapplied} = {}) {
  const form = h('form', {},
    h('div', {class: 'form-grid'},
      field('Type', select('kind', Object.entries(KINDS), deal.received ? 'part' : 'advance')),
      field('Amount (₹)', input('amount', '', {type: 'number', min: 1, max: 1000000000, step: 1, inputmode: 'numeric', required: true})),
      field('Date received', input('paid_on', todayIndia(), {type: 'date', required: true})),
      field('Method', select('method', [['', 'Not set'], ...METHODS.map(m => [m, m])], 'UPI')),
      field('Note', input('note', '', {maxlength: 300}), true)),
    h('div', {class: 'dialog-actions'}, h('button', {type: 'button', class: 'btn', onclick: closeDialog}, 'Cancel'),
      h('button', {type: 'submit', class: 'btn primary'}, 'Record payment')));
  onSubmit(form, async data => {
    await api('payment', {deal_id: deal.id, invoice_id: invoiceId || null, ...data});
    closeDialog();
    toast('Payment recorded');
    await render();
  });
  const intro = invoiceId && unapplied?.length
    ? h('p', {class: 'form-note'}, 'Money already received for this project can be applied from the invoice instead, so it is not counted twice.')
    : h('p', {class: 'form-note'}, 'Record money you have actually received.');
  return h('div', {}, intro, form);
}

function paymentEditForm(p, done) {
  const form = h('form', {},
    h('div', {class: 'form-grid'},
      field('Type', select('kind', Object.entries(KINDS), p.kind)),
      field('Amount (₹)', input('amount', p.amount, {type: 'number', min: 1, max: 1000000000, step: 1, inputmode: 'numeric', required: true})),
      field('Date received', input('paid_on', p.paid_on, {type: 'date', required: true})),
      field('Method', select('method', [['', 'Not set'], ...METHODS.map(m => [m, m])], p.method || '')),
      field('Note', input('note', p.note, {maxlength: 300}), true)),
    h('p', {class: 'form-note'}, 'The change is noted in the project timeline.'),
    h('div', {class: 'dialog-actions'}, h('button', {type: 'button', class: 'btn', onclick: closeDialog}, 'Cancel'),
      h('button', {type: 'submit', class: 'btn primary'}, 'Save payment')));
  onSubmit(form, async data => {
    await api('payment-edit', {id: p.id, ...data});
    closeDialog();
    toast('Payment updated');
    await render();
    if (done) await done();
  });
  return form;
}

// Total price and advance, asked when a lead is won and editable from the project.
function termsDialog(d, {win = false, extra = {}} = {}) {
  const already = d.received || 0;
  const price = amountInput('agreed_amount', d.agreed_amount ?? (extra.quoted_amount || null) ?? d.quoted_amount ?? '', {placeholder: 'Leave empty if not agreed yet'});
  const advance = amountInput('advance_amount', '', {placeholder: '0'});
  const summary = h('div', {});
  const update = () => {
    const total = price.value === '' ? null : Number(price.value);
    const got = already + (Number(advance.value) || 0);
    summary.replaceChildren(totalsList([['Total price', total == null ? 'Not set' : inr(total)], ['Received', inr(got)],
      ['Balance', total == null ? 'Unknown until the price is set' : inr(Math.max(total - got, 0))]]));
  };
  price.addEventListener('input', update);
  advance.addEventListener('input', update);
  const form = h('form', {},
    h('div', {class: 'form-grid'}, field('Total price agreed (₹)', price, true)),
    h('fieldset', {class: 'form-section'}, h('legend', {}, already ? 'Another payment received now (optional)' : 'Advance received (optional)'),
      already ? h('p', {class: 'form-note'}, `Already recorded for this project: ${inr(already)}. Only enter new money here.`) : null,
      h('div', {class: 'form-grid'},
        field('Amount (₹)', advance),
        field('Date received', input('advance_date', todayIndia(), {type: 'date'})),
        field('Method', select('advance_method', [['', 'Not set'], ...METHODS.map(m => [m, m])], 'UPI')))),
    summary,
    h('div', {class: 'dialog-actions'}, h('button', {type: 'button', class: 'btn', onclick: closeDialog}, 'Cancel'),
      h('button', {type: 'submit', class: 'btn primary'}, win ? 'Start project' : 'Save')));
  onSubmit(form, async data => {
    const changes = {...extra};
    if (win) changes.stage = 'won';
    if (String(d.agreed_amount ?? '') !== data.agreed_amount.trim()) changes.agreed_amount = data.agreed_amount;
    if (Object.keys(changes).length) await api('update', {id: d.id, changes});
    if (Number(data.advance_amount) > 0) {
      if (!data.advance_date) throw new Error('Enter the date the money was received.');
      await api('payment', {deal_id: d.id, kind: already ? 'part' : 'advance', amount: data.advance_amount, paid_on: data.advance_date, method: data.advance_method});
    }
    closeDialog();
    toast(win ? 'Project started' : 'Saved');
    if (win) location.hash = '#/project/' + d.id; else await render();
  });
  update();
  openDialog(win ? `Start project · ${d.name || 'lead'}` : 'Price and payments', form);
}

// Review before an invoice is made: who it is for, the lines, money already received, and terms.
async function invoiceCreateReview(dealId) {
  const [{deal: d, client, payments: paid, invoices}, {settings}] = await Promise.all([api('deal?id=' + encodeURIComponent(dealId)), api('settings')]);
  const billed = sum(invoices.filter(i => i.status !== 'void').map(i => i.total));
  const remaining = d.agreed_amount == null ? null : Math.max(d.agreed_amount - billed, 0);
  const unapplied = paid.filter(p => !p.invoice_id).sort((a, b) => a.paid_on.localeCompare(b.paid_on) || a.id - b.id);
  const summary = h('div', {});
  const checks = unapplied.map(p => {
    const box = h('input', {type: 'checkbox', value: String(p.id)});
    box.checked = true;
    return [p, box];
  });
  const update = () => {
    const total = lines.total();
    const less = sum(checks.filter(([, box]) => box.checked).map(([p]) => p.amount));
    summary.replaceChildren(totalsList([['Invoice total', inr(total)], ['Received earlier', inr(less)], ['Balance due', inr(Math.max(total - less, 0))]]),
      less > total ? h('p', {class: 'callout warn'}, icon('alert'), h('span', {}, `The ticked payments (${inr(less)}) are more than this invoice's total (${inr(total)}). Untick one, or raise the amount.`)) : '');
  };
  const lines = lineEditor([{description: d.project_name || d.service || 'Professional services', qty: 1, rate: remaining || ''}], update);
  for (const [, box] of checks) box.addEventListener('change', update);
  const priceNote = d.agreed_amount == null
    ? h('p', {class: 'callout warn'}, icon('alert'), h('span', {}, 'No total price is set for this project. Enter the amount below, or set the price on the project first.'))
    : billed ? h('p', {class: 'form-note'}, `${inr(billed)} of the ${inr(d.agreed_amount)} total is already on other invoices.`) : null;
  let issueNow = true;
  const form = h('form', {},
    billToFields(client, d),
    h('fieldset', {class: 'form-section'}, h('legend', {}, 'What you are billing'), priceNote, lines.element),
    checks.length ? h('fieldset', {class: 'form-section'}, h('legend', {}, 'Already received'),
      h('p', {class: 'form-note'}, 'Ticked payments are shown as received on this invoice, so the client is not asked for them again.'),
      h('div', {class: 'check-list'}, checks.map(([p, box]) => h('label', {class: 'check-line'}, box,
        `${inr(p.amount)} ${KINDS[p.kind].toLowerCase()} · ${day(p.paid_on)}${p.method ? ' · ' + p.method : ''}`)))) : null,
    h('fieldset', {class: 'form-section'}, h('legend', {}, 'Dates and terms'),
      h('div', {class: 'form-grid'},
        field('Due date', input('due_date', addDays(7), {type: 'date', min: todayIndia()})),
        field('Payment terms', textarea('terms', settings.payment_terms || '', {maxlength: 1000, rows: 2}), true))),
    summary,
    h('p', {class: 'form-note'}, 'No tax is added. Amounts are in rupees.'),
    h('div', {class: 'dialog-actions'}, h('button', {type: 'button', class: 'btn', onclick: closeDialog}, 'Cancel'),
      h('button', {type: 'submit', class: 'btn', onclick: () => { issueNow = false; }}, 'Save as draft'),
      h('button', {type: 'submit', class: 'btn primary', onclick: () => { issueNow = true; }}, 'Create invoice')));
  onSubmit(form, async data => {
    if (issueNow && !(lines.total() > 0)) throw new Error('Enter the amount to bill before creating the invoice.');
    await saveBillTo(client, data);
    const {id} = await api('invoice-create', {deal_id: d.id, items: lines.read(), due_date: data.due_date || null, terms: data.terms,
      apply: checks.filter(([, box]) => box.checked).map(([p]) => p.id), issue: issueNow});
    closeDialog();
    toast(issueNow ? 'Invoice created' : 'Draft saved');
    await render();
    location.hash = '#/invoices/' + id;
  });
  update();
  openDialog('Create invoice · ' + projectTitle(d), form, {wide: true});
}

// Problems with an invoice's numbers, each with a fix where there is one. `after` reloads whatever is on screen.
function invoiceIssues(detail, after) {
  const {invoice: inv, items, project} = detail;
  const list = [];
  if (inv.status === 'void') return list;
  const left = project?.left_to_bill;
  if (inv.status === 'draft' && left != null && inv.total !== left) {
    const message = `This draft bills ${inr(inv.total)}, but ${inr(left)} is left to bill on the project (price ${inr(project.price)}${project.billed_elsewhere ? `, ${inr(project.billed_elsewhere)} on other invoices` : ''}).`;
    list.push(['warn', message, items.length === 1
      ? action(`Update to ${inr(left)}`, 'small', async () => { await api('invoice-sync', {id: inv.id}); toast(`${inv.number} updated`); await after(); })
      : h('span', {class: 'form-note'}, 'Use Edit to change the lines.')]);
  }
  if (inv.status === 'draft' && project?.price == null) list.push(['warn', 'The project has no total price yet, so this draft cannot be checked against it.']);
  if (inv.paid > inv.total) list.push(['warn', `Received ${inr(inv.paid)} is more than this invoice's total ${inr(inv.total)}. Fix the lines, or unapply a payment.`]);
  if (inv.status === 'issued' && project?.price != null && inv.total + project.billed_elsewhere > project.price)
    list.push(['warn', `Invoices for this project now total ${inr(inv.total + project.billed_elsewhere)}, more than its price ${inr(project.price)}. Void this invoice and create a new one, or change the project price.`]);
  if (inv.status === 'issued' && left != null && inv.total < left)
    list.push(['info', `Project price is ${inr(project.price)}. ${inr(left - inv.total)} of it is not on any invoice yet.`]);
  return list;
}

// Checks before an invoice is downloaded, with a way to fix each one.
function invoicePrintReview(detail) {
  const {invoice: inv, unapplied} = detail;
  const {client, deal, settings, frozen} = invoiceParts(detail);
  const reopen = async () => { await render(); invoicePrintReview(await api('invoice?id=' + inv.id)); };
  const due = Math.max(inv.total - inv.paid, 0);
  const who = billToParty(client, deal);
  const list = invoiceIssues(detail, reopen);
  if (inv.status === 'draft') list.push(['warn', 'This is still a draft, so it prints as “Draft invoice”.',
    action('Issue it now', 'small', async () => { await api('invoice-status', {id: inv.id, status: 'issued'}); toast('Invoice issued'); await reopen(); })]);
  if (inv.status === 'void') list.push(['warn', 'This invoice is void and prints with a VOID stamp.']);
  if (inv.status !== 'void' && unapplied.length) list.push(['warn', `${inr(sum(unapplied.map(p => p.amount)))} received earlier is not counted on this invoice.`,
    action('Count it', 'small', async () => {
      // Count what fits; a payment bigger than what is still due is refused and explained.
      let refused = null;
      for (const p of unapplied) { try { await api('payment-apply', {invoice_id: inv.id, payment_id: p.id}); } catch (error) { refused = error; } }
      if (refused) toast(refused.message); else toast('Counted on ' + inv.number);
      await reopen();
    })]);
  if (!(client?.phone || client?.email || deal.phone || deal.email)) list.push(['warn', 'No phone or email for the client is shown.']);
  if (!(inv.total > 0) && !list.length) list.push(['warn', 'The invoice total is ₹0.']);
  if (!settings?.payment_details) list.push(['info', 'Your UPI or bank details are not in Settings, so “How to pay” is left off.', link('#/settings', 'Open Settings', 'btn small')]);
  const body = h('div', {class: 'review'},
    h('div', {class: 'review-grid'},
      h('div', {}, h('h3', {}, 'Bill to'), h('p', {}, h('b', {}, who.party), h('br'), h('span', {class: 'paper-lines'}, who.partyLines)),
        frozen ? h('p', {class: 'form-note'}, `Issued copy: these are the details from ${when(frozen.slice(0, 19).replace('T', ' '))}. Later changes to the client or Settings do not alter it.`) : null),
      h('div', {}, h('h3', {}, inv.number), totalsList([['Issue date', day(inv.issue_date)], ['Due date', inv.due_date ? day(inv.due_date) : 'On receipt'],
        ['Invoice total', inr(inv.total)], ['Received', inr(inv.paid)], ['Balance due', inr(due)]]))),
    h('h3', {}, 'Before you download'), reviewChecks(list),
    h('div', {class: 'dialog-actions'},
      inv.status !== 'void' ? h('button', {type: 'button', class: 'btn', onclick: () => openDialog(`Edit ${inv.number}`, invoiceEditForm(detail, reopen), {wide: true})}, 'Update details') : null,
      h('button', {type: 'button', class: 'btn primary', onclick: () => { closeDialog(); printDocument(invoicePaper(detail)); }}, icon('print'), 'Proceed to download')));
  openDialog('Download ' + inv.number, body, {wide: true});
}

// Receipt preview with checks, before it is downloaded.
async function receiptReview(paymentId) {
  const detail = await api('receipt?id=' + encodeURIComponent(paymentId));
  const {payment: p, deal, client} = detail;
  const again = async () => { await render(); await receiptReview(p.id); };
  const list = [];
  if (deal.agreed_amount == null) list.push(['info', 'The project total is not set, so the receipt shows no balance.',
    h('button', {type: 'button', class: 'btn small', onclick: () => termsDialog(deal)}, 'Set price')]);
  if (!(client?.phone || client?.email || deal.phone || deal.email)) list.push(['warn', 'No phone or email for the client is shown.']);
  const body = h('div', {class: 'review'},
    reviewChecks(list),
    h('div', {class: 'paper-area review-paper'}, receiptPaper(detail)),
    h('div', {class: 'dialog-actions'},
      h('button', {type: 'button', class: 'btn', onclick: () => openDialog('Edit payment', paymentEditForm(p, again))}, 'Edit payment'),
      client ? h('button', {type: 'button', class: 'btn', onclick: () => openDialog('Edit client details', clientForm(client, again))}, 'Edit client details') : null,
      h('button', {type: 'button', class: 'btn primary', onclick: () => { closeDialog(); printDocument(receiptPaper(detail)); }}, icon('print'), 'Proceed to download')));
  openDialog('Receipt RCPT-' + String(p.id).padStart(4, '0'), body, {wide: true});
}

async function newInvoiceDialog(dealId) {
  if (dealId) return invoiceCreateReview(dealId);
  const {deals} = await api('deals?view=projects');
  if (!deals.length) return openDialog('New invoice', empty('Invoices belong to a project. Mark a lead as Won first.'));
  const form = h('form', {},
    h('div', {class: 'form-grid'}, field('Project', select('deal_id', deals.map(d => [String(d.id), `${projectTitle(d)} · ${d.project_name || d.service || 'Project'}`]), String(deals[0].id)), true)),
    h('div', {class: 'dialog-actions'}, h('button', {type: 'button', class: 'btn', onclick: closeDialog}, 'Cancel'),
      h('button', {type: 'submit', class: 'btn primary'}, 'Next')));
  onSubmit(form, async data => { await invoiceCreateReview(Number(data.deal_id)); });
  openDialog('New invoice', form);
}

// ---- Dashboard ----

async function dashboard() {
  const [{summary: s}, {deals: projects}, follow, {invoices}, {months}] = await Promise.all([
    api('summary'), api('deals?view=projects'), api('followups'), api('invoices'), api('reports')]);
  const issued = invoices.filter(i => i.status === 'issued');
  const overdueInv = issued.filter(i => invoiceState(i)[0] === 'Overdue');
  const missingPrice = projects.filter(d => d.agreed_amount == null);
  const lateWork = projects.filter(isOverdue);
  const reviews = projects.filter(d => d.work_status === 'client_review');

  // "Start here": the next things to move forward, most urgent first.
  const jobs = [
    ...overdueInv.map(i => ({tag: 'Collect', icon: 'bill', tone: 'orange', title: `${i.number} is overdue`, who: `${projectTitle(i)} · ${inr(i.total - i.paid)} due`, href: '#/invoices/' + i.id, button: 'Open invoice'})),
    ...follow.due.map(d => ({tag: 'Follow up', icon: 'clock', tone: '', title: d.name || '(no name)', who: d.next_follow_up < todayIndia() ? 'Follow-up was due ' + day(d.next_follow_up) : 'Follow-up due today', href: '#/lead/' + d.id, button: 'Open lead'})),
    ...follow.untouched.map(d => ({tag: 'Reply', icon: 'people', tone: 'violet', title: d.name || '(no name)', who: 'New lead from ' + when(d.created_at), href: '#/lead/' + d.id, button: 'Open lead'})),
    ...lateWork.map(d => ({tag: 'Delivery', icon: 'box', tone: 'orange', title: projectTitle(d), who: 'Was due ' + day(d.due_date), href: '#/project/' + d.id, button: 'Open project'})),
    ...missingPrice.map(d => ({tag: 'Price', icon: 'alert', tone: 'orange', title: projectTitle(d), who: 'Set the agreed price', href: '#/project/' + d.id, button: 'Set price'})),
    ...reviews.map(d => ({tag: 'Approval', icon: 'check', tone: 'green', title: projectTitle(d), who: 'Waiting for client review', href: '#/project/' + d.id, button: 'Open project'})),
  ].slice(0, 6);
  const chevron = icon('chevron', 20);
  chevron.classList.add('desk-chevron');
  // Closed on every fresh load; <details> keeps it keyboard accessible.
  const desk = h('details', {class: 'panel desk'},
    h('summary', {class: 'desk-toggle'},
      h('span', {class: 'desk-summary-copy'}, h('span', {class: 'desk-summary-title', role: 'heading', 'aria-level': '2'}, 'Start here'),
        h('span', {class: 'desk-summary-sub'}, 'The next things to move forward today.')),
      h('span', {class: 'desk-summary-meta'}, h('span', {class: 'desk-count'}, plural(jobs.length, 'next step')), chevron)),
    jobs.length ? h('div', {class: 'desk-grid'}, jobs.map(j => h('article', {class: 'desk-task'},
      h('div', {class: 'desk-task-label'}, h('span', {class: 'tileicon ' + j.tone}, icon(j.icon, 16)), h('span', {}, j.tag)),
      h('h3', {}, j.title), h('p', {}, j.who), link(j.href, j.button, 'btn')))) : empty('You’re clear for today. Open Projects to plan what’s next.'));

  const attention = [
    ...overdueInv.map(i => queueItem('#/invoices/' + i.id, `Overdue invoice · ${projectTitle(i)}`, `${i.number} · ${inr(i.total - i.paid)} due`, 'bill', 'orange', badge('Overdue', 'red'))),
    ...follow.due.map(d => queueItem('#/lead/' + d.id, d.name || '(no name)', d.service || 'Follow-up', 'clock', 'violet', badge(d.next_follow_up < todayIndia() ? 'Late' : 'Today', d.next_follow_up < todayIndia() ? 'red' : 'blue'))),
    ...follow.untouched.map(d => queueItem('#/lead/' + d.id, d.name || '(no name)', 'Not contacted for 2+ days', 'people', 'violet', badge('Reply', 'blue'))),
    ...lateWork.map(d => queueItem('#/project/' + d.id, `Work overdue · ${projectTitle(d)}`, 'Due ' + day(d.due_date), 'box', 'orange', badge('Overdue', 'red'))),
    ...missingPrice.filter(d => d.received > 0).map(d => queueItem('#/project/' + d.id, `Set agreed price · ${projectTitle(d)}`, `${inr(d.received)} recorded · balance unknown`, 'alert', 'orange', badge('Needs info', 'orange'))),
  ].slice(0, 6);

  const recent = months.slice(-6);
  const most = Math.max(1, ...recent.map(m => m.received));
  const bars = h('div', {class: 'bars', role: 'img', 'aria-label': 'Payments received in the last six months: ' + recent.map(m => `${monthName(m.month)} ${inr(m.received)}`).join(', ')},
    recent.map((m, i) => {
      const bar = h('div', {class: 'bar' + (i === recent.length - 1 ? ' latest' : '')});
      bar.style.height = Math.max(m.received / most * 100, m.received ? 4 : 0) + '%';
      return h('div', {class: 'bar-slot'}, bar);
    }));
  const collections = panel('Collections', 'Monthly payments received', h('div', {class: 'panel-body'},
    h('div', {class: 'chart-meta'}, h('div', {class: 'chart-total'}, inr(s.month_received)), h('span', {}, monthName(todayIndia().slice(0, 7)) + ' so far')),
    bars, h('div', {class: 'bar-labels', 'aria-hidden': 'true'}, recent.map(m => h('span', {}, monthName(m.month)))),
    h('div', {class: 'split-metrics'},
      h('div', {}, h('span', {}, 'Outstanding invoices'), h('b', {}, inr(s.outstanding_invoices))),
      h('div', {}, h('span', {}, 'Overdue invoices'), h('b', {}, inr(s.overdue_invoices))))), link('#/reports', 'View reports'));

  const moving = projects.filter(d => d.work_status !== 'completed');
  return h('div', {},
    pagehead('Studio workspace', 'Today at HiNexus', 'A quick look at who to reply to, what’s being delivered, and what’s due.',
      h('span', {class: 'date-pill'}, icon('cal', 16), day(todayIndia())),
      link('#/new', 'Add lead', 'btn'),
      action('New invoice', 'primary', () => newInvoiceDialog(), 'plus')),
    desk,
    h('div', {class: 'stats'},
      stat('#/leads', 'Open leads', s.open_leads, plural(s.followups, 'follow-up') + ' due', 'people'),
      stat('#/projects', 'Active projects', s.active, s.client_review + ' in client review', 'box', 'violet'),
      stat('#/payments', 'Received this month', inr(s.month_received), 'Recorded payments', 'cash', 'green'),
      stat('#/projects', 'Known project balance', inr(s.known_balance),
        s.price_missing ? plural(s.price_missing, 'project price') + ' missing' : 'Every project has a price', 'bill', 'orange', s.price_missing ? 'emph' : null)),
    h('div', {class: 'work-grid'},
      panel('Needs attention', 'Your most urgent next actions.', h('div', {class: 'panel-body'}, attention.length ? attention : empty('Nothing urgent right now.')), link('#/followups', 'All follow-ups')),
      collections),
    panel('Projects in motion', 'See the delivery date and balance at a glance.', projectTable(moving), link('#/projects', 'All projects')));
}

function projectTable(deals) {
  return table([['Client / Project'], ['Work status'], ['Due'], ['Agreed', 1], ['Received', 1], ['Project balance', 1], ['']],
    deals.map(d => [
      h('div', {}, link('#/project/' + d.id, projectTitle(d), 'cell-link'), h('small', {}, d.project_name || d.service || '')),
      workBadge(d.work_status),
      d.due_date ? h('span', {class: isOverdue(d) ? 'badge red' : null}, day(d.due_date)) : 'Not set',
      agreedCell(d), inr(d.received), balanceCell(d),
      action('Invoice', 'light small', () => newInvoiceDialog(d.id), 'plus'),
    ]), 'Projects');
}

// ---- Leads ----

const leadFilters = {q: '', stage: '', service: '', source: '', archived: false};
// Asks first, then deletes the lead for good. Returns true when it was deleted.
async function deleteLead(d) {
  if (d.received > 0) { fail(new Error('This lead has payments, so it can’t be deleted. Archive it instead.')); return false; }
  const name = d.name || 'this lead';
  if (!confirm(`Delete “${name}” for good?\n\nIts notes and history are removed too. This can’t be undone.`)) return false;
  await api('delete', {id: d.id});
  toast(`Deleted ${name}`);
  return true;
}

async function leads() {
  const box = h('div', {});
  let timer;
  const load = async () => {
    const params = new URLSearchParams({view: leadFilters.archived ? 'archived' : 'leads'});
    for (const key of ['q', 'stage', 'service', 'source']) if (leadFilters[key]) params.set(key, leadFilters[key]);
    try {
      const {deals} = await api('deals?' + params);
      box.replaceChildren(table([['Lead'], ['Stage'], ['Source'], ['Next follow-up'], ['Received'], ['']], deals.map(d => [
        h('div', {}, d.read_at ? null : h('span', {class: 'unread-dot', title: 'Not opened yet'}), d.read_at ? null : h('span', {class: 'visually-hidden'}, 'Not opened yet. '),
          link('#/lead/' + d.id, d.name || '(no name)', 'cell-link'), h('small', {}, [d.service, d.phone].filter(Boolean).join(' · '))),
        stageBadge(d.stage), SOURCES[d.source] || d.source,
        d.next_follow_up ? day(d.next_follow_up) : '–', when(d.created_at),
        h('button', {type: 'button', class: 'btn small quiet danger icon-only', title: 'Delete lead', 'aria-label': 'Delete ' + (d.name || 'lead'),
          onclick: async event => {
            const button = event.currentTarget;
            button.disabled = true;
            try { if (await deleteLead(d)) await load(); } catch (error) { fail(error); }
            button.disabled = false;
          }}, icon('trash', 16)),
      ]), 'Leads'));
    } catch (error) {
      box.replaceChildren(errorBox(error));
    }
  };
  const change = key => event => { leadFilters[key] = event.target.type === 'checkbox' ? event.target.checked : event.target.value; load(); };
  const search = input('q', leadFilters.q, {type: 'search', placeholder: 'Search name, phone, email or enquiry ID', 'aria-label': 'Search leads'});
  search.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { leadFilters.q = search.value; load(); }, 250); });
  const filters = h('div', {class: 'filters'}, search,
    select('stage', [['', 'All stages'], ...Object.entries(STAGES)], leadFilters.stage, {'aria-label': 'Stage', onchange: change('stage')}),
    select('service', [['', 'All services'], ...SERVICES.map(s => [s, s])], leadFilters.service, {'aria-label': 'Service', onchange: change('service')}),
    select('source', [['', 'All sources'], ...Object.entries(SOURCES)], leadFilters.source, {'aria-label': 'Source', onchange: change('source')}),
    h('label', {class: 'check-line'}, (() => { const c = h('input', {type: 'checkbox', onchange: change('archived')}); c.checked = leadFilters.archived; return c; })(), 'Archived'));
  await load();
  return h('div', {},
    pagehead('Pipeline', 'Leads', 'Every website enquiry, chat lead and lead you add yourself.', link('#/new', 'Add lead', 'btn primary')),
    panel('Lead register', 'Open a lead to call, WhatsApp, add notes or move it forward.', h('div', {}, filters, box)));
}

async function newLead() {
  const form = h('form', {class: 'panel-body'},
    h('div', {class: 'form-grid'},
      field('Name *', input('name', '', {maxlength: 100, required: true, autocomplete: 'off'})),
      field('Phone', input('phone', '', {maxlength: 32, type: 'tel'})),
      field('Email', input('email', '', {maxlength: 200, type: 'email'})),
      field('Business', input('business', '', {maxlength: 120})),
      field('City', input('city', '', {maxlength: 80})),
      field('Service', serviceSelect('')),
      field('What they need', textarea('details', '', {maxlength: 4000, rows: 4}), true)),
    h('div', {class: 'dialog-actions'}, link('#/leads', 'Cancel', 'btn'), h('button', {type: 'submit', class: 'btn primary'}, 'Add lead')));
  onSubmit(form, async data => {
    const {id} = await api('create', data);
    toast('Lead added');
    location.hash = '#/lead/' + id;
  });
  return h('div', {},
    pagehead('Pipeline', 'Add a lead', 'For clients who reached you by WhatsApp, phone or a referral.'),
    panel('Contact details', null, form));
}

function contactPanel(d, save) {
  let whatsapp = (d.phone || '').replace(/\D/g, '');
  if (whatsapp.length === 10) whatsapp = '91' + whatsapp;
  const facts = [['Phone', d.phone], ['Email', d.email], ['Business', d.business], ['City', d.city], ['Service', d.service], ['Source', SOURCES[d.source]], ['Enquiry ID', d.ref]]
    .filter(([, value]) => value).flatMap(([label, value]) => [h('dt', {}, label), h('dd', {}, value)]);
  const edit = h('form', {},
    h('div', {class: 'form-grid'},
      field('Name', input('name', d.name, {maxlength: 100, required: true})),
      field('Phone', input('phone', d.phone, {maxlength: 32, type: 'tel'})),
      field('Email', input('email', d.email, {maxlength: 200, type: 'email'})),
      field('Business', input('business', d.business, {maxlength: 120})),
      field('City', input('city', d.city, {maxlength: 80})),
      field('Service', serviceSelect(d.service)),
      field('What they need', textarea('details', d.details, {maxlength: 4000, rows: 4}), true)),
    h('div', {class: 'dialog-actions'}, h('button', {type: 'button', class: 'btn', onclick: closeDialog}, 'Cancel'), h('button', {type: 'submit', class: 'btn primary'}, 'Save details')));
  onSubmit(edit, async data => {
    const changes = changedFields(d, data);
    if (!Object.keys(changes).length) { closeDialog(); return toast('Nothing changed'); }
    await save(changes, 'Details saved');
    closeDialog();
  });
  return panel('Contact', null, h('div', {class: 'panel-body'},
    facts.length ? h('dl', {class: 'kv'}, facts) : h('p', {class: 'form-note'}, 'No contact details.'),
    h('div', {class: 'action-row', 'data-gap': ''},
      d.phone && h('a', {class: 'btn', href: 'tel:' + d.phone.replace(/[^\d+]/g, '')}, 'Call'),
      whatsapp.length >= 8 && h('a', {class: 'btn', href: 'https://wa.me/' + whatsapp, target: '_blank', rel: 'noopener noreferrer'}, 'WhatsApp'),
      d.email && h('a', {class: 'btn', href: 'mailto:' + d.email}, 'Email')),
    d.details ? h('p', {class: 'message'}, d.details) : null),
    h('button', {type: 'button', class: 'btn small', onclick: () => openDialog('Edit contact details', edit)}, 'Edit'));
}

// Notes, payments, invoices and every recorded change, newest first.
function timelinePanel(d, notes, payments, invoices, activity) {
  const entries = [
    ...notes.map(n => ({at: n.created_at, kind: 'Note', tone: 'violet', icon: 'note', text: n.note, note: n})),
    ...payments.map(p => ({at: p.paid_on + ' 23:59:59', date: p.paid_on, kind: 'Payment received', tone: 'green', icon: 'cash', text: `${inr(p.amount)} · ${KINDS[p.kind]}${p.method ? ' by ' + p.method : ''}${p.invoice_number ? ' · applied to ' + p.invoice_number : ''}`})),
    // Payments already have their own entry, so their "received" log lines are skipped.
    ...activity.filter(a => !/^(Advance|Part payment|Final payment) received: /.test(a.detail))
      .map(a => ({at: a.created_at, kind: 'Update', tone: '', icon: 'clock', text: a.detail})),
  ].sort((a, b) => b.at.localeCompare(a.at));
  const form = h('form', {class: 'panel-body'},
    h('label', {class: 'visually-hidden', for: 'new-note'}, 'Add an update'),
    textarea('note', '', {id: 'new-note', maxlength: 2000, rows: 3, required: true, placeholder: 'What did you discuss? What happens next?'}),
    h('div', {class: 'dialog-actions'}, h('button', {type: 'submit', class: 'btn primary'}, 'Add update')));
  onSubmit(form, async data => {
    await api('note', {deal_id: d.id, note: data.note});
    toast('Update added');
    await render();
  });
  const editNote = n => {
    const f = h('form', {}, textarea('note', n.note, {maxlength: 2000, rows: 5, required: true, 'aria-label': 'Note'}),
      h('div', {class: 'dialog-actions'}, h('button', {type: 'button', class: 'btn', onclick: closeDialog}, 'Cancel'), h('button', {type: 'submit', class: 'btn primary'}, 'Save note')));
    onSubmit(f, async data => { await api('note-edit', {id: n.id, note: data.note}); closeDialog(); toast('Note saved'); await render(); });
    openDialog('Edit note', f);
  };
  return panel('Timeline', 'Notes, payments and every change, newest first.', h('div', {}, form,
    entries.length ? h('ol', {class: 'history'}, entries.map(e => h('li', {},
      h('div', {class: 'history-mark ' + e.tone}, icon(e.icon, 15)),
      h('div', {}, h('div', {class: 'history-head'}, badge(e.kind, e.tone), h('time', {}, e.date ? day(e.date) : when(e.at))),
        h('p', {class: e.note ? 'note-text' : null}, e.text),
        e.note ? h('button', {type: 'button', class: 'btn small quiet', onclick: () => editNote(e.note)}, 'Edit note') : null))))
      : empty('No updates yet. Add a note after your first conversation.')));
}

async function leadPage(id) {
  const {deal: d, notes, payments: paid, activity} = await api('deal?id=' + encodeURIComponent(id || ''));
  const save = async (changes, message) => {
    await api('update', {id: d.id, changes});
    toast(message || 'Saved');
    await render();
  };
  const stage = select('stage', Object.entries(STAGES), d.stage);
  const lostPart = h('div', {class: 'form-grid'}, field('Why was it lost?', input('lost_reason', d.lost_reason, {maxlength: 300}), true));
  const showParts = () => { lostPart.hidden = stage.value !== 'lost'; };
  stage.addEventListener('change', showParts);
  showParts();
  const progress = h('form', {class: 'panel-body'},
    h('div', {class: 'form-grid'},
      field('Stage', stage),
      field('Quote (₹)', amountInput('quoted_amount', d.quoted_amount)),
      field('Next follow-up', input('next_follow_up', d.next_follow_up, {type: 'date'}))),
    lostPart,
    h('div', {class: 'dialog-actions'}, h('button', {type: 'submit', class: 'btn primary'}, 'Save progress')));
  onSubmit(progress, async data => {
    const changes = changedFields(d, data);
    if (!Object.keys(changes).length) return toast('Nothing changed');
    if (changes.stage === 'won') {
      const {stage, ...rest} = changes;
      return termsDialog(d, {win: true, extra: rest});
    }
    await save(changes, 'Saved');
  });
  const quick = h('div', {class: 'action-row'},
    d.stage === 'won' ? link('#/project/' + d.id, 'Open project', 'btn primary') : null,
    d.stage === 'new' ? action('Mark contacted', '', () => save({stage: 'contacted'}, 'Marked as contacted')) : null,
    OPEN.includes(d.stage) ? h('button', {type: 'button', class: 'btn primary', onclick: () => termsDialog(d, {win: true})}, 'Won, start project') : null,
    action(d.archived ? 'Restore' : 'Archive', '', () => save({archived: !d.archived}, d.archived ? 'Restored' : 'Archived')),
    d.stage === 'spam' ? action('Not spam', '', () => save({stage: 'new'}, 'Moved back to leads')) : action('Spam', 'danger', () => save({stage: 'spam'}, 'Marked as spam')),
    action('Delete', 'danger', async () => { if (await deleteLead(d)) location.hash = '#/leads'; }, 'trash'));
  return h('div', {},
    pagehead('Lead', d.name || '(no name)', [STAGES[d.stage], d.ref, 'received ' + when(d.created_at), d.archived ? 'archived' : null].filter(Boolean).join(' · '), quick),
    h('div', {class: 'project-panels'},
      h('div', {class: 'stack'}, contactPanel(d, save), timelinePanel(d, notes, paid, [], activity)),
      h('div', {class: 'stack'}, panel('Progress', 'Stage, quote and when to follow up.', progress))));
}

// ---- Clients ----

function clientForm(client, done) {
  const c = client || {};
  const form = h('form', {},
    h('div', {class: 'form-grid'},
      field('Name *', input('name', c.name, {maxlength: 100, required: true})),
      field('Business', input('business', c.business, {maxlength: 120})),
      field('Phone', input('phone', c.phone, {maxlength: 32, type: 'tel'})),
      field('Email', input('email', c.email, {maxlength: 200, type: 'email'})),
      field('City', input('city', c.city, {maxlength: 80})),
      field('Notes', textarea('notes', c.notes, {maxlength: 2000}), true)),
    h('div', {class: 'dialog-actions'}, h('button', {type: 'button', class: 'btn', onclick: closeDialog}, 'Cancel'), h('button', {type: 'submit', class: 'btn primary'}, client ? 'Save client' : 'Add client')));
  onSubmit(form, async data => {
    const result = client ? await api('client-save', {id: client.id, changes: changedFields(client, data)}) : await api('client-save', data);
    closeDialog();
    toast(client ? 'Client saved' : 'Client added');
    done(result.id);
  });
  return form;
}

async function clients() {
  const {clients: list} = await api('clients');
  const add = () => openDialog('Add a client', clientForm(null, id => { location.hash = '#/client/' + id; }));
  return h('div', {},
    pagehead('Relationships', 'Clients', 'Everyone you have done or are doing work for. Won leads are added automatically.',
      h('button', {type: 'button', class: 'btn primary', onclick: add}, icon('plus'), 'Add client')),
    list.length ? h('div', {class: 'record-grid'}, list.map(c => h('article', {class: 'panel record'},
      h('h2', {}, c.name), h('p', {}, [c.business, c.city].filter(Boolean).join(' · ') || 'No business details'),
      h('p', {}, `${plural(c.projects, 'project')} · ${inr(c.agreed)} agreed · ${inr(c.received)} received`),
      h('div', {class: 'action-row'}, link('#/client/' + c.id, 'Open client', 'btn')))))
      : panel('No clients yet', 'When you mark a lead as Won it becomes a project and its client appears here.', empty('You can also add a client yourself.')));
}

async function clientPage(id) {
  const {client: c, deals} = await api('client?id=' + encodeURIComponent(id || ''));
  const facts = [['Business', c.business], ['Phone', c.phone], ['Email', c.email], ['City', c.city], ['Client since', day(dayOf(c.created_at))]]
    .filter(([, v]) => v).flatMap(([label, value]) => [h('dt', {}, label), h('dd', {}, value)]);
  const won = deals.filter(d => d.stage === 'won');
  return h('div', {},
    pagehead('Client', c.name, c.business || '',
      h('button', {type: 'button', class: 'btn', onclick: () => openDialog('Edit client', clientForm(c, () => render()))}, 'Edit client')),
    h('div', {class: 'project-panels'},
      h('div', {class: 'stack'}, panel('Projects', `${plural(won.length, 'project')} · ${inr(sum(won.map(d => d.received)))} received`, projectTable(won))),
      h('div', {class: 'stack'}, panel('Details', null, h('div', {class: 'panel-body'}, h('dl', {class: 'kv'}, facts),
        c.notes ? h('p', {class: 'message'}, c.notes) : null)))));
}

// ---- Projects ----

const projectFilters = {q: '', work: '', done: false};
async function projects() {
  const {deals} = await api('deals?view=projects');
  const box = h('div', {});
  const draw = () => {
    const q = projectFilters.q.trim().toLowerCase();
    const shown = deals.filter(d => (projectFilters.done || projectFilters.work || d.work_status !== 'completed')
      && (!projectFilters.work || d.work_status === projectFilters.work)
      && (!q || [projectTitle(d), d.name, d.project_name, d.service, d.business].some(v => (v || '').toLowerCase().includes(q))));
    box.replaceChildren(shown.length ? projectTable(shown) : empty('No projects here. Open a lead and choose “Won, start project” to add one.'));
  };
  const search = input('q', projectFilters.q, {type: 'search', placeholder: 'Search by client or service', 'aria-label': 'Search projects'});
  search.addEventListener('input', () => { projectFilters.q = search.value; draw(); });
  const work = select('work', [['', 'All work stages'], ...Object.entries(WORK)], projectFilters.work, {'aria-label': 'Work stage'});
  work.addEventListener('change', () => { projectFilters.work = work.value; draw(); });
  const done = h('input', {type: 'checkbox', onchange: event => { projectFilters.done = event.target.checked; draw(); }});
  done.checked = projectFilters.done;
  draw();
  const missing = deals.filter(d => d.agreed_amount == null).length;
  return h('div', {},
    pagehead('Delivery', 'Projects', 'Track the next step, delivery date and agreed amount.'),
    missing ? h('div', {class: 'callout'}, icon('alert'), h('span', {}, h('strong', {}, plural(missing, 'project has', 'projects have') + ' no agreed price. '), 'These balances stay unknown until the price is set.')) : null,
    panel('Project register', 'Open a project to see its timeline, checklist and invoices.',
      h('div', {}, h('div', {class: 'filters'}, search, work, h('label', {class: 'check-line'}, done, 'Show completed')), box)));
}

function checklist(title, sub, kind, items, dealId) {
  const list = items.filter(i => i.kind === kind);
  const add = h('form', {}, input('label', '', {maxlength: 200, required: true, placeholder: kind === 'approval' ? 'e.g. Homepage design approved' : 'Add a handover step', 'aria-label': 'New item'}),
    h('button', {type: 'submit', class: 'btn small'}, icon('plus'), 'Add'));
  onSubmit(add, async data => { await api('item-add', {deal_id: dealId, kind, label: data.label}); await render(); });
  const done = list.filter(i => i.done_at).length;
  return panel(title, list.length ? `${done} of ${list.length} done. ${sub}` : sub, h('div', {class: 'milestones'},
    list.map(item => {
      const box = h('input', {type: 'checkbox'});
      box.checked = !!item.done_at;
      box.addEventListener('change', async () => {
        box.disabled = true;
        try { await api('item-toggle', {id: item.id, done: box.checked}); await render(); } catch (error) { box.checked = !box.checked; box.disabled = false; fail(error); }
      });
      return h('div', {class: 'row-line'}, h('label', {}, box, h('span', {}, item.label)),
        action('Remove', 'small quiet danger', async () => { if (!confirm(`Remove “${item.label}”?`)) return; await api('item-delete', {id: item.id}); await render(); }));
    }),
    list.length ? null : h('p', {class: 'form-note'}, kind === 'approval' ? 'Record what the client has signed off.' : 'No steps yet.'),
    add));
}

function editProjectForm(d, clientsList) {
  const form = h('form', {},
    h('div', {class: 'form-grid'},
      field('Project name', input('project_name', d.project_name, {maxlength: 120, placeholder: 'e.g. Resort booking website'}), true),
      field('Work status', select('work_status', Object.entries(WORK), d.work_status)),
      field('Due date', input('due_date', d.due_date, {type: 'date'})),
      field('Agreed price (₹)', amountInput('agreed_amount', d.agreed_amount, {placeholder: 'Not set'})),
      field('Client', select('client_id', [...(d.client_id == null ? [['', 'Choose a client']] : []), ...clientsList.map(c => [String(c.id), c.business ? `${c.name} · ${c.business}` : c.name])], d.client_id == null ? '' : String(d.client_id))),
      field('Next action', input('next_action', d.next_action, {maxlength: 300, placeholder: 'e.g. Send the first homepage preview'}), true),
      field('Waiting on', input('waiting_on', d.waiting_on, {maxlength: 200, placeholder: 'e.g. Client photos and logo'}), true),
      field('Demo link', input('demo_url', d.demo_url, {type: 'url', maxlength: 500, placeholder: 'https://'}), true)),
    h('div', {class: 'dialog-actions'}, h('button', {type: 'button', class: 'btn', onclick: closeDialog}, 'Cancel'), h('button', {type: 'submit', class: 'btn primary'}, 'Save project')));
  onSubmit(form, async data => {
    const changes = changedFields(d, data);
    if (!Object.keys(changes).length) { closeDialog(); return toast('Nothing changed'); }
    await api('update', {id: d.id, changes});
    closeDialog();
    toast('Project saved');
    await render();
  });
  return form;
}

function editPaymentPicker(paid) {
  if (paid.length === 1) return openDialog('Edit payment', paymentEditForm(paid[0]));
  openDialog('Which payment?', h('ul', {class: 'mini-list'}, paid.map(p => h('li', {},
    h('div', {}, h('b', {}, inr(p.amount)), ' ', KINDS[p.kind], h('small', {}, [day(p.paid_on), p.method].filter(Boolean).join(' · '))),
    h('button', {type: 'button', class: 'btn small', onclick: () => openDialog('Edit payment', paymentEditForm(p))}, 'Edit')))));
}

async function projectPage(id) {
  const [{deal: d, notes, payments: paid, activity, items, invoices}, {clients: clientsList}] = await Promise.all([
    api('deal?id=' + encodeURIComponent(id || '')), api('clients')]);
  if (d.stage !== 'won') { location.replace('#/lead/' + d.id); return h('p', {class: 'loading'}, 'Opening lead…'); }
  const edit = () => openDialog('Edit project', editProjectForm(d, clientsList));
  const facts = [
    ['Client', d.client_id ? link('#/client/' + d.client_id, d.client_name || 'Client') : 'Not linked'],
    ['Work status', workBadge(d.work_status)],
    ['Due', d.due_date ? h('span', {class: isOverdue(d) ? 'badge red' : null}, day(d.due_date) + (isOverdue(d) ? ' · overdue' : '')) : 'Not set'],
    ['Agreed', agreedCell(d)], ['Received', inr(d.received)], ['Project balance', balanceCell(d)],
  ];
  const brief = h('section', {class: 'panel project-brief'},
    h('div', {class: 'project-step'},
      h('div', {class: 'section-kicker'}, 'Next action'),
      h('h2', {}, d.next_action || 'No next action set'),
      h('p', {}, d.waiting_on ? 'Waiting on: ' + d.waiting_on : 'Not waiting on anyone.'),
      h('div', {class: 'action-row'}, h('button', {type: 'button', class: 'btn primary', onclick: edit}, 'Edit project'),
        paid.length ? h('button', {type: 'button', class: 'btn', onclick: () => editPaymentPicker(paid)}, 'Edit payment') : null)),
    h('dl', {class: 'project-facts'}, facts.map(([label, value]) => h('div', {}, h('dt', {}, label), h('dd', {}, value)))));
  const demo = panel('Demo link', 'Share progress with the client.', h('div', {class: 'panel-body'},
    d.demo_url ? h('a', {class: 'btn', href: d.demo_url, target: '_blank', rel: 'noopener noreferrer'}, 'Open demo link')
      : h('button', {type: 'button', class: 'btn', onclick: edit}, 'Add demo link')));
  const money = h('section', {class: 'panel money-panel'},
    h('div', {class: 'panel-head'}, h('div', {}, h('h2', {}, 'Money'), h('p', {}, 'Price, payments, receipts and invoices.')),
      h('button', {type: 'button', class: 'btn small', onclick: () => termsDialog(d)}, 'Edit price')),
    h('div', {class: 'money-strip'}, [['Total price', agreedCell(d)], ['Received', inr(d.received)], ['Balance', balanceCell(d)]]
      .map(([label, value]) => h('div', {}, h('span', {}, label), h('b', {}, value)))),
    d.agreed_amount != null && d.received > d.agreed_amount
      ? h('div', {class: 'panel-body'}, h('p', {class: 'callout warn'}, icon('alert'), h('span', {}, `Received ${inr(d.received - d.agreed_amount)} more than the price ${inr(d.agreed_amount)}. Check the price or the payments.`)))
      : null,
    h('div', {class: 'panel-body'},
      h('div', {class: 'action-row'},
        h('button', {type: 'button', class: 'btn small', onclick: () => openDialog('Record a payment', paymentForm(d))}, icon('plus', 15), 'Record payment'),
        action('Create invoice', 'small light', () => newInvoiceDialog(d.id), 'bill')),
      h('h3', {class: 'mini-head'}, 'Payments'),
      paid.length ? h('ul', {class: 'mini-list'}, paid.map(p => h('li', {},
        h('div', {}, h('b', {}, inr(p.amount)), ' ', KINDS[p.kind],
          h('small', {}, [day(p.paid_on), p.method, p.invoice_number ? 'counted on ' + p.invoice_number : null].filter(Boolean).join(' · '))),
        h('div', {class: 'action-row'},
          action('Receipt', 'small', () => receiptReview(p.id), 'print'),
          h('button', {type: 'button', class: 'btn small quiet', onclick: () => openDialog('Edit payment', paymentEditForm(p))}, 'Edit'),
          action('Remove', 'small quiet danger', async () => {
            const onInvoice = p.invoice_number ? `\n\nIt is counted on ${p.invoice_number}, so that invoice's balance due goes up by ${inr(p.amount)}.` : '';
            if (!confirm(`Remove this ${inr(p.amount)} payment? Only do this if it was recorded by mistake.${onInvoice}`)) return;
            await api('payment-delete', {id: p.id});
            toast('Payment removed');
            await render();
          }))))) : empty('No payments yet.'),
      h('h3', {class: 'mini-head'}, 'Invoices'),
      invoices.length ? h('ul', {class: 'mini-list'}, invoices.map(inv => h('li', {},
        h('div', {}, link('#/invoices/' + inv.id, inv.number, 'cell-link'), h('small', {}, `${inr(inv.total)} · ${inr(inv.paid)} received`)), invoiceBadge(inv))))
        : empty('No invoices yet.')));
  const leadInfo = panel('Original lead', null, h('div', {class: 'panel-body'},
    h('p', {class: 'form-note'}, [d.name, d.phone, SOURCES[d.source], d.ref].filter(Boolean).join(' · ')), link('#/lead/' + d.id, 'Open lead and contact details')));
  return h('div', {},
    pagehead('Project', projectTitle(d), d.project_name || d.service || ''),
    brief,
    money,
    h('div', {class: 'project-panels'},
      h('div', {class: 'stack'}, timelinePanel(d, notes, paid, invoices, activity)),
      h('div', {class: 'stack'},
        checklist('Handover checklist', 'Tick each step as you hand the project over.', 'handover', items, d.id),
        checklist('Client approvals', 'What the client has signed off.', 'approval', items, d.id),
        demo, leadInfo)));
}

// ---- Follow-ups ----

async function followups() {
  const {due, untouched, upcoming} = await api('followups');
  const rows = (list, tag) => list.map(d => queueItem('#/lead/' + d.id, d.name || '(no name)', [d.service, d.phone].filter(Boolean).join(' · ') || 'Lead', 'clock', 'violet', tag(d)));
  return h('div', {},
    pagehead('Pipeline', 'Follow-ups', 'Who to contact today, who is waiting, and what is coming up.'),
    h('div', {class: 'stack'},
      panel('Due today or overdue', null, h('div', {class: 'panel-body'}, due.length ? rows(due, d => badge(d.next_follow_up < todayIndia() ? 'Late · ' + day(d.next_follow_up) : 'Today', d.next_follow_up < todayIndia() ? 'red' : 'blue')) : empty('Nothing due.'))),
      panel('Not contacted for 2+ days', null, h('div', {class: 'panel-body'}, untouched.length ? rows(untouched, d => badge('Since ' + day(dayOf(d.created_at)), 'orange')) : empty('Everyone has been contacted.'))),
      panel('Coming up in the next 7 days', null, h('div', {class: 'panel-body'}, upcoming.length ? rows(upcoming, d => badge(day(d.next_follow_up))) : empty('No follow-ups planned this week.')))));
}

// ---- Invoices ----

function invoiceEditForm(detail, done) {
  const {invoice: inv, items, client, deal, snapshot} = detail;
  const lines = lineEditor(items);
  const form = h('form', {},
    snapshot ? h('p', {class: 'callout warn'}, icon('alert'), h('span', {}, 'This invoice was issued, so it keeps the client and business details it was sent with. To change them, use “Back to draft” first.'))
      : billToFields(client, deal),
    h('fieldset', {class: 'form-section'}, h('legend', {}, 'Lines'), lines.element),
    h('fieldset', {class: 'form-section'}, h('legend', {}, 'Dates and terms'),
      h('div', {class: 'form-grid'},
        field('Issue date', input('issue_date', inv.issue_date, {type: 'date', required: true})),
        field('Due date', input('due_date', inv.due_date, {type: 'date'})),
        field('Payment terms', textarea('terms', inv.terms, {maxlength: 1000, rows: 2}), true))),
    h('p', {class: 'form-note'}, 'No tax is added. Amounts are in rupees.'),
    h('div', {class: 'dialog-actions'}, h('button', {type: 'button', class: 'btn', onclick: closeDialog}, 'Cancel'), h('button', {type: 'submit', class: 'btn primary'}, 'Save invoice')));
  onSubmit(form, async (data, f) => {
    if (!snapshot) await saveBillTo(client, data);
    await api('invoice-save', {id: inv.id, issue_date: f.elements.issue_date.value, due_date: f.elements.due_date.value, terms: f.elements.terms.value, items: lines.read()});
    closeDialog();
    toast('Invoice saved');
    await render();
    if (done) await done();
  });
  return form;
}

async function invoicesPage(selectedId) {
  const {invoices: list} = await api('invoices');
  const chosen = selectedId ? Number(selectedId) : list[0]?.id;
  const detail = chosen ? await api('invoice?id=' + encodeURIComponent(chosen)).catch(error => { if (error instanceof SignedOut) throw error; return null; }) : null;
  const register = panel('Invoice register', plural(list.length, 'invoice'), list.length ? h('div', {class: 'bill-list'}, list.map(inv => h('a', {
    class: 'invoice-row' + (inv.id === detail?.invoice.id ? ' selected' : ''), href: '#/invoices/' + inv.id, 'aria-current': inv.id === detail?.invoice.id ? 'true' : null},
    h('div', {}, h('b', {}, inv.number), h('small', {}, projectTitle(inv)), h('small', {}, inr(inv.total))), invoiceBadge(inv))))
    : empty('No invoices yet. Create one from a project.'));
  let preview = panel('Document preview', null, empty('Choose an invoice to preview it.'));
  if (detail) {
    const {invoice: inv, deal, unapplied} = detail;
    const due = Math.max(inv.total - inv.paid, 0);
    const issues = invoiceIssues(detail, render);
    const tools = h('div', {class: 'action-row'},
      inv.status !== 'void' ? h('button', {type: 'button', class: 'btn', onclick: () => openDialog(`Edit ${inv.number}`, invoiceEditForm(detail), {wide: true})}, 'Edit') : null,
      inv.status === 'draft' ? action('Issue invoice', 'primary', async () => { await api('invoice-status', {id: inv.id, status: 'issued'}); toast('Invoice issued'); await render(); }) : null,
      inv.status === 'issued' && due > 0 ? h('button', {type: 'button', class: 'btn light', onclick: () => openDialog('Record payment for ' + inv.number, paymentForm(deal, {invoiceId: inv.id, unapplied}))}, 'Record payment') : null,
      h('button', {type: 'button', class: 'btn', onclick: () => invoicePrintReview(detail)}, icon('print'), 'Print / Save PDF'));
    const apply = inv.status !== 'void' && unapplied.length ? h('div', {class: 'callout info'}, icon('cash'), h('div', {},
      h('p', {}, h('strong', {}, 'Money already received for this project. '), 'Apply it to this invoice instead of recording it again:'),
      h('div', {class: 'action-row'}, unapplied.map(p => action(`Apply ${inr(p.amount)} ${KINDS[p.kind].toLowerCase()} (${day(p.paid_on)})`, 'small', async () => {
        await api('payment-apply', {invoice_id: inv.id, payment_id: p.id});
        toast('Applied to ' + inv.number);
        await render();
      }))))) : null;
    const applied = detail.payments.length ? h('ul', {class: 'mini-list'}, detail.payments.map(p => h('li', {},
      h('div', {}, h('b', {}, inr(p.amount)), ' ', KINDS[p.kind], h('small', {}, [day(p.paid_on), p.method].filter(Boolean).join(' · '))),
      inv.status !== 'void' ? action('Unapply', 'small quiet', async () => { await api('payment-unapply', {payment_id: p.id}); toast('Removed from invoice'); await render(); }) : null))) : null;
    const more = h('div', {class: 'action-row'},
      link('#/project/' + inv.deal_id, 'Open project'),
      inv.status === 'issued' ? action('Back to draft', 'small quiet', async () => { await api('invoice-status', {id: inv.id, status: 'draft'}); await render(); }) : null,
      inv.status === 'draft' && inv.paid === 0 ? action('Delete draft', 'small quiet danger', async () => {
        if (!confirm(`Delete draft ${inv.number}?`)) return;
        await api('invoice-delete', {id: inv.id});
        toast('Draft deleted');
        location.hash = '#/invoices';
      }) : null,
      inv.status !== 'void' ? action('Void', 'small quiet danger', async () => {
        if (!confirm(`Void ${inv.number}? It stays on record, and payments applied to it are freed.`)) return;
        await api('invoice-status', {id: inv.id, status: 'void'});
        toast('Invoice voided');
        await render();
      }) : null);
    preview = h('section', {class: 'panel'},
      h('div', {class: 'panel-head'}, h('div', {}, h('h2', {}, 'Document preview'), h('p', {}, `A4 · ${invoiceState(inv)[0].toLowerCase()} · ${inr(due)} due`)), tools),
      h('div', {class: 'panel-body'}, issues.length ? reviewChecks(issues) : null, apply, applied ? h('div', {}, h('p', {class: 'form-note'}, 'Payments applied to this invoice'), applied) : null, more),
      h('div', {class: 'paper-area'}, invoicePaper(detail)));
  }
  return h('div', {},
    pagehead('Billing', 'Invoices', 'Draft, preview and print a professional A4 invoice.', action('New invoice', 'primary', () => newInvoiceDialog(), 'plus')),
    h('div', {class: 'billing'}, register, preview));
}

// ---- Payments ----

// ---- Sales (month by month) ----

const longMonth = month => new Date(month + '-01T00:00:00Z').toLocaleDateString('en-IN', {timeZone: 'UTC', month: 'long', year: 'numeric'});
const shortMonth = month => new Date(month + '-01T00:00:00Z').toLocaleDateString('en-IN', {timeZone: 'UTC', month: 'short', year: '2-digit'});

async function sales(month) {
  const pickedMonth = /^\d{4}-(0[1-9]|1[0-2])$/.test(month || '') ? month : null;
  const {months, fy, owed, detail} = await api('sales' + (pickedMonth ? '?month=' + pickedMonth : ''));
  const thisMonth = months.at(-1), lastMonth = months.at(-2);
  const change = lastMonth.received ? Math.round((thisMonth.received - lastMonth.received) / lastMonth.received * 100) : null;

  // Two bars a month: sold (agreed) and received.
  const most = Math.max(1, ...months.flatMap(m => [m.sold, m.received]));
  const height = value => Math.max(value / most * 100, value ? 3 : 0) + '%';
  const chart = h('div', {class: 'sales-chart', role: 'img', 'aria-label': 'Sold and received, last 12 months: ' +
      months.map(m => `${shortMonth(m.month)} sold ${inr(m.sold)}, received ${inr(m.received)}`).join('; ')},
    months.map(m => {
      const sold = h('span', {class: 'sales-bar sold'}), got = h('span', {class: 'sales-bar got'});
      sold.style.height = height(m.sold);
      got.style.height = height(m.received);
      return h('a', {class: 'sales-slot' + (m.month === pickedMonth ? ' on' : ''), href: '#/sales/' + m.month, title: `${longMonth(m.month)}: sold ${inr(m.sold)}, received ${inr(m.received)}`},
        h('span', {class: 'sales-bars'}, sold, got), h('span', {class: 'sales-label'}, h('span', {class: 'long'}, shortMonth(m.month)), h('span', {class: 'short', 'aria-hidden': 'true'}, shortMonth(m.month).charAt(0))));
    }));
  const legend = h('div', {class: 'sales-legend'}, h('span', {}, h('i', {class: 'key sold'}), 'Sold (agreed price)'), h('span', {}, h('i', {class: 'key got'}), 'Received'));

  const totals = {won: sum(months.map(m => m.won)), sold: sum(months.map(m => m.sold)), invoiced: sum(months.map(m => m.invoiced)),
    received: sum(months.map(m => m.received)), to_collect: sum(months.map(m => m.to_collect))};
  const monthTable = h('div', {class: 'table-scroll'}, h('table', {class: 'rows sales-table', 'aria-label': 'Sales by month'},
    h('thead', {}, h('tr', {}, ['Month', 'Won', 'Sold', 'Invoiced', 'Received', 'Still to collect'].map((label, i) => h('th', {scope: 'col', class: i ? 'currency' : null}, label)))),
    h('tbody', {}, months.slice().reverse().map(m => h('tr', {class: m.month === pickedMonth ? 'on' : null},
      h('td', {}, link('#/sales/' + m.month, longMonth(m.month))),
      h('td', {class: 'currency'}, m.won || '–'),
      h('td', {class: 'currency'}, m.sold ? inr(m.sold) : '–', m.price_missing ? h('small', {class: 'sales-flag'}, `+ ${m.price_missing} no price`) : null),
      h('td', {class: 'currency'}, m.invoiced ? inr(m.invoiced) : '–'),
      h('td', {class: 'currency'}, m.received ? inr(m.received) : '–'),
      h('td', {class: 'currency'}, m.to_collect ? inr(m.to_collect) : '–')))),
    h('tfoot', {}, h('tr', {}, h('th', {scope: 'row'}, '12 months'),
      ...[totals.won, inr(totals.sold), inr(totals.invoiced), inr(totals.received), inr(totals.to_collect)].map(v => h('td', {class: 'currency'}, v))))));

  let monthPanel = null;
  if (detail) {
    const d = detail;
    const projectRows = d.projects.map(x => [link('#/project/' + x.id, projectTitle(x)), x.project_name || x.service || '–',
      x.agreed_amount == null ? badge('No price', 'orange') : inr(x.agreed_amount), inr(x.received),
      x.agreed_amount == null ? badge('Unknown', 'orange') : inr(Math.max(x.agreed_amount - x.received, 0))]);
    const paymentRows = d.payments.map(x => [day(x.paid_on), link('#/project/' + x.deal_id, projectTitle(x)), KINDS[x.kind] || x.kind, x.method || '–', inr(x.amount)]);
    monthPanel = panel(longMonth(d.month), `${plural(d.won, 'project')} won · ${inr(d.sold)} sold · ${inr(d.invoiced)} invoiced · ${inr(d.received)} received`,
      h('div', {class: 'panel-body sales-detail'},
        h('h3', {}, 'Projects won'),
        d.projects.length ? table([['Client'], ['Project'], ['Agreed', 1], ['Received', 1], ['Balance', 1]], projectRows, 'Projects won in ' + longMonth(d.month)) : empty('No projects won this month.'),
        h('h3', {}, 'Payments received'),
        d.payments.length ? table([['Date'], ['Client'], ['Type'], ['Method'], ['Amount', 1]], paymentRows, 'Payments received in ' + longMonth(d.month)) : empty('No payments this month.')),
      link('#/sales', 'Close'));
  }

  return h('div', {},
    pagehead('Insights', 'Sales', 'Month by month: what you sold, invoiced and received.'),
    h('div', {class: 'stats'},
      stat('#/sales/' + thisMonth.month, 'Received this month', inr(thisMonth.received),
        change == null ? plural(thisMonth.payments, 'payment') : `${change >= 0 ? '+' : ''}${change}% vs ${shortMonth(lastMonth.month)}`, 'cash', 'green'),
      stat('#/sales/' + thisMonth.month, 'Sold this month', inr(thisMonth.sold), plural(thisMonth.won, 'project') + ' won' + (thisMonth.price_missing ? `, ${thisMonth.price_missing} without price` : ''), 'box', 'violet'),
      stat('#/payments', fy.label + ' received', inr(fy.received), `${inr(fy.sold)} sold · ${plural(fy.won, 'project')}`, 'chart'),
      stat('#/payments', 'Still to collect', inr(owed.to_collect), owed.price_missing ? plural(owed.price_missing, 'project') + ' missing a price' : 'On all won projects', 'alert', 'orange', owed.price_missing ? 'emph' : null)),
    h('div', {class: 'stack'},
      monthPanel,
      panel('Last 12 months', 'Tap a month to see its projects and payments.', h('div', {class: 'panel-body'}, legend, chart)),
      panel('Month by month', 'Sold counts projects by the month they were won. Received counts payments by their date.', monthTable)));
}

async function payments() {
  const [{payments: list}, {deals}] = await Promise.all([api('payments'), api('deals?view=projects')]);
  const month = todayIndia().slice(0, 7);
  const owing = deals.filter(d => d.agreed_amount == null || balanceOf(d) > 0);
  return h('div', {},
    pagehead('Billing', 'Payments', 'Money received, what is still to collect, and receipts.'),
    h('div', {class: 'stats'},
      stat('#/payments', 'Received in total', inr(sum(list.map(p => p.amount))), plural(list.length, 'payment'), 'cash', 'green'),
      stat('#/payments', 'Received this month', inr(sum(list.filter(p => p.paid_on.startsWith(month)).map(p => p.amount))), 'This calendar month', 'cal'),
      stat('#/projects', 'Known still to collect', inr(sum(owing.map(d => balanceOf(d) || 0))), plural(deals.filter(d => d.agreed_amount == null).length, 'project price') + ' missing', 'bill', 'orange'),
      stat('#/payments', 'Won, no advance yet', deals.filter(d => !d.received).length, 'Projects without a payment', 'alert', 'violet')),
    h('div', {class: 'stack'},
      panel('Still to collect', 'Projects with a balance, or with no agreed price yet.', table([['Client / Project'], [''], ['Agreed', 1], ['Received', 1], ['Balance', 1]],
        owing.map(d => [h('div', {}, link('#/project/' + d.id, projectTitle(d), 'cell-link'), h('small', {}, d.project_name || d.service || '')),
          d.received ? '' : badge('No advance yet', 'orange'), agreedCell(d), inr(d.received), balanceCell(d)]), 'Still to collect')),
      panel('Payment ledger', 'Every payment you have recorded.', table([['Date'], ['Client'], ['Type'], ['Invoice'], ['Amount', 1], ['']],
        list.map(p => [day(p.paid_on), link('#/project/' + p.deal_id, projectTitle(p), 'cell-link'), [KINDS[p.kind], p.method].filter(Boolean).join(' · '),
          p.invoice_id ? link('#/invoices/' + p.invoice_id, p.invoice_number) : '–', inr(p.amount),
          h('button', {type: 'button', class: 'btn small', onclick: () => receiptReview(p.id).catch(fail)}, icon('print', 15), 'Receipt')]), 'Payments'))));
}

// ---- Reports ----

async function reports() {
  const {months, service, source, totals: t} = await api('reports');
  const rate = row => row.won + row.lost ? Math.round(row.won / (row.won + row.lost) * 100) + '%' : '–';
  const breakdown = (list, label) => table([[label], ['Leads', 1], ['Won', 1], ['Lost', 1], ['Win rate', 1]],
    list.map(row => [label === 'Source' ? SOURCES[row.label] || row.label : row.label, row.leads, row.won, row.lost, rate(row)]), label);
  const allWon = sum(source.map(r => r.won)), allLost = sum(source.map(r => r.lost));
  return h('div', {},
    pagehead('Insights', 'Reports', 'Know what’s quoted, agreed, invoiced and collected.',
      h('a', {class: 'btn', href: '/api/admin/export', download: ''}, 'Download all leads (CSV)')),
    h('div', {class: 'stats'},
      stat('#/leads', 'Quoted (open leads)', inr(t.quoted_open), 'Quotes not yet won or lost', 'people'),
      stat('#/projects', 'Agreed (won projects)', inr(t.agreed), t.price_missing ? plural(t.price_missing, 'project') + ' missing a price' : 'All prices set', 'box', 'violet', t.price_missing ? 'emph' : null),
      stat('#/invoices', 'Invoiced (issued)', inr(t.invoiced), plural(t.invoice_count, 'issued invoice'), 'bill', 'orange'),
      stat('#/payments', 'Paid (received)', inr(t.paid), allWon + allLost ? `Win rate ${Math.round(allWon / (allWon + allLost) * 100)}%` : 'No decided leads yet', 'cash', 'green')),
    h('div', {class: 'stack'},
      panel('Last 12 months', 'Leads received, projects won and money received each month.', table([['Month'], ['Leads', 1], ['Won', 1], ['Received', 1]],
        months.slice().reverse().map(m => [new Date(m.month + '-01T00:00:00Z').toLocaleDateString('en-IN', {timeZone: 'UTC', month: 'short', year: 'numeric'}), m.leads, m.won, inr(m.received)]), 'Monthly')),
      h('div', {class: 'work-grid'},
        panel('By service', 'Win rate counts only leads marked Won or Lost.', breakdown(service, 'Service')),
        panel('By source', 'Spam is left out.', breakdown(source, 'Source')))));
}

// ---- Settings ----

async function settings() {
  const {settings: s} = await api('settings');
  const form = h('form', {class: 'panel-body'},
    h('div', {class: 'form-grid'},
      field('Business name', input('business_name', s.business_name, {maxlength: 100, placeholder: 'HiNexus (shows the logo)'})),
      field('Website', input('website', s.website, {maxlength: 100, placeholder: 'hinexus.in'})),
      field('Phone on invoices', input('phone', s.phone, {maxlength: 40, type: 'tel'})),
      field('Email on invoices', input('email', s.email, {maxlength: 200, type: 'email'})),
      field('Business address', textarea('address', s.address, {maxlength: 300, rows: 3}), true),
      field('GSTIN (only if registered)', input('gstin', s.gstin, {maxlength: 15, pattern: '[0-9A-Za-z]{15}', title: '15 letters and numbers', autocapitalize: 'characters'})),
      field('Default payment terms', textarea('payment_terms', s.payment_terms, {maxlength: 500, rows: 2, placeholder: 'e.g. Please pay within 7 days.'}), true),
      field('How to pay (UPI ID or bank details)', textarea('payment_details', s.payment_details, {maxlength: 500, rows: 3}), true)),
    h('div', {class: 'dialog-actions'}, h('button', {type: 'submit', class: 'btn primary'}, 'Save settings')));
  onSubmit(form, async data => { await api('settings-save', data); toast('Settings saved'); await render(); });
  return h('div', {},
    pagehead('Workspace', 'Settings', 'Business details printed on your invoices and receipts.'),
    h('div', {class: 'callout info'}, icon('alert'), h('span', {}, h('strong', {}, 'Only what you enter here is printed. '),
      'Empty fields are left off. A GSTIN is shown if you add one, but no tax is calculated, so check with your accountant before charging GST.')),
    panel('Invoice business profile', 'Shown at the top of every invoice and receipt.', form));
}

// ---- Router ----

const NAV = [
  ['Overview', [['', 'Dashboard', 'dash'], ['leads', 'Leads', 'people'], ['clients', 'Clients', 'client'], ['projects', 'Projects', 'box'], ['followups', 'Follow-ups', 'clock']]],
  ['Billing', [['invoices', 'Invoices', 'bill'], ['payments', 'Payments', 'cash'], ['sales', 'Sales', 'trend'], ['reports', 'Reports', 'chart'], ['settings', 'Settings', 'settings']]],
];
const ROUTES = {'': dashboard, leads, lead: leadPage, new: newLead, clients, client: clientPage, projects, project: projectPage,
  followups, invoices: invoicesPage, payments, sales, reports, settings};
const SECTION = {lead: 'leads', new: 'leads', client: 'clients', project: 'projects'};
const TITLES = {'': 'Dashboard', leads: 'Leads', lead: 'Lead', new: 'Add lead', clients: 'Clients', client: 'Client', projects: 'Projects', project: 'Project',
  followups: 'Follow-ups', invoices: 'Invoices', payments: 'Payments', sales: 'Sales', reports: 'Reports', settings: 'Settings'};
let badges = {followups: 0, leads: 0};
// Bottom tabs on phones; "More" opens the full menu.
const TABS = [['', 'Home', 'dash'], ['leads', 'Leads', 'people'], ['projects', 'Projects', 'box'], ['invoices', 'Invoices', 'bill']];

function drawNav(current) {
  const nav = document.getElementById('nav');
  nav.replaceChildren(...NAV.flatMap(([label, items]) => [h('div', {class: 'nav-label'}, label), ...items.map(([slug, name, ic]) => {
    const on = current === slug;
    const count = badges[slug];
    return h('a', {href: '#/' + slug, class: 'nav' + (on ? ' on' : ''), 'aria-current': on ? 'page' : null}, icon(ic, 18), name,
      count ? h('span', {class: 'nav-count', 'aria-label': `${count} waiting`}, count) : null);
  })]));
  const open = document.getElementById('sidebar').classList.contains('open');
  document.getElementById('tabbar').replaceChildren(...TABS.map(([slug, name, ic]) => {
    const on = !open && current === slug;
    const count = badges[slug];
    return h('a', {href: '#/' + slug, class: 'tab' + (on ? ' on' : ''), 'aria-current': on ? 'page' : null}, icon(ic, 20), h('span', {}, name),
      count ? h('span', {class: 'tab-count', 'aria-label': `${count} waiting`}, count) : null);
  }), h('button', {type: 'button', class: 'tab' + (open || !TABS.some(([slug]) => slug === current) ? ' on' : ''), 'aria-expanded': String(open),
    'aria-controls': 'sidebar', onclick: toggleMenu}, icon('more', 20), h('span', {}, 'More')));
}

// Detail pages go back to their list. Back uses browser history when the user came from inside the admin.
const PARENT = {lead: 'leads', new: 'leads', client: 'clients', project: 'projects'};
const trail = [];
const back = document.getElementById('back');
back.append(icon('back', 18), h('span', {}, 'Back'));
back.addEventListener('click', event => {
  if (trail.length > 1) { event.preventDefault(); history.back(); }
});
function noteVisit() {
  if (trail.at(-2) === location.hash) trail.pop();
  else if (trail.at(-1) !== location.hash) trail.push(location.hash);
}
function drawCrumbs(page, arg) {
  const parent = PARENT[page] ?? (page === 'sales' && arg ? 'sales' : null);
  const link = document.getElementById('crumb-parent');
  back.hidden = parent == null;
  link.hidden = document.getElementById('crumb-parent-sep').hidden = parent == null;
  if (parent != null) {
    back.href = link.href = '#/' + parent;
    back.setAttribute('aria-label', 'Back to ' + TITLES[parent]);
    link.textContent = TITLES[parent];
  }
  document.getElementById('crumb').textContent = page === 'sales' && /^\d{4}-\d{2}$/.test(arg || '') ? longMonth(arg) : TITLES[page];
}

const menu = document.getElementById('menu');
menu.append(icon('menu'));
function toggleMenu() {
  const open = document.getElementById('sidebar').classList.toggle('open');
  menu.setAttribute('aria-expanded', String(open));
  document.body.classList.toggle('menu-open', open);
  const [name] = location.hash.replace(/^#\/?/, '').split('/');
  const page = Object.hasOwn(ROUTES, name) ? name : '';
  drawNav(SECTION[page] ?? page);
}
menu.addEventListener('click', toggleMenu);
document.addEventListener('click', event => {
  // composedPath still holds the tapped element when the tab bar was redrawn during this click.
  const inside = event.composedPath().some(el => ['sidebar', 'tabbar', 'menu'].includes(el.id));
  if (document.body.classList.contains('menu-open') && !inside) toggleMenu();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && document.getElementById('sidebar').classList.contains('open')) toggleMenu();
});

let renderCount = 0;
async function render() {
  const [name, arg] = location.hash.replace(/^#\/?/, '').split('/');
  const page = Object.hasOwn(ROUTES, name) ? name : '';
  const current = SECTION[page] ?? page;
  document.getElementById('sidebar').classList.remove('open');
  menu.setAttribute('aria-expanded', 'false');
  document.body.classList.remove('menu-open');
  noteVisit();
  drawCrumbs(page, arg);
  drawNav(current);
  const count = ++renderCount;
  const scroll = window.scrollY;
  const samePage = render.last === location.hash;
  render.last = location.hash;
  if (!samePage) view.replaceChildren(h('p', {class: 'loading'}, 'Loading…'));
  try {
    const content = await ROUTES[page](arg);
    if (count !== renderCount) return;
    document.body.classList.remove('signed-out');
    view.replaceChildren(content);
    // On a record page, show its name in the breadcrumb.
    const title = PARENT[page] ? content.querySelector('h1')?.textContent : null;
    if (title && page !== 'new') document.getElementById('crumb').textContent = title;
    window.scrollTo(0, samePage ? scroll : 0);
  } catch (error) {
    if (count === renderCount) view.replaceChildren(errorBox(error));
    return;
  }
  refreshBadges(current);
}

async function refreshBadges(current) {
  try {
    const {summary: s, user} = await api('summary');
    badges = {followups: s.followups + s.untouched, leads: s.unread};
    drawNav(current);
    document.getElementById('who').replaceChildren(h('strong', {}, 'Signed in'), user);
    document.getElementById('top-right').replaceChildren(h('span', {class: 'who'}, user),
      h('button', {type: 'button', class: 'btn small', onclick: signOut}, 'Sign out'));
  } catch {
    // The page itself already shows any sign-in problem.
  }
}

// A click anywhere on a list row or client card opens that row's record (its first link), unless a button or link was clicked.
document.addEventListener('click', event => {
  const row = event.target.closest('table.rows tbody tr, article.record');
  if (!row || event.target.closest('a, button, input, select, textarea, label, summary')) return;
  if (window.getSelection()?.toString()) return;
  const target = row.querySelector('a[href^="#/"]');
  if (!target) return;
  if (event.ctrlKey || event.metaKey) window.open(target.href, '_blank');
  else location.hash = target.getAttribute('href');
});

window.addEventListener('hashchange', render);
render();
