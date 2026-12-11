// Every `.rv` on the page gets `.in` the first time it enters the viewport, including those other scripts add later.
const observer = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    entry.target.classList.add("in");
    observer.unobserve(entry.target);
  }
}, { threshold: 0.15 });

const observeUnder = root => {
  if (root.matches?.(".rv")) observer.observe(root);
  for (const el of root.querySelectorAll?.(".rv") ?? []) observer.observe(el);
};
observeUnder(document);
new MutationObserver(records => {
  for (const r of records) for (const node of r.addedNodes) if (node.nodeType === 1) observeUnder(node);
}).observe(document.body, { childList: true, subtree: true });
