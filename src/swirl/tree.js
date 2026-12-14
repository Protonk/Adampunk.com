// The two slices of the census in Protonk/swirl@eb5d8aa, figures/bluff.html.
// Each key is a White move. Its values are Black replies in the original
// order. An integer counts White's legal finishes. [n, i, ...] also marks
// which finishes give mate, indexed from zero in UCI order.
import lines from './lines.json';

const { sin, cos, sqrt, exp, PI } = Math;

// Move the ink by the exact periodic shear from the Swirl plate at t = 0.68.
// Height stays constant, so these are displacements, with no time stepping.
const a = 1.35 * (1 - exp(-0.68));
const b = 0.45 * (1 - exp(-4 * 0.68));

export function buildTree(capture) {
  const entries = Object.entries(lines[capture]);
  const totals = { all: 0, mate: 0, force: 0 };
  const branches = [];
  const highlights = { mate: [], force: [] };
  let size = 0;

  for (const [i, [, replies]] of entries.entries()) {
    const forced = replies.every(Array.isArray);
    if (forced) totals.force++;
    // Distribute consecutive knight retreats across different sectors.
    const ordered = [0, 1, 2].flatMap(r => replies.filter((_, j) => j % 3 === r));
    const spread = sqrt((i + 0.5) / entries.length);
    const azimuth = i * PI * (3 - sqrt(5));
    const height = 2.35 - 2.56 * spread * spread + 0.26 * cos(azimuth * 3);

    function branch(level, f, g, mate) {
      const steps = [28, 20, 12][level];
      const start = [0, 0.29, 0.61][level];
      const end = [0.29, 0.61, 1][level];
      const points = new Float32Array(3 * (steps + 1));
      for (let u = 0; u <= steps; u++) {
        const s = start + (end - start) * u / steps;
        const fan = Math.max(0, (s - 0.29) / 0.71);
        const ray = Math.max(0, (s - 0.61) / 0.39);
        const t = azimuth + 2.4*s - 0.55*sin(PI*s) + 0.84*f*fan + 0.18*g*ray;
        const r = (0.32 + 2.33*spread) * (s*s + 0.12*sin(PI*s))
                + 0.31*f*fan + 0.48*g*ray + 0.06*ray*cos(2*PI*f);
        const z = -2.74 + (height + 2.74)*s + (0.58*spread + 0.12)*sin(PI*s)
                + 0.94*f*fan + 0.46*g*ray + 0.23*fan*sin(2*PI*f + azimuth);
        points[3*u] = r*cos(t) + a*sin(z) + b*sin(2*z + 0.7);
        points[3*u+1] = r*sin(t) + a*cos(z) + b*cos(2*z + 0.7);
        points[3*u+2] = z;
      }
      const path = { points, level, stem: i };
      branches.push(path);
      size += steps + 1;
      if (mate) {
        highlights.mate.push(path);
        if (forced) highlights.force.push(path);
      }
    }

    branch(0, 0, 0, replies.some(Array.isArray));
    for (const [j, reply] of ordered.entries()) {
      const [n, ...wins] = Array.isArray(reply) ? reply : [reply];
      const f = ordered.length === 1 ? 0 : j / (ordered.length - 1) - 0.5;
      branch(1, f, 0, wins.length > 0);
      totals.all += n;
      totals.mate += wins.length;
      for (let k = 0; k < n; k++) branch(2, f, k / Math.max(n - 1, 1) - 0.5, wins.includes(k));
    }
  }
  return { branches, highlights, totals, size };
}
