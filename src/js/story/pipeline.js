// The pipeline figure: the coding agent's window shows one of the environment's four files. The tabs follow the
// tablist pattern: a click or the left and right arrow keys (Home, End) select a file; only the selected tab is in
// the page's tab order.
const root = document.getElementById("pipeline");
const tabs = [...root.querySelectorAll(".pl-tabs [role=tab]")];
const panel = tab => document.getElementById(tab.getAttribute("aria-controls"));

function select(tab) {
  for (const t of tabs) {
    const on = t === tab;
    t.setAttribute("aria-selected", String(on));
    t.tabIndex = on ? 0 : -1;
    panel(t).classList.toggle("on", on);
  }
}

const KEYS = { ArrowLeft: k => k - 1, ArrowRight: k => k + 1, Home: () => 0, End: () => tabs.length - 1 };
tabs.forEach((tab, k) => {
  tab.addEventListener("click", () => select(tab));
  tab.addEventListener("keydown", event => {
    if (!(event.key in KEYS)) return;
    event.preventDefault();
    const next = tabs[(KEYS[event.key](k) + tabs.length) % tabs.length];
    select(next);
    next.focus();
  });
});
