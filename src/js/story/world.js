// The first Method module (#world): the six parts a coding agent writes, each a layer on one fixed view of the lab
// bench (shot S05 of the film). The parts are buttons; the first time the picture comes into view the module steps
// through all six once, and a visitor can pick any part at any time.
import { once, watch, reducedMotion } from "../lib/util.js";

const SVG = "http://www.w3.org/2000/svg";
const W = 1120;                          // the frame's own units: data-to, --x and --y are pixels of the 1120 × 630 render
// how long each part stays on during the first pass through them, ms; the last part stays
const DWELL = { objects: 2400, sampler: 4400, goals: 2800, safety: 2400, rules: 3200 };
const LAYOUT_MS = 1000;                  // each sampled layout in turn

const root = document.getElementById("world");
const frame = root.querySelector(".world-frame");
const buttons = [...root.querySelectorAll(".wpart")];
const parts = buttons.map(b => b.dataset.part);
const whole = frame.querySelector(".w-whole");
const seeds = [...frame.querySelectorAll(".w-seed")];
const layoutNo = frame.querySelector(".w-layout .num");
const run = frame.querySelector(".w-run");
const leads = frame.querySelector(".w-leads");
const labels = [...frame.querySelectorAll(".w-label[data-to]")];

// one leader per label, in the label's layer, drawn after the label appears
const leaders = labels.map(label => {
  const g = document.createElementNS(SVG, "g");
  g.dataset.layer = label.dataset.layer;
  g.style.setProperty("--i", label.style.getPropertyValue("--i"));
  g.innerHTML = '<path/><circle r="4"/>';
  leads.append(g);
  return g;
});
const layered = [...root.querySelectorAll("[data-layer]")];

// Each leader runs from the nearest point of its label's box to the thing the label is about, in the frame's pixels.
// offset* give the label's box without its entering transform.
function layout() {
  const width = frame.clientWidth, height = frame.clientHeight;
  const s = width / W;
  leads.setAttribute("viewBox", `0 0 ${width} ${height}`);
  labels.forEach((label, k) => {
    const [tx, ty] = label.dataset.to.split(" ").map(v => Number(v) * s);
    const left = label.offsetLeft, top = label.offsetTop;
    const x = Math.min(Math.max(tx, left), left + label.offsetWidth);
    const y = Math.min(Math.max(ty, top), top + label.offsetHeight);
    const path = leaders[k].querySelector("path"), dot = leaders[k].querySelector("circle");
    path.setAttribute("d", `M${x} ${y}L${tx} ${ty}`);
    path.style.setProperty("--len", Math.hypot(tx - x, ty - y));
    dot.setAttribute("cx", tx);
    dot.setAttribute("cy", ty);
  });
}

let part = null;
let inView = false;
let layoutTimer = 0;

// The sampled layouts in turn, each fading in over the last; with reduced motion all four at once, as a 2 × 2 mosaic.
function cycleLayouts() {
  if (reducedMotion) {
    for (const seed of seeds) seed.classList.add("on");
    return;
  }
  let k = 0;
  const next = () => {
    seeds.forEach((seed, i) => seed.classList.toggle("on", i === k));
    layoutNo.textContent = k + 1;
    k = (k + 1) % seeds.length;
  };
  next();
  layoutTimer = setInterval(next, LAYOUT_MS);
}

function playRun() {
  if (part === "expert" && inView && !reducedMotion) run.play();
}

// Show one part: its layer enters again from the start, every other layer leaves.
function select(next) {
  part = next;
  buttons.forEach(b => b.setAttribute("aria-pressed", String(b.dataset.part === next)));
  for (const el of layered) el.classList.remove("on");
  void frame.offsetWidth;
  for (const el of layered) if (el.dataset.layer === next) el.classList.add("on");
  whole.classList.toggle("on", next !== "objects");
  clearInterval(layoutTimer);
  for (const seed of seeds) seed.classList.remove("on");
  if (next === "sampler") cycleLayouts();
  if (next === "expert") {
    run.currentTime = 0;
    playRun();
  } else {
    run.pause();
  }
}

let tour = 0;
let picked = false;
function advance(k) {
  select(parts[k]);
  if (k < parts.length - 1) tour = setTimeout(() => advance(k + 1), DWELL[parts[k]]);
}

buttons.forEach(b => b.addEventListener("click", () => {
  picked = true;
  clearTimeout(tour);
  select(b.dataset.part);
}));
watch(frame, () => { inView = true; playRun(); }, () => { inView = false; run.pause(); }, 0.5);

new ResizeObserver(layout).observe(frame);
document.fonts.ready.then(layout);

if (reducedMotion) {
  run.controls = true;
  select("objects");
} else {
  once(frame, () => { if (!picked) advance(0); }, 0.6);
}
