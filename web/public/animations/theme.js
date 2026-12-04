// Decorative code, copied from docs/scheletro_chat.html: no unit tests, no type check (see docs/web.md).
// Colors and font shared by the animations. The page colors are also in src/App.css.
// biome-ignore lint/correctness/noUnusedVariables: global, used by the scripts loaded after this one
const THEME = {
  bg: "#0a0705",
  font: 'ui-monospace, "JetBrains Mono", "Fira Code", Menlo, Consolas, monospace',
  ramp: " .:-=+*#%@", // from emptiest to fullest
  // colors: [brightness 0..1, [r, g, b]]
  palette: [
    [0.0, [22, 9, 7]],
    [0.35, [122, 28, 18]],
    [0.65, [226, 96, 38]],
    [0.88, [255, 190, 90]],
    [1.0, [255, 244, 214]],
  ],
  hash(n) {
    // pseudo-random number 0..1 from an integer
    n = n ^ 61 ^ (n >>> 16);
    n = n + (n << 3);
    n = n ^ (n >>> 4);
    n = Math.imul(n, 0x27d4eb2d);
    n = n ^ (n >>> 15);
    return (n >>> 0) / 4294967296;
  },
  makeLUT(count) {
    // color table built from the palette
    const P = THEME.palette,
      out = [];
    for (let i = 0; i < count; i++) {
      const v = i / (count - 1);
      let c = P[P.length - 1][1];
      for (let k = 1; k < P.length; k++) {
        if (v <= P[k][0]) {
          const [a, ca] = P[k - 1],
            [b, cb] = P[k],
            f = (v - a) / (b - a);
          c = ca.map((x, j) => x + (cb[j] - x) * f);
          break;
        }
      }
      out.push(`rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`);
    }
    return out;
  },
};
