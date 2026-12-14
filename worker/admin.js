// Admin API behind /api/admin/*. Every request needs a signed-in session.
// Needs three Worker secrets: ADMIN_USERNAME, ADMIN_PASSWORD (12+ characters) and
// SESSION_SECRET (a long random string). Until all three are set, everything is refused.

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

// ---- Sign-in (username and password) ----

const COOKIE = 'hn_admin';
const SESSION_HOURS = 12;
const encoder = new TextEncoder();
const toB64url = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64url = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));

function adminConfig(env) {
  const username = String(env.ADMIN_USERNAME || '').trim();
  const password = String(env.ADMIN_PASSWORD || '');
  const secret = String(env.SESSION_SECRET || '');
  return username && password.length >= 12 && secret.length >= 32 ? {username, password, secret} : null;
}

async function hmac(keyText, data) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(keyText), {name: 'HMAC', hash: 'SHA-256'}, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(data)));
}

// Compares two strings in a way that does not reveal how much of them matched.
async function sameText(a, b, secret) {
  const [x, y] = await Promise.all([hmac(secret, a), hmac(secret, b)]);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

// Sessions are signed with the password too, so changing it signs out every device.
const signingKey = config => config.secret + '\n' + config.password;

async function newSession(config) {
  const body = toB64url(encoder.encode(JSON.stringify({u: config.username, exp: Math.floor(Date.now() / 1000) + SESSION_HOURS * 3600})));
  return body + '.' + toB64url(await hmac(signingKey(config), body));
}

async function sessionUser(request, config) {
  const match = (request.headers.get('Cookie') || '').match(/(?:^|;\s*)hn_admin=([^;]+)/);
  if (!match) return null;
  const [body, signature] = match[1].split('.');
  if (!body || !signature) return null;
  if (!await sameText(signature, toB64url(await hmac(signingKey(config), body)), config.secret)) return null;
  try {
    const claims = JSON.parse(new TextDecoder().decode(fromB64url(body)));
    return claims.u === config.username && claims.exp > Date.now() / 1000 ? claims.u : null;
  } catch {
    return null;
  }
}

const sessionCookie = (value, maxAge) => `${COOKIE}=${value}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;
const withCookie = (body, cookie) => new Response(JSON.stringify(body), {
  status: 200,
  headers: {'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Set-Cookie': cookie}
});

async function signIn(request, db, config, data) {
  // Five wrong tries from one connection, or thirty from anywhere, pause sign-in for 15 minutes.
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const recent = await db.prepare("SELECT COUNT(*) AS total, SUM(ip = ?) AS mine FROM admin_login_failures WHERE created_at > datetime('now', '-15 minutes')")
    .bind(ip).first();
  if ((recent?.mine || 0) >= 5 || (recent?.total || 0) >= 30) return reply(429, {ok: false, error: 'wait'});
  const username = typeof data?.username === 'string' ? data.username.trim().toLowerCase() : '';
  const password = typeof data?.password === 'string' ? data.password : '';
  const [userOk, passwordOk] = await Promise.all([
    sameText(username, config.username.toLowerCase(), config.secret),
    sameText(password, config.password, config.secret),
  ]);
  if (!userOk || !passwordOk) {
    await db.batch([
      db.prepare('INSERT INTO admin_login_failures (ip) VALUES (?)').bind(ip),
      db.prepare("DELETE FROM admin_login_failures WHERE created_at < datetime('now', '-1 day')"),
    ]);
    return reply(401, {ok: false, error: 'wrong'});
  }
  return withCookie({ok: true}, sessionCookie(await newSession(config), SESSION_HOURS * 3600));
}

// ---- Data ----

// Contact details come from the deal row first, then the original enquiry or chat.
const DEALS = `SELECT d.id, d.source, d.source_id, d.stage, d.work_status, d.quoted_amount, d.agreed_amount,
  d.lost_reason, d.read_at, d.contacted_at, d.won_at, d.next_follow_up, d.due_date, d.submitted_at,
  d.business, d.city, d.archived, d.created_at, d.updated_at,
  d.client_id, d.project_name, d.next_action, d.waiting_on, d.demo_url, cl.name AS client_name,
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
LEFT JOIN chat_lead_briefs b ON b.lead_id = c.id
LEFT JOIN clients cl ON cl.id = d.client_id`;

// Invoice totals. "paid" is what has been applied to the invoice, not all cash for the project.
const INVOICES = `SELECT i.id, i.deal_id, i.number, i.issue_date, i.due_date, i.status, i.terms, i.created_at, i.updated_at,
  COALESCE((SELECT SUM(qty * rate) FROM invoice_items it WHERE it.invoice_id = i.id), 0) AS total,
  COALESCE((SELECT SUM(amount) FROM payments p WHERE p.invoice_id = i.id), 0) AS paid
FROM invoices i`;

// New website enquiries and chat leads get a deal row the first time the admin loads.
function syncLeads(db) {
  return db.batch([
    db.prepare("INSERT OR IGNORE INTO deals (source, source_id, created_at, updated_at) SELECT 'enquiry', CAST(id AS TEXT), created_at, created_at FROM enquiries"),
    db.prepare("INSERT OR IGNORE INTO deals (source, source_id, created_at, updated_at) SELECT 'chat', id, created_at, created_at FROM chat_leads"),
  ]);
}

const rows = async statement => (await statement.all()).results;
// A refused change the admin explains to the user in plain words.
const refuse = message => reply(409, {ok: false, error: 'refused', message});

// Every won lead is a project with a client. Leads won before clients existed (or by any other path)
// get their client record and handover checklist here. Usually finds nothing.
async function ensureClients(db) {
  const missing = await rows(db.prepare(`SELECT id, name, business, phone, email, city, service, project_name FROM (${DEALS})
    WHERE stage = 'won' AND client_id IS NULL LIMIT 50`));
  for (const d of missing) {
    const client = await db.prepare('INSERT INTO clients (name, business, phone, email, city) VALUES (?, ?, ?, ?, ?) RETURNING id')
      .bind(d.name || 'Client', d.business, d.phone, d.email, d.city).first();
    await db.batch([
      db.prepare('UPDATE deals SET client_id = ?, project_name = COALESCE(project_name, ?) WHERE id = ? AND client_id IS NULL').bind(client.id, d.service, d.id),
      handoverItems(db, d.id),
      log(db, d.id, 'system', 'Client record created'),
    ]);
  }
}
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
    (SELECT COUNT(*) FROM x WHERE stage = 'lost') AS all_lost,
    (SELECT COUNT(*) FROM x WHERE archived = 0 AND stage IN ${OPEN}) AS open_leads,
    (SELECT COUNT(*) FROM x WHERE archived = 0 AND stage = 'won' AND work_status = 'client_review') AS client_review,
    (SELECT COUNT(*) FROM x WHERE archived = 0 AND stage = 'won' AND agreed_amount IS NULL) AS price_missing,
    (SELECT COALESCE(SUM(MAX(agreed_amount - received, 0)), 0) FROM x WHERE stage = 'won' AND agreed_amount IS NOT NULL) AS known_balance,
    (SELECT COALESCE(SUM(MAX(total - paid, 0)), 0) FROM (${INVOICES}) WHERE status = 'issued') AS outstanding_invoices,
    (SELECT COALESCE(SUM(MAX(total - paid, 0)), 0) FROM (${INVOICES}) WHERE status = 'issued' AND due_date < ${TODAY}) AS overdue_invoices`).first();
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
  const [notes, payments, activity, items, invoices] = await Promise.all([
    rows(db.prepare('SELECT id, note, created_at FROM deal_notes WHERE deal_id = ? ORDER BY id DESC').bind(id)),
    rows(db.prepare('SELECT p.id, p.kind, p.amount, p.paid_on, p.method, p.note, p.invoice_id, i.number AS invoice_number FROM payments p LEFT JOIN invoices i ON i.id = p.invoice_id WHERE p.deal_id = ? ORDER BY p.paid_on DESC, p.id DESC').bind(id)),
    rows(db.prepare('SELECT detail, created_at FROM activity_log WHERE deal_id = ? ORDER BY id DESC LIMIT 200').bind(id)),
    rows(db.prepare('SELECT id, kind, label, done_at FROM project_items WHERE deal_id = ? ORDER BY kind, sort, id').bind(id)),
    rows(db.prepare(`SELECT * FROM (${INVOICES}) WHERE deal_id = ? ORDER BY id DESC`).bind(id)),
  ]);
  const client = deal.client_id ? await db.prepare('SELECT * FROM clients WHERE id = ?').bind(deal.client_id).first() : null;
  return {deal, client, notes, payments, activity, items, invoices};
}

