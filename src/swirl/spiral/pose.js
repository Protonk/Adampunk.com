const { cos, sin, hypot, min, max, PI } = Math;
const dot = (u, v) => u[0]*v[0] + u[1]*v[1] + u[2]*v[2];
const add = (u, v, t) => u.map((x,i) => x + t*v[i]);
const lens = (w, h) => 1.18 * max(w,h);

// Rotate about axes in the glass. Keep a whole frame so the poles
// present no stop, and a turn about the line of sight is possible too.
export function turn(rows, dx, dy, twist = 0) {
  const angle = hypot(dx, dy, twist);
  if (!angle) return rows;
  const x = -dy/angle, y = dx/angle, z = twist/angle;
  const c = cos(angle), s = sin(angle), k = 1-c;
  const rot = [[c+k*x*x, k*x*y-s*z, k*x*z+s*y],
               [k*y*x+s*z, c+k*y*y, k*y*z-s*x],
               [k*z*x-s*y, k*z*y+s*x, c+k*z*z]];
  return rot.map(r => rows[0].map((_, i) => r[0]*rows[0][i]+r[1]*rows[1][i]+r[2]*rows[2][i]));
}

export function start(flow, width, height) {
  const az = -.4, tilt = 1.32;
  const rows = turn([
    [cos(az),sin(az),0],
    [-sin(az)*sin(tilt),cos(az)*sin(tilt),cos(tilt)],
    [sin(az)*cos(tilt),-cos(az)*cos(tilt),sin(tilt)]
  ], 0, 0, width < height ? PI/2 - .42 : -.42);
  const [right, up, back] = rows;

  // Fit the opening view only. Leave the camera alone as the object turns.
  // Each edge of the frame gives a plane. Bound a ring in its normal
  // direction by the projection of its centre plus its projected radius.
  let distance = 0, pivot = [0,0,0];
  for (const [axis, size] of [[right,width],[up,height]]) {
    const k = 2 * lens(width,height) / (size * .86);
    const edges = [-1,1].map(sign => {
      const n = add(back, axis, sign*k);
      let edge = -Infinity;
      for (let i=0; i<=128; i++) edge = max(edge, dot(n, flow.center(2*PI*i/128-PI)));
      return edge + flow.radius * hypot(n[0], n[1]);
    });
    distance = max(distance, (edges[0]+edges[1])/2);
    pivot = add(pivot, axis, (edges[1]-edges[0])/(2*k));
  }
  // Choose the seat along this same sightline, within the hollow part
  // of the cylinder. At distance zero a drag turns the eye in place.
  return { rows, pivot: add(pivot, back, 1.1), distance: distance - 1.1 };
}

export function camera(pose, width, height) {
  const { rows, pivot, distance } = pose;
  const [right, up, back] = rows;
  const eye = add(pivot, back, distance);
  return { right, up, back, eye, focal: lens(width,height), distance, width, height, near: .02 };
}

// Pin the point in the pivot plane underneath a pinch or wheel gesture.
// Coordinates are relative to screen centre, measured in focal lengths.
export function zoom(pose, scale, from = [0,0], to = from, twist = 0) {
  const distance = min(36, max(0, (pose.distance + .55)/scale - .55));
  const rows = turn(pose.rows, 0, 0, twist);
  let pivot = pose.pivot;
  for (let i = 0; i < 2; i++) {
    pivot = add(pivot, pose.rows[i], from[i]*pose.distance);
    pivot = add(pivot, rows[i], -to[i]*distance);
  }
  // Keep the pivot within reach even after a very long pan.
  const limit = max(1, hypot(pivot[0],pivot[1])/1.75, Math.abs(pivot[2])/PI);
  return { rows, pivot: pivot.map(x => x/limit), distance };
}
