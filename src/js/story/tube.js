// The test tube run of #how. The clip is a first attempt that spills at step 3, the same frames played backwards to
// the moment the tube reached the demonstration's fill under the stream, and a second attempt that the simulator runs
// on from its saved state of that moment to the last step. The readings, the checks, the step marks, the notes and
// their leaders are a function of the frame alone; the numbers and predicates come from the recorded episodes
// (data/a/tube_s4.json, written by tools/media_a.py).
import { watch, setState, reducedMotion } from "../lib/util.js";

const response = await fetch("data/a/tube_s4.json");
if (!response.ok) throw new Error(`data/a/tube_s4.json: ${response.status}`);
const run = await response.json();
const rows = run.rows;
const col = Object.fromEntries(run.columns.map((c, k) => [c, k]));

const SPILL_ML = 0.5;                    // predicates.py: none of a tube's water on the worktop
// clip frames where the notes appear and their leaders are drawn (the frames the film shows them on)
const NOTE_AT = { 1: 60, 2: 238 };
const LEAD_AT = { 1: 62, 2: 280 };
// the leaders' ends in the 1920 × 1080 frame, read off the render (web/js/shots/s04.js)
const TARGET = { 1: [1074, 300], 2: [600, 876] };
// the clip frame where the second attempt carries the full tube from the spout to the sink (episode frame 887):
// before it, the second attempt is still filling, which is step 2
const TO_SINK = 542;

const root = document.getElementById("tube");
const frame = root.querySelector(".tube-frame");
const video = frame.querySelector("video");
const svg = frame.querySelector(".tube-leads");
const leads = { 1: svg.querySelector('[data-lead="1"]'), 2: svg.querySelector('[data-lead="2"]') };
const overNotes = { 1: frame.querySelector('.tube-notes-over [data-note="1"]'), 2: frame.querySelector('.tube-notes-over [data-note="2"]') };
const notes = [...root.querySelectorAll("[data-note]")];
const rewound = frame.querySelector(".tube-rewind");
const range = root.querySelector(".scrub-range");
const playButton = root.querySelector(".scrub-play");
const time = root.querySelector(".scrub-time");
const read = Object.fromEntries([...root.querySelectorAll("[data-read]")].map(el => [el.dataset.read, el]));
const check = Object.fromEntries([...root.querySelectorAll("[data-check]")].map(el => [el.dataset.check, el]));
const steps = [...root.querySelectorAll("button.gstep")];
const stepAt = steps.map(s => Number(s.dataset.at));
const marks = steps.map(s => s.querySelector(".mark"));
const last = rows.length - 1;
range.max = last;
root.querySelector("#tube-ticks option").value = run.rewind;

// Each step's mark per frame. Step 1 is done before the clip begins (the tap runs from its first frame); step 2 once
// the tube has held the fill; step 3 fails while water lies on the worktop and passes once the tube is rinsed;
// steps 4 and 5 pass while their predicates hold.
if (rows[0][col.tap_closed]) throw new Error("the tube clip starts with the tap closed");
const stepStates = [];
let filledOnce = false;
for (const r of rows) {
  filledOnce ||= Boolean(r[col.filled]);
  stepStates.push(["pass", filledOnce ? "pass" : "",
                   r[col.worktop_ml] > SPILL_ML ? "fail" : r[col.rinsed] ? "pass" : "",
                   r[col.in_hole] ? "pass" : "", r[col.tap_closed] ? "pass" : ""]);
}

let shown = -1;
let userPaused = reducedMotion;

function render(i) {
  if (i === shown) return;
  shown = i;
  const r = rows[i];
  range.value = i;
  time.textContent = `${((r[col.episode_frame] - rows[0][col.episode_frame]) / run.fps).toFixed(1)} s`;
  read.tilt.textContent = `${r[col.tilt_deg].toFixed(1)}°`;
  read.tube.textContent = `${r[col.tube_ml].toFixed(1)} ml`;
  read.worktop.textContent = `${r[col.worktop_ml].toFixed(1)} ml`;
  setState(check.filled, r[col.filled] ? "on" : "off");
  setState(check.dry, r[col.worktop_ml] > SPILL_ML ? "broken" : "held");
  for (const key of ["rinsed", "in_hole", "tap_closed"]) setState(check[key], r[col[key]] ? "on" : "off");
  rewound.hidden = r[col.branch] !== "rewind";
  for (const n of notes) n.classList.toggle("on", i >= NOTE_AT[n.dataset.note]);
  leads[1].classList.toggle("on", i >= LEAD_AT[1] && !r[col.tap_closed]);
  leads[2].classList.toggle("on", i >= LEAD_AT[2] && r[col.worktop_ml] > SPILL_ML);
  let step = 0;
  stepAt.forEach((at, k) => { if (i >= at) step = k; });
  if (i >= run.retry && i < TO_SINK) step = 1;
  steps.forEach((s, k) => s.classList.toggle("on", k === step));
  marks.forEach((m, k) => setState(m, stepStates[i][k]));
}

// The leaders run from the notes' edges to their targets, in the frame's own pixels.
function layout() {
  const box = frame.getBoundingClientRect();
  if (!box.width) return;
  const s = box.width / 1920;
  svg.setAttribute("viewBox", `0 0 ${box.width} ${box.height}`);
  const n1 = overNotes[1].getBoundingClientRect(), n2 = overNotes[2].getBoundingClientRect();
  const ends = {
    1: [[n1.right - box.left, n1.top + n1.height / 2 - box.top], [TARGET[1][0] * s, TARGET[1][1] * s]],
    2: [[Math.min(Math.max(TARGET[2][0] * s, n2.left - box.left + 16), n2.right - box.left - 16), n2.bottom - box.top], [TARGET[2][0] * s, TARGET[2][1] * s]],
  };
  for (const k of [1, 2]) {
    const [[x1, y1], [x2, y2]] = ends[k];
    const path = leads[k].querySelector("path"), dot = leads[k].querySelector("circle");
    path.setAttribute("d", `M${x1} ${y1}L${x2} ${y2}`);
    path.style.setProperty("--len", Math.hypot(x2 - x1, y2 - y1));
    dot.setAttribute("cx", x2);
    dot.setAttribute("cy", y2);
  }
}

function seek(i) {
  video.currentTime = (i + 0.5) / run.fps;
  render(i);
}

function onFrame(_, meta) {
  render(Math.min(last, Math.floor(meta.mediaTime * run.fps + 0.25)));
  video.requestVideoFrameCallback(onFrame);
}
video.requestVideoFrameCallback(onFrame);

function setPlaying(on) {
  if (on) video.play(); else video.pause();
  playButton.textContent = on ? "Pause" : "Play";
}

playButton.addEventListener("click", () => {
  userPaused = !video.paused;
  setPlaying(video.paused);
});
range.addEventListener("input", () => {
  userPaused = true;
  setPlaying(false);
  seek(Number(range.value));
});
steps.forEach((s, k) => s.addEventListener("click", () => {
  seek(stepAt[k]);
  if (!userPaused) setPlaying(true);
}));
watch(frame, () => { if (!userPaused) setPlaying(true); }, () => setPlaying(false), 0.5);
if (reducedMotion) playButton.textContent = "Play";

new ResizeObserver(layout).observe(frame);
document.fonts.ready.then(layout);
render(0);