async function paymentList(db) {
  return rows(db.prepare(`SELECT p.id, p.deal_id, p.kind, p.amount, p.paid_on, p.method, p.note, p.invoice_id, i.number AS invoice_number,
    x.name, x.project_name, x.business, x.client_name
    FROM payments p JOIN (${DEALS}) x ON x.id = p.deal_id LEFT JOIN invoices i ON i.id = p.invoice_id
    ORDER BY p.paid_on DESC, p.id DESC LIMIT 500`));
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
  const totals = await db.prepare(`SELECT
    (SELECT COALESCE(SUM(quoted_amount), 0) FROM deals WHERE stage IN ${OPEN} AND archived = 0) AS quoted_open,
    (SELECT COALESCE(SUM(agreed_amount), 0) FROM deals WHERE stage = 'won') AS agreed,
    (SELECT COUNT(*) FROM deals WHERE stage = 'won' AND agreed_amount IS NULL) AS price_missing,
    (SELECT COALESCE(SUM(total), 0) FROM (${INVOICES}) WHERE status = 'issued') AS invoiced,
    (SELECT COUNT(*) FROM invoices WHERE status = 'issued') AS invoice_count,
    (SELECT COALESCE(SUM(amount), 0) FROM payments) AS paid`).first();
  return {months, service, source, totals};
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

// Only plain web links, so a saved link can never run script when opened.
const webAddress = value => {
  const link = text(500)(value);
  if (link == null) return null;
  let parsed;
  try { parsed = new URL(link); } catch { throw new Invalid(); }
  if (!['http:', 'https:'].includes(parsed.protocol)) throw new Invalid();
  return parsed.href;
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
  project_name: [text(120), 'Project name'],
  next_action: [text(300), 'Next action'],
  waiting_on: [text(200), 'Waiting on'],
  demo_url: [webAddress, 'Demo link'],
  client_id: [value => value == null || value === '' ? null : id(value), 'Client'],
  archived: [value => { if (typeof value !== 'boolean' && value !== 0 && value !== 1) throw new Invalid(); return value ? 1 : 0; }, 'Archived'],
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const showDate = date => `${Number(date.slice(8))} ${MONTHS[Number(date.slice(5, 7)) - 1]} ${date.slice(0, 4)}`;
const inr = amount => '₹' + String(amount).replace(/(\d)(?=(\d\d)+\d$)/g, '$1,');
const plural = (n, word) => `${n} ${n === 1 ? word : word + "s"}`;
function describe(key, before, after) {
  const [, label, kind] = FIELDS[key];
  if (key === 'archived') return after ? 'Archived' : 'Restored from archive';
  if (key === 'client_id') return after ? 'Linked to a client' : 'Unlinked from client';
  if (kind === 'long') return label + ' edited';
  const show = value => value == null ? 'not set' : kind === 'money' ? inr(value) : typeof kind === 'object' ? kind[value]
    : kind === 'date' ? showDate(value) : value;
  return `${label}: ${show(before)} → ${show(after)}`;
}

// What is left to bill on a project, leaving out one invoice (the one being looked at).
async function billedElsewhere(db, dealId, invoiceId) {
  const row = await db.prepare(`SELECT COALESCE(SUM(total), 0) AS billed FROM (${INVOICES}) WHERE deal_id = ? AND status != 'void' AND id != ?`)
    .bind(dealId, invoiceId || 0).first();
  return row.billed;
}
async function followPrice(db, dealId, oldPrice, newPrice, user) {
  const drafts = await rows(db.prepare(`SELECT i.id, i.number, COUNT(it.id) AS lines, MAX(it.qty) AS qty, MAX(it.rate) AS rate
    FROM invoices i LEFT JOIN invoice_items it ON it.invoice_id = i.id WHERE i.deal_id = ? AND i.status = 'draft' GROUP BY i.id`).bind(dealId));
  const steps = [];
  for (const d of drafts) {
    if (d.lines !== 1 || d.qty !== 1) continue;
    const others = await billedElsewhere(db, dealId, d.id);
    const before = oldPrice == null ? 0 : Math.max(oldPrice - others, 0);
    const after = Math.max(newPrice - others, 0);
    if (d.rate !== before || after === before) continue;
    steps.push(db.prepare('UPDATE invoice_items SET rate = ? WHERE invoice_id = ?').bind(after, d.id),
      db.prepare("UPDATE invoices SET updated_at = datetime('now') WHERE id = ?").bind(d.id),
      log(db, dealId, user, `Draft invoice ${d.number} updated to ${inr(after)} to match the project price`));
  }
  return steps;
}

// Sets a one-line draft to what is still left to bill on the project.
async function syncInvoice(db, data, user) {
  const invoice = await db.prepare(`SELECT v.id, v.deal_id, v.number, v.status, d.agreed_amount FROM (${INVOICES}) v JOIN deals d ON d.id = v.deal_id WHERE v.id = ?`)
    .bind(id(data?.id)).first();
  if (!invoice) return reply(404, {ok: false});
  const lines = await rows(db.prepare('SELECT id FROM invoice_items WHERE invoice_id = ?').bind(invoice.id));
  if (invoice.status !== 'draft' || invoice.agreed_amount == null || lines.length !== 1) throw new Invalid();
  const amount = Math.max(invoice.agreed_amount - await billedElsewhere(db, invoice.deal_id, invoice.id), 0);
  await db.batch([
    db.prepare('UPDATE invoice_items SET qty = 1, rate = ? WHERE invoice_id = ?').bind(amount, invoice.id),
    db.prepare("UPDATE invoices SET updated_at = datetime('now') WHERE id = ?").bind(invoice.id),
    log(db, invoice.deal_id, user, `Draft invoice ${invoice.number} updated to ${inr(amount)} to match the project price`),
  ]);
  return reply(200, {ok: true});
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
  if (set.client_id != null) {
    const client = await db.prepare('SELECT id FROM clients WHERE id = ?').bind(set.client_id).first();
    if (!client) throw new Invalid();
  }
  const isProject = (set.stage ?? shown.stage) === 'won';
  // Every project has a client; unlinking would only create a duplicate client on the next load.
  if ('client_id' in set && set.client_id == null && isProject) return refuse('A project always needs a client. Choose another client instead.');
  // Money stays with a project: it cannot quietly go back to being a lead.
  if (shown.stage === 'won' && set.stage && set.stage !== 'won') {
    const money = await db.prepare('SELECT (SELECT COUNT(*) FROM payments WHERE deal_id = ?) + (SELECT COUNT(*) FROM invoices WHERE deal_id = ?) AS n').bind(dealId, dealId).first();
    if (money.n) return refuse('This project has payments or invoices, so it stays a project. Archive it instead, or remove its payments and invoices first.');
  }
  const extra = [];
  // Contact fixes on a project's lead reach its client, unless the client record was changed separately.
  const clientId = set.client_id ?? shown.client_id;
  if (clientId && shown.stage === 'won') for (const key of ['name', 'business', 'phone', 'email', 'city']) {
    if (!(key in set) || set[key] == null) continue;
    extra.push(db.prepare(`UPDATE clients SET ${key} = ?, updated_at = datetime('now') WHERE id = ? AND (${key} IS NULL OR ${key} = '' OR ${key} = ?)`)
      .bind(set[key], clientId, shown[key] ?? ''));
  }
  const winning = set.stage === 'won';
  // A won lead becomes a project: it gets a client record and a handover checklist.
  if (winning && !shown.client_id && set.client_id == null) {
    const client = await db.prepare('INSERT INTO clients (name, business, phone, email, city) VALUES (?, ?, ?, ?, ?) RETURNING id')
      .bind(set.name ?? shown.name ?? 'Client', set.business ?? shown.business, set.phone ?? shown.phone, set.email ?? shown.email, set.city ?? shown.city).first();
    set.client_id = client.id;
    notes.push('Client record created');
  }
  if (winning) {
    extra.push(handoverItems(db, dealId));
    if (!shown.project_name && set.project_name == null && shown.service) set.project_name = shown.service;
  }
  const stamps = [];
  if (set.stage && !['new', 'spam'].includes(set.stage) && !shown.contacted_at) stamps.push("contacted_at = datetime('now')");
  if (set.stage === 'won' && !shown.won_at) stamps.push("won_at = datetime('now')");
  if (['submitted', 'completed'].includes(set.work_status) && !shown.submitted_at) stamps.push("submitted_at = datetime('now')");
  // Draft invoices still holding the automatic amount follow a new price. Hand-edited drafts are left alone.
  if ('agreed_amount' in set && set.agreed_amount != null) extra.push(...await followPrice(db, dealId, shown.agreed_amount, set.agreed_amount, user));
  const keys = Object.keys(set);
  const sql = `UPDATE deals SET ${[...keys.map(key => key + ' = ?'), ...stamps, "updated_at = datetime('now')"].join(', ')} WHERE id = ?`;
  await db.batch([db.prepare(sql).bind(...keys.map(key => set[key]), dealId), ...extra, ...notes.map(note => log(db, dealId, user, note))]);
  return reply(200, {ok: true});
}

// Deleting removes the lead everywhere, including the original website enquiry or chat lead
// (otherwise it would be copied back in). Leads with payments or invoices are kept: archive those.
async function deleteDeal(db, data) {
  const dealId = id(data?.id);
  const deal = await db.prepare(`SELECT d.id, d.source, d.source_id, d.client_id,
      (SELECT COUNT(*) FROM payments WHERE deal_id = d.id) AS payments,
      (SELECT COUNT(*) FROM invoices WHERE deal_id = d.id) AS invoices,
      (SELECT COUNT(*) FROM deals o WHERE o.client_id = d.client_id AND o.id != d.id) AS client_others
    FROM deals d WHERE d.id = ?`).bind(dealId).first();
  if (!deal) return reply(404, {ok: false});
  if (deal.payments || deal.invoices) return reply(409, {ok: false, error: 'has_money'});
  const steps = [
    db.prepare('DELETE FROM project_items WHERE deal_id = ?').bind(dealId),
    db.prepare('DELETE FROM deal_notes WHERE deal_id = ?').bind(dealId),
    db.prepare('DELETE FROM activity_log WHERE deal_id = ?').bind(dealId),
    db.prepare('DELETE FROM deals WHERE id = ?').bind(dealId),
  ];
  if (deal.source === 'enquiry') steps.push(db.prepare('DELETE FROM enquiries WHERE id = CAST(? AS INTEGER)').bind(deal.source_id));
  if (deal.source === 'chat') steps.push(
    db.prepare('DELETE FROM chat_lead_briefs WHERE lead_id = ?').bind(deal.source_id),
    db.prepare('DELETE FROM chat_leads WHERE id = ?').bind(deal.source_id));
  // A client made for this lead alone goes too.
  if (deal.client_id && !deal.client_others) steps.push(db.prepare('DELETE FROM clients WHERE id = ?').bind(deal.client_id));
  await db.batch(steps);
  return reply(200, {ok: true});
}

const handoverItems = (db, dealId) => db.prepare(`INSERT INTO project_items (deal_id, kind, label, sort)
  SELECT ?, 'handover', column1, column2 FROM (VALUES ${HANDOVER.map(() => '(?, ?)').join(', ')})
  WHERE NOT EXISTS (SELECT 1 FROM project_items WHERE deal_id = ? AND kind = 'handover')`)
  .bind(dealId, ...HANDOVER.flatMap((label, i) => [label, i + 1]), dealId);

const HANDOVER = ['Final website or app delivered', 'Logins and access handed over', 'Domain and hosting details shared',
  'Walkthrough given to the client', 'Final payment received'];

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
  const invoiceId = data.invoice_id == null || data.invoice_id === '' ? null : id(data.invoice_id);
  if (invoiceId) {
    const invoice = await db.prepare(`SELECT id, number, total, paid FROM (${INVOICES}) WHERE id = ? AND deal_id = ? AND status != 'void'`).bind(invoiceId, dealId).first();
    if (!invoice) throw new Invalid();
    if (invoice.paid + amount > invoice.total) return refuse(tooMuch(amount, invoice));
  }
  const row = await db.prepare('INSERT INTO payments (deal_id, kind, amount, paid_on, method, note, invoice_id) SELECT id, ?, ?, ?, ?, ?, ? FROM deals WHERE id = ? RETURNING id')
    .bind(kind, amount, paidOn, method, note, invoiceId, dealId).first();
  if (!row) return reply(404, {ok: false});
  await log(db, dealId, user, `${KINDS[kind]} received: ${inr(amount)}${method ? ' by ' + method : ''}`).run();
  return reply(200, {ok: true});
}

async function editPayment(db, data, user) {
  const payment = await db.prepare('SELECT id, deal_id, kind, amount, paid_on, method, note FROM payments WHERE id = ?').bind(id(data?.id)).first();
  if (!payment) return reply(404, {ok: false});
  const next = {kind: oneOf(KINDS)(data.kind), amount: rupees(data.amount), paid_on: day(data.paid_on),
    method: data.method ? (METHODS.includes(data.method) ? data.method : undefined) : null, note: text(300)(data.note)};
  if (!next.amount || !next.paid_on || next.method === undefined) throw new Invalid();
  const changed = Object.keys(next).filter(key => (next[key] ?? null) !== (payment[key] ?? null));
  if (!changed.length) return reply(200, {ok: true});
  const show = {kind: v => KINDS[v], amount: inr, paid_on: showDate, method: v => v || 'not set', note: v => v || 'none'};
  const label = {kind: 'type', amount: 'amount', paid_on: 'date', method: 'method', note: 'note'};
  await db.batch([
    db.prepare(`UPDATE payments SET ${changed.map(key => key + ' = ?').join(', ')} WHERE id = ?`).bind(...changed.map(key => next[key]), payment.id),
    log(db, payment.deal_id, user, `Payment edited (${inr(payment.amount)} on ${showDate(payment.paid_on)}): ` +
      changed.map(key => key === 'note' ? 'note changed' : `${label[key]} ${show[key](payment[key])} → ${show[key](next[key])}`).join(', ')),
  ]);
  return reply(200, {ok: true});
}

// Everything a receipt shows: the payment, who paid, and where the project stands after it.
async function receiptDetail(db, paymentId) {
  const payment = await db.prepare(`SELECT p.*, i.number AS invoice_number FROM payments p LEFT JOIN invoices i ON i.id = p.invoice_id WHERE p.id = ?`).bind(paymentId).first();
  if (!payment) return null;
  const [deal, toDate, settings] = await Promise.all([
    db.prepare(`SELECT * FROM (${DEALS}) WHERE id = ?`).bind(payment.deal_id).first(),
    db.prepare('SELECT COALESCE(SUM(amount), 0) AS total FROM payments WHERE deal_id = ? AND (paid_on < ? OR (paid_on = ? AND id <= ?))')
      .bind(payment.deal_id, payment.paid_on, payment.paid_on, payment.id).first(),
    readSettings(db),
  ]);
  const client = deal.client_id ? await db.prepare('SELECT * FROM clients WHERE id = ?').bind(deal.client_id).first() : null;
  return {payment, deal, client, received_to_date: toDate.total, settings};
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

// ---- Sales (month by month) ----

// Sold = agreed price of projects won that month. Invoiced = issued invoices by issue date.
// Received = payments by payment date. To collect = what is still unpaid on that month's projects.
async function sales(db, monthParam) {
  const now = new Date(Date.now() + 330 * 60e3);
  const months = [];
  for (let i = 11; i >= 0; i--) months.push(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1)).toISOString().slice(0, 7));
  const fyYear = now.getUTCMonth() >= 3 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
  const fyStart = `${fyYear}-04`, fyEnd = `${fyYear + 1}-03`;
  const [won, invoiced, paid] = await Promise.all([
    rows(db.prepare(`SELECT strftime('%Y-%m', won_at, '+330 minutes') AS m, COUNT(*) AS won,
        COALESCE(SUM(agreed_amount), 0) AS sold, SUM(agreed_amount IS NULL) AS price_missing,
        COALESCE(SUM(CASE WHEN agreed_amount IS NOT NULL THEN MAX(agreed_amount - received, 0) END), 0) AS to_collect
      FROM (${DEALS}) WHERE stage = 'won' AND won_at IS NOT NULL GROUP BY m`)),
    rows(db.prepare(`SELECT substr(issue_date, 1, 7) AS m, COALESCE(SUM(total), 0) AS invoiced FROM (${INVOICES}) WHERE status = 'issued' GROUP BY m`)),
    rows(db.prepare("SELECT substr(paid_on, 1, 7) AS m, COALESCE(SUM(amount), 0) AS received, COUNT(*) AS payments FROM payments GROUP BY m")),
  ]);
  const pick = (list, m) => list.find(row => row.m === m) || {};
  const row = m => {
    const w = pick(won, m), i = pick(invoiced, m), p = pick(paid, m);
    return {month: m, won: w.won || 0, sold: w.sold || 0, price_missing: w.price_missing || 0, to_collect: w.to_collect || 0,
      invoiced: i.invoiced || 0, received: p.received || 0, payments: p.payments || 0};
  };
  const inFy = list => list.filter(r => r.m && r.m >= fyStart && r.m <= fyEnd);
  const fy = {label: `FY ${fyYear}–${String(fyYear + 1).slice(2)}`,
    sold: inFy(won).reduce((t, r) => t + r.sold, 0), won: inFy(won).reduce((t, r) => t + r.won, 0),
    invoiced: inFy(invoiced).reduce((t, r) => t + r.invoiced, 0), received: inFy(paid).reduce((t, r) => t + r.received, 0)};
  const owed = await db.prepare(`SELECT COALESCE(SUM(MAX(agreed_amount - received, 0)), 0) AS to_collect, SUM(agreed_amount IS NULL) AS price_missing
    FROM (${DEALS}) WHERE stage = 'won' AND archived = 0`).first();
  const result = {months: months.map(row), fy, owed: {to_collect: owed.to_collect || 0, price_missing: owed.price_missing || 0}};
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(monthParam || '') ? monthParam : null;
  if (month) {
    const [projects, payments] = await Promise.all([
      rows(db.prepare(`SELECT id, name, business, client_name, project_name, service, agreed_amount, received, won_at
        FROM (${DEALS}) WHERE stage = 'won' AND strftime('%Y-%m', won_at, '+330 minutes') = ? ORDER BY won_at`).bind(month)),
      rows(db.prepare(`SELECT p.id, p.deal_id, p.kind, p.amount, p.paid_on, p.method, x.name, x.business, x.client_name
        FROM payments p JOIN (${DEALS}) x ON x.id = p.deal_id WHERE substr(p.paid_on, 1, 7) = ? ORDER BY p.paid_on, p.id`).bind(month)),
    ]);
    result.detail = {...row(month), projects, payments};
  }
  return result;
}

