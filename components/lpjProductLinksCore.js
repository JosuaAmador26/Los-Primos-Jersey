/* Enlaces estables por producto; las opciones se validan contra el catálogo. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.LPJProductLinksCore = factory();
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";
  const keys = ["producto", "version", "uniforme", "talla"];
  const clean = (value, limit) =>
    String(value == null ? "" : value)
      .trim()
      .slice(0, limit);
  function read(href) {
    const url = new URL(href),
      id = clean(url.searchParams.get("producto"), 150);
    if (!id) return null;
    return {
      id,
      quality: clean(url.searchParams.get("version"), 40),
      variant: clean(url.searchParams.get("uniforme"), 80),
      size: clean(url.searchParams.get("talla"), 30),
    };
  }
  function fromDetail(detail) {
    if (!detail || !detail.product || !detail.product.id) return null;
    return {
      id: clean(detail.product.id, 150),
      quality: clean(detail.quality, 40),
      variant: clean(detail.variant, 80),
      size: clean(detail.size, 30),
    };
  }
  function withoutProduct(href) {
    const url = new URL(href);
    keys.forEach((key) => url.searchParams.delete(key));
    return url.href;
  }
  function productURL(href, route, share = false) {
    const url = new URL(href);
    if (share) {
      url.search = "";
      url.hash = "";
    } else keys.forEach((key) => url.searchParams.delete(key));
    if (!route || !clean(route.id, 150))
      throw new Error("Elegí un producto para compartir.");
    url.searchParams.set("producto", clean(route.id, 150));
    [
      ["version", route.quality, 40],
      ["uniforme", route.variant, 80],
      ["talla", route.size, 30],
    ].forEach(([key, value, limit]) => {
      const text = clean(value, limit);
      if (text) url.searchParams.set(key, text);
    });
    return url.href;
  }
  function shareURL(currentURL, detail, publicURL = "") {
    try {
      const base = new URL(publicURL || currentURL);
      if (!["https:", "http:"].includes(base.protocol)) return "";
      return productURL(base.href, fromDetail(detail), true);
    } catch (_) {
      return "";
    }
  }
  function shareMessage(detail, url) {
    const route = fromDetail(detail);
    const options = [
      route?.quality,
      route?.variant,
      route?.size ? "Talla " + route.size : "",
    ]
      .filter(Boolean)
      .join(" · ");
    return [
      clean(detail?.product?.name || "Los Primos Jersey", 280),
      options,
      "Mirá este producto en Los Primos Jersey:",
      url,
    ]
      .filter(Boolean)
      .join("\n");
  }
  return {
    read,
    fromDetail,
    withoutProduct,
    productURL,
    shareURL,
    shareMessage,
  };
});
