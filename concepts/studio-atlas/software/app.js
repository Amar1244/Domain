'use strict';
const KEY = 'hinexus.desk.v1';
const OWNERS = ['Unassigned', 'Asha', 'Ravi', 'Meera'];
const STATES = {new: ['New', ''], progress: ['In progress', 'amber'], done: ['Completed', 'green']};
// due is in days from today; below zero means the date has passed.
const SAMPLE = [
  {id: 101, customer: 'Lakeview Clinic', job: 'Waiting room AC not cooling', owner: 'Asha', state: 'progress', due: 0},
  {id: 102, customer: 'Bloom Salon', job: 'Replace two wash basin taps', owner: 'Unassigned', state: 'new', due: 1},
  {id: 103, customer: 'Corner Bakery', job: 'Oven exhaust fan is noisy', owner: 'Ravi', state: 'progress', due: -2},
  {id: 104, customer: 'Sunrise Classes', job: 'Install projector in room 3', owner: 'Meera', state: 'new', due: 3},
  {id: 105, customer: 'Green Court Society', job: 'Gate light wiring check', owner: 'Ravi', state: 'new', due: -1},
  {id: 106, customer: 'Maple Dental', job: 'Annual water filter service', owner: 'Asha', state: 'done', due: -3}
];
const copy = () => SAMPLE.map(item => ({...item}));
const valid = item => item && Number.isInteger(item.id) && typeof item.customer === 'string' && typeof item.job === 'string' && OWNERS.includes(item.owner) && Object.hasOwn(STATES, item.state) && Number.isInteger(item.due);
const stored = load(KEY);
let items = Array.isArray(stored) && stored.every(valid) ? stored : copy();
let filter = 'all';
const TONES = {all: 'tone-blue', open: 'tone-amber', overdue: 'tone-clay', done: 'tone-green'};
let editing = null;

const overdue = item => item.state !== 'done' && item.due < 0;
const dueText = item => item.state === 'done' ? 'Closed' : item.due < 0 ? 'Overdue by ' + -item.due + (item.due === -1 ? ' day' : ' days') : item.due === 0 ? 'Due today' : item.due === 1 ? 'Due tomorrow' : 'Due in ' + item.due + ' days';
const FILTERS = {all: ['All requests', () => true], open: ['Open', item => item.state !== 'done'], overdue: ['Overdue', overdue], done: ['Completed', item => item.state === 'done']};

function render() {
  $('#stats').replaceChildren(...Object.entries(FILTERS).map(([key, [label, test]]) =>
    el('button', {class: TONES[key], 'aria-pressed': String(filter === key), 'data-filter': key, onclick: () => { filter = key; render(); $('[data-filter="' + key + '"]').focus({preventScroll: true}); }},
      el('strong', {}, String(items.filter(test).length)), el('span', {}, label))));
  const term = $('#search').value.trim().toLowerCase();
  const shown = items.filter(item => FILTERS[filter][1](item) && (item.customer + ' ' + item.job + ' ' + item.id).toLowerCase().includes(term));
  $('#list').replaceChildren(...shown.map(item => el('li', {}, el('button', {class: overdue(item) ? 'tone-clay' : item.state === 'done' ? 'tone-green' : item.state === 'progress' ? 'tone-amber' : 'tone-blue', 'data-id': item.id, onclick: () => openDetail(item.id)},
    el('strong', {}, '#' + item.id + ' ' + item.customer),
    el('span', {class: 'tag ' + (overdue(item) ? 'red' : STATES[item.state][1])}, overdue(item) ? 'Overdue' : STATES[item.state][0]),
    el('small', {}, item.job + ' · ' + item.owner), el('small', {}, dueText(item))))));
  $('#empty').hidden = shown.length > 0;
}

function openDetail(id) {
  editing = items.find(item => item.id === id);
  if (!editing) return;
  $('#detail-title').textContent = '#' + editing.id + ' ' + editing.customer;
  $('#detail-text').textContent = editing.job + '. ' + dueText(editing) + '.';
  $('#owner').value = editing.owner;
  $('#state').value = editing.state;
  $('#detail').showModal();
}

