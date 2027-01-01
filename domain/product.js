import {
  VARIANT_KEYS,
  VARIANT_INPUT_IDS,
  getVariantDomId,
  DEFAULT_VERSION_PRICES,
  QUALITY_PRICES,
  PRODUCT_CATEGORIES,
  PRODUCT_VERSIONS,
  PRODUCT_UNIFORM_TYPES,
  PRODUCT_MANGAS,
  QUALITY_BY_LEAGUE,
} from "../data/catalog.js";
function getVariants(p) {
  if (p.variants && typeof p.variants === "object") return p.variants;
  const urls = [];
  if (Array.isArray(p.imageUrls)) p.imageUrls.forEach((u) => u && urls.push(u));
  else if (p.imageUrl) urls.push(p.imageUrl);
  return { Local: urls, Visitante: [], Tercera: [], "Uniforme Completo": [] };
}
function getFirstImg(p) {
  const v = getVariants(p);
  for (const k of VARIANT_KEYS) if (v[k]?.length) return v[k][0];
  return "";
}
function fmt(val) {
  return "₡" + Number(val || 0).toLocaleString("es-CR");
}
function getCategories(p) {
  if (Array.isArray(p?.categories) && p.categories.length)
    return p.categories.filter(Boolean);
  if (Array.isArray(p?.leagues) && p.leagues.length)
    return p.leagues.filter(Boolean);
  return p?.league ? [p.league] : [];
}
function hasCategory(p, cat) {
  return getCategories(p).includes(cat);
}
// Pósters, llaveros y jarras son artículos de precio fijo, no camisetas personalizables.
function isSimpleAccessory(p) {
  return ["Poster", "Llaveros", "Jarras"].some((cat) => hasCategory(p, cat));
}
function isMerchandise(p) {
  return isSimpleAccessory(p) || hasCategory(p, "Abrigos");
}
function needsProductSize(p) {
  return !isSimpleAccessory(p);
}
function getProductVersions(p) {
  if (isSimpleAccessory(p)) return [];
  if (Array.isArray(p?.versions) && p.versions.length)
    return p.versions.filter((v) => PRODUCT_VERSIONS.includes(v));
  const legacy = QUALITY_BY_LEAGUE[p?.league] || [];
  return legacy.length ? legacy : [];
}
function getVersionPrices(p) {
  return {
    ...DEFAULT_VERSION_PRICES,
    ...(p?.versionPrices || {}),
  };
}
function getVersionPrice(p, quality) {
  const prices = getVersionPrices(p);
  return Number(prices[quality] || p?.price || 0);
}
function getDisplayPrice(p, quality = null) {
  const opts = getProductVersions(p);
  if (quality) return getVersionPrice(p, quality);
  // Corrige un precio antiguo cargado por error como ₡8 898, sin sobrescribir Firebase.
  if (hasCategory(p, "Poster") && Number(p?.price) === 8898) return 8900;
  return opts.length ? getVersionPrice(p, opts[0]) : Number(p?.price || 0);
}
function getQualityOpts(arg) {
  if (arg && typeof arg === "object") return getProductVersions(arg);
  return QUALITY_BY_LEAGUE[arg] || [];
}

export {
  getVariants,
  getFirstImg,
  fmt,
  getCategories,
  hasCategory,
  isSimpleAccessory,
  isMerchandise,
  needsProductSize,
  getProductVersions,
  getVersionPrices,
  getVersionPrice,
  getDisplayPrice,
  getQualityOpts,
};
