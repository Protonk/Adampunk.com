const { abs, floor, ceil, round, min, max, log } = Math;
const clamp = (x, a, b) => max(a, min(b, x));
const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();

export function register(book) {
  // Keep the recorded spellings even when the hoop shows a different final deal.
  const turns = book.rounds.slice(9).flat().map((event) => ({
    round: event.round,
    name: event.person.name,
    asked: event.word,
    given: event.given,
    correct: event.correct,
    forms: event.forms.split(', '),
    event,
  }));

  // A line is one cell per letter with one more before every word. Nothing
  // else separates the turns, so an added letter moves all that follow it.
  function line(key) {
    const cells = [];
    turns.forEach((t, i) => {
      cells.push({ word: i, gap: true, key: '·', mark: !i || turns[i - 1].round !== t.round ? t.round : 0 });
      for (const raw of Array.from(t[key].normalize('NFC'))) {
        cells.push({ word: i, raw, ch: raw.toUpperCase(), key: plain(raw) });
      }
    });
    return cells;
  }
  const A = line('asked'), G = line('given');
  const startA = [], startG = [];
  A.forEach((c, i) => c.gap && (startA[c.word] = i));
  G.forEach((c, i) => c.gap && (startG[c.word] = i));
  const lengthA = (i) => (startA[i + 1] ?? A.length) - startA[i] - 1;
  const lengthG = (i) => (startG[i + 1] ?? G.length) - startG[i] - 1;

  // With the given line moved n cells, cell c of the asked line lies over
  // given cell c - n. A run is a stretch of cells that agree. Its length
  // counts letters only.
  const memo = new Map();
  function compare(n) {
    let found = memo.get(n);
    if (found) return found;
    const hit = new Uint8Array(A.length), run = new Uint16Array(A.length);
    let longest = 0, from = 0, count = 0;
    for (let c = 0; c <= A.length; c++) {
      const g = G[c - n];
      if (c < A.length && g && g.key === A[c].key) {
        hit[c] = 1;
        if (!A[c].gap) count++;
      } else {
        for (let k = from; k < c; k++) run[k] = count;
        longest = max(longest, count);
        from = c + 1;
        count = 0;
      }
    }
    // Long runs stand on warm ground. So does the longest, if it is the only one.
    const warm = (c) => run[c] > 7 || (run[c] > 2 && run[c] === longest);
    const cold = [], lit = [[], [], [], [], []], ghost = [], ground = [];
    for (let c = 0; c < A.length; c++) {
      if (hit[c]) lit[run[c] > 20 ? 4 : run[c] > 7 ? 3 : run[c] > 3 ? 2 : run[c] > 1 ? 1 : 0].push(c);
      else cold.push(c);
      if (hit[c] && warm(c)) {
        if (c && hit[c - 1] && warm(c - 1)) ground.at(-1)[1] = c + 1;
        else ground.push([c, c + 1]);
      }
    }
    for (let j = 0; j < G.length; j++) if (!hit[j + n]) ghost.push(j);
    found = { hit, run, longest, cold, lit, ghost, ground };
    memo.set(n, found);
    return found;
  }

  return { turns, A, G, startA, startG, lengthA, lengthG, compare };
}

const ICE = [143, 220, 232], ROSE = [255, 148, 130], GOLD = [255, 208, 122];
const LIT = [
  [245, 218, 154, .72],
  [232, 222, 172, .72],
  [246, 214, 140, .86],
  [255, 208, 122, .95],
  [255, 204, 112, 1],
];
const paint = (c, a) => `rgba(${round(c[0])},${round(c[1])},${round(c[2])},${a.toFixed(3)})`;
const blend = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

