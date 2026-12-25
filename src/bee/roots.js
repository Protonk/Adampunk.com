import data from './roots.json';

const $ = (id) => document.getElementById(id);
const node = (tag, content, cls) => {
  const e = document.createElement(tag);
  if (content != null) e.textContent = content;
  if (cls) e.className = cls;
  return e;
};
const link = (url, label) => {
  const a = node('a', label + ' ↗');
  a.href = url;
  a.target = '_blank';
  a.rel = 'noopener';
  return a;
};
const format = (n) => n.toLocaleString('en-US');
const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const palettes = ['#9adddf', '#ffda92', '#e4b5ed', '#a5dfb8'];
const offsets = [
  [-.08, .06, .19, .01, -.06, .02, -.14],
  [-.10, .10, -.06, .06, -.12],
  [-.19, .06, -.08, .04, -.12],
  [-.08, .12, -.11, .05],
];
const labels = new Map([
  ['www.etymonline.com', 'Etymonline'], ['www.merriam-webster.com', 'Merriam-Webster'],
  ['www.cnrtl.fr', 'CNRTL'], ['www.dictionnaire-academie.fr', 'Académie française'],
  ['www.ahdictionary.com', 'American Heritage'], ['ielc.libguides.com', 'San Diego Zoo'],
  ['academic.oup.com', 'Mammalian Species'],
]);

