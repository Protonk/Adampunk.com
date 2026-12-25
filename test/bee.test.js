import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { score } from '../src/bee/score.js';
import { shape } from '../src/bee/lantern.js';
import { tree } from '../src/bee/fan.js';
import { deal } from '../src/bee/deals.js';

const data = JSON.parse(
  readFileSync(new URL('../public/bee/record.json', import.meta.url), 'utf8'),
);
const book = score(data);

test('the written test has 26 shared items, with the last two credited separately', () => {
  const prompts = book.rounds[1];
  assert.equal(prompts.length, 26);
  assert.ok(
    prompts.every((e, i) => !e.person && e.prompt.number === i + 1 && e.correct === undefined),
  );
  assert.equal(prompts.filter((e) => e.prompt.type === 'spelling').length, 12);
  assert.deepEqual(prompts.slice(-2).map((e) => [e.prompt.round, e.word]), [[2, 'verso'], [
    3,
    'dromomania',
  ]]);
});

test('the oral table agrees with the report totals and every next-round roster', () => {
  assert.equal(data.rounds.length, 19);
  assert.equal(book.people.size, 565);
  assert.equal(data.attempts.length, 1390);
  assert.equal(data.attempts.filter((t) => t.round >= 9).length, 129);
  data.attempts.forEach((a, i) => {
    assert.equal(a.turn, i + 1);
    assert.ok(a.page >= 2 && a.page <= 58 && (i === 0 || a.page >= data.attempts[i - 1].page));
    if (a.number === 30 && a.round === 2) {
      assert.equal(a.given, 'motjust');
      assert.equal(a.correct, true);
    } else assert.equal(a.correct, a.word.split(', ').includes(a.given));
  });
  assert.deepEqual(data.attempts.filter((t) => t.given === null).map((t) => t.number), [
    15,
    230,
    260,
  ]);
  for (const stats of data.rounds) {
    const r = stats.round;
    const calls = book.rounds[r].filter((e) => e.person);
    assert.equal(calls.length, stats.participating);
    assert.equal(calls.filter((e) => e.person.last === r && r < 20).length, stats.eliminated);
    assert.equal(stats.participating - stats.eliminated, stats.advancing);
    assert.ok(calls.every((e, i) => i === 0 || calls[i - 1].number < e.number));
    if (r < 20) {
      const passed = calls.filter((e) => e.correct && !(r === 3 && e.person.outcome === 'cut'));
      const next = book.rounds[r + 1].filter((e) => e.person);
      assert.deepEqual(passed.map((e) => e.number), next.map((e) => e.number));
    }
  }
});

test('the score cut is a shared event after all 518 oral turns', () => {
  const r = book.rounds[3];
  assert.equal(r.length, 519);
  assert.equal(r.filter((e) => e.correct).length, 369);
  assert.equal(r.filter((e) => e.person?.outcome === 'cut').length, 319);
  assert.equal(r.at(-1).cut, true);
  assert.equal(r.at(-1).person, undefined);
  assert.equal(book.rounds[4].length, 50);
  assert.equal(data.people.filter((x) => x.outcome === 'miss').length, 238);
  assert.equal(data.people.filter((x) => x.outcome === 'champion').length, 8);
});

test('the time cursor can recover every event in either direction', () => {
  for (const list of [book.events, book.events.slice().reverse()]) {
    for (const e of list) assert.equal(book.at(e.time).index, e.index);
  }
  const end = book.at(21);
  assert.equal(end.word, 'odylic');
  assert.equal(end.run, 47);
  const exit = book.events.at(-48);
  assert.deepEqual([exit.person.name, exit.word, exit.given, exit.run], [
    'Simone Kaplan',
    'tettigoniid',
    'tettogoniid',
    0,
  ]);
  assert.equal(book.events.at(-47).word, 'godet');
  assert.deepEqual(book.rounds[20].map((e) => e.word), [
    'auslaut',
    'erysipelas',
    'bougainvillea',
    'aiguillette',
    'pendeloque',
    'palama',
    'cernuous',
    'odylic',
  ]);
});

test('each speller keeps one place, including after elimination. Eight threads stay open', () => {
  for (const start of [1, 9]) {
    const model = shape(book, start, new Map());
    assert.equal(model.points.length, start === 1 ? 1390 : 129);
    assert.equal(model.written.length, start === 1 ? 26 : 0);
    assert.equal(model.slots.size, start === 1 ? 565 : 16);
    assert.equal(model.points.filter((p) => p.fringe).length, 8);
    assert.equal(model.points.filter((p) => p.e.index > model.lastMiss && p.arc).length, 46);
    for (const { p, prev, core } of model.lines) {
      assert.equal(p.slot, model.slots.get(p.e.number));
      assert.equal(p.e.person.last, model.posts[p.slot].e.round);
      assert.equal(Boolean(p.fringe), p.e.round === 20);
      assert.deepEqual(core.at(-1), p.xyz);
      if (prev) {
        assert.equal(p.e.number, prev.e.number);
        assert.equal(p.e.round, prev.e.round + 1);
        assert.deepEqual(core[0], prev.xyz);
      }
    }
  }
});

test('an exchange stops history at that round and carries no invented run or winner', () => {
  for (const r of [2, 3, 14, 20]) {
    const [a, b] = book.rounds[r];
    const alt = shape(book, 1, new Map([[a, b], [b, a]]));
    assert.equal(alt.changed, r);
    assert.equal(alt.rim.at(-1)[0].card, b);
    assert.equal(alt.rim.at(-1)[1].card, a);
    assert.ok(alt.points.every((p) => p.e.round <= r && !p.fringe));
    assert.ok(alt.rim.at(-1).every((p) => !p.arc));
    assert.equal(book.rounds[r][0], a);
  }
});

