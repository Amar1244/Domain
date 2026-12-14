// Saves project enquiries and chat leads into Cloudflare D1, and serves the admin API.
import { handleAdmin } from './admin.js';
const SERVICES = ['Website development', 'Software & Chatbots', 'AI Applications', 'AI Automations', 'Still deciding'];
const reply = (status, body) => new Response(JSON.stringify(body), {
  status, headers: {'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff'}
});

async function readSubmission(request) {
  if (request.method !== 'POST') return reply(405, {ok: false});
  // Only this site's own pages may post here.
  if (request.headers.get('Origin') !== new URL(request.url).origin) return reply(403, {ok: false});
  if (!(request.headers.get('Content-Type') || '').startsWith('application/json')) return reply(415, {ok: false});
  const raw = await request.text();
  if (raw.length > 10000) return reply(413, {ok: false});
  let data;
  try { data = JSON.parse(raw); } catch { return reply(400, {ok: false}); }
  return { data };
}

function field(data, key, max) {
  const value = typeof data?.[key] === 'string' ? data[key].trim() : '';
  return value.length <= max ? value : '';
}

async function saveEnquiry(request, env) {
  const submission = await readSubmission(request);
  if (submission instanceof Response) return submission;
  const { data } = submission;
  const text = (key, max) => field(data, key, max);
  // A hidden box that people never see. Only automated spam fills it in.
  if (data && data.website) return reply(200, {ok: true});
  const name = text('name', 100), phone = text('phone', 20), email = text('email', 200);
  const service = text('service', 40), message = text('idea', 2000);
  if (!name || !message || !/^(\+(91|101|1))?[0-9]{10}$/.test(phone) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !SERVICES.includes(service)) {
    return reply(400, {ok: false});
  }
  let ref;
  try {
    const result = await env.DB.prepare('INSERT INTO enquiries (name, phone, email, service, message) VALUES (?, ?, ?, ?, ?)')
      .bind(name, phone, email, service, message).run();
    // The enquiry ID is the row number, so HN-0012 is the row with id 12.
    const id = result?.meta?.last_row_id;
    if (id) ref = 'HN-' + String(id).padStart(4, '0');
  } catch (error) {
    console.error('Could not save enquiry:', error.message);
    return reply(500, {ok: false});
  }
  return reply(200, {ok: true, ref});
}

const CHAT_SERVICES = ['website', 'software', 'ai', 'other'];
const LEAD_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function saveChatLead(request, env) {
  const submission = await readSubmission(request);
  if (submission instanceof Response) return submission;
  const { data } = submission;
  const id = field(data, 'id', 36);
  if (!LEAD_ID.test(id)) return reply(400, {ok: false});

  try {
    if (data.action === 'contact') {
      const name = field(data, 'name', 100);
      const phone = field(data, 'phone', 32).replace(/[\s()-]/g, '');
      if (!name || !/^(?:[6-9][0-9]{9}|\+91[6-9][0-9]{9}|\+(?!91)[1-9][0-9]{7,14})$/.test(phone)) {
        return reply(400, {ok: false});
      }
      const normalizedPhone = phone.startsWith('+') ? phone : '+91' + phone;
      // Retrying after a lost response keeps one lead for this chat.
      await env.DB.prepare('INSERT INTO chat_leads (id, name, phone) VALUES (?, ?, ?) ON CONFLICT(id) DO NOTHING')
        .bind(id, name, normalizedPhone).run();
    } else if (data.action === 'service') {
      const service = field(data, 'service', 16);
      if (!CHAT_SERVICES.includes(service)) return reply(400, {ok: false});
      const lead = await env.DB.prepare(
        "UPDATE chat_leads SET service = ?, service_selected_at = COALESCE(service_selected_at, datetime('now')) WHERE id = ? RETURNING id"
      ).bind(service, id).first();
      if (!lead) return reply(404, {ok: false});
    } else if (data.action === 'brief') {
      const brief = field(data, 'brief', 1000);
      if (!brief) return reply(400, {ok: false});
      const lead = await env.DB.prepare(
        'INSERT INTO chat_lead_briefs (lead_id, brief) SELECT id, ? FROM chat_leads WHERE id = ? AND service IS NOT NULL ' +
        'ON CONFLICT(lead_id) DO UPDATE SET brief = excluded.brief RETURNING lead_id'
      ).bind(brief, id).first();
      if (!lead) return reply(404, {ok: false});
    } else {
      return reply(400, {ok: false});
    }
  } catch {
    console.error('Could not save chat lead');
    return reply(500, {ok: false});
  }
  return reply(200, {ok: true});
}

export default {
  fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (path.startsWith('/api/admin/')) return handleAdmin(request, env);
    switch (path) {
      case '/api/enquiry': return saveEnquiry(request, env);
      case '/api/chat-lead': return saveChatLead(request, env);
      default: return env.ASSETS.fetch(request);
    }
  }
};
