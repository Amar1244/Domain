const find = selector => document.querySelector(selector);
const views = document.querySelectorAll('[data-view]');
function showView(name) {
  views.forEach(button => {
    const current = button.dataset.view === name;
    button.setAttribute('aria-pressed', String(current));
    document.getElementById(button.dataset.view).hidden = !current;
  });
}
views.forEach(button => button.addEventListener('click', () => showView(button.dataset.view)));

find('#reserve').addEventListener('click', () => {
  const time = find('#time').value;
  find('#request').textContent = 'Consultation requested for ' + time + '.';
  find('#confirm').disabled = false;
  find('#inbox-status').textContent = '';
  find('#booking-status').textContent = 'Sample request added. Open Request inbox to confirm.';
});
find('#confirm').addEventListener('click', event => {
  event.currentTarget.disabled = true;
  find('#inbox-status').textContent = 'Confirmed. A reminder would now be scheduled.';
});
document.querySelectorAll('[data-faq]').forEach(button => button.addEventListener('click', () => {
  find('#answer').textContent = button.dataset.faq;
}));

const preview = find('#service-preview');
const capabilities = [...document.querySelectorAll('[data-cap]')];
const previewLabels = {
  'build-web': 'E-commerce storefront demo',
  'build-app': 'Business software and chat assistant demo',
  'build-bot': 'AI reply assistant demo',
  'build-flow': 'AI automation workflow demo'
};

const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');

// The pieces that fly in are real parts of each demo. at: where that part sits on its screen,
// as a fraction of the width and height.
const photo = name => 'terra/assets/' + name + '.webp';
const flights = {
  'build-web': [
    {kind: 'logo', title: 'Terra.', at: [.12, .1]},
    {kind: 'hero', image: photo('hero'), title: 'Good living. Simply done.', at: [.5, .4]},
    {kind: 'button', title: 'Shop Now', tone: '#213d32', at: [.17, .62]},
    {kind: 'product', image: photo('mug'), title: 'Ceramic Mug', note: '₹650', at: [.18, .79]},
    {kind: 'product', image: photo('watch'), title: 'Chronograph', note: '₹6,950', at: [.5, .79]},
    {kind: 'product', image: photo('bag'), title: 'Chain Bag', note: '₹2,450', at: [.82, .79]}
  ],
  'build-app': [
    {kind: 'bar', title: 'Northfield Service Desk', tone: '#2f4b8f', at: [.34, .07]},
    {kind: 'tile', title: '5', note: 'Open', tone: '#8a5200', at: [.37, .29]},
    {kind: 'tile', title: '2', note: 'Overdue', tone: '#9a3f24', at: [.63, .29]},
    {kind: 'card', title: '#101 Lakeview Clinic', note: 'In progress · Asha', tone: '#8a5200', at: [.36, .48]},
    {kind: 'card', title: '#102 Bloom Salon', note: 'New · Due tomorrow', tone: '#2f4b8f', at: [.64, .62]},
    {kind: 'button', title: 'Ask the assistant', tone: '#2f4b8f', at: [.25, .18]}
  ],
  'build-bot': [
    {kind: 'bar', title: 'Reply Desk', tone: '#5a3d8c', at: [.2, .07]},
    {kind: 'card', title: 'Customer message', note: '“Can I book a haircut for Saturday?”', tone: '#5a3d8c', at: [.5, .4]},
    {kind: 'button', title: 'Analyse message', tone: '#5a3d8c', at: [.24, .62]},
    {kind: 'card', title: 'Booking request', note: 'From Priya · Saturday at 4 pm', tone: '#17635a', at: [.4, .76]},
    {kind: 'card', title: 'Draft reply', note: '“Hi Priya, thank you…”', tone: '#8a5200', at: [.62, .9]}
  ],
  'build-flow': [
    {kind: 'bar', title: 'Relay', tone: '#17635a', at: [.14, .07]},
    {kind: 'button', title: 'Run automation', tone: '#17635a', at: [.22, .48]},
    {kind: 'card', title: 'Form received', note: 'Kiran’s enquiry', tone: '#2f4b8f', at: [.73, .23]},
    {kind: 'card', title: 'AI reads and sorts it', note: 'Route: Sales', tone: '#5a3d8c', at: [.73, .39]},
    {kind: 'card', title: 'Person approves', note: 'Checks the draft', tone: '#8a5200', at: [.73, .55]},
    {kind: 'card', title: 'Send reply', note: 'Follow-up set', tone: '#1f6b3f', at: [.73, .71]}
  ]
};
['hero', 'mug', 'watch', 'bag'].forEach(name => { new Image().src = photo(name); });

