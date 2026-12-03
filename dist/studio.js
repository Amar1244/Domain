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

// Plot points on a sphere. Rotate only in response to interaction.
const canvas = find('.network canvas');
const context = canvas.getContext('2d');
const globe = find('.network');
let angle = .35;
let frame = 0;
function draw() {
  const {width, height} = globe.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  context.scale(dpr, dpr);
  const radius = Math.min(width, height) * .4;
  const colors = ['#bac6ff','#8697f6','#82cbec'];
  for (let ring = 1; ring < 25; ring++) {
    const latitude = Math.PI * ring / 25;
    const count = Math.round(92 * Math.sin(latitude));
    for (let point = 0; point < count; point++) {
      const longitude = point / count * Math.PI * 2 + angle + ring * .07;
      const depth = Math.sin(latitude) * Math.cos(longitude);
      const x = Math.sin(latitude) * Math.sin(longitude);
      const y = Math.cos(latitude);
      context.fillStyle = colors[ring % colors.length];
      context.globalAlpha = .18 + (depth + 1) * .36;
      context.beginPath();
      context.arc(width * .56 + radius * (x * .95 - y * .31), height * .49 + radius * (x * .31 + y * .95), 1 + depth * .45, 0, Math.PI * 2);
      context.fill();
    }
  }
  frame = 0;
}
function redraw() { if (context && !frame) frame = requestAnimationFrame(draw); }
new ResizeObserver(redraw).observe(globe);
globe.addEventListener('pointermove', event => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const rect = globe.getBoundingClientRect();
  angle = (event.clientX - rect.left) / rect.width * 2;
  redraw();
});
const capabilities = [...document.querySelectorAll('[data-cap]')];
capabilities.forEach((button,index) => button.addEventListener('click', () => {
  capabilities.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
  find('#cap-title').textContent = button.dataset.cap;
  const image = find('#cap-image');
  image.src = button.dataset.image;
  image.alt = button.dataset.alt;
  find('#cap-info').textContent = button.dataset.info;
  angle = index * .75;
  redraw();
}));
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
