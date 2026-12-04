'use strict';
const SCENARIOS = {
  sales: {label: 'Website quote', who: 'Kiran', message: '“We run a coaching class and need a website. Can you send a price?”', route: 'Sales', record: 'Lead added with the enquiry details', team: 'Sales owner gets a task', reply: 'Thanks Kiran. We will send questions about your classes before quoting.'},
  support: {label: 'Support problem', who: 'Neha', message: '“Our booking form has stopped sending emails since this morning.”', route: 'Support', record: 'Ticket opened and marked urgent', team: 'Support owner is alerted', reply: 'Thanks Neha. We have opened a ticket and are checking your form.'},
  booking: {label: 'Appointment request', who: 'Arjun', message: '“Can I come in on Friday afternoon for a consultation?”', route: 'Booking', record: 'Friday slot held in the calendar', team: 'Front desk is asked to confirm', reply: 'Thanks Arjun. We are holding Friday afternoon and will confirm the time.'}
};
const still = matchMedia('(prefers-reduced-motion: reduce)');
let run = 0;       // bumped on reset, so an older run stops where it is
let decide = null; // set while waiting for a person
let count = 0;

const scenario = () => SCENARIOS[$('#scenario').value];
function plan() {
  const s = scenario();
  const steps = [['Form received', s.who + ' submits the enquiry'], ['AI reads and sorts it', 'Route: ' + s.route], ['Save the record', s.record], ['Tell the team', s.team], ['Draft a reply', s.reply]];
  if ($('#review').checked) steps.push(['Person approves', 'Waits until someone checks the draft']);
  steps.push(['Send reply and set follow-up', 'Reminder set for the next working day']);
  return steps;
}
function draw() {
  $('#incoming').textContent = scenario().message;
  $('#steps').replaceChildren(...plan().map(([title, detail]) => el('li', {}, el('strong', {}, title), el('span', {class: 'tag grey'}, 'Waiting'), el('small', {}, detail))));
}
function mark(item, state, text, colour) {
  item.dataset.state = state;
  const tag = item.querySelector('.tag');
  tag.textContent = text;
  tag.className = 'tag ' + colour;
}
function lock(busy) { $('#run').disabled = $('#scenario').disabled = $('#review').disabled = busy; }
function stop() {
  run++;
  if (decide) { decide(false); decide = null; }
  $('#approval').hidden = true;
  lock(false);
}
function record(label, outcome, colour) {
  count++;
  $('#history').prepend(el('li', {}, el('span', {}, '#' + count + ' ' + label), el('span', {class: 'tag ' + colour}, outcome)));
  while ($('#history').children.length > 6) $('#history').lastChild.remove();
  $('#none').hidden = true;
}
async function start() {
  const mine = ++run;
  const s = scenario();
  draw();
  lock(true);
  const items = [...$('#steps').children];
  for (const [index, item] of items.entries()) {
    const title = plan()[index][0];
    mark(item, 'running', 'Running', 'amber');
    $('#status').textContent = title + '…';
    if (title === 'Person approves') {
      mark(item, 'running', 'Needs you', 'amber');
      $('#approval-text').textContent = 'Draft: ' + s.reply;
      $('#approval').hidden = false;
      $('#status').textContent = 'Waiting for your approval.';
      const ok = await new Promise(resolve => { decide = resolve; });
      if (mine !== run) return;
      decide = null;
      $('#approval').hidden = true;
      $('#run').focus({preventScroll: true});
      if (!ok) {
        mark(item, 'held', 'Held', 'red');
        $('#status').textContent = 'Reply held. Nothing was sent.';
        record(s.label, 'Held', 'red');
        lock(false);
        return;
      }
    } else {
      await new Promise(resolve => setTimeout(resolve, still.matches ? 0 : 550));
      if (mine !== run) return;
    }
    mark(item, 'done', 'Done', 'green');
  }
  $('#status').textContent = 'Run complete. The sample reply and follow-up are recorded.';
  record(s.label, 'Completed', 'green');
  lock(false);
}

$('#scenario').append(...Object.entries(SCENARIOS).map(([key, s]) => new Option(s.label, key)));
$('#scenario').addEventListener('change', () => { draw(); $('#status').textContent = 'Ready.'; });
$('#review').addEventListener('change', () => { draw(); $('#status').textContent = 'Ready.'; });
$('#run').addEventListener('click', start);
$('#reset').addEventListener('click', () => { stop(); count = 0; $('#history').replaceChildren(); $('#none').hidden = false; draw(); $('#status').textContent = 'Ready.'; });
$('#approve').addEventListener('click', () => decide?.(true));
$('#reject').addEventListener('click', () => decide?.(false));
draw();
