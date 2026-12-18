'use strict';
// Four simulated AI applications. Results are preset, and nothing is uploaded or recorded.
const ns = 'http://www.w3.org/2000/svg';
function draw(tag, attrs, ...children) {
  const node = document.createElementNS(ns, tag);
  Object.entries(attrs).forEach(([key, value]) => node.setAttribute(key, value));
  node.append(...children);
  return node;
}
function photo(name, alt) {
  return el('img', {src: 'images/' + name + '.webp', alt});
}
// Hand-placed landmarks in a 333 × 500 reference frame for each stock photo.
const landmarks = {
  portrait: [
    [[109,151],[120,143],[133,139],[148,137],[164,140],[180,145],[196,154]],
    [[100,181],[111,180],[132,185],[146,187],[160,183],[182,175],[201,181]],
    [[98,198],[108,197],[134,196],[146,198],[159,194],[190,192],[208,195]],
    [[99,214],[119,207],[136,211],[147,207],[159,209],[178,204],[211,212]],
    [[100,232],[118,226],[134,224],[147,228],[161,223],[182,222],[208,231]],
    [[105,252],[119,242],[136,239],[148,238],[164,237],[181,238],[202,250]],
    [[115,267],[127,253],[138,256],[149,257],[165,254],[177,249],[191,266]],
    [[126,277],[134,282],[142,286],[152,288],[162,286],[173,281],[183,274]]
  ],
  alternate: [
    [[109,150],[125,140],[142,134],[162,130],[183,128],[204,127],[221,139]],
    [[101,176],[121,172],[146,176],[162,180],[180,174],[204,171],[226,176]],
    [[99,193],[113,191],[146,190],[162,192],[179,190],[211,191],[230,193]],
    [[100,213],[130,204],[149,209],[162,208],[177,210],[196,205],[228,215]],
    [[104,235],[125,229],[145,229],[162,236],[180,229],[202,230],[221,237]],
    [[110,254],[122,249],[144,253],[162,254],[181,253],[201,249],[214,257]],
    [[120,274],[135,263],[149,265],[162,267],[177,265],[191,262],[204,274]],
    [[131,286],[142,292],[152,296],[162,298],[174,296],[185,292],[195,285]]
  ]
};
function faceMesh(name) {
  const grid = landmarks[name];
  const dots = [];
  const lines = [];
  grid.forEach((row, y) => row.forEach(([cx, cy], x) => {
    const style = '--delay:' + (y * 175 + x * 30) + 'ms';
    const above = grid[y - 1];
    const diagonal = x < 3 ? x + 1 : x - 1;
    const neighbors = [row[x - 1], above?.[x]];
    if (x !== 3) neighbors.push(above?.[diagonal]);
    for (const point of neighbors) {
      if (point) lines.push(draw('path', {d: 'M' + point.join(',') + 'L' + cx + ',' + cy, pathLength: 1, style}));
    }
    dots.push(draw('circle', {cx, cy, r: 1.55, style}));
  }));
  return draw('svg', {class: 'mesh', viewBox: '0 0 333 500', preserveAspectRatio: 'xMidYMid slice', 'aria-hidden': 'true'},
    ...lines, ...dots);
}
function portrait(name, caption) {
  return el('figure', {}, photo(name, caption), faceMesh(name), el('figcaption', {}, caption));
}

