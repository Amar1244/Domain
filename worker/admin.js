// Admin API behind /api/admin/*. Cloudflare Access guards /admin and /api/admin, and
// this file checks the Access login again on every request, so the data stays private
// even if the Access setup is wrong or the Worker is reached another way.
// Needs three Worker secrets: ACCESS_TEAM_DOMAIN, ACCESS_AUD and ADMIN_EMAILS.

const STAGES = {new: 'New', contacted: 'Contacted', quoted: 'Quoted', won: 'Won', lost: 'Lost', spam: 'Spam'};
const WORK = {not_started: 'Not started', in_progress: 'In progress', client_review: 'Client review', submitted: 'Submitted', completed: 'Completed'};
const KINDS = {advance: 'Advance', part: 'Part payment', final: 'Final payment'};
const SOURCES = {enquiry: 'Website form', chat: 'Chat', manual: 'Added by hand'};
const METHODS = ['UPI', 'Bank', 'Cash', 'Other'];
// The database clock is UTC; dates the owner picks are India dates.
const TODAY = "date('now', '+330 minutes')";
const THIS_MONTH = "strftime('%Y-%m', 'now', '+330 minutes')";
const OPEN = "('new', 'contacted', 'quoted')";

const reply = (status, body) => new Response(JSON.stringify(body), {
  status, headers: {'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff'}
});

class Invalid extends Error {}

// ---- Login check (Cloudflare Access token) ----

let certCache = {team: '', at: 0, keys: []};
const fromB64url = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
const readJson = s => JSON.parse(new TextDecoder().decode(fromB64url(s)));

async function accessKeys(team, refresh) {
  if (!refresh && certCache.team === team && Date.now() - certCache.at < 3600e3) return certCache.keys;
  const response = await fetch(`https://${team}/cdn-cgi/access/certs`);
  if (!response.ok) throw new Error('Could not load Access keys');
  const {keys} = await response.json();
  certCache = {team, at: Date.now(), keys};
  return keys;
}

function adminConfig(env) {
  const team = String(env.ACCESS_TEAM_DOMAIN || '').trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  const emails = String(env.ADMIN_EMAILS || '').toLowerCase().split(/[\s,]+/).filter(Boolean);
  const aud = String(env.ACCESS_AUD || '').trim();
  return team && aud && emails.length ? {team, aud, emails} : null;
}

