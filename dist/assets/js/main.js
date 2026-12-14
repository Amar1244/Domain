const find = selector => document.querySelector(selector);

// Where project briefs go. Leave a value empty to hide that option.
// whatsapp: country code and number, digits only.
const contact = {email: '', whatsapp: '917039190879'};
const still = matchMedia('(prefers-reduced-motion: reduce)');

const capabilities = [...document.querySelectorAll('[data-cap]')];
capabilities.forEach((button, index) => button.addEventListener('click', () => {
  capabilities.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
  find('#cap-title').textContent = button.dataset.cap;
  const image = find('#cap-image');
  image.srcset = [480, 960].map(width => button.dataset.image.replace('.webp', '-' + width + '.webp') + ' ' + width + 'w').join(', ');
  image.src = button.dataset.image.replace('.webp', '-960.webp');
  image.alt = button.dataset.alt;
  find('#cap-info').textContent = button.dataset.info;
}));
document.querySelectorAll('[data-pick]').forEach(link => link.addEventListener('click', () => capabilities[link.dataset.pick].click()));
find('#scope').addEventListener('click', () => { find('#service').value = find('#cap-title').textContent; });
// Show direct contact links for whichever details are filled in above.
const ways = [];
// The phone number from above also gets a Call link.
if (contact.whatsapp) {
  const call = document.createElement('a');
  call.href = 'tel:+' + contact.whatsapp;
  call.textContent = 'Call +' + contact.whatsapp.replace(/^91(\d{5})(\d{5})$/, '91 $1 $2');
  ways.push(call);
}
['whatsapp', 'email'].forEach(way => {
  if (!contact[way]) return;
  const link = document.createElement('a');
  link.href = way === 'email' ? 'mailto:' + contact.email : 'https://wa.me/' + contact.whatsapp + '?text=' + encodeURIComponent("Hi HiNexus, I'd like to discuss a project.");
  link.textContent = way === 'email' ? contact.email : 'WhatsApp +' + contact.whatsapp.replace(/^91(\d{5})(\d{5})$/, '91 $1 $2');
  ways.push(link);
});
if (ways.length) {
  const line = find('#contact-line');
  line.append('Reach us directly: ', ...ways.flatMap((link, i) => i ? [' or ', link] : [link]));
  line.hidden = false;
}
// The phone box takes digits only, with an optional + at the start.
find('[name=phone]').addEventListener('input', event => {
  const box = event.target;
  const clean = (box.value.trim().startsWith('+') ? '+' : '') + box.value.replace(/\D/g, '');
  if (box.value !== clean) box.value = clean;
});
// The server rejects a message that is only spaces, so say so before sending.
find('[name=idea]').addEventListener('input', event => {
  const box = event.target;
  box.setCustomValidity(box.value && !box.value.trim() ? 'Please enter your message.' : '');
});
// Enquiries are saved by worker/index.js. If that fails, the visitor keeps a copy as a file.
find('form').addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector('[type=submit]');
  const saved = find('#saved');
  const data = Object.fromEntries(new FormData(form));
  button.disabled = true;
  saved.textContent = 'Sending…';
  try {
    const response = await fetch('/api/enquiry', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(data), signal: AbortSignal.timeout(15000)});
    const result = response.ok && await response.json();
    if (!result || !result.ok) throw new Error('not saved');
    form.reset();
    saved.textContent = 'Thank you. We have received your enquiry.';
    if (result.ref) {
      saved.textContent += ' Your enquiry ID is ' + result.ref + '.';
      find('#sent-id').textContent = result.ref;
      find('#sent-copy').textContent = 'Copy ID';
      find('#sent').showModal();
    }
  } catch {
    const content = ['HiNexus project brief', '', data.name, data.phone, data.email, data.service, '', data.idea].join('\n');
    const url = URL.createObjectURL(new Blob([content], {type: 'text/plain;charset=utf-8'}));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'hinexus-project-brief.txt';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    saved.textContent = 'Sorry, this did not reach us. A copy was saved as ' + link.download + ' in your downloads. Please try again later.';
  }
  button.disabled = false;
});

find('#sent-close').addEventListener('click', () => find('#sent').close());
find('#sent-copy').addEventListener('click', async event => {
  const copy = event.currentTarget;
  try {
    await navigator.clipboard.writeText(find('#sent-id').textContent);
    copy.textContent = 'Copied';
  } catch {
    copy.textContent = 'Select the ID to copy';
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
  bar.classList.toggle('light', find('.hero').getBoundingClientRect().bottom <= bar.getBoundingClientRect().bottom);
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
