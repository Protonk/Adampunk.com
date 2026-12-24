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
  const cutTime = rounds[3].at(-1).time;
  function advance({ time, dir, start, speed }, ms) {
    const e = at(time);
    const length = rounds[e.round].length;
    // Bound the time spent on the two large preliminary rounds. Slow playback
    // instead gives every single word time on screen.
    const pace = e.cut
      ? speed / (length * 2.6)
      : speed === .25
      ? 1 / (length * 2.3)
      : speed / Math.min(25, length * 1.16);
    time += ms * .001 * dir * pace;
    if (e.round === 3 && !e.cut && time >= cutTime) time = cutTime;
    if (e.round === 4 && time < 4) time = 4 - 1e-8;
    // The first frame after a pause has zero elapsed time. Only the end in
    // the direction of travel can stop the clock.
    if (dir > 0 && time >= 21) return { time: 21, dir: 0 };
    if (dir < 0 && time <= start) return { time: start, dir: 0 };
    return { time, dir };
  }
  return { people, rounds, events, at, advance };
}
