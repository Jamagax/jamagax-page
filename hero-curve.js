/* Hero: CRVCo Fig. 020 en vivo.
   Dos cúbicas de Bézier unidas en J. El tramo B cambia entre G0, G1 y G2;
   el peine de curvatura y el círculo osculador se calculan en cada cuadro. */
(() => {
  const canvas = document.getElementById("hero-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const hud = {
    level: document.getElementById("hud-level"),
    name: document.getElementById("hud-name"),
    k: document.getElementById("hud-k"),
    bar: document.getElementById("hud-bar"),
    value: document.getElementById("hud-value")
  };
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    && new URLSearchParams(location.search).get("motion") !== "1";

  const COLORS = ["#7ef0ef", "#a3a6ff", "#ee8ff0"]; // G0 cian · G1 violeta · G2 rosa
  const GOLD = "#ffc677";
  const NAMES = {
    es: ["Posición · comparten el punto, con quiebre", "Tangencia · la curvatura salta", "Curvatura · el peine es continuo"],
    en: ["Position · they share the point, with a break", "Tangency · curvature jumps", "Curvature · the comb is continuous"]
  };

  /* ---------- Bézier ---------- */
  const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
  const mul = (a, s) => [a[0] * s, a[1] * s];
  const len = (a) => Math.hypot(a[0], a[1]);
  const norm = (a) => mul(a, 1 / (len(a) || 1));
  const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const rot = (a, ang) => [a[0] * Math.cos(ang) - a[1] * Math.sin(ang), a[0] * Math.sin(ang) + a[1] * Math.cos(ang)];

  function bez(P, t) {
    const u = 1 - t;
    return [
      u * u * u * P[0][0] + 3 * u * u * t * P[1][0] + 3 * u * t * t * P[2][0] + t * t * t * P[3][0],
      u * u * u * P[0][1] + 3 * u * u * t * P[1][1] + 3 * u * t * t * P[2][1] + t * t * t * P[3][1]
    ];
  }
  function d1(P, t) {
    const u = 1 - t;
    return [
      3 * (u * u * (P[1][0] - P[0][0]) + 2 * u * t * (P[2][0] - P[1][0]) + t * t * (P[3][0] - P[2][0])),
      3 * (u * u * (P[1][1] - P[0][1]) + 2 * u * t * (P[2][1] - P[1][1]) + t * t * (P[3][1] - P[2][1]))
    ];
  }
  function d2(P, t) {
    const u = 1 - t;
    return [
      6 * (u * (P[2][0] - 2 * P[1][0] + P[0][0]) + t * (P[3][0] - 2 * P[2][0] + P[1][0])),
      6 * (u * (P[2][1] - 2 * P[1][1] + P[0][1]) + t * (P[3][1] - 2 * P[2][1] + P[1][1]))
    ];
  }
  function curvature(P, t) {
    const a = d1(P, t), b = d2(P, t);
    const s = len(a);
    return { k: (a[0] * b[1] - a[1] * b[0]) / (s * s * s || 1), tan: norm(a) };
  }

  /* ---------- Geometría (espacio de diseño, y hacia abajo) ---------- */
  function curveA(time) {
    const w = reduced ? 0 : time;
    return [
      [0.06, 0.78],
      [0.10 + 0.015 * Math.sin(w * 0.7), 0.26 + 0.02 * Math.cos(w * 0.5)],
      [0.36 + 0.02 * Math.cos(w * 0.6), 0.14 + 0.015 * Math.sin(w * 0.8)],
      [0.52, 0.42]
    ];
  }

  // Tramo B para cada nivel de continuidad, construido desde el final de A.
  function curveB(A, level) {
    const J = A[3];
    const tA = norm(sub(A[3], A[2]));          // tangente de llegada
    const nA = [-tA[1], tA[0]];                // normal izquierda
    const kA = curvature(A, 1).k;
    const a = 0.16;                            // largo del primer brazo
    const end = [0.97, 0.66];
    if (level === 0) {
      const dir = rot(tA, -1.35);              // quiebre: otra dirección
      const Q1 = add(J, mul(dir, a));
      return [J, Q1, add(Q1, [0.16, 0.02]), [0.95, 0.30]];
    }
    const Q1 = add(J, mul(tA, a));
    // G2: la distancia de Q2 a la tangente fija la curvatura inicial: k = (2/3)·h / a²
    const hG2 = 1.5 * kA * a * a;
    const h = level === 1 ? -hG2 * 1.4 : hG2;  // G1: misma tangente, curvatura distinta
    const Q2 = add(add(Q1, mul(tA, 0.17)), mul(nA, h));
    return [J, Q1, Q2, end];
  }

  /* ---------- Línea de tiempo ---------- */
  const HOLD = 2.8, MOVE = 1.3, STEP = HOLD + MOVE;
  const fixed = new URLSearchParams(location.search).get("g");
  function phase(time) {
    if (fixed !== null) { const g = Math.max(0, Math.min(2, +fixed)); return { from: g, to: g, p: 1 }; }
    if (reduced) return { from: 2, to: 2, p: 1 };
    const cycle = time % (STEP * 3);
    const i = Math.floor(cycle / STEP);
    const local = cycle - i * STEP;
    const p = local < HOLD ? 0 : (local - HOLD) / MOVE;
    const e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
    return { from: i, to: (i + 1) % 3, p: e };
  }

  /* ---------- Dibujo ---------- */
  let W = 0, H = 0, dpr = 1, box = { x: 0, y: 0, s: 1 };
  function resize() {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = r.width; H = r.height;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    const narrow = W < 860;
    const areaX = narrow ? 0.04 * W : 0.43 * W;
    const areaW = narrow ? 0.92 * W : 0.54 * W;
    const areaY = narrow ? H - 470 : 0.08 * H;
    const areaH = narrow ? 300 : 0.64 * H;
    const s = Math.min(areaW / 1.0, areaH / 0.9);
    box = { x: areaX + (areaW - s) / 2, y: areaY + (areaH - 0.9 * s) / 2, s };
  }
  const X = (p) => [box.x + p[0] * box.s, box.y + p[1] * box.s];

  function hexA(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
  }
  function mix(c1, c2, t) {
    const a = parseInt(c1.slice(1), 16), b = parseInt(c2.slice(1), 16);
    const ch = (sh) => Math.round(((a >> sh) & 255) + ((((b >> sh) & 255) - ((a >> sh) & 255)) * t));
    return "#" + [16, 8, 0].map((sh) => ch(sh).toString(16).padStart(2, "0")).join("");
  }

  function drawComb(P, color, teeth, scale) {
    const tips = [];
    ctx.strokeStyle = hexA(color, 0.55);
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i <= teeth; i++) {
      const t = i / teeth;
      const p = bez(P, t);
      const { k, tan } = curvature(P, t);
      const n = [-tan[1], tan[0]];
      const tip = sub(p, mul(n, k * scale));
      const a = X(p), b = X(tip);
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      tips.push(b);
    }
    ctx.stroke();
    ctx.strokeStyle = "rgba(243,239,230,.38)";
    ctx.beginPath();
    tips.forEach((b, i) => (i ? ctx.lineTo(b[0], b[1]) : ctx.moveTo(b[0], b[1])));
    ctx.stroke();
  }

  function drawCurve(P, color, width) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = "round";
    ctx.shadowColor = color;
    ctx.shadowBlur = 18;
    ctx.beginPath();
    for (let i = 0; i <= 80; i++) {
      const q = X(bez(P, i / 80));
      i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]);
    }
    ctx.stroke();
    ctx.restore();
  }

  function ring(p, color, r) {
    const q = X(p);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(q[0], q[1], r, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(q[0], q[1], r * 0.42, 0, Math.PI * 2); ctx.fill();
  }

  function frame(ms) {
    const time = ms / 1000;
    const A = curveA(time);
    const ph = phase(time);
    const Bf = curveB(A, ph.from), Bt = curveB(A, ph.to);
    const B = Bf.map((q, i) => lerp(q, Bt[i], ph.p));
    const level = ph.p < 0.5 ? ph.from : ph.to;
    const color = mix(COLORS[ph.from], COLORS[ph.to], ph.p);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // ejes como en las láminas
    const o = X(A[0]);
    ctx.strokeStyle = "rgba(243,239,230,.12)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(o[0], o[1] - 0.72 * box.s); ctx.lineTo(o[0], o[1]);
    ctx.lineTo(o[0] + 0.95 * box.s, o[1]);
    ctx.stroke();

    const scale = 0.018;
    drawComb(A, color, 42, scale);
    drawComb(B, color, 42, scale);

    // círculo osculador que recorre la curva (Fig. 019)
    if (!reduced) {
      const s = (Math.sin(time * 0.35) + 1) / 2 * 1.9 + 0.05;
      const P = s < 1 ? A : B;
      const t = s < 1 ? s : s - 1;
      const { k, tan } = curvature(P, t);
      if (Math.abs(k) > 1.25) {
        const p = bez(P, t);
        const n = [-tan[1], tan[0]];
        const c = add(p, mul(n, 1 / k));
        const pc = X(p), cc = X(c);
        const r = Math.abs(1 / k) * box.s;
        ctx.strokeStyle = "rgba(243,239,230,.28)";
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(cc[0], cc[1], r, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = hexA(GOLD, 0.8);
        ctx.beginPath(); ctx.moveTo(pc[0], pc[1]); ctx.lineTo(cc[0], cc[1]); ctx.stroke();
        ctx.fillStyle = GOLD;
        ctx.beginPath(); ctx.arc(pc[0], pc[1], 3.5, 0, Math.PI * 2); ctx.fill();
      }
    }

    drawCurve(A, color, 3);
    drawCurve(B, color, 3);
    ring(A[0], "#f3efe6", 9);
    ring(A[3], color, 10);

    // HUD
    const lang = document.documentElement.lang === "en" ? "en" : "es";
    const kL = curvature(A, 1).k, kR = curvature(B, 0).k;
    if (hud.level) {
      hud.level.textContent = "G" + level;
      hud.level.style.color = COLORS[level];
      hud.name.textContent = NAMES[lang][level];
      hud.k.textContent = `κ⁻ ${Math.abs(kL).toFixed(2)}   κ⁺ ${Math.abs(kR).toFixed(2)}`;
      const g = (ph.from + (ph.to - ph.from) * ph.p) / 3;
      const gv = ph.to === 0 && ph.from === 2 ? (2 / 3) * (1 - ph.p) : g;
      hud.bar.style.transform = `scaleX(${Math.max(0.02, gv)})`;
      hud.bar.style.background = color;
      hud.value.textContent = "ĝ " + gv.toFixed(2);
    }
  }

  let visible = true, raf = 0;
  function loop(ms) {
    raf = requestAnimationFrame(loop);
    if (!visible || document.hidden) return;
    frame(ms);
  }
  resize();
  new ResizeObserver(() => { resize(); if (reduced) frame(0); }).observe(canvas);
  new IntersectionObserver((e) => { visible = e[0].isIntersecting; }).observe(canvas);
  if (reduced) { frame(0); } else { raf = requestAnimationFrame(loop); }
})();