// ---- Clients ----

const CLIENT_FIELDS = {name: text(100), business: text(120), phone: text(32), email: text(200), city: text(80), notes: text(2000)};

async function clientList(db) {
  return rows(db.prepare(`SELECT cl.*,
      (SELECT COUNT(*) FROM deals d WHERE d.client_id = cl.id AND d.stage = 'won') AS projects,
      (SELECT COALESCE(SUM(agreed_amount), 0) FROM deals d WHERE d.client_id = cl.id AND d.stage = 'won') AS agreed,
      (SELECT COALESCE(SUM(p.amount), 0) FROM payments p JOIN deals d ON d.id = p.deal_id WHERE d.client_id = cl.id) AS received
    FROM clients cl ORDER BY cl.name COLLATE NOCASE LIMIT 500`));
}

async function clientDetail(db, clientId) {
  const client = await db.prepare('SELECT * FROM clients WHERE id = ?').bind(clientId).first();
  if (!client) return null;
  const deals = await rows(db.prepare(`SELECT * FROM (${DEALS}) WHERE client_id = ? ORDER BY created_at DESC`).bind(clientId));
  return {client, deals};
}

async function saveClient(db, data) {
  const values = {};
  for (const [key, check] of Object.entries(CLIENT_FIELDS)) {
    if (data?.id && !(key in (data.changes || {}))) continue;
    values[key] = check((data?.id ? data.changes : data)?.[key]);
  }
  if (data?.id) {
    const clientId = id(data.id);
    if ('name' in values && !values.name) throw new Invalid();
    const keys = Object.keys(values);
    if (!keys.length) return reply(200, {ok: true});
    const row = await db.prepare(`UPDATE clients SET ${keys.map(key => key + ' = ?').join(', ')}, updated_at = datetime('now') WHERE id = ? RETURNING id`)
      .bind(...keys.map(key => values[key]), clientId).first();
    return row ? reply(200, {ok: true, id: row.id}) : reply(404, {ok: false});
  }
  if (!values.name) throw new Invalid();
  const row = await db.prepare('INSERT INTO clients (name, business, phone, email, city, notes) VALUES (?, ?, ?, ?, ?, ?) RETURNING id')
    .bind(values.name, values.business, values.phone, values.email, values.city, values.notes).first();
  return reply(200, {ok: true, id: row.id});
}

