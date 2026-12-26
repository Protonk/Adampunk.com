// The same unforced shear as ../tree.js. At fixed height h, integrating
// exp(-n²t) gives (1 - exp(-n²t))/n² for waves n = 1, 2. A whole ring
// translates together. The ink initially runs straight from end to end.
const { sin, cos, PI, hypot, expm1 } = Math;

export function cylinder(time = .68) {
  const count = 384, radius = .6;
  const a = -1.35 * expm1(-time);
  const b = -.45 * expm1(-4*time);
  const ring = new Float32Array(2 * count);
  for (let i = 0; i < count; i++) {
    const angle = 2 * PI * i / count;
    ring[2*i] = radius * cos(angle);
    ring[2*i + 1] = radius * sin(angle);
  }
  function center(z) {
    const h = z + 1.03; // Cut one period here to put both passages inside it.
    return [a * sin(h) + b * sin(2*h + .7), a * cos(h) + b * cos(2*h + .7), z];
  }
  return { center, ring, count, radius, curvature: a + 4*b };
}

// One subdivision serves every thread. The norm of the second derivative
// is at most a + 4b, so the maximum departure from a chord is bounded by
// (a + 4b) Δz² / 8. Spend more chords on the part nearest the eye.
export function strips(flow, view) {
  const { center, curvature, radius } = flow;
  const { focal, eye, back, near, width, height } = view;
  const reach = radius * hypot(back[0], back[1]);
  const depth = p => (eye[0]-p[0])*back[0] + (eye[1]-p[1])*back[1] + (eye[2]-p[2])*back[2];
  const corner = hypot(1, width/(2*focal), height/(2*focal));
  const path = [];
  function visit(p, q, dp, dq) {
    const dz = q[2] - p[2];
    const error = curvature * dz * dz / 8;
    if (Math.max(dp, dq) + reach + error < near) return;
    // A visible point can't be closer than its separation in height
    // divided by the secant of the widest angle in the frame.
    const closest = Math.max(near, Math.min(dp, dq) - reach - error,
      (eye[2] - q[2])/corner, (p[2] - eye[2])/corner);
    if (focal * error * corner > .2 * closest) {
      const mid = center((p[2] + q[2]) / 2);
      const dm = depth(mid);
      visit(p, mid, dp, dm);
      visit(mid, q, dm, dq);
    } else {
      path.push(...p, ...q);
    }
  }
  const first = center(-PI), last = center(PI);
  visit(first, last, depth(first), depth(last));
  return new Float32Array(path);
}
