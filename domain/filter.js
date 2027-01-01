import { normalizeText, normalizeArray } from "../utils/text.js";
import { PRODUCT_UNIFORM_TYPES, PRODUCT_MANGAS } from "../data/catalog.js";
import {
  getCategories,
  getProductVersions,
  hasCategory,
  getVariants,
  getDisplayPrice,
} from "./product.js";
function inferUniformsFromVariants(variants = {}) {
  return PRODUCT_UNIFORM_TYPES.filter(
    (t) => Array.isArray(variants[t]) && variants[t].length > 0,
  );
}
function lpjCanonical(value) {
  const n = normalizeText(value || "").trim();
  if (["visita", "visitante", "away"].includes(n)) return "visitante";
  if (["alternativa", "tercera", "third"].includes(n)) return "tercera";
  if (["local", "home"].includes(n)) return "local";
  if (["portero", "portera", "goalkeeper"].includes(n)) return "portero";
  if (["edicion especial", "edición especial", "especial"].includes(n))
    return "edicion especial";
  if (["short", "shorts"].includes(n)) return "shorts";
  if (
    [
      "uniforme completo",
      "uniformecompleto",
      "equipacion completa",
      "equipación completa",
      "set completo",
      "kit completo",
    ].includes(n)
  )
    return "uniforme completo";
  if (["fan"].includes(n)) return "fan";
  if (["player", "jugador"].includes(n)) return "player";
  if (["retro"].includes(n)) return "retro";
  if (["corta", "manga corta"].includes(n)) return "corta";
  if (["larga", "manga larga"].includes(n)) return "larga";
  return n;
}
function productMatchesAny(values = [], filters = []) {
  if (!filters.length) return true;
  const normalizedValues = (values || []).map(lpjCanonical);
  return filters.some((f) => normalizedValues.includes(lpjCanonical(f)));
}
function getProductUniformTypes(p) {
  const values = [
    ...normalizeArray(p?.uniformTypes || p?.uniformes || p?.tiposUniforme),
    ...inferUniformsFromVariants(getVariants(p)),
  ];
  const txt = normalizeText(
    `${p?.name || ""} ${p?.tipo || ""} ${p?.uniforme || ""} ${p?.category || ""} ${p?.temporada || ""}`,
  );
  if (txt.includes("visita") || txt.includes("visitante"))
    values.push("Visitante");
  if (txt.includes("alternativa") || txt.includes("tercera"))
    values.push("Tercera");
  if (txt.includes("local")) values.push("Local");
  if (txt.includes("portero")) values.push("Portero");
  if (txt.includes("especial")) values.push("Edición Especial");
  if (txt.includes("short")) values.push("Shorts");
  if (
    txt.includes("uniforme completo") ||
    txt.includes("equipacion completa") ||
    txt.includes("equipación completa") ||
    txt.includes("set completo") ||
    txt.includes("kit completo")
  )
    values.push("Uniforme Completo");
  const canonicalSeen = new Set();
  return values.filter((v) => {
    const k = lpjCanonical(v);
    if (canonicalSeen.has(k)) return false;
    canonicalSeen.add(k);
    return true;
  });
}
function getProductMangas(p) {
  const direct = normalizeArray(p?.mangas || p?.mangaTypes);
  const txt = normalizeText(`${p?.manga || ""} ${p?.name || ""}`);
  const fromText = PRODUCT_MANGAS.filter(
    (m) =>
      txt.includes(normalizeText(m)) ||
      txt.includes(`manga ${normalizeText(m)}`),
  );
  return Array.from(new Set([...direct, ...fromText]));
}
function getProductSeasons(p) {
  const direct = normalizeArray(p?.seasons || p?.temporadas);
  const single = normalizeArray([p?.temporada, p?.season]);
  return Array.from(new Set([...direct, ...single]));
}
function applyFilters(
  list,
  {
    query,
    activeLeagueFilter,
    activeMangaFilters,
    activeSeasonFilters,
    activeSizeFilter,
    activeStatusFilters,
    activeTeamFilter,
    activeUniformFilters,
    activeVersionFilters,
  },
) {
  const search = normalizeText(query.trim());
  return list.filter((p) => {
    const cats = getCategories(p);
    const versions = getProductVersions(p);
    const nm = normalizeText(p.name || "");
    const lgRaw = [
      p.league || "",
      p.team || "",
      p.temporada || "",
      p.season || "",
      p.sizes || "",
      ...(getProductUniformTypes(p) || []),
      ...(getProductMangas(p) || []),
      ...cats,
      ...versions,
    ].join(" ");
    const lg = normalizeText(lgRaw);
    if (search && !(nm.includes(search) || lg.includes(search))) return false;
    if (activeLeagueFilter) {
      if (activeLeagueFilter === "nuevo") {
        if (!p.isNew) return false;
      } else if (!hasCategory(p, activeLeagueFilter)) return false;
    }
    if (
      activeTeamFilter &&
      !normalizeText([p.name, p.team].join(" ")).includes(
        normalizeText(activeTeamFilter),
      )
    )
      return false;
    if (
      activeSizeFilter &&
      !(p.sizes || "").toLowerCase().includes(activeSizeFilter.toLowerCase())
    )
      return false;
    if (
      activeStatusFilters.length &&
      !activeStatusFilters.includes(p.status || "Disponible")
    )
      return false;
    if (activeUniformFilters.length) {
      const uniforms = getProductUniformTypes(p);
      if (!productMatchesAny(uniforms, activeUniformFilters)) return false;
    }
    if (activeMangaFilters.length) {
      const mangas = getProductMangas(p);
      if (!productMatchesAny(mangas, activeMangaFilters)) return false;
    }
    if (activeSeasonFilters.length) {
      const seasons = getProductSeasons(p);
      const seasonText = normalizeText(
        `${p.name || ""} ${p.temporada || ""} ${p.season || ""}`,
      );
      const ok =
        productMatchesAny(seasons, activeSeasonFilters) ||
        activeSeasonFilters.some((f) => seasonText.includes(normalizeText(f)));
      if (!ok) return false;
    }
    if (activeVersionFilters.length) {
      if (!activeVersionFilters.some((vf) => versions.includes(vf)))
        return false;
    }
    return true;
  });
}
function applySort(list, v) {
  const cp = [...list];
  if (v === "price-asc")
    cp.sort((a, b) => getDisplayPrice(a) - getDisplayPrice(b));
  else if (v === "price-desc")
    cp.sort((a, b) => getDisplayPrice(b) - getDisplayPrice(a));
  else if (v === "name-asc")
    cp.sort((a, b) => (a.name || "").localeCompare(b.name || ""));
  return cp;
}

export {
  inferUniformsFromVariants,
  getProductUniformTypes,
  getProductMangas,
  getProductSeasons,
  productMatchesAny,
  applyFilters,
  applySort,
};
