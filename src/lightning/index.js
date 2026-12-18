import { strike, drawing, steps, sky } from './post.js';
import { camera, makeRenderer, nearest, paper } from './picture.js';

const stage=document.querySelector('#sky');
const get=id=>document.getElementById(id);
const motion=matchMedia('(prefers-reduced-motion: reduce)');
let canvas=stage.querySelector('canvas');
let render=makeRenderer(canvas);
function fallback() {
  const replacement=canvas.cloneNode(false);
  canvas.replaceWith(replacement);
  canvas=replacement;
  render=paper(canvas);
}
if (!render) fallback();
else canvas.addEventListener('webglcontextlost',()=>{fallback();resize();});

const initial=4.7;
let yaw=initial, pitch=.56;
let marks=sky(), delay=33, actions=[];
let trial, art, view;
let spinning=!motion.matches, visible=true, drag, timer, pending;
let previous=0, reveal=0;
const finish=steps+6;
const clampPitch=p=>Math.max(-Math.PI/2,Math.min(Math.PI/2,p));

// Only a request for a new pair carries the closing marks forward.
// Timing changes re-expose the current pair from the same opening.
function perform(action) {
  if (action<0) {
    const door=-action;
    marks[door>>6]^=door&63;
  } else {
    marks=(trial && action===delay ? trial : strike(marks,action)).marks;
  }
  actions.push(action);
  trial=null;
}

function reset() {
  marks=sky(); delay=33; actions=[]; yaw=initial; pitch=.56;
}

// A link carries the operations, including the addresses of edited doors.
// Limit the work a pasted location can ask us to perform at load time.
const maxReplay=512;
function validAction(x) {
  if (!Number.isInteger(x)) return false;
  if (x>0) return x<=64;
  const door=-x, lane=door&63;
  return door<marks.length*64 && lane!==0 && (lane&(lane-1))===0;
}
function restore() {
  const params=new URLSearchParams(location.hash.slice(1));
  const moves=params.get('play');
  if(moves) {
    const sequence=moves.split('.').map(x=>parseInt(x,36));
    if(sequence.length>maxReplay || !sequence.every(validAction)) return;
    for (const op of sequence) perform(op);
  }
  const d=Number(params.get('gap'));
  if(Number.isInteger(d) && d>0 && d<=64) delay=d;
  if(params.has('turn')) {
    const [a,b]=params.get('turn').split(',').map(Number);
    if(Number.isFinite(a)&&Number.isFinite(b)) {yaw=a%(Math.PI*2);pitch=clampPitch(b);spinning=false;}
  }
}

function link() {
  const url=new URL(location.href);
  const params=new URLSearchParams();
  if(actions.length)params.set('play',actions.map(x=>x.toString(36)).join('.'));
  params.set('gap',delay);
  params.set('turn',[yaw%(Math.PI*2),pitch].join(','));
  url.hash=params;
  return url.href;
}

function resize() {
  const ratio=Math.min(2.5,Math.max(1.5,devicePixelRatio||1));
  canvas.width=Math.round(stage.clientWidth*ratio);
  canvas.height=Math.round(stage.clientHeight*ratio);
  show();
}
function draw(t) {
  const w=stage.clientWidth,h=stage.clientHeight;
  if(!w||!h)return;
  view=camera(art,w,h,yaw,pitch);
  render(art,view,t);
}
function show() {
  if(!pending && visible && !document.hidden) pending=requestAnimationFrame(frame);
}
function frame(now) {
  pending=null;
  if(!visible || document.hidden)return;
  if(spinning && !drag && previous) yaw+=.00019*Math.min(67,now-previous);
  previous=now;
  const t=reveal?Math.min(finish,(now-reveal)*.16):finish;
  if(t>=finish)reveal=0;
  draw(t);
  if((spinning&&!drag)||reveal)show();
}
function spin(on) {
  spinning=on; previous=0;
  get('spin').textContent=on?'Pause':'Spin';
  if(on) get('pin').hidden=true;
  show();
}
function timing(d) {
  for (const b of document.querySelectorAll('[data-delay]')) {
    b.setAttribute('aria-pressed',String(d===Number(b.dataset.delay)));
  }
  get('held').hidden=d===33||d===34;
  get('held').textContent=d;
}
function expose(animate=true) {
  get('pin').hidden=true;
  trial=strike(marks,delay);
  art=drawing(trial);
  reveal=animate&&!motion.matches?performance.now():0;
  timing(delay);
  const result=get('result');
  if(trial.first<0) result.textContent='The second spark could pass for a copy of the first throughout the film.';
  else if(trial.first===delay) result.textContent='The second spark takes a different path right from the start.';
  else result.textContent='Until frame '+trial.first+', the second spark could pass for a copy of the first.';
  show();
}

