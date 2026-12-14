'use strict';
// HiNexus admin. All data comes from /api/admin/* (worker/admin.js).
// Anything a visitor typed is added with textContent, never as HTML.

const view = document.getElementById('view');
const STAGES = {new: 'New', contacted: 'Contacted', quoted: 'Quoted', won: 'Won', lost: 'Lost', spam: 'Spam'};
const WORK = {not_started: 'Not started', in_progress: 'In progress', client_review: 'Client review', submitted: 'Submitted', completed: 'Completed'};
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

const inr = amount => '₹' + Number(amount || 0).toLocaleString('en-IN');
const when = stamp => stamp ? new Date(stamp.replace(' ', 'T') + 'Z').toLocaleString('en-IN', {
  timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit'
}) : '';
const day = date => date ? new Date(date + 'T00:00:00Z').toLocaleDateString('en-IN', {timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric'}) : '';
const monthName = month => new Date(month + '-01T00:00:00Z').toLocaleDateString('en-IN', {timeZone: 'UTC', month: 'short', year: 'numeric'});
const todayIndia = () => new Date(Date.now() + 330 * 60e3).toISOString().slice(0, 10);
const badge = (map, key, prefix) => h('span', {class: `badge ${prefix}-${key}`}, map[key] || key);
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

const head = (title, ...extra) => {
  document.title = title + ' | HiNexus admin';
  return h('div', {class: 'page-head'}, h('h1', {}, title), extra.length ? h('div', {class: 'actions'}, extra) : null);
};
const section = (title, ...kids) => h('section', {}, title ? h('h2', {}, title) : null, kids);
const empty = message => h('p', {class: 'empty'}, message);
const field = (label, control) => h('label', {class: 'field'}, h('span', {}, label), control);
function input(name, value, attrs) {
  const el = h('input', {name, ...attrs});
  el.value = value ?? '';
  return el;
}
const amountInput = (name, value) => input(name, value, {type: 'number', min: 0, max: 1000000000, step: 1, inputmode: 'numeric'});
function textarea(name, value, attrs) {
  const el = h('textarea', {name, rows: 4, ...attrs});
  el.value = value ?? '';
  return el;
}
function select(name, options, value) {
  const el = h('select', {name}, options.map(([key, label]) => h('option', {value: key}, label)));
  el.value = value ?? '';
  return el;
}
function serviceSelect(value) {
  const options = SERVICES.includes(value) || !value ? SERVICES : [value, ...SERVICES];
  return select('service', [['', 'Not set'], ...options.map(s => [s, s])], value);
}

function toast(message, bad) {
  const box = document.getElementById('toast');
  box.textContent = message;
  box.classList.toggle('bad', !!bad);
  box.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { box.hidden = true; }, 3200);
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
    throw new Error(response.status === 400 ? 'Please check the details and try again.' : response.status === 404 ? 'That item no longer exists.' : 'Something went wrong. Please try again.');
  }
  return data;
}

function signInForm() {
  document.title = 'Sign in | HiNexus admin';
  document.body.classList.add('signed-out');
  const message = h('p', {class: 'login-error', role: 'alert'});
  const button = h('button', {type: 'submit', class: 'btn primary'}, 'Sign in');
  const form = h('form', {class: 'panel login'},
    h('h1', {}, 'Sign in'),
    field('Username', input('username', '', {autocomplete: 'username', autocapitalize: 'none', spellcheck: 'false', required: true})),
    field('Password', input('password', '', {type: 'password', autocomplete: 'current-password', required: true})),
    message,
    h('div', {class: 'actions'}, button));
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
  if (error instanceof SignedOut) {
    const message = error.message === 'setup'
      ? 'The admin sign-in is not set up yet. Add the three admin secrets to the Worker, then reload this page.'
      : 'Could not reach the server. Check your connection, then reload.';
    return h('div', {class: 'error'}, h('p', {}, message), h('button', {type: 'button', class: 'btn', onclick: () => location.reload()}, 'Reload'));
  }
  return h('div', {class: 'error'}, error.message || 'Something went wrong.');
}

