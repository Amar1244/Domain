'use strict';
// Four simulated AI applications. Pictures are drawings, results are preset, and nothing is uploaded or recorded.
const ns = 'http://www.w3.org/2000/svg';
function draw(tag, attrs, ...children) {
  const node = document.createElementNS(ns, tag);
  Object.entries(attrs).forEach(([key, value]) => node.setAttribute(key, value));
  node.append(...children);
  return node;
}
const rect = (x, y, width, height, fill, rx = 0) => draw('rect', {x, y, width, height, fill, rx});
const circle = (cx, cy, r, fill) => draw('circle', {cx, cy, r, fill});
const path = (d, fill, stroke = 'none') => draw('path', {d, fill, stroke, 'stroke-width': 3, 'stroke-linecap': 'round'});
const label = (x, y, text, fill = '#14121f', size = 11) => {
  const node = draw('text', {x, y, fill, 'font-size': size, 'font-weight': 700});
  node.textContent = text;
  return node;
};
const scene = (title, ...parts) => draw('svg', {viewBox: '0 0 320 200', role: 'img', 'aria-label': title}, ...parts);

// A drawn face. look changes the hair and clothes, so two people differ.
function face(x, y, look) {
  const [skin, hair, shirt] = look ? ['#d7a57e', '#4a2f1d', '#2f7d6d'] : ['#e8b996', '#20202a', '#4558c9'];
  return draw('g', {transform: 'translate(' + x + ' ' + y + ')'},
    path('M-34 62q34-34 68 0z', shirt),
    circle(0, 0, 30, hair), draw('ellipse', {cx: 0, cy: 6, rx: 24, ry: 27, fill: skin}),
    path(look ? 'M-26-6q26-34 52 0v-12q-26-24-52 0z' : 'M-25-8q10-22 50-6l-4-12q-26-18-44 2z', hair),
    circle(-9, 3, 2.6, '#14121f'), circle(9, 3, 2.6, '#14121f'), path('M-9 18q9 7 18 0', 'none', '#7a4130'));
}
const apps = {
  'Face match': {
    icon: 'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M9 10h.01M15 10h.01M9 15q3 2 6 0',
    intro: 'Compare the face on an ID card with a live photo.',
    run: 'Run face match',
    note: 'Drawn faces and a made-up card. No real documents or people.',
    samples: ['Same person', 'Different person'],
    stage: i => scene('A sample ID card beside a photo',
      rect(14, 40, 140, 120, '#f4f2fb', 10), rect(14, 40, 140, 22, '#6d4aff', 10), label(24, 55, 'SAMPLE ID', '#fff'),
      face(58, 96, 0), rect(100, 82, 44, 7, '#c9c6da', 3), rect(100, 96, 36, 7, '#c9c6da', 3), rect(100, 110, 42, 7, '#c9c6da', 3),
      rect(172, 40, 134, 120, '#2b2840', 10), face(239, 96, i), label(182, 55, 'PHOTO', '#c9c6da')),
    result: i => {
      const score = i ? 31 : 96;
      return [el('h2', {}, 'Match score'), meterBlock(score, i ? 'bad' : 'good'), el('p', {class: 'verdict ' + (i ? 'bad' : 'good')}, i ? 'Not the same person' : 'Same person'),
        rows(i ? [['Face found on card', 'Yes'], ['Face found in photo', 'Yes'], ['Next step', 'Manual check']] : [['Face found on card', 'Yes'], ['Face found in photo', 'Yes'], ['Next step', 'Accept']])];
    }
  },
  'Disease analysis': {
    icon: 'M12 21s-7-4.5-7-11a4 4 0 017-2.6A4 4 0 0119 10c0 6.500-7 11-7 11zM8 12h2l1-2 2 4 1-2h2',
    intro: 'Analyse a skin image and point out areas to look at.',
    run: 'Analyse image',
    note: 'Illustration only. This is not a medical diagnosis; please see a doctor about any health concern.',
    samples: ['Sample A', 'Sample B'],
    stage: i => scene('A drawing of a patch of skin', rect(0, 0, 320, 200, '#e9b89a'),
      path('M0 46q90 22 170-4t150 6', 'none', '#dfa786'), path('M0 150q100-26 180 2t140-8', 'none', '#dfa786'),
      ...(i ? [] : [circle(176, 96, 30, '#d9806f'), circle(160, 88, 13, '#c9655a'), circle(192, 106, 11, '#c9655a'), circle(180, 82, 7, '#c25a52'), circle(166, 112, 6, '#c25a52')])),
    boxes: i => i ? [] : [[41, 28, 29, 40, 'Area of interest', '#ffd166']],
    result: i => [el('h2', {}, 'Possible finding'), el('p', {class: 'verdict ' + (i ? 'good' : 'warn')}, i ? 'No unusual area found' : 'Redness that may be irritation'),
      meterBlock(i ? 91 : 78, i ? 'good' : 'warn'), el('p', {class: 'muted'}, 'Confidence of this sample result'),
      rows(i ? [['Areas marked', '0'], ['Suggested', 'Keep watching']] : [['Areas marked', '1'], ['Suggested', 'Show a doctor']])]
  },
  'Object detection': {
    icon: 'M3 7V3h4M17 3h4v4M21 17v4h-4M7 21H3v-4M8 8h8v8H8z',
    intro: 'Find and count the objects in a picture.',
    run: 'Detect objects',
    note: 'Drawn scenes with preset boxes.',
    samples: ['Desk', 'Street'],
    stage: i => i ? scene('A drawn street with a car, a person and a tree', rect(0, 0, 320, 200, '#bfe0f5'), rect(0, 150, 320, 50, '#5b5f6b'),
      rect(40, 70, 14, 82, '#7a5234'), circle(47, 62, 34, '#3f8f52'),
      rect(106, 118, 108, 34, '#d6453d', 10), path('M126 120l16-24h40l16 24z', '#d6453d'), rect(146, 101, 32, 17, '#dff0fa', 3), circle(130, 154, 13, '#17171f'), circle(192, 154, 13, '#17171f'),
      circle(264, 86, 12, '#e8b996'), rect(252, 100, 24, 40, '#4558c9', 8), rect(254, 138, 8, 28, '#20202a'), rect(267, 138, 8, 28, '#20202a'))
    : scene('A drawn desk with a laptop, a cup, a phone and a plant', rect(0, 0, 320, 200, '#d9d6e8'), rect(0, 140, 320, 60, '#9a6b46'),
      rect(86, 62, 120, 76, '#25232f', 6), rect(92, 68, 108, 62, '#7fa8ff', 3), rect(72, 138, 148, 10, '#4b4958', 4),
      rect(236, 110, 28, 34, '#d6453d', 4), path('M264 118q16 8 0 18', 'none', '#d6453d'),
      rect(272, 122, 24, 44, '#17171f', 5), rect(275, 127, 18, 32, '#8fe3c0', 2),
      rect(30, 116, 30, 30, '#c9764a', 4), circle(45, 100, 18, '#3f8f52'), circle(33, 108, 11, '#4aa862'), circle(58, 108, 11, '#4aa862')),
    boxes: i => i ? [[3, 13, 23, 64, 'Tree 97%', '#8dffb0'], [32, 47, 36, 38, 'Car 98%', '#ffd166'], [75, 36, 14, 48, 'Person 95%', '#8fd0ff']]
      : [[22, 30, 48, 45, 'Laptop 99%', '#8dffb0'], [72, 53, 14, 20, 'Cup 96%', '#ffd166'], [83.500, 59, 10, 25, 'Phone 94%', '#8fd0ff'], [6, 40, 17, 34, 'Plant 92%', '#ff9fc3']],
    result: i => {
      const found = apps['Object detection'].boxes(i);
      return [el('h2', {}, 'Objects found'), el('p', {class: 'big good'}, String(found.length)), rows(found.map(box => box[4].split(' ')))];
    }
  },
  'Voice to text': {
    icon: 'M12 3a3 3 0 013 3v6a3 3 0 01-6 0V6a3 3 0 013-3zM5 11a7 7 0 0014 0M12 18v3',
    intro: 'Turn a spoken note into written text.',
    run: 'Transcribe',
    note: 'No sound is played or recorded. The text is preset.',
    samples: ['Site visit note', 'Customer call'],
    text: ['Visited the shop on Monday. The billing counter needs a second screen, and stock should update after every sale.',
      'Hello, I would like to book an appointment for Saturday at four in the evening. Please confirm on this number.'],
    stage: () => el('div', {class: 'wave', role: 'img', 'aria-label': 'Sound wave of a sample recording'},
      ...Array.from({length: 36}, (unused, n) => { const bar = el('i', {}); bar.style.height = 12 + Math.abs(Math.sin(n * 1.7) * 30) + '%'; bar.style.animationDelay = (n % 7) * .08 + 's'; return bar; })),
    result: (i, token) => {
      const text = apps['Voice to text'].text[i];
      const out = el('p', {class: 'typed'});
      const words = text.split(' ');
      let shown = 0;
      const type = () => {
        if (token !== run) return;
        shown = still.matches ? words.length : shown + 1;
        out.textContent = words.slice(0, shown).join(' ');
        if (shown < words.length) setTimeout(type, 90);
        else $('#stage').classList.remove('busy');
      };
      setTimeout(type, 0);
      return [el('h2', {}, 'Transcript'), out, rows([['Words', String(words.length)]])];
    }
  }
};
const still = matchMedia('(prefers-reduced-motion: reduce)');
let current = 'Face match';
let sample = 0;
let run = 0;
function rows(items) { return el('ul', {class: 'rows'}, ...items.map(([name, value]) => el('li', {}, el('span', {}, name), el('strong', {}, value)))); }
// A percentage that counts up above a bar.
function meterBlock(score, tone) {
  const number = el('p', {class: 'big'}, '0%');
  const fill = el('span', {});
  fill.style.width = score + '%';
  const start = performance.now();
  const step = now => {
    const part = still.matches ? 1 : Math.min(1, (now - start) / 700);
    number.textContent = Math.round(score * part) + '%';
    if (part < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  return el('div', {class: tone}, number, el('div', {class: 'meter'}, fill));
}
function reset() {
  run += 1;
  const app = apps[current];
  $('#stage').className = 'stage';
  $('#stage').replaceChildren(app.stage(sample), el('span', {class: 'scan'}));
  $('#result').replaceChildren(el('h2', {}, 'Result'), el('p', {class: 'muted'}, 'Press “' + app.run + '” to see it work.'));
  $('#run').disabled = false;
  $('#run').textContent = app.run;
  $('#samples').replaceChildren(...app.samples.map((name, i) => el('button', {type: 'button', 'aria-pressed': String(i === sample), onclick: () => { sample = i; reset(); }}, name)));
}
function start() {
  const app = apps[current];
  reset();
  const token = run;
  const voice = current === 'Voice to text';
  $('#stage').classList.add('busy');
  $('#run').disabled = true;
  $('#result').replaceChildren(el('h2', {}, 'Result'), el('p', {class: 'muted'}, 'Working…'));
  setTimeout(() => {
    if (token !== run) return;
    if (!voice) {
      $('#stage').classList.remove('busy');
      (app.boxes ? app.boxes(sample) : []).forEach(([x, y, width, height, text, tone], n) => {
        // Near the right edge the label hangs leftwards, so it is not cut off.
        const box = el('div', {class: x + width > 80 ? 'box right' : 'box'}, el('span', {}, text));
        Object.assign(box.style, {left: x + '%', top: y + '%', width: width + '%', height: height + '%', animationDelay: n * .18 + 's'});
        box.style.setProperty('--tone', tone);
        $('#stage').append(box);
      });
    }
    $('#result').replaceChildren(...app.result(sample, token));
    $('#run').disabled = false;
    $('#run').textContent = 'Run again';
    if (matchMedia('(max-width: 560px)').matches) $('#result').scrollIntoView({block: 'nearest', behavior: still.matches ? 'auto' : 'smooth'});
  }, still.matches ? 0 : voice ? 500 : 1500);
}
function open(name) {
  current = name;
  sample = 0;
  [...$('#tabs').children].forEach(button => button.setAttribute('aria-pressed', String(button.dataset.name === name)));
  $('#intro').textContent = apps[name].intro;
  $('#note').textContent = apps[name].note;
  reset();
}
$('#tabs').append(...Object.entries(apps).map(([name, app]) => {
  const button = el('button', {type: 'button', onclick: () => open(name)});
  button.dataset.name = name;
  button.append(draw('svg', {viewBox: '0 0 24 24', 'aria-hidden': 'true'}, draw('path', {d: app.icon})), name);
  return button;
}));
$('#run').addEventListener('click', start);
open(current);
