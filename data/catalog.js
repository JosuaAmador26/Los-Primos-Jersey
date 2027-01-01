const VARIANT_KEYS = ["Local", "Visitante", "Tercera", "Uniforme Completo"];
const VARIANT_INPUT_IDS = { "Uniforme Completo": "UniformeCompleto" };
function getVariantDomId(key) {
  return VARIANT_INPUT_IDS[key] || key;
}
const DEFAULT_VERSION_PRICES = {
  Fan: 22400,
  Player: 23900,
  Retro: 23900,
  "Uniforme Completo": 28900,
};
const QUALITY_PRICES = DEFAULT_VERSION_PRICES; // Compatibilidad con productos antiguos
const PRODUCT_CATEGORIES = [
  "Fútbol",
  "Uniforme Completo",
  "Mujer",
  "Niños",
  "Retro",
  "NBA",
  "NFL",
  "MLB",
  "F1",
  "Poster",
  "Llaveros",
  "Jarras",
  "Abrigos",
];
const PRODUCT_VERSIONS = ["Fan", "Player", "Retro", "Uniforme Completo"];
const PRODUCT_UNIFORM_TYPES = [
  "Local",
  "Visitante",
  "Tercera",
  "Portero",
  "Edición Especial",
  "Shorts",
  "Uniforme Completo",
];
const PRODUCT_MANGAS = ["Corta", "Larga"];
const QUALITY_BY_LEAGUE = {
  Fútbol: ["Fan", "Player", "Retro", "Uniforme Completo"],
  "Uniforme Completo": ["Uniforme Completo"],
  Mujer: ["Fan", "Player", "Retro", "Uniforme Completo"],
  Retro: ["Fan", "Player", "Retro"],
  Niños: ["Fan", "Uniforme Completo"],
};

export {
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
};