const apps = {
  'Face match': {
    icon: 'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M9 10h.01M15 10h.01M9 15q3 2 6 0',
    intro: 'Compare a sample ID portrait with a second photo.',
    run: 'Run face match',
    note: 'Stock portraits only. The sample ID uses a cropped photo.',
    samples: ['Same person', 'Different person'],
    stage: i => el('div', {class: 'portraits'},
      portrait('portrait', 'Sample ID'), portrait(i ? 'alternate' : 'portrait', 'Photo')),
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
    note: 'AI-generated skin samples. This demo cannot diagnose a medical condition.',
    samples: ['Ring-shaped rash', 'Pale patches'],
    stage: i => i ? photo('skin-b', 'Cluster of pale patches on a brown forearm') : photo('skin-a', 'Red ring-shaped rash with a lighter centre on a forearm'),
    boxes: i => i ? [[20, 25, 49, 53, 'Pale patches', '#ffd166']] : [[22, 16, 50, 66, 'Red ring', '#ffd166']],
    result: i => [el('h2', {}, 'Visible features'), el('p', {class: 'verdict warn'}, i ? 'Several patches lighter than the surrounding skin' : 'Red ring with a lighter centre'),
      rows([['Areas marked', '1'], ['Pattern', i ? 'Clustered' : 'Circular']]),
      el('p', {class: 'muted'}, 'This sample highlights colour and shape only. A clinician can assess the cause.')]
  },
  'Object detection': {
    icon: 'M3 7V3h4M17 3h4v4M21 17v4h-4M7 21H3v-4M8 8h8v8H8z',
    intro: 'Find and count the objects in a picture.',
    run: 'Detect objects',
    note: 'The boxes highlight selected objects in each photo.',
    samples: ['Desk', 'Car'],
    stage: i => i ? photo('car', 'Blue car parked outdoors') : photo('desk', 'Desk with a laptop, tablet, headphones and cup'),
    boxes: i => i ? [[4, 9, 92, 82, 'Car 98%', '#ffd166']]
      : [[36, 19, 26, 46, 'Laptop 99%', '#8dffb0'], [74, 76, 11, 20, 'Cup 96%', '#ffd166'],
         [1, 49, 21, 25, 'Tablet 94%', '#8fd0ff'], [0, 72, 13, 20, 'Headphones 92%', '#ff9fc3']],
    result: i => {
      const found = apps['Object detection'].boxes(i);
      return [el('h2', {}, 'Objects found'), el('p', {class: 'big good'}, String(found.length)), rows(found.map(box => box[4].split(' ')))];
    }
  },
  'SpeechSync AI': {
    icon: 'M12 3a3 3 0 013 3v6a3 3 0 01-6 0V6a3 3 0 013-3zM5 11a7 7 0 0014 0M12 18v3',
    intro: 'From conversations to actionable insights.',
    run: 'Analyse conversation',
    note: 'Simulated meeting and insights. No audio is played or recorded.',
    file: 'Product_Discovery_Meeting.mp3',
    stage: speechStage,
    result: meetingResults
  }
};
const transcript = 'We need to redesign the customer dashboard and add online payments. Rahul, please handle the payment integration. Let’s finish testing before Friday so we can show the updated dashboard to the client.';
function speechStage() {
  const icon = d => draw('svg', {viewBox:'0 0 24 24', 'aria-hidden':'true'}, draw('path',{d}));
  const step = (image, label) => el('div',{class:'step'}, el('span',{},image),label);
  const wave = el('div',{class:'signal','aria-hidden':'true'});
  for (let i = 0; i < 15; i++) {
    const bar = el('i',{});
    bar.style.height = 15 + 70 * Math.abs(Math.sin(i * .54)) + '%';
    bar.style.animationDelay = -i * .08 + 's';
    wave.append(bar);
  }
  return el('div',{class:'speech'},
    el('div',{class:'flow'},
      step(icon(apps['SpeechSync AI'].icon),'Voice'), wave,
      step('AI','Processing'), el('div',{class:'stream'}),
      step(icon('M4 6h16M4 12h16M4 18h10'),'Text')),
    el('strong',{class:'phase',role:'status'},'Ready to analyse'));
}
function analyseMeeting(token) {
  const phase = $('.phase');
  const output = el('p',{class:'typed','aria-live':'off'});
  $('#result').replaceChildren(el('h2',{},'Transcript'),output);
  phase.textContent = 'Transcribing…';
  const words = transcript.split(' ');
  function type(n) {
    if (token !== run) return;
    output.textContent = words.slice(0,n).join(' ');
    if (n < words.length) setTimeout(() => type(n + 1), 100);
    else {
      phase.textContent = 'Analysing conversation…';
      $('.speech').classList.add('analysing');
    }
  }
  type(still.matches ? words.length : 1);
  return still.matches ? 0 : words.length * 100 + 1200;
}
function meetingResults() {
  $('.phase').textContent = '✓ Insights ready';
  $('.speech').classList.add('complete');
  const tabs = el('div',{class:'insights', role:'tablist','aria-label':'Meeting insights'});
  const panel = el('div',{id:'insight-panel',role:'tabpanel',tabIndex:0});
  const views = [
    ['Transcript',el('p',{},transcript)],
    ['AI Summary',el('div',{class:'summary'},
      el('p',{},'The team plans to redesign the dashboard and add online payments for a client demo. Rahul will handle payments. Testing needs to finish before Friday.'),
      rows([['Key topics','Dashboard redesign, Payment integration'],['Sentiment','Neutral'],['Language detected','English']]))]
  ];
  function select(i) {
    Array.from(tabs.children).forEach((tab,j) => {
      tab.setAttribute('aria-selected',String(i === j));
      tab.tabIndex = i === j ? 0 : -1;
    });
    panel.setAttribute('aria-labelledby',tabs.children[i].id);
    panel.replaceChildren(views[i][1]);
  }
  views.forEach(([name],i) => {
    tabs.append(el('button',{type:'button',role:'tab',id:'insight-'+i,'aria-controls':panel.id,
      onclick:() => select(i), onkeydown:e => {
        const count = views.length;
        const next = {ArrowRight:(i+1)%count,ArrowLeft:(i+count-1)%count,Home:0,End:count-1}[e.key];
        if (next === undefined) return;
        e.preventDefault();
        select(next);
        tabs.children[next].focus();
      }},name));
  });
  select(0);
  return [tabs,panel];
}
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
  $('#stage').replaceChildren(app.stage(sample), ...(app.file ? [] : [el('span', {class: 'scan'})]));
  $('#result').replaceChildren(el('h2', {}, 'Result'), el('p', {class: 'muted'}, 'Press “' + app.run + '” to see it work.'));
  $('#run').disabled = false;
  $('#run').textContent = app.run;
  $('#samples').setAttribute('aria-label',app.file ? 'Sample meeting' : 'Choose a sample');
  if (app.file) {
    $('#samples').replaceChildren(el('strong',{class:'meeting-file'},app.file));
    $('#result').replaceChildren(el('h2',{},'Meeting insights'),el('p',{class:'muted'},'Analyse the meeting to see the transcript and AI summary.'));
  } else $('#samples').replaceChildren(...app.samples.map((name, i) => el('button', {type: 'button', 'aria-pressed': String(i === sample), onclick: () => { sample = i; reset(); }}, name)));
}
function start() {
  const app = apps[current];
  reset();
  const token = run;

  $('#stage').classList.add('busy');
  $('#run').disabled = true;
  $('#result').replaceChildren(el('h2', {}, 'Result'), el('p', {class: 'muted'}, 'Working…'));
  const delay = app.file ? analyseMeeting(token) : still.matches ? 0 : 1500;
  setTimeout(() => {
    if (token !== run) return;
    $('#stage').classList.remove('busy');
    if (current === 'Face match') {
      const stage = $('#stage');
      stage.classList.add('show-mesh');
      setTimeout(() => {
        if (token === run) stage.classList.remove('show-mesh');
      }, 2500);
    }
    (app.boxes ? app.boxes(sample) : []).forEach(([x, y, width, height, text, tone], n) => {
      // Near the right edge the label hangs leftwards, so it is not cut off.
      const box = el('div', {class: x + width > 80 ? 'box right' : 'box'}, el('span', {}, text));
      Object.assign(box.style, {left: x + '%', top: y + '%', width: width + '%', height: height + '%', animationDelay: n * .18 + 's'});
      box.style.setProperty('--tone', tone);
      $('#stage').append(box);
    });
    $('#result').replaceChildren(...app.result(sample, token));
    $('#run').disabled = false;
    $('#run').textContent = 'Run again';
    if (matchMedia('(max-width: 560px)').matches) $('#result').scrollIntoView({block: 'nearest', behavior: still.matches ? 'auto' : 'smooth'});
  }, delay);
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
open(location.hash === '#speechsync' ? 'SpeechSync AI' : current);
