import { cylinder } from '../chess/spiral/flow.js';
import { turn } from '../chess/spiral/pose.js';
const { cos, sin, PI, min, max } = Math;
const tau = 2 * PI, flow = cylinder(.68);
const gold = '#ffc36b', pale = '#ffdf99', rose = '#ff8e7b', ice = '#a0ede9';
const mix = (a, b, t) => a + (b - a) * t;
export function opening(phone) {
  return turn(turn([[1, 0, 0], [0, 1, 0], [0, 0, 1]], 0, -1.04), 0, 0, phone ? .24 : 1.01);
}
// One place per speller, assigned just once. Keep a vacancy when they go.
// Adjacent tiers step over half a seat as on a Schwarz lantern.
export function shape(book, start, assignment) {
  const roster = book.rounds[start === 9 ? 9 : 2],
    slots = new Map(roster.map((e, i) => [e.number, i]));
  const points = [], lines = [], rim = [], posts = [], crown = [];
  const first = start === 9 ? 9 : 2, full = first === 2;
  const changed = assignment.keys().next().value?.round ?? 21;
  const height = (r) => full ? -2.97 + 5.94 * (r - 1) / 19 : -2.64 + 5.28 * (r - 9) / 11;
  const pos = (az, z, r) => {
    const [x, y] = flow.center(z);
    return [r * cos(az) + x, r * sin(az) + y, z];
  };
  for (let r = first; r <= Math.min(20, changed); r++) {
    const ring = [];
    for (const e of book.rounds[r]) {
      if (!e.person) continue;
      const card = assignment.get(e) ?? e;
      const slot = slots.get(e.number), phase = slot / slots.size;
      const az = tau * (phase + ((r - first) % 2) * .5 / slots.size) + .24;
      const len = Array.from(card.word).length;
      const radius = 1.02 + .033 * len;
      const z = height(r);
      const p = { e, card, slot, az, z, radius, phase, xyz: pos(az, z, radius) };
      if (card !== e) p.recorded = pos(az, z, 1.02 + .033 * Array.from(e.word).length);
      const last = points[points.length - 1];
      // An uninterrupted strand follows speaking order across the seam
      // between rounds. No crossing over a missing or reassigned outcome.
      if (last && e.correct && last.e.correct && r < changed && r > 3) {
        p.arc = [];
        let sweep = az - last.az;
        if (sweep <= 0) sweep += tau;
        const steps = Math.ceil(sweep * 12) + 3;
        for (let j = 0; j <= steps; j++) {
          const f = j / steps;
          p.arc.push(
            pos(
              last.az + sweep * f,
              mix(last.z, z, f),
              mix(last.radius, radius, f) + .054 * sin(PI * f),
            ),
          );
        }
      }
      if (r === 20) {
        // Always frame the recorded crown, even when a deal removes the
        // eight fringes from the drawing. Restore then keeps the same lens.
        const original = Array.from(e.word).length;
        const fringe = Array.from({ length: original }, (_, i) => {
          const f = (i + .5) / original - .5;
          return Array.from({ length: 11 }, (_, j) => {
            const u = j / 10;
            return pos(
              az + u * (.12 + f * .34),
              z + u * (.53 + .23 * cos(f * 5)),
              1.02 + .033 * original + .08 * u + .21 * f * u * u,
            );
          });
        });
        crown.push({ e, fringe });
        if (changed === 21) p.fringe = fringe;
      }
      ring.push(p);
      points.push(p);
    }
    rim.push(ring);
  }
  for (const p of points) {
    const { e, slot, z, az, radius } = p, prev = posts[slot];
    p.prev = prev;
    const [pa, pz, pr] = prev
      ? [prev.az, prev.z, prev.radius]
      : [az, z - (full ? .31 : .48), radius * .93];
    // A comb of letter strokes bridges consecutive calls. Offset the
    // threads on the chord and lift the middle according to each letter.
    const letters = Array.from(p.card.word);
    const count = full && e.round <= 3 ? 1 : letters.length;
    const width = full ? (e.round < 4 ? .006 : .125) : .33;
    const strands = [];
    for (let k = 0; k < count; k++) {
      const f = (k + .5) / count - .5, poly = [];
      const bend = (letters[k].toLowerCase().codePointAt(0) % 26) / 26;
      for (let i = 0; i <= 10; i++) {
        const u = i / 10, m = sin(PI * u);
        poly.push(
          pos(
            mix(pa, az, u) + width * f * (.44 + 1.04 * m) + .065 * m,
            mix(pz, z, u),
            mix(pr, radius, u) + m * (.036 + .08 * bend),
          ),
        );
      }
      strands.push(poly);
    }
    const core = [];
    for (let i = 0; i <= 14; i++) {
      const u = i / 14;
      core.push(
        pos(
          mix(pa, az, u) + .06 * sin(PI * u),
          mix(pz, z, u),
          mix(pr, radius, u) + .07 * sin(PI * u),
        ),
      );
    }
    lines.push({ p, prev, core, strands });
    if (prev && (e.round > 3 || !full)) {
      const idx = (slot + ((e.round - first) % 2 ? 1 : -1) + slots.size) % slots.size;
      const other = posts[idx]?.e.round === e.round ? posts[idx].prev : posts[idx];
      if (other && other.e.round === e.round - 1) p.facet = other;
    }
    posts[slot] = p;
  }
  // One shared written test. These small arcs form the rim above the
  // individual strands. Their widths depend on the number of characters.
  let cursor = 0;
  const total = book.rounds[1].reduce((a, e) => a + e.word.length + 3, 0);
  const written = full
    ? book.rounds[1].map((e) => {
      const span = (e.word.length + 3) / total;
      const angle = cursor + span / 2;
      cursor += span;
      const arc = Array.from({ length: 10 }, (_, j) =>
        pos(tau * (angle + span * (j / 9 - .5) * .91), height(1) - .14, 1.58));
      return { e, angle, span, arc };
    })
    : [];
  const finalStreak = book.events.at(-1).run;
  return {
    points,
    lines,
    rim,
    full,
    slots,
    written,
    crown,
    posts,
    changed,
    lastMiss: book.events.length - 1 - finalStreak,
  };
}
export function draw(ctx, model, state) {
  const { w, h, ratio, rows, zoom, event, selected, whole, now, assignment } = state;
  const { points, lines, rim, full, written } = model, phone = state.phone;
  const focus = selected?.person;
  // Watch carries the moving point and the run across the field, without
  // promoting each passing word to a new label or a pulsing ring.
  const featured = whole || state.watching || state.finished ? null : event;
  const hit = [], labels = [];
  const [a, b, c] = rows;
  const dot = (v, r) => v[0] * r[0] + v[1] * r[1] + v[2] * r[2];
  // Fit the anchored histories, including their empty seats and the
  // unfinished threads. Keep this framing independent of the current turn.
  const short = h < 540 && !phone;
  const compact = phone && h <= 610;
  const top = (short ? 53 : compact ? 91 : phone ? 126 : 91) + state.topInset;
  const floor = h - (short ? 110 : state.finished && phone ? (compact ? 250 : 265) : compact ? (selected ? 265 : 239) : phone ? (selected ? 285 : 258) : 164) - state.bottomInset;
  const left = phone ? 16 : w * .283, right = phone ? w - 16 : w * .953;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  function bound(v) {
    const k = 13 / (13 - dot(v, c)), x = k * dot(v, a), y = -k * dot(v, b);
    x0 = min(x0, x);
    x1 = max(x1, x);
    y0 = min(y0, y);
    y1 = max(y1, y);
  }
  for (const { arc } of written) if (!focus) bound(arc[4]);
  for (const p of points) {
    if (focus && p.e.person !== focus) continue;
    // Use the printed distances for the camera as well as the crown.
    bound(p.recorded ?? p.xyz);
  }
  for (const { e, fringe } of model.crown) {
    if (!focus || e.person === focus) for (const thread of fringe) bound(thread[10]);
  }
  for (const line of lines) {
    if (!line.prev && (!focus || line.p.e.person === focus)) bound(line.core[0]);
  }
  // A short path would disappear at the scale of the field. Centre the lens
  // on its full lifetime, with a little room for the neighbouring seats.
  if (focus) {
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    const sx = max(.56, (x1 - x0) * .59), sy = max(.58, (y1 - y0) * .59);
    x0 = mx - sx;
    x1 = mx + sx;
    y0 = my - sy;
    y1 = my + sy;
  }
  const sc = zoom * min((right - left) / (x1 - x0), max(110, floor - top) / (y1 - y0)) * .968;
  const midX = (left + right - sc * (x0 + x1)) * .5, midY = (top + floor - sc * (y0 + y1)) * .5;
  const project = (v, out = []) => {
    const d = dot(v, c), s = sc * 13 / (13 - d);
    out[0] = midX + dot(v, a) * s;
    out[1] = midY - dot(v, b) * s;
    out[2] = d;
    return out;
  };
  // Reuse the projection target on the long preliminary rounds.
  const tracePoint = [];
  function path(poly, end = poly.length) {
    for (let i = 0; i < end; i++) {
      const q = project(poly[i], tracePoint);
      if (i) ctx.lineTo(q[0], q[1]);
      else ctx.moveTo(q[0], q[1]);
    }
  }
  function line(p, q, col, alpha, width) {
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = col;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(p[0], p[1]);
    ctx.lineTo(q[0], q[1]);
    ctx.stroke();
  }
  function circle(x, y, r, color, opacity) {
    ctx.globalAlpha = opacity;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, tau);
    ctx.fill();
  }
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.lineJoin = ctx.lineCap = 'round';
  const paper = event.prompt && !whole;
  // Dense preliminaries and the shared test need a ceiling on brightness.
  ctx.globalCompositeOperation = full ? 'source-over' : 'lighter';
  const muted = (p) => focus && p.e.person !== focus;
  const ahead = (p) => p.e.index > event.index && !whole;
  const pending = (p) => ahead(p) && p.e.round !== model.changed;
  const amount = (p) => !pending(p) ? 1 : p.e.person === focus ? .68 : .25;
  const lastStreak = event.index - event.run;
  const finalRun = whole || event.index > model.lastMiss;
  const runFrom = whole ? model.lastMiss : lastStreak;
  const wave = (p) => !focus && !assignment.size && p.e.index > runFrom && !ahead(p) && p.e.correct;
  const calls = rim[event.round - (full ? 2 : 9)]?.length;
  const progress = (state.time - event.round) * (calls + (event.round === 3 ? 1 : 0)) - event.seat;
  const live = (p) => !assignment.has(p.e);
  for (const p of points) {
    p.q = project(p.xyz, p.q);
    p.color = !live(p)
      ? '#cbbedc'
      : pending(p)
      ? '#72a4bd'
      : !p.e.correct
      ? rose
      : p.e.index > model.lastMiss
      ? gold
      : ['#79c1f1', '#6edbc6', '#8ba2ef', '#4cbad6'][p.slot % 4];
  }

  if (!event.prompt || whole) {
    for (const { arc, e } of written) {
      ctx.beginPath();
      path(arc);
      ctx.strokeStyle = e.seat < 12 ? '#99c2ff' : '#94f4e1';
      ctx.globalAlpha = focus ? .11 : .72;
      ctx.lineWidth = 1.8;
      ctx.stroke();
      if (!focus) {
        const [x, y, d] = project(arc[4]);
        hit.push({ x, y, e, d });
      }
    }
  }
  // The latitudes run only between original neighbours. Holes persist.
  for (const ring of rim) {
    for (let i = 0; i < ring.length; i++) {
      const p = ring[i], q = ring[(i + 1) % ring.length];
      const span = (q.slot - p.slot + model.slots.size) % model.slots.size;
      if (span === 1) line(p.q, q.q, p.color, amount(p) * (focus ? .055 : .29), .72);
      if (p.facet && p.prev) {
        const b = p.facet.q, c = p.prev.q;
        ctx.fillStyle = p.color;
        ctx.globalAlpha = (focus ? .008 : .037) * amount(p);
        ctx.beginPath();
        ctx.moveTo(...p.q);
        ctx.lineTo(...b);
        ctx.lineTo(...c);
        ctx.closePath();
        ctx.fill();
        line(p.q, b, p.color, amount(p) * (focus ? .04 : .32), .62);
      }
    }
  }
  for (const { p, core, strands } of lines) {
    const faded = muted(p), chosen = focus && !faded;
    const prelim = full && p.e.round < 4 && !chosen;
    const light = amount(p) * (faded ? .09 : prelim ? .31 : 1) *
      max(.32, min(1.24, .86 + p.q[2] * .125));
    ctx.strokeStyle = chosen ? pale : p.color;
    ctx.beginPath();
    for (const s of strands) path(s);
    ctx.lineWidth = chosen ? 1.08 : .75;
    ctx.globalAlpha = min(.84, light * (chosen ? .94 : full && p.e.round <= 3 ? .22 : .58));
    ctx.stroke();
    ctx.beginPath();
    path(core);
    ctx.lineWidth = chosen ? 2 : full && p.e.round <= 3 ? .45 : 1;
    ctx.globalAlpha = min(1, light * (chosen ? 1 : .8));
    ctx.stroke();
    if (p.fringe) {
      for (let k = 0; k < 10; k++) {
        ctx.beginPath();
        for (const thread of p.fringe) {
          const a = project(thread[k]), b = project(thread[k + 1]);
          ctx.moveTo(a[0], a[1]);
          ctx.lineTo(b[0], b[1]);
        }
        ctx.globalAlpha = min(1, light * (1 - k / 10) ** 1.05 * .83);
        ctx.lineWidth = .82;
        ctx.stroke();
      }
    }
    if (!state.reduced && p.e === event && live(p) && !whole && Number.isFinite(progress)) {
      const pos = project(core[Math.floor(max(0, min(.999, progress)) * core.length)]);
      circle(...pos.slice(0, 2), 4, pale, .36);
      circle(...pos.slice(0, 2), 1.6, pale, 1);
    }
    if (chosen || p.e === featured) {
      ctx.beginPath();
      path(core);
      ctx.lineWidth = 6;
      ctx.globalAlpha = light * .14;
      ctx.stroke();
    }
  }
  // Paint the live run as one continuous curve, breaking at every miss.
  for (const p of points) {
    if (p.arc && wave(p)) {
      ctx.strokeStyle = finalRun ? '#ffb347' : '#c1fff4';
      const fraction = p.e === event && state.dir && !state.reduced && !whole ? max(0, min(1, progress * 1.4)) : 1;
      const end = 1 + Math.floor((p.arc.length - 1) * fraction);
      ctx.beginPath();
      path(p.arc, end);
      ctx.lineWidth = finalRun ? 1.1 : .64;
      ctx.globalAlpha = finalRun ? .74 : .44;
      ctx.stroke();
      ctx.globalAlpha = finalRun ? .105 : .07;
      ctx.lineWidth = 5;
      ctx.stroke();
      if (finalRun) {
        for (let k = 1; k < end; k += 2) {
          const [x, y] = project(p.arc[k]);
          circle(x, y, .84, pale, .72);
        }
      }
    }
  }
  for (const p of points) {
    const [x, y, d] = p.q, active = featured === p.e, chosen = focus && !muted(p);
    const light = amount(p) * (muted(p) ? .12 : full && p.e.round < 4 && !chosen ? .52 : 1);
    const r = (full && p.e.round < 4 ? .65 : 1.85) + d * .14;
    if (pending(p)) {
      circle(x, y, max(.5, r), p.color, light);
    } else if (!live(p)) {
      ctx.strokeStyle = p.color;
      ctx.globalAlpha = light;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(x, y, 2.7, 0, tau);
      ctx.stroke();
    } else if (
      p.e.round === 3 && p.e.person.outcome === 'cut' && (whole || event.cut || event.round > 3)
    ) {
      const size = chosen ? 4 : event.cut ? 2.45 : 1.2;
      line([x - size, y - size], [x + size, y + size], '#d2afff', light, chosen ? 2 : 1);
    } else if (!p.e.correct) {
      const k = chosen ? 4.8 : full && p.e.round < 4 ? 1.5 : 3.4;
      line([x - k, y - k], [x + k, y + k], rose, light, 1.25);
      line([x - k, y + k], [x + k, y - k], rose, light, 1.25);
    } else {
      circle(x, y, max(.55, r), chosen ? pale : p.color, light * .86);
      if (r > 1) {
        circle(x, y, 4.5, p.color, light * .11);
        circle(x, y, 8, p.color, light * .046);
      }
    }
    if (wave(p)) {
      circle(x, y, 3, pale, .53);
      circle(x, y, 7, gold, .13);
    }
    if (active) {
      const grad = ctx.createRadialGradient(x, y, 1, x, y, 32);
      grad.addColorStop(0, '#ffb544a0');
      grad.addColorStop(1, '#ffb54400');
      if (live(p) && p.e.correct) {
        circle(x, y, 32, grad, 1);
        circle(x, y, 4, '#ffe5a4', 1);
      } else if (live(p)) {
        line([x - 5, y - 5], [x + 5, y + 5], rose, 1, 2.1);
        line([x - 5, y + 5], [x + 5, y - 5], rose, 1, 2.1);
      }
      ctx.beginPath();
      ctx.arc(x, y, state.reduced ? 9 : 9 + sin(now * .003) * 2, 0, tau);
      ctx.strokeStyle = !live(p) ? p.color : p.e.correct ? pale : rose;
      ctx.lineWidth = 1;
      ctx.globalAlpha = .85;
      ctx.stroke();
    }
    if (!muted(p) && x > 0 && x < w && y > 0 && y < h) hit.push({ x, y, e: p.e, d });
  }
  if (focus) {
    // Feather the neighbouring threads rather than cutting them off at
    // a hard rectangular window. Keep the focused lifetime fully visible.
    ctx.globalCompositeOperation = 'destination-in';
    ctx.globalAlpha = 1;
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      const lo = dx ? left - 8 : top - 4;
      const hi = dx ? right + 8 : max(top + 110, floor) + 4;
      const mask = ctx.createLinearGradient(dx * lo, dy * lo, dx * hi, dy * hi);
      mask.addColorStop(0, 'transparent');
      mask.addColorStop(.10, 'black');
      mask.addColorStop(.90, 'black');
      mask.addColorStop(1, 'transparent');
      ctx.fillStyle = mask;
      ctx.fillRect(0, 0, w, h);
    }
  }
  ctx.globalCompositeOperation = 'source-over';
  // Favour the front of each part of the sculpture, rather than
  // allowing the dense first two rounds to take every label.
  const sorted = points.filter((p) =>
    !muted(p) &&
    (!full || p.e.round > 3 || p.e === featured || p.e.person === focus || p.slot % 17 === 0)
  )
    .sort((p, q) => priority(q) - priority(p));
  function priority(p) {
    return (p.e === featured ? 100 : 0) + (focus === p.e.person ? 30 : 0) + p.q[2] +
      (!ahead(p) || p.e.round === model.changed ? 3 : 0) + (!p.e.correct ? .4 : 0) +
      (p.e.round === 20 ? 6 : 0);
  }
  const boxes = [];
  const intersects = (u, v) =>
    u[0] < v[2] + 6 && v[0] < u[2] + 6 && u[1] < v[3] + 4 && v[1] < u[3] + 4;
  // At the last stop, give each of the eight final words its own line.
  // Keep each leader in its half of the field and paint the ink last.
  if (state.finished && !focus && !assignment.size) {
    const final = rim.at(-1).slice().sort((u, v) => u.q[0] - v.q[0]);
    const xMin = phone ? 10 : w * (short ? .47 : .39);
    const xMax = phone ? w - 10 : right;
    const middle = (xMin + xMax) / 2;
    const base = floor - (phone ? 16 : 0);
    const gap = min(phone ? 29 : 40, max(15, (base - top) / 4));
    const fs = min(phone ? 16 : 19, gap * .61, (xMax - xMin) / 20);
    ctx.font = 'italic ' + fs + 'px Georgia,serif';
    ctx.textBaseline = 'middle';
    for (const bank of [-1, 1]) {
      const group = bank < 0 ? final.slice(0, 4) : final.slice(4);
      let last = top - gap / 2;
      group.sort((u, v) => u.q[1] - v.q[1]).forEach((p, i) => {
        const [x, y] = p.q;
        const width = ctx.measureText(p.card.word).width;
        const cy = min(base - (3.5 - i) * gap, max(last + gap, y));
        last = cy;
        const tx = bank < 0 ? max(xMin, min(middle - width - 6, x - width - 18))
          : min(xMax - width, max(middle + 6, x + 18));
        const edge = bank < 0 ? tx + width : tx;
        line([edge, cy], [x, y], gold, .56, 1);
        labels.push({ rect: [tx - 2, cy - fs * .65, tx + width + 2, cy + fs * .65], e: p.e });
      });
    }
    for (const { rect, e } of labels) {
      const [x, y, , bottom] = rect;
      ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(6,16,24,.95)';
      ctx.lineWidth = 4;
      ctx.strokeText(e.word, x + 2, (y + bottom) / 2);
      ctx.fillStyle = pale;
      ctx.fillText(e.word, x + 2, (y + bottom) / 2);
    }
  }
  for (const p of sorted) {
    const [x, y, d] = p.q, active = p.e === featured, chosen = p.e.person === focus;
    if (paper || state.finished) break;
    if (muted(p) || (!active && !chosen && ahead(p) && p.e.round !== model.changed)) continue;
    if (x < 0 || x > w || y < 0 || y > h) continue;
    if (!active && !chosen && labels.length >= (short ? 6 : phone ? 8 : 20)) break;
    const fs = active
      ? (compact ? 16 : phone ? 19 : short ? 18 : 24)
      : chosen
      ? (phone ? 14 : 18)
      : max(12, (phone || short ? 13 : 15) + d * 1.25);
    ctx.font = (active || chosen ? 'italic ' : '') + fs + 'px Georgia,serif';
    const txt = p.card.word, tw = ctx.measureText(txt).width;
    const dir = x < midX ? -1 : 1;
    for (const [side, dy] of [[dir, 0], [-dir, 0], [dir, -19], [-dir, 19]]) {
      const left = side > 0 ? x + 10 : x - 10 - tw,
        cy = y + dy,
        rect = [left - 2, cy - fs * .67, left + tw + 2, cy + fs * .67];
      if (
        left < 9 || left + tw > w - 10 || cy < top || cy > floor ||
        (!phone && left < w * (short ? .39 : .36) && cy > h * .43) || boxes.some((b) => intersects(b, rect))
      ) continue;
      boxes.push(rect);
      labels.push({ rect, e: p.e });
      ctx.fillStyle = !live(p)
        ? '#c5b9fe'
        : pending(p)
        ? '#8aa7b5'
        : !p.e.correct
        ? '#ffa491'
        : active || chosen || p.e.round === 20
        ? pale
        : d > 1
        ? '#e3eeef'
        : '#add4df';
      ctx.globalAlpha = chosen || active ? 1 : min(.94, .72 + d * .075);
      ctx.textBaseline = 'middle';
      ctx.strokeStyle = 'rgba(6,16,24,.94)';
      ctx.lineWidth = 4;
      ctx.strokeText(txt, left, cy);
      ctx.fillText(txt, left, cy);
      break;
    }
  }
  if (paper) {
    ctx.fillStyle = '#060d15';
    ctx.globalAlpha = .88;
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // Face the shared sheet toward the reader. Use arc length, rather
    // than angle, to keep the lines apart on a narrow elliptical display.
    hit.length = 0;
    const u = (right - left) * .41, v = max(62, (floor - top) * .43);
    const angles = [0], circum = [0];
    for (let i = 1; i <= 256; i++) {
      const t = i * tau / 256;
      angles.push(t);
      circum.push(circum[i - 1] + Math.hypot(u * sin(t), v * cos(t)) * tau / 256);
    }
    const length = circum.at(-1);
    // Gold tick between the last and first prompts. Use legible numbers
    // for any word whose arc is too short, keeping the full text in the card.
    const cx = (left + right) / 2, cy = (top + floor) / 2;
    line([cx + u - 6, cy], [cx + u + 6, cy], gold, 1, 2);
    for (const { e, angle, span } of written) {
      const theta = angles[circum.findIndex((n) => n >= angle * length)];
      const x = (left + right) / 2 + cos(theta) * u;
      const y = (top + floor) / 2 + sin(theta) * v;
      const fs = e === featured ? 18 : phone ? 12 : 16;
      ctx.font = 'italic ' + fs + 'px Georgia,serif';
      ctx.fillStyle = e === featured ? pale : ice;
      ctx.globalAlpha = e.seat <= event.seat ? 1 : .62;
      ctx.save();
      ctx.translate(x, y);
      const rot = Math.atan2(v * cos(theta), -u * sin(theta)) + (sin(theta) > 0 ? PI : 0);
      ctx.rotate(rot);
      const available = span * length * .88;
      const txt = ctx.measureText(e.word).width * .84 <= available ? e.word : String(e.seat + 1);
      if (txt !== e.word) ctx.font = '12px Georgia,serif';
      const width = min(ctx.measureText(txt).width, available);
      ctx.fillText(txt, 0, 0, available);
      ctx.restore();

      for (let i = -2; i <= 2; i++) {
        hit.push({ x: x + cos(rot) * width * i / 4, y: y + sin(rot) * width * i / 4, e, d: 10 });
      }
    }
    ctx.textAlign = 'left';
  }
  ctx.globalAlpha = 1;
  return { hit, labels };
}
