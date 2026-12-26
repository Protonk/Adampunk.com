import { rootView } from './roots.js';
import { slip } from './slip.js';
import { fan } from './fan.js';
import { score } from './score.js';
import { draw, opening, shape } from './lantern.js';
import { turn } from '../chess/spiral/pose.js';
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
  mode: 'read',
  clock: null,
  zoom: 1,
  selected: null,
  whole: false,
  assignment: new Map(),
  now: 0,
};
let deals, exploring = false, model, book, scene, frame = 0, then, prev = '', sized = false;
let slipReady = false, walk, trailOwner;
let preferredMode, returnScope, glance;
const hoopDescription = 'Each speller has a strand. A gap marks a departure. Eight strands stay open. ' +
  'Drag to rotate. Pinch or scroll to zoom. Select a word to follow its speller. ' +
  'Left and right step through turns. Space plays or pauses. Escape releases. Home resets the view.';
$('drawing').textContent = hoopDescription;
function setScope(start) {
  state.start = start;
  state.mode = preferredMode ?? (start === 1 ? 'watch' : 'read');
  state.clock = null;
}
function resize() {
  if ($('hoop').hidden) return;
  const w = canvas.clientWidth,
    h = canvas.clientHeight,
    ratio = Math.min(2.5, devicePixelRatio || 1);
  const phone = w <= 740 && (w < 540 || h >= 540);
  if (!sized) state.rows = opening(phone);
  const style = getComputedStyle(document.querySelector('main'));
  const inset = (k) => parseFloat(style.getPropertyValue('--safe-' + k)) || 0;
  Object.assign(state, { phone, topInset: inset('top'), bottomInset: inset('bottom') });
  Object.assign(state, { w, h, ratio });
  sized = true;
  prev = '';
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
    b.setAttribute('aria-label', b.title);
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
    Object.assign(state, book.advance(state, dt));
    if (!still.matches) {
      // Turn about the lantern's own axis, keeping the two open ends in view.
      const a = dt * .000105 * state.dir;
      const c = Math.cos(a), s = Math.sin(a);
      state.rows = state.rows.map(([x, y, z]) => [x * c + y * s, y * c - x * s, z]);
    }
  }
  state.event = book.at(state.time);
  state.reduced = still.matches;
  state.finished = state.time === 21 && !state.selected && !state.whole && !state.assignment.size;
  state.watching = state.mode === 'watch' && state.dir !== 0 && !state.selected;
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
function play(dir) {
  if (dir) {
    restore();
    state.whole = false;
    glance = null;
    if (state.selected) {
      const list = state.selected.person.turns;
      if (!state.clock && state.selected === (dir > 0 ? list.at(-1) : list[0])) {
        state.selected = dir > 0 ? list[0] : list.at(-1);
        state.time = state.selected.time;
      }
    } else if (!state.clock) {
      if (dir > 0 && state.time >= 21) state.time = state.start;
      if (dir < 0 && state.time <= state.start) state.time = 21;
    }
  }
  state.dir = dir;
  then = null;
  request();
}
function seek(t) {
  play(0);
  state.whole = false;
  glance = null;
  state.clock = null;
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
  restore();
  if (!state.selected) returnScope = state.start;
  if (state.start === 9) {
    setScope(1);
    rebuild();
  }
  seek(e.time);
  state.selected = e.person ? e : null;
  request();
}
function follow(e) {
  navigate('');
  focus(e);
  requestAnimationFrame(() => $(e.person ? 'word' : 'time').focus({ preventScroll: true }));
}
function champions() {
  $('eight').replaceChildren(...book.rounds[20].map((e) => {
    const b = create('button', '');
    b.append(create('span', e.person.name), create('em', e.word));
    b.setAttribute('aria-label', e.person.name + ', ' + e.word + '. Follow speller');
    b.onclick = () => follow(e);
    return b;
  }));
}
function trailEdges() {
  const trail = $('trail');
  trail.classList.toggle('moreLeft', trail.scrollLeft > 1);
  trail.classList.toggle('moreRight', trail.scrollLeft + trail.clientWidth < trail.scrollWidth - 1);
}
$('trail').onscroll = trailEdges;
function readout() {
  const e = state.event, card = state.assignment.get(e) ?? e;
  const { dir, whole, start, time, selected, watching, finished } = state;
  const mode = selected ? 'read' : state.mode;
  const overview = watching && !e.cut;
  const pct = whole ? 1 : (time - start) / (21 - start);
  $('time').value = whole ? 21 : time;
  $('time').style.setProperty('--pct', pct * 100 + '%');
  // In Watch, only a new round or the cut should change the readout.
  const key = [overview ? 'r' + e.round : e.index, mode, dir, whole, selected?.index,
    start, state.assignment.size, finished].join('/');
  const lone = selected?.person.turns.length === 1;
  const first = selected ? selected === selected.person.turns[0] : e === book.rounds[start][0];
  const last = selected ? selected === selected.person.turns.at(-1) : e === book.events.at(-1);
  if ($('previous').disabled !== first) $('previous').disabled = first;
  if ($('next').disabled !== last) $('next').disabled = last;
  if (key === prev) return;
  prev = key;
  $('play').disabled = $('back').disabled = lone;
  $('current').hidden = finished;
  $('finale').hidden = !finished;
  $('hoop').classList.toggle('complete', finished);
  $('playShape').setAttribute('d', dir ? 'M9 6v12M15 6v12' : 'M8 5 19 12 8 19z');
  $('play').title = dir ? 'Pause' : finished ? 'Replay from Round ' + start : 'Play';
  $('play').setAttribute('aria-label', $('play').title);
  pressed('back', dir < 0);
  pressed('watch', mode === 'watch');
  pressed('readWords', mode === 'read');
  pressed('still', whole);
  $('still').hidden = state.assignment.size > 0;
  $('restore').hidden = !state.assignment.size;
  // Keep the scale fixed, including both endpoint rounds.
  const ticks = $('rounds').children;
  const width = Math.max(1, $('time').clientWidth - 14);
  const stride = Math.max(1, Math.ceil(ticks.length * 25 / width));
  for (const tick of ticks) {
    const r = Number(tick.textContent);
    tick.hidden = r !== 20 && r !== start && ((r - start) % stride !== 0 || 20 - r < stride);
    tick.setAttribute('aria-pressed', String(!whole && r === e.round));
  }
  $('rounds').hidden = !!selected;
  $('time').disabled = lone;
  $('word').hidden = overview;
  $('current').classList.toggle('following', Boolean(selected));
  // Keep the same buttons while following a child so focus survives a step.
  const trail = $('trail');
  if (trailOwner !== selected?.person) {
    trailOwner = selected?.person;
    trail.replaceChildren(...(trailOwner?.turns ?? []).map((t) => {
      const b = create('button', t.round);
      b.title = t.word;
      b.setAttribute('aria-label', 'Round ' + t.round + ' ' + t.word);
      b.onclick = () => focus(t);
      return b;
    }));
  }
  if (overview) {
    const count = book.rounds[e.round].length - (e.round === 3 ? 1 : 0);
    const summary = e.prompt ? 'Written · ' + count + ' items' : 'Round ' + e.round + ' · ' + count + ' spellers';
    $('time').setAttribute('aria-valuetext', summary);
    $('place').textContent = summary;
    $('word').removeAttribute('title');
    for (const id of ['word', 'attempt', 'who', 'run', 'beads']) $(id).replaceChildren();
    $('streak').hidden = true;
    $('announcement').textContent = '';
    $('guide').textContent = 'Pause to read · Tap a word';
    return;
  }

  $('place').textContent = whole
    ? (start === 9 ? 'Rounds 9–20' : 'Rounds 1–20 · 26 written questions')
    : e.prompt
    ? 'Round 1 · ' + e.prompt.type
    : e.cut
    ? 'Round 3 · Advanced on points'
    : 'Round ' + e.round + ' / ' + (e.seat + 1) + ' of ' +
      (book.rounds[e.round].length - (e.round === 3 ? 1 : 0));
  const label = whole ? (start === 9 ? '129 turns' : '1,390 turns') : card.word;
  $('time').setAttribute('aria-valuetext', $('place').textContent + ' · ' + label);
  $('word').textContent = label;
  $('word').style.setProperty('--letters', Math.max(8, label.length));
  if (!dir && !whole && card.forms && card.forms !== label) $('word').title = card.forms;
  else $('word').removeAttribute('title');
  const canFollow = !whole && !!e.person && !state.assignment.size;
  $('word').disabled = $('who').disabled = !canFollow;
  for (const id of ['word', 'who']) {
    if (canFollow) $(id).setAttribute('aria-label', (id === 'word' ? label + '. ' : '') +
        (selected ? 'Release ' : 'Follow ') + e.person.name + ', speller ' + e.number);
    else $(id).removeAttribute('aria-label');
  }
  const cut = e.person?.outcome === 'cut' && e.round === 3;
  const unusual = e.correct && e.given !== e.word;
  $('attempt').textContent = whole
    ? ''
    : e !== card
    ? 'Outcome unknown'
    : state.assignment.size
    ? 'Original pairing'
    : e.person && !e.correct
    ? (e.given ? '× ' + e.given : '× Spelling unrecorded')
    : cut
    ? 'Correct · below cutoff'
    : unusual
    ? 'Recorded as correct · ' + e.given
    : e.prompt
    ? 'Question ' + e.prompt.number + ' of 26' +
        (e.prompt.round > 1 ? ' · Counts toward Round ' + e.prompt.round : '')
    : e.cut
    ? '369 correct · 50 advanced'
    : e.person && e.round === 20
    ? 'Co-champion'
    : '';
  $('attempt').className = e !== card ? 'open' : e.correct || e.prompt || e.cut ? 'quiet' : '';
  $('who').textContent = whole
    ? ''
    : e.person
    ? e.person.name + ' · #' + e.number
    : '';
  $('guide').textContent = state.assignment.size
    ? 'Play restores history'
    : selected
    ? 'Tap name to release'
    : watching
    ? 'Pause to read · Tap a word'
    : 'Drag to rotate · Tap a word';
  $('announcement').textContent = dir ? '' : finished
    ? e.run + ' in a row. Eight co-champions.'
    : ['place', 'word', 'attempt', 'who'].map((id) => $(id).textContent).filter(Boolean).join('. ');
  if (selected) {
    const i = selected.person.turns.indexOf(selected);
    Array.from(trail.children).forEach((b, j) => b.setAttribute('aria-pressed', String(i === j)));
    const marker = trail.children[i];
    trail.scrollLeft = marker.offsetLeft + (marker.offsetWidth - trail.clientWidth) / 2;
    trailEdges();
  }
  // Let the last unbroken line arrive in gold before giving its length.
  $('streak').hidden = !!selected || whole || !!state.assignment.size || !e.person ||
    (dir !== 0 && e.index > model.lastMiss);
  $('streak').classList.toggle('miss', !e.run);
  $('streak').title = 'Consecutive correct turns across all spellers';
  // In Final 16 the visible run starts at the first turn of Round 9.
  const run = Math.min(e.run, e.index - book.rounds[start][0].index + 1);
  $('run').textContent = run ? run + ' in a row' : 'Miss';
  $('beads').replaceChildren(...Array.from({ length: Math.min(run, 60) }, () => create('i', '')));
  $('streak').classList.toggle('long', run >= 15);
}
function step(n) {
  if (exploring) {
    deals.step(n);
    return;
  }
  if (state.time === 21 && n < 0) return seek(book.events.at(-1).time);
  const list = state.selected?.person.turns ?? book.events;
  const i = list.indexOf(state.selected ?? book.at(state.time));
  const i0 = state.selected ? 0 : book.rounds[state.start][0].index;
  const e = list[clamp(i + n, i0, list.length - 1)];
  if (state.selected) focus(e);
  else seek(e.time);
}
function releaseSpeller() {
  state.selected = null;
  state.clock = null;
  if (returnScope === 9 && state.time >= 9) {
    setScope(9);
    rebuild();
  }
  returnScope = null;
  request();
}
function select(e) {
  if (state.assignment.size && e.round === model.changed) {
    seek(e.time);
    return;
  }
  if (state.selected === e) releaseSpeller();
  else focus(e);
}
function search() {
  const plain = (x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[’‘]/g, "'").toLowerCase();
  const term = plain($('search').value.trim());
  const number = term.match(/^#?(\d+)$/);
  const round = term.match(/^r(?:ound)?\s*(\d+)$/);
  const found = book.events.filter((e) => {
    if (e.cut) return false;
    if (!term) return e.round === 9;
    if (number) return +number[1] === e.number;
    if (round) return +round[1] === e.round;
    return [e.person?.name, e.forms ?? e.word, e.given].some((s) => s && plain(s).includes(term));
  });
  $('matchCount').textContent = (term ? '' : 'Round 9 · ') +
    (found.length ? found.length + (found.length === 1 ? ' turn' : ' turns') : 'No match');
  const rows = found.map((e) => {
    const b = create('button', '');
    const entry = create('em', e.word);
    if (e.given && e.given !== e.word) entry.append(create('small', (e.correct ? '✓ ' : '× ') + e.given));
    if (e.forms && e.forms !== e.word) {
      entry.append(create('small', e.forms.split(', ').filter((w) => w !== e.word).join(', ')));
    }
    b.append(entry, create('span', e.person ? e.person.name + ' · #' + e.number + ' · R' + e.round : 'Written'));
    b.onclick = () => {
      $('drawer').close();
      follow(e);
    };
    return b;
  });
  $('matches').replaceChildren(...rows);
  $('matches').scrollTop = 0;
}
$('search').oninput = search;
$('search').onkeydown = (e) => {
  if (e.isComposing) return;
  const first = $('matches').querySelector('button');
  if (e.key === 'Enter') first?.click();
  if (e.key === 'ArrowDown') first?.focus();
};
$('find').onclick = () => {
  play(0);
  $('search').value = '';
  search();
  $('drawer').showModal();
  $('search').focus();
};
$('credit').onclick = () => {
  if (!exploring) play(0);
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
$('word').onclick = $('who').onclick = () => select(book.at(state.time));
$('home').onclick = reset;
$('time').oninput = (e) => {
  const t = +e.target.value;
  const turns = state.selected?.person.turns;
  if (turns) focus(turns[clamp(Math.floor(t) - turns[0].round, 0, turns.length - 1)]);
  else seek(t);
};
$('time').onkeydown = (e) => {
  const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: 1, ArrowDown: -1 }[e.key];
  if (!delta || !book || e.altKey || e.metaKey || e.ctrlKey) return;
  e.preventDefault();
  step(delta);
};
$('play').onclick = () => play(state.dir ? 0 : 1);
$('back').onclick = () => play(state.dir < 0 ? 0 : -1);
$('previous').onclick = () => step(-1);
$('next').onclick = () => step(1);
function chooseMode(mode) {
  preferredMode = mode;
  if (mode === 'watch' && state.selected) releaseSpeller();
  if (state.whole) {
    state.whole = false;
    glance = null;
    request();
  }
  if (state.mode === mode) return;
  state.mode = mode;
  if (!state.selected && !state.event?.cut) state.clock = null;
  then = null;
  request();
}
$('watch').onclick = () => chooseMode('watch');
$('readWords').onclick = () => chooseMode('read');
$('still').onclick = () => {
  play(0);
  state.clock = null;
  state.whole = !state.whole;
  if (state.whole) {
    glance = state.selected;
    state.selected = null;
  } else {
    state.selected = glance;
    glance = null;
  }
  request();
};
for (const [id, start] of [['whole', 1], ['finals', 9]]) {
  $(id).onclick = () => {
    if (start === state.start && !state.selected && !state.assignment.size && !state.whole) return;
    state.assignment.clear();
    state.selected = glance = returnScope = null;
    if (!state.whole) state.time = state.dir < 0 ? 21 : start;
    setScope(start);
    state.time = Math.max(start, state.time);
    rebuild();
    reset();
  };
}
$('restore').onclick = () => {
  restore();
  deals.original();
  requestAnimationFrame(() => $('word').focus({ preventScroll: true }));
};
function showDeals(value) {
  // Browsing the fan suspends the hoop. Only "On hoop" imports a deal.
  exploring = value;
  canvas.style.mixBlendMode = value ? 'screen' : 'normal';
  $('deals').textContent = value ? 'Back to hoop' : '40,320 deals';
  $('deals').setAttribute('aria-expanded', String(value));
  for (const id of ['current', 'streak', 'controls', 'find']) $(id).hidden = value;
  $('permutations').hidden = !value;
  $('finale').hidden = true;
  $('drawing').textContent = value
    ? 'Eight fans grouped by first word. Select a label to swap that word into first place. Select a tip for a deal.'
    : hoopDescription;
  $('guide').textContent = value ? 'Tap a label to swap the first word' : '';
  if (value) {
    deals ??= fan(canvas, book, (order) => {
      navigate('');
      state.selected = null;
      state.assignment.clear();
      const original = book.rounds[20];
      order.forEach((w, i) => {
        if (i !== w) state.assignment.set(original[i], original[w]);
      });
      rebuild();
      seek(20 + Math.max(0, order.findIndex((w, i) => w !== i)) / 8);
      requestAnimationFrame(() => $(state.assignment.size ? 'restore' : 'word').focus({ preventScroll: true }));
    });
    deals.open(state.assignment);
  } else {
    prev = '';
    request();
  }
}
// Switching drawings preserves the clock and any deal brought back from Round 20.
function showView() {
  if (!book) return;
  const letters = location.hash === '#slip', fanOpen = location.hash === '#deals';
  const roots = location.hash === '#roots';
  const returning = $('hoop').hidden;
  fingers.clear();
  lastTap = null;
  $('roots').hidden = !roots;
  pressed('branch', roots);
  $('hoop').hidden = letters || roots;
  $('slip').hidden = !letters;
  pressed('letters', letters);
  pressed('history', !letters && !fanOpen && !roots);
  const title = roots ? 'branch' : letters ? 'letters' : fanOpen ? 'deals' : 'history';
  document.title = (fanOpen ? '40,320 deals' : $(title).textContent) + ' · The Unbabelable Eight';
  then = null;
  if (roots) {
    walk ??= rootView(book, follow);
    walk.show();
  } else if (letters) {
    if (!slipReady) {
      slip(book, follow);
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
$('branch').onclick = () => navigate('#roots');
$('letters').onclick = () => navigate('#slip');
$('deals').onclick = () => navigate(exploring ? '' : '#deals');
window.addEventListener('popstate', showView);
const fingers = new Map();
let moved = false, lastTap;
function wordAt(e, labelsOnly = false) {
  if (!scene || exploring) return;
  const rect = canvas.getBoundingClientRect();
  const x = e.clientX - rect.left, y = e.clientY - rect.top;
  const label = scene.labels.find(({ rect: [l, t, r, b] }) =>
    x >= l - 4 && x <= r + 4 && y >= t - 5 && y <= b + 5
  );
  if (label || labelsOnly) return label?.e;
  let radius = 15, turn;
  for (const p of scene.hit) {
    const d = Math.hypot(x - p.x, y - p.y);
    if (d < radius) {
      radius = d;
      turn = p.e;
    }
  }
  return turn;
}
canvas.onpointerdown = (e) => {
  if (e.button !== 0 || fingers.size >= 2) return;
  canvas.setPointerCapture(e.pointerId);
  fingers.set(e.pointerId, [e.clientX, e.clientY]);
  moved = fingers.size > 1;
};
canvas.onpointermove = (e) => {
  const f = fingers.get(e.pointerId);
  if (!f) {
    if (e.pointerType === 'mouse') canvas.style.cursor = wordAt(e, true) ? 'pointer' : '';
    return;
  }
  const dx = e.clientX - f[0], dy = e.clientY - f[1];
  if (!moved && Math.hypot(dx, dy) < 4) return;
  moved = true;
  lastTap = null;
  if (!exploring) play(0);
  if (fingers.size === 1) {
    if (exploring) deals.spin(dx, dy);
    else state.rows = turn(state.rows, dx * .007, -dy * .007);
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
canvas.onpointercancel = canvas.onlostpointercapture = (e) => {
  if (fingers.delete(e.pointerId)) moved = true;
};
canvas.onpointerup = (e) => {
  if (!fingers.delete(e.pointerId) || moved) return;
  const { clientX: x, clientY: y } = e;
  if (lastTap && e.timeStamp - lastTap.timeStamp < 330 &&
    Math.hypot(x - lastTap.clientX, y - lastTap.clientY) < 24) {
    lastTap = null;
    reset();
    return;
  }
  lastTap = e;
  if (exploring) return deals.pick(x, y);
  const point = wordAt(e);
  if (point) select(point);
  else if (state.selected) releaseSpeller();
};
function scale(k) {
  if (exploring) return deals.scale(k);
  play(0);
  state.zoom = clamp(state.zoom * k, .38, 5);
  request();
}
canvas.onwheel = (e) => {
  e.preventDefault();
  const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? state.h : 1;
  scale(Math.exp(-clamp(e.deltaY * unit * .0015, -.6, .6)));
};
// Safari trackpads send gestures. Touchscreen pinches already have two pointers.
let pinch;
canvas.addEventListener('gesturestart', (e) => { e.preventDefault(); pinch = e.scale; });
canvas.addEventListener('gesturechange', (e) => {
  e.preventDefault();
  if (!fingers.size && pinch && e.scale > 0) scale(e.scale / pinch);
  pinch = e.scale;
});
window.addEventListener('keydown', (e) => {
  if (!book || $('hoop').hidden || document.querySelector('dialog[open]') ||
    e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented || e.isComposing) return;
  if (e.key === 'Escape' && state.selected && !exploring) {
    releaseSpeller();
    canvas.focus({ preventScroll: true });
    return;
  }
  if (e.target !== canvas && e.target !== document.body) return;
  if (e.key === ' ' && !exploring) $('play').click();
  else if (e.key === 'Home') reset();
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') step(e.key === 'ArrowLeft' ? -1 : 1);
  else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
    if (exploring) deals.spin(0, e.key === 'ArrowUp' ? 20 : -20);
    else state.rows = turn(state.rows, 0, e.key === 'ArrowUp' ? .14 : -.14);
    request();
  } else return;
  e.preventDefault();
});
document.addEventListener('visibilitychange', () => {
  then = null;
  if (!document.hidden) request();
});
still.addEventListener('change', () => {
  if (still.matches) play(0);
});
window.addEventListener('resize', resize);
async function loadRecord() {
  $('retry').hidden = true;
  $('loadMessage').textContent = 'Loading the rounds…';
  try {
    const response = await fetch('/bee/record.json');
    if (!response.ok) throw new Error('Round record unavailable (' + response.status + ')');
    book = score(await response.json());
    champions();
    resize();
    rebuild();
    showView();
    document.querySelector('main').classList.add('ready');
  } catch (err) {
    book = null;
    $('loadMessage').textContent = 'The round record couldn’t load.';
    $('retry').hidden = false;
    console.error(err);
  }
}
$('retry').onclick = loadRecord;
loadRecord();