function fail(error) {
  if (error instanceof SignedOut) view.replaceChildren(errorBox(error));
  else toast(error.message || 'Something went wrong.', true);
}

// A button that stays disabled while its action runs.
function action(label, kind, run) {
  const button = h('button', {type: 'button', class: 'btn ' + (kind || '')}, label);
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
    button.disabled = true;
    try { await run(Object.fromEntries(new FormData(form)), form); } catch (error) { fail(error); }
    button.disabled = false;
  });
}

// Only the fields that differ from what the lead already has.
function changedFields(deal, data) {
  const changes = {};
  for (const [key, value] of Object.entries(data)) {
    if (String(deal[key] ?? '') !== value.trim()) changes[key] = value;
  }
  return changes;
}

function leadRow(deal, extra) {
  return h('li', {}, h('a', {class: 'row' + (deal.read_at ? '' : ' unread'), href: '#/lead/' + deal.id},
    h('span', {class: 'row-main'},
      h('strong', {}, deal.name || '(no name)'),
      deal.read_at ? null : h('span', {class: 'sr'}, 'Not opened yet'),
      h('span', {class: 'muted small'}, [deal.service, SOURCES[deal.source], deal.phone].filter(Boolean).join(' · '))),
    h('span', {class: 'row-side'}, badge(STAGES, deal.stage, 'stage'), h('span', {class: 'muted small'}, extra || when(deal.created_at)))));
}
const leadList = deals => h('ul', {class: 'list'}, deals.map(deal => leadRow(deal)));

function table(headers, rows) {
  return h('div', {class: 'table'}, h('table', {},
    h('thead', {}, h('tr', {}, headers.map(([label, num]) => h('th', {class: num ? 'num' : null, scope: 'col'}, label)))),
    h('tbody', {}, rows.map(cells => h('tr', {}, cells.map((cell, i) => h('td', {class: headers[i][1] ? 'num' : null}, cell)))))));
}

const isOverdue = deal => deal.due_date && deal.due_date < todayIndia() && !['submitted', 'completed'].includes(deal.work_status);
const dueCell = deal => deal.due_date ? h('span', {class: isOverdue(deal) ? 'overdue' : null}, day(deal.due_date) + (isOverdue(deal) ? ' · overdue' : '')) : '';
const balanceOf = deal => Math.max((deal.agreed_amount || 0) - deal.received, 0);

// ---- Pages ----

async function dashboard() {
  const [{summary: s}, {deals}] = await Promise.all([api('summary'), api('deals?view=leads')]);
  const tile = (label, value, href, tone) => h(href ? 'a' : 'div', {class: 'tile' + (tone && value ? ' ' + tone : ''), href},
    h('span', {class: 'tile-label'}, label), h('strong', {}, value));
  const decided = s.all_won + s.all_lost;
  return h('div', {},
    head('Dashboard', h('a', {class: 'btn primary', href: '#/new'}, 'Add lead'), h('button', {type: 'button', class: 'btn phone-only', onclick: signOut}, 'Sign out')),
    section('Needs attention', h('div', {class: 'tiles'},
      tile('New, not opened', s.unread, '#/leads', 'blue'),
      tile('Follow-ups due', s.followups, '#/followups', 'amber'),
      tile('Not contacted for 2+ days', s.untouched, '#/followups', 'red'),
      tile('Work overdue', s.overdue, '#/projects', 'red'),
      tile('Won, no advance yet', s.no_advance, '#/payments', 'amber'),
      tile('Active projects', s.active, '#/projects'))),
    section('Money', h('div', {class: 'tiles'},
      tile('Agreed on won projects', inr(s.agreed)),
      tile('Received', inr(s.received)),
      tile('Still to collect', inr(s.pending), '#/payments', s.pending ? 'amber' : null),
      tile('Received this month', inr(s.month_received)))),
    section('This month', h('div', {class: 'tiles'},
      tile('New leads', s.month_leads, '#/leads'),
      tile('Projects won', s.month_won, '#/projects'),
      tile('Win rate (all time)', decided ? Math.round(s.all_won / decided * 100) + '%' : '–'))),
    section('Latest leads', deals.length ? leadList(deals.slice(0, 6)) : empty('No leads yet. New website enquiries and chat leads will appear here.'),
      deals.length > 6 ? h('p', {}, h('a', {href: '#/leads'}, 'See all leads')) : null));
}