// ---- Project checklist, approvals and timeline notes ----

async function addItem(db, data, user) {
  const dealId = id(data?.deal_id);
  const kind = data.kind === 'approval' ? 'approval' : data.kind === 'handover' ? 'handover' : null;
  const label = text(200)(data.label);
  if (!kind || !label) throw new Invalid();
  const row = await db.prepare(`INSERT INTO project_items (deal_id, kind, label, sort)
    SELECT id, ?, ?, (SELECT COALESCE(MAX(sort), 0) + 1 FROM project_items WHERE deal_id = ?) FROM deals WHERE id = ? RETURNING id`)
    .bind(kind, label, dealId, dealId).first();
  if (!row) return reply(404, {ok: false});
  await log(db, dealId, user, `${kind === 'approval' ? 'Approval' : 'Handover step'} added: ${label}`).run();
  return reply(200, {ok: true});
}

async function toggleItem(db, data, user) {
  const item = await db.prepare('SELECT id, deal_id, kind, label FROM project_items WHERE id = ?').bind(id(data?.id)).first();
  if (!item) return reply(404, {ok: false});
  const done = data.done === true;
  await db.batch([
    db.prepare(`UPDATE project_items SET done_at = ${done ? "datetime('now')" : 'NULL'} WHERE id = ?`).bind(item.id),
    log(db, item.deal_id, user, `${item.kind === 'approval' ? 'Client approved' : 'Handover'}: ${item.label}${done ? '' : ' (undone)'}`),
  ]);
  return reply(200, {ok: true});
}

