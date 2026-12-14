import { buildTree } from './tree.js';
import { makeInk } from './ink.js';

const stage = document.querySelector('#spiral');
const sheet = document.querySelector('#paths');
const pen = sheet.getContext('2d');
const background = document.querySelector('#ink');
let ink = makeInk(background);
if (!ink) background.remove();

const prefersStill = matchMedia('(prefers-reduced-motion: reduce)');
const night = matchMedia('(prefers-color-scheme: dark)');
const motion = document.querySelector('#motion');
const choices = document.querySelectorAll('[data-capture]');
const questions = document.querySelectorAll('[data-scope]');
let tree, capture, scope = 'all';
let yaw = 0.25, pitch = 0.24;
let spinning = !prefersStill.matches, visible = false, drag, frame, last, remaining = 2*Math.PI;
const { cos, sin, min, max } = Math;

function camera() {
  const w = stage.clientWidth, h = stage.clientHeight;
  const ratio = min(2.5, max(1.5, window.devicePixelRatio || 1));
  for (const surface of stage.querySelectorAll('canvas')) {
    if (surface.width !== Math.round(w*ratio) || surface.height !== Math.round(h*ratio)) {
      surface.width = Math.round(w*ratio);
      surface.height = Math.round(h*ratio);
    }
  }
  const c = cos(yaw), s = sin(yaw), cp = cos(pitch), sp = sin(pitch);
  // Fit the whole tree, including the unlit branches. Check the tips and
  // intermediate points of each curve so the camera also works end-on.
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
  for (const { points: p } of tree.branches) {
    for (let i = 0; i < p.length; i += 12) {
      const r = s*p[i] + c*p[i+1], z = p[i+2];
      const size = 12 / (12 - cp*r - sp*z);
      const x = (c*p[i] - s*p[i+1])*size, y = (sp*r - cp*z)*size;
      left = min(left, x); right = max(right, x);
      top = min(top, y); bottom = max(bottom, y);
    }
  }
  const scale = min(0.95*w/(right-left), 0.94*h/(bottom-top));
  return { w, h, ratio, c, s, cp, sp, scale,
    x: (w - scale*(left + right))/2, y: (h - scale*(top + bottom))/2 };
}

function trace(p, view) {
  const { c, s, cp, sp, scale } = view;
  let x, y;
  for (let i = 0; i < p.length; i += 3) {
    const r = s*p[i] + c*p[i+1], z = p[i+2];
    const size = scale*12 / (12 - cp*r - sp*z);
    x = view.x + size*(c*p[i] - s*p[i+1]);
    y = view.y - size*(cp*z - sp*r);
    if (!i) pen.moveTo(x, y);
    else pen.lineTo(x, y);
  }
  return [x, y];
}

function draw() {
  const view = camera();
  const { ratio, w, h } = view;
  const muted = scope !== 'all';
  const paper = night.matches ? [7, 24, 32] : [255, 255, 255];
  const blue = night.matches ? [77, 187, 255] : [29, 140, 255];
  const grey = night.matches ? [159, 190, 201] : [65, 81, 101];
  const colour = muted ? grey : blue;
  pen.setTransform(ratio, 0, 0, ratio, 0, 0);
  pen.clearRect(0, 0, w, h);
  if (ink) {
    ink.draw(view, muted, paper.map(x => x/255), colour.map(x => x/255));
  } else {
    // The same curves on browsers with WebGL switched off.
    pen.strokeStyle = 'rgb(' + colour.join(',') + ')';
    pen.lineWidth = 0.6;
    for (const { points, level, stem } of tree.branches) {
      pen.globalAlpha = [0.54, 0.2, 0.045][level] * (muted ? 0.16 : 0.53 + 0.46*(stem%5)/4);
      pen.beginPath();
      trace(points, view);
      pen.stroke();
    }
  }
  if (muted) {
    const sparse = scope === 'force' || tree.totals.mate < 5;
    pen.fillStyle = pen.strokeStyle = night.matches ? '#ffbd70' : '#e26b21';
    pen.lineWidth = sparse ? 2.5 : 1.35;
    pen.globalAlpha = sparse ? 1 : 0.8;
    for (const path of tree.highlights[scope]) {
      pen.beginPath();
      const [x, y] = trace(path.points, view);
      pen.stroke();
      if (sparse || path.level === 2) {
        pen.beginPath();
        pen.arc(x, y, sparse ? 3.8 : 2, 0, 2*Math.PI);
        pen.fill();
      }
    }
  }
  pen.globalAlpha = 1;
  stage.classList.add('ready');
}

