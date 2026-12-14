// Coordinates follow the 1000-unit-wide alpine engraving.
(() => {
  const cover = document.querySelector(".cover");
  const intro = cover.querySelector(".intro");
  const editor = cover.querySelector("#editor");
  const mobile = matchMedia("(max-width: 850px)");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const layer = document.createElement("div");
  layer.className = "alpine";
  layer.innerHTML = `
    <svg aria-hidden="true" viewBox="0 0 1000 626" fill="#34241b" stroke-linejoin="round" stroke-linecap="round">
      <ellipse id="shadow" rx="19" ry="1.6" opacity=".19"/>
      <g id="stag">
        <g fill="none" stroke="#72533b" stroke-width="2.2"><path id="farHind"/><path id="farFore"/></g>
        <path d="M-19 -2 Q-27 -3 -26 -11 Q-19 -10 -17 -5Z"/>
        <path d="M-20 2 Q-24 -11 -13 -10 Q1 -7 11 -10 L18 -21 L23 -19 L19 -4 Q18 6 9 6 Q-1 2 -11 5 L-15 8Z"/>
        <g id="head" transform="translate(20 -19)">
          <path d="M-3 1 Q-6 -4 -9 -7 Q-4 -8 0 -4 Q4 -6 8 -2 L14 0 L13 3 L4 3 L1 6Z"/>
          <path d="M1 -3 Q-8 -12 -12 -19 M-4 -9 L-4 -16 M-8 -13 L-15 -15 M3 -4 Q-1 -10 4 -18 M1 -12 L6 -14 M1 -11 L-1 -17" stroke="#34241b" stroke-width="1.2" fill="none"/>
          <circle cx="6" cy="-1" r=".85" fill="#fff4df"/>
        </g>
        <path d="M-20 -5 Q-19 -9 -15 -8 L-17 0Z" fill="#fff0d8"/>
        <g fill="none" stroke="#34241b" stroke-width="2.5"><path id="hind"/><path id="fore"/></g>
      </g>
      <g id="hiker" fill="#241d19" stroke="#241d19">
        <path id="boots" stroke-width="2.9" fill="none"/>
        <g id="torso">
          <rect x="-6" y="-9" width="5" height="8" rx="1.6"/>
          <path d="M-2 0 L-2 -9 Q2 -12 3 -8 L2 0Z" fill="#bb391b"/>
          <circle cy="-12" r="2.35"/><path d="M-3 -13 H4"/>
          <path id="arms" stroke-width="2.1" fill="none"/>
          <g id="pole">
            <path d="M0 8 V-14" stroke-width="1.2"/>
            <path id="flag" fill="#d3380d" stroke="none"/>
          </g>
        </g>
      </g>
    </svg>
    <button type="button"></button>`;
  const svg = layer.querySelector("svg");
  const button = layer.querySelector("button");
  const parts = Object.fromEntries(
    Array.from(svg.querySelectorAll("[id]"), (el) => [el.id, el]),
  );
  const move = (el, transform) => el.setAttribute("transform", transform);
  const path = (el, d) => el.setAttribute("d", d);
  const clamp = (x) => Math.max(0, Math.min(1, x));
  const smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
  const mix = (a, b, t) => a + (b - a) * t;
  const wave = (t) => Math.sin(2 * Math.PI * t);

  // Joint positions at extension, landing, push-off and gathering.
  const back = [
    [-15, 5, -28, 9, -37, 12],
    [-10, 7, -19, 14, -14, 20],
    [-5, 7, -14, 14, -3, 22],
    [-12, 8, -23, 15, -28, 21],
  ];
  const front = [
    [21, 4, 29, 7, 36, 11],
    [16, 9, 18, 16, 19, 22],
    [9, 10, 4, 17, 0, 22],
    [18, 8, 13, 14, 8, 11],
  ];
  function leg(el, poses, t) {
    const frame = (t % 1) * 4,
      i = Math.floor(frame);
    const [x, y, u, v, a, b] = poses[i].map((n, j) =>
      mix(n, poses[(i + 1) % 4][j], frame - i),
    );
    const hip = poses === back ? -15 : 13;
    path(el, `M${hip} 0 L${x} ${y} L${u} ${v} L${a} ${b} l1.3 1`);
  }
  let ground;
  function prance(t) {
    const x = -55 + 130 * t;
    parts.stag.style.display = parts.shadow.style.display =
      x > 1055 ? "none" : "";
    if (x > 1055) return;
    const phase = t * 1.55;
    const leap = (1 + Math.cos(phase * 2 * Math.PI)) / 2;
    const y = mobile.matches
      ? ground
      : mix(ground - 24, ground, smooth(x / 350)) - 3 * wave(x / 430);
    const scale = mobile.matches ? 1.25 : 0.8;
    move(
      parts.stag,
      `translate(${x} ${y - scale * (22 + 14 * leap)}) scale(${scale}) rotate(${8 * wave(phase)})`,
    );
    move(parts.shadow, `translate(${x} ${y}) scale(${1 - 0.4 * leap} 1)`);
    move(parts.head, `translate(20 -19) rotate(${6 * wave(phase + 0.1)})`);
    leg(parts.hind, back, phase);
    leg(parts.fore, front, phase);
    leg(parts.farHind, back, phase + 0.14);
    leg(parts.farFore, front, phase + 0.14);
  }

  const ridge = [
    [754, 114],
    [776, 126],
    [794, 131],
    [811, 120],
    [829, 109],
    [843, 105],
    [862, 95],
    [870, 96],
    [879, 84],
    [892, 76],
  ];
  function elevation(x) {
    const i = ridge.findIndex(([px]) => px >= x);
    if (i <= 0) return i === 0 ? 114 : 76;
    const [a, b] = ridge[i - 1],
      [c, d] = ridge[i];
    return mix(b, d, (x - a) / (c - a));
  }
  function climb(t) {
    const step = Math.min(24, t * 2.6);
    const x = 754 + step * 5.75;
    const raise = smooth((t - 9.3) / 1.25);
    const size = mobile.matches ? 1.45 : 0.92;
    const y = elevation(x) - size * (9 + Math.abs(wave(step / 2)));
    move(parts.hiker, `translate(${x} ${y}) scale(${size})`);
    function boot(side) {
      const f = (step + side) % 2;
      const offset = (f < 1 ? smooth(f) * 2 - 1 : 1) - (f - 1);
      const dx = mix(
        ((offset - 0.5) * 5.75) / size,
        side ? 3 : -3,
        smooth(step - 23),
      );
      const dy =
        (elevation(x + dx * size) - y) / size -
        (f < 1 ? 3 * Math.sin(f * Math.PI) : 0);
      return `M0 0 L${dx / 2 + 2} ${dy / 2} L${dx} ${dy} h1.6`;
    }
    path(parts.boots, boot(0) + boot(1));
    move(parts.torso, `rotate(${(1 - raise) * (15 + 4 * wave(step / 2))})`);
    const hand = mix(-3 + wave(step / 2), -8, raise);
    path(
      parts.arms,
      `M0 -8 L2 ${hand + 2} L7 ${hand} M-2 -8 L-5 -5 L${-5 - 4 * raise} ${-2 - 9 * raise}`,
    );
    move(
      parts.pole,
      `translate(7 ${hand}) rotate(${(1 - raise) * (14 * wave(step / 2) - 8)})`,
    );
    const flutter = wave(t * 1.3) * 1.8;
    move(parts.flag, `translate(0 -14) scale(${raise})`);
    path(
      parts.flag,
      `M0 0 C6 -4 11 ${4 + flutter} 18 ${flutter} L15 ${4 + flutter} L18 ${9 + flutter} C11 ${13 + flutter} 6 5 0 9Z`,
    );
    parts.pole
      .querySelector("path")
      .setAttribute("d", `M0 11 V${-4 - 10 * raise}`);
  }
  let elapsed = 0,
    last,
    frame,
    visible = false,
    paused = reduced.matches;
  function paint() {
    const t = elapsed % 24;
    parts.hiker.style.opacity = String(1 - smooth(t - 23));
    prance(t);
    climb(t);
  }
  function layout() {
    const small = mobile.matches;
    const parent = small ? intro : cover;
    if (layer.parentNode !== parent) parent.append(layer);
    const unit = layer.clientWidth / 1000;
    const clearance =
      (editor.getBoundingClientRect().bottom -
        cover.getBoundingClientRect().top) /
      unit;
    ground = small ? 228 : Math.max(606, clearance + 68);
    svg.setAttribute("viewBox", `0 0 1000 ${small ? 240 : ground + 18}`);
    paint();
  }
  function tick(now) {
    if (last !== undefined) elapsed += Math.min(80, now - last) / 1000;
    last = now;
    paint();
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    last = undefined;
    const label = paused
      ? "Play landscape animation"
      : "Pause landscape animation";
    button.title = label;
    button.setAttribute("aria-label", label);
    button.textContent = paused ? "▶" : "Ⅱ";
    if (!paused && visible && !document.hidden)
      frame = requestAnimationFrame(tick);
  }
  function preference() {
    paused = reduced.matches;
    elapsed = paused ? 12 : 0;
    layout();
    sync();
  }
  button.onclick = () => {
    paused = !paused;
    sync();
  };
  reduced.addEventListener("change", preference);
  document.addEventListener("visibilitychange", sync);
  preference();
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(layer);
  const resize = new ResizeObserver(layout);
  resize.observe(cover);
  resize.observe(editor);
  mobile.addEventListener("change", layout);
})();