function say(text, me) {
  $('#log').append(el('li', {class: me ? 'me' : ''}, text));
  $('#log').scrollTop = $('#log').scrollHeight;
}
const list = rows => rows.map(item => '#' + item.id + ' ' + item.customer + ': ' + item.job).join('\n');
function reply(question) {
  const q = question.toLowerCase();
  const number = q.match(/\b\d{3,}\b/);
  if (number) {
    const item = items.find(entry => entry.id === Number(number[0]));
    return item ? '#' + item.id + ' ' + item.customer + '\n' + item.job + '\n' + STATES[item.state][0] + ', ' + item.owner + ', ' + dueText(item).toLowerCase() + '.' : 'I cannot find request ' + number[0] + '.';
  }
  const open = items.filter(item => item.state !== 'done');
  if (/over ?due|late/.test(q)) { const late = items.filter(overdue); return late.length ? late.length + ' overdue:\n' + list(late) : 'Nothing is overdue.'; }
  if (/busiest|workload|who/.test(q)) {
    const counts = OWNERS.slice(1).map(name => [name, open.filter(item => item.owner === name).length]).sort((a, b) => b[1] - a[1]);
    return 'Open requests per person:\n' + counts.map(([name, n]) => name + ': ' + n).join('\n');
  }
  if (/unassigned/.test(q)) { const free = open.filter(item => item.owner === 'Unassigned'); return free.length ? list(free) : 'Every open request has an owner.'; }
  if (/today/.test(q)) { const now = open.filter(item => item.due === 0); return now.length ? 'Due today:\n' + list(now) : 'Nothing is due today.'; }
  if (/open|how many|pending/.test(q)) return open.length + ' open requests, ' + items.filter(overdue).length + ' of them overdue.';
  return 'This sample answers about overdue, open, unassigned and today’s requests, who is busiest, or a request number such as 104.';
}
function ask(question) { say(question, true); say(reply(question)); }
function toggleChat(open) {
  $('#chat').hidden = !open;
  $('#chat-open').setAttribute('aria-expanded', String(open));
  if (open && !$('#log').children.length) say('Hello. Ask me about the requests on this desk.');
  $(open ? '#question' : '#chat-open').focus({preventScroll: true});
}

$('#owner').append(...OWNERS.map(name => new Option(name, name)));
$('#state').append(...Object.entries(STATES).map(([key, [label]]) => new Option(label, key)));
$('#search').addEventListener('input', render);
$('#new').addEventListener('click', () => { $('#create-form').reset(); $('#create').showModal(); });
$('#reset').addEventListener('click', () => { items = copy(); filter = 'all'; $('#search').value = ''; $('#log').replaceChildren(); save(KEY, items); render(); $('#status').textContent = 'Sample data restored.'; });
document.querySelectorAll('[data-close]').forEach(button => button.addEventListener('click', () => button.closest('dialog').close()));
$('#save').addEventListener('click', () => {
  editing.owner = $('#owner').value;
  editing.state = $('#state').value;
  save(KEY, items);
  $('#detail').close();
  render();
  $('#status').textContent = 'Request #' + editing.id + ' updated.';
});
$('#create-form').addEventListener('submit', event => {
  event.preventDefault();
  const data = new FormData(event.currentTarget);
  const customer = data.get('customer').trim();
  const job = data.get('job').trim();
  if (!customer || !job) return;
  const id = Math.max(100, ...items.map(item => item.id)) + 1;
  items.unshift({id, customer, job, owner: 'Unassigned', state: 'new', due: Number(data.get('due'))});
  save(KEY, items);
  filter = 'all';
  $('#search').value = '';
  $('#create').close();
  render();
  $('#status').textContent = 'Request #' + id + ' added.';
});
$('#chat-open').addEventListener('click', () => toggleChat($('#chat').hidden));
document.addEventListener('keydown', event => { if (event.key === 'Escape' && !$('#chat').hidden) toggleChat(false); });
$('#chat-close').addEventListener('click', () => toggleChat(false));
document.querySelectorAll('[data-ask]').forEach(button => button.addEventListener('click', () => ask(button.dataset.ask)));
$('#ask').addEventListener('submit', event => {
  event.preventDefault();
  const text = $('#question').value.trim();
  if (!text) return;
  $('#question').value = '';
  ask(text);
});
render();
