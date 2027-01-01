(function () {
  "use strict";
  const $ = (id) => document.getElementById(id),
    Core = window.LPJCartCore;
  const storageKey = "los_primos_jersey_cart_v1";
  const config = JSON.parse($("lpjStoreConfig").textContent);
  let cart = [],
    storageAvailable = true,
    toastTimer,
    cartStepControls = new Map();
  try {
    cart = Core.read(localStorage.getItem(storageKey));
  } catch (_) {
    storageAvailable = false;
  }
  const cartDialog = $("lpjCartDialog"),
    sizeDialog = $("lpjSizeGuideDialog");
  const menu = $("lpjPrimaryNav"),
    menuToggle = $("lpjMenuToggle"),
    menuBackdrop = $("lpjMenuBackdrop");
  let menuOverflow = "";
  const bridge = () => window.lpjStoreBridge;
  function toast(message) {
    $("lpjToast").textContent = message;
    $("lpjToast").hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      $("lpjToast").hidden = true;
    }, 3500);
  }
  function persist() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(cart));
    } catch (_) {
      storageAvailable = false;
    }
    renderCart();
  }
  function node(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text != null) element.textContent = text;
    return element;
  }
  function stepButton(icon, label) {
    const button = node("button");
    button.type = "button";
    button.setAttribute("aria-label", label);
    const symbol = node("i", "fas fa-" + icon);
    symbol.setAttribute("aria-hidden", "true");
    button.append(symbol);
    return button;
  }
  function cartQuantity(item) {
    const group = node("div", "lpj-quantity-stepper");
    group.setAttribute("role", "group");
    group.setAttribute("aria-label", "Cantidad de " + item.name);
    const decrease = stepButton(
      item.quantity === 1 ? "trash-can" : "minus",
      item.quantity === 1
        ? "Eliminar " + item.name + " del carrito"
        : "Restar una unidad de " + item.name,
    );
    const number = node("output", "", item.quantity);
    number.setAttribute(
      "aria-label",
      (item.packCount > 1 ? "Paquetes" : "Cantidad") + " de " + item.name,
    );
    number.setAttribute("aria-live", "polite");
    const increase = stepButton("plus", "Sumar una unidad de " + item.name);
    increase.disabled = item.quantity >= Core.MAX_QUANTITY;
    function change(delta) {
      try {
        const remove = item.quantity === 1 && delta < 0;
        cart = remove
          ? Core.remove(cart, item.key)
          : Core.setQuantity(cart, item.key, item.quantity + delta);
        persist();
        $("lpjCartFeedback").textContent = remove
          ? "Producto retirado del carrito."
          : "Cantidad actualizada.";
        const current = cartStepControls.get(item.key);
        if (current)
          (delta > 0 && !current.increase.disabled
            ? current.increase
            : current.decrease
          ).focus();
        else
          (
            cartStepControls.values().next().value?.decrease ||
            cartDialog.querySelector("[data-close-dialog]")
          ).focus();
      } catch (error) {
        $("lpjCartFeedback").textContent = error.message;
      }
    }
    decrease.addEventListener("click", () => change(-1));
    increase.addEventListener("click", () => change(1));
    group.append(decrease, number, increase);
    cartStepControls.set(item.key, { decrease, increase });
    return group;
  }
  function updateDetailStepper() {
    const quantity = Number($("lpjDetailQuantity").value);
    const valid =
      Number.isInteger(quantity) &&
      quantity >= 1 &&
      quantity <= Core.MAX_QUANTITY;
    $("lpjDetailDecrease").disabled = !valid || quantity <= 1;
    $("lpjDetailIncrease").disabled = !valid || quantity >= Core.MAX_QUANTITY;
  }
  $("lpjDetailDecrease").addEventListener("click", () => {
    $("lpjDetailQuantity").value = String(
      Math.max(1, Number($("lpjDetailQuantity").value) - 1),
    );
    updateDetailStepper();
  });
  $("lpjDetailIncrease").addEventListener("click", () => {
    $("lpjDetailQuantity").value = String(
      Math.min(Core.MAX_QUANTITY, Number($("lpjDetailQuantity").value) + 1),
    );
    updateDetailStepper();
  });
  $("lpjDetailQuantity").addEventListener("input", updateDetailStepper);
  $("lpjDetailQuantity").addEventListener("change", updateDetailStepper);
  function renderCart() {
    cartStepControls = new Map();
    const count = Core.count(cart);
    $("lpjCartCount").textContent = count;
    $("lpjCartCount").hidden = !count;
    $("lpjCartButton").setAttribute(
      "aria-label",
      "Abrir carrito: " + count + " artículo(s)",
    );
    const list = $("lpjCartItems");
    list.replaceChildren();
    $("lpjCartEmpty").hidden = !!cart.length;
    $("lpjCartSummary").hidden = !cart.length;
    $("lpjClearCart").hidden = !cart.length;
    $("lpjCartStorageNote").hidden = storageAvailable;
    cart.forEach((item) => {
      const article = node("article", "lpj-cart-item");
      if (item.image) {
        const image = node("img", "lpj-cart-image");
        image.src = item.image;
        image.alt = item.name;
        image.loading = "lazy";
        image.decoding = "async";
        image.width = 92;
        image.height = 110;
        article.append(image);
      }
      const info = node("div", "lpj-cart-item-info");
      info.append(node("h3", "", item.name));
      info.append(
        node(
          "p",
          "lpj-cart-meta",
          [
            item.quality,
            item.variant,
            item.size ? "Talla " + item.size : "",
            item.packCount > 1
              ? "Paquete de " + item.packCount + " pósters"
              : "",
          ]
            .filter(Boolean)
            .join(" · "),
        ),
      );
      const custom = [
        item.customName ? "Nombre: " + item.customName : "",
        item.customNumber ? "Número: " + item.customNumber : "",
        item.patch && item.patch !== "Sin" ? "Parche: " + item.patch : "",
        item.notes,
      ]
        .filter(Boolean)
        .join(" · ");
      if (custom) info.append(node("p", "lpj-cart-custom", custom));
      const row = node("div", "lpj-cart-controls");
      const label = node("div", "lpj-cart-quantity-label");
      label.append(
        node("span", "", item.packCount > 1 ? "Paquetes" : "Cantidad"),
        cartQuantity(item),
      );
      row.append(
        label,
        node(
          "strong",
          "lpj-cart-line-total",
          Core.money(item.unitPrice * item.quantity),
        ),
      );
      const remove = node("button", "lpj-text-button", "Quitar");
      remove.type = "button";
      remove.setAttribute("aria-label", "Quitar " + item.name);
      remove.addEventListener("click", () => {
        cart = Core.remove(cart, item.key);
        persist();
        $("lpjCartFeedback").textContent = "Producto retirado.";
      });
      row.append(remove);
      info.append(row);
      article.append(info);
      list.append(article);
    });
    $("lpjCartSubtotal").textContent = Core.money(Core.subtotal(cart));
  }
  function openCart() {
    closeMenu();
    renderCart();
    $("lpjCartFeedback").textContent = "";
    if (!cartDialog.open) cartDialog.showModal();
  }
  $("lpjCartButton").addEventListener("click", openCart);
  $("lpjClearCart").addEventListener("click", () => {
    cart = [];
    persist();
    $("lpjCartFeedback").textContent = "Tu carrito está vacío.";
  });
  $("lpjAddToCart").addEventListener("click", () => {
    try {
      if (!bridge())
        throw new Error("Esperá a que termine de cargar la tienda.");
      cart = Core.add(cart, bridge().selection());
      persist();
      bridge().closeDetail();
      openCart();
      toast("Producto agregado al carrito.");
    } catch (error) {
      $("lpjDetailFeedback").textContent = error.message;
    }
  });
  $("lpjCartCheckout").addEventListener("click", () => {
    try {
      if (!cart.length) throw new Error("Agregá al menos un producto.");
      if (!bridge())
        throw new Error("Esperá a que termine de cargar el catálogo.");
      const result = bridge().validateCart(cart);
      if (!result.ok)
        throw new Error(result.message || result.problems.join(" "));
      cart = result.items;
      persist();
      if (result.changed.length) {
        $("lpjCartFeedback").textContent =
          "Se actualizaron los precios de: " +
          result.changed.join(", ") +
          ". Revisá el subtotal y volvé a tocar Enviar pedido.";
        return;
      }
      window.open(Core.whatsappURL(cart), "_blank", "noopener,noreferrer");
    } catch (error) {
      $("lpjCartFeedback").textContent = error.message;
    }
  });
  window.addEventListener("storage", (event) => {
    if (event.key === storageKey) {
      cart = Core.read(event.newValue);
      renderCart();
    }
  });
  document.addEventListener("lpj:detail-opened", () => {
    $("lpjDetailQuantity").value = "1";
    $("lpjDetailNotes").value = "";
    $("lpjDetailFeedback").textContent = "";
    updateDetailStepper();
    const current = bridge().getDetail();
    $("lpjAddToCart").disabled = current.product?.status === "Agotado";
    $("lpjAddToCart").textContent =
      current.product?.status === "Agotado" ? "Agotado" : "Agregar al carrito";
  });

  function closeMenu() {
    if (menu.classList.contains("is-open"))
      document.body.style.overflow = menuOverflow;
    menu.classList.remove("is-open");
    menuToggle.setAttribute("aria-expanded", "false");
    menuBackdrop.hidden = true;
    menu.querySelectorAll("details").forEach((detail) => {
      detail.open = false;
    });
  }
  menuToggle.addEventListener("click", () => {
    if (menu.classList.contains("is-open")) {
      closeMenu();
      return;
    }
    menuOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    menu.classList.add("is-open");
    menuToggle.setAttribute("aria-expanded", "true");
    menuBackdrop.hidden = false;
  });
  menuBackdrop.addEventListener("click", closeMenu);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeMenu();
    if (event.key === "Tab" && menu.classList.contains("is-open")) {
      const focusable = [
        menuToggle,
        ...Array.from(menu.querySelectorAll("summary, a, button")).filter(
          (el) => el.getClientRects().length,
        ),
      ];
      const first = focusable[0],
        last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });
  window.addEventListener("resize", () => {
    if (window.innerWidth > 768) closeMenu();
  });
  menu.querySelectorAll("details").forEach((detail) => {
    detail.addEventListener("toggle", () => {
      if (detail.open)
        menu.querySelectorAll("details").forEach((other) => {
          if (other !== detail) other.open = false;
        });
    });
  });
  document.addEventListener("click", (event) => {
    if (
      !event.target.closest(".lpj-primary-nav") &&
      !event.target.closest("#lpjMenuToggle") &&
      window.innerWidth > 768
    )
      closeMenu();
  });
  menu.addEventListener("click", (event) => {
    const link = event.target.closest("[data-shop-cat],[data-shop-player]");
    if (!link) return;
    event.preventDefault();
    if (!bridge()) {
      toast("El catálogo está cargando. Intentá de nuevo en un momento.");
      return;
    }
    closeMenu();
    if (link.hasAttribute("data-shop-player"))
      bridge().posters(link.dataset.shopPlayer || "");
    else
      bridge().select(
        link.dataset.shopCat || "",
        link.dataset.shopTeam || "",
        link.dataset.shopUniform || "",
      );
  });

  let guideContext = null;
  function renderSizeChart() {
    const version = $("lpjGuideVersion").value;
    const table = $("lpjSizeTableBody");
    table.replaceChildren();
    const rows = (config.sizeCharts[version] || []).filter(
      (row) => row.size && Number(row.chest) > 0 && Number(row.length) > 0,
    );
    $("lpjSizeTableWrap").hidden = !rows.length;
    $("lpjSizeConsult").hidden = !!rows.length;
    rows.forEach((row) => {
      const tr = node("tr");
      [row.size, Number(row.chest) + " cm", Number(row.length) + " cm"].forEach(
        (value) => tr.append(node("td", "", value)),
      );
      table.append(tr);
    });
  }
  function openSizeGuide() {
    guideContext = bridge()?.getDetail() || null;
    $("lpjGuideProduct").textContent = guideContext?.product
      ? guideContext.product.name
      : "Elegí la versión que querés consultar.";
    const quality = guideContext?.quality;
    $("lpjGuideVersion").value = Array.from($("lpjGuideVersion").options).some(
      (option) => option.value === quality,
    )
      ? quality
      : "Fan";
    $("lpjMeasureChest").value = "";
    $("lpjMeasureLength").value = "";
    $("lpjSizeFeedback").textContent = "";
    renderSizeChart();
    if (!sizeDialog.open) sizeDialog.showModal();
  }
  document
    .querySelectorAll("[data-open-size-guide]")
    .forEach((button) => button.addEventListener("click", openSizeGuide));
  $("lpjGuideVersion").addEventListener("change", renderSizeChart);
  $("lpjAskSize").addEventListener("click", () => {
    const chest = $("lpjMeasureChest"),
      length = $("lpjMeasureLength");
    if (!chest.checkValidity() || !length.checkValidity()) {
      $("lpjSizeFeedback").textContent =
        "Revisá las medidas: usá centímetros entre 1 y 200.";
      return;
    }
    const lines = ["Hola, Los Primos Jersey. Quiero confirmar mi talla."];
    if (guideContext?.product)
      lines.push("Producto: " + guideContext.product.name);
    lines.push("Versión: " + $("lpjGuideVersion").value);
    if (guideContext?.size)
      lines.push("Talla que estaba viendo: " + guideContext.size);
    if (chest.value)
      lines.push("Ancho de pecho de mi camiseta: " + chest.value + " cm");
    if (length.value)
      lines.push("Largo de mi camiseta: " + length.value + " cm");
    lines.push(
      "¿Me compartís las medidas de este modelo y me ayudás a elegir la talla?",
    );
    window.open(
      "https://wa.me/50660668547?text=" + encodeURIComponent(lines.join("\n")),
      "_blank",
      "noopener,noreferrer",
    );
  });
  document.querySelectorAll("[data-close-dialog]").forEach((button) =>
    button.addEventListener("click", () => {
      const dialog = button.closest("dialog");
      if (dialog) dialog.close();
    }),
  );
  [cartDialog, sizeDialog].forEach((dialog) => {
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) dialog.close();
    });
    dialog.addEventListener("keydown", (event) => {
      if (event.key === "Escape") event.stopPropagation();
    });
  });
  cartDialog.addEventListener("close", () => $("lpjCartButton").focus());
  if (config.shippingLeadTime)
    $("lpjShippingDetails").textContent = config.shippingLeadTime;
  if (config.paymentMethods.length)
    $("lpjPaymentDetails").textContent =
      "Podés pagar con: " +
      config.paymentMethods.join(", ") +
      ". Confirmá los datos de pago al finalizar tu pedido por WhatsApp.";
  document.addEventListener("lpj:catalog-error", () => {
    $("lpjCatalogError").hidden = false;
  });
  document.addEventListener("lpj:catalog-ready", () => {
    $("lpjCatalogError").hidden = true;
  });
  $("lpjRetryCatalog").addEventListener("click", () => {
    $("lpjCatalogError").hidden = true;
    if (bridge()) bridge().reload();
    else location.reload();
  });
  updateDetailStepper();
  renderCart();
})();