test('the eight fans have 40,320 distinct tips grouped by the first assignment', () => {
  const { paths, tips, size, branches } = tree(book.rounds[20]);
  assert.equal(tips.length, 40320);
  assert.equal(new Set(tips.map((t) => t.join(','))).size, 40320);
  assert.equal(size, branches.reduce((sum, p) => sum + p.points.length / 3, 0));
  paths.forEach((path, i) => {
    assert.equal(path[0].stem, deal(i)[0]);
    assert.deepEqual(path.at(-1).points.slice(-3), new Float32Array(tips[i]));
  });
});

test('an imported final deal keeps the camera on the recorded seats in both views', () => {
  const final = book.rounds[20];
  for (const start of [1, 9]) {
    const history = shape(book, start, new Map());
    for (const rank of [1, 5040, 40319]) {
      const order = deal(rank);
      const moved = order.flatMap((w, i) => w === i ? [] : [[final[i], final[w]]]);
      const preview = shape(book, start, new Map(moved));
      assert.deepEqual(preview.crown, history.crown);
      for (const [i, p] of preview.rim.at(-1).entries()) {
        assert.deepEqual(p.recorded ?? p.xyz, history.rim.at(-1)[i].xyz);
        assert.equal(p.e, final[i]);
        assert.equal(p.card, final[order[i]]);
        assert.ok(!p.arc && !p.fringe);
      }
    }
  }
});

test('resuming from either endpoint runs inward, even with a zero-time first frame', () => {
  for (const start of [1, 9]) {
    for (const dir of [1, -1]) {
      const origin = dir === 1 ? start : 21, end = dir === 1 ? 21 : start;
      const state = { time: origin, start, dir, mode: 'watch' };
      Object.assign(state, book.advance(state, 0));
      assert.equal(state.dir, dir);
      let crossedCut = false;
      for (let i = 0; state.dir && i < 4500; i++) {
        Object.assign(state, book.advance(state, 80));
        if (book.at(state.time).cut) crossedCut = true;
      }
      assert.equal(state.time, end);
      assert.equal(state.dir, 0);
      assert.equal(crossedCut, start === 1);
    }
  }
});

function tick(state, ms) {
  Object.assign(state, book.advance(state, ms));
  return book.at(state.time);
}

test('Read words holds every turn for 2.3 seconds and the cut for 2.6, either way', () => {
  for (const start of [1, 9]) {
    for (const dir of [1, -1]) {
      const state = { mode: 'read', start, dir, time: dir === 1 ? start : 21 };
      const turns = book.events.filter((e) => e.round >= start);
      if (dir < 0) turns.reverse();
      for (const e of turns) {
        assert.equal(tick(state, 0).index, e.index);
        assert.equal(tick(state, e.cut ? 2599 : 2299).index, e.index);
        assert.equal(state.dir, dir);
        tick(state, 1);
      }
      assert.equal(state.dir, 0);
      assert.equal(state.time, dir === 1 ? 21 : start);
    }
  }
});

test('Watch hoop keeps the early round budget, cutoff and final rhythm', () => {
  const state = { mode: 'watch', start: 1, dir: 1, time: 1 };
  for (const round of [1, 2]) {
    assert.equal(tick(state, 24999), book.rounds[round].at(-1));
    assert.equal(tick(state, 2), book.rounds[round + 1][0]);
    state.time = round + 1;
    state.clock = null;
  }
  assert.equal(tick(state, 24951), book.rounds[3][517]);
  assert.ok(tick(state, 1).cut);
  assert.ok(tick(state, 2599).cut);
  assert.equal(tick(state, 1), book.rounds[4][0]);
  state.time = 20;
  state.clock = null;
  assert.equal(tick(state, 1159), book.rounds[20][0]);
  assert.equal(tick(state, 1), book.rounds[20][1]);
});

test('switching mid-word, pausing and resuming preserves the word and direction', () => {
  for (const dir of [1, -1]) {
    const e = book.rounds[3][438];
    const state = { mode: 'watch', start: 1, dir, time: e.time + .5 / 519 };
    assert.equal(tick(state, 8), e);
    const caught = state.time;
    state.mode = 'read';
    state.clock = null;
    assert.equal(tick(state, 0), e);
    assert.equal(state.time, caught);
    assert.equal(tick(state, 800), e);
    state.dir = 0;
    const paused = state.time;
    assert.equal(tick(state, 5000), e);
    assert.equal(state.time, paused);
    state.dir = dir;
    assert.equal(tick(state, 1499), e);
    assert.equal(tick(state, 1), book.events[e.index + dir]);
  }
});

test('a trail reads only that speller’s turns even with Watch hoop selected', () => {
  for (const dir of [1, -1]) {
    const trail = [...book.people.get(65).turns];
    if (dir < 0) trail.reverse();
    const state = { mode: 'watch', start: 1, dir, time: trail[0].time, selected: trail[0] };
    for (const e of trail) {
      assert.equal(tick(state, 2299), e);
      assert.equal(state.selected, e);
      assert.equal(state.dir, dir);
      tick(state, 1);
    }
    assert.equal(state.mode, 'watch');
    assert.equal(state.dir, 0);
    assert.equal(state.selected, trail.at(-1));
  }
});
