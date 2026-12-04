// Saves enquiries from the project form into Cloudflare D1. Everything else is a static file.
const SERVICES = ['Website development', 'Software & Chatbots', 'AI Applications', 'AI Automations', 'Still deciding'];
const reply = (status, body) => new Response(JSON.stringify(body), {
  status, headers: {'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff'}
});

async function saveEnquiry(request, env) {
  if (request.method !== 'POST') return reply(405, {ok: false});
  // Only this site's own pages may post here.
  if (request.headers.get('Origin') !== new URL(request.url).origin) return reply(403, {ok: false});
  if (!(request.headers.get('Content-Type') || '').startsWith('application/json')) return reply(415, {ok: false});
  const raw = await request.text();
  if (raw.length > 10000) return reply(413, {ok: false});
  let data;
  try { data = JSON.parse(raw); } catch { return reply(400, {ok: false}); }
  const text = (key, max) => {
    const value = data && typeof data[key] === 'string' ? data[key].trim() : '';
    return value.length <= max ? value : '';
  };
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

export default {
  fetch(request, env) {
    return new URL(request.url).pathname === '/api/enquiry' ? saveEnquiry(request, env) : env.ASSETS.fetch(request);
  }
};