const leadFilters = {q: '', stage: '', service: '', source: '', archived: false};
async function leads() {
  const box = h('div', {});
  let timer;
  const load = async () => {
    const params = new URLSearchParams({view: leadFilters.archived ? 'archived' : 'leads'});
    for (const key of ['q', 'stage', 'service', 'source']) if (leadFilters[key]) params.set(key, leadFilters[key]);
    try {
      const {deals} = await api('deals?' + params);
      box.replaceChildren(deals.length
        ? h('div', {}, h('p', {class: 'muted small'}, plural(deals.length, 'lead')), leadList(deals))
        : empty('No leads match these filters.'));
    } catch (error) {
      box.replaceChildren(errorBox(error));
    }
  };
  const change = key => event => { leadFilters[key] = event.target.type === 'checkbox' ? event.target.checked : event.target.value; load(); };
  const search = input('q', leadFilters.q, {type: 'search', placeholder: 'Search name, phone, email, ID', 'aria-label': 'Search leads'});
  search.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { leadFilters.q = search.value; load(); }, 250); });
  const stage = select('stage', [['', 'All stages'], ...Object.entries(STAGES)], leadFilters.stage);
  const service = select('service', [['', 'All services'], ...SERVICES.map(s => [s, s])], leadFilters.service);
  const source = select('source', [['', 'All sources'], ...Object.entries(SOURCES)], leadFilters.source);
  stage.setAttribute('aria-label', 'Stage');
  service.setAttribute('aria-label', 'Service');
  source.setAttribute('aria-label', 'Source');
  stage.addEventListener('change', change('stage'));
  service.addEventListener('change', change('service'));
  source.addEventListener('change', change('source'));
  const archived = h('input', {type: 'checkbox', onchange: change('archived')});
  archived.checked = leadFilters.archived;
  await load();
  return h('div', {},
    head('Leads', h('a', {class: 'btn primary', href: '#/new'}, 'Add lead')),
    h('div', {class: 'filters'}, search, stage, service, source, h('label', {class: 'check'}, archived, 'Archived')),
    box);
}

const projectFilters = {work: '', done: false};
async function projects() {
  const box = h('div', {});
  const load = async () => {
    const params = new URLSearchParams({view: 'projects'});
    if (projectFilters.work) params.set('work_status', projectFilters.work);
    try {
      const {deals} = await api('deals?' + params);
      const shown = deals.filter(deal => projectFilters.done || projectFilters.work || deal.work_status !== 'completed');
      box.replaceChildren(shown.length ? table(
        [['Client'], ['Work'], ['Due'], ['Agreed', 1], ['Received', 1], ['Balance', 1]],
        shown.map(deal => [
          h('a', {href: '#/lead/' + deal.id}, deal.name || '(no name)'),
          badge(WORK, deal.work_status, 'work'), dueCell(deal),
          deal.agreed_amount == null ? 'Not set' : inr(deal.agreed_amount), inr(deal.received),
          deal.agreed_amount == null ? '' : inr(balanceOf(deal)),
        ])) : empty('No projects here. Open a lead and choose "Won, start project" to add one.'));
    } catch (error) {
      box.replaceChildren(errorBox(error));
    }
  };
  const work = select('work', [['', 'All work stages'], ...Object.entries(WORK)], projectFilters.work);
  work.setAttribute('aria-label', 'Work stage');
  work.addEventListener('change', () => { projectFilters.work = work.value; load(); });
  const done = h('input', {type: 'checkbox', onchange: event => { projectFilters.done = event.target.checked; load(); }});
  done.checked = projectFilters.done;
  await load();
  return h('div', {}, head('Projects'), h('div', {class: 'filters'}, work, h('label', {class: 'check'}, done, 'Show completed')), box);
}

