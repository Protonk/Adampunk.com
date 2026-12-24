// The time axis is in rounds. Equal intervals within each round encode
// printed order only. The collective cut has a separate instant of its own.
export function score(data) {
  const people = new Map(data.people.map((x) => [x.number, { ...x, turns: [] }]));
  const rounds = [[], data.written.map((w) => ({ round: 1, prompt: w, word: w.word }))];
  for (const a of data.attempts) {
    const p = people.get(a.number);
    const event = {
      ...a,
      person: p,
      word: a.given && a.word.split(', ').includes(a.given) ? a.given : a.word.split(', ')[0],
      forms: a.word,
    };
    (rounds[a.round] ??= []).push(event);
    p.turns.push(event);
  }
  rounds[3].push({ round: 3, cut: true, word: '369 → 50' });
  const events = rounds.flat();
  let streak = 0;
  for (const [i, e] of events.entries()) {
    const r = rounds[e.round];
    e.index = i;
    e.seat = r.indexOf(e);
    e.time = e.round + e.seat / r.length;
    e.run = e.correct ? ++streak : (streak = 0);
  }
  const at = (t) => {
    const n = Math.max(1, Math.min(20, Math.floor(t))), r = rounds[n];
    return r[Math.min(r.length - 1, Math.floor((t - n) * r.length + 1e-7))];
  };
  // One clock drives the hoop, a single child's trail and the written test.
  // Elapsed time belongs to the current turn. Entering Read midway leaves
  // the cursor where it is and gives the reader the full interval, even in reverse.
  function advance({ time, dir, start, mode, selected, clock }, ms) {
    if (!dir) return { time, dir, selected, clock };
    const read = selected || mode === 'read';
    const trail = selected?.person.turns;
    let e = selected ?? at(time);
    let { from, elapsed } = clock?.dir === dir ? clock : { from: time, elapsed: 0 };
    elapsed += ms;
    while (true) {
      const duration = e.cut ? 2600 : read ? 2300 : Math.min(1160, 25000 / rounds[e.round].length);
      if (elapsed < duration) {
        const end = events[e.index + 1]?.time ?? 21;
        const to = dir === 1 ? end : e.time;
        // at() assigns the exact upper boundary to the following turn.
        const position = Math.min(end - 1e-7, from + (to - from) * elapsed / duration);
        return {
          time: trail ? e.time : position,
          dir,
          selected: trail ? e : null,
          clock: { dir, from, elapsed },
        };
      }
      elapsed -= duration;
      const next = trail ? trail[trail.indexOf(e) + dir] : events[e.index + dir];
      if (!next || next.round < start) {
        return {
          time: trail ? e.time : dir === 1 ? 21 : start,
          dir: 0,
          selected: trail ? e : null,
          clock: null,
        };
      }
      from = dir === 1 ? next.time : e.time;
      e = next;
    }
  }
  return { people, rounds, events, at, advance };
}
