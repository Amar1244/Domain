'use strict';
// Four simulated automations. Names and details are invented, and nothing is sent or saved.
// A step is [title, what it does, what it produced]. A step with choices waits for a person.
const flows = {
  'Enquiry follow-up': {
    icon: 'M4 6h16v12H4zM4 7l8 6 8-6',
    intro: 'A website enquiry is sorted and answered.',
    input: () => [el('h2', {}, 'New enquiry from Kiran'), el('p', {class: 'bubble'}, '“We run a coaching class and need a website. Can you send a price?”')],
    steps: [
      ['Form received', 'The enquiry arrives from the website', 'Saved with name and message'],
      ['AI reads and sorts it', 'Finds what is being asked', 'Route: Sales · Website quote'],
      ['Draft a reply', 'Writes a first answer', '“Thanks Kiran. A few questions about your classes…”'],
      {title: 'You approve', text: 'Nothing goes out until you check it', yes: 'Approve and send', no: 'Hold it', done: 'Approved by you'},
      ['Send and set follow-up', 'Replies and adds a reminder', 'Reply sent · Reminder tomorrow']
    ],
    outcome: [['Enquiry', 'Answered'], ['Follow-up', 'Tomorrow, 10 am']]
  },
  'WhatsApp orders': {
    icon: 'M4 20l1.3-4A8 8 0 118 18.700zM9 10h6M9 13h4',
    intro: 'A chat message becomes a checked order.',
    input: () => [el('h2', {}, 'Message from Priya'), el('p', {class: 'bubble'}, '“Hi, please send 2 kg rice, 1 litre sunflower oil and 3 soaps by this evening.”')],
    steps: [
      ['Message arrives', 'The order comes in on chat', 'From a saved customer'],
      ['AI reads the items', 'Turns words into an order list', 'Rice 2 kg · Oil 1 L · Soap 3'],
      ['Check stock', 'Looks up each item', 'All 3 items available'],
      {title: 'Staff confirms', text: 'A person checks the list', yes: 'Confirm order', no: 'Hold it', done: 'Confirmed by staff'},
      ['Save and tell the customer', 'Records the order and replies', '“Your order is confirmed for 6 pm.”']
    ],
    outcome: [['Order', '#1042 saved'], ['Customer', 'Told: arriving 6 pm']]
  },
  'Appointment reminders': {
    icon: 'M5 6h14v14H5zM5 10h14M9 4v4M15 4v4',
    intro: 'A booking is added, reminded and confirmed.',
    input: () => [el('h2', {}, 'Booking'), el('ul', {class: 'lines'}, line('Name', 'Arjun'), line('Day', 'Friday'), line('Time', '4:00 pm'))],
    steps: [
      ['Booking made', 'From the website form', 'Friday, 4:00 pm'],
      ['Add to calendar', 'Blocks the time slot', 'No clash found'],
      ['Send a reminder', 'A day before the visit', '“See you Friday at 4 pm. Reply to confirm.”'],
      {title: 'Customer replies', text: 'Choose what Arjun answers', yes: 'Confirm', no: 'Reschedule', done: 'Arjun confirmed', other: 'Moved to Saturday, 11:00 am'},
      ['Update the calendar', 'Keeps the day accurate', 'Calendar updated · Team told']
    ],
    outcome: [['Appointment', 'Friday, 4:00 pm'], ['Status', 'Confirmed']]
  },
  'Invoice processing': {
    icon: 'M7 3h8l4 4v14H7zM15 3v4h4M10 12h6M10 16h6',
    intro: 'An invoice photo becomes a checked record.',
    input: () => [el('h2', {}, 'Sample invoice'), el('ul', {class: 'lines'}, line('Supplier', 'Sunrise Traders'), line('Invoice', 'ST-218'), line('Paper rolls', '₹1,200'), line('Printer ink', '₹850'), line('Total', '₹2,050'))],
    steps: [
      ['Photo uploaded', 'A picture of the paper invoice', 'Image received'],
      ['AI reads the details', 'Supplier, number and amounts', '5 details found'],
      ['Check the totals', 'Adds up the lines', '₹1,200 + ₹850 = ₹2,050 ✓'],
      {title: 'You approve', text: 'Check before it is recorded', yes: 'Approve', no: 'Hold it', done: 'Approved by you'},
      ['Add to records', 'No retyping needed', 'Saved to the expense list']
    ],
    outcome: [['Expense', '₹2,050 recorded'], ['Typing needed', 'None']]
  }
};
const still = matchMedia('(prefers-reduced-motion: reduce)');
let current = 'Enquiry follow-up';
let run = 0; // bumped on reset, so an older run stops where it is
function line(name, value) { return el('li', {}, el('span', {}, name), el('strong', {}, value)); }
const steps = () => flows[current].steps.map(step => Array.isArray(step) ? {title: step[0], text: step[1], result: step[2]} : step);
const pause = ms => new Promise(resolve => setTimeout(resolve, still.matches ? 60 : ms));
const status = text => { $('#status').textContent = text; };
function show(node) { node.scrollIntoView({block: 'nearest', behavior: still.matches ? 'auto' : 'smooth'}); }
function reset() {
  run += 1;
  const flow = flows[current];
  $('#input').replaceChildren(...flow.input());
  $('#flow').replaceChildren(...steps().map(step => el('li', {}, el('span', {class: 'pipe'}), el('div', {class: 'step'}, el('strong', {}, step.title), el('small', {}, step.text)))));
  $('#outcome').hidden = true;
  $('#run').disabled = false;
  $('#run').textContent = 'Run automation';
  status('Ready. ' + steps().length + ' steps.');
}
// Waits at a step until the visitor decides.
function ask(item, step) {
  return new Promise(resolve => {
    const box = el('div', {class: 'choose'},
      el('button', {type: 'button', class: 'primary', onclick: () => { box.remove(); resolve(true); }}, step.yes),
      el('button', {type: 'button', onclick: () => { box.remove(); resolve(false); }}, step.no));
    item.querySelector('.step').append(box);
    show(box);
  });
}
async function start() {
  reset();
  const token = run;
  $('#run').disabled = true;
  $('#run').textContent = 'Running…';
  const items = [...$('#flow').children];
  let outcome = flows[current].outcome;
  for (const [n, step] of steps().entries()) {
    const item = items[n];
    item.className = 'now';
    status('Step ' + (n + 1) + ' of ' + items.length + ': ' + step.title);
    show(item);
    await pause(800);
    if (token !== run) return;
    let result = step.result;
    if (step.yes) {
      item.className = 'waiting';
      status('Waiting for you: ' + step.title);
      const approved = await ask(item, step);
      if (token !== run) return;
      result = approved ? step.done : step.other;
      if (!approved && step.other) outcome = [['Appointment', 'Saturday, 11:00 am'], ['Status', 'Rescheduled']];
      if (!result) {
        item.className = 'held';
        item.querySelector('.step').append(el('small', {class: 'result'}, 'Held. Nothing was sent or saved.'));
        status('Stopped: held for a person to look at.');
        $('#run').disabled = false;
        $('#run').textContent = 'Run again';
        return;
      }
    }
    item.className = 'done';
    const note = el('small', {class: 'result'}, result);
    item.querySelector('.step').append(note);
    await pause(350);
    if (token !== run) return;
  }
  status('Finished.');
  $('#outcome').replaceChildren(el('h2', {}, 'Done'), el('ul', {class: 'lines'}, ...outcome.map(([name, value]) => line(name, value))));
  $('#outcome').hidden = false;
  $('#run').disabled = false;
  $('#run').textContent = 'Run again';
  show($('#outcome'));
}
function open(name) {
  current = name;
  [...$('#tabs').children].forEach(button => button.setAttribute('aria-pressed', String(button.dataset.name === name)));
  $('#intro').textContent = flows[name].intro;
  reset();
  $('#main').scrollTop = 0;
}
$('#tabs').append(...Object.entries(flows).map(([name, flow]) => {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  const path = document.createElementNS(ns, 'path');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  path.setAttribute('d', flow.icon);
  svg.append(path);
  const button = el('button', {type: 'button', onclick: () => open(name)}, svg, name);
  button.dataset.name = name;
  return button;
}));
$('#run').addEventListener('click', start);
$('#reset').addEventListener('click', reset);
open(current);