function animate(now) {
  frame = null;
  if (spinning && visible && !document.hidden) {
    const delta = min(remaining, min(150, now - (last ?? now)) * 0.00017);
    yaw += delta;
    remaining -= delta;
    last = now;
    if (remaining <= 0) setMotion(false);
    else requestDraw();
  } else last = undefined;
  draw();
}
function requestDraw() {
  if (frame == null) frame = requestAnimationFrame(animate);
}
function setMotion(value) {
  spinning = value;
  if (remaining <= 0) remaining = 2*Math.PI;
  motion.textContent = spinning ? 'Pause' : 'Spin';
  last = undefined;
  requestDraw();
}

function show(index, question) {
  if (index !== capture) {
    capture = index;
    tree = buildTree(index);
    ink?.load(tree);
  }
  scope = question;
  for (const el of choices) el.setAttribute('aria-pressed', String(+el.dataset.capture === capture));
  for (const el of questions) el.setAttribute('aria-pressed', String(el.dataset.scope === scope));
  const count = tree.totals[scope];
  const noun = { all: 'legal lines', mate: 'mating lines', force: count ? 'forcing move' : 'forcing moves' }[scope];
  const note = {
    all: 'After you take the ' + (capture ? 'knight' : 'queen') + ', I move, you reply, I move again. Each tip is one way those three moves can go.',
    mate: capture ? 'All three mates start with my queen going to f3. Can I make you play along?' :
      'These lines end in checkmate. How many of my first moves work against every reply?',
    force: capture ? 'If I move my queen to f3 you can take her with check. All three mates needed your help.' :
      'I take your pawn on f7 with my bishop. Your king has to move to e7. My knight goes to d5. Mate.'
  }[scope];
  document.querySelector('#count').textContent = count.toLocaleString('en-US');
  document.querySelector('#kind').textContent = noun;
  document.querySelector('#explanation').textContent = note;
  stage.setAttribute('aria-label', (capture ? 'Knight' : 'Queen') + ' taken. ' + count + ' ' + noun + '. ' + note);
  requestDraw();
}

motion.onclick = () => setMotion(!spinning);
for (const el of choices) el.onclick = () => { setMotion(false); show(+el.dataset.capture, scope); };
for (const el of questions) el.onclick = () => { setMotion(false); show(capture, el.dataset.scope); };
stage.onpointerdown = e => {
  if (!e.isPrimary || e.button !== 0) return;
  stage.setPointerCapture(e.pointerId);
  drag = [e.clientX, e.clientY];
  setMotion(false);
};
function turn(dx, dy) {
  yaw += dx;
  pitch = max(-1.45, min(1.45, pitch + dy));
  requestDraw();
}
stage.onpointermove = e => {
  if (!drag || !e.isPrimary) return;
  turn((e.clientX-drag[0])*0.009, (e.clientY-drag[1])*0.008);
  drag = [e.clientX, e.clientY];
};
stage.onlostpointercapture = () => { drag = null; };
stage.onkeydown = e => {
  const movement = { ArrowUp: [0,-0.12], ArrowDown: [0,0.12], ArrowLeft: [-0.15,0], ArrowRight: [0.15,0] }[e.key];
  if (!movement) return;
  e.preventDefault();
  setMotion(false);
  turn(...movement);
};
background.addEventListener('webglcontextlost', () => {
  ink = null;
  background.remove();
  setMotion(false);
});
new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; requestDraw(); }).observe(stage);
new ResizeObserver(requestDraw).observe(stage);
document.addEventListener('visibilitychange', () => { last = undefined; requestDraw(); });
night.addEventListener('change', requestDraw);
prefersStill.addEventListener('change', () => setMotion(false));
show(0, 'all');
setMotion(spinning);
document.querySelector('main').classList.add('interactive');
