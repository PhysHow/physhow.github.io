// Practice becomes experience: the practice loop, two unseen tasks on one clock, and the numbers (film S9).
import { source, once, setState, reducedMotion } from "../lib/util.js";
import { Clock, playBar } from "./clock.js";

const root = document.getElementById("practice");

// ---- the loop: the four nodes light once, then the verified note moves into the library ---------------------
// film S9 frames (narration "tries" 117, "fails" 167, "writes a note" 185, "verify … in a new scene" 242, into the library
// 300), played at 0.6 of the film's pace
const PACE = 1000 / 30 * 0.6;
const LIGHT = [117, 167, 185, 242, 300].map(f => (f - 117) * PACE);
const NOTE_IN = (190 - 117) * PACE, TICK = (282 - 117) * PACE;
const loop = root.querySelector(".loop");
const nodes = [0, 1, 2, 3].map(n => loop.querySelector(`.node[data-n="${n}"]`));
const note = root.querySelector(".loop-note");
const noteAt = root.querySelector(".loop-note-at");
const mark = root.querySelector(".loop-mark");

// the note's offset from its library slot to its place under the loop
function offset() {
  note.style.transform = "none";
  const a = noteAt.getBoundingClientRect(), b = note.getBoundingClientRect();
  return `translate(${a.left + a.width / 2 - (b.left + b.width / 2)}px, ${a.top + a.height / 2 - (b.top + b.height / 2)}px)`;
}
if (!reducedMotion) {
  note.classList.add("away");
  mark.classList.add("away");
  note.style.transform = offset();
  addEventListener("resize", () => { if (note.classList.contains("away")) note.style.transform = offset(); });
  once(loop, () => {
    const at = (t, f) => setTimeout(f, t);
    nodes.forEach((n, i) => {
      at(LIGHT[i], () => n.classList.add("lit"));
      at(LIGHT[i + 1], () => n.classList.remove("lit"));
    });
    at(NOTE_IN, () => note.classList.add("written"));
    at(TICK, () => { mark.classList.remove("away"); setState(mark, "pass"); });
    at(LIGHT[4], () => {
      mark.classList.add("away");
      note.classList.add("moving");
      note.classList.remove("away");
      note.style.transform = "none";
      note.addEventListener("transitionend", () => note.classList.remove("moving", "written"), { once: true });
    });
  }, 0.5);
}

// ---- unseen tasks ------------------------------------------------------------------------------------
// clip frames (30 fps) of film S9: the zero-shot goal is lost at `lost` (chimney: it holds at the start), the zero-shot
// pane is marked failed at `failAt`, the goal is reached with experience at `done`
const PAIRS = {
  chim: { zs: "s9_chim_zs", exp: "s9_chim_exp", goal: "left_screw_tightened", speed: "1×", len: 96, lost: 39, failAt: 60, done: 68 },
  putt: { zs: "s9_putt_zs", exp: "s9_putt_exp", goal: "in_cup", speed: "3×", len: 108, failAt: 92, done: 98 },
};
const panes = [...root.querySelectorAll(".pair .pane")];
const videos = panes.map(p => p.querySelector("video"));
const preds = panes.map(p => p.querySelector(".pred"));
const failMark = panes[0].querySelector(".mark");
const bar = playBar();
root.querySelector(".pair-bar").append(bar);
const pairClock = new Clock({ root: root.querySelector(".pair"), bar, duration: 1, tracks: [] });

function showPair(key) {
  const p = PAIRS[key];
  [p.zs, p.exp].forEach((id, i) => {
    source(videos[i], `media/b/practice/${id}.mp4`, `media/b/practice/${id}.jpg`);
    preds[i].textContent = p.goal;
    panes[i].querySelector(".badge").textContent = `${p.speed} speed`;
  });
  const dur = p.len / 30, end = dur - 1 / 60;
  pairClock.load({
    duration: dur,
    tracks: videos.map(video => ({ video, at: t => Math.min(t, end) })),
    onTime: t => {
      const f = t * 30;
      setState(preds[0], p.lost !== undefined && f < p.lost ? "on" : "off");
      failMark.hidden = f < p.failAt;
      if (failMark.hidden) failMark.dataset.state = "idle";
      else setState(failMark, "fail");
      setState(preds[1], f >= p.done ? "on" : "off");
    },
  });
}
for (const b of root.querySelectorAll(".pair-seg button")) {
  b.addEventListener("click", () => {
    for (const o of root.querySelectorAll(".pair-seg button")) o.setAttribute("aria-pressed", String(o === b));
    showPair(b.dataset.pair);
  });
}
showPair("chim");
