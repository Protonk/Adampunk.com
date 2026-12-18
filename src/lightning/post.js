// The six-door post, Swirl cad68bb, growth/discharge.py. This page keeps
// the final marks between exposures. Each exposure starts with empty mail.
export const steps = 148;
const side = 401, size = side * side, centre = size >> 1;
export const roads = [1, side, side-1, -1, -side, 1-side];

export function sky() {
  const marks = new Uint8Array(size);
  // TABANRNG's exact floors for opening 77.
  for (let v=0; v<size; v++) {
    marks[v] = Math.floor((v+78)*64*6083727 / 10400200) & 63;
  }
  return marks;
}

const gate = new Uint8Array(64*64);
for (let mark=0; mark<64; mark++) {
  const count = mark.toString(2).split('1').length - 1;
  for (let x=0; x<64; x++) {
    let y=x;
    if (count===1) y=((x<<1 | x>>5) & 63) ^ (x & mark);
    if (count===5) y=((x>>1 | x<<5) & 63) ^ (x & ~mark);
    gate[mark*64+x]=y;
  }
}

// There are 200 roads to either seam. Even a straight run fits here.
// A frame holds packed (address, departures) pairs. Zeroes do no work.
function send(marks, delay) {
  let mail=new Uint8Array(size), next=new Uint8Array(size), houses=[];
  const frames=[];
  for (let t=0; t<steps; t++) {
    if (t===0 || t===delay) {
      if (!mail[centre]) houses.push(centre);
      mail[centre]^=1;
    }
    const outgoing=[], receivers=[];
    for (const v of houses) {
      const word=gate[64*marks[v]+mail[v]];
      mail[v]=0;
      if (!word) continue;
      marks[v]^=word;
      outgoing.push((v<<6)|word);
      for (let bits=word; bits; bits&=bits-1) {
        const lane=bits & -bits, w=v+roads[31-Math.clz32(lane)];
        if (!next[w]) receivers.push(w);
        next[w]|=lane;
      }
    }
    frames.push(outgoing);
    houses=receivers;
    [mail,next]=[next,mail];
  }
  return frames;
}

// Superpose two frames by parity, before any projection on the screen.
function difference(left, right, scratch) {
  for (const e of left) scratch[e>>6]=e&63;
  for (const e of right) scratch[e>>6]^=e&63;
  const changes=[];
  for (const frame of [left,right]) {
    for (const e of frame) {
      const v=e>>6;
      if (scratch[v]) changes.push(v*64+scratch[v]);
      scratch[v]=0;
    }
  }
  return changes;
}

export function strike(start, delay) {
  const marks=start.slice();
  const blue=send(start.slice(),-1);
  const pair=send(marks,delay);
  const scratch=new Uint8Array(size);
  const gold=pair.map((frame,t)=>difference(blue[t],frame,scratch));
  const first=gold.findIndex((frame,t)=>t>=delay && difference(frame,blue[t-delay],scratch).length);
  return { blue, gold, first, marks };
}

// The drawing uses the exact integrated velocity of an unforced periodic
// shear. Height indexes the service. This change of coordinates is downstream
// of every decision about the mail. See Swirl's growth/rod/print.js.
const shift=Array.from({length:steps+1},(_,t)=>{
  const z=2*Math.PI*t/200, time=1.2;
  const a=1.35*(1-Math.exp(-time)), b=.45*(1-Math.exp(-4*time));
  return [24*(a*Math.sin(z)+b*Math.sin(2*z-.74)),
          24*(a*Math.cos(z)+b*Math.cos(2*z-.74))];
});

function position(v,t) {
  const y=Math.floor(v/side)-200, x=v%side-200;
  return [x+y/2+shift[t][0], y*Math.sqrt(3)/2+shift[t][1], (t-74)*1.23];
}

export function drawing({blue,gold}) {
  const segments=[], doors=[];
  for (const layer of [blue,gold]) {
    for (const [t,frame] of layer.entries()) {
      const strength=Math.min(1,Math.pow(14/Math.max(1,frame.length),.62));
      for (const e of frame) {
        const v=e>>6, a=position(v,t);
        for (let bits=e&63; bits; bits&=bits-1) {
          const lane=bits & -bits, w=v+roads[31-Math.clz32(lane)];
          segments.push(...a,t,...position(w,t+1),layer===blue ? strength : -strength);
          doors.push((v<<6)|lane);
        }
      }
    }
  }
  return { points:new Float32Array(segments), doors };
}