async function removeItem(db, data, user) {
  const item = await db.prepare('SELECT id, deal_id, label FROM project_items WHERE id = ?').bind(id(data?.id)).first();
  if (!item) return reply(404, {ok: false});
  await db.batch([db.prepare('DELETE FROM project_items WHERE id = ?').bind(item.id), log(db, item.deal_id, user, `Removed from checklist: ${item.label}`)]);
  return reply(200, {ok: true});
}

async function editNote(db, data) {
  const note = text(2000)(data?.note);
  if (!note) throw new Invalid();
  const row = await db.prepare('UPDATE deal_notes SET note = ? WHERE id = ? RETURNING id').bind(note, id(data.id)).first();
  return row ? reply(200, {ok: true}) : reply(404, {ok: false});
}

// ---- Invoices ----

async function invoiceList(db) {
  return rows(db.prepare(`SELECT v.*, x.name, x.project_name, x.service, x.business, x.client_name
    FROM (${INVOICES}) v JOIN (${DEALS}) x ON x.id = v.deal_id ORDER BY v.id DESC LIMIT 500`));
}

async function invoiceDetail(db, invoiceId) {
  const invoice = await db.prepare(`SELECT * FROM (${INVOICES}) WHERE id = ?`).bind(invoiceId).first();
  if (!invoice) return null;
  const [items, payments, deal, unapplied, settings] = await Promise.all([
    rows(db.prepare('SELECT id, description, qty, rate FROM invoice_items WHERE invoice_id = ? ORDER BY sort, id').bind(invoiceId)),
    rows(db.prepare('SELECT id, kind, amount, paid_on, method FROM payments WHERE invoice_id = ? ORDER BY paid_on, id').bind(invoiceId)),
    db.prepare(`SELECT * FROM (${DEALS}) WHERE id = ?`).bind(invoice.deal_id).first(),
    rows(db.prepare('SELECT id, kind, amount, paid_on, method FROM payments WHERE deal_id = ? AND invoice_id IS NULL ORDER BY paid_on, id').bind(invoice.deal_id)),
    readSettings(db),
  ]);
  const client = deal?.client_id ? await db.prepare('SELECT * FROM clients WHERE id = ?').bind(deal.client_id).first() : null;
  const others = await billedElsewhere(db, invoice.deal_id, invoice.id);
  // left_to_bill: the project price minus every other live invoice; null when no price is set.
  const project = {price: deal?.agreed_amount ?? null, billed_elsewhere: others,
    left_to_bill: deal?.agreed_amount == null ? null : Math.max(deal.agreed_amount - others, 0)};
  const snapshot = invoice.status === 'draft' ? null : await readSnapshot(db, invoice.id);
  return {invoice, items, payments, deal, client, unapplied, settings, project, snapshot};
}

