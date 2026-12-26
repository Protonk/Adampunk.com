// Keep moving the camera affordable on a phone. Upload the ink once per
// capture. Only the camera and the chosen emphasis change on the next frame.
export function makeInk(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: true });
  if (!gl) return null;

  const program = gl.createProgram();
  function shader(type, text) {
    const unit = gl.createShader(type);
    gl.shaderSource(unit, '#version 300 es\n' + text);
    gl.compileShader(unit);
    gl.attachShader(program, unit);
    gl.deleteShader(unit);
  }
  shader(gl.VERTEX_SHADER, `
    layout(location=0) in vec4 point;
    uniform vec4 camera;
    uniform vec4 frame;
    uniform float pixel;
    uniform bool tips;
    out float opacity;
    void main() {
      float radial = dot(camera.yx, point.xy);
      float x = camera.x * point.x - camera.y * point.y;
      float y = camera.z * point.z - camera.w * radial;
      float depth = camera.z * radial + camera.w * point.z;
      gl_Position = vec4(frame.xy * vec2(x, y) * 12. / (12. - depth) + frame.zw, 0., 1.);
      opacity = tips ? .36 * min(1., .7 + depth * .14) : point.w * pixel;
      gl_PointSize = max(1., pixel * (.68 + depth * .075));
    }
  `);
  shader(gl.FRAGMENT_SHADER, `
    precision mediump float;
    in float opacity;
    uniform vec4 ink;
    out vec4 fragment;
    void main() { fragment = vec4(ink.rgb, opacity * ink.a); }
  `);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  const loc = key => gl.getUniformLocation(program, key);
  const frame = loc('frame'), camera = loc('camera'), ink = loc('ink');
  const pixel = loc('pixel'), tips = loc('tips');
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);

  let strips, ends;
  function load({ branches, size }) {
    strips = size + branches.length;
    ends = branches.length;
    const vertices = new Float32Array(4 * size);
    const order = new Uint32Array(strips + ends);
    let v = 0, q = 0, tip = strips;
    for (const { points, level, stem } of branches) {
      const alpha = [0.56, 0.165, 0.019][level] * (0.53 + 0.46 * (stem % 5) / 4);
      for (let j = 0; j < points.length; j += 3) {
        vertices[v++] = points[j];
        vertices[v++] = points[j+1];
        vertices[v++] = points[j+2];
        vertices[v++] = alpha;
        order[q++] = v / 4 - 1;
      }
      order[tip++] = v / 4 - 1;
      order[q++] = 0xffffffff; // Restart the line strip at the next fork.
    }
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, order, gl.STATIC_DRAW);
  }
  function draw({ w, h, ratio, c, s, cp, sp, x, y, scale }, muted, paper, colour) {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(...paper, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform4f(camera, c, s, cp, sp);
    gl.uniform4f(frame, 2*scale/w, 2*scale/h, 2*x/w - 1, 1 - 2*y/h);
    gl.uniform4f(ink, ...colour, muted ? 0.16 : Math.min(1, Math.max(0.62, scale / 85)));
    gl.uniform1f(pixel, ratio);
    gl.uniform1i(tips, 0);
    gl.drawElements(gl.LINE_STRIP, strips, gl.UNSIGNED_INT, 0);
    gl.uniform1i(tips, 1);
    gl.drawElements(gl.POINTS, ends, gl.UNSIGNED_INT, 4*strips);
  }
  return { load, draw };
}
