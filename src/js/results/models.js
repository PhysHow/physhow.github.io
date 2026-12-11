// Frontier models as robot policies: one row per model, a dot per measure on a shared axis (film S8, paper tab:bench_breakdown).
const root = document.getElementById("models");

const MODELS = [
  { name: "Claude Fable 5.1", effort: "Med", logo: "claude" },
  { name: "GPT-6 Astra", effort: "Med", logo: "gpt" },
  { name: "Claude Opus 5.5", effort: "Med", logo: "claude" },
  { name: "GPT-6.1 Sol", effort: "Med", logo: "gpt" },
  { name: "Gemini 4 Hydrogen", effort: "Med", logo: "gemini" },
  { name: "DeepSeek v4.1 Flash", effort: "High", logo: "deepseek" },
];
// values per model, in MODELS order
const GROUPS = {
  overall: {
    max: 50,
    caption: "Full-task success needs every goal predicate of the task; subgoal progress is the fraction met when the episode ends. 30 environments, three scenes each.",
    series: [
      { name: "Full-task success", kind: "succ", values: [28.9, 25.6, 25.6, 17.8, 15.6, 12.2] },
      { name: "Subgoal progress", kind: "prog", values: [48.8, 43.7, 43.2, 34.8, 34.4, 32.4] },
    ],
  },
  interaction: {
    max: 100,
    caption: "Full-task success by interaction type, with the number of tasks in each group. Each task is evaluated on three scenes.",
    series: [
      { name: "Placement (4 tasks)", kind: "a", values: [83.3, 50.0, 58.3, 58.3, 33.3, 58.3] },
      { name: "Adjustment (11)", kind: "b", values: [36.4, 36.4, 39.4, 18.2, 21.2, 12.1] },
      { name: "Assembly (15)", kind: "c", values: [8.9, 11.1, 6.7, 6.7, 6.7, 0.0] },
    ],
  },
  predicates: {
    max: 100,
    caption: "Full-task success by the number of goal predicates a task has, with the number of tasks in each group. Each task is evaluated on three scenes.",
    series: [
      { name: "1–2 predicates (10 tasks)", kind: "a", values: [53.3, 46.7, 40.0, 26.7, 26.7, 16.7] },
      { name: "3–4 (12)", kind: "b", values: [11.1, 13.9, 16.7, 5.6, 2.8, 8.3] },
      { name: "5 or more (8)", kind: "c", values: [25.0, 16.7, 20.8, 25.0, 20.8, 12.5] },
    ],
  },
};
const TICKS = 5;   // intervals on the axis: 0–50 by 10 or 0–100 by 20

const chart = root.querySelector(".mod-chart");
const tip = chart.querySelector(".tip");
const legend = root.querySelector(".mod-legend");
const caption = root.querySelector(".mod-cap");

const rows = MODELS.map(m => {
  const row = document.createElement("div");
  row.className = "mod-row";
  row.innerHTML = `<div class="mod-name"><img src="assets/b/logos/${m.logo}.svg" alt=""><span>${m.name} <span class="soft">[${m.effort}]</span></span></div>
    <div class="mod-track"><span class="mod-link"></span>${[0, 1, 2].map(k => `<span class="mod-pos" data-k="${k}"><span class="mod-val num"></span><span class="mod-dot" tabindex="0"></span></span>`).join("")}</div>`;
  chart.append(row);
  return row;
});
const axis = document.createElement("div");
axis.className = "mod-row mod-axis";
axis.innerHTML = `<div></div><div class="mod-ticks">${Array.from({ length: TICKS + 1 }, (_, i) => `<span style="--x: ${i / TICKS}"></span>`).join("")}</div>`;
chart.append(axis);

function show(key) {
  const g = GROUPS[key];
  chart.dataset.g = key;
  legend.innerHTML = g.series.map(s => `<span class="mod-key"><span class="mod-dot" data-kind="${s.kind}"></span>${s.name}</span>`).join("");
  caption.textContent = g.caption;
  axis.querySelectorAll(".mod-ticks span").forEach((t, i) => { t.textContent = `${(g.max * i) / TICKS}%`; });
  rows.forEach((row, r) => {
    const vals = g.series.map(s => s.values[r] / g.max);
    const lo = Math.min(...vals), hi = Math.max(...vals);
    const link = row.querySelector(".mod-link");
    link.style.setProperty("--x", lo);
    link.style.setProperty("--w", hi - lo);
    row.querySelectorAll(".mod-pos").forEach((pos, k) => {
      const s = g.series[k];
      pos.hidden = false;
      pos.classList.toggle("off", !s);
      if (!s) return;
      pos.style.setProperty("--x", s.values[r] / g.max);
      const dot = pos.querySelector(".mod-dot");
      dot.dataset.kind = s.kind;
      dot.dataset.tip = `${MODELS[r].name} · ${s.name.replace(/ \(.*\)$/, "")} · ${s.values[r].toFixed(1)}%`;
      const val = pos.querySelector(".mod-val");
      val.textContent = s.values[r].toFixed(1);
      val.dataset.side = s.kind === "succ" ? "left" : "right";
    });
  });
}

for (const b of root.querySelectorAll(".mod-groups button")) {
  b.addEventListener("click", () => {
    for (const o of root.querySelectorAll(".mod-groups button")) o.setAttribute("aria-pressed", String(o === b));
    show(b.dataset.g);
  });
}

function hover(ev) {
  const dot = ev.target.closest(".mod-dot[data-tip]");
  tip.hidden = !dot;
  if (!dot) return;
  const c = chart.getBoundingClientRect(), d = dot.getBoundingClientRect();
  tip.textContent = dot.dataset.tip;
  tip.style.left = `${d.left + d.width / 2 - c.left}px`;
  tip.style.top = `${d.top - c.top}px`;
}
chart.addEventListener("pointerover", hover);
chart.addEventListener("focusin", hover);
chart.addEventListener("pointerleave", () => { tip.hidden = true; });
chart.addEventListener("focusout", () => { tip.hidden = true; });

show("overall");