async function adminUser(request, config) {
  const token = request.headers.get('Cf-Access-Jwt-Assertion');
  if (!token) return null;
  try {
    const [head, body, signature] = token.split('.');
    const header = readJson(head), claims = readJson(body);
    if (header.alg !== 'RS256') return null;
    let jwk = (await accessKeys(config.team)).find(key => key.kid === header.kid);
    if (!jwk) jwk = (await accessKeys(config.team, true)).find(key => key.kid === header.kid);
    if (!jwk) return null;
    const key = await crypto.subtle.importKey('jwk', jwk, {name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256'}, false, ['verify']);
    const valid = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, fromB64url(signature), new TextEncoder().encode(head + '.' + body));
    const now = Date.now() / 1000;
    if (!valid || claims.iss !== 'https://' + config.team || ![].concat(claims.aud).includes(config.aud)) return null;
    if (!(claims.exp > now) || (claims.nbf && claims.nbf > now + 60)) return null;
    const email = String(claims.email || '').toLowerCase();
    return config.emails.includes(email) ? email : null;
  } catch {
    return null;
  }
}

// ---- Data ----

// Contact details come from the deal row first, then the original enquiry or chat.
const DEALS = `SELECT d.id, d.source, d.source_id, d.stage, d.work_status, d.quoted_amount, d.agreed_amount,
  d.lost_reason, d.read_at, d.contacted_at, d.won_at, d.next_follow_up, d.due_date, d.submitted_at,
  d.business, d.city, d.archived, d.created_at, d.updated_at,
  COALESCE(d.name, e.name, c.name) AS name,
  COALESCE(d.phone, e.phone, c.phone) AS phone,
  COALESCE(d.email, e.email) AS email,
  COALESCE(d.service, e.service, CASE c.service WHEN 'website' THEN 'Website development'
    WHEN 'software' THEN 'Software & Chatbots' WHEN 'ai' THEN 'AI' WHEN 'other' THEN 'Other' END) AS service,
  COALESCE(d.details, e.message, b.brief) AS details,
  CASE WHEN e.id IS NOT NULL THEN 'HN-' || printf('%04d', e.id) END AS ref,
  COALESCE((SELECT SUM(amount) FROM payments p WHERE p.deal_id = d.id), 0) AS received
FROM deals d
LEFT JOIN enquiries e ON d.source = 'enquiry' AND e.id = CAST(d.source_id AS INTEGER)
LEFT JOIN chat_leads c ON d.source = 'chat' AND c.id = d.source_id
LEFT JOIN chat_lead_briefs b ON b.lead_id = c.id`;

// New website enquiries and chat leads get a deal row the first time the admin loads.
function syncLeads(db) {
  return db.batch([
    db.prepare("INSERT OR IGNORE INTO deals (source, source_id, created_at, updated_at) SELECT 'enquiry', CAST(id AS TEXT), created_at, created_at FROM enquiries"),
    db.prepare("INSERT OR IGNORE INTO deals (source, source_id, created_at, updated_at) SELECT 'chat', id, created_at, created_at FROM chat_leads"),
  ]);
}

const rows = async statement => (await statement.all()).results;
const log = (db, dealId, actor, detail) =>
  db.prepare('INSERT INTO activity_log (deal_id, actor, detail) VALUES (?, ?, ?)').bind(dealId, actor, detail);

async function summary(db) {
  return db.prepare(`WITH x AS (${DEALS}) SELECT
    (SELECT COUNT(*) FROM x WHERE read_at IS NULL AND archived = 0 AND stage != 'spam') AS unread,
    (SELECT COUNT(*) FROM x WHERE archived = 0 AND stage IN ${OPEN} AND next_follow_up <= ${TODAY}) AS followups,
    (SELECT COUNT(*) FROM x WHERE archived = 0 AND stage = 'new' AND contacted_at IS NULL AND created_at <= datetime('now', '-2 days')) AS untouched,
    (SELECT COUNT(*) FROM x WHERE archived = 0 AND stage = 'won' AND work_status != 'completed') AS active,
    (SELECT COUNT(*) FROM x WHERE archived = 0 AND stage = 'won' AND due_date < ${TODAY} AND work_status NOT IN ('submitted', 'completed')) AS overdue,
    (SELECT COUNT(*) FROM x WHERE archived = 0 AND stage = 'won' AND received = 0) AS no_advance,
    (SELECT COALESCE(SUM(agreed_amount), 0) FROM x WHERE stage = 'won') AS agreed,
    (SELECT COALESCE(SUM(received), 0) FROM x WHERE stage = 'won') AS received,
    (SELECT COALESCE(SUM(MAX(COALESCE(agreed_amount, 0) - received, 0)), 0) FROM x WHERE stage = 'won') AS pending,
    (SELECT COALESCE(SUM(amount), 0) FROM payments WHERE strftime('%Y-%m', paid_on) = ${THIS_MONTH}) AS month_received,
    (SELECT COUNT(*) FROM x WHERE stage != 'spam' AND strftime('%Y-%m', created_at, '+330 minutes') = ${THIS_MONTH}) AS month_leads,
    (SELECT COUNT(*) FROM x WHERE stage = 'won' AND strftime('%Y-%m', won_at, '+330 minutes') = ${THIS_MONTH}) AS month_won,
    (SELECT COUNT(*) FROM x WHERE stage = 'won') AS all_won,
    (SELECT COUNT(*) FROM x WHERE stage = 'lost') AS all_lost`).first();
}

async function listDeals(db, params) {
  const where = [], binds = [];
  const view = params.get('view') || 'leads';
  where.push(view === 'archived' ? 'archived = 1' : 'archived = 0');
  if (view === 'projects') where.push("stage = 'won'");
  const stage = params.get('stage');
  if (stage && Object.hasOwn(STAGES, stage)) { where.push('stage = ?'); binds.push(stage); }
  else if (view === 'leads') where.push("stage != 'spam'");
  for (const key of ['source', 'service', 'work_status']) {
    const value = params.get(key);
    if (value) { where.push(key + ' = ?'); binds.push(value.slice(0, 60)); }
  }
  const q = (params.get('q') || '').trim().slice(0, 100);
  if (q) {
    const like = '%' + q.replace(/[\\%_]/g, '\\$&') + '%';
    const cols = ['name', 'phone', 'email', 'details', 'business', 'city', 'ref'];
    where.push('(' + cols.map(col => col + " LIKE ? ESCAPE '\\'").join(' OR ') + ')');
    binds.push(...cols.map(() => like));
  }
  return rows(db.prepare(`SELECT * FROM (${DEALS}) WHERE ${where.join(' AND ')} ORDER BY created_at DESC, id DESC LIMIT 500`).bind(...binds));
}

async function followUps(db) {
  const pick = condition => rows(db.prepare(`SELECT * FROM (${DEALS}) WHERE archived = 0 AND ${condition}`));
  const [due, untouched, upcoming] = await Promise.all([
    pick(`stage IN ${OPEN} AND next_follow_up <= ${TODAY} ORDER BY next_follow_up, id`),
    pick(`stage = 'new' AND contacted_at IS NULL AND created_at <= datetime('now', '-2 days') ORDER BY created_at, id`),
    pick(`stage IN ${OPEN} AND next_follow_up > ${TODAY} AND next_follow_up <= date('now', '+330 minutes', '+7 days') ORDER BY next_follow_up, id`),
  ]);
  return {due, untouched, upcoming};
}

async function dealDetail(db, id) {
  const deal = await db.prepare(`SELECT * FROM (${DEALS}) WHERE id = ?`).bind(id).first();
  if (!deal) return null;
  if (!deal.read_at) {
    await db.prepare("UPDATE deals SET read_at = datetime('now') WHERE id = ? AND read_at IS NULL").bind(id).run();
    deal.read_at = new Date().toISOString().slice(0, 19).replace('T', ' ');
  }
  const [notes, payments, activity] = await Promise.all([
    rows(db.prepare('SELECT id, note, created_at FROM deal_notes WHERE deal_id = ? ORDER BY id DESC').bind(id)),
    rows(db.prepare('SELECT id, kind, amount, paid_on, method, note FROM payments WHERE deal_id = ? ORDER BY paid_on DESC, id DESC').bind(id)),
    rows(db.prepare('SELECT detail, created_at FROM activity_log WHERE deal_id = ? ORDER BY id DESC LIMIT 200').bind(id)),
  ]);
  return {deal, notes, payments, activity};
}

async function paymentList(db) {
  return rows(db.prepare(`SELECT p.id, p.deal_id, p.kind, p.amount, p.paid_on, p.method, p.note, x.name
    FROM payments p JOIN (${DEALS}) x ON x.id = p.deal_id ORDER BY p.paid_on DESC, p.id DESC LIMIT 500`));
}

async function reports(db) {
  const [leads, won, paid, service, source] = await Promise.all([
    rows(db.prepare("SELECT strftime('%Y-%m', created_at, '+330 minutes') AS m, COUNT(*) AS n FROM deals WHERE stage != 'spam' GROUP BY m")),
    rows(db.prepare("SELECT strftime('%Y-%m', won_at, '+330 minutes') AS m, COUNT(*) AS n FROM deals WHERE stage = 'won' AND won_at IS NOT NULL GROUP BY m")),
    rows(db.prepare("SELECT strftime('%Y-%m', paid_on) AS m, SUM(amount) AS n FROM payments GROUP BY m")),
    rows(db.prepare(`SELECT COALESCE(service, 'Not set') AS label, COUNT(*) AS leads, SUM(stage = 'won') AS won, SUM(stage = 'lost') AS lost
      FROM (${DEALS}) WHERE stage != 'spam' GROUP BY label ORDER BY leads DESC`)),
    rows(db.prepare("SELECT source AS label, COUNT(*) AS leads, SUM(stage = 'won') AS won, SUM(stage = 'lost') AS lost FROM deals WHERE stage != 'spam' GROUP BY source ORDER BY leads DESC")),
  ]);
  const value = (list, month) => list.find(row => row.m === month)?.n || 0;
  const now = new Date(Date.now() + 330 * 60e3);
  const months = [];
  for (let i = 11; i >= 0; i--) {
    const month = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1)).toISOString().slice(0, 7);
    months.push({month, leads: value(leads, month), won: value(won, month), received: value(paid, month)});
  }
  return {months, service, source};
}

