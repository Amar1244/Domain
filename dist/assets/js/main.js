const find = selector => document.querySelector(selector);

// Where project briefs go. Leave a value empty to hide that option.
// whatsapp: country code and number, digits only.
const contact = {email: '', whatsapp: ''};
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

// Dotted globe: turns slowly while on screen, and swings to face the chosen service.
const globe = find('.globe');
const canvas = find('.globe canvas');
const context = canvas.getContext('2d');
const still = matchMedia('(prefers-reduced-motion: reduce)');
let angle = .35;
let boost = 0;
let frame = 0;
let seen = false;
let globePaused = false;
function draw() {
  const size = canvas.clientWidth;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (canvas.width !== Math.round(size * dpr)) canvas.width = canvas.height = Math.round(size * dpr);
  context.setTransform(dpr, 0, 0, dpr, 0, 0);
  context.clearRect(0, 0, size, size);
  const radius = size * .37;
  // A small globe needs fewer dots. Dots of similar colour and depth are filled together,
  // which costs far less than filling them one at a time.
  const rings = size < 420 ? 24 : 30;
  const groups = new Map();
  for (let ring = 1; ring < rings; ring++) {
    const latitude = Math.PI * ring / rings;
    const count = Math.round(rings * 3.2 * Math.sin(latitude));
    for (let point = 0; point < count; point++) {
      const longitude = point / count * Math.PI * 2 + angle + ring * .07;
      const depth = Math.sin(latitude) * Math.cos(longitude);
      const x = Math.sin(latitude) * Math.sin(longitude);
      const y = Math.cos(latitude);
      const shade = Math.round((depth + 1) * 4);
      const key = (ring % 3 ? 0 : 9) + shade;
      let path = groups.get(key);
      if (!path) groups.set(key, path = new Path2D());
      const px = size / 2 + radius * (x * .95 - y * .31);
      const py = size / 2 + radius * (x * .31 + y * .95);
      const dot = .8 + shade / 4 * .55;
      path.moveTo(px + dot, py);
      path.arc(px, py, dot, 0, Math.PI * 2);
    }
  }
  groups.forEach((path, key) => {
    context.fillStyle = key < 9 ? '#f4f2f0' : '#ffad86';
    context.globalAlpha = .1 + key % 9 / 4 * .34;
    context.fill(path);
  });
}
// Redrawn about 30 times a second; the turn is slow enough that more is not visible.
let drawn = 0;
function spin(now) {
  frame = seen && !still.matches && !globePaused ? requestAnimationFrame(spin) : 0;
  if (now - drawn < 30) return;
  drawn = now;
  angle += .0044 + boost * 2;
  boost *= .865;
  draw();
}
function start() { if (!frame && !globePaused) frame = requestAnimationFrame(spin); }
new IntersectionObserver(entries => { const entry = entries.at(-1); seen = entry.isIntersecting; if (seen) start(); }).observe(globe);
new ResizeObserver(draw).observe(globe);

// Pause buttons for the motion that otherwise never stops. Not needed when motion is reduced.
function pauseButton(selector, name, change) {
  const button = find(selector);
  let paused = false;
  button.hidden = still.matches;
  button.addEventListener('click', () => {
    paused = !paused;
    button.textContent = (paused ? 'Play ' : 'Pause ') + name;
    change(paused);
  });
}
pauseButton('#globe-toggle', 'globe', paused => {
  globePaused = paused;
  if (paused) { cancelAnimationFrame(frame); frame = 0; boost = 0; } else start();
});
pauseButton('#deck-toggle', 'cards', paused => find('.deck').classList.toggle('paused', paused));

