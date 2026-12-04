'use strict';
// Services section: four sample products, each in its own frame under demos/.
(() => {
const preview = document.querySelector('#demo-stage');
const tabs = [...document.querySelectorAll('[data-demo]')];
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');

// The pieces that fly in are real parts of each demo. at: where that part sits on its screen,
// as a fraction of the width and height.
const photo = name => 'demos/terra/assets/' + name + '.webp';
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
    {kind: 'bar', title: 'Green Park Residency', tone: '#2563eb', at: [.22, .07]},
    {kind: 'tile', title: '5', note: 'Open', tone: '#1d4ed8', at: [.33, .3]},
    {kind: 'tile', title: '2', note: 'Urgent', tone: '#b91c1c', at: [.7, .3]},
    {kind: 'card', title: 'Flat A-102 · ₹2,500', note: 'Payment to approve', tone: '#b45309', at: [.55, .46]},
    {kind: 'card', title: 'Plumbing · Flat A-102', note: 'Open · Urgent', tone: '#b91c1c', at: [.45, .66]},
    {kind: 'card', title: 'Lift · A wing', note: 'Open · Urgent', tone: '#b91c1c', at: [.7, .8]}
  ],
  'build-bot': [
    {kind: 'bar', title: 'AI Lab', tone: '#6d4aff', at: [.14, .07]},
    {kind: 'button', title: 'Face match', tone: '#6d4aff', at: [.16, .17]},
    {kind: 'button', title: 'Object detection', tone: '#6d4aff', at: [.62, .17]},
    {kind: 'card', title: 'Sample ID', note: 'Face found', tone: '#6d4aff', at: [.27, .55]},
    {kind: 'card', title: 'Photo', note: 'Ready to compare', tone: '#17635a', at: [.55, .55]},
    {kind: 'card', title: 'Result', note: 'Waiting to run', tone: '#8a5200', at: [.82, .55]}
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
  const screen = build.querySelector('iframe');
  if (motionPreference.matches) return;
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

// On phones a swipe over a frame scrolls the demo and traps the visitor there. So the demo
// starts covered, letting swipes move the page, until they choose to try it.
function guard(screen) {
  const cover = document.createElement('div');
  cover.className = 'demo-cover';
  const start = document.createElement('button');
  start.type = 'button';
  start.textContent = 'Tap to try this demo';
  cover.append(start);
  const done = document.createElement('button');
  done.type = 'button';
  done.className = 'demo-done';
  done.textContent = 'Done';
  done.setAttribute('aria-label', 'Done with the demo, scroll the page again');
  done.hidden = true;
  const lock = locked => { cover.hidden = !locked; done.hidden = locked; };
  start.addEventListener('click', () => {
    lock(false);
    // Line the demo up under the navbar, so its Done button stays in reach.
    screen.scrollIntoView({block: 'start', behavior: motionPreference.matches ? 'auto' : 'smooth'});
  });
  done.addEventListener('click', () => lock(true));
  screen.querySelector('.demo-bar').append(done);
  screen.append(cover);
  // Cover it again once it has been scrolled away.
  new IntersectionObserver(entries => { if (!entries.at(-1).isIntersecting) lock(true); }).observe(screen);
}

// A demo is fetched only when it is about to be seen.
function load(screen) {
  const frame = screen.querySelector('iframe');
  if (frame.src) return;
  const wait = document.createElement('p');
  wait.className = 'demo-loading';
  wait.setAttribute('role', 'status');
  const link = document.createElement('a');
  link.href = frame.dataset.src;
  link.target = '_blank';
  link.rel = 'noopener';
  link.textContent = 'Open it in a new tab';
  wait.append('Loading demo…', link);
  screen.append(wait);
  frame.addEventListener('load', () => {
    wait.hidden = true;
    if (matchMedia('(pointer: coarse) and (max-width: 800px)').matches) guard(screen);
  }, {once: true});
  frame.src = frame.dataset.src;
}

tabs.forEach(tab => tab.addEventListener('click', () => {
  tabs.forEach(item => { document.getElementById(item.dataset.demo).hidden = item !== tab; });
  load(document.getElementById(tab.dataset.demo));
  // These two demos speak for themselves; the small picture would not match them.
  document.querySelector('.cap-preview').hidden = ['build-app', 'build-bot'].includes(tab.dataset.demo);
  animateBuild(document.getElementById(tab.dataset.demo));
}));

// The open demo and the photos for the pieces wait until the section is near, so they do not slow the first load.
const near = new IntersectionObserver(entries => {
  if (!entries.some(entry => entry.isIntersecting)) return;
  load(preview.querySelector('.demo-screen:not([hidden])'));
  ['hero', 'mug', 'watch', 'bag'].forEach(name => { new Image().src = photo(name); });
  near.disconnect();
}, {rootMargin: '150px'});
near.observe(preview);
const firstView = new IntersectionObserver(entries => {
  if (!entries.some(entry => entry.isIntersecting)) return;
  animateBuild(preview.querySelector('.demo-screen:not([hidden])'));
  firstView.disconnect();
}, {threshold: .35});
firstView.observe(preview);
})();
