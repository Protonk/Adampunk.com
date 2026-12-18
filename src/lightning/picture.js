import { steps } from './post.js';

// Perspective is shared by the ink, the pointer and the still print.
// Fit both colours even while drawing just the tip of the first flash.
export function camera({points}, width, height, yaw, pitch) {
  const c=Math.cos(yaw), s=Math.sin(yaw), p=Math.sin(pitch), q=Math.cos(pitch);
  let left=Infinity, right=-Infinity, top=-Infinity, bottom=Infinity;
  function project(x,y,z) {
    const depth=q*(x*s+y*c)+p*z, k=510/(510-depth);
    return [k*(x*c-y*s), k*(q*z-p*(x*s+y*c))];
  }
  for (let i=0; i<points.length; i+=4) {
    const [x,y]=project(points[i],points[i+1],points[i+2]);
    left=Math.min(left,x); right=Math.max(right,x);
    bottom=Math.min(bottom,y); top=Math.max(top,y);
  }
  const zoom=Math.min(.94*width/Math.max(20,right-left), .92*height/Math.max(20,top-bottom));
  const x=width/2-zoom*(left+right)/2, y=height/2+zoom*(top+bottom)/2;
  function screen(i) {
    const [u,v]=project(points[i],points[i+1],points[i+2]);
    return [x+u*zoom,y-v*zoom];
  }
  return {width,height,angle:[c,s,p,q],zoom,x,y,screen};
}

export function nearest(art,view,x,y) {
  let hit=null, best=16**2;
  for (const [j,door] of art.doors.entries()) {
    const i=j*8;
    const [a,b]=view.screen(i),[c,d]=view.screen(i+4);
    const dist=((a+c)/2-x)**2+((b+d)/2-y)**2;
    if (dist<best) { best=dist; hit={door,x:a,y:b}; }
  }
  return hit;
}

// Each actual departure gets its own strip. Evaluate the distance to
// its projected segment in pixels so fine lines survive a change of scale.
const vertex=`#version 300 es
layout(location=0) in vec4 a;
layout(location=1) in vec4 b;
uniform vec4 cam;
uniform vec2 size;
uniform vec3 fit;
uniform float time;
out vec2 local;
flat out float extent;
flat out vec4 light;
flat out float point;
vec3 project(vec3 v) {
  float u=dot(v.xy,cam.yx);
  float z=cam.w*u+cam.z*v.z;
  vec2 xy=vec2(cam.x*v.x-cam.y*v.y,cam.w*v.z-cam.z*u);
  return vec3(fit.xy+xy*fit.z*510./(510.-z),z);
}
void main(){
  vec3 start=project(a.xyz);
  vec3 end=project(b.xyz);
  vec2 axis=end.xy-start.xy;
  extent=max(.0001,length(axis));
  axis/=extent;
  float age=time-a.w;
  float head=1.-smoothstep(0.,6.,age);
  float radius=8.+4.*smoothstep(360.,740.,size.y);
  float side=float(gl_VertexID/2);
  local=vec2(mix(-radius,extent+radius,side),radius*(2.*float(gl_VertexID%2)-1.));
  vec2 xy=start.xy+axis*local.x+vec2(-axis.y,axis.x)*local.y;
  gl_Position=vec4((xy/size)*2.-1.,0.,1.);
  float near=clamp(1.+start.z/320.,.5,1.5);
  float solid=clamp(extent*.5,.3,1.);
  float gain=1.+.65*smoothstep(300.,780.,size.y);
  light=vec4(b.w,head,age<0.?0.:solid*near*gain,near*(1.-a.w/220.));
  point=step(146.5,a.w);
}`;
const fragment=`#version 300 es
precision highp float;
in vec2 local;
flat in float extent;
flat in vec4 light;
flat in float point;
out vec4 pixel;
void main(){
  vec2 delta=local-vec2(clamp(local.x,0.,extent),0.);
  float d=dot(delta,delta);
  float head=light.y;
  float weight=abs(light.x);
  float width=.27+.29*light.w+.12*weight;
  float line=exp(-d/(width*width));
  float glow=.17*exp(-.33*d)+.04*exp(-.045*d)+.009*exp(-.017*d);
  vec2 end=local-vec2(extent,0.);
  float tip=.46*head*exp(-.16*d)+point*.85*exp(-.8*dot(end,end));
  vec3 ray=light.x>0.?vec3(.11,.64,1.):vec3(1.,.45,.067);
  vec3 core=mix(ray,vec3(1.,.98,.90),.25*weight+.25*head);
  pixel=vec4(light.z*(pow(weight,1.23)*(line*core+glow*ray)+tip*core*sqrt(weight)),1.);
}`;

export function makeRenderer(canvas) {
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false});
  if (!gl) return null;
  const program=gl.createProgram();
  for (const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
    const unit=gl.createShader(type);
    gl.shaderSource(unit,source);
    gl.compileShader(unit);
    gl.attachShader(program,unit);
    gl.deleteShader(unit);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) {
    console.warn(gl.getProgramInfoLog(program));
    return null;
  }
  gl.useProgram(program);
  gl.clearColor(5/255,19/255,28/255,1);
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.ONE,gl.ONE,gl.ONE,gl.ONE);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  for (const i of [0,1]) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i,4,gl.FLOAT,false,32,i*16);
    gl.vertexAttribDivisor(i,1);
  }
  const loc=k=>gl.getUniformLocation(program,k);
  const cam=loc('cam'),size=loc('size'),fit=loc('fit'),time=loc('time');
  let last;
  return (art,v,t)=>{
    if(last!==art.points) {
      gl.bufferData(gl.ARRAY_BUFFER,art.points,gl.STATIC_DRAW);
      last=art.points;
    }
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform4fv(cam,v.angle);
    gl.uniform2f(size,v.width,v.height);
    gl.uniform3f(fit,v.x,v.height-v.y,v.zoom);
    gl.uniform1f(time,t);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,art.doors.length);
  };
}

// Use the same projected rods on a machine without WebGL.
export function paper(canvas) {
  const g=canvas.getContext('2d');
  return ({points},v,t)=>{
    const k=canvas.width/v.width;
    g.setTransform(k,0,0,k,0,0);
    g.clearRect(0,0,v.width,v.height);
    g.lineCap='round';g.globalCompositeOperation='lighter';
    let last=-1;
    for(let i=0;i<points.length;i+=8) {
      const tick=points[i+3], ink=points[i+7];
      if (tick>t) continue;
      const key=tick+(ink<0?steps:0);
      if(last!==key) {
        if(last>=0)g.stroke();
        g.beginPath();
        g.strokeStyle=ink<0?'#ff992f':'#56bdff';
        g.globalAlpha=Math.min(1,Math.abs(ink)+Math.max(0,1-(t-tick)/5)*.38);
        g.lineWidth=.85+(1-tick/steps)*.72;
        last=key;
      }
      const [x,y]=v.screen(i),[u,w]=v.screen(i+4);
      g.moveTo(x,y);g.lineTo(u,w);
    }
    if(last>=0)g.stroke();
    g.globalAlpha=1;
    g.filter='blur(5px)';
    g.drawImage(canvas,0,0,v.width,v.height);
    g.filter='none';
    g.globalCompositeOperation='source-over';
  };
}
