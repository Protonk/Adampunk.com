// Run with node --test. Reference values from Swirl cad68bb,
// growth/discharge.py, opening 77, services 0–147 inclusive.
import test from 'node:test';
import assert from 'node:assert/strict';
import { sky, strike } from '../src/lightning/post.js';

function strokes(film) {
  let count=0;
  for (const frame of film) for (const departure of frame) {
    for (let bits=departure&63; bits; bits&=bits-1) count++;
  }
  return count;
}

test('waiting one step can bring the interaction eight steps forward',()=>{
  const start=sky();
  for(let d=1;d<=64;d++) {
    const extra=d<30?4:d<34?11:2;
    assert.equal(strike(start,d).first,d+extra);
  }
  assert.deepEqual(start,sky());
});

test('retain the marks made by both sparks for the next pair',()=>{
  let start=sky();
  for (const [blue,gold] of [[5034,1180],[11730,14243],[5263,8531],[6618,878]]) {
    const f=strike(start,33);
    assert.equal(strokes(f.blue),blue);
    assert.equal(strokes(f.gold),gold);
    // By parity, blue + gold is exactly what was written.
    for (const layer of [f.blue,f.gold]) for(const row of layer) {
      for(const u of row) start[u>>6]^=u&63;
    }
    assert.deepEqual(start,f.marks);
  }
});
