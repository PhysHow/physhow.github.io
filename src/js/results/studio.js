// PhysHow-Studio: the task map, the wall of 20 environments, and the stage of one environment.
import { source, once, countUp, setState, reducedMotion, clock as mss } from "../lib/util.js";
import { Clock, playBar } from "./clock.js";

const root = document.getElementById("studio");
const data = await (await fetch("data/b/studio.json")).json();
const css = getComputedStyle(document.documentElement);
const token = name => css.getPropertyValue(name).trim();
const ms = name => parseFloat(token(name));
const domainKey = name => data.domains.find(d => d.name === name).key;
const envById = new Map(data.envs.map(e => [e.id, e]));
const predText = (atom, neg) => (neg ? "not " : "") + atom.slice(1, -1);

// ---- tabs ------------------------------------------------------------------------------------------
const tabs = [...root.querySelectorAll(".studio-tabs [role=tab]")];
function selectTab(id) {
  for (const tab of tabs) {
    const on = tab.getAttribute("aria-controls") === id;
    tab.setAttribute("aria-selected", String(on));
    document.getElementById(tab.getAttribute("aria-controls")).hidden = !on;
  }
  if (id === "studio-map") drawMap();
}
for (const tab of tabs) tab.addEventListener("click", () => selectTab(tab.getAttribute("aria-controls")));

// ---- map ---------------------------------------------------------------------------------------------
const frame = root.querySelector(".map-frame");
const canvas = frame.querySelector("canvas");
const tip = frame.querySelector(".tip");
const legend = root.querySelector(".map-legend");
const shown = new Set(data.domains.map(d => d.key));
const light = data.domains.map(() => (reducedMotion ? 1 : 0));   // how far each domain has lit up, 0..1
if (Math.abs(parseFloat(getComputedStyle(frame).aspectRatio) - data.aspect) > 1e-4) throw new Error("the map's aspect in studio.css does not match data/b/studio.json");
const R = { bg: 1.5, prior: 2, task: 3, ring: 7.5 };
const RING_MAX = 7.5, PAD = 7.5;   // largest ring radius; inset of the map so that a ring at the edge stays whole

// the legend is written in studio.html (so that the page does not shift when the data arrives); it must match the data
const legendItems = [...legend.querySelectorAll(".leg")];
if (legendItems.map(b => `${b.dataset.d} ${b.querySelector(".leg-n").textContent}`).join() !== data.domains.map(d => `${d.key} ${d.count}`).join()) {
  throw new Error("the legend in studio.html does not match data/b/studio.json");
}
legendItems.forEach(b => b.addEventListener("click", () => {
  const on = !shown.has(b.dataset.d);
  on ? shown.add(b.dataset.d) : shown.delete(b.dataset.d);
  b.setAttribute("aria-pressed", String(on));
  drawMap();
}));

let view;   // { w, h } of the canvas in CSS pixels
const toPx = (x, y) => [PAD + x * (view.w - 2 * PAD), PAD + y * (view.h - 2 * PAD)];

// the ring radius at this size: as large as RING_MAX allows while no two rings overlap (with their stroke)
function ringRadius() {
  const ps = data.envs.map(e => toPx(...e.map));
  let min = Infinity;
  ps.forEach((p, i) => ps.slice(i + 1).forEach(q => { min = Math.min(min, Math.hypot(p[0] - q[0], p[1] - q[1])); }));
  return Math.min(RING_MAX, (min - 1.5) / 2 - 0.5);
}

function drawMap() {
  const rect = canvas.getBoundingClientRect();
  if (!rect.width) return;
  const dpr = devicePixelRatio;
  view = { w: rect.width, h: rect.height };
  R.ring = ringRadius();
  R.task = R.ring < RING_MAX ? 2.25 : 3;
  canvas.width = Math.round(rect.width * dpr);
  canvas.height = Math.round(rect.height * dpr);
  const g = canvas.getContext("2d");
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const dots = (pts, r) => { g.beginPath(); for (const p of pts) { const [x, y] = toPx(p[0], p[1]); g.moveTo(x + r, y); g.arc(x, y, r, 0, 2 * Math.PI); } g.fill(); };
  g.fillStyle = token("--rule");
  g.globalAlpha = 0.55;
  dots(data.background, R.bg);
  g.fillStyle = token("--ink-soft");
  g.globalAlpha = 0.5;
  dots(data.prior, R.prior);
  data.domains.forEach((d, i) => {
    if (!shown.has(d.key) || !light[i]) return;
    g.fillStyle = token(`--d-${d.key}`);
    g.globalAlpha = light[i];
    dots(data.tasks.filter(t => t[2] === i), R.task);
  });
  g.globalAlpha = Math.min(...light);
  g.strokeStyle = token("--ink");
  g.lineWidth = 1.5;
  for (const e of data.envs) {
    if (!shown.has(domainKey(e.domain))) continue;
    const [x, y] = toPx(...e.map);
    g.beginPath();
    g.arc(x, y, R.ring, 0, 2 * Math.PI);
    g.stroke();
  }
  g.globalAlpha = 1;
}