const yearNow = () => new Date(Date.now() + 330 * 60e3).getUTCFullYear();
const todayIndia = () => new Date(Date.now() + 330 * 60e3).toISOString().slice(0, 10);

async function createInvoice(db, data, user) {
  const dealId = id(data?.deal_id);
  const deal = await db.prepare(`SELECT * FROM (${DEALS}) WHERE id = ?`).bind(dealId).first();
  if (!deal) return reply(404, {ok: false});
  const prefix = `INV-${yearNow()}-`;
  // Start with one line for what is still to invoice, when the agreed price is known.
  const already = await db.prepare(`SELECT COALESCE(SUM(total), 0) AS billed FROM (${INVOICES}) WHERE deal_id = ? AND status != 'void'`).bind(dealId).first();
  const remaining = deal.agreed_amount == null ? 0 : Math.max(deal.agreed_amount - already.billed, 0);
  // From the review step: lines, dates, terms, advances to apply, and whether to issue it now.
  const reviewed = data.items !== undefined;
  const items = reviewed ? invoiceItems(data.items) : [{description: deal.project_name || deal.service || 'Professional services', qty: 1, rate: remaining}];
  const dueDate = reviewed ? day(data.due_date) : null;
  if (dueDate && dueDate < todayIndia()) throw new Invalid();
  const terms = reviewed ? text(1000)(data.terms) : (await readSettings(db)).payment_terms || null;
  const issue = reviewed && data.issue === true;
  const applyIds = reviewed && Array.isArray(data.apply) ? [...new Set(data.apply.map(id))].slice(0, 50) : [];
  if (applyIds.length) {
    const ok = await db.prepare(`SELECT COUNT(*) AS n FROM payments WHERE deal_id = ? AND invoice_id IS NULL AND id IN (${applyIds.map(() => '?').join(', ')})`)
      .bind(dealId, ...applyIds).first();
    if (ok.n !== applyIds.length) throw new Invalid();
    const applied = await db.prepare(`SELECT COALESCE(SUM(amount), 0) AS n FROM payments WHERE id IN (${applyIds.map(() => '?').join(', ')})`).bind(...applyIds).first();
    const total = items.reduce((t, item) => t + item.qty * item.rate, 0);
    if (applied.n > total) return refuse(`The ticked payments (${inr(applied.n)}) are more than this invoice's total (${inr(total)}). Untick one, or raise the amount.`);
  }
  if (issue && !(items.reduce((t, item) => t + item.qty * item.rate, 0) > 0)) throw new Invalid();
  for (let attempt = 0; attempt < 3; attempt++) {
    const last = await db.prepare("SELECT number FROM invoices WHERE number LIKE ? ORDER BY number DESC LIMIT 1").bind(prefix + '%').first();
    const next = (last ? Number(last.number.slice(prefix.length)) || 0 : 0) + 1 + attempt;
    const number = prefix + String(next).padStart(3, '0');
    try {
      const row = await db.prepare("INSERT INTO invoices (deal_id, number, issue_date, due_date, status, terms) VALUES (?, ?, ?, ?, ?, ?) RETURNING id")
        .bind(dealId, number, todayIndia(), dueDate, issue ? 'issued' : 'draft', terms).first();
      await db.batch([
        ...items.map((item, i) => db.prepare('INSERT INTO invoice_items (invoice_id, description, qty, rate, sort) VALUES (?, ?, ?, ?, ?)')
          .bind(row.id, item.description, item.qty, item.rate, i + 1)),
        ...applyIds.map(paymentId => db.prepare('UPDATE payments SET invoice_id = ? WHERE id = ? AND deal_id = ? AND invoice_id IS NULL').bind(row.id, paymentId, dealId)),
        log(db, dealId, user, `${issue ? 'Invoice' : 'Draft invoice'} ${number} created${applyIds.length ? ` with ${plural(applyIds.length, 'earlier payment')} applied` : ''}`),
      ]);
      if (issue) await saveSnapshot(db, {id: row.id, deal_id: dealId}, true);
      return reply(200, {ok: true, id: row.id});
    } catch (error) {
      if (!/UNIQUE/i.test(error.message)) throw error;
    }
  }
  return reply(409, {ok: false});
}

