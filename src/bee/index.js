import { slip } from './slip.js';
import { fan } from './fan.js';
import { score } from './score.js';
import { draw, opening, shape } from './lantern.js';
import { turn } from '../swirl/spiral/pose.js';
const $ = (id) => document.getElementById(id);
const create = (tag, txt) => {
  const el = document.createElement(tag);
  el.textContent = txt;
  return el;
};
const pressed = (id, on) => $(id).setAttribute('aria-pressed', String(on));
const clamp = (x, a, b) => Math.max(a, Math.min(x, b));
const canvas = $('lantern'), ctx = canvas.getContext('2d');
const still = matchMedia('(prefers-reduced-motion: reduce)');
const state = {
  time: 14.16,
  start: 9,
  dir: still.matches ? 0 : 1,
  speed: 1,
  zoom: 1,
  selected: null,
  whole: false,
  assignment: new Map(),
  now: 0,
};
let deals, exploring = false, model, book, scene, frame = 0, then, prev = '', sized = false;
let slipReady = false;
function resize() {
  if ($('hoop').hidden) return;
  const w = canvas.clientWidth,
    h = canvas.clientHeight,
    ratio = Math.min(2.5, devicePixelRatio || 1);
  const phone = w <= 740 && h >= 540;
  if (!sized || phone !== state.phone) state.rows = opening(phone);
  const style = getComputedStyle(document.querySelector('main'));
  const inset = (k) => parseFloat(style.getPropertyValue('--safe-' + k)) || 0;
  Object.assign(state, { phone, topInset: inset('top'), bottomInset: inset('bottom') });
  Object.assign(state, { w, h, ratio });
  sized = true;
  canvas.width = Math.round(w * ratio);
  canvas.height = Math.round(h * ratio);
  request();
}
function reset() {
  if (exploring) {
    deals.reset();
    return;
  }
  state.rows = opening(state.phone);
  state.zoom = 1;
  request();
}
function rebuild() {
  model = shape(book, state.start, state.assignment);
  $('rounds').replaceChildren();
  for (let r = state.start; r <= 20; r++) {
    const b = create('button', r);
    b.style.left = (r - state.start) / (21 - state.start) * 100 + '%';
    b.title = 'Round ' + r;
    b.onclick = () => seek(r);
    $('rounds').append(b);
  }
  pressed('whole', state.start === 1);
  pressed('finals', state.start === 9);
  $('time').min = state.start;
  $('time').max = 21;
  prev = '';
  request();
}
function animate(ms) {
  frame = 0;
  if (!book || $('hoop').hidden) return;
  if (exploring) {
    deals.paint();
    then = null;
    return;
  }
  const dt = then == null ? 0 : Math.min(100, ms - then);
  then = ms;
  if (state.dir) {
    state.now += dt;
    if (state.selected) {
      state.followElapsed += dt * state.speed;
      if (state.followElapsed >= 1400) {
        state.followElapsed = 0;
        const list = state.selected.person.turns;
        const e = list[list.indexOf(state.selected) + state.dir];
        if (e) follow(e);
        else state.dir = 0;
      }
    } else {
      const next = book.advance(state, dt);
      state.time = next.time;
      state.dir = next.dir;
    }
    if (!still.matches) {
      // Turn about the lantern's own axis, keeping the two open ends in view.
      const a = dt * .000105 * state.dir;
      const c = Math.cos(a), s = Math.sin(a);
      state.rows = state.rows.map(([x, y, z]) => [x * c + y * s, y * c - x * s, z]);
    }
  }
  state.event = book.at(state.time);
  scene = draw(ctx, model, state);
  readout();
  if (state.dir) request();
  else then = null;
}
function request() {
  if (!frame) frame = requestAnimationFrame(animate);
}
function restore() {
  if (state.assignment.size) {
    state.assignment.clear();
    rebuild();
  }
}
function follow(e) {
  if (e.round < state.start) {
    state.start = 1;
    rebuild();
  }
  state.time = e.time;
  state.selected = e;
}
function play(dir) {
  if (dir) restore();
  state.dir = dir;
  if (dir && state.selected) {
    state.whole = false;
    state.followElapsed = 0;
    const list = state.selected.person.turns;
    if (dir > 0 && state.selected === list.at(-1)) follow(list[0]);
    else if (dir < 0 && state.selected === list[0]) follow(list.at(-1));
    request();
    return;
  }
  if (dir) {
    state.whole = false;
    if (dir > 0 && state.time >= 21) state.time = state.start;
    if (dir < 0 && state.time <= state.start) state.time = 21;
  }
  request();
}
function seek(t) {
  play(0);
  state.whole = false;
  state.time = clamp(t, state.start, 21);
  if (state.assignment.size && book.at(state.time).round !== model.changed) restore();
  if (state.selected) {
    const e = book.at(state.time);
    state.selected = e.person === state.selected.person ? e : null;
  }
  request();
}
function focus(e) {
  if (exploring) navigate('');
  if (e.round < state.start || (e.person && !state.assignment.size && state.start === 9)) {
    state.start = 1;
    rebuild();
  }
  seek(e.time);
  state.selected = e.person && !state.assignment.size ? e : null;
  state.followElapsed = 0;
  request();
}
function readout() {
  const e = state.event, card = state.assignment.get(e) ?? e;
  const { dir, whole, start, time, selected } = state;
  const pct = (time - start) / (21 - start);
  $('time').value = time;
  $('time').style.setProperty('--pct', pct * 100 + '%');
  const key = [e.index, dir, whole, selected?.index, start, state.assignment.size].join('/');
  if (key === prev) return;
  prev = key;
  $('playShape').setAttribute('d', dir ? 'M9 6v12M15 6v12' : 'M8 5 19 12 8 19z');
  $('play').title = dir ? 'Pause' : 'Play';
  $('play').setAttribute('aria-label', $('play').title);
  pressed('back', dir < 0);
  pressed('still', whole);
  pressed('shuffle', state.assignment.size > 0);
  for (const o of $('rounds').children) {
    o.setAttribute('aria-pressed', String(+o.textContent === e.round));
  }
  $('time').setAttribute('aria-valuetext', 'Round ' + e.round + ' · ' + card.word);
  $('place').textContent = whole
    ? (start === 9 ? 'Rounds 9 – 20' : 'Rounds 1 – 20 · 26 written')
    : e.prompt
    ? 'Written · ' + e.prompt.type + ' · R' + e.prompt.round
    : e.cut
    ? 'Round 3 · On points'
    : 'Round ' + e.round + '   /   ' + (e.seat + 1) + ' of ' +
      (book.rounds[e.round].length - (e.round === 3 ? 1 : 0));
  const label = whole ? (start === 9 ? '129 words' : '1,390 turns') : card.word;
  $('word').textContent = label;
  $('word').style.setProperty('--letters', Math.max(8, label.length));
  $('word').title = whole ? label : card.forms ?? card.word;
  $('current').classList.toggle('following', Boolean(selected));
  $('word').disabled = whole || !e.person;
  const cut = e.person?.outcome === 'cut' && e.round === 3;
  const unusual = e.correct && e.given !== e.word;
  $('attempt').textContent = whole
    ? ''
    : e !== card
    ? 'Outcome unknown'
    : state.assignment.size
    ? 'Original pairing'
    : e.person && !e.correct
    ? (e.given ? '×  ' + e.given : '×  Spelling unrecorded')
    : cut
    ? 'Correct · below cutoff'
    : unusual
    ? 'Accepted · ' + e.given
    : e.prompt
    ? 'Item ' + e.prompt.number + ' of 26'
    : e.person && e.round === 20
    ? 'Co-champion'
    : '';
  $('attempt').className = e !== card ? 'open' : e.correct || e.prompt ? 'quiet' : '';
  $('who').textContent = whole
    ? ''
    : e.person
    ? (selected ? '×  ' : '') + e.person.name + '  ·  ' + e.number
    : '';
  $('trail').replaceChildren();
  $('guide').textContent = state.assignment.size
    ? 'Original seats · New words'
    : selected
    ? 'Following · Tap name to release'
    : 'Drag to turn · Tap a word';
  if (selected) {
    for (const t of selected.person.turns) {
      const b = create('button', t.round);
      b.title = t.word;
      b.setAttribute('aria-label', 'Round ' + t.round + ' ' + t.word);
      b.setAttribute('aria-pressed', String(t === e));
      b.onclick = () => focus(t);
      $('trail').append(b);
    }
  }
  const marker = $('trail').querySelector('[aria-pressed=true]');
  if (marker) $('trail').scrollLeft = marker.offsetLeft - $('trail').clientWidth / 2;
  $('streak').hidden = !!selected || whole || !!state.assignment.size || !e.person;
  $('streak').classList.toggle('compact', e.person?.name.length > 16);
  $('run').textContent = e.run ? e.run + ' in a row' : 'Miss';
  $('beads').replaceChildren(...Array.from({ length: Math.min(e.run, 60) }, () => create('i', '')));
  $('streak').classList.toggle('long', e.run >= 15);
  $('again').hidden = !state.assignment.size;
  $('shuffle').querySelector('span').textContent = state.assignment.size ? 'Restore' : 'Redeal';
  $('shuffle').disabled = !e.person && !state.assignment.size;
}
function step(n) {
  if (exploring) {
    deals.step(n);
    return;
  }
  const list = state.selected?.person.turns ?? book.events;
  const i = list.indexOf(state.event), e = list[clamp(i + n, 0, list.length - 1)];
  if (state.selected) focus(e);
  else {
    if (e.round < state.start) {
      state.start = 1;
      rebuild();
    }
    seek(e.time);
  }
}
function select(e) {
  if (state.assignment.size && e.round === model.changed) {
    seek(e.time);
    return;
  }
  if (state.selected === e) {
    state.selected = null;
    request();
  } else focus(e);
}
function search() {
  const plain = (x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const term = plain($('search').value.trim());
  const found = book.events.filter((e) =>
    !e.cut &&
    (!term
      ? e.round === 9
      : /^\d+$/.test(term)
      ? +term === e.number
      : plain((e.person?.name ?? '') + ' ' + (e.forms ?? e.word) + ' ' + (e.given ?? '')).includes(
        term,
      ))
  );
  const rows = found.map((e) => {
    const b = create('button', '');
    b.append(
      create('em', e.word),
      create('span', e.person ? e.person.name + ' · R' + e.round : 'Written'),
    );
    b.onclick = () => {
      $('drawer').close();
      restore();
      focus(e);
    };
    return b;
  });
  $('matches').replaceChildren(...(rows.length ? rows : [create('p', 'No match')]));
}
$('search').oninput = search;
$('find').onclick = () => {
  play(0);
  $('search').value = '';
  search();
  $('drawer').showModal();
  $('search').focus();
};
$('credit').onclick = () => {
  play(0);
  $('sources').showModal();
};
for (const d of document.querySelectorAll('dialog')) {
  d.querySelector('.close').onclick = () => d.close();
  d.onclick = (ev) => {
    const { top, bottom, left, right } = d.getBoundingClientRect();
    if (
      ev.target === d &&
      (ev.clientX < left || ev.clientX > right || ev.clientY < top || ev.clientY > bottom)
    ) d.close();
  };
}
$('word').onclick = $('who').onclick = () => select(state.event);
$('home').onclick = reset;
$('time').oninput = (e) => seek(+e.target.value);
$('play').onclick = () => play(state.dir ? 0 : 1);
$('back').onclick = () => play(state.dir < 0 ? 0 : -1);
$('next').onclick = () => step(1);
$('speed').onclick = () => {
  state.speed = ({ 1: 2, 2: 4, 4: .25, .25: .5, .5: 1 })[state.speed];
  $('speed').textContent = state.speed === .25 ? 'Slow' : state.speed + '×';
};
$('still').onclick = () => {
  restore();
  play(0);
  state.whole = !state.whole;
  state.selected = null;
  request();
};
for (const [id, start] of [['whole', 1], ['finals', 9]]) {
  $(id).onclick = () => {
    state.assignment.clear();
    state.selected = null;
    if (!state.whole) state.time = start;
    state.start = start;
    state.time = Math.max(start, state.time);
    rebuild();
    reset();
  };
}
$('shuffle').onclick = () => {
  play(0);
  state.whole = false;
  state.selected = null;
  if (state.assignment.size) state.assignment.clear();
  else {
    const names = book.rounds[state.event.round].filter((e) => e.person);
    const offset = 1 + Math.floor(Math.random() * (names.length - 1));
    names.forEach((e, i) => state.assignment.set(e, names[(i + offset) % names.length]));
  }
  rebuild();
};
$('again').onclick = () => {
  const group = book.rounds[model.changed].filter((e) => e.person);
  const seq = group.map((e) => state.assignment.get(e) ?? e);
  state.assignment.clear();
  group.forEach((e, i) => {
    const word = seq[(i + 1) % seq.length];
    if (e !== word) state.assignment.set(e, word);
  });
  rebuild();
};
function showDeals(value) {
  play(0);
  state.selected = null;
  exploring = value;
  canvas.style.mixBlendMode = value ? 'screen' : 'normal';
  pressed('deals', value);
  for (const id of ['current', 'streak', 'controls', 'find']) $(id).hidden = value;
  $('permutations').hidden = !value;
  canvas.setAttribute(
    'aria-label',
    value
      ? 'Eight fans grouped by the first word. Drag to turn or tap a deal.'
      : 'Drag to turn. Pinch or scroll to zoom. Double tap to reset. Tap a word to follow its speller.',
  );
  $('guide').textContent = value ? 'First word · Tap a fan' : 'Drag to turn · Tap a word';
  if (value) {
    deals ??= fan(canvas, book, (order) => {
      navigate('');
      state.start = 9;
      state.assignment.clear();
      const original = book.rounds[20];
      order.forEach((w, i) => {
        if (i !== w) state.assignment.set(original[i], original[w]);
      });
      rebuild();
      seek(20 + Math.max(0, order.findIndex((w, i) => w !== i)) / 8);
    });
    deals.open(state.assignment);
  } else {
    state.assignment.clear();
    rebuild();
  }
}
// The two drawings keep their own cursor. A trip to the letters should
// neither advance the clock nor undo a redeal on the hoop.
function showView() {
  if (!book) return;
  const letters = location.hash === '#slip', fanOpen = location.hash === '#deals';
  const returning = $('hoop').hidden;
  $('hoop').hidden = letters;
  $('slip').hidden = !letters;
  $('subject').textContent = letters ? 'Rounds 9–20' : 'Scripps National Spelling Bee';
  pressed('letters', letters);
  pressed('history', !letters && !fanOpen);
  const title = letters ? 'letters' : fanOpen ? 'deals' : 'history';
  document.title = $(title).textContent + ' · The Unbabelable Eight';
  then = null;
  if (letters) {
    fingers.clear();
    if (!slipReady) {
      slip(book);
      slipReady = true;
    }
  } else {
    if (returning) resize();
    if (fanOpen !== exploring) showDeals(fanOpen);
  }
}
function navigate(hash) {
  if (!book || location.hash === hash) return;
  history.pushState(null, '', location.pathname + location.search + hash);
  showView();
}
$('history').onclick = () => navigate('');
$('letters').onclick = () => navigate('#slip');
$('deals').onclick = () => navigate(exploring ? '' : '#deals');
window.addEventListener('popstate', showView);
const fingers = new Map();
let moved = false, lastTap = 0;
canvas.onpointerdown = (e) => {
  canvas.setPointerCapture(e.pointerId);
  fingers.set(e.pointerId, [e.clientX, e.clientY]);
  moved = fingers.size > 1;
};
canvas.onpointermove = (e) => {
  const f = fingers.get(e.pointerId);
  if (!f) return;
  const dx = e.clientX - f[0], dy = e.clientY - f[1];
  if (!moved && Math.hypot(dx, dy) < 4) return;
  moved = true;
  play(0);
  if (fingers.size === 1) {
    if (exploring) deals.spin(dx, dy);
    else state.rows = turn(state.rows, dy * .007, dx * .007);
  } else {
    const p = Array.from(fingers.values()).find((x) => x !== f);
    const k = Math.hypot(e.clientX - p[0], e.clientY - p[1]) /
      Math.max(1, Math.hypot(f[0] - p[0], f[1] - p[1]));
    if (exploring) deals.scale(k);
    else state.zoom = clamp(state.zoom * k, .38, 5);
  }
  fingers.set(e.pointerId, [e.clientX, e.clientY]);
  request();
};
canvas.onpointercancel = (e) => {
  fingers.delete(e.pointerId);
  moved = true;
};
canvas.onpointerup = (e) => {
  fingers.delete(e.pointerId);
  if (moved || !scene) return;
  const { clientX: x, clientY: y } = e;
  if (exploring) {
    deals.pick(x, y);
    return;
  }
  const label = scene.labels.find(({ rect: [l, t, r, b] }) =>
    x >= l - 4 && x <= r + 4 && y >= t - 5 && y <= b + 5
  );
  const near =
    scene.hit.map((p) => ({ ...p, dist: Math.hypot(x - p.x, y - p.y) })).sort((a, b) =>
      a.dist - b.dist
    )[0];
  const point = label ?? (near?.dist < 15 ? near : null);
  if (point) select(point.e);
  else if (performance.now() - lastTap < 330) reset();
  else {
    state.selected = null;
    request();
  }
  lastTap = performance.now();
};
canvas.onwheel = (e) => {
  e.preventDefault();
  if (exploring) {
    deals.scale(Math.exp(-e.deltaY * .0015));
    return;
  }
  state.zoom = clamp(state.zoom * Math.exp(-e.deltaY * .0015), .38, 5);
  request();
};
canvas.onkeydown = (e) => {
  if (e.key === ' ' && !exploring) $('play').click();
  else if (e.key === 'Home') reset();
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') step(e.key === 'ArrowLeft' ? -1 : 1);
  else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
    if (exploring) deals.spin(0, e.key === 'ArrowUp' ? 20 : -20);
    else state.rows = turn(state.rows, 0, e.key === 'ArrowUp' ? .14 : -.14);
    request();
  } else return;
  e.preventDefault();
};
document.addEventListener('visibilitychange', () => {
  then = null;
  if (!document.hidden) request();
});
window.addEventListener('resize', resize);
fetch('/bee/record.json').then((r) => r.json()).then((data) => {
  book = score(data);
  resize();
  rebuild();
  showView();
  document.querySelector('main').classList.add('ready');
}).catch((err) => {
  $('word').textContent = 'Record unavailable';
  console.error(err);
});
