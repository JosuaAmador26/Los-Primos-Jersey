/* Paginación del catálogo: filtrar y ordenar antes de dividir en páginas. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.LPJCatalogPager = factory();
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";
  const PAGE_SIZE = 24;
  function paginate(items, requestedPage = 1) {
    const total = items.length,
      pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
    const value = Number(requestedPage);
    const page = Math.min(
      pageCount,
      Math.max(1, Number.isFinite(value) ? Math.trunc(value) : 1),
    );
    const offset = (page - 1) * PAGE_SIZE;
    return {
      items: items.slice(offset, offset + PAGE_SIZE),
      total,
      page,
      pageCount,
      start: total ? offset + 1 : 0,
      end: Math.min(offset + PAGE_SIZE, total),
    };
  }
  function numbers(current, pageCount) {
    if (pageCount <= 7)
      return Array.from({ length: pageCount }, (_, index) => index + 1);
    const pages = new Set([1, pageCount, current - 1, current, current + 1]);
    if (current <= 3) [2, 3, 4].forEach((page) => pages.add(page));
    if (current >= pageCount - 2)
      [pageCount - 3, pageCount - 2, pageCount - 1].forEach((page) =>
        pages.add(page),
      );
    const ordered = [...pages]
        .filter((page) => page >= 1 && page <= pageCount)
        .sort((a, b) => a - b),
      result = [];
    ordered.forEach((page, index) => {
      if (index && page - ordered[index - 1] === 2) result.push(page - 1);
      else if (index && page - ordered[index - 1] > 2) result.push("…");
      result.push(page);
    });
    return result;
  }
  return { PAGE_SIZE, paginate, numbers };
});
