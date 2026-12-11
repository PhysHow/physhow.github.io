// The second Method module: the physical fail-to-pass check (shot S06 of the film). The marks of the 2 × 2 analogy
// turn once, the first time it comes into view. The five sampled scenes run once the first time they come into view:
// the four runs pass, the fifth scene's draft spills, its reading and the revision appear, and the rerun passes and is
// accepted. A visitor can pick either run of the fifth scene.
import { once, watch, setState, reducedMotion } from "../lib/util.js";

const MARK_AT = [0, 400, 1200, 1600];          // ms after the analogy comes into view: software fail, pass; physical fail, pass
const REVISE_AFTER = 800;                      // ms from the draft's reading to the revision
const RERUN_AFTER = 2000;                      // ms from the revision to the rerun, on the first pass

// ---- the analogy ----------------------------------------------------------------------------------------------
const ftp = document.getElementById("ftp");
const ftpMarks = [...ftp.querySelectorAll(".mark")];
once(ftp, () => ftpMarks.forEach((mark, k) => setTimeout(() => setState(mark, mark.dataset.to), reducedMotion ? 0 : MARK_AT[k])), 0.5);

// ---- the five sampled scenes ------------------------------------------------------------------------------------
const root = document.getElementById("scenes");
const five = root.querySelector(".scenes-five");
const runs = Object.fromEntries([...root.querySelectorAll(".scenes-five video")].map(v => [v.dataset.run, v]));
const speeds = [...root.querySelectorAll(".scenes-five .badge[data-run]")];
const picks = [...root.querySelectorAll(".seg [data-run]")];
const step = Object.fromEntries([...root.querySelectorAll("[data-step]")].map(el => [el.dataset.step, el]));
const readingMark = step.reading.querySelector(".mark");
const readingPred = step.reading.querySelector(".pred");
const acceptMark = step.accept.querySelector(".mark");
const tiles = [...root.querySelectorAll(".scenes-wall .tile")].map(t => ({ video: t.querySelector("video"), mark: t.querySelector(".mark") }));
const videos = [...Object.values(runs), ...tiles.map(t => t.video)];

let current = "fail";
let firstPass = true;
let started = false;
let inView = false;
let timers = [];
const later = (ms, fn) => timers.push(setTimeout(fn, ms));

function showReading(on) {
  step.reading.classList.toggle("on", on);
  if (on) {
    setState(readingMark, "fail");
    setState(readingPred, "fail");
  } else {
    delete readingMark.dataset.state;
    readingPred.dataset.state = "off";
  }
}

function showAccept(on) {
  step.accept.classList.toggle("on", on);
  if (on) setState(acceptMark, "pass");
  else delete acceptMark.dataset.state;
}

// The end of a run of the fifth scene: the draft's reading and the revision, or the acceptance.
function finish(run) {
  if (run === "pass") {
    showAccept(true);
    return;
  }
  showReading(true);
  if (reducedMotion) {
    step.revise.classList.add("on");
    return;
  }
  later(REVISE_AFTER, () => {
    step.revise.classList.add("on");
    if (firstPass) later(RERUN_AFTER, () => pick("pass"));
  });
}

// Show one run of the fifth scene from its start. The draft's reading and the revision stay beside the rerun.
function pick(run) {
  current = run;
  timers.forEach(clearTimeout);
  timers = [];
  picks.forEach(b => b.setAttribute("aria-pressed", String(b.dataset.run === run)));
  for (const [name, video] of Object.entries(runs)) {
    video.classList.toggle("on", name === run);
    if (name !== run) video.pause();
  }
  speeds.forEach(b => b.classList.toggle("on", b.dataset.run === run));
  showReading(run === "pass");
  step.revise.classList.toggle("on", run === "pass");
  showAccept(false);
  runs[run].currentTime = 0;
  if (reducedMotion) finish(run);
  else if (inView) runs[run].play();
}

for (const [name, video] of Object.entries(runs)) video.addEventListener("ended", () => { if (current === name) finish(name); });
for (const t of tiles) t.video.addEventListener("ended", () => setState(t.mark, "pass"));
picks.forEach(b => b.addEventListener("click", () => {
  firstPass = false;
  pick(b.dataset.run);
}));

function start() {
  started = true;
  if (reducedMotion) for (const t of tiles) setState(t.mark, "pass");
  else for (const t of tiles) t.video.play();
  pick(current);
}

watch(five, () => {
  inView = true;
  if (!started) {
    start();
    return;
  }
  if (reducedMotion) return;
  for (const video of [runs[current], ...tiles.map(t => t.video)]) if (video.currentTime > 0 && !video.ended) video.play();
}, () => {
  inView = false;
  for (const video of videos) video.pause();
}, 0.35);

if (reducedMotion) for (const video of videos) video.controls = true;