function invoiceItems(list) {
  if (!Array.isArray(list) || list.length < 1 || list.length > 30) throw new Invalid();
  return list.map(item => {
    const description = text(200)(item?.description);
    const qty = Number(item?.qty), rate = rupees(item?.rate);
    if (!description || !Number.isInteger(qty) || qty < 1 || qty > 10000 || rate == null) throw new Invalid();
    return {description, qty, rate};
  });
}

async function saveInvoice(db, data, user) {
  const invoiceId = id(data?.id);
  const invoice = await db.prepare('SELECT id, deal_id, number, status FROM invoices WHERE id = ?').bind(invoiceId).first();
  if (!invoice) return reply(404, {ok: false});
  if (invoice.status === 'void') throw new Invalid();
  const issueDate = day(data.issue_date);
  const dueDate = day(data.due_date);
  if (!issueDate || (dueDate && dueDate < issueDate)) throw new Invalid();
  const terms = text(1000)(data.terms);
  const items = invoiceItems(data.items);
  await db.batch([
    db.prepare("UPDATE invoices SET issue_date = ?, due_date = ?, terms = ?, updated_at = datetime('now') WHERE id = ?").bind(issueDate, dueDate, terms, invoiceId),
    db.prepare('DELETE FROM invoice_items WHERE invoice_id = ?').bind(invoiceId),
    ...items.map((item, i) => db.prepare('INSERT INTO invoice_items (invoice_id, description, qty, rate, sort) VALUES (?, ?, ?, ?, ?)')
      .bind(invoiceId, item.description, item.qty, item.rate, i + 1)),
    log(db, invoice.deal_id, user, `Invoice ${invoice.number} edited`),
  ]);
  return reply(200, {ok: true});
}

// An issued invoice keeps the client and business details it was issued with, so reprinting it later
// shows what the client received. Needs migration 003; before it is run this does nothing.
async function saveSnapshot(db, invoice, issued) {
  let value = null;
  if (issued) {
    const deal = await db.prepare(`SELECT * FROM (${DEALS}) WHERE id = ?`).bind(invoice.deal_id).first();
    const client = deal.client_id ? await db.prepare('SELECT * FROM clients WHERE id = ?').bind(deal.client_id).first() : null;
    const settings = await readSettings(db);
    const pick = (row, keys) => Object.fromEntries(keys.map(key => [key, row?.[key] ?? null]));
    value = JSON.stringify({client: pick(client || {}, ['name', 'business', 'phone', 'email', 'city']),
      deal: pick(deal, ['name', 'business', 'phone', 'email', 'city', 'project_name', 'service', 'client_name']), settings, at: new Date().toISOString()});
  }
  try {
    await db.prepare('UPDATE invoices SET snapshot = ? WHERE id = ?').bind(value, invoice.id).run();
  } catch (error) {
    if (!/no such column/i.test(String(error?.message))) throw error;
  }
}
async function readSnapshot(db, invoiceId) {
  try {
    const row = await db.prepare('SELECT snapshot FROM invoices WHERE id = ?').bind(invoiceId).first();
    return row?.snapshot ? JSON.parse(row.snapshot) : null;
  } catch {
    return null;
  }
}

async function setInvoiceStatus(db, data, user) {
  const invoice = await db.prepare(`SELECT * FROM (${INVOICES}) WHERE id = ?`).bind(id(data?.id)).first();
  if (!invoice) return reply(404, {ok: false});
  const status = data.status;
  const allowed = {draft: ['issued', 'void'], issued: ['void', 'draft'], void: []}[invoice.status];
  if (!allowed.includes(status)) throw new Invalid();
  if (status === 'issued' && !(invoice.total > 0)) throw new Invalid();
  const steps = [db.prepare("UPDATE invoices SET status = ?, updated_at = datetime('now') WHERE id = ?").bind(status, invoice.id)];
  if (status !== 'void') await saveSnapshot(db, invoice, status === 'issued');
  // A void invoice frees its payments so they can be applied to another invoice.
  if (status === 'void') steps.push(db.prepare('UPDATE payments SET invoice_id = NULL WHERE invoice_id = ?').bind(invoice.id));
  steps.push(log(db, invoice.deal_id, user, `Invoice ${invoice.number} ${status === 'issued' ? 'issued' : status === 'void' ? 'cancelled (void)' : 'moved back to draft'}`));
  await db.batch(steps);
  return reply(200, {ok: true});
}

async function deleteInvoice(db, data, user) {
  const invoice = await db.prepare(`SELECT * FROM (${INVOICES}) WHERE id = ?`).bind(id(data?.id)).first();
  if (!invoice) return reply(404, {ok: false});
  if (invoice.status !== 'draft' || invoice.paid > 0) throw new Invalid();
  await db.batch([
    db.prepare('DELETE FROM invoice_items WHERE invoice_id = ?').bind(invoice.id),
    db.prepare('DELETE FROM invoices WHERE id = ?').bind(invoice.id),
    log(db, invoice.deal_id, user, `Draft invoice ${invoice.number} deleted`),
  ]);
  return reply(200, {ok: true});
}

// Applying an advance links an existing payment; it never adds a second payment.
const tooMuch = (amount, invoice) => `${inr(amount)} is more than the ${inr(Math.max(invoice.total - invoice.paid, 0))} still due on ${invoice.number}. Fix the invoice lines first, or record the payment on the project without an invoice.`;

