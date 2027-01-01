(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.LPJCartCore = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  const MAX_QUANTITY = 99;
  const clean = (value, max = 240) =>
    String(value == null ? "" : value)
      .replace(/[\u0000-\u001f\u007f]/g, " ")
      .trim()
      .slice(0, max);
  function positiveInteger(value, label) {
    const n = Number(value);
    if (!Number.isInteger(n) || n < 1 || n > MAX_QUANTITY)
      throw new Error(
        label + ": usá un número entre 1 y " + MAX_QUANTITY + ".",
      );
    return n;
  }
  function normalizeItem(value) {
    if (!value || typeof value !== "object")
      throw new Error("Producto no válido.");
    const productId = clean(value.productId, 160),
      name = clean(value.name);
    const unitPrice = Number(value.unitPrice);
    if (
      !productId ||
      !name ||
      !Number.isFinite(unitPrice) ||
      unitPrice < 0 ||
      unitPrice > 100000000
    )
      throw new Error("Revisá los datos del producto.");
    const item = {
      productId,
      name,
      unitPrice: Math.round(unitPrice),
      quantity: positiveInteger(
        value.quantity == null ? 1 : value.quantity,
        "Cantidad",
      ),
      packCount: positiveInteger(
        value.packCount == null ? 1 : value.packCount,
        "Paquete",
      ),
      quality: clean(value.quality, 80),
      variant: clean(value.variant, 100),
      size: clean(value.size, 40),
      customName: clean(value.customName, 80),
      customNumber: clean(value.customNumber, 20),
      patch: clean(value.patch, 80),
      notes: clean(value.notes, 500),
      image: /^(https?:\/\/|data:image\/)/i.test(String(value.image || ""))
        ? String(value.image).slice(0, 4000)
        : "",
      kind: ["jersey", "poster", "accessory"].includes(value.kind)
        ? value.kind
        : "jersey",
    };
    item.key = JSON.stringify([
      item.productId,
      item.quality,
      item.variant,
      item.size,
      item.customName,
      item.customNumber,
      item.patch,
      item.notes,
      item.packCount,
    ]);
    return item;
  }
  function read(raw) {
    try {
      const list = JSON.parse(raw || "[]");
      if (!Array.isArray(list)) return [];
      const result = [];
      list.slice(0, 50).forEach((value) => {
        try {
          const item = normalizeItem(value),
            prior = result.find((x) => x.key === item.key);
          if (prior)
            prior.quantity = Math.min(
              MAX_QUANTITY,
              prior.quantity + item.quantity,
            );
          else result.push(item);
        } catch (_) {
          /* Descartar solo el registro incompleto. */
        }
      });
      return result;
    } catch (_) {
      return [];
    }
  }
  function add(list, value) {
    const item = normalizeItem(value),
      result = list.map((x) => normalizeItem(x));
    const existing = result.find((x) => x.key === item.key);
    if (existing) {
      existing.quantity = positiveInteger(
        existing.quantity + item.quantity,
        "Cantidad total",
      );
      existing.unitPrice = item.unitPrice;
    } else {
      if (result.length >= 50)
        throw new Error(
          "Podés reunir hasta 50 productos diferentes por pedido.",
        );
      result.push(item);
    }
    return result;
  }
  function setQuantity(list, key, value) {
    const quantity = positiveInteger(value, "Cantidad");
    return list.map((item) =>
      item.key === key ? { ...item, quantity } : { ...item },
    );
  }
  const remove = (list, key) => list.filter((item) => item.key !== key);
  const subtotal = (list) =>
    list.reduce((total, item) => total + item.unitPrice * item.quantity, 0);
  const count = (list) =>
    list.reduce((total, item) => total + item.quantity * item.packCount, 0);
  const money = (amount) =>
    new Intl.NumberFormat("es-CR", {
      style: "currency",
      currency: "CRC",
      maximumFractionDigits: 0,
    }).format(amount);
  function message(list) {
    if (!list.length) throw new Error("Agregá al menos un producto.");
    const lines = [
      "Hola, Los Primos Jersey. Quiero consultar este pedido:",
      "",
    ];
    list.forEach((raw, index) => {
      const item = normalizeItem(raw);
      lines.push(index + 1 + ". " + item.name);
      if (item.quality) lines.push("Versión: " + item.quality);
      if (item.variant) lines.push("Uniforme: " + item.variant);
      if (item.size) lines.push("Talla: " + item.size);
      lines.push(
        item.packCount > 1
          ? "Cantidad: " +
              item.quantity +
              " paquete(s) de " +
              item.packCount +
              " pósters (" +
              item.quantity * item.packCount +
              " pósters)"
          : "Cantidad: " + item.quantity,
      );
      if (item.customName) lines.push("Nombre del dorsal: " + item.customName);
      if (item.customNumber)
        lines.push("Número del dorsal: " + item.customNumber);
      if (item.patch) lines.push("Parches: " + item.patch);
      if (item.notes) lines.push("Personalización / notas: " + item.notes);
      lines.push(
        "Precio " +
          (item.packCount > 1 ? "por paquete" : "unitario") +
          ": " +
          money(item.unitPrice),
      );
      lines.push("Subtotal: " + money(item.unitPrice * item.quantity), "");
    });
    lines.push("Subtotal de productos: " + money(subtotal(list)));
    lines.push(
      "Por favor, confirmame disponibilidad, envío, plazo de entrega y forma de pago.",
    );
    return lines.join("\n");
  }
  const whatsappURL = (list) =>
    "https://wa.me/50660668547?text=" + encodeURIComponent(message(list));
  return {
    MAX_QUANTITY,
    normalizeItem,
    read,
    add,
    setQuantity,
    remove,
    subtotal,
    count,
    money,
    message,
    whatsappURL,
  };
});
