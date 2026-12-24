const { abs, floor, ceil, round, min, max, sin, log } = Math;
const clamp = (x, a, b) => max(a, min(b, x));
const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();

export function register(book) {
  // Use the same printed turns and accepted variants as the hoop, before any redeal.
  const turns = book.rounds.slice(9).flat().map((event) => ({
    round: event.round,
    name: event.person.name,
    asked: event.word,
    given: event.given,
    correct: event.correct,
    forms: event.forms.split(', '),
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
  [208, 224, 210, .56],
  [232, 222, 172, .72],
  [246, 214, 140, .86],
  [255, 208, 122, .95],
  [255, 204, 112, 1],
];
const paint = (c, a) => `rgba(${round(c[0])},${round(c[1])},${round(c[2])},${a.toFixed(3)})`;
const blend = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

export function slip(book) {
  const $ = (id) => document.getElementById(id);
  const panel = $('slip');
  const { turns, A, G, startA, startG, lengthA, lengthG, compare } = register(book);
  const last = turns.at(-1).round;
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
    rest: 0,
    shown: still.matches ? 1e9 : 0,
    pick: -1,
    said: null,
    began: 0,
    then: 0,
    drawn: 0,
    plan: still.matches ? [] : [[3100, -1], [7200, 0]],
    slow: false,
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
    const cells = max(A.length, G.length) + 1, wide = min(W, 900), tall = H - 44;
    let w = min(22, wide / 26);
    for (; w > 4; w -= .04) {
      if (ceil(cells / floor(wide / w)) * w * 1.17 <= tall) break;
    }
    const cols = floor(wide / w), rows = ceil(cells / cols), h = w * 1.17;
    const reach = min(20, floor((cols - 1) / 2));
    let peak = 1;
    for (let k = -reach; k <= reach; k++) peak = max(peak, compare(k).longest);
    Object.assign(view, { W, H, ratio, w, h, cols, rows, reach, peak, x: (W - cols * w) / 2, y: max(0, (tall - rows * h) / 2) });
    state.aim = clamp(state.aim, -reach, reach);
    plate.setAttribute('aria-valuemin', -reach);
    plate.setAttribute('aria-valuemax', reach);
    glass();
    wake();
  }
  // In the glass the asked line is set as running text. Each given letter
  // rides on the column of the asked letter it lies over.
  const column = { from: 0, at: [], pitch: 12 };
  const centre = (i) => {
    const { from, at, pitch } = column, k = i - from;
    return k < 0 ? at[0] + k * pitch : k >= at.length ? at.at(-1) + (k - at.length + 1) * pitch : at[k];
  };
  function glass() {
    state.caption = -1;
    const lw = $('note').getBoundingClientRect().width;
    if (!lw || state.pick < 0) return;
    const size = clamp(lw / 16, 21, 24), first = startA[state.pick] + 1, count = lengthA(state.pick);
    Object.assign(view, { lw, size });
    loupe.width = round(lw * view.ratio);
    loupe.height = round(view.lh * view.ratio);
    lens.font = 'italic ' + size + 'px Georgia,"Times New Roman",serif';
    const from = max(0, first - 48), edges = [0];
    for (let i = from; i < min(A.length, first + count + 48); i++) {
      edges.push(edges.at(-1) + (A[i].gap ? size * .62 : lens.measureText(A[i].raw).width + size * .035));
    }
    const middle = (edges[first - from] + edges[first - from + count]) / 2;
    column.from = from;
    column.at = edges.slice(1).map((right, k) => (edges[k] + right) / 2 - middle);
    column.pitch = view.cw = edges.at(-1) / (edges.length - 1);
  }

  function draw(now) {
    const { w, h, cols, rows, x: x0, y: y0, W, H, ratio, reach } = view;
    // Letters in register rest. The given letters that meet nothing keep drifting.
    const at = state.slip, n = round(at), d = at - n, drift = state.rest * .12 * sin(now / 860);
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
    function put(cell, i, dx) {
      if (i < 0 || i >= state.shown) return;
      const col = i % cols, y = y0 + (i - col) / cols * h + base;
      glyph(cell, x0 + (col + .5 + dx) * w, y);
      if (dx > 0 && col === cols - 1) glyph(cell, x0 + (dx - .5) * w, y + h);
      else if (dx < 0 && !col) glyph(cell, x0 + (cols + .5 + dx) * w, y - h);
    }
    ctx.fillStyle = paint(LIT[4], .085 * fuse);
    for (const [from, to] of c.ground) {
      for (let i = from; i < min(to, state.shown);) {
        const col = i % cols, stop = min(to, state.shown, i - col + cols);
        ctx.fillRect(x0 + col * w, y0 + (i - col) / cols * h + .5, (stop - i) * w, h - 1);
        i = stop;
      }
    }
    // The given line rests faint where it does not meet, and lifts as it moves.
    ctx.fillStyle = paint(ICE, .74);
    for (const i of c.cold) if (!A[i].mark) put(A[i], i, 0);
    ctx.fillStyle = paint(ROSE, .25 + .5 * (1 - fuse));
    for (const j of c.ghost) put(G[j], j + n, d + drift);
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
    const mid = x0 + cols * w / 2, foot = y0 + rows * h + 33, top = log(1 + view.peak);
    ctx.fillStyle = 'rgba(187,214,227,.22)';
    ctx.fillRect(mid - (reach + .5) * w, foot, (2 * reach + 1) * w, 1);
    for (let k = -reach; k <= reach; k++) {
      const tall = 2 + 22 * log(1 + compare(k).longest) / top;
      ctx.fillStyle = k === n ? paint(LIT[4], .55 + .45 * fuse) : 'rgba(153,176,189,.5)';
      ctx.fillRect(mid + k * w - 1.1, foot - tall, 2.2, tall);
      if (k % 5 === 0) {
        ctx.fillStyle = 'rgba(153,176,189,.55)';
        ctx.fillRect(mid + k * w - .5, foot + 1, 1, k ? 3 : 5);
      }
    }
    const px = mid + clamp(at, -reach - .6, reach + .6) * w;
    ctx.fillStyle = '#ffda92';
    ctx.beginPath();
    ctx.moveTo(px, foot + 2);
    ctx.lineTo(px - 4.2, foot + 9.5);
    ctx.lineTo(px + 4.2, foot + 9.5);
    ctx.fill();
    if (state.pick >= 0) {
      if (state.caption !== state.pick || state.said !== n) caption(n);
      magnify(n, d, drift, fuse, c);
    }
    if (state.said !== n) {
      state.said = n;
      const where = n ? abs(n) + (n < 0 ? ' left' : ' right') : 'No slip';
      const amount = c.longest + (c.longest === 1 ? ' letter' : ' letters') + ' in a row';
      $('gauge').innerHTML = `<b>${where}</b> · ${amount}`;
      plate.setAttribute('aria-valuenow', n);
      plate.setAttribute('aria-valuetext', where + ', ' + amount);
    }
  }

  // The same two lines around the chosen word, straightened out at reading size.
  function magnify(n, d, drift, fuse, c) {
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
      else lens.fillText(cell.raw, lw / 2 + x, y);
    };
    const middle = startA[state.pick] + 1 + lengthA(state.pick) / 2, half = ceil(lw / column.pitch / 2) + 6;
    for (let i = floor(middle - half); i <= middle + half; i++) {
      const a = A[i], g = G[i - n], hit = a && c.hit[i], x = centre(i);
      const own = a && a.word === state.pick && !a.gap ? 1 : .42;
      if (a) mark(a, x, 20, hit ? blend(ICE, GOLD, fuse) : ICE, own);
      const givenAlpha = g && g.word === state.lower && !g.gap ? 1 : .32;
      const move = hit ? d : d + drift;
      if (g) mark(g, x + (centre(i + Math.sign(move)) - x) * abs(move), 45, hit ? blend(ROSE, GOLD, fuse) : ROSE, givenAlpha);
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
    const calm = !state.hold && !wheeling && state.slip === state.aim &&
      state.shown === 1e9 && !still.matches;
    state.rest = clamp(state.rest + (calm ? dt / 1.6 : -dt * 6), 0, 1);
    // At rest the drift is slow enough for twenty frames a second.
    if (!calm || now - state.drawn > 45) {
      state.drawn = now;
      draw(now);
    }
    if (!still.matches || state.slip !== state.aim || state.hold || wheeling) wake();
    else state.then = 0;
  }
  function wake() {
    if (!frame && !document.hidden && !panel.hidden) frame = requestAnimationFrame(tick);
  }
  function mine() {
    state.plan.length = 0;
    state.slow = false;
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
    $('slipWho').textContent = label(t) + (same && t.round === last ? ' · Co-champion' : '');
    $('slipWho').classList.toggle('ask', !same);
    $('slipGuide').classList.toggle('giv', !same);
    const others = t.forms.filter((f) => f !== t.asked);
    $('slipGuide').textContent = !same ? (u ? label(u) : '—') :
      t.correct && others.length ? 'Also ' + others.join(', ') : 'Drag sideways · Tap a word';
    loupe.setAttribute('aria-label', label(t) + ', asked ' + t.asked + '. ' +
      (u ? label(u) + ', gave ' + u.given + '.' : 'No spelling underneath.'));
  }
  function choose(word) {
    state.pick = word;
    state.caption = -1;
    const t = turns[word];
    $('words').hidden = !!t;
    $('slipWho').hidden = loupe.hidden = !t;
    $('slipGuide').classList.remove('giv');
    $('slipGuide').textContent = 'Drag sideways · Tap a word';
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
      nudge(x < x0 + cols * w / 2 + state.slip * w ? -1 : 1);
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
  }
  grip(plate, () => view.w, tap);
  grip($('read'), () => state.pick < 0 ? view.w : view.cw, (e) => {
    const box = $('read').getBoundingClientRect();
    nudge(e.clientX < box.left + box.width / 2 ? -1 : 1);
  });
  for (const [id, direction] of [['earlier', -1], ['later', 1]]) {
    $(id).addEventListener('click', (event) => {
      if (event.detail === 0) nudge(direction);
    });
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
    if (panel.hidden || e.metaKey || e.ctrlKey || e.altKey) return;
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowDown: -1, ArrowUp: 1 }[e.key];
    if (step) settle(state.aim + step);
    else if (e.key === 'Home') settle(0);
    else if (e.key === 'Escape') choose(-1);
    else return;
    mine();
    e.preventDefault();
  });
  document.addEventListener('visibilitychange', () => {
    state.then = 0;
    wake();
  });
  new ResizeObserver(fit).observe($('stage'));
  fit();
}
