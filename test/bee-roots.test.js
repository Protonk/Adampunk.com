import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {score} from '../src/bee/score.js';
const read = (file) => JSON.parse(readFileSync(new URL('../'+file,import.meta.url),'utf8'));
const {roots,walks,entries}=read('src/bee/roots.json');
const book=score(read('public/bee/record.json'));
const oral=new Map(book.events.filter(e=>e.turn).map(e=>[e.turn,e]));
const index=new Map(entries.map(e=>[e.turn,e]));

test('every annotation belongs to one listed oral turn, independent of the reply',()=>{
  assert.equal(oral.size,1390);
  assert.equal(index.size,entries.length);
  for(const e of entries) {
    assert.equal(oral.get(e.turn).word,e.word);
    assert.ok(e.sources.length && e.sources.every(s=>new URL(s).protocol==='https:'));
    assert.ok(e.sense&&e.route);
    for(const [k,part] of Object.entries({...e.parts,...e.echo})){
      assert.ok(roots[k]);
      assert.equal(e.word.split(part).length,2);
      assert.ok(!(e.echo?.[k] && e.parts[k]));
    }
  }
  assert.equal(oral.get(1004).given,'grandiliquent');
  assert.equal(oral.get(535).given,'metascopy');
});
test('each stop has a reachable neighbor per root. The one gap is deliberate',()=>{
  assert.deepEqual(new Set(walks.flatMap(w=>w.turns)),new Set(index.keys()));
  const gaps=[];
  for(const w of walks){
    assert.ok(w.turns.includes(w.start));
    const list=w.turns.map(n=>index.get(n));
    list.forEach((e,i)=>{
      const keys=Object.keys(e.parts);
      for (const k of keys) assert.ok(list[i-1]?.parts[k]||list[i+1]?.parts[k]);
      if(i>0 && !keys.some(k=>list[i-1].parts[k])) gaps.push([list[i-1].word,e.word]);
    });
  }
  assert.deepEqual(gaps,[['ventriloquism','pendeloque']]);
  assert.equal(index.get(1387).echo.loqu,'loqu');
  assert.equal(index.get(296).parts.gloss,'glot');
  assert.equal(index.get(1093).parts.gloss,'gloss');
});
test('Webster index matches accepted forms only, retaining alternate headwords',()=>{
  const {headwords}=read('public/bee/webster.json');
  const forms=[...oral.values()].map(e=>e.forms.toLowerCase().split(', '));
  const all=new Set(forms.flat());
  assert.equal(all.size,1422);
  assert.equal(Object.keys(headwords).length,847);
  assert.equal(forms.filter(group=>group.some(x=>headwords[x])).length,841);
  for(const [form,hits] of Object.entries(headwords)){
    assert.ok(all.has(form));
    for(const hit of hits) {
      assert.ok(hit.head.toLowerCase().split('; ').includes(form));
      assert.ok(Number.isInteger(hit.line) && hit.line>0);
    }
  }
  assert.equal(headwords.grandiliquent,undefined);
  assert.equal(headwords.bougainvillaea[0].line,100395);
  assert.equal(headwords.vibratiuncle[0].label,'a.');
  assert.equal(headwords.koftgari[0].label,'a.');
});
