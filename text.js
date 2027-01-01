function normalizeText(value = "") {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}
function normalizeArray(list = []) {
  return Array.isArray(list)
    ? list.map((x) => String(x || "").trim()).filter(Boolean)
    : [];
}

export { normalizeText, normalizeArray };