const capabilities = [...document.querySelectorAll('[data-cap]')];
const orbits = [...document.querySelectorAll('.orbit')];
capabilities.forEach((button, index) => button.addEventListener('click', () => {
  capabilities.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
  orbits.forEach((orbit, i) => orbit.classList.toggle('lit', i === index));
  find('#cap-title').textContent = button.dataset.cap;
  const image = find('#cap-image');
  image.srcset = [480, 960].map(width => button.dataset.image.replace('.webp', '-' + width + '.webp') + ' ' + width + 'w').join(', ');
  image.src = button.dataset.image.replace('.webp', '-960.webp');
  image.alt = button.dataset.alt;
  find('#cap-info').textContent = button.dataset.info;
  if (!still.matches) { boost = .09; start(); }
}));
document.querySelectorAll('[data-pick]').forEach(link => link.addEventListener('click', () => capabilities[link.dataset.pick].click()));
find('#scope').addEventListener('click', () => { find('#service').value = find('#cap-title').textContent; });
// Offer only the ways of sending that have contact details. Unused buttons are removed,
// not hidden, so pressing Enter in a field never picks one of them.
const ways = [];
['whatsapp', 'email'].forEach(way => {
  if (!contact[way]) { find('.send [value=' + way + ']').remove(); return; }
  const link = document.createElement('a');
  link.href = way === 'email' ? 'mailto:' + contact.email : 'https://wa.me/' + contact.whatsapp;
  link.textContent = way === 'email' ? contact.email : 'WhatsApp +' + contact.whatsapp;
  ways.push(link);
});
if (ways.length) {
  const line = find('#contact-line');
  line.append('Reach us directly: ', ...ways.flatMap((link, i) => i ? [' or ', link] : [link]));
  line.hidden = false;
  line.previousElementSibling.textContent = 'Describe the job in a short brief and send it to us.';
}
find('form').addEventListener('submit', event => {
  event.preventDefault();
  const data = new FormData(event.currentTarget);
  const content = ['HiNexus project brief', '', data.get('name'), data.get('email'), data.get('service'), '', data.get('idea')].join('\n');
  const way = event.submitter ? event.submitter.value : 'download';
  if (way === 'whatsapp') {
    open('https://wa.me/' + contact.whatsapp + '?text=' + encodeURIComponent(content), '_blank', 'noopener');
    find('#saved').textContent = 'Press send in WhatsApp to deliver your brief.';
  } else if (way === 'email') {
    location.href = 'mailto:' + contact.email + '?subject=' + encodeURIComponent('Project brief') + '&body=' + encodeURIComponent(content);
    find('#saved').textContent = 'Press send in your email app to deliver your brief. If it did not open, use the address shown on this page.';
  } else {
    const url = URL.createObjectURL(new Blob([content], {type:'text/plain;charset=utf-8'}));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'hinexus-project-brief.txt';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    const to = [contact.email, contact.whatsapp && 'WhatsApp +' + contact.whatsapp].filter(Boolean).join(' or ');
    find('#saved').textContent = 'Saved as ' + link.download + ' in your downloads. It has not been sent to us' + (to ? '; attach it to a message to ' + to + '.' : '.');
  }
});

// A service page can link here with its service already chosen.
const wanted = new URLSearchParams(location.search).get('service');
if ([...find('#service').options].some(option => option.value === wanted)) find('#service').value = wanted;

// Floating bar: frosted once the page moves, with the current section underlined.
const bar = find('.bar');
const menu = [...bar.querySelectorAll('nav a')];
function onScroll() {
  bar.classList.toggle('scrolled', scrollY > 24);
  let current = menu[0];
  let best = -Infinity;
  menu.slice(1).forEach(link => {
    const top = document.querySelector(link.hash).getBoundingClientRect().top - innerHeight * .4;
    if (top <= 0 && top > best) { best = top; current = link; }
  });
  menu.forEach(link => link === current ? link.setAttribute('aria-current', 'true') : link.removeAttribute('aria-current'));
}
addEventListener('scroll', onScroll, {passive: true});
onScroll();

