// On a real robot: four conditions on one clock, the annotated replay, the coaching, simulation beside the real robot,
// and the microscope (film S10, PhysHow-demo-v2/web/js/shots/s10.js and tools/s10/extract.py).
import { setState, clock as mss } from "../lib/util.js";
import { Clock, playBar } from "./clock.js";

const root = document.getElementById("robot");
const FPS = 30;

// One trial of each condition. A tile clip holds one frame per speed / 30 s of its trial; `end` is the trial's length in s.
const TASKS = {
  tube: {
    title: "Placing a test tube in a rack",
    sub: "One trial of each condition, played together at 90×. Under each picture: successful trials out of five and the mean time per trial.",
    speed: 90, span: 600, ticks: [0, 2, 4, 6, 8, 10],
    rows: [
      { label: "Zero-shot", id: "s10_tile_zs", frames: 112, end: 336, state: "fail", bar: "fail", stat: ["0/5", "failed", "fail"] },
      { label: "Human-guided", id: "s10_tile_hil", frames: 170, end: 509, state: "pass", bar: "human", stat: ["3/5", "14.2 min on average"] },
      { label: "Astra + experience", id: "s10_tile_astra", frames: 125, end: 376, state: "pass", bar: "pass", stat: ["5/5", "7.1 min on average", "pass"], auto: true },
      { label: "Fable + experience", id: "s10_tile_fable", frames: 107, end: 320, state: "pass", bar: "pass", stat: ["5/5", "4.9 min on average", "pass"], auto: true },
    ],
    caption: "With the experience library, Astra runs 2.0× and Fable 2.9× faster than Astra under live operator guidance.",
    steps: ["Tilted grasp", "Check hold", "Turn upright", "Insert and release"],
    realSpeed: ["5×", "5×", "5×", "5×"],
  },
  slide: {
    title: "Mounting a microscope slide",
    sub: "One trial of each condition, played together at 100×. Under each picture: the outcome of the trial shown.",
    speed: 100, span: 960, ticks: [0, 4, 8, 12, 16],
    rows: [
      { label: "Zero-shot", id: "s10_stile_zs", frames: 162, end: 541, state: "fail", bar: "fail", stat: ["failed", "placement went wrong", "fail"] },
      { label: "Human-guided", id: "s10_stile_hil", frames: 281, end: 934, state: "fail", bar: "human", stat: ["failed", "slide would not seat", "fail"] },
      { label: "Astra + experience", id: "s10_stile_astra", frames: 176, end: 584, state: "pass", bar: "pass", stat: ["mounted", "slide clamped in the clip", "pass"], auto: true },
      { label: "Fable + experience", id: "s10_stile_fable", frames: 124, end: 414, state: "fail", bar: "pass", stat: ["failed", "slide not clamped", "fail"], auto: true },
    ],
    caption: "Across five trials, zero-shot Astra never grasps the slide and guided Astra never places it correctly; with the library both models grasp it in every trial. Full mounting remains hard: 1 of 5 trials.",
    steps: ["End grasp", "Pull partway, regrip", "Lay in frame", "Push sliders"],
    realSpeed: ["5×", "10×", "10×", "10×"],
  },
};
// microscope: each trial plays whole at its own speed, n frames; done: clip frames at which each step is done;
// fail: the step at which the trial stops, marked when its footage ends
const MICROSCOPE = [
  { label: "Zero-shot", id: "s10_ms_zs", speed: "50×", n: 319, done: [88], fail: 1 },
  { label: "Human-guided", id: "s10_ms_hil", speed: "130×", n: 320, done: [36, 177], fail: 2 },
  { label: "Astra + experience", id: "s10_ms_astra", speed: "50×", n: 283, done: [56, 185, 221, 282] },
  { label: "Fable + experience", id: "s10_ms_fable", speed: "40×", n: 284, done: [24, 101, 204, 283] },
];
const MS_STEPS = ["Grasp", "Pull out", "Place", "Clamp"];
// the replay of Astra + experience: the clip's cuts (first frame, speed) and the coaching clip's speed
const ASTRA_CUTS = [[0, "25×"], [106, "15×"], [175, "50×"], [278, "5×"]];
const ASTRA_FRAMES = 392, HIL_FRAMES = 462;

const hold = frames => t => Math.min(t, frames / FPS - 1 / 60);

