import { strips } from './flow.js';

// One rectangle per visible chord, expanded in screen space to include
// the footprint of a fine stroke. Its share of ink is the original Δz,
// even when an almost end-on chord projects to less than one pixel.
const vertex = `#version 300 es
layout(location=0) in vec3 p;
layout(location=1) in vec3 q;
layout(location=2) in vec2 offset;
uniform mat3 basis;
uniform vec3 eye;
uniform vec2 halfSize;
uniform float focal, clip, sigma, exposure;
out vec2 where;
flat out float span;
flat out float amount;

void main() {
  vec3 a = basis * (p + vec3(offset, 0.) - eye);
  vec3 b = basis * (q + vec3(offset, 0.) - eye);
  if (max(a.z,b.z) < clip) {
    gl_Position = vec4(2.,2.,0.,1.);
    return;
  }
  // Cutting the filament at the eye also cuts its ink.
  float fraction = 1.;
  if (a.z < clip) {
    fraction = (b.z-clip)/(b.z-a.z);
    a = mix(b,a,fraction);
  } else if (b.z < clip) {
    fraction = (a.z-clip)/(a.z-b.z);
    b = mix(a,b,fraction);
  }
  vec2 start = a.xy * (focal/a.z);
  vec2 delta = b.xy * (focal/b.z) - start;
  float d = length(delta);
  vec2 along = d > 0.00001 ? delta/d : vec2(1., 0.);
  span = max(d / sigma, .0001);
  amount = fraction * (q.z-p.z) * exposure / span;
  int i = gl_VertexID % 6;
  int corner = i <= 2 ? i : i-2;
  where = vec2((corner & 1) == 0 ? -3. : span+3., (corner & 2) == 0 ? -3. : 3.);
  vec2 xy = start + sigma * mat2(along, vec2(-along.y,along.x)) * where;
  gl_Position = vec4(xy / halfSize, 0., 1.);
}`;

const fragment = `#version 300 es
precision highp float;
in vec2 where;
flat in float span;
flat in float amount;
const vec3 colour = vec3(.19, .74, 1.22);
out vec4 pixel;

void main() {
  // The two smooth ends add to one where successive chords meet.
  float covered = smoothstep(-2., 2., where.x) - smoothstep(-2., 2., where.x-span);
  float ink = amount * covered * exp(-.5*where.y*where.y);
  pixel = vec4(1. - exp(-ink * colour), 1.);
}`;

function pen(gl, flow) {
  const program = gl.createProgram();
  for (const [kind, src] of [[gl.VERTEX_SHADER,vertex], [gl.FRAGMENT_SHADER,fragment]]) {
    const shader = gl.createShader(kind);
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw Error([gl.getProgramInfoLog(program), ...gl.getAttachedShaders(program).map(s=>gl.getShaderInfoLog(s))].join(' '));
  }
  gl.useProgram(program);
  function attribute(index, dims, stride, offset, divisor) {
    gl.enableVertexAttribArray(index);
    gl.vertexAttribPointer(index, dims, gl.FLOAT, false, stride*4, offset*4);
    gl.vertexAttribDivisor(index, divisor);
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  const ring = new Float32Array(12*flow.count);
  for (let i = 0; i < flow.count; i++) {
    for (let j = 0; j < 6; j++) ring.set(flow.ring.subarray(2*i, 2*i+2), i*12 + 2*j);
  }
  gl.bufferData(gl.ARRAY_BUFFER, ring, gl.STATIC_DRAW);
  attribute(2, 2, 0, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  // Each instance draws the same height interval on all the threads.
  attribute(0,3,6,0,1);
  attribute(1,3,6,3,1);
  // Screen blending multiplies the remaining darkness at each crossing.
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR);
  gl.clearColor(3/255, 8/255, 17/255, 1);
  const loc = name => gl.getUniformLocation(program, name);
  const basis = loc('basis'), eye = loc('eye'), halfSize = loc('halfSize');
  const focal = loc('focal'), clip = loc('clip'), sigma = loc('sigma'), exposure = loc('exposure');
  return (view, points, spread, ink) => {
    const { width, height, right:r, up:u, back:b } = view;
    gl.bufferData(gl.ARRAY_BUFFER, points, gl.DYNAMIC_DRAW);
    gl.viewport(0,0,width,height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniformMatrix3fv(basis, false, [r[0],u[0],-b[0], r[1],u[1],-b[1], r[2],u[2],-b[2]]);
    gl.uniform3fv(eye, view.eye);
    gl.uniform2f(halfSize, width/2, height/2);
    gl.uniform1f(focal, view.focal);
    gl.uniform1f(clip, view.near);
    gl.uniform1f(sigma, spread);
    gl.uniform1f(exposure, ink);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6*flow.count, points.length/6);
  };
}

// With WebGL disabled, trace the same threads using the browser's line
// rasterizer. Use a common stroke weight for this approximation.
function pencil(ctx, flow) {
  return (view, points, spread) => {
    const { width, height, right, up, back, eye, focal, near } = view;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#030811';
    ctx.fillRect(0, 0, width, height);
    ctx.globalCompositeOperation = 'screen';
    ctx.strokeStyle = 'rgba(43,144,220,.33)';
    ctx.lineWidth = 2*spread;
    for (let j=0; j<flow.ring.length; j+=2) {
      const dx = flow.ring[j] - eye[0], dy = flow.ring[j+1] - eye[1];
      ctx.beginPath();
      let down = false;
      for (let i=0; i<points.length; i+=3) {
        const x = points[i]+dx, y = points[i+1]+dy, z = points[i+2]-eye[2];
        const depth = -(x*back[0]+y*back[1]+z*back[2]);
        if (depth < near) { down = false; continue; }
        const px = width/2 + (x*right[0]+y*right[1]+z*right[2])*focal/depth;
        const py = height/2 - (x*up[0]+y*up[1]+z*up[2])*focal/depth;
        if (down) ctx.lineTo(px,py);
        else ctx.moveTo(px,py);
        down = true;
      }
      ctx.stroke();
    }
  };
}

export function renderer(canvas, flow) {
  const gl = canvas.getContext('webgl2', { antialias:false, alpha:false, depth:false });
  const draw = gl ? pen(gl,flow) : pencil(canvas.getContext('2d'),flow);
  return (view, dpi) => {
    const spread = Math.hypot(.45, .265*dpi);
    // One exposure for the whole frame, adjusted for magnification.
    const exposure = .37 * view.focal / (spread * Math.hypot(view.distance * 1.22, .46));
    draw(view, strips(flow,view), spread, exposure);
  };
}