// No inferred joins. A repeated string is paint, never evidence of descent.
export function rootView(book, follow) {
  const events = book.events.filter((e) => e.turn);
  const turns = new Map(events.map((e) => [e.turn, e]));
  const entries = new Map(data.entries.map((e) => [e.turn, e]));
  const walks = data.walks.map((w, i) => ({
    ...w, i, list: w.turns.map((n) => entries.get(n)),
  }));
  const palette = new Map();
  const braid = $('braid');
  let route, pos, rows, current, dictionary, direction = 1;
  const button = (text, click, cls) => {
    const b = node('button', text, cls);
    b.onclick = click;
    return b;
  };
  const mark = (key, text) => {
    const span = node('span', text);
    span.style.color = palette.get(key);
    return span;
  };
  function spell(entry) {
    const word = node('span', null, 'spelling');
    const pieces = { ...entry.parts, ...entry.echo };
    const spans = Object.entries(pieces).map(([key, part]) => ({
      key, part, at:entry.word.indexOf(part)
    })).sort((a,b) => a.at - b.at);
    let at = 0;
    for (const s of spans) {
      const span = mark(s.key, s.part);
      span.dataset.root = s.key;
      if (entry.echo?.[s.key]) span.className = 'echo';
      word.append(entry.word.slice(at, s.at), span);
      at = s.at + s.part.length;
    }
    word.append(entry.word.slice(at));
    return word;
  }
  function open(w, turn = w.start) {
    route = w;
    direction = 1;
    pos = undefined;
    palette.clear();
    for (const e of w.list) {
      for (const key of Object.keys(e.parts)) {
        if (!palette.has(key)) palette.set(key, palettes[palette.size]);
      }
    }
    rows = w.list.map((e, i) => {
      const b = button('', (ev) => {
        const key = ev.target.dataset.root;
        if (pos === i && current.parts[key]) followRoot(key);
        else choose(i);
      }, 'stop');
      b.append(spell(e));
      b.setAttribute('aria-label', e.word + ', round ' + turns.get(e.turn).round);
      if (e.echo) b.append(node('span', 'Letter echo', 'echoLabel'));
      return b;
    });
    $('stops').replaceChildren(...rows);
    Array.from($('walks').children).forEach((b,i) => b.setAttribute('aria-pressed', String(w.i===i)));
    choose(w.turns.indexOf(turn));
    draw(true);
  }
  // Continue along one thread. At its end a second tap retraces it.
  // In particular, loqu in ventriloquism cannot lead to pendeloque.
  function neighbor(key) {
    for (const step of [direction, -direction]) {
      if (route.list[pos+step]?.parts[key]) return pos+step;
    }
    return pos;
  }
  function followRoot(key) {
    const next = neighbor(key);
    if (next !== pos) choose(next);
  }
  function choose(i) {
    if (i !== pos && pos != null) direction = Math.sign(i-pos);
    pos = i;
    current = route.list[i];
    const e = turns.get(current.turn);
    rows.forEach((b,j) => b.setAttribute('aria-pressed', String(i===j)));
    $('upRoot').disabled = !i;
    $('downRoot').disabled = i === rows.length - 1;
    $('returnTurn').textContent = 'Round ' + e.round + '  ·  ' + e.person.name + '  ↗';
    $('returnTurn').onclick = () => follow(e);
    $('lemma').replaceChildren(spell(current));
    $('lemma').style.setProperty('--length', Math.max(8, e.word.length));
    $('sense').textContent = current.sense;
    const origins = $('origins');
    origins.replaceChildren();
    for (const key of Object.keys(current.parts)) {
      const [lang, root, gloss] = data.roots[key];
      const next = neighbor(key);
      const group = button('', () => {
        const keyboard = group.matches(':focus-visible');
        followRoot(key);
        if (keyboard) origins.querySelector('[data-link="'+key+'"]')?.focus();
      }, 'derivation');
      group.dataset.link = key;
      group.setAttribute('aria-label', lang+' '+root+', '+gloss+'. Follow to '+route.list[next].word);
      group.append(node('small',lang), ' ', mark(key,root), ' '+gloss, next < pos ? ' ↑' : ' ↓');
      origins.append(group);
    }
    if (current.echo) origins.append(node('span','loqu · letters only','echoNote'));
    if (current.via) origins.append(node('span',current.via,'echoNote'));
    const reply = $('response');
    reply.className = e.correct ? 'right' : 'miss';
    reply.textContent = e.correct
      ? (e.round === 20 ? '✓  Co-champion' : e.person.outcome === 'cut' && e.round === 3 ? '✓  Correct · below cutoff' : '✓  Correct')
      : '×  ' + (e.given || 'Spelling unrecorded');
    emphasize();
  }
  // Each strip spans the two root marks. The curves sample the WIDTH of
  // the marks, so gloss / glot can share a thread without inventing a letter.
  function emphasize() {
    const active = [String(pos-1),String(pos)];
    for (const g of $('threads').children) g.classList.toggle('lit', active.includes(g.dataset.row));
  }
  function draw(animate = false) {
    if (!route || $('roots').hidden) return;
    const { width, height, left, top } = braid.getBoundingClientRect();
    const pitch = height / rows.length;
    const size = Math.min(76, pitch * .67, width * .138);
    braid.style.setProperty('--type', size + 'px');
    braid.style.setProperty('--pitch', pitch + 'px');
    rows.forEach((el, i) => {
      el.style.top = ((i+.5) * pitch) + 'px';
      const half = el.querySelector('.spelling').offsetWidth / 2 + 19;
      const aim = (.5 + offsets[route.i][i]) * width;
      el.style.left = Math.max(half, Math.min(width-half, aim)) + 'px';
    });
    const svg = $('threads');
    svg.replaceChildren();
    const make = (tag, attrs) => {
      const shape = document.createElementNS('http://www.w3.org/2000/svg',tag);
      for (const [k,v] of Object.entries(attrs)) shape.setAttribute(k,v);
      return shape;
    };
    for (let i=0; i+1<rows.length; i++) {
      const from = route.list[i], to = route.list[i+1];
      const key = Object.keys(from.parts).find((k) => to.parts[k]);
      if (!key) continue;
      const box = (b) => b.querySelector('[data-root="'+key+'"]').getBoundingClientRect();
      const a = box(rows[i]), b = box(rows[i+1]);
      const group = make('g', {stroke:palette.get(key), 'data-row':i});
      const cy = (r) => r.top - top + r.height / 2;
      const y = cy(a) + size * .37, end = cy(b) - size * .34;
      const bend = (end-y)*.62;
      for (let k=0; k<9; k++) {
        const x = (r) => r.left - left + r.width * (.09 + .1025*k);
        const path = make('path', {
          d:'M '+x(a)+' '+y+' C '+x(a)+' '+(y+bend)+', '+x(b)+' '+(end-bend)+', '+x(b)+' '+end,
          pathLength:1, opacity:k%2 ? .3 : .85,
        });
        if (animate) {
          path.classList.add('trace');
          path.style.animationDelay = (i*105+k*12) + 'ms';
        }
        group.append(path);
      }
      svg.append(group);
    }
    emphasize();
  }
  function history() {
    $('originTitle').textContent = current.word;
    const links = current.sources.map((url) => {
      const {hostname, pathname} = new URL(url);
      const part = pathname.split('/').pop();
      const suffix = (hostname.endsWith('etymonline.com') || hostname.endsWith('cnrtl.fr')) ? ' · ' + part : '';
      return link(url, labels.get(hostname) + suffix);
    });
    const e = turns.get(current.turn);
    $('citations').replaceChildren(node('p', current.route), ...links,
      link('https://www.thesesquipedalian.com/index.php/download_file/view_inline/109#page='+e.page,
        'Scripps · page '+e.page),
      node('p','One dictionary sense is shown. The round sheet records the spelling, not the definition read aloud.'));
    $('origin').showModal();
  }
  const list = Array.from(events).sort((a,b)=>a.word.localeCompare(b.word,'en'));
  function search() {
    const term = plain($('rootSearch').value.trim());
    const hits = list.filter((e)=>{
      const entry = entries.get(e.turn);
      const parts = Object.keys(entry?.parts || {}).flatMap((k) => data.roots[k]);
      return plain([e.forms,e.person.name,e.given,...parts].join(' ')).includes(term);
    });
    const results = $('rootResults');
    results.replaceChildren();
    results.scrollTop = 0;
    $('rootCount').textContent = format(hits.length) + (hits.length===1?' turn':' turns') + ' · ' +
      format(hits.filter(e=>entries.has(e.turn)).length) + ' on walks';
    let offset = 0;
    function more() {
      for (const e of hits.slice(offset,offset+60)) {
        const line = node('div',null,'wordLine');
        const row = button('', () => { $('lexicon').close(); follow(e); });
        row.append(node('em',e.forms),node('small','R'+e.round+' · '+e.person.name+' ↗'));
        const notes = e.forms.split(', ').flatMap((form) => {
          const records = dictionary?.headwords[form.toLowerCase()];
          if (!records) return [];
          const tags = [...new Set(records.map((r)=>r.part).filter(Boolean))].join(', ');
          return [(e.forms.includes(', ')?form+' · ':'') + (tags ? tags+' · ':'')+'ℓ '+records.map(r=>r.line).join(', ')];
        });
        if (notes.length) row.append(node('small',notes.join(' / '),'indexNote'));
        line.append(row);
        const w = walks.find(w=>w.turns.includes(e.turn));
        if (w) line.append(button('Walk →', () => { $('lexicon').close(); open(w,e.turn); }, 'toWalk'));
        results.append(line);
      }
      offset+=60;
      if (offset < hits.length) {
        const next = button('Show more', () => {next.remove(); more()});
        results.append(next);
      }
    }
    more();
  }
  async function showIndex() {
    $('rootSearch').value = '';
    $('lexicon').showModal();
    $('rootSearch').focus();
    search();
    try {
      dictionary ??= await fetch('/bee/webster.json').then((r) => r.json());
      $('coverage').replaceChildren(link(dictionary.url, 'Webster’s Unabridged'),
        'Matching headwords only. Parts of speech are machine-read. ℓ marks the source line.');
      search();
    } catch {
      $('coverage').textContent = 'Dictionary index unavailable. Bee turns are still searchable.';
    }
  }
  $('walks').replaceChildren(...walks.map((w)=>button(w.name,()=>open(w))));
  $('lemma').onclick = (ev) => {
    const key = ev.target.dataset.root;
    if (current.parts[key]) followRoot(key);
  };
  $('upRoot').onclick = () => choose(pos-1);
  $('downRoot').onclick = () => choose(pos+1);
  $('evidence').onclick = history;
  $('openIndex').onclick = showIndex;
  $('rootSearch').oninput = search;
  window.addEventListener('keydown', (e) => {
    if ($('roots').hidden || document.querySelector('dialog[open]') || e.metaKey || e.altKey || e.ctrlKey) return;
    const d = {ArrowUp:-1,ArrowDown:1}[e.key];
    if (d) {
      e.preventDefault();
      if (rows[pos+d]) choose(pos+d);
      if ($('stops').contains(document.activeElement)) rows[pos].focus();
    }
  });
  let initial = true;
  new ResizeObserver(() => {
    if (!initial) draw();
    initial = false;
  }).observe(braid);
  return { show() { if (!route) open(walks[0]); else draw(); } };
}
