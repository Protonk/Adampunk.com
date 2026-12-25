// Each root-to-tip path is a permutation. Branches divide in the printed
// order of the remaining words. The last four seats give 24 tips per ray.
import { makeInk } from '../swirl/ink.js';
import { cylinder } from '../swirl/spiral/flow.js';
import { activeRanks, count, deal, matching, rankOf, swapDeal } from './deals.js';

const { PI, sin, cos, max, min, hypot, abs } = Math;
const tau = 2 * PI, flow = cylinder(.68);

const polar = (theta, r, z) => {
  const [dx, dy] = flow.center(z);
  return [r * cos(theta) + .19 * dx, r * sin(theta) + .19 * dy, z];
};
export function tree(words) {
  const branches = [], tips = [], paths = Array(count);
  let size = 0;
  function fork(prefix, depth, steps, stem) {
    const points = [];
    for (let i = 0; i <= steps; i++) {
      const [x, y, z] = prefix(i / steps);
      points.push(x, y, z);
    }
    const path = { points: new Float32Array(points), level: depth, stem };
    branches.push(path);
    size += steps + 1;
    return path;
  }
  for (let root = 0; root < 8; root++) {
    const angle = tau * root / 8;
    const radius = 2.35 + .043 * words[root].word.length;
    const wave = (t, s) =>
      polar(
        angle + 1.37 * (1 - t) + s * .335 * t,
        radius * t,
        .41 * cos(2 * angle + t * 3) + .16 * s,
      );
    const stem = fork((t) => wave(.31 * t, 0), 0, 16, root);
    for (let j = 0; j < 7; j++) {
      const l = j / 3 - 1;
      const shoulder = fork((t) => wave(.31 + .232 * t, l * t), 1, 9, root);
      for (let b = 0; b < 30; b++) {
        const side = (b - 14.5) / 15;
        const f = l + side * .16;
        const end = 1 - .31 * f * f - .047 * abs(side);
        const ray = (t) =>
          wave(.542 + (end - .542) * t, l + .16 * side * t + .035 * sin(PI * t) * side);
        const twig = fork(ray, 1, 12, root);
        for (let k = 0; k < 24; k++) {
          const rank = root * 5040 + j * 720 + b * 24 + k;
          const stop = 1 - .47 * (k / 24);
          const shoot = (t) => {
            const s = stop - (1 - t) * .24;
            const fold = (k % 6 - 2.5) / 2.5;
            return polar(
              angle + 1.37 * (1 - .542 - (end - .542) * s) +
                (l + .16 * side * s + .035 * sin(PI * s) * side) * .335 *
                  (.542 + (end - .542) * s) +
                t * t * (.019 + .009 * fold),
              radius * (.542 + (end - .542) * s) + t * .027 * fold,
              .41 * cos(2 * angle + (.542 + (end - .542) * s) * 3) +
                .16 * (l + .16 * side * s + .035 * sin(PI * s) * side) + .16 * t * fold,
            );
          };
          const tip = fork(shoot, 2, 4, root);
          tips.push(shoot(1));
          paths[rank] = [stem, shoulder, twig, tip];
          tip.join = stop - .24;
        }
      }
    }
  }
  return { branches, size, tips, paths };
}