async function payments() {
  const [{payments: list}, {deals}] = await Promise.all([api('payments'), api('deals?view=projects')]);
  const month = todayIndia().slice(0, 7);
  const owing = deals.filter(deal => deal.received === 0 || balanceOf(deal) > 0);
  return h('div', {},
    head('Payments'),
    h('div', {class: 'totals'},
      h('div', {}, 'Received in total', h('strong', {}, inr(list.reduce((sum, p) => sum + p.amount, 0)))),
      h('div', {}, 'Received this month', h('strong', {}, inr(list.filter(p => p.paid_on.startsWith(month)).reduce((sum, p) => sum + p.amount, 0)))),
      h('div', {}, 'Still to collect', h('strong', {}, inr(owing.reduce((sum, deal) => sum + balanceOf(deal), 0))))),
    section('Still to collect', owing.length ? table(
      [['Client'], [''], ['Agreed', 1], ['Received', 1], ['Balance', 1]],
      owing.map(deal => [
        h('a', {href: '#/lead/' + deal.id}, deal.name || '(no name)'),
        deal.received === 0 ? h('span', {class: 'badge flag'}, 'No advance yet') : '',
        deal.agreed_amount == null ? 'Not set' : inr(deal.agreed_amount), inr(deal.received), inr(balanceOf(deal)),
      ])) : empty('Nothing to collect.')),
    section('All payments', list.length ? table(
      [['Date'], ['Client'], ['Type'], ['Method'], ['Amount', 1]],
      list.map(p => [day(p.paid_on), h('a', {href: '#/lead/' + p.deal_id}, p.name || '(no name)'), KINDS[p.kind], p.method || '', inr(p.amount)]))
      : empty('No payments recorded yet. Add them from a project page.')));
}

async function followups() {
  const {due, untouched, upcoming} = await api('followups');
  const rows = (list, label) => h('ul', {class: 'list'}, list.map(deal => leadRow(deal, label(deal))));
  return h('div', {},
    head('Follow-ups'),
    section('Due today or overdue', due.length ? rows(due, deal => 'Follow up ' + day(deal.next_follow_up)) : empty('Nothing due.')),
    section('Not contacted for 2+ days', untouched.length ? rows(untouched, deal => 'Received ' + when(deal.created_at)) : empty('Everyone has been contacted.')),
    section('Coming up in the next 7 days', upcoming.length ? rows(upcoming, deal => 'Follow up ' + day(deal.next_follow_up)) : empty('No follow-ups planned this week.')));
}

async function reports() {
  const {months, service, source} = await api('reports');
  const most = Math.max(1, ...months.map(m => m.leads));
  const bar = n => {
    const fill = h('div', {class: 'bar'});
    fill.style.width = (n / most * 100) + '%';
    return h('div', {class: 'barcell'}, h('span', {}, n), h('div', {class: 'track'}, fill));
  };
  const rate = row => row.won + row.lost ? Math.round(row.won / (row.won + row.lost) * 100) + '%' : '–';
  const breakdown = (list, label) => list.length ? table(
    [[label], ['Leads', 1], ['Won', 1], ['Lost', 1], ['Win rate', 1]],
    list.map(row => [label === 'Source' ? SOURCES[row.label] || row.label : row.label, row.leads, row.won, row.lost, rate(row)])) : empty('No leads yet.');
  return h('div', {},
    head('Reports', h('a', {class: 'btn', href: '/api/admin/export', download: ''}, 'Download all leads (CSV)')),
    section('Last 12 months', table(
      [['Month'], ['Leads'], ['Won', 1], ['Received', 1]],
      months.slice().reverse().map(m => [monthName(m.month), bar(m.leads), m.won, inr(m.received)]))),
    section('By service', breakdown(service, 'Service')),
    section('By source', breakdown(source, 'Source')),
    h('p', {class: 'muted small'}, 'Win rate counts only leads marked Won or Lost. Spam is left out.'));
}

