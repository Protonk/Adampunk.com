import { cylinder } from './flow.js';
import { start, camera, turn, zoom } from './pose.js';
import { renderer } from './ink.js';

const canvas = document.querySelector('canvas');
const flow = cylinder();
let draw = renderer(canvas, flow);
let pose, frame, width, height, dpi, home;

function paint() {
  frame = undefined;
  draw(camera(pose, canvas.width, canvas.height), dpi);
}
function request() {
  if (frame === undefined) frame = requestAnimationFrame(paint);
}
function reset() {
  pose = start(flow, width, height);
  home = true;
  request();
}
function resize() {
  width = canvas.clientWidth;
  height = canvas.clientHeight;
  if (!width || !height) return;
  dpi = Math.min(devicePixelRatio, 3, Math.sqrt(8500000 / (width * height)));
  canvas.width = Math.round(width*dpi);
  canvas.height = Math.round(height*dpi);
  if (!pose || home) reset();
  else request();
}
resize();
new ResizeObserver(resize).observe(canvas);
canvas.addEventListener('webglcontextlost', e => e.preventDefault());
canvas.addEventListener('webglcontextrestored', () => {
  draw = renderer(canvas, flow);
  request();
});

function rotate(dx, dy, twist = 0) {
  pose.rows = turn(pose.rows, dx, dy, twist);
  home = false;
  request();
}
function move(...args) {
  pose = zoom(pose, ...args);
  home = false;
  request();
}
function point(x, y) {
  const { focal } = camera(pose, width, height);
  return [(x - width/2)/focal, (height/2 - y)/focal];
}

const contacts = new Map();
let tap, lastTap;
function pair() {
  const [a,b] = contacts.values();
  const dx = b.x-a.x, dy = b.y-a.y;
  return { mid:point(a.x+dx/2,a.y+dy/2), angle:Math.atan2(-dy,dx), span:Math.max(8,Math.hypot(dx,dy)) };
}

canvas.addEventListener('pointerdown', e => {
  if (e.button !== 0 || contacts.size >= 2) return;
  canvas.setPointerCapture(e.pointerId);
  contacts.set(e.pointerId, { x:e.clientX, y:e.clientY });
  tap = contacts.size === 1 ? e : null;
});
canvas.addEventListener('pointermove', e => {
  const prev = contacts.get(e.pointerId);
  if (!prev) return;
  const x = e.clientX, y = e.clientY;
  if (tap && Math.hypot(x-tap.clientX,y-tap.clientY) > 5) tap = null;
  if (contacts.size === 2) {
    const before = pair();
    contacts.set(e.pointerId, { x, y });
    const after = pair();
    move(after.span/before.span, before.mid, after.mid, after.angle-before.angle);
  } else {
    if (e.shiftKey) move(1, point(prev.x,prev.y), point(x,y));
    else {
      // A small turn moves a nearby thread a long way across the glass.
      const rate = (1 + 1.8 * Math.min(1, pose.distance/4)) / Math.max(width,height);
      rotate((x-prev.x)*rate, (prev.y-y)*rate);
    }
    contacts.set(e.pointerId, { x, y });
  }
});

function release(e) {
  if (!contacts.delete(e.pointerId)) return;
  if (tap && e.type === 'pointerup' && e.timeStamp-tap.timeStamp < 300) {
    if (lastTap && e.timeStamp-lastTap.timeStamp < 350 &&
        Math.hypot(e.clientX-lastTap.clientX, e.clientY-lastTap.clientY) < 26) {
      reset();
      lastTap = null;
    } else lastTap = e;
  } else lastTap = null;
  tap = null;
}
for (const type of ['pointerup','pointercancel','lostpointercapture']) canvas.addEventListener(type, release);

canvas.addEventListener('wheel', e => {
  e.preventDefault();
  const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? height : 1;
  const step = e.deltaY * unit * (e.ctrlKey ? .01 : .002);
  move(Math.exp(-Math.max(-.6,Math.min(.6,step))), point(e.clientX,e.clientY));
}, { passive:false });

// Safari delivers trackpad pinches as gestures. On a touchscreen the
// two captured pointers already supply the scale, twist and translation.
let scale;
canvas.addEventListener('gesturestart', e => { e.preventDefault(); scale = e.scale; });
canvas.addEventListener('gesturechange', e => {
  e.preventDefault();
  if (!contacts.size && scale && e.scale > 0) {
    const at = Number.isFinite(e.clientX) ? point(e.clientX,e.clientY) : [0,0];
    move(e.scale/scale, at);
  }
  scale = e.scale;
});

window.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const step = e.shiftKey ? .025 : .12;
  switch (e.key) {
    case 'ArrowLeft': rotate(-step,0); break;
    case 'ArrowRight': rotate(step,0); break;
    case 'ArrowUp': rotate(0,step); break;
    case 'ArrowDown': rotate(0,-step); break;
    case '[': rotate(0,0,step); break;
    case ']': rotate(0,0,-step); break;
    case '+': case '=': move(1.2); break;
    case '-': move(1/1.2); break;
    case 'Home': case '0': reset(); break;
    default: return;
  }
  e.preventDefault();
});