// the thing under the pointer: a ring (an environment to open) before a task point
function hit(px, py, slack = 3) {
  let best = null, bestD = Infinity;
  for (const e of data.envs) {
    if (!shown.has(domainKey(e.domain))) continue;
    const [x, y] = toPx(...e.map);
    const d = Math.hypot(x - px, y - py);
    if (d <= R.ring + slack && d < bestD) { best = { env: e, x, y }; bestD = d; }
  }
  if (best) return best;
  data.tasks.forEach(t => {
    if (!shown.has(data.domains[t[2]].key)) return;
    const [x, y] = toPx(t[0], t[1]);
    const d = Math.hypot(x - px, y - py);
    if (d <= 6 && d < bestD) { best = { name: t[3], x, y }; bestD = d; }
  });
  return best;
}
canvas.addEventListener("pointermove", ev => {
  const rect = canvas.getBoundingClientRect();
  const h = hit(ev.clientX - rect.left, ev.clientY - rect.top);
  tip.hidden = !h;
  canvas.style.cursor = h?.env ? "pointer" : "";
  if (!h) return;
  tip.textContent = h.env ? `${h.env.title} · open` : h.name;
  tip.style.left = `${h.x}px`;
  tip.style.top = `${h.y - (h.env ? R.ring : R.task)}px`;
});
canvas.addEventListener("pointerleave", () => { tip.hidden = true; });
canvas.addEventListener("click", ev => {
  const rect = canvas.getBoundingClientRect();
  const h = hit(ev.clientX - rect.left, ev.clientY - rect.top, ev.pointerType === "touch" ? 12 : 3);   // a fingertip is wider than a ring
  if (!h?.env) return;
  selectTab("studio-envs");
  openEnv(h.env.id, { transition: false });
  root.querySelector(".stage").scrollIntoView({ block: "start" });
});
new ResizeObserver(drawMap).observe(canvas);