export function fan(canvas, book, onReturn) {
  const el = (id) => document.getElementById(id);
  const panel = el('permutations'), ctx = canvas.getContext('2d');
  const field = document.createElement('canvas');
  let gl = makeInk(field);
  const frozen = document.createElement('canvas');
  const base = frozen.getContext('2d');
  const words = book.rounds[20];
  const blossom = tree(words);
  const pins = new Map();
  let rank = 0,
    first = -1,
    active = activeRanks(),
    yaw = -.23,
    pitch = -1.24,
    prepared = false,
    view,
    cacheKey = '',
    dots = Array.from({ length: count }, () => [0, 0]),
    labels = [],
    zoom = 1;
  let opened = false;
  const freeDeals = active;
  const history = [];
  // A lost WebGL buffer must not leave the tips rotating over stale branches.
  field.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    gl = null;
    cacheKey = '';
    paint();
  });
  field.addEventListener('webglcontextrestored', () => {
    gl = makeInk(field);
    prepared = false;
    cacheKey = '';
    paint();
  });
  panel.innerHTML = `
    <div class="deal-list">
      <div class="small">Round 20 · <span id="known" role="status"></span></div>
      <div id="pairings"></div>
      <div class="pair-help" id="pairHelp" role="status">Tap two words to swap · ○ to pin</div>
    </div>
    <div id="dealControls">
      <div class="bar">
        <div><b id="dealNo"></b> <span id="of"></span></div>
        <div id="dealActions"><button id="undoDeal">Undo</button><button id="unpin">Clear pins</button><button id="random" aria-label="Random deal">Random</button><button id="original">Original</button></div>
      </div>
      <div class="transport">
        <button id="prevDeal" aria-label="Previous deal">‹</button>
        <input type="range" min="1" max="40320" step="1" id="dealTime" aria-label="Deal number within selection"/>
        <button id="nextDeal" aria-label="Next deal">›</button>
        <button id="showDeal">On hoop</button>
      </div>
    </div>`;
  function prepare() {
    const w = canvas.clientWidth, h = canvas.clientHeight, ratio = min(2, devicePixelRatio || 1);
    const shallow = h < 540 && w >= 540, phone = w <= 740 && !shallow;
    const origin = canvas.getBoundingClientRect();
    const top = document.querySelector('header').getBoundingClientRect().bottom - origin.top +
      (phone ? 6 : 0);
    const bottom = panel.querySelector(phone ? '.deal-list' : '#dealControls .bar')
      .getBoundingClientRect().top - origin.top - 6;
    const left = phone ? 6 : panel.querySelector('.deal-list').getBoundingClientRect().right - origin.left + 6;
    const right = w - 6, x = (left + right) / 2, y = (top + bottom) / 2;
    const scale = zoom * max(9, min((right - left) / 6.5, (bottom - top) / 6.6));
    const c = cos(yaw), s = sin(yaw), cp = cos(pitch), sp = sin(pitch);
    view = { w, h, ratio, x, y, scale, c, s, cp, sp, phone, shallow, top, bottom, left, right };
    if (!prepared) {
      gl?.load(blossom);
      prepared = true;
    }
    const key = [w, h, ratio, top, bottom, left, zoom, yaw, pitch, active.length].join('/');
    if (cacheKey === key) return;
    cacheKey = key;
    if (field.width !== Math.round(w * ratio) || field.height !== Math.round(h * ratio)) {
      field.width = Math.round(w * ratio);
      field.height = Math.round(h * ratio);
    }
    if (frozen.width !== field.width || frozen.height !== field.height) {
      frozen.width = field.width;
      frozen.height = field.height;
    }
    base.setTransform(1, 0, 0, 1, 0, 0);
    base.globalAlpha = 1;
    base.globalCompositeOperation = 'source-over';
    if (gl) {
      gl.draw(view, false, [0, 0, 0], pins.size ? [.07, .13, .175] : scale < 50 ? [.19, .48, .59] : [.26, .69, .84]);
      base.drawImage(field, 0, 0);
    } else {
      base.setTransform(ratio, 0, 0, ratio, 0, 0);
      base.clearRect(0, 0, w, h);
      base.lineWidth = .66;
      base.strokeStyle = scale < 50 ? '#55b1d6' : '#6bd8ff';
      // Avoid submitting forty thousand individual strokes in software.
      for (const level of [0, 1, 2]) {
        base.globalAlpha = (pins.size ? .18 : 1) * [.9, .23, .085][level];
        base.beginPath();
        let strokes = 0;
        for (const branch of blossom.branches) {
          if (branch.level !== level) continue;
          trace(base, branch);
          if (++strokes % 128 === 0) {
            base.stroke();
            base.beginPath();
          }
        }
        base.stroke();
      }
    }
    // Cache the whole field, including all the tips. Stepping only needs
    // to repaint the selected path, its marker and the eight labels.
    const compact = scale < 50;
    base.setTransform(ratio, 0, 0, ratio, 0, 0);
    base.globalCompositeOperation = 'lighter';
    base.globalAlpha = pins.size ? .69 : compact ? .09 : .21;
    const colours = ['#67d6ef', '#c2a7ff', '#88e6c1', '#8fadff',
      '#64aaf4', '#e5abab', '#78bdb3', '#d0c9ff'];
    const size = pins.size ? 1.5 : compact ? .72 : 1;
    let stem = -1;
    for (const n of active) {
      const group = Math.floor(n / 5040);
      if (group !== stem) {
        stem = group;
        base.fillStyle = colours[stem];
      }
      const tip = blossom.tips[n];
      const dot = project(tip[0], tip[1], tip[2], dots[n]);
      base.fillRect(dot[0], dot[1], size, size);
    }
    // An excluded fan still needs its anchor for its dimmed label.
    for (let i = 0; i < 8; i++) {
      const n = i * 5040 + 3 * 720 + 14 * 24;
      project(...blossom.tips[n], dots[n]);
    }
  }
  function project(x, y, z, out = []) {
    const v = view, radial = v.s * x + v.c * y;
    const scale = v.scale * 12 / (12 - v.cp * radial - v.sp * z);
    out[0] = v.x + scale * (v.c * x - v.s * y);
    out[1] = v.y - scale * (v.cp * z - v.sp * radial);
    return out;
  }
  function trace(pen, branch, stop = 1) {
    const p = branch.points;
    const end = Math.floor((p.length / 3 - 1) * stop) * 3;
    for (let i = 0; i <= end; i += 3) {
      const [x, y] = project(p[i], p[i + 1], p[i + 2]);
      if (i) pen.lineTo(x, y);
      else pen.moveTo(x, y);
    }
  }
  function paint() {
    if (panel.hidden || el('hoop').hidden) return;
    if (panel.hidden || !canvas.clientWidth || !canvas.clientHeight) return;
    prepare();
    const { w, phone, x, h, top, bottom, shallow } = view;
    ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'source-over';
    ctx.save();
    ctx.beginPath();
    ctx.rect(view.left, top, view.right - view.left, max(0, bottom - top));
    ctx.clip();
    ctx.drawImage(frozen, 0, 0, w, h);
    const path = blossom.paths[rank];
    ctx.beginPath();
    trace(ctx, path[0]);
    trace(ctx, path[1]);
    trace(ctx, path[2], path[3].join);
    ctx.lineTo(...project(...path[3].points.subarray(0, 3)));
    trace(ctx, path[3]);
    ctx.strokeStyle = '#ffbd62';
    ctx.globalAlpha = .28;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.lineWidth = 1;
    ctx.stroke();
    const dot = dots[rank];
    ctx.fillStyle = '#ffdb90';
    ctx.shadowBlur = 13;
    ctx.shadowColor = '#ffc36a';
    ctx.beginPath();
    ctx.arc(...dot, 3.5, 0, tau);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.arc(...dot, 8, 0, tau);
    ctx.lineWidth = .75;
    ctx.stroke();
    ctx.restore();
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#081320';
    labels = [];
    const perm = deal(rank);
    // Lay out the eight names in two banks. Their leaders keep the
    // association legible when two fans cross or a long word reaches the rim.
    const anchors = words.map(({ word }, i) => {
      const [cx, cy] = dots[i * 5040 + 3 * 720 + 14 * 24];
      return { cx, cy, word, slot: perm.indexOf(i) };
    }).sort((a, b) => a.cx - b.cx);
    const gap = min(30, (bottom - top) / 4);
    const size = phone || shallow ? 12 : min(17, w / 50);
    ctx.font = 'italic ' + size + 'px Georgia,serif';
    for (const side of [-1, 1]) {
      const bank = side < 0 ? anchors.slice(0, 4) : anchors.slice(4);
      bank.sort((a, b) => a.cy - b.cy);
      let last = top - gap / 2;
      bank.forEach(({ cx, cy, word, slot }, i) => {
        const width = ctx.measureText(word).width;
        const ty = min(bottom - (3.5 - i) * gap, max(last + gap, cy));
        last = ty;
        const tx = side < 0 ? max(view.left, min(x - width - 4, cx - width - 8))
          : min(view.right - width, max(x + 4, cx + 8));
        const possible = !pins.has(0) && !pins.has(slot) && slot !== 0;
        labels.push({ x: tx, y: ty, width, slot, possible, word });
        ctx.globalAlpha = .46;
        ctx.lineWidth = .7;
        ctx.strokeStyle = slot ? '#8fbdcf' : '#ffdb90';
        ctx.beginPath();
        ctx.moveTo(side < 0 ? tx + width : tx, ty);
        ctx.lineTo(max(view.left, min(view.right, cx)), max(top, min(bottom, cy)));
        ctx.stroke();
      });
    }
    for (const label of labels) {
      const { x, y, slot, word } = label;
      ctx.globalAlpha = 1;
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#081320';
      ctx.strokeText(word, x, y);
      ctx.fillStyle = slot === 0 ? '#ffdb90' : '#c6dae3';
      ctx.globalAlpha = slot && !label.possible ? .6 : 1;
      ctx.fillText(word, x, y);
    }
  }
  function render() {
    const perm = deal(rank), n = matching(rank);
    const position = active.indexOf(rank) + 1;
    const fixed = active.length === 1;
    const status = rank === 0 ? 'Original' : (8 - n) + ' moved · Outcome unknown';
    el('known').textContent = status;
    el('known').setAttribute('aria-label', status + '. Deal ' + position + ' of ' + active.length +
      (pins.size ? ' within pins.' : '.'));
    el('dealNo').textContent = position.toLocaleString('en-US');
    el('of').textContent = 'of ' + active.length.toLocaleString('en-US');
    el('dealTime').max = active.length;
    el('dealTime').value = position;
    el('dealTime').setAttribute('aria-valuetext', position + ' of ' + active.length +
      (pins.size ? ' with these pins' : ''));
    el('dealTime').disabled = fixed;
    el('prevDeal').disabled = position === 1;
    el('nextDeal').disabled = position === active.length;
    el('unpin').disabled = !pins.size;
    el('random').disabled = fixed;
    el('undoDeal').disabled = history.length === 0;
    el('original').disabled = rank === 0 && !pins.size && first < 0;
    el('pairHelp').textContent = fixed ? 'One deal left · Release a pin to swap'
      : first >= 0 ? 'Swap or tap again to cancel'
      : pins.size ? 'Within pins · Swap two free words'
      : 'Tap two words to swap · ○ to pin';
    for (let i = 0; i < 8; i++) {
      const row = el('pairings').children[i];
      const [pin, name, word] = row.children;
      pin.textContent = pins.has(i) ? '●' : '○';
      pin.setAttribute('aria-pressed', String(pins.has(i)));
      pin.setAttribute('aria-label', 'Pin ' + words[perm[i]].word + ' to ' + words[i].person.name);
      name.textContent = words[i].person.name;
      if (i === 0) name.title = 'The eight fans show the eight possible first words';
      word.textContent = words[perm[i]].word;
      word.className = (i === perm[i] ? 'same ' : '') + (first === i ? 'picked' : '');
      word.setAttribute('aria-pressed', String(first === i));
      word.setAttribute('aria-label', word.textContent + ' for ' + name.textContent);
      word.disabled = fixed || pins.has(i);
    }
    paint();
  }
  function remember() {
    if (history.length >= 64) history.shift();
    history.push({ rank, pins: new Map(pins) });
  }
  function choose(n) {
    if (rank !== n) remember();
    rank = n;
    first = -1;
    render();
  }
  for (let i = 0; i < 8; i++) {
    const row = document.createElement('div');
    row.innerHTML = '<button></button><span></span><button></button>';
    row.children[0].onclick = () => {
      remember();
      if (pins.has(i)) pins.delete(i);
      else pins.set(i, deal(rank)[i]);
      cacheKey = '';
      active = pins.size ? activeRanks(pins) : freeDeals;
      choose(rank);
    };
    row.children[2].onclick = () => {
      if (first < 0) {
        first = i;
        render();
      } else choose(swapDeal(rank, first, i));
    };
    el('pairings').append(row);
  }
  function clearPins() {
    pins.clear();
    active = freeDeals;
    first = -1;
  }
  function original() {
    history.length = 0;
    clearPins();
    rank = 0;
    if (!panel.hidden) render();
  }
  const step = (n) => {
    const index = active.indexOf(rank) + n;
    if (index >= 0 && index < active.length) choose(active[index]);
  };
  el('prevDeal').onclick = () => step(-1);
  el('nextDeal').onclick = () => step(1);
  el('random').onclick = () => {
    const index = Math.floor(Math.random() * (active.length - 1));
    choose(active[index >= active.indexOf(rank) ? index + 1 : index]);
  };
  el('undoDeal').onclick = () => {
    const previous = history.pop();
    rank = previous.rank;
    pins.clear();
    for (const [slot, word] of previous.pins) pins.set(slot, word);
    active = pins.size ? activeRanks(pins) : freeDeals;
    cacheKey = '';
    first = -1;
    render();
  };
  el('unpin').onclick = () => {
    remember();
    clearPins();
    render();
  };
  el('original').onclick = () => {
    if (rank || pins.size) remember();
    clearPins();
    rank = 0;
    render();
  };
  // A drag across many slider positions is one action for Undo.
  let dragging = false, saved = false;
  const slider = el('dealTime');
  slider.onpointerdown = () => { dragging = true; saved = false; };
  slider.onchange = slider.onpointercancel = slider.onlostpointercapture =
    slider.onblur = () => { dragging = false; };
  slider.oninput = () => {
    if (!dragging || !saved) remember();
    saved = true;
    rank = active[+slider.value - 1];
    first = -1;
    render();
  };
  el('showDeal').onclick = () => onReturn(deal(rank));
  return {
    original,
    open(assignment) {
      if (!opened) {
        rank = rankOf(words.map((e) => words.indexOf(assignment.get(e) ?? e)));
        opened = true;
      }
      render();
    },
    paint,
    step,
    spin(dx, dy) {
      yaw += dx * .007;
      pitch += dy * .007;
      paint();
    },
    scale(k) {
      zoom = min(4, max(.45, zoom * k));
      paint();
    },
    reset() {
      zoom = 1;
      yaw = -.23;
      pitch = -1.24;
      paint();
    },
    pick(x, y) {
      const bounds = canvas.getBoundingClientRect();
      x -= bounds.left;
      y -= bounds.top;
      const label = labels.find((b) => x >= b.x - 3 && x <= b.x + b.width + 3 &&
        abs(y - b.y) < min(12, (view.bottom - view.top) / 8));
      if (label) {
        if (label.possible) choose(swapDeal(rank, 0, label.slot));
        return;
      }
      if (x < view.left || x > view.right || y < view.top || y > view.bottom) return;
      let best = Infinity, key;
      for (const n of active) {
        const p = dots[n], d = hypot(x - p[0], y - p[1]);
        if (d < best) {
          best = d;
          key = n;
        }
      }
      if (best < min(14, view.scale * .3) && key !== rank) choose(key);
    },
  };
}
