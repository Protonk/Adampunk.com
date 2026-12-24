import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { score } from '../src/bee/score.js';
import { register } from '../src/bee/slip.js';

const data = JSON.parse(readFileSync(new URL('../public/bee/record.json', import.meta.url), 'utf8'));
const { turns, A, G, startA, compare } = register(score(data));

test('the two lines follow all 129 final turns, including the eight misses', () => {
  const finals = data.attempts.filter((e) => e.round >= 9);
  assert.equal(turns.length, 129);
  assert.equal(turns.filter((t) => !t.correct).length, 8);
  assert.equal(G.length, A.length + 1);
  for (const [i, turn] of turns.entries()) {
    const e = finals[i];
    assert.equal(turn.name, data.people.find((p) => p.number === e.number).name);
    assert.equal(turn.given, e.given);
    assert.equal(turn.asked, e.correct ? e.given : e.word.split(', ')[0]);
  }
});

test('matching spaces carry a run across turns without counting as letters', () => {
  assert.equal(compare(0).longest, 173);
  assert.equal(compare(-2).longest, 106);
  const run = compare(-1);
  const miss = turns.findIndex((t) => t.asked === 'tettigoniid');
  const start = run.run.indexOf(417);
  assert.equal(run.longest, 417);
  assert.equal(start, startA[miss] + 6);
  assert.equal(A.slice(start, start + 6).map((c) => c.raw).join(''), 'goniid');
  assert.equal(run.run.at(-1), 417);
  assert.equal(turns.slice(miss + 1).length, 47);
  assert.equal(turns.slice(miss + 1).reduce((sum, t) => sum + t.given.length, 0), 411);
});

test('the two final-round words share ILLE in either direction, with different spellers', () => {
  for (const [shift, upper, lower] of [[9, 'aiguillette', 'bougainvillea'], [-11, 'bougainvillea', 'aiguillette']]) {
    const result = compare(shift);
    assert.equal(result.longest, 4);
    const i = result.run.indexOf(4);
    assert.equal(A.slice(i, i + 4).map((c) => c.key).join(''), 'ILLE');
    assert.equal(turns[A[i].word].asked, upper);
    assert.equal(turns[G[i - shift].word].given, lower);
    assert.notEqual(turns[A[i].word].name, turns[G[i - shift].word].name);
  }
});