async function applyPayment(db, data, user) {
  const invoice = await db.prepare(`SELECT id, deal_id, number, total, paid FROM (${INVOICES}) WHERE id = ? AND status != 'void'`).bind(id(data?.invoice_id)).first();
  if (!invoice) return reply(404, {ok: false});
  const payment = await db.prepare('SELECT amount FROM payments WHERE id = ? AND deal_id = ? AND invoice_id IS NULL').bind(id(data.payment_id), invoice.deal_id).first();
  if (!payment) throw new Invalid();
  if (invoice.paid + payment.amount > invoice.total) return refuse(tooMuch(payment.amount, invoice));
  const row = await db.prepare('UPDATE payments SET invoice_id = ? WHERE id = ? AND deal_id = ? AND invoice_id IS NULL RETURNING amount')
    .bind(invoice.id, id(data.payment_id), invoice.deal_id).first();
  if (!row) throw new Invalid();
  await log(db, invoice.deal_id, user, `${inr(row.amount)} already received applied to ${invoice.number}`).run();
  return reply(200, {ok: true});
}

async function unapplyPayment(db, data, user) {
  const payment = await db.prepare('SELECT p.id, p.deal_id, p.amount, i.number FROM payments p JOIN invoices i ON i.id = p.invoice_id WHERE p.id = ?')
    .bind(id(data?.payment_id)).first();
  if (!payment) return reply(404, {ok: false});
  await db.batch([
    db.prepare('UPDATE payments SET invoice_id = NULL WHERE id = ?').bind(payment.id),
    log(db, payment.deal_id, user, `${inr(payment.amount)} removed from ${payment.number}`),
  ]);
  return reply(200, {ok: true});
}

// ---- Settings (business details printed on invoices) ----

const SETTINGS = {business_name: 100, address: 300, email: 200, phone: 40, website: 100, gstin: 15, payment_terms: 500, payment_details: 500};

async function readSettings(db) {
  const list = await rows(db.prepare('SELECT key, value FROM settings'));
  const out = {};
  for (const {key, value} of list) if (Object.hasOwn(SETTINGS, key)) out[key] = value;
  return out;
}

async function saveSettings(db, data) {
  const steps = [];
  for (const [key, max] of Object.entries(SETTINGS)) {
    if (!(key in (data || {}))) continue;
    const value = text(max)(data[key]);
    if (key === 'gstin' && value && !/^[0-9A-Z]{15}$/.test(value.toUpperCase())) throw new Invalid();
    steps.push(value == null
      ? db.prepare('DELETE FROM settings WHERE key = ?').bind(key)
      : db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').bind(key, key === 'gstin' ? value.toUpperCase() : value));
  }
  if (steps.length) await db.batch(steps);
  return reply(200, {ok: true});
}

// ---- Router ----

// Changes must come from the admin page itself, as JSON.
async function readBody(request, url) {
  if (request.headers.get('Origin') !== url.origin) return reply(403, {ok: false});
  if (!(request.headers.get('Content-Type') || '').startsWith('application/json')) return reply(415, {ok: false});
  const raw = await request.text();
  if (raw.length > 20000) return reply(413, {ok: false});
  try { return {data: JSON.parse(raw)}; } catch { return reply(400, {ok: false}); }
}

export async function handleAdmin(request, env) {
  const config = adminConfig(env);
  if (!config) return reply(503, {ok: false, error: 'setup'});
  const url = new URL(request.url);
  const route = url.pathname.slice('/api/admin/'.length);
  const db = env.DB;
  try {
    if (route === 'login' || route === 'logout') {
      if (request.method !== 'POST') return reply(405, {ok: false});
      const body = await readBody(request, url);
      if (body instanceof Response) return body;
      return route === 'login' ? await signIn(request, db, config, body.data) : withCookie({ok: true}, sessionCookie('', 0));
    }
    const user = await sessionUser(request, config);
    if (!user) return reply(401, {ok: false, error: 'signin'});
    if (request.method === 'GET') {
      await syncLeads(db);
      await ensureClients(db);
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
        case 'sales': return reply(200, {ok: true, ...await sales(db, url.searchParams.get('month'))});
        case 'export': return exportCsv(db);
        case 'clients': return reply(200, {ok: true, clients: await clientList(db)});
        case 'client': {
          const detail = await clientDetail(db, id(url.searchParams.get('id')));
          return detail ? reply(200, {ok: true, ...detail}) : reply(404, {ok: false});
        }
        case 'invoices': return reply(200, {ok: true, invoices: await invoiceList(db)});
        case 'invoice': {
          const detail = await invoiceDetail(db, id(url.searchParams.get('id')));
          return detail ? reply(200, {ok: true, ...detail}) : reply(404, {ok: false});
        }
        case 'settings': return reply(200, {ok: true, settings: await readSettings(db)});
        case 'receipt': {
          const detail = await receiptDetail(db, id(url.searchParams.get('id')));
          return detail ? reply(200, {ok: true, ...detail}) : reply(404, {ok: false});
        }
        default: return reply(404, {ok: false});
      }
    }
    if (request.method !== 'POST') return reply(405, {ok: false});
    const body = await readBody(request, url);
    if (body instanceof Response) return body;
    const data = body.data;
    switch (route) {
      case 'update': return await updateDeal(db, data, user);
      case 'create': return await createDeal(db, data, user);
      case 'note': return await addNote(db, data);
      case 'payment': return await addPayment(db, data, user);
      case 'payment-edit': return await editPayment(db, data, user);
      case 'invoice-sync': return await syncInvoice(db, data, user);
      case 'payment-delete': return await removePayment(db, data, user);
      case 'delete': return await deleteDeal(db, data);
      case 'client-save': return await saveClient(db, data);
      case 'item-add': return await addItem(db, data, user);
      case 'item-toggle': return await toggleItem(db, data, user);
      case 'item-delete': return await removeItem(db, data, user);
      case 'note-edit': return await editNote(db, data);
      case 'invoice-create': return await createInvoice(db, data, user);
      case 'invoice-save': return await saveInvoice(db, data, user);
      case 'invoice-status': return await setInvoiceStatus(db, data, user);
      case 'invoice-delete': return await deleteInvoice(db, data, user);
      case 'payment-apply': return await applyPayment(db, data, user);
      case 'payment-unapply': return await unapplyPayment(db, data, user);
      case 'settings-save': return await saveSettings(db, data);
      default: return reply(404, {ok: false});
    }
  } catch (error) {
    if (error instanceof Invalid) return reply(400, {ok: false});
    console.error('Admin error:', error.message);
    return reply(500, {ok: false});
  }
}