function clearFlights() {
  preview.getAnimations({subtree: true}).forEach(animation => animation.cancel());
  preview.querySelectorAll('.flying').forEach(piece => piece.remove());
}

function makePiece(spec) {
  const piece = document.createElement('div');
  piece.className = 'flying flying-' + spec.kind;
  piece.setAttribute('aria-hidden', 'true');
  if (spec.tone) piece.style.setProperty('--tone', spec.tone);
  if (spec.image) {
    const image = document.createElement('img');
    image.src = spec.image;
    image.alt = '';
    piece.append(image);
  }
  const title = document.createElement('strong');
  title.textContent = spec.title;
  piece.append(title);
  if (spec.note) {
    const note = document.createElement('small');
    note.textContent = spec.note;
    piece.append(note);
  }
  return piece;
}

function animateBuild(build) {
  clearFlights();
  if (motionPreference.matches) return;
  const screen = build.querySelector('iframe');
  const stage = preview.getBoundingClientRect();
  const area = screen.getBoundingClientRect();
  const travel = 800;
  const gap = 130;
  const specs = flights[build.id];
  // Every piece waits for the last to land, so the whole screen is seen assembled.
  const total = (specs.length - 1) * gap + travel + 450;
  specs.forEach((spec, index) => {
    const piece = makePiece(spec);
    preview.append(piece);
    const x = area.left - stage.left + area.width * spec.at[0];
    const y = area.top - stage.top + area.height * spec.at[1];
    piece.style.left = x + 'px';
    piece.style.top = y + 'px';
    // Arrive from the left, right and bottom edges in turn.
    const [startX, startY] = [[-120, stage.height * .25], [stage.width + 120, stage.height * .4], [stage.width / 2, stage.height + 100]][index % 3];
    const duration = total - index * gap;
    const flight = piece.animate([
      {opacity: 0, transform: 'translate(' + (startX - x) + 'px,' + (startY - y) + 'px) rotate(' + (index % 2 ? 9 : -9) + 'deg)', easing: 'ease-out'},
            {opacity: 1, transform: 'none', offset: travel / duration},
      {opacity: 1, transform: 'none', offset: 1 - 280 / duration},
      {opacity: 0, transform: 'scale(.97)'}
    ], {duration, delay: index * gap, fill: 'both'});
    flight.onfinish = () => piece.remove();
  });
  // The finished screen appears as the pieces settle into place.
  screen.animate([{opacity: 0}, {opacity: 0, offset: 1 - 280 / total}, {opacity: 1}],
    {duration: total, fill: 'backwards'});
}

motionPreference.addEventListener('change', clearFlights);

function selectService(button) {
  const active = document.getElementById(button.dataset.build);
  capabilities.forEach(item => {
    item.setAttribute('aria-pressed', String(item === button));
    document.getElementById(item.dataset.build).hidden = item !== button;
  });
  preview.setAttribute('aria-label', previewLabels[active.id]);
  find('#cap-title').textContent = button.dataset.cap;
  const image = find('#cap-image');
  image.src = button.dataset.image;
  image.alt = button.dataset.alt;
  find('#cap-info').textContent = button.dataset.info;
  animateBuild(active);
}

capabilities.forEach(button => button.addEventListener('click', () => selectService(button)));
const onFirstView = new IntersectionObserver(entries => {
  if (entries.some(entry => entry.isIntersecting)) {
    animateBuild(preview.querySelector('.build:not([hidden])'));
    onFirstView.disconnect();
  }
});
onFirstView.observe(preview);
find('#scope').addEventListener('click', () => { find('#service').value = find('#cap-title').textContent; });
find('form').addEventListener('submit', event => {
  event.preventDefault();
  const data = new FormData(event.currentTarget);
  const content = ['HiNexus project brief', '', data.get('name'), data.get('email'), data.get('service'), '', data.get('idea')].join('\n');
  const url = URL.createObjectURL(new Blob([content], {type:'text/plain;charset=utf-8'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'hinexus-project-brief.txt';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  find('#saved').textContent = 'Your brief is ready to share.';
});
