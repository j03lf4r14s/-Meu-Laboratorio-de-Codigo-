(function(){
  const q = (s) => document.querySelector(s);
  const split = q("#lab-html-splitter");
  const editorPane = q(".editor-pane");
  const outputPane = q(".output-pane");
  if (!split || !editorPane || !outputPane) return;

  let fontSize = 14;
  let dragging = false;
  try {
    fontSize = Number(localStorage.getItem("lab_html_font_size")) || 14;
  } catch (e) {}

  function setWidth(value) {
    const pct = Math.max(28, Math.min(72, Number(value) || 50));
    document.body.style.setProperty("--lab-editor-width", pct + "%");
    document.body.style.setProperty("--lab-output-width", (100 - pct) + "%");
    try { localStorage.setItem("lab_html_split_width", String(pct)); } catch (e) {}
    if (typeof editor !== "undefined" && editor && typeof editor.layout === "function") editor.layout();
  }

  function updateWidthFromPointer(clientX) {
    const container = split.parentElement;
    if (!container || window.innerWidth <= 700) return;
    const rect = container.getBoundingClientRect();
    const style = getComputedStyle(container);
    const paddingLeft = parseFloat(style.paddingLeft) || 0;
    const paddingRight = parseFloat(style.paddingRight) || 0;
    const borderLeft = parseFloat(style.borderLeftWidth) || 0;
    const available = container.clientWidth - paddingLeft - paddingRight - split.offsetWidth;
    if (available <= 0) return;
    const left = rect.left + borderLeft + paddingLeft;
    setWidth(((clientX - left) / available) * 100);
  }

  let initial = 50;
  try { initial = Number(localStorage.getItem("lab_html_split_width")) || 50; } catch (e) {}
  setWidth(initial);

  function setFont(value) {
    fontSize = Math.max(10, Math.min(28, Number(value) || 14));
    const output = q("#lab-font-size");
    if (output) output.textContent = fontSize + "px";
    try { localStorage.setItem("lab_html_font_size", String(fontSize)); } catch (e) {}
    if (typeof editor !== "undefined" && editor && typeof editor.updateOptions === "function") {
      editor.updateOptions({ fontSize });
      editor.layout();
    }
  }
  setFont(fontSize);

  q("#lab-font-up")?.addEventListener("click", () => setFont(fontSize + 1));
  q("#lab-font-down")?.addEventListener("click", () => setFont(fontSize - 1));
  q("#lab-editor-reset")?.addEventListener("click", () => { setWidth(50); setFont(14); });

  split.addEventListener("pointerdown", (event) => {
    if (window.innerWidth <= 700) return;
    dragging = true;
    split.focus();
    try { split.setPointerCapture(event.pointerId); } catch (e) {}
    updateWidthFromPointer(event.clientX);
    event.preventDefault();
  });
  window.addEventListener("pointermove", (event) => {
    if (dragging) updateWidthFromPointer(event.clientX);
  });
  const stopDragging = () => { dragging = false; };
  window.addEventListener("pointerup", stopDragging);
  window.addEventListener("pointercancel", stopDragging);
  split.addEventListener("lostpointercapture", stopDragging);
  split.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const current = parseFloat(getComputedStyle(document.body).getPropertyValue("--lab-editor-width")) || 50;
    setWidth(current + (event.key === "ArrowRight" ? 3 : -3));
  });

  window.addEventListener("resize", () => {
    if (typeof editor !== "undefined" && editor && typeof editor.layout === "function") editor.layout();
  });

  // Monaco é carregado de forma assíncrona; reaplica a preferência assim que estiver pronto.
  let attempts = 0;
  const applyWhenReady = () => {
    if (typeof editor !== "undefined" && editor && typeof editor.updateOptions === "function") {
      editor.updateOptions({ fontSize });
      editor.layout();
      return;
    }
    if (++attempts < 80) window.setTimeout(applyWhenReady, 150);
  };
  applyWhenReady();

  // O controlador da navegação é declarado antes deste bloco.
  const originalOpen = window.labOpenView;
  if (typeof originalOpen === "function") {
    window.labOpenView = function(view) {
      originalOpen(view);
      if (view === "html") {
        window.setTimeout(() => {
          setWidth(initial);
          setFont(fontSize);
          if (typeof editor !== "undefined" && editor && typeof editor.layout === "function") editor.layout();
        }, 120);
      }
    };
  }
})();