async function newLead() {
  const form = h('form', {class: 'panel'},
    h('div', {class: 'grid'},
      field('Name *', input('name', '', {maxlength: 100, required: true, autocomplete: 'off'})),
      field('Phone', input('phone', '', {maxlength: 32, type: 'tel'})),
      field('Email', input('email', '', {maxlength: 200, type: 'email'})),
      field('Business', input('business', '', {maxlength: 120})),
      field('City', input('city', '', {maxlength: 80})),
      field('Service', serviceSelect(''))),
    field('What they need', textarea('details', '', {maxlength: 4000})),
    h('div', {class: 'actions'}, h('button', {type: 'submit', class: 'btn primary'}, 'Add lead'), h('a', {class: 'btn', href: '#/leads'}, 'Cancel')));
  onSubmit(form, async data => {
    const {id} = await api('create', data);
    toast('Lead added');
    location.hash = '#/lead/' + id;
  });
  return h('div', {}, h('a', {class: 'back', href: '#/leads'}, '← Leads'), head('Add a lead'),
    h('p', {class: 'muted'}, 'For clients who reached you by WhatsApp, phone or a referral.'), form);
}

async function leadPage(id) {
  const {deal: d, notes, payments: paid, activity} = await api('deal?id=' + encodeURIComponent(id || ''));
  const save = async (changes, message) => {
    await api('update', {id: d.id, changes});
    toast(message || 'Saved');
    await render();
  };

  // Contact
  let whatsapp = (d.phone || '').replace(/\D/g, '');
  if (whatsapp.length === 10) whatsapp = '91' + whatsapp;
  const facts = [['Phone', d.phone], ['Email', d.email], ['Business', d.business], ['City', d.city], ['Service', d.service]]
    .filter(([, value]) => value).flatMap(([label, value]) => [h('dt', {}, label), h('dd', {}, value)]);
  const edit = h('form', {},
    h('div', {class: 'grid'},
      field('Name', input('name', d.name, {maxlength: 100, required: true})),
      field('Phone', input('phone', d.phone, {maxlength: 32, type: 'tel'})),
      field('Email', input('email', d.email, {maxlength: 200, type: 'email'})),
      field('Business', input('business', d.business, {maxlength: 120})),
      field('City', input('city', d.city, {maxlength: 80})),
      field('Service', serviceSelect(d.service))),
    field('What they need', textarea('details', d.details, {maxlength: 4000})),
    h('div', {class: 'actions'}, h('button', {type: 'submit', class: 'btn primary'}, 'Save details')));
  onSubmit(edit, async data => {
    const changes = changedFields(d, data);
    if (!Object.keys(changes).length) return toast('Nothing changed');
    await save(changes, 'Details saved');
  });
  const contact = h('div', {class: 'panel'}, h('h2', {}, 'Contact'),
    facts.length ? h('dl', {class: 'kv'}, facts) : h('p', {class: 'muted'}, 'No contact details.'),
    h('div', {class: 'actions'},
      d.phone && h('a', {class: 'btn', href: 'tel:' + d.phone.replace(/[^\d+]/g, '')}, 'Call'),
      whatsapp.length >= 8 && h('a', {class: 'btn', href: 'https://wa.me/' + whatsapp, target: '_blank', rel: 'noopener noreferrer'}, 'WhatsApp'),
      d.email && h('a', {class: 'btn', href: 'mailto:' + d.email}, 'Email')),
    d.details ? h('p', {class: 'message'}, d.details) : null,
    h('details', {class: 'edit'}, h('summary', {}, 'Edit contact details'), edit));

  // Progress
  const stage = select('stage', Object.entries(STAGES), d.stage);
  const lostPart = h('div', {class: 'grid'}, field('Why was it lost?', input('lost_reason', d.lost_reason, {maxlength: 300})));
  const wonPart = h('div', {class: 'grid'},
    field('Work status', select('work_status', Object.entries(WORK), d.work_status)),
    field('Agreed amount (₹)', amountInput('agreed_amount', d.agreed_amount)),
    field('Due date', input('due_date', d.due_date, {type: 'date'})));
  const showParts = () => { lostPart.hidden = stage.value !== 'lost'; wonPart.hidden = stage.value !== 'won'; };
  stage.addEventListener('change', showParts);
  showParts();
  const progress = h('form', {class: 'panel'}, h('h2', {}, 'Progress'),
    h('div', {class: 'grid'},
      field('Stage', stage),
      field('Quote (₹)', amountInput('quoted_amount', d.quoted_amount)),
      field('Next follow-up', input('next_follow_up', d.next_follow_up, {type: 'date'}))),
    lostPart, wonPart,
    h('div', {class: 'actions'}, h('button', {type: 'submit', class: 'btn primary'}, 'Save progress')));
  onSubmit(progress, async data => {
    const changes = changedFields(d, data);
    if (!Object.keys(changes).length) return toast('Nothing changed');
    await save(changes);
  });

  // Payments
  const received = paid.reduce((sum, p) => sum + p.amount, 0);
  const payForm = h('form', {},
    h('div', {class: 'grid'},
      field('Type', select('kind', Object.entries(KINDS), paid.length ? 'part' : 'advance')),
      field('Amount (₹)', input('amount', '', {type: 'number', min: 1, max: 1000000000, step: 1, inputmode: 'numeric', required: true})),
      field('Date', input('paid_on', todayIndia(), {type: 'date', required: true})),
      field('Method', select('method', [['', 'Not set'], ...METHODS.map(m => [m, m])], 'UPI')),
      field('Note', input('note', '', {maxlength: 300}))),
    h('div', {class: 'actions'}, h('button', {type: 'submit', class: 'btn primary'}, 'Add payment')));
  onSubmit(payForm, async data => {
    await api('payment', {deal_id: d.id, ...data});
    toast('Payment added');
    await render();
  });
  const money = d.stage === 'won' || paid.length ? h('div', {class: 'panel'}, h('h2', {}, 'Payments'),
    h('div', {class: 'totals'},
      h('div', {}, 'Agreed', h('strong', {}, d.agreed_amount == null ? 'Not set' : inr(d.agreed_amount))),
      h('div', {}, 'Received', h('strong', {}, inr(received))),
      h('div', {}, 'Balance', h('strong', {}, d.agreed_amount == null ? '–' : inr(Math.max(d.agreed_amount - received, 0))))),
    d.stage === 'won' && !paid.length ? h('p', {}, h('span', {class: 'badge flag'}, 'No advance yet')) : null,
    payForm,
    paid.length ? h('ul', {class: 'timeline'}, paid.map(p => h('li', {},
      h('div', {}, h('strong', {}, inr(p.amount)), ' ', KINDS[p.kind],
        h('time', {}, [day(p.paid_on), p.method].filter(Boolean).join(' · ')), p.note ? h('p', {}, p.note) : null),
      action('Remove', 'small danger', async () => {
        if (!confirm(`Remove this ${inr(p.amount)} payment?`)) return;
        await api('payment-delete', {id: p.id});
        toast('Payment removed');
        await render();
      })))) : null) : null;

  // Notes
  const noteForm = h('form', {},
    field('Add a note', textarea('note', '', {maxlength: 2000, rows: 3, required: true, placeholder: 'What did you discuss? What happens next?'})),
    h('div', {class: 'actions'}, h('button', {type: 'submit', class: 'btn primary'}, 'Add note')));
  onSubmit(noteForm, async data => {
    await api('note', {deal_id: d.id, note: data.note});
    toast('Note added');
    await render();
  });
  const notePanel = h('div', {class: 'panel'}, h('h2', {}, 'Notes'), noteForm,
    notes.length ? h('ul', {class: 'timeline'}, notes.map(n => h('li', {}, h('div', {}, h('time', {}, when(n.created_at)), h('p', {}, n.note))))) : null);

  // Dates and history
  const dates = [['Received', when(d.created_at)], ['Opened', when(d.read_at)], ['Contacted', when(d.contacted_at)],
    ['Won', when(d.won_at)], ['Submitted', when(d.submitted_at)], ['Last change', when(d.updated_at)]]
    .filter(([, value]) => value).flatMap(([label, value]) => [h('dt', {}, label), h('dd', {}, value)]);
  const history = h('div', {class: 'panel'}, h('h2', {}, 'Timeline'), h('dl', {class: 'kv'}, dates),
    activity.length ? h('ul', {class: 'timeline'}, activity.map(a => h('li', {}, h('div', {}, h('time', {}, when(a.created_at)), a.detail)))) : null);

  const quick = h('div', {class: 'actions'},
    d.stage === 'new' && action('Mark contacted', '', () => save({stage: 'contacted'}, 'Marked as contacted')),
    OPEN.includes(d.stage) && action('Won, start project', 'primary', () => save({stage: 'won'}, 'Moved to projects')),
    action(d.archived ? 'Restore' : 'Archive', '', () => save({archived: !d.archived}, d.archived ? 'Restored' : 'Archived')),
    d.stage === 'spam'
      ? action('Not spam', '', () => save({stage: 'new'}, 'Moved back to leads'))
      : action('Spam', 'danger', () => save({stage: 'spam'}, 'Marked as spam')));

  const back = d.stage === 'won' ? ['#/projects', '← Projects'] : ['#/leads', '← Leads'];
  return h('div', {},
    h('a', {class: 'back', href: back[0]}, back[1]),
    head(d.name || '(no name)'),
    h('div', {class: 'meta'}, badge(STAGES, d.stage, 'stage'), d.stage === 'won' ? badge(WORK, d.work_status, 'work') : null,
      d.archived ? h('span', {class: 'badge'}, 'Archived') : null,
      h('span', {}, [d.ref, SOURCES[d.source], when(d.created_at)].filter(Boolean).join(' · '))),
    quick,
    h('div', {class: 'cols'}, h('div', {}, contact, notePanel), h('div', {}, progress, money, history)));
}

