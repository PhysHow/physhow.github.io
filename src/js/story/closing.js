// The citation's copy button.
const button = document.querySelector("#cite .bib-copy");
const bib = document.getElementById("bib");
button.addEventListener("click", async () => {
  await navigator.clipboard.writeText(bib.textContent);
  button.textContent = "Copied";
  setTimeout(() => { button.textContent = "Copy"; }, 1600);
});
