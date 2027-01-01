(function () {
  "use strict";
  const $ = (id) => document.getElementById(id),
    Core = window.LPJProductLinksCore;
  const bridge = () => window.lpjStoreBridge;
  const config = JSON.parse($("lpjStoreConfig").textContent);
  const modal = $("detailModal"),
    panel = $("lpjProductSharePanel");
  const defaultTitle = document.title,
    historyKey = "lpjProductLink";
  let applyingLocation = false,
    returnFocus = null;

  function stateWithoutProduct() {
    const state = window.history.state;
    const copy =
      state && typeof state === "object" && !Array.isArray(state)
        ? { ...state }
        : {};
    delete copy[historyKey];
    return copy;
  }
  function writeHistory(method, url, state) {
    try {
      window.history[method](state, "", url);
      return true;
    } catch (_) {
      return false;
    }
  }
  function resetPanel() {
    panel.hidden = true;
    $("lpjShareProduct").setAttribute("aria-expanded", "false");
    $("lpjProductShareFeedback").textContent = "";
  }
  function showNotice(message, retry = false) {
    $("lpjProductLinkMessage").textContent = message;
    $("lpjProductLinkRetry").hidden = !retry;
    $("lpjProductLinkNotice").hidden = false;
  }
  function currentShareURL() {
    return Core.shareURL(
      window.location.href,
      bridge()?.getDetail(),
      config.publicStoreURL || "",
    );
  }
  function updateSharing() {
    const url = currentShareURL(),
      detail = bridge()?.getDetail();
    const localOnly = !url;
    $("lpjProductShareURL").value = url;
    $("lpjProductShareURL").hidden = localOnly;
    $("lpjProductShareURL").previousElementSibling.hidden = localOnly;
    $("lpjCopyProductLink").disabled = localOnly;
    $("lpjWhatsAppProductLink").hidden = localOnly;
    $("lpjNativeShareProduct").hidden =
      localOnly || typeof navigator.share !== "function";
    $("lpjProductShareHint").textContent = localOnly
      ? "Para compartir este producto, abrí la tienda desde su dirección web publicada."
      : "El enlace abre este producto con las opciones que elegiste.";
    if (url)
      $("lpjWhatsAppProductLink").href =
        "https://wa.me/?text=" +
        encodeURIComponent(Core.shareMessage(detail, url));
    else $("lpjWhatsAppProductLink").removeAttribute("href");
  }
  function syncCurrentProduct(push = false) {
    const detail = bridge()?.getDetail(),
      route = Core.fromDetail(detail);
    if (!route) return;
    document.title =
      (detail.product.name || "Producto") + " | Los Primos Jersey";
    const href = window.location.href,
      next = Core.productURL(href, route);
    if (next !== href) {
      const addEntry = push && !Core.read(href);
      const state = addEntry
        ? { ...stateWithoutProduct(), [historyKey]: { from: href } }
        : window.history.state;
      writeHistory(addEntry ? "pushState" : "replaceState", next, state);
    }
    updateSharing();
  }
  function closeForNavigation() {
    if (!bridge()?.isDetailOpen()) return;
    applyingLocation = true;
    try {
      bridge().closeDetail();
    } finally {
      applyingLocation = false;
    }
  }
  function applyLocation() {
    const route = Core.read(window.location.href);
    if (!route) {
      closeForNavigation();
      $("lpjProductLinkNotice").hidden = true;
      $("lpjLinkSelectionNotice").hidden = true;
      document.title = defaultTitle;
      return;
    }
    if (!bridge()?.isCatalogReady()) {
      showNotice("Abriendo el producto…");
      return;
    }
    let result;
    applyingLocation = true;
    try {
      result = bridge().openProductLink(route);
    } catch (_) {
      showNotice("No pudimos abrir este producto. Volvé a intentar.", true);
      return;
    } finally {
      applyingLocation = false;
    }
    if (!result.ok) {
      closeForNavigation();
      document.title = defaultTitle;
      showNotice(
        "Este producto ya no está en el catálogo. Explorá las opciones disponibles.",
      );
      $("lpjProductLinkNotice").focus({ preventScroll: true });
      $("lpjProductLinkNotice").scrollIntoView({
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "auto"
          : "smooth",
        block: "center",
      });
      return;
    }
    $("lpjProductLinkNotice").hidden = true;
    $("lpjLinkSelectionNotice").hidden = !result.missing.length;
    syncCurrentProduct();
  }

  document.addEventListener("lpj:detail-opened", () => {
    if (!modal.contains(document.activeElement))
      returnFocus = document.activeElement;
    resetPanel();
    $("lpjLinkSelectionNotice").hidden = true;
    $("lpjProductLinkNotice").hidden = true;
    if (!applyingLocation) syncCurrentProduct(true);
    else updateSharing();
    $("detailBackBtn").focus({ preventScroll: true });
  });
  document.addEventListener("lpj:detail-selection-changed", () => {
    if (applyingLocation) return;
    queueMicrotask(() => {
      if (!applyingLocation && bridge()?.isDetailOpen()) {
        $("lpjProductShareFeedback").textContent = "";
        syncCurrentProduct();
      }
    });
  });
  document.addEventListener("lpj:detail-closed", () => {
    resetPanel();
    document.title = defaultTitle;
    if (returnFocus?.isConnected && typeof returnFocus.focus === "function")
      returnFocus.focus({ preventScroll: true });
    returnFocus = null;
    if (applyingLocation || !Core.read(window.location.href)) return;
    if (window.history.state?.[historyKey]?.from) window.history.back();
    else
      writeHistory(
        "replaceState",
        Core.withoutProduct(window.location.href),
        stateWithoutProduct(),
      );
  });
  $("lpjShareProduct").addEventListener("click", () => {
    const open = panel.hidden;
    if (open) updateSharing();
    panel.hidden = !open;
    $("lpjShareProduct").setAttribute("aria-expanded", String(open));
  });
  $("lpjProductShareURL").addEventListener("click", () =>
    $("lpjProductShareURL").select(),
  );
  $("lpjCopyProductLink").addEventListener("click", async () => {
    const url = currentShareURL();
    if (!url) return;
    try {
      if (!navigator.clipboard?.writeText)
        throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(url);
      $("lpjProductShareFeedback").textContent =
        "Enlace copiado. Ya podés compartirlo.";
    } catch (_) {
      const field = $("lpjProductShareURL");
      field.focus();
      field.select();
      $("lpjProductShareFeedback").textContent =
        "Seleccionamos el enlace. Copialo desde el menú de tu navegador o con Ctrl+C.";
    }
  });
  $("lpjNativeShareProduct").addEventListener("click", async () => {
    const url = currentShareURL(),
      detail = bridge()?.getDetail();
    if (!url || typeof navigator.share !== "function") return;
    try {
      await navigator.share({
        title: detail.product.name + " | Los Primos Jersey",
        text: detail.product.name,
        url,
      });
      $("lpjProductShareFeedback").textContent = "";
    } catch (error) {
      if (error.name !== "AbortError")
        $("lpjProductShareFeedback").textContent =
          "Podés usar Copiar enlace o WhatsApp para compartir este producto.";
    }
  });
  $("lpjProductLinkBrowse").addEventListener("click", () => {
    writeHistory(
      "replaceState",
      Core.withoutProduct(window.location.href),
      stateWithoutProduct(),
    );
    applyLocation();
    if (bridge()?.isCatalogReady()) bridge().select();
  });
  $("lpjProductLinkRetry").addEventListener("click", () => {
    showNotice("Abriendo el producto…");
    if (bridge()) bridge().reload();
    else window.location.reload();
  });
  document.addEventListener("lpj:catalog-ready", applyLocation);
  document.addEventListener("lpj:store-ready", () => {
    if (bridge()?.isCatalogReady()) applyLocation();
  });
  document.addEventListener("lpj:catalog-error", () => {
    if (Core.read(window.location.href))
      showNotice(
        "No pudimos cargar este producto. Revisá tu conexión y volvé a intentar.",
        true,
      );
  });
  window.addEventListener("popstate", applyLocation);
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) applyLocation();
  });
  // Mantener el teclado dentro de la ficha; los diálogos de carrito y tallas manejan su propio foco.
  modal.addEventListener("keydown", (event) => {
    if (event.key !== "Tab" || document.querySelector("dialog[open]")) return;
    const controls = Array.from(
      modal.querySelectorAll(
        'button:not([disabled]), a[href], input:not([disabled]), textarea, [tabindex="0"]',
      ),
    ).filter((control) => control.getClientRects().length && !control.hidden);
    if (!controls.length) return;
    const first = controls[0],
      last = controls[controls.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
  applyLocation();
})();