const CSV_COLUMNS = [
  ['id', 'ID'], ['ref', 'Enquiry ID'], ['created_at', 'Received (UTC)'], ['source', 'Source'], ['name', 'Name'],
  ['phone', 'Phone'], ['email', 'Email'], ['business', 'Business'], ['city', 'City'], ['service', 'Service'],
  ['stage', 'Stage'], ['work_status', 'Work'], ['quoted_amount', 'Quote'], ['agreed_amount', 'Agreed'],
  ['received', 'Received'], ['balance', 'Balance'], ['next_follow_up', 'Next follow-up'], ['due_date', 'Due date'],
  ['submitted_at', 'Submitted (UTC)'], ['lost_reason', 'Lost reason'], ['details', 'Details'], ['archived', 'Archived'],
];
// Spreadsheet apps run cells that start with = + - @ as formulas; phone numbers are left alone.
function csvCell(value) {
  let text = value == null ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(text) && !/^\+?\d[\d ]*$/.test(text)) text = "'" + text;
  return /[",\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
}

async function exportCsv(db) {
  const list = await rows(db.prepare(`SELECT *, MAX(COALESCE(agreed_amount, 0) - received, 0) AS balance FROM (${DEALS}) ORDER BY created_at DESC, id DESC`));
  const labels = {stage: STAGES, work_status: WORK, source: SOURCES};
  const lines = [CSV_COLUMNS.map(([, title]) => title)];
  for (const row of list) {
    lines.push(CSV_COLUMNS.map(([key]) => key === 'archived' ? (row.archived ? 'Yes' : '') : labels[key]?.[row[key]] ?? row[key]));
  }
  const date = new Date(Date.now() + 330 * 60e3).toISOString().slice(0, 10);
  return new Response('﻿' + lines.map(line => line.map(csvCell).join(',')).join('\r\n'), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': `attachment; filename="hinexus-leads-${date}.csv"`,
    }
  });
}

