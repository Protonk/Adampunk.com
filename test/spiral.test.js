import test from 'node:test';
import assert from 'node:assert/strict';
import { cylinder, strips } from '../src/swirl/spiral/flow.js';
import { camera, start, turn, zoom } from '../src/swirl/spiral/pose.js';

const flow = cylinder();
const near = (x, y) => assert.ok(Math.abs(x-y) < 1e-10, `${x} vs ${y}`);
const dot = (u,v) => u.reduce((n,x,i) => n+x*v[i],0);

test('one period, starting with a hollow cylinder of straight threads', () => {
  const raw = cylinder(0);
  assert.equal(raw.count, 384);
  assert.deepEqual(raw.ring, flow.ring);
  for (const z of [-Math.PI,-1,0,1,Math.PI]) {
    const [x,y,h] = raw.center(z);
    near(x,0);
    near(y,0);
    near(h,z);
  }
  for (let i=0; i<flow.count; i++) {
    const theta = 2*Math.PI*i/flow.count;
    assert.equal(flow.ring[2*i], Math.fround(.6*Math.cos(theta)));
    assert.equal(flow.ring[2*i+1], Math.fround(.6*Math.sin(theta)));
  }
  for (let j=0; j<2; j++) near(flow.center(-Math.PI)[j],flow.center(Math.PI)[j]);
});

test('a double passage in axial projection, separated in height', () => {
  // Symmetric about h = π − .7. The transverse difference vanishes
  // at a sin δ = b sin 2δ, where a,b are the integrated wave amplitudes.
  const a = 1.35*(1-Math.exp(-.68)), b = .45*(1-Math.exp(-4*.68));
  const delta = Math.acos(a/(2*b));
  const first = flow.center(Math.PI - .7 - delta - 1.03);
  const second = flow.center(Math.PI - .7 + delta - 1.03);
  near(first[0],second[0]);
  near(first[1],second[1]);
  near(second[2]-first[2],1.3125691678684044);
  assert.ok(first[2]>-Math.PI && second[2]<Math.PI);
});

test('a central zoom reaches the inside and turns there in place', () => {
  for (const [w,h] of [[1440,860],[393,852],[852,393],[1024,1024]]) {
    const pose = start(flow,w,h);
    const entry = zoom(pose,100);
    const here = camera(entry,w,h);
    const [x,y,z] = here.eye;
    const [cx,cy] = flow.center(z);
    assert.ok(Math.abs(z)<Math.PI && Math.hypot(x-cx,y-cy)<flow.radius);
    const turned = camera({...entry, rows:turn(entry.rows,0,Math.PI)},w,h);
    assert.deepEqual(here.eye,turned.eye);
    near(dot(turned.back, here.back),-1);
    assert.ok(strips(flow,here).length > 0 && strips(flow,turned).length > 0);
  }
});

test('subdividing the opening does not duplicate or lose ink at a join', () => {
  const pose = start(flow,1280,840);
  let previous = 0;
  for (const scale of [1,2,4]) {
    const path = strips(flow,camera(pose,1280*scale,840*scale));
    assert.ok(path.length > previous);
    previous = path.length;
    let h = Math.fround(-Math.PI);
    for (let i=0; i<path.length; i+=6) {
      assert.equal(path[i+2],h);
      assert.ok(path[i+5]>h);
      h = path[i+5];
    }
    assert.equal(h,Math.fround(Math.PI));
  }
});