export function slip(book, follow) {
  const $ = (id) => document.getElementById(id);
  const panel = $('slip');
  const { turns, A, G, startA, startG, lengthA, lengthG, compare } = register(book);
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const plate = $('plate'), ctx = plate.getContext('2d');
  const loupe = $('loupe'), lens = loupe.getContext('2d');

  const view = { w: 11, h: 13, cols: 34, rows: 38, x: 0, y: 0, reach: 16, peak: 1, W: 0, H: 0, ratio: 1, lw: 0, lh: 54, cw: 12, size: 22 };
  const state = {
    slip: 0,
    speed: 0,
    aim: 0,
    hold: null,
    wheel: 0,
    shown: still.matches ? 1e9 : 0,
    pick: -1,
    said: null,
    began: 0,
    then: 0,
    plan: still.matches ? [] : [[3100, -1], [7200, 0]],
    slow: false,
    touched: false,
  };

  function fit() {
    const box = plate.getBoundingClientRect();
    const W = box.width, H = box.height, ratio = min(3, devicePixelRatio || 1);
    if (!W || !H) {
      state.hold = null;
      state.then = 0;
      return;
    }
    plate.width = round(W * ratio);
    plate.height = round(H * ratio);
    const cells = max(A.length, G.length) + 1, wide = min(W, 1200), tall = H - 44;
    let w = min(22, wide / 26);
    for (; w > 4; w -= .04) {
      if (ceil(cells / floor(wide / w)) * w * 1.17 <= tall) break;
    }
    const cols = floor(wide / w), rows = ceil(cells / cols), h = w * 1.17;
    const reach = 20;
    view.tickWidth = min(w, (wide - 6) / (2 * reach + 1));
    let peak = 1;
    for (let k = -reach; k <= reach; k++) peak = max(peak, compare(k).longest);
    Object.assign(view, { W, H, ratio, w, h, cols, rows, reach, peak, x: (W - cols * w) / 2, y: max(0, (tall - rows * h) / 2) });
    state.aim = clamp(state.aim, -reach, reach);
    plate.setAttribute('aria-valuemin', -reach);
    plate.setAttribute('aria-valuemax', reach);
    plate.setAttribute('aria-valuenow', round(state.slip));
    glass();
    wake();
  }
  // Keep both lines on the same evenly spaced columns. A gap on the
  // upper line must never insert a false space into the lower spelling.
  const centre = (i) => (i - startA[state.pick] - (lengthA(state.pick) + 1) / 2) * view.cw;
  function glass() {
    const lw = $('note').getBoundingClientRect().width;
    if (!lw || state.pick < 0) return;
    const cw = min(15, (lw - 32) / (lengthA(state.pick) + 1));
    Object.assign(view, { lw, cw, size: min(24, cw * 1.72) });
    loupe.width = round(lw * view.ratio);
    loupe.height = round(view.lh * view.ratio);
  }
  function draw(now) {
    const { w, h, cols, rows, x: x0, y: y0, W, H, ratio, reach } = view;
    // The two recorded lines stay still at rest; only a direct gesture moves them.
    const at = state.slip, n = round(at), d = at - n;
    const near = clamp(1 - abs(d) / .46, 0, 1), fuse = near * near * (3 - 2 * near);
    const c = compare(n), size = w * .95, base = h / 2 + size * .345;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0, y0, cols * w, rows * h);
    ctx.clip();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.font = size + 'px Georgia,"Times New Roman",serif';
    ctx.globalCompositeOperation = 'lighter';
    const dotSize = max(1.1, w * .13);
    function glyph(cell, x, y) {
      if (cell.gap) ctx.fillRect(x - dotSize / 2, y - base + h / 2 - dotSize / 2, dotSize, dotSize);
      else ctx.fillText(cell.ch, x, y);
    }
    // A cell that slides past the end of a row enters the next one.
    function put(cell, i, dx, dy = 0) {
      if (i < 0 || i >= state.shown) return;
      const col = i % cols, y = y0 + (i - col) / cols * h + base;
      glyph(cell, x0 + (col + .5 + dx) * w, y + dy);
      if (dx > 0 && col === cols - 1) glyph(cell, x0 + (dx - .5) * w, y + h + dy);
      else if (dx < 0 && !col) glyph(cell, x0 + (cols + .5 + dx) * w, y - h + dy);
    }
    ctx.fillStyle = paint(LIT[4], .085 * fuse);
    for (const [from, to] of c.ground) {
      for (let i = from; i < min(to, state.shown);) {
        const col = i % cols, stop = min(to, state.shown, i - col + cols);
        ctx.fillRect(x0 + col * w, y0 + (i - col) / cols * h + .5, (stop - i) * w, h - 1);
        i = stop;
      }
    }
    // Offset the two inks on disagreements. A match shares a single gold glyph.
    ctx.fillStyle = paint(ICE, .74);
    for (const i of c.cold) if (!A[i].mark) put(A[i], i, 0);
    ctx.fillStyle = paint(ROSE, .72 + .12 * (1 - fuse));
    for (const j of c.ghost) put(G[j], j + n, d, h * .16);
    for (let b = 0; b < 5; b++) {
      const [r, g, bl, alpha] = LIT[b], tone = [r, g, bl], share = 1 - .5 * fuse * fuse;
      ctx.fillStyle = paint(blend(ICE, tone, fuse), (.7 + (alpha - .7) * fuse) * (fuse > .985 ? 1 : share));
      for (const i of c.lit[b]) if (!A[i].mark) put(A[i], i, 0);
      if (fuse > .985) continue;
      ctx.fillStyle = paint(blend(ROSE, tone, fuse), (.6 + (alpha - .6) * fuse) * share);
      for (const i of c.lit[b]) put(G[i - n], i, d);
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.font = '600 ' + w * .62 + 'px -apple-system,BlinkMacSystemFont,"Helvetica Neue",sans-serif';
    ctx.fillStyle = 'rgba(255,218,146,.92)';
    for (const i of startA) {
      if (A[i].mark && i < state.shown) {
        const col = i % cols;
        ctx.fillText(A[i].mark, x0 + (col + .5) * w, y0 + (i - col) / cols * h + h / 2 + w * .22);
      }
    }
    if (state.pick >= 0) {
      // The asked word is ruled below and the given one above.
      const rule = (from, length, dx, lift, color) => {
        ctx.fillStyle = color;
        for (let k = 1; k <= length; k++) {
          const i = from + k, col = ((i % cols) + cols) % cols;
          if (i >= 0) ctx.fillRect(x0 + (col + dx) * w + .5, y0 + (i - col) / cols * h + lift, w - 1, 1.2);
        }
      };
      rule(startA[state.pick], lengthA(state.pick), 0, h - 1.4, 'rgba(143,220,232,.95)');
      rule(startG[state.pick] + n, lengthG(state.pick), d, .2, 'rgba(255,148,130,.95)');
    }
    ctx.restore();
    // The scale gives the longest run at each position on a logarithmic height.
    const pitch = view.tickWidth;
    const mid = x0 + cols * w / 2, foot = y0 + rows * h + 33, top = log(1 + view.peak);
    ctx.fillStyle = 'rgba(187,214,227,.22)';
    ctx.fillRect(mid - (reach + .5) * pitch, foot, (2 * reach + 1) * pitch, 1);
    for (let k = -reach; k <= reach; k++) {
      const tall = 2 + 22 * log(1 + compare(k).longest) / top;
      ctx.fillStyle = k === n ? paint(LIT[4], .55 + .45 * fuse) : 'rgba(153,176,189,.5)';
      ctx.fillRect(mid + k * pitch - 1.1, foot - tall, 2.2, tall);
      if (k % 5 === 0) {
        ctx.fillStyle = 'rgba(153,176,189,.55)';
        ctx.fillRect(mid + k * pitch - .5, foot + 1, 1, k ? 3 : 5);
      }
    }
    const px = mid + clamp(at, -reach - .6, reach + .6) * pitch;
    ctx.fillStyle = '#ffda92';
    ctx.beginPath();
    ctx.moveTo(px, foot + 2);
    ctx.lineTo(px - 4.2, foot + 9.5);
    ctx.lineTo(px + 4.2, foot + 9.5);
    ctx.fill();
    if (state.pick >= 0) {
      if (state.caption !== state.pick || state.said !== n) caption(n);
      magnify(n, d, fuse, c);
    }
    if (state.said !== n) {
      state.said = n;
      const where = n ? (n < 0 ? '← ' : '→ ') + abs(n) + (abs(n) === 1 ? ' letter' : ' letters') : 'No slip';
      const amount = c.longest + (c.longest === 1 ? ' letter' : ' letters') + ' in a row';
      $('gauge').innerHTML = `<b>${where}</b><span>${amount}</span>`;
      plate.setAttribute('aria-valuenow', n);
      const selected = state.pick >= 0 ? 'Round ' + turns[state.pick].round + ', ' + turns[state.pick].name + ', asked ' + turns[state.pick].asked + '. ' : '';
      const displacement = n ? abs(n) + (n < 0 ? ' left' : ' right') : 'No slip';
      plate.setAttribute('aria-valuetext', selected + displacement + ', ' + amount);
    }
  }

  // The same two lines around the chosen word, straightened out at reading size.
  function magnify(n, d, fuse, c) {
    const { lw, lh, ratio, size } = view;
    lens.setTransform(ratio, 0, 0, ratio, 0, 0);
    lens.clearRect(0, 0, lw, lh);
    lens.textAlign = 'center';
    lens.textBaseline = 'alphabetic';
    lens.font = 'italic ' + size + 'px Georgia,"Times New Roman",serif';
    const mark = (cell, x, y, color, alpha) => {
      alpha *= clamp((lw / 2 - abs(x)) / (size * 1.5), 0, 1);
      if (alpha <= 0) return;
      lens.fillStyle = paint(color, alpha);
      if (cell.gap) lens.fillRect(lw / 2 + x - 1.4, y - size * .28, 2.8, 2.8);
      else lens.fillText(cell.raw, lw / 2 + x, y, view.cw * .97);
    };
    const middle = startA[state.pick] + 1 + lengthA(state.pick) / 2, half = ceil(lw / view.cw / 2) + 6;
    for (let i = floor(middle - half); i <= middle + half; i++) {
      const a = A[i], hit = a && c.hit[i], x = centre(i);
      const own = a && a.word === state.pick && !a.gap ? 1 : .42;
      if (a) mark(a, x, 20, hit ? blend(ICE, GOLD, fuse) : ICE, own);
      const g = G[i - n];
      if (g && state.lower >= 0) {
        const intensity = g.word === state.lower && !g.gap ? 1 : .32;
        mark(g, x + d * view.cw, 45, hit ? blend(ROSE, GOLD, fuse) : ROSE, intensity);
      }
    }
  }

  let frame = 0;
  function tick(now) {
    frame = 0;
    if (panel.hidden) return;
    state.began ||= now;
    const dt = min(.05, (now - (state.then || now)) / 1000);
    state.then = now;
    const clock = now - state.began;
    if (state.shown < 1e9) {
      state.shown = A.length * (1 - (1 - min(1, clock / 1700)) ** 2.4) + 1;
      if (clock >= 1700) state.shown = 1e9;
    }
    if (state.plan.length && clock > state.plan[0][0]) {
      state.aim = state.plan.shift()[1];
      state.slow = true;
    }
    const wheeling = now - state.wheel < 140;
    if (!state.hold && !wheeling) {
      if (still.matches) {
        state.slip = state.aim;
        state.speed = 0;
      } else {
        const pull = state.slow ? 4.2 : 17;
        state.speed += (-pull * pull * (state.slip - state.aim) - 2 * pull * state.speed) * dt;
        state.slip += state.speed * dt;
        if (abs(state.slip - state.aim) < .002 && abs(state.speed) < .02) {
          state.slip = state.aim;
          state.speed = 0;
          state.slow = false;
        }
      }
    }
    draw(now);
    if (state.plan.length || state.shown < 1e9 || state.slip !== state.aim || state.hold || wheeling) wake();
    else state.then = 0;
  }
  function wake() {
    if (!frame && !document.hidden && !panel.hidden) frame = requestAnimationFrame(tick);
  }
  function mine() {
    state.touched = true;
    state.plan.length = 0;
    state.slow = false;
    state.shown = 1e9;
  }
  function intro() {
    if (still.matches || state.touched || panel.hidden) return;
    state.began = 0;
    state.then = 0;
    state.slip = state.aim = state.speed = 0;
    state.slow = false;
    state.shown = 0;
    state.plan = [[3100, -1], [7200, 0]];
    wake();
  }
  // Past the ends of the scale the line stretches and comes back.
  const soft = (x) => {
    const r = view.reach;
    return abs(x) <= r ? x : Math.sign(x) * (r + (abs(x) - r) * .22);
  };
  function settle(to) {
    state.aim = clamp(round(to), -view.reach, view.reach);
    wake();
  }

  // The upper row belongs to the chosen turn. On the lower row give
  // full ink only to the word nearest the middle of the selected span.
  function caption(n) {
    const i = state.caption = state.pick, t = turns[i];
    let distance = Infinity;
    state.lower = -1;
    for (let j = startA[i] + 1; j <= startA[i] + lengthA(i); j++) {
      const cell = G[j - n];
      if (cell && !cell.gap && abs(centre(j)) < distance) {
        state.lower = cell.word;
        distance = abs(centre(j));
      }
    }
    const u = turns[state.lower], same = state.lower === i;
    const label = (v) => 'Round ' + v.round + ' · ' + v.name;
    $('slipWho').textContent = label(t) + ' →';
    $('slipWho').setAttribute('aria-label', 'Open ' + label(t) + ' on the hoop, asked ' + t.asked + '.');
    $('slipWho').onclick = () => follow?.(t.event);
    $('slipWho').classList.toggle('ask', !same);
    $('slipGuide').classList.toggle('giv', !same);
    const others = t.forms.filter((f) => f !== t.asked);
    $('slipGuide').textContent = !same
      ? (u ? label(u) : 'No spelling here')
      : t.correct && others.length ? 'Also ' + others.join(', ') : 'Tap name to follow';
    loupe.setAttribute('aria-label', label(t) + ', asked ' + t.asked + '. ' +
      (u ? label(u) + ', gave ' + u.given + '.' : 'No spelling at this alignment.'));
  }
  function choose(word) {
    state.pick = word;
    state.caption = -1;
    const t = turns[word];
    $('words').hidden = !!t;
    $('closeWord').hidden = $('slipWho').hidden = loupe.hidden = !t;
    $('slipGuide').classList.remove('giv');
    $('slipGuide').textContent = 'Drag sideways · Tap a word';
    $('slipTurn').value = t ? String(word) : '';
    const n = round(state.slip), result = compare(n);
    plate.setAttribute('aria-valuetext', (t ? 'Round ' + t.round + ', ' + t.name + ', asked ' + t.asked + '. ' : '') +
      (n ? abs(n) + (abs(n) === 1 ? ' letter' : ' letters') + (n < 0 ? ' left' : ' right') : 'No slip') + ', ' + result.longest +
      (result.longest === 1 ? ' letter' : ' letters') + ' in a row');
    if (t) {
      glass();
      caption(round(state.slip));
    }
    wake();
  }
  function nudge(direction) {
    mine();
    state.speed = 0;
    settle(state.aim + direction);
  }
  function tap(e) {
    const { w, h, cols, rows, x: x0, y: y0 } = view, box = plate.getBoundingClientRect();
    const x = e.clientX - box.left, y = e.clientY - box.top;
    if (y > y0 + rows * h + 2) {
      settle((x - (x0 + cols * w / 2)) / view.tickWidth);
      return;
    }
    // Stop the opening motion on the closest notch at the instant of the tap.
    state.speed = 0;
    settle(state.slip);
    const col = floor((x - x0) / w), row = floor((y - y0) / h);
    const cell = col >= 0 && col < cols && row >= 0 ? A[row * cols + col] : null;
    choose(cell && cell.word !== state.pick ? cell.word : -1);
  }

  // One finger moves the given line. The cell under it sets the distance.
  function grip(node, pitch, tapped) {
    node.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary || (e.button != null && e.button !== 0)) return;
      if (node === $('read') && e.target.closest('button,select,input,a')) return;
      if (state.hold) return;
      try {
        node.setPointerCapture(e.pointerId);
      } catch {
        // A pointer that cannot be captured still drags while it stays inside.
      }
      if (state.plan.length || state.slow) {
        state.speed = 0;
        settle(state.slip);
      }
      state.hold = { node, id: e.pointerId, x: e.clientX, from: state.slip, moved: false };
      mine();
    });
    node.addEventListener('pointermove', (e) => {
      const hold = state.hold;
      if (!hold || hold.node !== node || e.pointerId !== hold.id) return;
      if (!hold.moved) {
        if (abs(e.clientX - hold.x) < 5) return;
        hold.moved = true;
        state.speed = 0;
      }
      state.slip = soft(hold.from + (e.clientX - hold.x) / pitch());
      wake();
    });
    const release = (e) => {
      const hold = state.hold;
      if (!hold || hold.node !== node || e.pointerId !== hold.id) return;
      state.hold = null;
      if (!hold.moved) {
        if (e.type === 'pointerup') tapped?.(e);
        wake();
        return;
      }
      state.speed = 0;
      settle(state.slip);
    };
    node.addEventListener('pointerup', release);
    node.addEventListener('pointercancel', release);
    node.addEventListener('lostpointercapture', release);
  }
  grip(plate, () => view.w, tap);
  grip($('read'), () => state.pick < 0 ? view.w : view.cw);
  $('closeWord').onclick = () => {
    choose(-1);
    plate.focus({ preventScroll: true });
  };
  $('slipTurn').addEventListener('change', () => {
    mine();
    settle(state.slip);
    const value = $('slipTurn').value;
    mine();
    if (value === '') choose(-1);
    else {
      choose(Number(value));
      $('slipWho').focus({ preventScroll: true });
    }
  });
  for (const [id, direction] of [['earlier', -1], ['later', 1]]) {
    $(id).addEventListener('click', () => nudge(direction));
  }

  plate.addEventListener('wheel', (e) => {
    const dx = abs(e.deltaX) > abs(e.deltaY) ? e.deltaX : e.shiftKey ? e.deltaY : 0;
    if (!dx) return;
    e.preventDefault();
    mine();
    state.slip = soft(state.slip - dx / view.w * .5);
    state.speed = 0;
    state.aim = clamp(round(state.slip), -view.reach, view.reach);
    state.wheel = performance.now();
    wake();
  }, { passive: false });
  addEventListener('keydown', (e) => {
    if (panel.hidden || document.querySelector('dialog[open]') || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target === $('slipTurn')) return;
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowDown: -1, ArrowUp: 1 }[e.key];
    if (step) settle(state.aim + step);
    else if (e.key === 'Home') settle(-view.reach);
    else if (e.key === 'End') settle(view.reach);
    else if (e.key === '0') settle(0);
    else if (e.key === 'PageUp') settle(state.aim + 5);
    else if (e.key === 'PageDown') settle(state.aim - 5);
    else if (e.key === 'Escape') {
      choose(-1);
      $('slipTurn').focus({ preventScroll: true });
    }
    else return;
    mine();
    e.preventDefault();
  });
  document.addEventListener('visibilitychange', () => {
    state.then = 0;
    wake();
  });
  still.addEventListener('change', () => {
    if (still.matches) {
      state.plan.length = 0;
      state.shown = 1e9;
      state.speed = state.wheel = 0;
      settle(state.slip);
    } else intro();
    state.then = 0;
    wake();
  });
  new MutationObserver(() => {
    state.then = 0;
    if (panel.hidden) state.began = 0;
    else intro();
  }).observe(panel, { attributes: true, attributeFilter: ['hidden'] });
  new ResizeObserver(fit).observe($('stage'));
  const selector = $('slipTurn');
  selector.onpointerdown = () => {
    mine();
    settle(state.slip);
  };
  for (const [i, t] of turns.entries()) {
    const option = document.createElement('option');
    option.value = String(i);
    option.textContent = 'Round ' + t.round + ' · ' + t.name + ' · ' + t.asked;
    selector.append(option);
  }
  selector.setAttribute('aria-description', 'Recorded spellings. Accents are ignored when comparing letters.');
  fit();
}
