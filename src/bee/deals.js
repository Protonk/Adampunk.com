// A deal lists the original word index in each of eight seats.
const indices = [0, 1, 2, 3, 4, 5, 6, 7];
const factorial = [1, 1, 2, 6, 24, 120, 720, 5040, 40320];
export const count = factorial[8];

function checkIndex(value) {
  if (!Number.isInteger(value) || value < 0 || value >= indices.length) {
    throw new RangeError('Seat and word indices must be integers from 0 to 7');
  }
}

export function deal(rank) {
  if (!Number.isInteger(rank) || rank < 0 || rank >= count) {
    throw new RangeError('Deal rank must be an integer from 0 to 40319');
  }
  const available = indices.slice();
  const words = [];
  // Each next word starts a block of (remaining seats)! consecutive deals.
  while (available.length) {
    const block = factorial[available.length - 1];
    const choice = Math.floor(rank / block);
    words.push(available.splice(choice, 1)[0]);
    rank %= block;
  }
  return words;
}

export function rankOf(words) {
  if (!Array.isArray(words) || words.length !== indices.length) {
    throw new TypeError('Expected an array of eight word indices');
  }
  const available = indices.slice();
  let rank = 0;
  for (const word of words) {
    const choice = available.indexOf(word);
    if (choice === -1) throw new RangeError('Each word index must occur once');
    rank += choice * factorial[available.length - 1];
    available.splice(choice, 1);
  }
  return rank;
}

export function swapDeal(rank, slot1, slot2) {
  checkIndex(slot1);
  checkIndex(slot2);
  const words = deal(rank);
  [words[slot1], words[slot2]] = [words[slot2], words[slot1]];
  return rankOf(words);
}

export function matching(rank) {
  return deal(rank).filter((word, seat) => word === seat).length;
}

// Input is an iterable of zero-based [seat, word] pairs, including a Map.
// Visit only compatible prefixes. The block offsets still use all unused words.
export function activeRanks(pins = []) {
  const fixed = new Map();
  const owners = new Map();
  for (const [seat, word] of pins) {
    checkIndex(seat);
    checkIndex(word);
    if (fixed.has(seat) && fixed.get(seat) !== word) return [];
    if (owners.has(word) && owners.get(word) !== seat) return [];
    fixed.set(seat, word);
    owners.set(word, seat);
  }
  const result = [];
  function visit(seat, available, rank) {
    if (!available.length) {
      result.push(rank);
      return;
    }
    const block = factorial[available.length - 1];
    for (const [choice, word] of available.entries()) {
      if (fixed.has(seat) && fixed.get(seat) !== word) continue;
      if (owners.has(word) && owners.get(word) !== seat) continue;
      const rest = available.slice();
      rest.splice(choice, 1);
      visit(seat + 1, rest, rank + choice * block);
    }
  }
  visit(0, indices, 0);
  return result;
}