// Sample screens on a curve: front-facing in the middle, turning away and dipping at the edges.
const reel = find('.reel');
const cards = [...reel.querySelectorAll('li')];
let travel = 0;
let last = 0;
let loop = 0;
let onScreen = false;
let hovering = false;
function place() {
  const width = reel.clientWidth;
  const card = cards[0].offsetWidth;
  const radius = Math.max(width * .64, 300);
  const step = (card + 14) / radius;
  const total = step * cards.length;
  cards.forEach((item, i) => {
    const angle = ((i * step - travel) % total + total * 1.5) % total - total / 2;
    const away = 1 - Math.cos(angle);
    item.style.transform = `translate3d(${radius * Math.sin(angle)}px, ${away * 90}px, ${-away * radius * .45}px) rotateY(${angle * 52}deg)`;
    item.style.visibility = Math.abs(angle) < 1.35 ? '' : 'hidden';
  });
}
function glide(now) {
  const moving = onScreen && !hovering && !reel.classList.contains('paused');
  if (moving && last) travel += Math.min(now - last, 50) * .00007;
  last = now;
  place();
  loop = moving ? requestAnimationFrame(glide) : 0;
}
function run() { if (!still.matches && !loop) { last = 0; loop = requestAnimationFrame(glide); } }
if (!still.matches) {
  reel.classList.add('arc');
  place();
  addEventListener('resize', place);
  new IntersectionObserver(entries => { const entry = entries.at(-1); onScreen = entry.isIntersecting; run(); }).observe(reel);
  const area = find('.reel-window');
  area.addEventListener('pointerenter', event => { hovering = event.pointerType === 'mouse'; });
  area.addEventListener('pointerleave', () => { hovering = false; run(); });
}
find('#reel-toggle').addEventListener('click', event => {
  const paused = reel.classList.toggle('paused');
  event.currentTarget.setAttribute('aria-pressed', String(paused));
  event.currentTarget.textContent = paused ? 'Play' : 'Pause';
  if (!paused) run();
});

// Problem cards rise in as they arrive. Only cards still below the screen are hidden first.
if (!still.matches) {
  const arrive = new IntersectionObserver(entries => entries.forEach(entry => {
    if (entry.isIntersecting) { entry.target.classList.remove('js-wait'); arrive.unobserve(entry.target); }
  }), {threshold: .2});
  document.querySelectorAll('.problems article').forEach(card => {
    if (card.getBoundingClientRect().top > innerHeight) { card.classList.add('js-wait'); arrive.observe(card); }
  });
}

// Floating sample websites: one in front. They take turns until the visitor chooses.
const sites = [...document.querySelectorAll('.site')];
const stage = find('.stage');
const galleryToggle = find('#gallery-toggle');
let front = sites.findIndex(site => site.getAttribute('aria-pressed') === 'true');
let timer = 0;
let stageSeen = false;
let auto = !still.matches;
let changed = 0;
let intent = 0;
let aimed = null;
let held = false;
function bringForward(index) {
  front = index;
  changed = performance.now();
  sites.forEach((site, i) => site.setAttribute('aria-pressed', String(i === index)));
  find('#style-name').textContent = sites[index].dataset.style.replace(/^./, c => c.toUpperCase()) + ' sample';
}
function turns() {
  clearInterval(timer);
  if (auto && stageSeen && !held) timer = setInterval(() => bringForward((front + 1) % sites.length), 3200);
  galleryToggle.textContent = auto ? 'Pause' : 'Play';
  galleryToggle.setAttribute('aria-pressed', String(!auto));
}
function choose(index) {
  auto = false;
  turns();
  find('#style-name').setAttribute('aria-live', 'polite');
  bringForward(index);
}
sites.forEach((site, index) => {
  site.addEventListener('click', () => choose(index));
  // Wait for a real, settled mouse movement so screens sliding past the pointer do not trigger each other.
  site.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || aimed === site || index === front || performance.now() - changed < 800) return;
    clearTimeout(intent);
    aimed = site;
    intent = setTimeout(() => choose(index), 180);
  });
  site.addEventListener('pointerleave', () => { if (aimed === site) { clearTimeout(intent); aimed = null; } });
});
// Keyboard focus on a sample, or on the button that picks it, holds the rotation until focus moves on.
[...sites, find('#want-style')].forEach(item => {
  item.addEventListener('focus', () => { if (item.matches(':focus-visible')) { held = true; turns(); } });
  item.addEventListener('blur', () => { if (held) { held = false; turns(); } });
});
galleryToggle.hidden = still.matches;
galleryToggle.addEventListener('click', () => { auto = !auto; turns(); });
new IntersectionObserver(entries => { const entry = entries.at(-1); stageSeen = entry.isIntersecting; turns(); }, {threshold: .35}).observe(stage);
find('#want-style').addEventListener('click', () => {
  auto = false;
  turns();
  find('#service').value = 'Website development';
  const idea = find('[name=idea]');
  const note = 'I like the ' + sites[front].dataset.style + ' sample style.';
  const rest = idea.value.replace(/^I like the \w+ sample style\.\s*/, '');
  idea.value = rest ? note + '\n' + rest : note;
});
