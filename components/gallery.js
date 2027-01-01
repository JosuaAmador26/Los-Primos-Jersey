const motion = matchMedia("(prefers-reduced-motion: reduce)");
export function gallery(root) {
  root.className = "flow";
  root.setAttribute("role", "region");
  root.innerHTML =
    '<div class="rail"></div><div class="deck"><button aria-label="Anterior">←</button><button class="caption"><b></b><span></span></button><button aria-label="Siguiente">→</button></div><div class="meter"><output aria-live="off"></output><button aria-label="Pausar"></button></div>';
  const [prev, caption, next, toggle] = root.querySelectorAll("button");
  const rail = root.firstChild;
  let items = [],
    index = 0,
    visible = false,
    paused = false,
    timer,
    start,
    dragged = false;
  const at = (i) => items[((i % items.length) + items.length) % items.length];
  function schedule() {
    clearTimeout(timer);
    const stop = paused || motion.matches;
    toggle.textContent = stop ? "▶" : "II";
    toggle.setAttribute("aria-label", stop ? "Reproducir" : "Pausar");
    toggle.disabled = motion.matches;
    if (
      visible &&
      !document.hidden &&
      !stop &&
      items.length > 1 &&
      !root.matches(":focus-visible, :has(:focus-visible)") &&
      !(matchMedia("(hover:hover)").matches && root.matches(":hover")) &&
      !start
    )
      timer = setTimeout(() => move(1), 5800);
  }
  function move(step) {
    if (!items.length) return;
    index = (index + step + items.length) % items.length;
    // Recycle only the hidden edge so wrapping never moves a visible item across the stage.
    const old = [...rail.children];
    if (step) (step > 0 ? old[0] : old.at(-1))?.remove();
    for (let pos = -2; pos <= 2; pos++) {
      if (items.length === 1 && pos) continue;
      let tile = step && old[pos + 2 + step];
      const item = at(index + pos);
      if (!tile) {
        tile = document.createElement("button");
        const img = new Image();
        img.alt = item.label;
        img.draggable = false;
        img.decoding = "async";
        if (item.photo) img.src = item.photo;
        img.onerror = () => {
          img.replaceWith(document.createTextNode(item.label));
        };
        tile.append(img);
        tile.onclick = () => {
          if (!dragged) item.open();
        };
        if (pos === -2) rail.prepend(tile);
        else rail.append(tile);
      }
      tile.dataset.pos = pos;
      tile.inert = Math.abs(pos) > 1;
    }
    const item = at(index);
    caption.firstChild.textContent = item.label;
    caption.lastChild.textContent = item.price;
    caption.onclick = item.open;
    root.querySelector("output").textContent = [index + 1, items.length]
      .map((n) => String(n).padStart(2, "0"))
      .join("  /  ");
    schedule();
  }
  prev.onclick = () => move(-1);
  next.onclick = () => move(1);
  toggle.onclick = () => {
    paused = !paused;
    if (!paused) toggle.blur();
    schedule();
  };
  root.onkeydown = (e) => {
    if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
      e.preventDefault();
      move(e.key === "ArrowLeft" ? -1 : 1);
    }
  };
  rail.onpointerdown = (e) => {
    dragged = false;
    start = e;
    e.target.setPointerCapture(e.pointerId);
    clearTimeout(timer);
  };
  rail.onpointerup = (e) => {
    if (!start) return;
    const dx = e.clientX - start.clientX;
    start = null;
    if (Math.abs(dx) > 36) {
      dragged = true;
      move(dx < 0 ? 1 : -1);
      setTimeout(() => (dragged = false), 350);
    }
    schedule();
  };
  rail.onpointercancel = () => {
    start = null;
    schedule();
  };
  root.onpointerenter = root.onfocusin = () => clearTimeout(timer);
  root.onpointerleave = root.onfocusout = () => setTimeout(schedule, 10);
  document.addEventListener("visibilitychange", schedule);
  motion.addEventListener("change", schedule);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    schedule();
  }).observe(root);
  return (list, name) => {
    root.hidden = !list.length;
    root.setAttribute("aria-label", name);
    items = list;
    index = 0;
    rail.replaceChildren();
    prev.hidden = next.hidden = toggle.hidden = list.length < 2;
    clearTimeout(timer);
    move(0);
  };
}
