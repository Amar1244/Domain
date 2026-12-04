'use strict';
// Ezy Society preview. All names and numbers are invented, and nothing is saved or sent.
const complaints = [
  [1, 'Plumbing', 'Flat A-102', 'Priya Nair', 'Water leaking from the bathroom ceiling since morning.', 'Open', true],
  [2, 'Lift', 'A wing', 'Imran Shaikh', 'Lift stops between 2nd and 3rd floor and the door does not open properly.', 'Open', true],
  [3, 'Parking', 'Slot B-101', 'Fatima Khan', 'A white car is parked in my slot every night.', 'Open', false],
  [4, 'Electrical', 'Staircase', 'Kavita Joshi', 'Staircase light on the 2nd floor is not working.', 'Open', false],
  [5, 'Electrical', 'Flat B-102', 'Vikram Singh', 'Main switch trips when the geyser is on.', 'In progress', false],
  [6, 'Cleaning', 'Garden', 'Rahul Verma', 'Garbage near the garden gate not picked up for 2 days.', 'Solved', false],
  [7, 'Water', 'Flat B-201', 'Sneha Kulkarni', 'Low water pressure in the kitchen tap.', 'Solved', false],
  [8, 'Security', 'Main gate', 'Meena Iyer', 'Guard was not at the main gate at 11 pm yesterday.', 'Solved', false],
  [9, 'Water', 'Water tank', 'Anita Desai', 'Water smells odd since Monday.', 'Open', false]
].map(([id, type, place, who, text, status, urgent]) => ({id, type, place, who, text, status, urgent}));
const dues = [['B-104', 5000], ['B-204', 5000], ['A-102', 3000], ['A-103', 3000], ['A-104', 3000]];
const flats = ['A-101', 'A-102', 'A-103', 'A-104', 'A-201', 'A-202', 'A-203', 'A-204', 'B-101', 'B-102', 'B-103', 'B-104', 'B-201', 'B-202', 'B-203', 'B-204'];
const icons = {
  Dashboard: 'M4 4h7v7H4zM13 4h7v4h-7zM13 11h7v9h-7zM4 14h7v6H4z',
  Complaints: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01',
  Dues: 'M3 7h16a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V6a2 2 0 012-2h12M16 13h.01',
  Reports: 'M4 20V4M4 20h16M9 16v-5M14 16V8M19 16v-8',
  Flats: 'M5 21V4h9v17M14 9h5v12M3 21h18M8 8h3M8 12h3M8 16h3',
  Home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  New: 'M12 5v14M5 12h14'
};
const state = {role: 'head', page: 'Dashboard', filter: 'All', claim: true};
const view = $('#view');
const number = c => '#GP-' + String(c.id).padStart(4, '0');
const money = value => '₹' + value.toLocaleString('en-IN');
const still = matchMedia('(prefers-reduced-motion: reduce)');
let timer;
function toast(text) {
  const box = $('#toast');
  box.textContent = text;
  box.classList.add('on');
  clearTimeout(timer);
  timer = setTimeout(() => box.classList.remove('on'), 2200);
}
function icon(name) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  const path = document.createElementNS(ns, 'path');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  path.setAttribute('d', icons[name]);
  svg.append(path);
  return svg;
}
function tag(text) { return el('span', {class: 'tag ' + (text === 'In progress' ? 'progress' : text)}, text); }
function row(c) {
  return el('li', {}, el('button', {type: 'button', class: 'row' + (c.urgent && c.status !== 'Solved' ? ' urgent' : ''), onclick: () => open(c)},
    el('strong', {}, c.type + ' · ' + c.place),
    el('span', {class: 'tags'}, tag(c.status), c.urgent && c.status !== 'Solved' ? tag('Urgent') : null),
    el('small', {}, number(c) + ' · ' + c.who + ' — ' + c.text)));
}
function list(items, none) { return items.length ? el('ul', {class: 'list'}, ...items.map(row)) : el('p', {class: 'muted'}, none); }
function open(c) {
  $('#detail-title').textContent = number(c) + ' · ' + c.type;
  $('#detail-meta').textContent = c.place + ' · ' + c.who + ' · ' + c.status;
  $('#detail-text').textContent = c.text;
  const set = status => { c.status = status; $('#detail').close(); render(); toast(number(c) + ' marked ' + status.toLowerCase()); };
  const buttons = [];
  if (state.role === 'head' && c.status === 'Open') buttons.push(el('button', {type: 'button', class: 'primary', onclick: () => set('In progress')}, 'Start work'));
  if (state.role === 'head' && c.status === 'In progress') buttons.push(el('button', {type: 'button', class: 'primary', onclick: () => set('Solved')}, 'Mark solved'));
  buttons.push(el('button', {type: 'button', onclick: () => $('#detail').close()}, 'Close'));
  $('#detail-actions').replaceChildren(...buttons);
  $('#detail').showModal();
}
// Numbers count up as a screen arrives.
function count(node, end) {
  if (still.matches || !end) { node.textContent = end; return; }
  const start = performance.now();
  const step = now => {
    const part = Math.min(1, (now - start) / 600);
    node.textContent = Math.round(end * part);
    if (part < 1) requestAnimationFrame(step);
  };
  node.textContent = 0;
  requestAnimationFrame(step);
}
function stat(label, value, tone, filter) {
  const strong = el('strong', {});
  count(strong, value);
  return el('button', {type: 'button', class: tone, onclick: () => { state.filter = filter; go('Complaints'); }}, strong, el('span', {}, label));
}
const head = (title, extra) => el('div', {class: 'head'}, el('h2', {}, title), extra || null);
const is = status => complaints.filter(c => c.status === status);
const pages = {
  Dashboard: () => [
    head('Hello, Office', el('span', {class: 'muted'}, 'Society Head')),
    el('div', {class: 'stats'}, stat('Open', is('Open').length, '', 'Open'), stat('In progress', is('In progress').length, 'amber', 'In progress'),
      stat('Urgent', complaints.filter(c => c.urgent && c.status !== 'Solved').length, 'red', 'Urgent'), stat('Solved', is('Solved').length, 'green', 'Solved')),
    state.claim ? el('div', {class: 'approve'},
      el('div', {}, el('strong', {}, 'Flat A-102 · ₹2,500'), el('span', {class: 'muted'}, 'Priya Nair says: paid by UPI')),
      el('button', {type: 'button', class: 'primary', onclick: approve}, 'Approve')) : null,
    el('div', {}, el('h3', {}, 'Needs attention'), list(complaints.filter(c => c.status !== 'Solved').sort((a, b) => b.urgent - a.urgent).slice(0, 5), 'Nothing is waiting.'))
  ],
  Complaints: () => {
    const names = ['All', 'Open', 'In progress', 'Urgent', 'Solved'];
    const shown = complaints.filter(c => state.filter === 'All' || (state.filter === 'Urgent' ? c.urgent && c.status !== 'Solved' : c.status === state.filter));
    return [head('Complaints', el('span', {class: 'muted'}, shown.length + ' found')),
      el('div', {class: 'chips', role: 'group', 'aria-label': 'Filter'}, ...names.map(name => el('button', {type: 'button', 'aria-pressed': String(name === state.filter), onclick: () => { state.filter = name; render(); }}, name))),
      list(shown, 'No complaints here.')];
  },
  Dues: () => {
    const total = dues.reduce((sum, [, value]) => sum + value, 0);
    return [head('Maintenance dues', el('button', {type: 'button', onclick: () => toast('Preview only: no reminders are sent')}, 'Remind unpaid')),
      el('div', {class: 'approve'}, el('div', {}, el('strong', {}, money(total) + ' pending'), el('span', {class: 'muted'}, dues.length + ' flats shown')),
        state.claim ? el('button', {type: 'button', class: 'primary', onclick: approve}, 'Approve ₹2,500') : tag('Solved')),
      el('ul', {class: 'list'}, ...dues.map(([flat, value]) => el('li', {}, el('div', {class: 'row urgent'}, el('strong', {}, flat), el('span', {class: 'tags'}, tag('Late'), el('strong', {}, money(value)))))))];
  },
  Reports: () => {
    const types = [...new Set(complaints.map(c => c.type))].map(type => [type, complaints.filter(c => c.type === type).length]);
    const most = Math.max(...types.map(([, n]) => n));
    return [head('Reports', el('span', {class: 'muted'}, 'Complaints by type')),
      el('div', {class: 'table'}, ...types.map(([type, n]) => {
        const fill = el('span', {class: 'fill'});
        fill.style.width = (n / most * 100) + '%';
        return el('div', {class: 'bar-row'}, el('span', {}, type), el('span', {class: 'track'}, fill), el('strong', {}, String(n)));
      }))];
  },
  Flats: () => [head('Flats', el('span', {class: 'muted'}, flats.length + ' flats')),
    el('div', {class: 'flats'}, ...flats.map(flat => {
      const due = dues.find(([name]) => name === flat);
      return el('button', {type: 'button', class: due ? 'due' : '', onclick: () => toast(flat + (due ? ' owes ' + money(due[1]) : ' has no dues shown'))}, flat, el('small', {}, due ? 'Due' : 'Clear'));
    }))],
  Home: () => [el('div', {class: 'phone'}, head('Hello, Priya', el('span', {class: 'muted'}, 'Flat A-102')),
    el('button', {type: 'button', class: 'primary big', onclick: () => go('New')}, 'Raise a complaint'),
    el('h3', {}, 'My complaints'), list(complaints.filter(c => c.who === 'Priya Nair'), 'No complaints yet.'))],
  New: () => {
    const type = el('select', {}, ...['Plumbing', 'Electrical', 'Lift', 'Security', 'Cleaning', 'Water'].map(name => el('option', {}, name)));
    const text = el('textarea', {rows: 3, maxLength: 160, required: true, placeholder: 'What is the problem?'});
    const form = el('form', {onsubmit: event => {
      event.preventDefault();
      if (!text.value.trim()) return;
      complaints.unshift({id: complaints.length + 1, type: type.value, place: 'Flat A-102', who: 'Priya Nair', text: text.value.trim(), status: 'Open', urgent: false});
      go('Home');
      toast('Sent. Switch to Society Head to see it.');
    }}, el('label', {}, 'Type', type), el('label', {}, 'Description', text), el('button', {class: 'primary'}, 'Submit complaint'));
    return [el('div', {class: 'phone'}, head('New complaint'), form)];
  }
};
function approve() {
  state.claim = false;
  const index = dues.findIndex(([flat]) => flat === 'A-102');
  if (index >= 0) dues[index][1] -= 2500;
  render();
  toast('Payment of ₹2,500 approved');
}
function render() {
  const names = state.role === 'head' ? ['Dashboard', 'Complaints', 'Dues', 'Reports', 'Flats'] : ['Home', 'New'];
  $('#nav').replaceChildren(...names.map(name => el('button', {type: 'button', 'aria-current': name === state.page ? 'page' : 'false', onclick: () => { state.filter = 'All'; go(name); }}, icon(name), name)));
  view.replaceChildren(...pages[state.page]().filter(Boolean));
}
function go(page) { state.page = page; render(); view.scrollTop = 0; }
document.querySelectorAll('[data-role]').forEach(button => button.addEventListener('click', () => {
  state.role = button.dataset.role;
  document.querySelectorAll('[data-role]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
  go(state.role === 'head' ? 'Dashboard' : 'Home');
}));
render();