// first time in view: the eight domains light up one after another while the count rolls to 500
once(frame, () => {
  if (reducedMotion) return;
  const each = ms("--d2"), step = ms("--stagger");
  const start = performance.now();
  countUp(root.querySelector(".map-count"), 500, step * (data.domains.length - 1) + each);
  legendItems.forEach((b, i) => { b.style.setProperty("--i", i); b.classList.add("lit"); });
  const tick = now => {
    data.domains.forEach((_, i) => { light[i] = Math.max(0, Math.min(1, (now - start - i * step) / each)); });
    drawMap();
    if (light.some(l => l < 1)) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}, 0.3);
if (!reducedMotion) { root.querySelector(".map-count").textContent = "0"; legend.classList.add("dim"); }

// ---- wall --------------------------------------------------------------------------------------------
const browse = root.querySelector(".env-browse");
const wall = root.querySelector(".env-wall");
const filter = root.querySelector(".env-filter");

const tiles = data.envs.map(e => {
  const t = document.createElement("button");
  t.type = "button";
  t.className = "tile";
  t.dataset.env = e.id;
  t.dataset.d = domainKey(e.domain);
  t.innerHTML = `<span class="tile-bar"><span>${e.title}</span><span class="mark" data-state="fail"></span></span>
    <span class="tile-media"><video muted playsinline preload="none" data-poster="media/b/tiles/${e.id}.jpg" data-src="media/b/tiles/${e.id}.mp4"></video></span>`;
  const video = t.querySelector("video");
  t.addEventListener("pointerenter", ev => {
    if (ev.pointerType !== "mouse") return;
    video.currentTime = 0;
    video.play().catch(e => { if (e.name !== "AbortError") throw e; });   // leaving before playback starts aborts it
  });
  t.addEventListener("pointerleave", () => {
    video.pause();
    video.currentTime = 0;
  });
  t.addEventListener("click", () => openEnv(e.id, { transition: true }));
  wall.append(t);
  return t;
});

// first time the wall is in view: the checks of the 20 environments turn from crosses to ticks one after another
once(wall, () => {
  const step = ms("--stagger");
  tiles.forEach((t, i) => setTimeout(() => setState(t.querySelector(".mark"), "pass"), reducedMotion ? 0 : i * step));
}, 0.2);

const filters = ["All", ...data.domains.map(d => d.name)].map(name => {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = name;
  b.setAttribute("aria-pressed", String(name === "All"));
  b.addEventListener("click", () => {
    for (const f of filters) f.setAttribute("aria-pressed", String(f === b));
    for (const t of tiles) t.hidden = name !== "All" && envById.get(t.dataset.env).domain !== name;
  });
  filter.append(b);
  return b;
});

// ---- stage -------------------------------------------------------------------------------------------
const stage = root.querySelector(".stage");
const stageFrame = stage.querySelector(".stage-frame");
const video = stageFrame.querySelector("video");
const timeline = stage.querySelector(".ptl");
const bar = playBar();
stage.querySelector(".stage-bar").append(bar);
let current = null;
const clock = new Clock({ root: stageFrame, bar, duration: 1, tracks: [] });

function fill(env) {
  stage.querySelector(".stage-dom").dataset.d = domainKey(env.domain);
  stage.querySelector(".stage-domain").textContent = env.domain;
  stage.querySelector(".stage-title").textContent = env.title;
  const guide = stage.querySelector(".stage-guide");
  guide.href = env.url;
  guide.textContent = `Adapted from the wikiHow guide “${env.guide}”`;
  stage.querySelector(".stage-instr").textContent = `“${env.instruction}”`;
  stage.querySelector(".stage-objects").innerHTML = env.objects.map(o => `<span class="mono">${o}</span>`).join("");
  stageFrame.style.setProperty("--ar", "8 / 3");
}

function loadEpisode() {
  const env = current, s = env.episode;
  source(video, `media/b/env/${env.id}.mp4`, `media/b/env/${env.id}.jpg`);
  const pct = t => `${(t / s.duration) * 100}%`;
  const row = (cls, name, spans) => `<div class="ptl-row ${cls}">${name}<div class="ptl-track">${
    spans.map(([a, b]) => `<button type="button" class="ptl-bar" data-t="${a}" style="left:${pct(a)};width:${pct(b - a)}" aria-label="Jump to ${mss(a)}"></button>`).join("")}</div></div>`;
  timeline.innerHTML = s.goals.map(g => row("goal", `<span class="pred" data-state="off">${predText(g.atom, g.neg)}</span>`, g.spans)).join("")
    + s.safety.map(c => row("broken", `<span class="safe" data-state="held">never ${c.atom.slice(1, -1)}</span>`, c.spans)).join("")
    + `<div class="ptl-row ptl-axis"><span></span><div class="ptl-ticks"><span>0:00</span><span>${mss(s.duration)}</span></div></div>`;
  const preds = [...timeline.querySelectorAll(".goal .pred")];
  const safeEls = [...timeline.querySelectorAll(".broken .safe")];
  const during = (spans, t) => spans.some(([a, b]) => t >= a && (t < b || b >= s.duration));
  clock.load({
    duration: s.duration,
    tracks: [{ video, at: t => Math.min(t, s.duration - 0.05) }],
    onTime: t => {
      timeline.style.setProperty("--p", pct(t));
      s.goals.forEach((g, i) => setState(preds[i], during(g.spans, t) ? "on" : "off"));
      s.safety.forEach((c, i) => setState(safeEls[i], during(c.spans, t) ? "broken" : "held"));
    },
  });
}
timeline.addEventListener("click", ev => {
  const barEl = ev.target.closest(".ptl-bar");
  if (barEl) { clock.jump(+barEl.dataset.t); return; }
  const track = ev.target.closest(".ptl-track");
  if (!track) return;
  const rect = track.getBoundingClientRect();
  clock.jump((ev.clientX - rect.left) / rect.width * clock.duration);
});

function swap(update, from, to) {
  if (reducedMotion) { update(); return; }
  from.style.viewTransitionName = "studio-stage";
  const vt = document.startViewTransition(() => {
    from.style.viewTransitionName = "";
    update();
    to().style.viewTransitionName = "studio-stage";
  });
  vt.finished.then(() => { to().style.viewTransitionName = ""; });
}

function openEnv(id, { transition }) {
  const env = envById.get(id);
  if (!env) throw new Error(`no environment ${id}`);
  const tile = tiles.find(t => t.dataset.env === id);
  const show = () => {
    current = env;
    fill(env);
    browse.hidden = true;
    stage.hidden = false;
    loadEpisode();
  };
  if (transition) swap(show, tile.querySelector(".tile-media"), () => stageFrame);
  else show();
  history.replaceState(null, "", `#studio/${id}`);
}

function closeEnv() {
  if (stage.hidden) return;
  const tile = tiles.find(t => t.dataset.env === current.id);
  tile.hidden = false;
  const hide = () => {
    clock.pause();
    video.removeAttribute("src");
    video.load();
    stage.hidden = true;
    browse.hidden = false;
  };
  swap(hide, stageFrame, () => tile.querySelector(".tile-media"));
  history.replaceState(null, "", "#studio");
  if (tile.getBoundingClientRect().top < 0) tile.scrollIntoView({ block: "center" });
}
stage.querySelector(".stage-back").addEventListener("click", closeEnv);
document.addEventListener("keydown", ev => { if (ev.key === "Escape") closeEnv(); });

// #studio/<environment id> opens that environment, on load and on every change of the address
function route() {
  const m = location.hash.match(/^#studio\/(.+)$/);
  if (!m) return;
  selectTab("studio-envs");
  openEnv(decodeURIComponent(m[1]), { transition: false });
  root.scrollIntoView({ block: "start" });
}
addEventListener("hashchange", route);
route();
