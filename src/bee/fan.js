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
  const field = document.createElement('canvas'), gl = makeInk(field);
  const frozen = document.createElement('canvas');
  const base = (gl ? frozen : field).getContext('2d');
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
    dots = [],
    labels = [],
    zoom = 1;
  panel.innerHTML = `
    <div class="deal-list">
      <div class="small">Round 20 · <span id="known"></span></div>
      <div id="pairings"></div>
      <div class="pair-help" id="pairHelp">Tap two words to swap · ○ to pin</div>
    </div>
    <div id="dealControls">
      <div class="bar">
        <div><b id="dealNo"></b> <span id="of"></span></div>
        <div id="dealActions"><button id="unpin">Clear pins</button><button id="random" aria-label="Random deal">Random</button><button id="original">Original</button></div>
      </div>
      <div class="transport">
        <button id="prevDeal" aria-label="Previous deal">‹</button>
        <input type="range" min="0" max="40319" step="1" id="dealTime" aria-label="Deal number within selection"/>
        <button id="nextDeal" aria-label="Next deal">›</button>
        <button id="showDeal">On lantern ↗</button>
      </div>
    </div>`;
  function prepare() {
    const w = canvas.clientWidth, h = canvas.clientHeight, ratio = min(2, devicePixelRatio || 1);
    const shallow = h < 540, phone = w <= 740 && !shallow;
    const top = document.querySelector('header').getBoundingClientRect().bottom + (phone ? 6 : 0);
    const bottom =
      (phone ? panel.querySelector('.deal-list') : el('dealControls')).getBoundingClientRect().top -
      6;
    const x = phone ? w * .5 : shallow ? w * .71 : w * .664, y = (top + bottom) / 2;
    const scale = zoom * max(9, min(phone ? w * .14 : w * .094, (bottom - top) / 6.36));
    const c = cos(yaw), s = sin(yaw), cp = cos(pitch), sp = sin(pitch);
    view = { w, h, ratio, x, y, scale, c, s, cp, sp, phone, shallow, top, bottom };
    if (!prepared) {
      gl?.load(blossom);
      prepared = true;
    }
    const key = [w, h, top, bottom, zoom, yaw, pitch, pins.size].join('/');
    if (cacheKey === key) return;
    cacheKey = key;
    if (field.width !== Math.round(w * ratio) || field.height !== Math.round(h * ratio)) {
      field.width = Math.round(w * ratio);
      field.height = Math.round(h * ratio);
    }
    if (gl) {
      gl.draw(view, false, [0, 0, 0], pins.size ? [.07, .13, .175] : [.26, .69, .84]);
      frozen.width = field.width;
      frozen.height = field.height;
      base.drawImage(field, 0, 0);
    } else {
      base.setTransform(ratio, 0, 0, ratio, 0, 0);
      base.clearRect(0, 0, w, h);
      base.lineWidth = .66;
      base.strokeStyle = '#6bd8ff';
      for (const branch of blossom.branches) {
        base.globalAlpha = (pins.size ? .18 : 1) * [.9, .23, .085][branch.level];
        base.beginPath();
        trace(base, branch);
        base.stroke();
      }
    }
    dots = blossom.tips.map((p) => project(...p));
  }
  function project(x, y, z) {
    const v = view, radial = v.s * x + v.c * y;
    const scale = v.scale * 12 / (12 - v.cp * radial - v.sp * z);
    return [v.x + scale * (v.c * x - v.s * y), v.y - scale * (v.cp * z - v.sp * radial)];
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
    if (panel.hidden) return;
    prepare();
    const { w, phone, x, y, h, top, bottom, shallow } = view;
    ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(gl ? frozen : field, 0, 0, w, h);
    const pinned = !!pins.size;
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = ['#67d6ef', '#c2a7ff', '#88e6c1', '#8fadff'][i % 4];
      ctx.globalAlpha = pinned ? .67 : .28;
      const sz = pinned ? 1.5 : 1;
      for (let at = 0; at < active.length; at++) {
        const n = active[at];
        if (Math.floor(n / 5040) !== i) continue;
        const dot = dots[n];
        ctx.fillRect(dot[0], dot[1], sz, sz);
      }
    }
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
    ctx.globalCompositeOperation = 'source-over';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#081320';
    labels = [];
    const perm = deal(rank);
    for (let i = 0; i < 8; i++) {
      const [cx, cy] = dots[i * 5040 + 3 * 720 + 14 * 24];
      const t = words[i].word;
      ctx.font = (phone || shallow ? 'italic 12px' : 'italic 17px') + ' Georgia,serif';
      ctx.fillStyle = perm[0] === i ? '#ffdb90' : '#c6dae3';
      const l = cx < x ? cx - ctx.measureText(t).width - 4 : cx + 4;
      const tx = max(5, min(l, w - ctx.measureText(t).width - 6)), ty = cy + (cy < y ? -10 : 10);
      if (ty > top && ty < bottom && tx > (phone ? 0 : w * .32)) {
        const slot = perm.indexOf(i);
        const possible = (!pins.has(0) && !pins.has(slot)) || !slot;
        if (possible) labels.push({ x: tx, y: ty, width: ctx.measureText(t).width, slot });
        ctx.globalAlpha = possible ? 1 : .37;
        ctx.strokeText(t, tx, ty);
        ctx.fillText(t, tx, ty);
      }
    }
  }
  function render() {
    const perm = deal(rank), n = matching(rank);
    el('known').textContent = rank === 0 ? 'Original' : (8 - n) + ' outcomes unknown';
    el('dealNo').textContent = (active.indexOf(rank) + 1).toLocaleString('en-US');
    el('of').textContent = 'of ' + active.length.toLocaleString('en-US');
    el('dealTime').max = active.length - 1;
    el('dealTime').value = active.indexOf(rank);
    el('dealTime').disabled = active.length === 1;
    el('unpin').disabled = !pins.size;
    el('random').disabled = active.length === 1;
    el('pairHelp').textContent = first < 0
      ? 'Tap two words to swap · ○ to pin'
      : 'Choose a second word';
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
      word.disabled = pins.has(i);
    }
    paint();
  }
  function choose(n) {
    rank = n;
    first = -1;
    render();
  }
  for (let i = 0; i < 8; i++) {
    const row = document.createElement('div');
    row.innerHTML = '<button></button><span></span><button></button>';
    row.children[0].onclick = () => {
      if (pins.has(i)) pins.delete(i);
      else pins.set(i, deal(rank)[i]);
      active = activeRanks(pins);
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
    active = activeRanks();
    first = -1;
  }
  const step = (n) => choose(active[(active.indexOf(rank) + active.length + n) % active.length]);
  el('prevDeal').onclick = () => step(-1);
  el('nextDeal').onclick = () => step(1);
  el('random').onclick = () => step(1 + Math.floor(Math.random() * (active.length - 1)));
  el('unpin').onclick = () => {
    clearPins();
    render();
  };
  el('original').onclick = () => {
    clearPins();
    choose(0);
  };
  el('dealTime').oninput = (e) => choose(active[+e.target.value]);
  el('showDeal').onclick = () => onReturn(deal(rank));
  return {
    open(assignment) {
      clearPins();
      rank = rankOf(words.map((e) => words.indexOf(assignment.get(e) ?? e)));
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
      const label = labels.find((b) => x >= b.x - 5 && x <= b.x + b.width + 5 && abs(y - b.y) < 12);
      if (label) {
        choose(swapDeal(rank, 0, label.slot));
        return;
      }
      let best = Infinity, key;
      for (const n of active) {
        const p = dots[n], d = hypot(x - p[0], y - p[1]);
        if (d < best) {
          best = d;
          key = n;
        }
      }
      if (best < 30) choose(key);
    },
  };
}
