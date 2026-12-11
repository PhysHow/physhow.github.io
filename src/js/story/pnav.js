// The section rail. Progress is counted in sections: a reading line that runs from the top of the window at the top of
// the page to its bottom at the end says which section is being read and how far into it.
const nav = document.getElementById("pnav");
const fill = nav.querySelector(".pnav-fill");
const track = nav.querySelector(".pnav-track");
const stops = [...nav.querySelectorAll("a")];
const secs = stops.map(a => {
  const el = document.getElementById(a.dataset.sec);
  if (!el) throw new Error(`the section rail names #${a.dataset.sec}, which the page does not have`);
  return el;
});
const n = stops.length;
let queued = false;
let pinned = -1;     // after a click, the rail holds the asked-for stop until the reader scrolls on their own

stops.forEach((a, i) => a.addEventListener("click", e => {
  e.preventDefault();
  pinned = i;
  queue();
  secs[i].scrollIntoView({ behavior: "smooth", block: "start" });
  history.replaceState(null, "", a.getAttribute("href"));
}));
for (const type of ["wheel", "touchmove", "keydown"]) {
  addEventListener(type, () => { if (pinned >= 0) { pinned = -1; queue(); } }, { passive: true });
}

function update() {
  queued = false;
  if (getComputedStyle(nav).display === "none") return;
  const root = document.documentElement;
  const max = root.scrollHeight - innerHeight;
  const line = scrollY + innerHeight * (max > 0 ? scrollY / max : 0);
  const tops = secs.map(s => s.getBoundingClientRect().top + scrollY);
  tops[0] = 0;
  let p = 0;
  for (let i = 0; i < n; i++) {
    if (line < tops[i]) break;
    const next = i + 1 < n ? tops[i + 1] : root.scrollHeight;
    p = i + Math.min(1, (line - tops[i]) / Math.max(1, next - tops[i]));
  }
  p = pinned >= 0 ? pinned : Math.min(p, n - 1);
  fill.style.height = `${track.clientHeight * p / (n - 1)}px`;
  const on = Math.min(n - 1, Math.floor(p + 1e-6));
  stops.forEach((a, i) => {
    a.classList.toggle("on", i === on);
    a.classList.toggle("read", i < on);
    if (i === on) a.setAttribute("aria-current", "location"); else a.removeAttribute("aria-current");
  });
}
function queue() { if (!queued) { queued = true; requestAnimationFrame(update); } }
addEventListener("scroll", queue, { passive: true });
addEventListener("resize", queue);
new ResizeObserver(queue).observe(document.body);
update();
