document.addEventListener("DOMContentLoaded", function () {
  // highlight.js may already have replaced language-mermaid with a guessed language.
  var diagram = /^\s*(sequenceDiagram|flowchart|graph|classDiagram|stateDiagram)/;
  document.querySelectorAll("pre code").forEach(function (el) {
    if (!el.classList.contains("language-mermaid") && !el.classList.contains("mermaid") &&
        !diagram.test(el.textContent)) {
      return;
    }
    var pre = el.closest("pre") || el.parentElement;
    var div = document.createElement("div");
    div.className = "mermaid";
    div.textContent = el.textContent;
    if (pre && pre.parentElement) {
      pre.parentElement.replaceChild(div, pre);
    }
  });
  if (window.mermaid) {
    // startOnLoad:false — we already converted fences; avoid a second pass.
    window.mermaid.initialize({ startOnLoad: false, theme: "default", securityLevel: "loose" });
    window.mermaid.run({ querySelector: ".mermaid" });
  }
});