// ---- task switch ---------------------------------------------------------------------------------------
const trials = root.querySelector('[data-panel="trials"]');
const msPanel = root.querySelector('[data-panel="ms"]');
const taskTabs = [...root.querySelectorAll(".task-seg button")];
for (const b of taskTabs) {
  b.addEventListener("click", () => {
    for (const o of taskTabs) o.setAttribute("aria-selected", String(o === b));
    const task = b.dataset.task;
    trials.hidden = task === "ms";
    msPanel.hidden = task !== "ms";
    if (task !== "ms") showTask(task);
  });
}

// ---- four conditions on one clock ----------------------------------------------------------------------
const tilesBox = root.querySelector(".race-tiles");
const rowsBox = root.querySelector(".race-rows");
const raceBar = playBar();
root.querySelector(".race-bar").append(raceBar);
const race = new Clock({ root: tilesBox, bar: raceBar, duration: 1, tracks: [] });

function showTask(key) {
  const T = TASKS[key];
  root.querySelector(".race-title").textContent = T.title;
  root.querySelector(".race-sub").textContent = T.sub;
  root.querySelector(".race-cap").textContent = T.caption;
  for (const el of trials.querySelectorAll("[data-only]")) el.hidden = el.dataset.only !== key;
  tilesBox.innerHTML = T.rows.map(r => `<div class="race-cell">
      <div class="tile"><span class="tile-bar"><span>${r.label}</span><span class="mark"></span></span>
        <span class="tile-media"><video muted playsinline preload="metadata" data-poster="media/b/robot/${r.id}.jpg" data-src="media/b/robot/${r.id}.mp4"></video></span></div>
      <p class="label soft race-auto">${r.auto ? "no human in the loop" : "&nbsp;"}</p>
      <div class="stat race-stat ${r.stat[2] ?? ""}"><p class="race-v">${r.stat[0]}</p><p class="cap">${r.stat[1]}</p></div>
    </div>`).join("");
  rowsBox.innerHTML = T.rows.map(r => `<div class="race-row"><span class="race-name label">${r.label}</span>
      <div class="race-track"><span class="race-fill ${r.bar}" style="--w: ${r.end / T.span}"></span><span class="race-end num ${r.state}" style="--x: ${r.end / T.span}">${mss(r.end)}</span></div></div>`).join("")
    + `<div class="race-row race-axis"><span></span><div class="race-ticks">${T.ticks.map(m => `<span style="--x: ${(m * 60) / T.span}">${m} min</span>`).join("")}</div></div>`;
  const cells = [...tilesBox.children];
  const fills = [...rowsBox.querySelectorAll(".race-fill")];
  const ends = [...rowsBox.querySelectorAll(".race-end")];
  const last = Math.max(...T.rows.map(r => r.end));
  race.load({
    duration: last / T.speed,
    tracks: cells.map((c, i) => ({ video: c.querySelector("video"), at: hold(T.rows[i].frames) })),
    label: t => `${mss(t * T.speed)} at ${T.speed}×`,
    onTime: t => {
      const real = t * T.speed;
      T.rows.forEach((r, i) => {
        const over = real >= r.end;
        const mark = cells[i].querySelector(".mark");
        if (over) setState(mark, r.state);
        else mark.removeAttribute("data-state");
        cells[i].querySelector(".race-stat").classList.toggle("shown", over);
        fills[i].style.setProperty("--p", Math.min(real, r.end) / r.end);
        ends[i].classList.toggle("shown", over);
      });
    },
  });
  showGrid(key);
}

// ---- replay with notes, and coaching with bubbles ---------------------------------------------------------
function litReplay(box, selector, barBox, frames, extra = () => {}) {
  const items = [...box.querySelectorAll(selector)];
  const video = box.querySelector("video");
  const bar = playBar();
  box.querySelector(barBox).append(bar);
  const c = new Clock({
    root: video, bar, duration: frames / FPS, tracks: [{ video, at: hold(frames) }],
    onTime: t => { for (const el of items) el.classList.toggle("idle", t * FPS < +el.dataset.f); extra(t); },
  });
  for (const el of items) el.addEventListener("click", () => c.jump(+el.dataset.f / FPS + 0.01));
  return c;
}
const replay = root.querySelector(".replay");
const speedBadge = replay.querySelector(".replay-speed");
litReplay(replay, ".note", ".replay-bar", ASTRA_FRAMES, t => {
  const f = t * FPS;
  speedBadge.textContent = `${ASTRA_CUTS.filter(([from]) => f >= from).at(-1)[1]} speed`;
});
litReplay(root.querySelector(".coach"), ".bubble", ".coach-bar", HIL_FRAMES);

