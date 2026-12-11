// One clock for several videos: a play bar (play button, scrubber, time) drives every track from the same time t.
// A track is { video, at: t => the video's own time }; a video whose `at` stops advancing holds that frame.
// A clock nobody has operated plays when its root comes into view; once a visitor has paused, scrubbed or jumped it, or it
// has played to its end, it waits for the play button. Every clock pauses when its root leaves the view.
import { watch, reducedMotion, clock as mss } from "../lib/util.js";

const PLAY = '<svg viewBox="0 0 14 14"><path d="M3 1.5v11l9.5-5.5z"/></svg>';
const PAUSE = '<svg viewBox="0 0 14 14"><path d="M2.5 1.5h3v11h-3zM8.5 1.5h3v11h-3z"/></svg>';
const DRIFT = 0.2;            // s a playing video may drift from its track before it is moved back

export function playBar() {
  const bar = document.createElement("div");
  bar.className = "clockbar";
  bar.innerHTML = `<button class="play" type="button" aria-label="Play">${PLAY}</button>
    <input type="range" min="0" max="1000" step="1" value="0" aria-label="Time"><span class="time num">0:00</span>`;
  return bar;
}

export class Clock {
  // root: the element whose visibility starts and stops the clock; bar: a playBar(); label(t): the text of the time
  constructor({ root, bar, duration, tracks, onTime = () => {}, label = mss }) {
    Object.assign(this, { root, bar, duration, tracks, onTime, label });
    this.t = 0;
    this.playing = false;
    this.touched = reducedMotion;
    this.inView = false;
    this.button = bar.querySelector(".play");
    this.range = bar.querySelector("input");
    this.time = bar.querySelector(".time");
    for (const { video } of tracks) { video.muted = true; video.playsInline = true; }
    this.button.addEventListener("click", () => {
      this.touched = true;
      if (this.playing) this.pause();
      else this.play();
    });
    let resume = false;
    this.range.addEventListener("pointerdown", () => { this.touched = true; resume = this.playing; this.pause(); });
    this.range.addEventListener("input", () => { this.touched = true; if (this.playing) { resume = true; this.pause(); } this.seek(this.range.value / 1000 * this.duration); });
    this.range.addEventListener("change", () => { if (resume && this.t < this.duration) this.play(); resume = false; });
    this.frame = this.frame.bind(this);
    watch(root, () => { this.inView = true; if (!this.touched) this.play(); }, () => { this.inView = false; this.pause(); }, 0.25);
    this.render();
  }

  play() {
    if (this.playing) return;
    if (this.t >= this.duration) this.t = 0;
    this.playing = true;
    this.last = performance.now();
    this.button.innerHTML = PAUSE;
    this.button.setAttribute("aria-label", "Pause");
    requestAnimationFrame(this.frame);
    this.sync(true);
  }

  pause() {
    this.playing = false;
    this.button.innerHTML = PLAY;
    this.button.setAttribute("aria-label", "Play");
    this.sync(true);
  }

  seek(t) {
    this.t = Math.max(0, Math.min(this.duration, t));
    this.sync(true);
    this.render();
  }

  // a visitor's jump to time t (a click on a timeline bar or a note)
  jump(t) {
    this.touched = true;
    this.seek(t);
  }

  // replace what the clock plays (a new pair, a new task, a new scene): a fresh clock from 0
  load({ duration, tracks, onTime, label }) {
    Object.assign(this, { duration, tracks, onTime: onTime ?? this.onTime, label: label ?? this.label });
    for (const { video } of tracks) { video.muted = true; video.playsInline = true; }
    this.pause();
    this.touched = reducedMotion;
    this.seek(0);
    if (this.inView && !this.touched) this.play();
  }

  frame(now) {
    if (!this.playing) return;
    this.t = Math.min(this.duration, this.t + (now - this.last) / 1000);
    this.last = now;
    this.sync(false);
    this.render();
    if (this.t >= this.duration) {
      this.touched = true;
      this.pause();
      return;
    }
    requestAnimationFrame(this.frame);
  }

  sync(force) {
    for (const { video, at } of this.tracks) {
      const target = at(this.t);
      const moving = this.playing && at(this.t + 0.05) > target;
      if (moving) {
        if (video.paused) video.play().catch(e => { if (e.name !== "AbortError") throw e; });   // a pause before playback starts aborts it
        if (force || Math.abs(video.currentTime - target) > DRIFT) video.currentTime = target;
      } else {
        if (!video.paused) video.pause();
        if (Math.abs(video.currentTime - target) > 0.02) video.currentTime = target;
      }
    }
  }

  render() {
    this.range.value = String(Math.round(this.t / this.duration * 1000));
    this.time.textContent = this.label(this.t);
    this.onTime(this.t);
  }
}