// ---- Router ----

const ROUTES = {'': dashboard, leads, projects, payments, followups, reports, new: newLead, lead: leadPage};
const NAV = {'': 'dashboard', lead: 'leads', new: 'leads'};
let renderCount = 0;

async function render() {
  const [name, arg] = location.hash.replace(/^#\/?/, '').split('/');
  const page = ROUTES[name] ? name : '';
  const current = NAV[page] ?? page;
  for (const link of document.querySelectorAll('#nav a')) {
    if (link.dataset.route === current) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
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
    window.scrollTo(0, samePage ? scroll : 0);
  } catch (error) {
    if (count === renderCount) view.replaceChildren(errorBox(error));
  }
  refreshBadges();
}

async function refreshBadges() {
  try {
    const {summary: s, user} = await api('summary');
    const set = (el, n) => { el.textContent = n; el.hidden = !n; };
    set(document.getElementById('unread-badge'), s.unread);
    set(document.getElementById('due-badge'), s.followups + s.untouched);
    document.getElementById('who').replaceChildren('Signed in as ', user, h('br'), h('button', {type: 'button', class: 'link', onclick: signOut}, 'Sign out'));
  } catch {
    // The page itself already shows any sign-in problem.
  }
}

window.addEventListener('hashchange', render);
render();
