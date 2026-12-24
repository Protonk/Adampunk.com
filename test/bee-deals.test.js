import { test } from 'node:test';
import assert from 'node:assert/strict';
import { activeRanks, count, deal, matching, rankOf, swapDeal } from '../src/bee/deals.js';

const indices = [0, 1, 2, 3, 4, 5, 6, 7];

test('all deals are distinct, ordered, invertible, and equally distributed at each seat', () => {
  assert.equal(count, 40320);
  assert.deepEqual(deal(0), indices);
  assert.deepEqual(deal(count - 1), [...indices].reverse());
  const seats = indices.map(() => Array(8).fill(0));
  const histogram = Array(9).fill(0);
  let previous = '';
  for (let rank = 0; rank < count; rank++) {
    const words = deal(rank);
    assert.deepEqual([...words].sort(), indices);
    assert.equal(rankOf(words), rank);
    const key = words.join('');
    assert.ok(key > previous);
    previous = key;
    words.forEach((word, seat) => seats[seat][word]++);
    histogram[matching(rank)]++;
  }
  for (const row of seats) assert.deepEqual(row, Array(8).fill(5040));
  assert.deepEqual(histogram, [14833, 14832, 7420, 2464, 630, 112, 28, 0, 1]);
});

test('pins preserve exactly the rows satisfying all assignments in rank order', () => {
  const all = Array.from({ length: count }, (_, rank) => rank);
  assert.deepEqual(activeRanks(), all);
  const pins = [];
  for (const [seat, word, expected] of [[7, 0, 5040], [2, 6, 720], [5, 2, 120]]) {
    pins.push([seat, word]);
    const direct = all.filter((rank) => {
      const words = deal(rank);
      return pins.every(([s, w]) => words[s] === w);
    });
    assert.equal(direct.length, expected);
    assert.deepEqual(activeRanks(pins), direct);
    assert.deepEqual(activeRanks(new Map([...pins].reverse())), direct);
  }
  assert.deepEqual(activeRanks([[2, 1], [2, 0]]), []);
  assert.deepEqual(activeRanks([[2, 1], [3, 1]]), []);
  assert.deepEqual(activeRanks([[2, 1], [2, 1]]), activeRanks([[2, 1]]));
  assert.deepEqual(activeRanks(indices.map((i) => [i, 7 - i])), [count - 1]);
});

test('swaps exchange exactly the two seats and undo themselves', () => {
  for (const rank of [0, 1, 17001, count - 1]) {
    for (const a of indices) {
      for (const b of indices) {
        const words = deal(rank);
        const changed = swapDeal(rank, a, b);
        [words[a], words[b]] = [words[b], words[a]];
        assert.deepEqual(deal(changed), words);
        assert.equal(swapDeal(changed, a, b), rank);
      }
    }
  }
});

test('invalid ranks, seats and words fail before use', () => {
  for (const invalid of [-1, 1.5, count, NaN, '1']) {
    assert.throws(() => deal(invalid), RangeError);
    assert.throws(() => activeRanks([[0, invalid]]), RangeError);
  }
  assert.throws(() => swapDeal(0, 0, 8), RangeError);
  assert.throws(() => rankOf([0]), TypeError);
  assert.throws(() => rankOf(Array(8).fill(0)), RangeError);
  assert.throws(() => rankOf([...indices.slice(1), 8]), RangeError);
});
