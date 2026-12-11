// Shared by every section's script.

export const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

// Run `enter` each time `el` comes into view by `ratio` of its area, and `leave` each time it goes out.
export function watch(el, enter, leave = () => {}, ratio = 0.35) {
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) (entry.isIntersecting ? enter : leave)(entry.target);
  }, { threshold: ratio });
  observer.observe(el);
  return observer;
}

// Run `enter` the first time `el` comes into view.
export function once(el, enter, ratio = 0.35) {
  const observer = watch(el, target => { observer.disconnect(); enter(target); }, undefined, ratio);
}

// A video loads its file and poster only once it comes within one screen of the viewport: its `data-src` and
// `data-poster` become its src and poster then. This covers the videos in the markup, those other scripts add later,
// and those given a file by `source`. A hidden video waits until it is shown. The observer is created before every
// other one on the page, so a video is filled before the observer that plays it on entering the view runs.
const nearby = new WeakSet();
const loader = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    loader.unobserve(entry.target);
    nearby.add(entry.target);
    fill(entry.target);
  }
}, { rootMargin: "100% 0px" });

function fill(video) {
  video.poster = video.dataset.poster;
  video.src = video.dataset.src;
  delete video.dataset.poster;
  delete video.dataset.src;
}

const observeUnder = root => {
  if (root.matches?.("video[data-src]")) loader.observe(root);
  for (const video of root.querySelectorAll?.("video[data-src]") ?? []) loader.observe(video);
};
observeUnder(document);
new MutationObserver(records => {
  for (const record of records) for (const node of record.addedNodes) observeUnder(node);
}).observe(document.body, { childList: true, subtree: true });

// Give `video` a file and poster to load when it comes near the viewport, or at once when it already has.
export function source(video, src, poster) {
  Object.assign(video.dataset, { src, poster });
  if (nearby.has(video)) fill(video);
  else loader.observe(video);
}

// Muted videos marked `data-autoplay` under `root` play while in view and pause outside it.
// With reduced motion they stay on their poster and get native controls.
export function autoplayInView(root = document) {
  for (const video of root.querySelectorAll("video[data-autoplay]")) {
    video.muted = true;
    video.playsInline = true;
    if (reducedMotion) { video.controls = true; continue; }
    watch(video, v => v.play(), v => v.pause());
  }
}

// One run of an emphasis animation of base.css: "bulge", "shake" or "pop".
export function emphasize(el, name) {
  el.classList.remove(name);
  void el.offsetWidth;
  el.classList.add(name);
  el.addEventListener("animationend", () => el.classList.remove(name), { once: true });
}

// Set a .mark, .pred, .safe or .stepbar step to `state`, with the film's emphasis when it changes:
// a bulge on passing, a shake on failing.
export function setState(el, state) {
  if (el.dataset.state === state) return;
  el.dataset.state = state;
  if (state === "pass" || state === "on" || state === "done") emphasize(el, "bulge");
  if (state === "fail" || state === "broken") emphasize(el, "shake");
}

// Count the number shown in `el` from 0 to `to` over `ms`, formatted by `format`.
export function countUp(el, to, ms = 1000, format = n => Math.round(n).toLocaleString("en-US")) {
  if (reducedMotion) { el.textContent = format(to); return; }
  const start = performance.now();
  const tick = now => {
    const t = Math.min(1, (now - start) / ms);
    el.textContent = format(to * (1 - (1 - t) ** 2));
    if (t < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

// Seconds as m:ss.
export function clock(seconds) {
  const s = Math.floor(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
