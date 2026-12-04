'use strict';
const SAMPLES = {
  Booking: 'Hello, can I book a haircut for Saturday at 4 pm? It is for my son.\n\nThanks,\nPriya',
  'Price enquiry': 'Hi, we need a website for our dental clinic with online appointments. What would it cost and how long does it take?\n\nRegards,\nDr. Sameer',
  Complaint: 'The water filter you serviced yesterday is leaking again. This is urgent, please send someone today.\n\nNeha',
  Question: 'Hi, are you open on Sundays, and do you accept card payments?\n\nImran'
};
const TYPES = {
  complaint: {label: 'Complaint', words: /not working|leak|broken|damaged|complain|refund|disappointed|again|wrong|delay/, next: 'Call back and arrange a visit', body: 'I am sorry about the trouble. I am checking this now and will confirm when someone can look at it.'},
  quote: {label: 'Price enquiry', words: /price|cost|quote|how much|charges|budget|estimate/, next: 'Ask for details and prepare a quote', body: 'Thank you for asking about pricing. Could you share a few more details so we can prepare an accurate quote?'},
  booking: {label: 'Booking request', words: /book|appointment|reserve|slot|schedule|visit/, next: 'Check the calendar and confirm the time', body: 'Thank you for your booking request. I will check that time and confirm it with you shortly.'},
  question: {label: 'General question', words: /./, next: 'Answer from your business information', body: 'Thank you for your question. I will confirm the details and reply to you shortly.'}
};
let current = null;
let tone = 'friendly';
const approved = [];

// A keyword reading of the message. A real build would use a language model and your own information.
function read(text) {
  const lower = text.toLowerCase();
  const type = Object.keys(TYPES).find(key => TYPES[key].words.test(lower));
  const when = lower.match(/\b(today|tomorrow|tonight|this week|next week|monday|tuesday|wednesday|thursday|friday|saturday|sunday)s?\b(?:\s+at\s+\d{1,2}(?::\d{2})?\s*(?:am|pm)?)?/);
  const lines = text.trim().split(/\n+/).map(line => line.trim()).filter(Boolean);
  const last = lines.at(-1) || '';
  const name = lines.length > 1 && /^(Dr\.? )?[A-Z][a-z]+( [A-Z][a-z]+)?$/.test(last) && !/^(Thanks|Regards|Hello|Hi)$/.test(last) ? last : '';
  const urgent = /urgent|asap|immediately|today|emergency/.test(lower);
  const first = (lines.find(line => !/^(hello|hi|hey)[,.!]?$/i.test(line)) || '').replace(/^(hello|hi|hey)[,!]?\s*/i, '').split(/(?<=[.?!])\s/)[0] || '';
  return {type, name, urgent, when: when ? when[0].replace(/^\w/, c => c.toUpperCase()) : '', summary: first.replace(/^\w/, c => c.toUpperCase())};
}
function write(info) {
  const who = info.name || 'there';
  const when = info.when ? ' I have noted: ' + info.when + '.' : '';
  const body = TYPES[info.type].body + when;
  if (tone === 'formal') return 'Dear ' + (info.name || 'Customer') + ',\n\n' + body + '\n\nYours sincerely,\nThe team';
  if (tone === 'short') return 'Hi ' + who + ', got your message.' + (info.when ? ' Noted: ' + info.when + '.' : '') + ' We will reply shortly.';
  return 'Hi ' + who + ',\n\n' + body + '\n\nWarm regards,\nThe team';
}
function analyse() {
  const text = $('#message').value.trim();
  if (!text) { $('#status').textContent = 'Write or pick a message first.'; hideResult(); return; }
  current = read(text);
  const rows = [['Type', TYPES[current.type].label], ['Priority', el('span', {class: 'tag ' + (current.urgent ? 'red' : 'grey')}, current.urgent ? 'Urgent' : 'Normal')],
    ['From', current.name || 'Not stated'], ['When', current.when || 'Not stated'], ['Asks', current.summary], ['Next step', TYPES[current.type].next]];
  $('#facts').replaceChildren(...rows.flatMap(([term, value]) => [el('dt', {}, term), el('dd', {}, value)]));
  $('#draft').value = write(current);
  $('#result').hidden = $('#draft-panel').hidden = false;
  $('#approve').disabled = false;
  $('#status').textContent = 'Analysed. Check the result and the draft.';
  $('#draft-status').textContent = 'Nothing is sent. A person checks every reply.';
}
function hideResult() { current = null; $('#result').hidden = $('#draft-panel').hidden = true; }
function setMessage(text, name) {
  $('#message').value = text;
  document.querySelectorAll('#samples button').forEach(button => button.setAttribute('aria-pressed', String(button.textContent === name)));
  hideResult();
  $('#status').textContent = 'Select Analyse message.';
}

$('#samples').append(...Object.entries(SAMPLES).map(([name, text]) => el('button', {type: 'button', 'aria-pressed': 'false', onclick: () => setMessage(text, name)}, name)));
$('#analyse').addEventListener('click', analyse);
$('#clear').addEventListener('click', () => { setMessage('', ''); $('#message').focus({preventScroll: true}); });
$('#message').addEventListener('input', () => { if (current) { hideResult(); $('#status').textContent = 'Message changed. Analyse it again.'; } });
document.querySelectorAll('[data-tone]').forEach(button => button.addEventListener('click', () => {
  tone = button.dataset.tone;
  document.querySelectorAll('[data-tone]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
  if (current) { $('#draft').value = write(current); $('#approve').disabled = false; }
}));
$('#copy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText($('#draft').value); $('#draft-status').textContent = 'Reply copied.'; }
  catch { $('#draft').select(); $('#draft-status').textContent = 'Press Ctrl+C or use your copy menu to copy the selected reply.'; }
});
$('#approve').addEventListener('click', () => {
  approved.unshift(TYPES[current.type].label + (current.name ? ' · ' + current.name : '') + (current.urgent ? ' · Urgent' : ''));
  $('#queue').replaceChildren(...approved.slice(0, 5).map(line => el('li', {}, line)));
  $('#queue-panel').hidden = false;
  $('#approve').disabled = true;
  $('#draft-status').textContent = 'Queued in this demo. Nothing was sent.';
});
$('#draft').addEventListener('input', () => { $('#approve').disabled = false; });
setMessage(SAMPLES.Booking, 'Booking');
