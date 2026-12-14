const editor = document.querySelector("#editor");
const pane = document.querySelector("#scroll");
const article = pane.querySelector("article");
const source = pane.querySelector("#source");
const toggle = document.querySelector("#toggle");
const more = document.querySelector("#more");

source.textContent = Array.from(article.children, (element) => {
  if (element.matches("figure"))
    return "```python\n" + element.querySelector("code").textContent + "\n```";
  const prefix = { H2: "# ", H3: "## " };
  const prose = element.textContent.trim().replace(/\s+/g, " ");
  return (prefix[element.tagName] || "") + prose;
}).join("\n\n");

toggle.onclick = () => {
  const fraction =
    pane.scrollTop / (pane.scrollHeight - pane.clientHeight || 1);
  article.hidden = !article.hidden;
  source.hidden = !article.hidden;
  toggle.setAttribute("aria-pressed", article.hidden);
  toggle.textContent = article.hidden ? "Preview" : "</> Source";
  pane.scrollTop = fraction * (pane.scrollHeight - pane.clientHeight);
  updateHint();
};

function atEnd() {
  return pane.scrollTop + pane.clientHeight >= pane.scrollHeight - 2;
}
function updateHint() {
  more.textContent = atEnd() ? "Back to top ↑" : "Scroll to read more ↓";
}
pane.addEventListener("scroll", updateHint);
window.addEventListener("resize", updateHint);
more.onclick = () =>
  pane.scrollTo({
    top: atEnd() ? 0 : pane.scrollTop + pane.clientHeight * 0.8,
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "instant"
      : "smooth",
  });

for (const button of article.querySelectorAll("button")) {
  button.onclick = async () => {
    const code = button.closest("figure").querySelector("code");
    try {
      await navigator.clipboard.writeText(code.textContent);
      button.textContent = "Copied!";
    } catch {
      window.getSelection().selectAllChildren(code);
      button.textContent = "Selected";
    }
    setTimeout(() => (button.textContent = "Copy"), 1800);
  };
}
const choices = document.querySelectorAll(".choices button");
for (const button of choices) {
  button.onclick = () => {
    editor.dataset.theme = button.textContent;
    for (const choice of choices)
      choice.setAttribute("aria-pressed", choice === button);
    editor.scrollIntoView({ block: "center" });
    pane.focus({ preventScroll: true });
  };
}
