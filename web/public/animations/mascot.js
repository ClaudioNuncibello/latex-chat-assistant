// Decorative code, copied from docs/scheletro_chat.html: no unit tests, no type check (see docs/web.md).
// Robot drawn with characters, looping like a GIF. Loaded by mascot.html, needs theme.js first.
(() => {
  const pane = document.getElementById("mascot");
  const canvas = document.getElementById("mascot-canvas");
  const ctx = canvas.getContext("2d");
  const off = document.createElement("canvas"); // the "real" robot is drawn here
  const octx = off.getContext("2d", { willReadFrequently: true });

  const FPS = 24; // frames per second (lower = more GIF-like)
  const LOOP = 6; // seconds after which the animation repeats
  const K = 3; // sub-pixels per cell: softer edges
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const RAMP = THEME.ramp,
    RL = RAMP.length - 1,
    hash = THEME.hash;
  const LUT_N = 48,
    LUT = THEME.makeLUT(LUT_N);

  let W, H, dpr, cols, rows, cw, ch, fs, sx, sy, unit, cx, cy;
  let tt = 0,
    last = 0;
  const look = { x: 0, y: 0, tx: 0, ty: 0 }; // where the eyes look

  const gray = (v) => {
    const n = Math.round(255 * Math.max(0, Math.min(1, v)));
    return `rgb(${n},${n},${n})`;
  };
  const TAU = Math.PI * 2;

  function layout() {
    const r = pane.getBoundingClientRect();
    W = Math.max(120, Math.floor(r.width));
    H = Math.max(120, Math.floor(r.height));
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    fs = Math.max(6, Math.min(13, W / 62, H / 48)); // finer grid when there is little space
    for (;;) {
      // cap the number of cells
      ctx.font = `${fs}px ${THEME.font}`;
      cw = ctx.measureText("M").width;
      ch = Math.round(fs * 1.2);
      cols = Math.ceil(W / cw);
      rows = Math.ceil(H / ch);
      if (cols * rows <= 7000) break;
      fs += 0.5;
    }
    off.width = cols * K;
    off.height = rows * K;
    sx = K / cw;
    sy = K / ch; // real pixels -> hidden canvas pixels
    unit = Math.min((W * 0.92) / 80, (H * 0.88) / 100); // 1 drawing "unit", in pixels
    cx = (cols * cw) / 2;
    cy = rows * ch * 0.54;
    draw();
  }

  /* rectangle with rounded corners */
  function rr(x, y, w, h, r) {
    octx.beginPath();
    octx.moveTo(x + r, y);
    octx.arcTo(x + w, y, x + w, y + h, r);
    octx.arcTo(x + w, y + h, x, y + h, r);
    octx.arcTo(x, y + h, x, y, r);
    octx.arcTo(x, y, x + w, y, r);
    octx.closePath();
  }
  const blink = (T, c, d) => {
    const u = Math.abs((T % LOOP) - c);
    return u < d ? 1 - u / d : 0;
  };

  /* rising symbols: [character, x, phase] */
  const SYMS = [
    ["∫", -30, 0],
    ["π", 26, 0.125],
    ["√", -24, 0.25],
    ["x²", 32, 0.375],
    ["∞", -34, 0.5],
    ["α", 22, 0.625],
    ["Δ", -28, 0.75],
    ["∑", 34, 0.875],
  ];

  /* draw the robot in grays: the lighter, the "fuller" the character */
  function drawRobot() {
    const T = tt,
      ph = (TAU * T) / LOOP;
    const bob = Math.sin(ph * 2) * 1.4; // up and down: twice per loop
    const by = bob * 0.6;

    octx.setTransform(sx, 0, 0, sy, 0, 0);
    octx.globalCompositeOperation = "source-over";
    octx.fillStyle = "#000";
    octx.fillRect(0, 0, cols * cw, rows * ch);
    octx.save();
    octx.translate(cx, cy);
    octx.scale(unit, unit);
    octx.lineCap = "round";
    octx.lineJoin = "round";

    /* shadow and feet */
    octx.fillStyle = gray(0.22 - bob * 0.02);
    octx.beginPath();
    octx.ellipse(0, 45, 22 - bob * 1.2, 3.2, 0, 0, TAU);
    octx.fill();
    octx.fillStyle = gray(0.5);
    rr(-14, 39, 11, 5, 2.5);
    octx.fill();
    rr(3, 39, 11, 5, 2.5);
    octx.fill();

    /* left arm (resting) */
    octx.strokeStyle = gray(0.55);
    octx.lineWidth = 4.6;
    const lhx = -25 + Math.sin(ph * 2 + 1) * 0.8;
    octx.beginPath();
    octx.moveTo(-16, 18 + by);
    octx.lineTo(lhx, 31 + by);
    octx.stroke();
    octx.fillStyle = gray(0.7);
    octx.beginPath();
    octx.arc(lhx, 31 + by, 3.2, 0, TAU);
    octx.fill();

    /* body with the panel and the pulsing sigma */
    let g = octx.createLinearGradient(-17, 10 + by, 17, 40 + by);
    g.addColorStop(0, gray(0.7));
    g.addColorStop(1, gray(0.42));
    octx.fillStyle = g;
    rr(-16, 12 + by, 32, 28, 8);
    octx.fill();
    octx.lineWidth = 1.5;
    octx.strokeStyle = gray(0.95);
    octx.stroke();
    octx.fillStyle = gray(0.1);
    rr(-8, 19 + by, 16, 12, 3);
    octx.fill();
    octx.lineWidth = 0.8;
    octx.strokeStyle = gray(0.5);
    octx.stroke();
    octx.fillStyle = gray(0.78 + 0.22 * Math.sin(ph * 2));
    octx.font = "bold 11px Georgia, 'Times New Roman', serif";
    octx.textAlign = "center";
    octx.textBaseline = "middle";
    octx.fillText("Σ", 0, 25.5 + by);

    /* head, ears, antenna */
    g = octx.createLinearGradient(0, -34 + bob, 0, 10 + bob);
    g.addColorStop(0, gray(0.8));
    g.addColorStop(1, gray(0.5));
    octx.fillStyle = g;
    rr(-26, -34 + bob, 52, 44, 12);
    octx.fill();
    octx.lineWidth = 1.6;
    octx.strokeStyle = gray(0.97);
    octx.stroke();
    octx.fillStyle = gray(0.55);
    octx.beginPath();
    octx.arc(-27.5, -12 + bob, 3.4, 0, TAU);
    octx.fill();
    octx.beginPath();
    octx.arc(27.5, -12 + bob, 3.4, 0, TAU);
    octx.fill();
    octx.strokeStyle = gray(0.7);
    octx.lineWidth = 1.6;
    octx.beginPath();
    octx.moveTo(0, -34 + bob);
    octx.lineTo(0, -44 + bob);
    octx.stroke();
    const bulb = 0.55 + 0.45 * Math.sin(ph * 4);
    octx.fillStyle = gray(bulb);
    octx.beginPath();
    octx.arc(0, -47.5 + bob, 3.4, 0, TAU);
    octx.fill();

    /* face screen */
    octx.fillStyle = gray(0.05);
    rr(-20, -27 + bob, 40, 31, 8);
    octx.fill();
    octx.lineWidth = 1;
    octx.strokeStyle = gray(0.6);
    octx.stroke();

    /* eyes: they follow the pointer and blink during each loop */
    const lx = look.x * 2.2 + Math.sin(ph) * 1.1,
      ly = look.y * 1.8;
    const closed = Math.max(blink(T, 2.6, 0.14), blink(T, 4.7, 0.14), blink(T, 4.95, 0.14));
    const eyeH = 10 * (1 - 0.9 * closed);
    octx.fillStyle = gray(1);
    for (const ex of [-8.5, 8.5]) {
      rr(ex - 3.4 + lx, -14 + bob + ly - eyeH / 2, 6.8, eyeH, 3.2);
      octx.fill();
    }

    /* mouth: a smile */
    octx.strokeStyle = gray(0.95);
    octx.lineWidth = 1.8;
    octx.beginPath();
    octx.arc(0, -6 + bob, 5, 0.15 * Math.PI, 0.85 * Math.PI);
    octx.stroke();
    octx.fillStyle = gray(0.3);
    octx.beginPath();
    octx.arc(-14, -4 + bob, 2, 0, TAU);
    octx.fill();
    octx.beginPath();
    octx.arc(14, -4 + bob, 2, 0, TAU);
    octx.fill();

    /* right arm: waves, rests, waves... */
    const e = 0.5 + 0.5 * Math.cos(ph),
      raise = e * e * (3 - 2 * e);
    const a1 = 0.55 + (2.5 - 0.55) * raise;
    const a2 = a1 + 0.45 * Math.sin(ph * 6) * raise;
    const Sx = 16,
      Sy = 18 + by;
    const Ex = Sx + 11 * Math.sin(a1),
      Ey = Sy + 11 * Math.cos(a1);
    const Hx = Ex + 10 * Math.sin(a2),
      Hy = Ey + 10 * Math.cos(a2);
    octx.strokeStyle = gray(0.62);
    octx.lineWidth = 4.4;
    octx.beginPath();
    octx.moveTo(Sx, Sy);
    octx.lineTo(Ex, Ey);
    octx.lineTo(Hx, Hy);
    octx.stroke();
    octx.fillStyle = gray(0.82);
    octx.beginPath();
    octx.arc(Hx, Hy, 3.4, 0, TAU);
    octx.fill();

    /* math symbols that rise and fade */
    octx.globalCompositeOperation = "lighter";
    octx.textAlign = "center";
    octx.textBaseline = "middle";
    for (const [chr, x0, fp] of SYMS) {
      const u = (T / LOOP + fp) % 1;
      const a = Math.sin(Math.PI * u) ** 1.3;
      const x = x0 + 5 * Math.sin(TAU * (u + fp * 3)),
        y = 36 - 92 * u;
      octx.fillStyle = octx.strokeStyle = gray(a);
      octx.font = `italic bold ${13 + 4 * a}px Georgia, 'Times New Roman', serif`;
      octx.lineWidth = 0.9; // outline: thickens thin strokes
      octx.strokeText(chr, x, y);
      octx.fillText(chr, x, y);
    }
    octx.restore();
  }

  /* turn the drawing into characters */
  function draw() {
    drawRobot();
    const data = octx.getImageData(0, 0, off.width, off.height).data,
      ow = off.width;
    ctx.fillStyle = THEME.bg;
    ctx.fillRect(0, 0, W, H);
    ctx.font = `${fs}px ${THEME.font}`;
    ctx.textBaseline = "top";
    ctx.textAlign = "left";
    const tick = Math.floor(tt * 12);
    let lastCi = -1;
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        let sum = 0;
        for (let dy = 0; dy < K; dy++)
          for (let dx = 0; dx < K; dx++) sum += data[((r * K + dy) * ow + (c * K + dx)) * 4];
        let b = sum / (K * K * 255);

        const i = r * cols + c;
        const dust =
          0.035 +
          0.05 * (0.5 + 0.5 * Math.sin(c * 0.21 + tt * 1.1) * Math.sin(r * 0.37 - tt * 0.8));
        if (b < dust) b = dust; // background character dust

        const jitter = (hash(i * 7919 + tick * 104729) - 0.5) * (b < 0.3 ? 0.9 : 0.25);
        let idx = Math.round(b * RL + jitter);
        idx = Math.min(RL, Math.max(0, idx));
        if (idx === 0) continue;
        const ci = Math.round(b * (LUT_N - 1));
        if (ci !== lastCi) {
          ctx.fillStyle = LUT[ci];
          lastCi = ci;
        }
        ctx.fillText(RAMP[idx], c * cw, r * ch);
      }
  }

  function loop(now) {
    requestAnimationFrame(loop);
    const dtms = now - last;
    if (dtms < 1000 / FPS - 1) return; // skip extra frames
    last = now;
    tt += Math.min(dtms, 100) / 1000;
    look.x += (look.tx - look.x) * 0.18;
    look.y += (look.ty - look.y) * 0.18;
    draw();
  }

  /* the eyes follow the pointer */
  addEventListener("pointermove", (e) => {
    const r = pane.getBoundingClientRect();
    look.tx = Math.max(-1, Math.min(1, ((e.clientX - (r.left + r.width / 2)) / r.width) * 2));
    look.ty = Math.max(-1, Math.min(1, ((e.clientY - (r.top + r.height / 2)) / r.height) * 2));
  });
  document.addEventListener("pointerleave", () => {
    look.tx = look.ty = 0;
  });

  new ResizeObserver(layout).observe(pane);
  layout();
  if (reduced) {
    // reduced motion: a single frame
    tt = 0.4;
    draw();
  } else requestAnimationFrame(loop);
})();
