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

// Dotted globe: turns slowly while on screen, and swings to face the chosen service.
const globe = find('.globe');
const canvas = find('.globe canvas');
const context = canvas.getContext('2d');
const still = matchMedia('(prefers-reduced-motion: reduce)');
let angle = .35;
let boost = 0;
let frame = 0;
let seen = false;
function draw() {
  const size = canvas.clientWidth;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (canvas.width !== Math.round(size * dpr)) canvas.width = canvas.height = Math.round(size * dpr);
  context.setTransform(dpr, 0, 0, dpr, 0, 0);
  context.clearRect(0, 0, size, size);
  const radius = size * .37;
  for (let ring = 1; ring < 30; ring++) {
    const latitude = Math.PI * ring / 30;
    const count = Math.round(96 * Math.sin(latitude));
    for (let point = 0; point < count; point++) {
      const longitude = point / count * Math.PI * 2 + angle + ring * .07;
      const depth = Math.sin(latitude) * Math.cos(longitude);
      const x = Math.sin(latitude) * Math.sin(longitude);
      const y = Math.cos(latitude);
      context.fillStyle = ring % 3 ? '#f4f2f0' : '#ffad86';
      context.globalAlpha = .1 + (depth + 1) * .34;
      context.beginPath();
      context.arc(size / 2 + radius * (x * .95 - y * .31), size / 2 + radius * (x * .31 + y * .95), .8 + (depth + 1) * .55, 0, Math.PI * 2);
      context.fill();
    }
  }
}
function spin() {
  angle += .0022 + boost;
  boost *= .93;
  draw();
  frame = seen && !still.matches ? requestAnimationFrame(spin) : 0;
}
function start() { if (!frame) frame = requestAnimationFrame(spin); }
new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; if (seen) start(); }).observe(globe);
new ResizeObserver(draw).observe(globe);

const capabilities = [...document.querySelectorAll('[data-cap]')];
const orbits = [...document.querySelectorAll('.orbit')];
capabilities.forEach((button, index) => button.addEventListener('click', () => {
  capabilities.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
  orbits.forEach((orbit, i) => orbit.classList.toggle('lit', i === index));
  find('#cap-title').textContent = button.dataset.cap;
  const image = find('#cap-image');
  image.src = button.dataset.image;
  image.alt = button.dataset.alt;
  find('#cap-info').textContent = button.dataset.info;
  if (!still.matches) { boost = .09; start(); }
}));
document.querySelectorAll('[data-pick]').forEach(link => link.addEventListener('click', () => capabilities[link.dataset.pick].click()));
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
  new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; run(); }).observe(reel);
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