// ---- simulation beside the real robot: hovering a step plays both of its cells ------------------------------
const grid = root.querySelector(".s2r-grid");
function showGrid(key) {
  const T = TASKS[key];
  grid.innerHTML = `<span class="s2r-row sim label">Simulation</span><span class="s2r-row real label">Real robot</span>`
    + `<p class="s2r-mhead label"><span>Simulation</span><span>Real robot</span></p>`
    + T.steps.map((step, i) => `<div class="grid-col" style="--c: ${i + 2}">
        <p class="label grid-step"><b>${i + 1}</b> ${step}</p>
        <div class="frame grid-cell"><video muted playsinline loop preload="none" data-poster="media/b/robot/s10_grid_sim_${key}_${i}.jpg" data-src="media/b/robot/s10_grid_sim_${key}_${i}.mp4"></video></div>
        <div class="frame grid-cell"><video muted playsinline loop preload="none" data-poster="media/b/robot/s10_grid_${key}_${i}.jpg" data-src="media/b/robot/s10_grid_${key}_${i}.mp4"></video><span class="badge">${T.realSpeed[i]} speed</span></div>
      </div>`).join("");
  for (const col of grid.querySelectorAll(".grid-col")) {
    const vids = [...col.querySelectorAll("video")];
    const play = () => { col.classList.add("on"); for (const v of vids) v.play().catch(e => { if (e.name !== "AbortError") throw e; }); };
    const stop = () => { col.classList.remove("on"); for (const v of vids) { v.pause(); v.currentTime = 0; } };
    col.addEventListener("pointerenter", ev => { if (ev.pointerType === "mouse") play(); });
    col.addEventListener("pointerleave", ev => { if (ev.pointerType === "mouse") stop(); });
    col.addEventListener("click", () => (col.classList.contains("on") ? stop() : play()));
  }
}

// ---- microscope: four trials, a step bar each, on one clock ---------------------------------------------
const msGrid = root.querySelector(".ms-grid");
msGrid.innerHTML = MICROSCOPE.map(c => `<figure class="ms-pane">
    <div class="frame ms-frame"><video muted playsinline preload="metadata" data-poster="media/b/robot/${c.id}.jpg" data-src="media/b/robot/${c.id}.mp4"></video>
      <span class="badge tl">${c.label}</span><span class="badge">${c.speed} speed</span><span class="ms-res"></span></div>
    <ol class="stepbar">${MS_STEPS.map((s, k) => `<li data-n="${k + 1}" data-state="idle">${s}</li>`).join("")}</ol>
  </figure>`).join("");
const msPanes = [...msGrid.children];
const msBar = playBar();
root.querySelector(".ms-bar").append(msBar);
new Clock({
  root: msGrid, bar: msBar, duration: Math.max(...MICROSCOPE.map(c => c.n)) / FPS,
  tracks: msPanes.map((p, i) => ({ video: p.querySelector("video"), at: hold(MICROSCOPE[i].n) })),
  onTime: t => {
    const f = t * FPS;
    MICROSCOPE.forEach((c, i) => {
      const ok = c.fail === undefined;
      const ends = ok ? c.done : [...c.done, c.n];   // the clip frame each step settles at
      const steps = msPanes[i].querySelectorAll(".stepbar li");
      ends.forEach((d, k) => {
        const from = k ? ends[k - 1] : 0;
        const state = f >= d ? (!ok && k === c.fail ? "fail" : "done") : f >= from ? "active" : "idle";
        if (state === "done" || state === "fail") setState(steps[k], state);
        else steps[k].dataset.state = state;
      });
      const res = msPanes[i].querySelector(".ms-res");
      const settled = f >= (ok ? c.done[3] : c.n);
      res.textContent = ok ? "loaded and clamped" : "not loaded";
      res.className = `ms-res ${ok ? "pass" : "fail"}${settled ? " shown" : ""}`;
    });
  },
});

showTask("tube");