// ---- Changes ----

const text = max => value => {
  if (value == null) return null;
  if (typeof value !== 'string') throw new Invalid();
  const trimmed = value.trim();
  if (trimmed.length > max) throw new Invalid();
  return trimmed || null;
};
const rupees = value => {
  if (value == null || value === '') return null;
  const amount = Number(value);
  if (!Number.isInteger(amount) || amount < 0 || amount > 1e9) throw new Invalid();
  return amount;
};
const day = value => {
  if (value == null || value === '') return null;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(value))) throw new Invalid();
  return value;
};
const oneOf = map => value => {
  if (typeof value !== 'string' || !Object.hasOwn(map, value)) throw new Invalid();
  return value;
};
const id = value => {
  const number = Number(value);
  if (!Number.isInteger(number) || number < 1) throw new Invalid();
  return number;
};

const FIELDS = {
  stage: [oneOf(STAGES), 'Stage', STAGES],
  work_status: [oneOf(WORK), 'Work', WORK],
  quoted_amount: [rupees, 'Quote', 'money'],
  agreed_amount: [rupees, 'Agreed amount', 'money'],
  lost_reason: [text(300), 'Lost reason'],
  next_follow_up: [day, 'Next follow-up', 'date'],
  due_date: [day, 'Due date', 'date'],
  name: [text(100), 'Name'],
  phone: [text(32), 'Phone'],
  email: [text(200), 'Email'],
  service: [text(60), 'Service'],
  details: [text(4000), 'Details', 'long'],
  business: [text(120), 'Business'],
  city: [text(80), 'City'],
  archived: [value => { if (typeof value !== 'boolean' && value !== 0 && value !== 1) throw new Invalid(); return value ? 1 : 0; }, 'Archived'],
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const showDate = date => `${Number(date.slice(8))} ${MONTHS[Number(date.slice(5, 7)) - 1]} ${date.slice(0, 4)}`;
const inr = amount => '₹' + String(amount).replace(/(\d)(?=(\d\d)+\d$)/g, '$1,');
function describe(key, before, after) {
  const [, label, kind] = FIELDS[key];
  if (key === 'archived') return after ? 'Archived' : 'Restored from archive';
  if (kind === 'long') return label + ' edited';
  const show = value => value == null ? 'not set' : kind === 'money' ? inr(value) : typeof kind === 'object' ? kind[value]
    : kind === 'date' ? showDate(value) : value;
  return `${label}: ${show(before)} → ${show(after)}`;
}

async function updateDeal(db, data, user) {
  const dealId = id(data?.id);
  const changes = data?.changes;
  if (!changes || typeof changes !== 'object' || Array.isArray(changes)) throw new Invalid();
  const shown = await db.prepare(`SELECT * FROM (${DEALS}) WHERE id = ?`).bind(dealId).first();
  if (!shown) return reply(404, {ok: false});
  const set = {}, notes = [];
  for (const [key, raw] of Object.entries(changes)) {
    if (!Object.hasOwn(FIELDS, key)) throw new Invalid();
    const value = FIELDS[key][0](raw);
    if (value === shown[key] || (value == null && shown[key] == null)) continue;
    set[key] = value;
    notes.push(describe(key, shown[key], value));
  }
  if (!notes.length) return reply(200, {ok: true});
  const stamps = [];
  if (set.stage && !['new', 'spam'].includes(set.stage) && !shown.contacted_at) stamps.push("contacted_at = datetime('now')");
  if (set.stage === 'won' && !shown.won_at) stamps.push("won_at = datetime('now')");
  if (['submitted', 'completed'].includes(set.work_status) && !shown.submitted_at) stamps.push("submitted_at = datetime('now')");
  const keys = Object.keys(set);
  const sql = `UPDATE deals SET ${[...keys.map(key => key + ' = ?'), ...stamps, "updated_at = datetime('now')"].join(', ')} WHERE id = ?`;
  await db.batch([db.prepare(sql).bind(...keys.map(key => set[key]), dealId), ...notes.map(note => log(db, dealId, user, note))]);
  return reply(200, {ok: true});
}

async function createDeal(db, data, user) {
  const values = {};
  for (const key of ['name', 'phone', 'email', 'service', 'details', 'business', 'city']) values[key] = FIELDS[key][0](data?.[key]);
  if (!values.name) throw new Invalid();
  const row = await db.prepare(`INSERT INTO deals (source, name, phone, email, service, details, business, city, read_at)
    VALUES ('manual', ?, ?, ?, ?, ?, ?, ?, datetime('now')) RETURNING id`)
    .bind(values.name, values.phone, values.email, values.service, values.details, values.business, values.city).first();
  await log(db, row.id, user, 'Lead added by hand').run();
  return reply(200, {ok: true, id: row.id});
}

async function addNote(db, data) {
  const note = text(2000)(data?.note);
  if (!note) throw new Invalid();
  const row = await db.prepare('INSERT INTO deal_notes (deal_id, note) SELECT id, ? FROM deals WHERE id = ? RETURNING id').bind(note, id(data.deal_id)).first();
  return row ? reply(200, {ok: true}) : reply(404, {ok: false});
}

async function addPayment(db, data, user) {
  const dealId = id(data?.deal_id);
  const kind = oneOf(KINDS)(data.kind);
  const amount = rupees(data.amount);
  const paidOn = day(data.paid_on);
  const method = data.method ? (METHODS.includes(data.method) ? data.method : null) : null;
  if (!amount || !paidOn || (data.method && !method)) throw new Invalid();
  const note = text(300)(data.note);
  const row = await db.prepare('INSERT INTO payments (deal_id, kind, amount, paid_on, method, note) SELECT id, ?, ?, ?, ?, ? FROM deals WHERE id = ? RETURNING id')
    .bind(kind, amount, paidOn, method, note, dealId).first();
  if (!row) return reply(404, {ok: false});
  await log(db, dealId, user, `${KINDS[kind]} received: ${inr(amount)}${method ? ' by ' + method : ''}`).run();
  return reply(200, {ok: true});
}

async function removePayment(db, data, user) {
  const payment = await db.prepare('SELECT deal_id, kind, amount FROM payments WHERE id = ?').bind(id(data?.id)).first();
  if (!payment) return reply(404, {ok: false});
  await db.batch([
    db.prepare('DELETE FROM payments WHERE id = ?').bind(id(data.id)),
    log(db, payment.deal_id, user, `${KINDS[payment.kind]} of ${inr(payment.amount)} removed`),
  ]);
  return reply(200, {ok: true});
}

// ---- Router ----

export async function handleAdmin(request, env) {
  const config = adminConfig(env);
  if (!config) return reply(503, {ok: false, error: 'setup'});
  const user = await adminUser(request, config);
  if (!user) return reply(401, {ok: false, error: 'signin'});
  const url = new URL(request.url);
  const route = url.pathname.slice('/api/admin/'.length);
  const db = env.DB;
  try {
    if (request.method === 'GET') {
      await syncLeads(db);
      switch (route) {
        case 'summary': return reply(200, {ok: true, user, summary: await summary(db)});
        case 'deals': return reply(200, {ok: true, deals: await listDeals(db, url.searchParams)});
        case 'deal': {
          const detail = await dealDetail(db, id(url.searchParams.get('id')));
          return detail ? reply(200, {ok: true, ...detail}) : reply(404, {ok: false});
        }
        case 'followups': return reply(200, {ok: true, ...await followUps(db)});
        case 'payments': return reply(200, {ok: true, payments: await paymentList(db)});
        case 'reports': return reply(200, {ok: true, ...await reports(db)});
        case 'export': return exportCsv(db);
        default: return reply(404, {ok: false});
      }
    }
    if (request.method !== 'POST') return reply(405, {ok: false});
    // Only the admin page itself may make changes.
    if (request.headers.get('Origin') !== url.origin) return reply(403, {ok: false});
    if (!(request.headers.get('Content-Type') || '').startsWith('application/json')) return reply(415, {ok: false});
    const raw = await request.text();
    if (raw.length > 20000) return reply(413, {ok: false});
    let data;
    try { data = JSON.parse(raw); } catch { return reply(400, {ok: false}); }
    switch (route) {
      case 'update': return await updateDeal(db, data, user);
      case 'create': return await createDeal(db, data, user);
      case 'note': return await addNote(db, data);
      case 'payment': return await addPayment(db, data, user);
      case 'payment-delete': return await removePayment(db, data, user);
      default: return reply(404, {ok: false});
    }
  } catch (error) {
    if (error instanceof Invalid) return reply(400, {ok: false});
    console.error('Admin error:', error.message);
    return reply(500, {ok: false});
  }
}
