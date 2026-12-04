// Decorative code, copied from docs/scheletro_chat.html: no unit tests, no type check (see docs/web.md).
// Full-screen start animation: it covers the page and removes itself. Needs theme.js first.
(() => {
  /* ---------- SETTINGS: change them here ---------- */
  const CONFIG = {
    name: "LATEX-\nASSISTANT", // the title that takes shape (\n = new line)
    subtitle: "scrivi le tue espressioni in modo semplice", // line under the title ("" to remove it)
    minMs: 2800, // shortest duration of the animation
    maxMs: 12000, // safety: after this time show the page anyway
    bg: THEME.bg,
    font: THEME.font,
    maskFont: '"Arial Black", "Helvetica Neue", Arial, sans-serif', // font used to "carve" the title
    ramp: THEME.ramp,
    palette: THEME.palette,
  };
  /* ------------------------------------------------- */

  const style = document.createElement("style");
  style.textContent = `
    #ascii-loader { position: fixed; inset: 0; z-index: 99999; background: ${THEME.bg};
                    transition: opacity .7s ease; }
    #ascii-loader.done { opacity: 0; pointer-events: none; }
    #ascii-loader canvas { display: block; width: 100%; height: 100%; }
  `;
  const root = document.createElement("div");
  root.id = "ascii-loader";
  root.setAttribute("aria-hidden", "true");
  const canvas = document.createElement("canvas");
  root.append(canvas);
  document.head.append(style);
  document.body.prepend(root);
  const ctx = canvas.getContext("2d");
  const params = new URLSearchParams(location.search);
  // preview: add ?p=0.5 to the URL to freeze the loader at 50%
  const FREEZE = params.has("p")
    ? Math.min(1, Math.max(0, parseFloat(params.get("p")) || 0))
    : null;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const RAMP = CONFIG.ramp,
    RL = RAMP.length - 1;

  document.documentElement.style.overflow = "hidden"; // no scrolling while loading
  let loaded = document.readyState === "complete";
  addEventListener("load", () => {
    loaded = true;
  });

  function finish() {
    root.remove();
    style.remove();
    document.documentElement.classList.add("loader-done");
    dispatchEvent(new CustomEvent("asciiloader:done")); // the chat greeting will start from here
  }

  /* reduced motion: only the still title, then a fade */
  if (reduced) {
    canvas.remove();
    root.style.cssText +=
      ";display:flex;align-items:center;justify-content:center;" +
      "color:#e2602a;white-space:pre;text-align:center;font:700 clamp(28px,8vw,72px) " +
      CONFIG.font;
    root.textContent = CONFIG.name;
    const hide = () => {
      root.classList.add("done");
      setTimeout(finish, 750);
    };
    loaded ? hide() : addEventListener("load", hide);
    return;
  }

  const hash = THEME.hash;
  const LUT_N = 48,
    LUT = THEME.makeLUT(LUT_N);

  /* ---------- character grid ---------- */
  let W, H, dpr, cols, rows, cw, ch, fs, mask, rnd, dist, nameBottom, vignette;

  function layout() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = innerWidth;
    H = innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    fs = Math.max(7, Math.min(14, W / 100));
    for (;;) {
      // cap the number of cells to stay smooth on large screens
      ctx.font = `${fs}px ${CONFIG.font}`;
      cw = ctx.measureText("M").width; // real width of a character
      ch = Math.round(fs * 1.2); // line height
      cols = Math.ceil(W / cw);
      rows = Math.ceil(H / ch);
      if (cols * rows <= 9500) break;
      fs += 0.5;
    }

    rnd = new Float32Array(cols * rows);
    dist = new Float32Array(cols * rows);
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        rnd[i] = hash(i + 1);
        const dx = (c + 0.5) / cols - 0.5,
          dy = (((r + 0.5) / rows - 0.5) * (rows * ch)) / (cols * cw);
        dist[i] = Math.min(1, Math.hypot(dx, dy) / 0.75);
      }
    buildMask();

    vignette = ctx.createRadialGradient(
      W / 2,
      H / 2,
      Math.min(W, H) * 0.25,
      W / 2,
      H / 2,
      Math.hypot(W, H) * 0.6,
    );
    vignette.addColorStop(0, "rgba(0,0,0,0)");
    vignette.addColorStop(1, "rgba(0,0,0,.75)");
  }

  /* draw the title on a hidden canvas and measure how "full" each cell is */
  function buildMask() {
    const MW = Math.ceil(cols * cw),
      MH = Math.ceil(rows * ch);
    const off = document.createElement("canvas");
    off.width = MW;
    off.height = MH;
    const o = off.getContext("2d", { willReadFrequently: true });
    const lines = CONFIG.name.split("\n");
    let size = 100;
    o.font = `900 ${size}px ${CONFIG.maskFont}`;
    const widest = Math.max(...lines.map((l) => o.measureText(l).width));
    size = Math.min((size * (MW * 0.88)) / widest, (MH * 0.42) / (lines.length * 1.12));
    o.font = `900 ${size}px ${CONFIG.maskFont}`;
    o.textAlign = "center";
    o.textBaseline = "middle";
    o.fillStyle = "#fff";
    const lh = size * 1.12; // line spacing
    const y0 = MH * 0.44 - (lh * lines.length) / 2 + lh / 2; // center of the first line
    o.strokeStyle = "#fff";
    o.lineWidth = size * 0.022;
    o.lineJoin = "round"; // thicker letters
    lines.forEach((l, k) => {
      o.strokeText(l, MW / 2, y0 + k * lh);
      o.fillText(l, MW / 2, y0 + k * lh);
    });
    nameBottom = y0 + (lines.length - 1) * lh + size * 0.5;

    const data = o.getImageData(0, 0, MW, MH).data;
    mask = new Float32Array(cols * rows);
    const SX = 4,
      SY = 4;
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        let acc = 0;
        for (let sy = 0; sy < SY; sy++)
          for (let sx = 0; sx < SX; sx++) {
            const x = Math.min(MW - 1, ((c + (sx + 0.5) / SX) * cw) | 0);
            const y = Math.min(MH - 1, ((r + (sy + 0.5) / SY) * ch) | 0);
            acc += data[(y * MW + x) * 4 + 3];
          }
        let m = acc / (SX * SY * 255);
        m = Math.min(1, Math.max(0, (m - 0.15) / 0.6)); // sharper edges
        mask[r * cols + c] = m * m * (3 - 2 * m);
      }
  }

  layout();
  let resizeTimer;
  addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(layout, 120);
  });

  let px = -1e4,
    py = -1e4; // the pointer lights up nearby characters
  addEventListener("pointermove", (e) => {
    px = e.clientX;
    py = e.clientY;
  });

  /* ---------- animation loop ---------- */
  const start = performance.now();
  let last = start,
    p = 0,
    phase = "load",
    phaseStart = 0;

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const el = now - start,
      t = el / 1000;

    /* progress: real (load event) but never faster than minMs */
    let target;
    if (FREEZE !== null) target = FREEZE;
    else {
      const byTime = Math.min(1, el / CONFIG.minMs);
      const ready = loaded || el > CONFIG.maxMs;
      const fake = 0.9 * (1 - Math.exp(-el / 2200));
      target = ready ? byTime : Math.min(fake, byTime, 0.92);
    }
    p = FREEZE !== null ? FREEZE : p + (target - p) * (1 - Math.exp(-dt * 5));

    if (phase === "load" && FREEZE === null && target >= 1 && p > 0.99) {
      phase = "hold";
      phaseStart = now;
    }
    if (phase === "hold" && now - phaseStart > 750) {
      phase = "exit";
      phaseStart = now;
    }
    const exitT = phase === "exit" ? (now - phaseStart) / 900 : 0;
    if (exitT > 0.35) root.classList.add("done");
    if (exitT > 1.3) {
      finish();
      return;
    }

    /* background */
    ctx.fillStyle = CONFIG.bg;
    ctx.fillRect(0, 0, W, H);
    ctx.font = `${fs}px ${CONFIG.font}`;
    ctx.textBaseline = "top";
    ctx.textAlign = "left";

    const tick = Math.floor(t * 14); // characters flicker 14 times per second
    const R = Math.max(90, W * 0.08),
      usePtr = px > -1e3;
    let lastCi = -1;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        if (exitT > 0 && rnd[i] < exitT) continue; // final confetti-like fade

        /* "plasma" field: sum of moving waves */
        const nx = (c * cw) / 150,
          ny = (r * ch) / 150; // pixel coordinates, so the waves are not squashed
        const f =
          (Math.sin(nx * 1.3 + t * 0.9) +
            Math.sin(ny * 1.6 - t * 0.7) +
            Math.sin((nx + ny) * 0.9 + t * 0.5) +
            Math.sin(Math.hypot(nx - W / 300, ny - H / 300) * 1.9 - t * 1.4) +
            4) /
          8;

        /* how settled this cell is into the title (0 = plasma, 1 = title) */
        let s = (p - (0.55 * rnd[i] + 0.45 * dist[i]) * 0.7) / 0.25;
        s = Math.min(1, Math.max(0, s));
        s = s * s * (3 - 2 * s);

        const shimmer = 0.5 + 0.5 * Math.sin(t * 3 + rnd[i] * 40);
        const tgt = 0.05 + 0.1 * f + mask[i] * (0.78 + 0.22 * shimmer);
        let b = f * 0.8 * (1 - s) + tgt * s;

        if (usePtr) {
          const dx = c * cw + cw / 2 - px,
            dy = r * ch + ch / 2 - py;
          const d2 = (dx * dx + dy * dy) / (R * R);
          if (d2 < 6) b += 0.45 * Math.exp(-d2);
        }
        b = Math.min(1, Math.max(0, b));

        const jitter = (hash(i * 7919 + tick * 104729) - 0.5) * (1.2 * (1 - s) + 0.35);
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

    /* vignette */
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);

    /* sharp text over the characters: subtitle and progress bar */
    const fade = 1 - Math.min(1, exitT * 1.5);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    if (CONFIG.subtitle) {
      const a = Math.min(1, Math.max(0, (p - 0.7) / 0.3)) * fade;
      const base = CONFIG.subtitle.toUpperCase();
      const spaced = base
        .split(" ")
        .map((w) => w.split("").join(" "))
        .join("   ");
      let sz = fs * 1.15;
      ctx.font = `${sz}px ${CONFIG.font}`;
      let txt = spaced;
      if (ctx.measureText(txt).width > W * 0.92) txt = base; // too wide: no letter spacing
      const wd = ctx.measureText(txt).width;
      if (wd > W * 0.92) {
        sz *= (W * 0.92) / wd;
        ctx.font = `${sz}px ${CONFIG.font}`;
      } // still too wide: shrink
      ctx.fillStyle = `rgba(255,214,150,${a * 0.9})`;
      ctx.fillText(txt, W / 2, nameBottom + ch * 2.2);
    }
    const N = 34,
      filled = Math.round(p * N),
      pct = String(Math.round(p * 100)).padStart(3, "0");
    ctx.font = `${fs}px ${CONFIG.font}`;
    ctx.fillStyle = `rgba(226,120,50,${0.85 * fade})`;
    ctx.fillText(`[${"=".repeat(filled)}${".".repeat(N - filled)}]  ${pct}%`, W / 2, H - ch * 3);

    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
