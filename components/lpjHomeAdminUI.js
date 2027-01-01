(function () {
  "use strict";
  const $ = (id) => document.getElementById(id),
    api = () => window.lpjHomeAdmin;
  const dialog = $("lpjHomeEditor");
  let selected = [],
    busy = false,
    opener = null;
  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }
  function availableProducts() {
    return api()?.getProducts() || [];
  }
  function renderPicker() {
    const query = $("lpjHomeSearch")
      .value.normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
    const list = availableProducts().filter(
      (p) =>
        !selected.includes(p.id) &&
        p.name
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toLowerCase()
          .includes(query),
    );
    const select = $("lpjHomeProduct");
    select.replaceChildren();
    if (!list.length) {
      const option = element(
        "option",
        "",
        query
          ? "No hay productos con ese nombre"
          : "No quedan productos para agregar",
      );
      option.value = "";
      select.append(option);
    }
    list
      .sort((a, b) => a.name.localeCompare(b.name, "es"))
      .forEach((p) => {
        const option = element(
          "option",
          "",
          p.name +
            " · " +
            window.LPJCartCore.money(p.price) +
            (p.status === "Agotado" ? " · Agotado" : ""),
        );
        option.value = p.id;
        select.append(option);
      });
    select.disabled = busy || selected.length >= 4 || !list.length;
    $("lpjHomeAdd").disabled = select.disabled;
    $("lpjHomeSave").disabled = busy || !selected.length || !api()?.canEdit();
    $("lpjHomeCancel").disabled = busy;
    $("lpjHomeEditorClose").disabled = busy;
    $("lpjHomeSearch").disabled = busy;
    $("lpjHomeSave").textContent = busy ? "Guardando…" : "Guardar portada";
  }
  function renderSelected(focusIndex = -1) {
    const holder = $("lpjHomeSelected");
    holder.replaceChildren();
    const products = availableProducts();
    $("lpjHomeSelectionCount").textContent =
      selected.length + " de 4 productos seleccionados";
    selected.forEach((id, index) => {
      const p = products.find((product) => product.id === id);
      const row = element("article", "lpj-home-row");
      const order = element("span", "lpj-home-order", index + 1);
      order.setAttribute("aria-label", "Posición " + (index + 1));
      const image = element("img", "lpj-home-thumbnail");
      image.alt = "";
      image.loading = "lazy";
      image.decoding = "async";
      image.onerror = () => {
        image.onerror = null;
        image.hidden = true;
      };
      if (p?.image) image.src = p.image;
      else image.hidden = true;
      const text = element("div", "lpj-home-row-copy");
      text.append(
        element("strong", "", p?.name || "Producto retirado"),
        element(
          "span",
          "",
          p ? window.LPJCartCore.money(p.price) : "Elegí otro producto",
        ),
      );
      const controls = element("div", "lpj-home-row-controls");
      const up = element("button", "lpj-home-order-button", "↑"),
        down = element("button", "lpj-home-order-button", "↓"),
        remove = element("button", "lpj-text-button", "Quitar");
      [up, down, remove].forEach((button) => {
        button.type = "button";
      });
      up.setAttribute("aria-label", "Subir " + (p?.name || "producto"));
      down.setAttribute("aria-label", "Bajar " + (p?.name || "producto"));
      remove.setAttribute(
        "aria-label",
        "Quitar " + (p?.name || "producto") + " de la portada",
      );
      up.disabled = busy || index === 0;
      down.disabled = busy || index === selected.length - 1;
      remove.disabled = busy;
      function move(to) {
        [selected[index], selected[to]] = [selected[to], selected[index]];
        $("lpjHomeEditorFeedback").textContent = "";
        renderSelected(to);
      }
      up.addEventListener("click", () => move(index - 1));
      down.addEventListener("click", () => move(index + 1));
      remove.addEventListener("click", () => {
        selected = selected.filter((value) => value !== id);
        $("lpjHomeEditorFeedback").textContent = "";
        renderSelected(Math.max(0, index - 1));
      });
      controls.append(up, down, remove);
      row.append(order, image, text, controls);
      holder.append(row);
    });
    renderPicker();
    if (focusIndex >= 0) {
      const row = holder.children[focusIndex];
      if (row)
        (
          row.querySelector("button:not([disabled])") || $("lpjHomeSearch")
        ).focus();
      else $("lpjHomeSearch").focus();
    }
  }
  function open(event) {
    if (!api()?.canEdit()) return;
    if (!api().isReady()) {
      $("lpjHomeSavedMessage").textContent =
        "Esperá a que cargue el catálogo para editar la portada.";
      return;
    }
    opener = event?.currentTarget || document.activeElement;
    selected = api().getSelected().slice(0, 4);
    $("lpjHomeSearch").value = "";
    $("lpjHomeEditorFeedback").textContent = "";
    busy = false;
    renderSelected();
    if (!dialog.open) dialog.showModal();
  }
  function close() {
    if (!busy) dialog.close();
  }
  $("lpjEditHomeFeatured").addEventListener("click", open);
  $("lpjManageHome").addEventListener("click", open);
  $("lpjHomeEditorClose").addEventListener("click", close);
  $("lpjHomeCancel").addEventListener("click", close);
  $("lpjHomeSearch").addEventListener("input", renderPicker);
  $("lpjHomeAdd").addEventListener("click", () => {
    const id = $("lpjHomeProduct").value;
    if (busy || !id || selected.length >= 4 || selected.includes(id)) return;
    selected.push(id);
    $("lpjHomeEditorFeedback").textContent = "";
    renderSelected(selected.length - 1);
  });
  $("lpjHomeSave").addEventListener("click", async () => {
    if (busy || !api()?.canEdit() || !selected.length) return;
    busy = true;
    renderSelected();
    $("lpjHomeEditorFeedback").textContent = "";
    try {
      await api().save([...selected]);
      busy = false;
      $("lpjHomeSavedMessage").textContent = "Portada actualizada.";
      dialog.close();
    } catch (error) {
      busy = false;
      $("lpjHomeEditorFeedback").textContent =
        error.message || "No se pudo guardar la portada. Intentá de nuevo.";
      renderSelected();
    }
  });
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) close();
  });
  dialog.addEventListener("cancel", (event) => {
    if (busy) event.preventDefault();
  });
  dialog.addEventListener("keydown", (event) => {
    if (event.key === "Escape") event.stopPropagation();
  });
  dialog.addEventListener("close", () => {
    if (opener?.isConnected) opener.focus();
  });
  document.addEventListener("lpj:admin-state", () => {
    $("lpjEditHomeFeatured").hidden = !api()?.canEdit();
    if (!api()?.canEdit()) {
      busy = false;
      if (dialog.open) dialog.close();
      $("lpjHomeSavedMessage").textContent = "";
    }
  });
})();