let holding=0, requested;
const again=get('again');
function hold() {
  if(holding)return;
  const start=performance.now();
  holding=setInterval(()=>{
    const elapsed=performance.now()-start;
    if (elapsed<350) return;
    requested=Math.min(64,1+Math.floor((elapsed-350)/60));
    timing(requested);
    again.textContent='Release';
  },30);
}
function endHold() {
  clearInterval(holding); holding=0; requested=null;
  again.textContent='Strike again';timing(delay);
}
again.addEventListener('pointerdown',e=>{if(e.isPrimary && e.button===0)hold();});
again.addEventListener('pointercancel',endHold);
again.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse' && e.buttons)endHold();});
again.addEventListener('contextmenu',e=>e.preventDefault());
again.addEventListener('keydown',e=>{if(e.key===' ')hold();});
again.addEventListener('blur',endHold);
document.addEventListener('pointerup',e=>{if(e.target!==again)endHold();});
window.addEventListener('blur',endHold);
again.addEventListener('click',()=>{
  perform(delay);
  if(requested)delay=requested;
  endHold();expose();
});
get('forget').onclick=()=>{reset();spin(false);expose();};
get('spin').onclick=()=>spin(!spinning);
for (const b of document.querySelectorAll('[data-delay]')) {
  b.onclick=()=>{delay=Number(b.dataset.delay);spin(false);expose();};
}

function edit(x,y) {
  if(!view)return;
  const hit=nearest(art,view,x,y);
  if(!hit)return;
  const before=art.points;
  perform(-hit.door);
  expose(false);
  const pin=get('pin');
  pin.style.left=hit.x+'px';pin.style.top=hit.y+'px';pin.hidden=false;
  if (art.points.length===before.length && art.points.every((x,i)=>x===before[i]))
    get('result').textContent='You changed a junction. Both sparks took the same paths.';
}
stage.addEventListener('pointerdown',e=>{
  if(!e.isPrimary || e.button!==0)return;
  stage.setPointerCapture(e.pointerId);
  drag={x:e.clientX,y:e.clientY,yaw,pitch,moved:false};
  spin(false);reveal=0;get('pin').hidden=true;
});
stage.addEventListener('pointermove',e=>{
  if(!drag||!stage.hasPointerCapture(e.pointerId))return;
  const dx=e.clientX-drag.x, dy=e.clientY-drag.y;
  if(!drag.moved && Math.hypot(dx,dy)<5)return;
  drag.moved=true;
  yaw=drag.yaw+dx*.009;pitch=clampPitch(drag.pitch+dy*.009);show();
});
stage.addEventListener('pointerup',e=>{
  if(!drag||!stage.hasPointerCapture(e.pointerId))return;
  const rect=stage.getBoundingClientRect();
  if(!drag.moved)edit(e.clientX-rect.left,e.clientY-rect.top);
  drag=null;
});
stage.addEventListener('lostpointercapture',()=>{drag=null;});
stage.addEventListener('keydown',e=>{
  const move={ArrowLeft:[-.13,0],ArrowRight:[.13,0],ArrowUp:[0,-.13],ArrowDown:[0,.13]}[e.key];
  if(!move)return;
  e.preventDefault();spin(false);get('pin').hidden=true;
  yaw+=move[0];pitch=clampPitch(pitch+move[1]);
});

get('save').onclick=()=>{
  draw(finish);
  const image=document.createElement('canvas');
  image.width=canvas.width;image.height=canvas.height;
  const g=image.getContext('2d');
  g.fillStyle='#05131c';g.fillRect(0,0,image.width,image.height);g.drawImage(canvas,0,0);
  image.toBlob(blob=>{
    if(!blob)return;
    const a=document.createElement('a');
    a.href=URL.createObjectURL(blob);a.download='lightning.png';a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),5000);
  });
};
get('copy').onclick=async()=>{
  spin(false);
  if(actions.length>maxReplay) {
    get('result').textContent='Too many changes for a replay link. You can still save this image.';
    return;
  }
  const url=link();
  try {
    await navigator.clipboard.writeText(url);
    get('copy').textContent='Copied';
    clearTimeout(timer);
    timer=setTimeout(()=>{get('copy').textContent='Copy link';},1800);
  } catch { window.prompt('Copy the link to this exposure',url); }
};

motion.addEventListener('change',()=>{if(motion.matches){reveal=0;spin(false);}});
document.addEventListener('visibilitychange',()=>{previous=0;show();});
new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;previous=0;show();}).observe(stage);
new ResizeObserver(resize).observe(stage);
restore();
expose(false);
resize();
spin(spinning);
document.querySelector('main').classList.add('ready');
