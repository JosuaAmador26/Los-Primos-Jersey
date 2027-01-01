import {
  inferUniformsFromVariants,
  getProductUniformTypes,
  getProductMangas,
  getProductSeasons,
  productMatchesAny,
  applyFilters,
  applySort,
} from "./domain/filter.js";
import {
  initializeApp,
  getFirestore,
  collection,
  addDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  doc,
  writeBatch,
  getStorage,
  ref,
  uploadBytes,
  getDownloadURL,
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  db,
  storage,
  auth,
} from "./services/firebase.js";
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
} from "./data/catalog.js";
import {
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
} from "./domain/product.js";
import { normalizeText, normalizeArray } from "./utils/text.js";
import { gallery } from "./components/gallery.js";
const ADMIN_EMAIL = "losprimosjersey@gmail.com";
// ── State ──
let products = [],
  editingId = null,
  isAdmin = false;
let lpjCatalogLoaded = false;
let currentVariants = {
  Local: [],
  Visitante: [],
  Tercera: [],
  "Uniforme Completo": [],
};
let activeLeagueFilter = "",
  activeTeamFilter = "",
  activeSizeFilter = "";
let activeVersionFilters = [],
  activeUniformFilters = [],
  activeStatusFilters = [],
  activeMangaFilters = [],
  activeSeasonFilters = [];
let currentCarouselIdx = 0,
  carouselInterval = null;
let currentPage = "catalog";
let activePosterPlayerFilter = "";
// Detail modal state
let detailProduct = null,
  detailVersion = null,
  detailSize = null,
  detailQuality = null;
let detailQualityOptions = [];

// ── DOM ──
const $ = (id) => document.getElementById(id);
const brandLogo = $("brandLogo"),
  productsContainer = $("products"),
  postersGrid = $("postersGrid");
const searchInput = $("searchInput"),
  sortSelect = $("sortSelect"),
  resultCount = $("resultCount");
const leagueChips = $("leagueChips"),
  logoutBtn = $("logoutBtn"),
  dashboard = $("dashboard");
const statTotal = $("statTotal"),
  statAvailable = $("statAvailable"),
  statSoldOut = $("statSoldOut");
const openFormBtn = $("openFormBtn"),
  closePanelBtn = $("closePanelBtn"),
  adminFormWrap = $("adminFormWrap");
const nameInput = $("name"),
  priceInput = $("price"),
  leagueInput = $("league");
const statusInput = $("status"),
  sizesInput = $("sizes"),
  isNewCheckbox = $("isNew"),
  isFeaturedCheckbox = $("isFeatured"),
  heroFeaturedGrid = $("heroFeaturedGrid");
const priceFanInput = $("priceFan"),
  pricePlayerInput = $("pricePlayer"),
  priceRetroInput = $("priceRetro"),
  priceUniformeCompletoInput = $("priceUniformeCompleto"),
  seasonInput = $("seasonInput");
const saveBtn = $("saveBtn"),
  cancelEditBtn = $("cancelEditBtn"),
  formTitle = $("formTitle");
const loginModal = $("loginModal"),
  submitLoginBtn = $("submitLoginBtn"),
  closeLoginBtn = $("closeLoginBtn");
const loginError = $("loginError"),
  heroCarousel = $("heroCarousel"),
  carouselDots = $("carouselDots");
const catalogPage = $("catalog-page"),
  postersPage = $("posters-page");
const detailModal = $("detailModal"),
  detailBackBtn = $("detailBackBtn");

// ── Accordion ──
window.toggleAcc = (id) => {
  const item = $(id);
  item.classList.toggle("open");
};

// ── Page switcher ──
function showPage(page) {
  currentPage = page;
  document
    .querySelectorAll(".main-nav [data-home-cat]")
    .forEach((btn) =>
      btn.classList.toggle(
        "active",
        page === "catalog" && btn.dataset.homeCat === activeLeagueFilter,
      ),
    );
  catalogPage.style.display = page === "catalog" ? "block" : "none";
  postersPage.classList.toggle("show", page === "posters");
  $("postersNavBtn").classList.toggle("active", page === "posters");
}
showPage("catalog");

// ── Carousel ──
const display = (p) => ({
  photo: getFirstImg(p),
  label: p.name,
  price: fmt(getDisplayPrice(p)),
  open: () => openDetailModal(p, null),
});
const renderCollection = gallery($("collection"));
const prints = gallery($("prints"));
// ── Acceso admin oculto: URL con #admin, 5 clics en logo/nombre o Ctrl+Alt+A ──
let logoClicks = 0,
  logoTimer = null;
function openAdminAccess() {
  if (isAdmin) {
    dashboard.classList.add("show");
    dashboard.scrollIntoView({
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
    });
    return;
  }
  openLoginModal();
}

// El contador va sobre toda la marca, no solo sobre la imagen del logo.
// Así también funciona si hacés clic en el texto "LOS PRIMOS JERSEY".
const brandArea = document.querySelector(".brand");
if (brandArea) {
  brandArea.style.cursor = "default";
  brandArea.addEventListener("click", () => {
    logoClicks++;
    clearTimeout(logoTimer);
    logoTimer = setTimeout(() => (logoClicks = 0), 4500);
    if (logoClicks >= 5) {
      logoClicks = 0;
      openAdminAccess();
    }
  });
}

function checkAdminHash() {
  const hash = window.location.hash.toLowerCase();
  const params = new URLSearchParams(window.location.search);
  if (hash === "#admin" || params.get("admin") === "1") openAdminAccess();
}
window.addEventListener("hashchange", checkAdminHash);
setTimeout(checkAdminHash, 400);

document.addEventListener("keydown", (e) => {
  if (e.ctrlKey && e.altKey && e.key.toLowerCase() === "a") {
    e.preventDefault();
    openAdminAccess();
  }
});

// ── Utilities ──
function getSelectedCategories() {
  return Array.from(document.querySelectorAll("input[data-cat]:checked")).map(
    (x) => x.value,
  );
}
function setSelectedCategories(categories = []) {
  document
    .querySelectorAll("input[data-cat]")
    .forEach((x) => (x.checked = categories.includes(x.value)));
  if (leagueInput) leagueInput.value = categories[0] || "";
}
function getSelectedVersions() {
  return Array.from(
    document.querySelectorAll("input[data-version]:checked"),
  ).map((x) => x.value);
}
function setSelectedVersions(versions = []) {
  document
    .querySelectorAll("input[data-version]")
    .forEach((x) => (x.checked = versions.includes(x.value)));
}
function getFormVersionPrices() {
  return {
    Fan: Number(priceFanInput?.value || DEFAULT_VERSION_PRICES.Fan),
    Player: Number(pricePlayerInput?.value || DEFAULT_VERSION_PRICES.Player),
    Retro: Number(priceRetroInput?.value || DEFAULT_VERSION_PRICES.Retro),
    "Uniforme Completo": Number(
      priceUniformeCompletoInput?.value ||
        DEFAULT_VERSION_PRICES["Uniforme Completo"],
    ),
  };
}
function setFormVersionPrices(prices = {}) {
  if (priceFanInput)
    priceFanInput.value = prices.Fan || DEFAULT_VERSION_PRICES.Fan;
  if (pricePlayerInput)
    pricePlayerInput.value = prices.Player || DEFAULT_VERSION_PRICES.Player;
  if (priceRetroInput)
    priceRetroInput.value = prices.Retro || DEFAULT_VERSION_PRICES.Retro;
  if (priceUniformeCompletoInput)
    priceUniformeCompletoInput.value =
      prices["Uniforme Completo"] ||
      DEFAULT_VERSION_PRICES["Uniforme Completo"];
}
function getSelectedUniformTypes() {
  return Array.from(
    document.querySelectorAll("input[data-form-uniform]:checked"),
  ).map((x) => x.value);
}
function setSelectedUniformTypes(types = []) {
  const normalized = normalizeArray(types);
  document
    .querySelectorAll("input[data-form-uniform]")
    .forEach((x) => (x.checked = normalized.includes(x.value)));
}
function getSelectedMangas() {
  return Array.from(
    document.querySelectorAll("input[data-form-manga]:checked"),
  ).map((x) => x.value);
}
function setSelectedMangas(mangas = []) {
  const normalized = normalizeArray(mangas);
  document
    .querySelectorAll("input[data-form-manga]")
    .forEach((x) => (x.checked = normalized.includes(x.value)));
}
function getSelectedSeasons() {
  return String(seasonInput?.value || "")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
}
function setSelectedSeasons(seasons = []) {
  if (seasonInput) seasonInput.value = normalizeArray(seasons).join(", ");
}
function updateStats() {
  statTotal.textContent = products.length;
  statAvailable.textContent = products.filter(
    (p) => (p.status || "") === "Disponible",
  ).length;
  statSoldOut.textContent = products.filter(
    (p) => (p.status || "") === "Agotado",
  ).length;
}

// ── Firebase ──
async function loadProducts() {
  try {
    const snap = await getDocs(collection(db, "products"));
    products = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    lpjCatalogLoaded = true;
    document.dispatchEvent(new Event("lpj:catalog-ready"));
    renderProducts();
    renderPosters();
    renderHeroFeatured();
    updateStats();
  } catch (e) {
    console.error(e);
    document.dispatchEvent(new Event("lpj:catalog-error"));
  }
}
async function uploadImgs(files) {
  const urls = [];
  for (const f of files) {
    const safe = f.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const r = ref(
      storage,
      `products/${Date.now()}-${Math.random().toString(36).slice(2)}-${safe}`,
    );
    await uploadBytes(r, f, { contentType: f.type });
    urls.push(await getDownloadURL(r));
  }
  return urls;
}
async function saveProduct() {
  if (!isAdmin) {
    alert("Sin permiso.");
    return;
  }
  const name = nameInput.value.trim();
  const price = priceInput.value.trim();
  const categories = getSelectedCategories();
  // Evita guardar versiones de camiseta en pósters, llaveros y jarras.
  const versions = categories.some((cat) =>
    ["Poster", "Llaveros", "Jarras"].includes(cat),
  )
    ? []
    : getSelectedVersions();
  const versionPrices = getFormVersionPrices();
  let uniformTypes = getSelectedUniformTypes();
  const mangas = getSelectedMangas();
  const seasons = getSelectedSeasons();
  const status = statusInput.value,
    sizes = sizesInput.value.trim(),
    isNew = isNewCheckbox.checked,
    isFeatured = isFeaturedCheckbox?.checked === true;
  const otherFeatured = products.filter(
    (p) => p.id !== editingId && (p.isFeatured === true || p.featured === true),
  );
  if (isFeatured && otherFeatured.length >= 4) {
    alert(
      "La portada ya tiene cuatro productos. Usá Editar portada para reemplazar uno.",
    );
    return;
  }
  const currentFeatured = products.find((p) => p.id === editingId);
  const featuredOrder = isFeatured
    ? Number.isInteger(currentFeatured?.featuredOrder) &&
      currentFeatured.featuredOrder >= 0
      ? currentFeatured.featuredOrder
      : Math.max(
          -1,
          ...otherFeatured.map((p) =>
            Number.isInteger(p.featuredOrder) ? p.featuredOrder : -1,
          ),
        ) + 1
    : null;
  const allowsFixedPrice = categories.some((cat) =>
    ["Poster", "Llaveros", "Jarras", "Abrigos"].includes(cat),
  );
  if (!name || !categories.length) {
    alert("Completá nombre y marcá al menos una sección.");
    return;
  }
  if (!allowsFixedPrice && !versions.length) {
    alert(
      "Marcá al menos una versión: Fan, Player, Retro o Uniforme completo.",
    );
    return;
  }
  try {
    const variants = {};
    for (const k of VARIANT_KEYS) {
      const inp = document.getElementById(`img${getVariantDomId(k)}`),
        files = Array.from(inp.files || []);
      variants[k] = files.length
        ? await uploadImgs(files)
        : currentVariants[k] || [];
    }
    if (!uniformTypes.length)
      uniformTypes = inferUniformsFromVariants(variants);
    const primaryCategory = categories[0];
    const fallbackPrice = Number(
      price || (versions.length ? versionPrices[versions[0]] : 0),
    );
    const fi = getFirstImg({ variants });
    const data = {
      name,
      price: fallbackPrice,
      league: primaryCategory, // se conserva para productos antiguos y filtros viejos
      categories,
      versions,
      versionPrices,
      uniformTypes,
      mangas,
      seasons,
      tipo: uniformTypes[0] || "",
      manga: mangas.join(", "),
      temporada: seasons.join(", "),
      status,
      sizes,
      isNew,
      isFeatured,
      featured: isFeatured,
      featuredOrder,
      variants,
      imageUrl: fi,
      imageUrls: Object.values(variants).flat(),
    };
    if (editingId) {
      await updateDoc(doc(db, "products", editingId), data);
      alert("Actualizado.");
    } else {
      await addDoc(collection(db, "products"), data);
      alert("Guardado.");
    }
    resetForm();
    await loadProducts();
  } catch (e) {
    console.error(e);
    alert("No se pudo guardar.");
  }
}
function startEdit(id) {
  if (!isAdmin) {
    alert("Necesitás iniciar sesión como administrador.");
    return;
  }
  const p = products.find((x) => x.id === id);
  if (!p) return;
  editingId = id;
  const v = getVariants(p);
  currentVariants = {};
  VARIANT_KEYS.forEach((k) => (currentVariants[k] = v[k] || []));
  nameInput.value = p.name || "";
  priceInput.value = getDisplayPrice(p) || "";
  if (leagueInput) leagueInput.value = p.league || "";
  setSelectedCategories(getCategories(p));
  setSelectedVersions(getProductVersions(p));
  setFormVersionPrices(getVersionPrices(p));
  setSelectedUniformTypes(getProductUniformTypes(p));
  setSelectedMangas(getProductMangas(p));
  setSelectedSeasons(getProductSeasons(p));
  statusInput.value = p.status || "Disponible";
  sizesInput.value = p.sizes || "";
  isNewCheckbox.checked = p.isNew === true;
  if (isFeaturedCheckbox)
    isFeaturedCheckbox.checked = p.isFeatured === true || p.featured === true;
  VARIANT_KEYS.forEach((k) => {
    const inp = document.getElementById(`img${getVariantDomId(k)}`),
      pre = document.getElementById(`preview${getVariantDomId(k)}`);
    if (inp) inp.value = "";
    if (pre) renderPreview(inp, pre, currentVariants[k]);
  });
  formTitle.textContent = "Editando producto";
  saveBtn.textContent = "Actualizar producto";
  cancelEditBtn.style.display = "inline-block";
  adminFormWrap.style.display = "block";
  dashboard.scrollIntoView({
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "auto"
      : "smooth",
  });
}
async function removeProduct(id) {
  if (!isAdmin) {
    alert("Necesitás iniciar sesión como administrador.");
    return;
  }
  const product = products.find((x) => x.id === id);
  if (!product) return;
  if (
    !confirm(
      `¿Seguro que querés eliminar "${product.name || "este producto"}"? Esta acción no se puede deshacer.`,
    )
  )
    return;
  try {
    await deleteDoc(doc(db, "products", id));
    if (editingId === id) resetForm();
    await loadProducts();
    alert("Producto eliminado del catálogo.");
  } catch (e) {
    console.error(e);
    alert("No se pudo eliminar. Revisá tus permisos de Firebase.");
  }
}
function resetForm() {
  editingId = null;
  currentVariants = {
    Local: [],
    Visitante: [],
    Tercera: [],
    "Uniforme Completo": [],
  };
  nameInput.value = "";
  priceInput.value = "";
  if (leagueInput) leagueInput.value = "";
  setSelectedCategories([]);
  setSelectedVersions([]);
  setFormVersionPrices(DEFAULT_VERSION_PRICES);
  setSelectedUniformTypes([]);
  setSelectedMangas([]);
  setSelectedSeasons([]);
  statusInput.value = "Disponible";
  sizesInput.value = "";
  isNewCheckbox.checked = false;
  if (isFeaturedCheckbox) isFeaturedCheckbox.checked = false;
  VARIANT_KEYS.forEach((k) => {
    const inp = document.getElementById(`img${getVariantDomId(k)}`),
      pre = document.getElementById(`preview${getVariantDomId(k)}`);
    if (inp) inp.value = "";
    if (pre) pre.innerHTML = "";
  });
  formTitle.textContent = "Administración";
  saveBtn.textContent = "Guardar producto";
  cancelEditBtn.style.display = "none";
}
function renderPreview(inp, pre, urls) {
  pre.innerHTML = "";
  const files = Array.from(inp?.files || []);
  if (files.length) {
    files.forEach((f) => {
      const r = new FileReader();
      r.onload = (e) => {
        const img = document.createElement("img");
        img.src = e.target.result;
        pre.appendChild(img);
      };
      r.readAsDataURL(f);
    });
  } else
    urls.forEach((u) => {
      const img = document.createElement("img");
      img.src = u;
      pre.appendChild(img);
    });
}

// ── Filters ──
// ── Destacados portada ──

function escapeHtml(value = "") {
  return String(value || "").replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
  );
}
// INICIO: disponibilidad y consulta de entrega.
function getProductFulfillment(product) {
  const status = String(product?.status || "")
    .trim()
    .toLowerCase();
  if (status === "bajo pedido") return { label: "Bajo pedido", state: "order" };
  if (status === "agotado") return { label: "Agotado", state: "unavailable" };
  if (status === "disponible") return { label: "Disponible", state: "stock" };
  return { label: "Consultar disponibilidad", state: "unknown" };
}
function productDeliveryURL(product) {
  const name = String(product?.name || "este producto");
  return (
    "https://wa.me/50660668547?text=" +
    encodeURIComponent(
      "Hola, me interesa " +
        name +
        ". ¿Me confirmás la disponibilidad y el plazo de entrega?",
    )
  );
}
function productFulfillmentHTML(product) {
  const info = getProductFulfillment(product);
  const label = escapeHtml(
    "Consultar disponibilidad y entrega de " +
      (product?.name || "este producto"),
  );
  return `<div class="lpj-fulfillment"><span class="lpj-stock-label is-${info.state}">${info.label}</span><a class="lpj-delivery-link" href="${productDeliveryURL(product)}" target="_blank" rel="noopener noreferrer" aria-label="${label}">Consultar entrega</a></div>`;
}
// FIN: disponibilidad y consulta de entrega.

function getHeroFeaturedProducts() {
  const pinned = products.filter(
    (p) => p.isFeatured === true || p.featured === true,
  );
  if (pinned.length)
    return pinned
      .sort((a, b) => {
        const rank = (p) =>
          Number.isInteger(p.featuredOrder) && p.featuredOrder >= 0
            ? p.featuredOrder
            : Number.MAX_SAFE_INTEGER;
        return rank(a) - rank(b);
      })
      .slice(0, 4);
  const catalog = products.filter((p) => !hasCategory(p, "Poster"));
  const newest = catalog.filter((p) => p.isNew);
  return (newest.length ? newest : catalog).slice(0, 4);
}
function renderHeroFeatured() {
  if (!heroFeaturedGrid) return;
  const list = getHeroFeaturedProducts();
  heroFeaturedGrid.replaceChildren();
  $("lpjEditHomeFeatured").hidden = !isAdmin;
  if (!list.length) {
    const empty = document.createElement("p");
    empty.className = "lpj-featured-empty";
    empty.textContent = "Pronto vas a encontrar nuevos productos acá.";
    heroFeaturedGrid.append(empty);
    return;
  }
  list.forEach((p) => {
    const card = document.createElement("article");
    card.className = "mini-product-card";
    const media = document.createElement("div");
    media.className = "lpj-featured-image-wrap";
    const image = document.createElement("img");
    image.alt = p.name || "Producto";
    image.loading = "lazy";
    image.decoding = "async";
    const fallback = document.createElement("span");
    fallback.className = "lpj-featured-no-image";
    fallback.textContent = "Imagen no disponible";
    const source = getFirstImg(p);

    if (source) {
      image.src = source;
      image.onerror = () => {
        image.onerror = null;
        image.hidden = true;
        fallback.hidden = false;
      };
      fallback.hidden = true;
      media.append(image);
    }
    media.append(fallback);
    if (isAdmin) {
      const edit = document.createElement("button");
      edit.type = "button";
      edit.className = "lpj-featured-edit";
      edit.textContent = "Editar";
      edit.setAttribute("aria-label", "Editar " + (p.name || "producto"));
      edit.addEventListener("click", (event) => {
        event.stopPropagation();
        startEdit(p.id);
        $("name")?.focus({ preventScroll: true });
      });
      media.append(edit);
    }
    const title = document.createElement("button");
    title.type = "button";
    title.className = "lpj-featured-title-button";
    title.textContent = p.name || "Producto";
    const price = document.createElement("strong");
    price.textContent = fmt(getDisplayPrice(p));
    const fulfillment = document.createElement("div");
    fulfillment.innerHTML = productFulfillmentHTML(p);
    card.append(media, title, price, fulfillment.firstElementChild);
    card.title = getCategories(p).join(" · ") || p.name || "Producto";
    card.addEventListener("click", (event) => {
      if (event.target.closest(".lpj-delivery-link")) return;
      openDetailModal(p, null);
    });
    heroFeaturedGrid.append(card);
  });
}

// Estado local de la página; búsquedas y filtros siguen usando todo el catálogo.
let lpjCatalogPage = 1,
  lpjCatalogFilterKey = "";
function lpjCurrentCatalogFilterKey() {
  return JSON.stringify([
    normalizeText(searchInput.value.trim()),
    sortSelect.value,
    activeLeagueFilter,
    activeTeamFilter,
    activeSizeFilter,
    activeVersionFilters,
    activeUniformFilters,
    activeStatusFilters,
    activeMangaFilters,
    activeSeasonFilters,
  ]);
}
function lpjPrepareCatalogPage(filtered) {
  const key = lpjCurrentCatalogFilterKey();
  if (key !== lpjCatalogFilterKey) {
    lpjCatalogPage = 1;
    lpjCatalogFilterKey = key;
  }
  const page = window.LPJCatalogPager.paginate(filtered, lpjCatalogPage);
  lpjCatalogPage = page.page;
  $("lpjCatalogRange").textContent = page.total
    ? `Mostrando ${page.start}–${page.end} de `
    : "";
  $("lpjCatalogPagination").hidden = page.pageCount <= 1;
  $("lpjCatalogPageSummary").textContent =
    `Página ${page.page} de ${page.pageCount} · ${window.LPJCatalogPager.PAGE_SIZE} por página`;
  $("lpjCatalogPrevious").disabled = page.page === 1;
  $("lpjCatalogNext").disabled = page.page === page.pageCount;
  const pages = $("lpjCatalogPages");
  pages.replaceChildren();
  window.LPJCatalogPager.numbers(page.page, page.pageCount).forEach(
    (number) => {
      if (number === "…") {
        const gap = document.createElement("span");
        gap.className = "lpj-page-gap";
        gap.textContent = "…";
        gap.setAttribute("aria-hidden", "true");
        pages.append(gap);
        return;
      }
      const button = document.createElement("button");
      button.type = "button";
      button.className = "lpj-page-number";
      button.textContent = number;
      button.setAttribute("aria-label", "Ir a la página " + number);
      button.setAttribute("aria-controls", "products");
      if (number === page.page) button.setAttribute("aria-current", "page");
      button.addEventListener("click", () => lpjGoToCatalogPage(number));
      pages.append(button);
    },
  );
  return page;
}
function lpjGoToCatalogPage(page) {
  const requested = Number(page);
  if (
    !Number.isInteger(requested) ||
    requested < 1 ||
    requested === lpjCatalogPage
  )
    return;
  lpjCatalogPage = requested;
  renderProducts();
  const summary = $("lpjCatalogResultSummary");
  summary.focus({ preventScroll: true });
  const reduced = window.matchMedia?.(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  $("lpjCatalogResultsBar").scrollIntoView({
    behavior: reduced ? "auto" : "smooth",
    block: "start",
  });
}
$("lpjCatalogPrevious").addEventListener("click", () =>
  lpjGoToCatalogPage(lpjCatalogPage - 1),
);
$("lpjCatalogNext").addEventListener("click", () =>
  lpjGoToCatalogPage(lpjCatalogPage + 1),
);

// ── Render products ──
function renderProducts() {
  document
    .querySelectorAll("input[data-ft='categoria']")
    .forEach((input) => (input.checked = input.value === activeLeagueFilter));
  leagueChips
    .querySelectorAll(".lchip")
    .forEach((chip) =>
      chip.classList.toggle(
        "active",
        chip.dataset.filter === activeLeagueFilter,
      ),
    );
  document
    .querySelectorAll(".main-nav [data-home-cat]")
    .forEach((btn) =>
      btn.classList.toggle(
        "active",
        currentPage === "catalog" && btn.dataset.homeCat === activeLeagueFilter,
      ),
    );
  let filtered = products.filter((p) => !hasCategory(p, "Poster"));
  filtered = applyFilters(filtered, {
    query: searchInput.value,
    activeLeagueFilter,
    activeMangaFilters,
    activeSeasonFilters,
    activeSizeFilter,
    activeStatusFilters,
    activeTeamFilter,
    activeUniformFilters,
    activeVersionFilters,
  });
  filtered = applySort(filtered, sortSelect.value);
  // Mostrar el aviso solo cuando se visita la sección de jarras y botellas.
  const jarBanner = $("lpjJarrasBanner");
  if (jarBanner)
    jarBanner.style.display = activeLeagueFilter === "Jarras" ? "flex" : "none";
  resultCount.textContent = filtered.length;
  productsContainer.innerHTML = "";
  const section =
    activeTeamFilter ||
    (activeLeagueFilter === "nuevo" ? "Novedades" : activeLeagueFilter);
  document.querySelector(".lpj-catalog-heading h2").textContent =
    section || "Explorá el catálogo";
  renderCollection(filtered.map(display), section || "Catálogo");
  const pageInfo = lpjPrepareCatalogPage(filtered);
  if (!filtered.length) {
    productsContainer.innerHTML = `<div class="empty-state"><i class="fas fa-box-open"></i><p>No hay productos para mostrar.</p></div>`;
    return;
  }
  pageInfo.items.forEach((p, idx) => {
    const card = document.createElement("div");
    card.tabIndex = 0;
    card.setAttribute("aria-label", p.name);
    card.onkeydown = (e) => {
      if (e.target === card && e.key === "Enter") card.click();
    };
    card.className = "product-card";
    if (p.isNew) card.classList.add("is-new");
    const variants = getVariants(p),
      firstImg = getFirstImg(p),
      dp = getDisplayPrice(p);

    const qualOpts = getQualityOpts(p),
      availVars = VARIANT_KEYS.filter((k) => variants[k]?.length > 0);
    const cats = getCategories(p);
    const uniformLabel = isMerchandise(p)
      ? ""
      : getProductUniformTypes(p)[0] || availVars[0] || "";
    const thumbsHTML =
      availVars.length > 1
        ? `<div class="thumb-strip" id="ts-${p.id}">${availVars.map((v, i) => `<img loading="lazy" decoding="async" src="${variants[v][0]}" class="${i === 0 ? "active" : ""}" data-variant="${v}" data-images='${JSON.stringify(variants[v])}' alt="${v}">`).join("")}</div>`
        : "";
    const qualHtml = qualOpts.length
      ? `<div class="card-qrow" data-pid="${p.id}">${qualOpts.map((q, i) => `<button class="qpill ${i === 0 ? "selected" : ""}" data-quality="${q}" data-pid="${p.id}">${q}</button>`).join("")}</div>`
      : "";
    const av = availVars[0] || "Local";
    const badgeText =
      p.status === "Agotado"
        ? "AGOTADO"
        : qualOpts[0] || cats[0] || p.league || "PRODUCTO";
    card.innerHTML = `<div class="card-img-wrap"><span class="card-badge ${p.status === "Agotado" ? "agotado" : ""}">${badgeText}</span><img loading="lazy" decoding="async" class="card-img" src="${firstImg || "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0MDAiIGhlaWdodD0iNDgwIj48cmVjdCB3aWR0aD0iNDAwIiBoZWlnaHQ9IjQ4MCIgZmlsbD0iI2YzZjNmMCIvPjx0ZXh0IHg9IjIwMCIgeT0iMjQwIiB0ZXh0LWFuY2hvcj0ibWlkZGxlIiBmb250LWZhbWlseT0iQXJpYWwiIGZvbnQtc2l6ZT0iMTYiIGZpbGw9IiM2NjYiPkltYWdlbiBubyBkaXNwb25pYmxlPC90ZXh0Pjwvc3ZnPg=="}" alt="${p.name || ""}" onerror="this.onerror=null;this.src='data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0MDAiIGhlaWdodD0iNDgwIj48cmVjdCB3aWR0aD0iNDAwIiBoZWlnaHQ9IjQ4MCIgZmlsbD0iI2YzZjNmMCIvPjx0ZXh0IHg9IjIwMCIgeT0iMjQwIiB0ZXh0LWFuY2hvcj0ibWlkZGxlIiBmb250LWZhbWlseT0iQXJpYWwiIGZvbnQtc2l6ZT0iMTYiIGZpbGw9IiM2NjYiPkltYWdlbiBubyBkaXNwb25pYmxlPC90ZXh0Pjwvc3ZnPg=='" data-pid="${p.id}" data-active-variant="${av}"><button type="button" class="wa-float" aria-label="Ver opciones del producto" data-pid="${p.id}"><i class="fab fa-whatsapp"></i></button></div>${thumbsHTML}<div class="card-body"><button type="button" class="card-title lpj-product-title-button">${escapeHtml(p.name || "")}</button><div class="card-league">${cats.join(" · ") || p.league || ""}${uniformLabel ? ` · ${uniformLabel}` : ""}</div><div class="card-price" data-pid="${p.id}">${fmt(dp)}</div>${productFulfillmentHTML(p)}${qualHtml}<div class="card-sizes">${needsProductSize(p) ? `Tallas: ${p.sizes || "No definidas"}` : ""}</div>${isAdmin ? `<div class="card-admin-btns"><button class="btn-ed" data-id="${p.id}">Editar</button><button class="btn-del" data-id="${p.id}">Eliminar</button></div>` : ""}</div>`;
    card.style.animationDelay = `${idx * 25}ms`;
    productsContainer.appendChild(card);
    // Quality pills
    if (qualOpts.length) {
      const row = card.querySelector(`.card-qrow[data-pid="${p.id}"]`),
        priceEl = card.querySelector(`.card-price[data-pid="${p.id}"]`);
      row?.querySelectorAll(".qpill").forEach((pill) => {
        pill.addEventListener("click", (e) => {
          e.stopPropagation();
          row
            .querySelectorAll(".qpill")
            .forEach((x) => x.classList.remove("selected"));
          pill.classList.add("selected");
          if (priceEl)
            priceEl.textContent = fmt(getVersionPrice(p, pill.dataset.quality));
        });
      });
    }
    // Thumb strip
    if (availVars.length > 1) {
      const strip = card.querySelector(`#ts-${p.id}`),
        mainImg = card.querySelector(".card-img");
      strip?.querySelectorAll("img").forEach((t) => {
        t.addEventListener("click", (e) => {
          e.stopPropagation();
          const imgs = JSON.parse(t.dataset.images || "[]");
          if (imgs.length) mainImg.src = imgs[0];
          mainImg.dataset.activeVariant = t.dataset.variant;
          strip
            .querySelectorAll("img")
            .forEach((x) => x.classList.remove("active"));
          t.classList.add("active");
        });
      });
    }
    // Open detail modal on card click
    card.addEventListener("click", (e) => {
      if (
        e.target.closest(".card-admin-btns") ||
        e.target.closest(".card-qrow") ||
        e.target.closest(".lpj-delivery-link")
      )
        return;
      const prod = products.find((x) => x.id === p.id);
      const av = card.querySelector(".card-img")?.dataset.activeVariant || null;
      if (prod) openDetailModal(prod, av);
    });
    card.querySelector(".wa-float").addEventListener("click", (e) => {
      e.stopPropagation();
      const prod = products.find((x) => x.id === p.id);
      if (prod) openDetailModal(prod, null);
    });
  });
  if (isAdmin) {
    document.querySelectorAll(".btn-ed").forEach((b) =>
      b.addEventListener("click", (e) => {
        e.stopPropagation();
        startEdit(b.dataset.id);
      }),
    );
    document.querySelectorAll(".btn-del").forEach((b) =>
      b.addEventListener("click", (e) => {
        e.stopPropagation();
        removeProduct(b.dataset.id);
      }),
    );
  }
}

// ── Posters ──
function renderPosters(playerFilter = activePosterPlayerFilter) {
  activePosterPlayerFilter = playerFilter || "";
  const posters = products.filter((p) => hasCategory(p, "Poster"));
  const search = normalizeText(activePosterPlayerFilter);
  const filtered = search
    ? posters.filter((p) => normalizeText(p.name || "").includes(search))
    : posters;
  prints(filtered.map(display), activePosterPlayerFilter || "Pósters");
  postersGrid.innerHTML = "";
  if (!filtered.length) {
    postersGrid.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><i class="fas fa-image"></i><p>${search ? "No hay pósters de este jugador." : "Todavía no hay pósters registrados."}</p></div>`;
    return;
  }
  filtered.forEach((p) => {
    const card = document.createElement("div");
    card.className = "poster-card";

    card.innerHTML = `
      <div class="poster-img-wrap">
        <span class="poster-badge"></span>
        <img loading="lazy" decoding="async" alt="">
      </div>
      <div class="poster-body">
        <div class="poster-player"></div>
        <div class="poster-type">Póster</div>
        <div class="poster-price"></div>
        ${isAdmin ? `<div class="poster-admin-btns"><button type="button" class="btn-ed">Editar</button><button type="button" class="btn-del">Eliminar</button></div>` : ""}
      </div>`;
    const img = card.querySelector(".poster-img-wrap img");
    img.src =
      getFirstImg(p) || "https://via.placeholder.com/200x240?text=Poster";
    img.alt = p.name || "Póster";
    card.querySelector(".poster-player").textContent = p.name || "Póster";
    card.querySelector(".poster-price").textContent = fmt(getDisplayPrice(p));
    card
      .querySelector(".poster-price")
      .insertAdjacentHTML("afterend", productFulfillmentHTML(p));
    const badge = card.querySelector(".poster-badge");
    badge.textContent = p.status === "Agotado" ? "AGOTADO" : "PÓSTER";
    if (p.status === "Agotado") badge.classList.add("agotado");
    card.addEventListener("click", (event) => {
      if (event.target.closest(".lpj-delivery-link")) return;
      openDetailModal(p, null);
    });
    if (isAdmin) {
      card.querySelector(".btn-ed").addEventListener("click", (e) => {
        e.stopPropagation();
        startEdit(p.id);
      });
      card.querySelector(".btn-del").addEventListener("click", (e) => {
        e.stopPropagation();
        removeProduct(p.id);
      });
    }
    postersGrid.appendChild(card);
  });
}

// ── Detail modal ──
function openDetailModal(product, initVariant) {
  detailProduct = product;
  detailVersion = null;
  detailSize = null;
  detailQualityOptions = isSimpleAccessory(product)
    ? []
    : getQualityOpts(product);
  detailQuality = detailQualityOptions.length ? detailQualityOptions[0] : null;

  const cats = getCategories(product);
  $("detailLeague").textContent = cats.join(" · ") || product.league || "";
  $("detailName").textContent = product.name || "";
  $("detailSeason").textContent = cats.join(" / ") || product.league || "";
  $("lpjDetailFulfillment").innerHTML = productFulfillmentHTML(product);
  const fulfillment = getProductFulfillment(product);
  $("lpjOrderGuidance").textContent =
    fulfillment.state === "order"
      ? "Este producto es bajo pedido. Consultá su disponibilidad y entrega antes de confirmar."
      : fulfillment.state === "unavailable"
        ? "Este producto está agotado. Podés consultar una alternativa por WhatsApp."
        : "Confirmá la disponibilidad y el plazo de entrega antes de realizar tu pedido.";

  const vtag = $("detailVersionTag");
  if (detailQuality) {
    vtag.textContent = detailQuality;
    vtag.style.display = "";
  } else vtag.style.display = "none";

  updateDetailPrice();

  // Información de personalización para pósters, jarras y botellas (sin campos de camiseta).
  const customMessage = $("detailCustomMessage");
  const posterProduct = hasCategory(product, "Poster");
  const jarProduct =
    hasCategory(product, "Jarras") || hasCategory(product, "Botellas");
  if (customMessage) {
    if (posterProduct) {
      const bundle = window.lpjPosterBundle;
      const bundleText =
        bundle?.count > 1
          ? `<div class="lpj-bundle-selected">Promoción elegida: ${bundle.count} pósters por ${escapeHtml(bundle.price)} con envío incluido.</div>`
          : "";
      customMessage.innerHTML = `<i class="fas fa-palette" aria-hidden="true"></i><div><strong>Pósters personalizados a tu gusto</strong><br>Podés enviarnos tu foto, frase o diseño por WhatsApp para consultar la personalización.${bundleText}</div>`;
      customMessage.style.display = "flex";
    } else if (jarProduct) {
      customMessage.innerHTML =
        '<i class="fas fa-palette" aria-hidden="true"></i><div><strong>Jarras y botellas personalizadas a tu gusto</strong><br>Compartinos tu idea, nombre, foto o diseño por WhatsApp y consultá las opciones.</div>';
      customMessage.style.display = "flex";
    } else {
      customMessage.innerHTML = "";
      customMessage.style.display = "none";
    }
  }

  // Quality pills
  const qSec = $("detailQualitySection"),
    qPills = $("detailQualityPills");
  qPills.innerHTML = "";
  if (detailQualityOptions.length) {
    qSec.style.display = "";
    detailQualityOptions.forEach((q, i) => {
      const btn = document.createElement("button");
      btn.className = `dpill ${i === 0 ? "selected" : ""}`;
      btn.textContent = q;
      btn.onclick = () => {
        qPills
          .querySelectorAll(".dpill")
          .forEach((b) => b.classList.remove("selected"));
        btn.classList.add("selected");
        detailQuality = q;
        const vtag = $("detailVersionTag");
        vtag.textContent = q;
        updateDetailPrice();
        updateDetailHint();
      };
      qPills.appendChild(btn);
    });
  } else qSec.style.display = "none";

  const merchandise = isMerchandise(product);
  $("detailUniformPills").parentElement.style.display = merchandise
    ? "none"
    : "";
  $("detailSizePills").parentElement.style.display = needsProductSize(product)
    ? ""
    : "none";
  $("detailNombre").closest(".detail-custom").parentElement.style.display =
    merchandise ? "none" : "";
  $("detailParchesPills").parentElement.style.display = merchandise
    ? "none"
    : "";
  // No aplicar políticas de cuidado y cambio de camisetas a accesorios.
  const jerseyPolicies = $("detailDesc").closest(".detail-accordion");
  if (jerseyPolicies)
    jerseyPolicies.classList.toggle("lpj-accessory-hidden", merchandise);

  // Variant (uniform) pills
  const variants = getVariants(product),
    availVars = VARIANT_KEYS.filter((k) => variants[k]?.length > 0);
  const uPills = $("detailUniformPills");
  uPills.innerHTML = "";
  if (!availVars.length) {
    uPills.innerHTML = `<span style="font-size:12px;color:var(--muted);">Sin variantes registradas</span>`;
  }
  availVars.forEach((v) => {
    const btn = document.createElement("button");
    btn.className = "dpill";
    btn.textContent = v;
    btn.onclick = () => {
      uPills
        .querySelectorAll(".dpill")
        .forEach((b) => b.classList.remove("selected"));
      btn.classList.add("selected");
      detailVersion = v;
      loadDetailImgs(variants[v] || []);
      updateDetailHint();
    };
    uPills.appendChild(btn);
  });

  // Size pills
  const sPills = $("detailSizePills");
  sPills.innerHTML = "";
  (product.sizes || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .forEach((sz) => {
      const btn = document.createElement("button");
      btn.className = "dpill";
      btn.textContent = sz;
      btn.onclick = () => {
        sPills
          .querySelectorAll(".dpill")
          .forEach((b) => b.classList.remove("selected"));
        btn.classList.add("selected");
        detailSize = sz;
        updateDetailHint();
      };
      sPills.appendChild(btn);
    });

  // Parche pills
  $("detailParchesPills")
    .querySelectorAll(".dpill")
    .forEach((b) => {
      b.onclick = () => {
        $("detailParchesPills")
          .querySelectorAll(".dpill")
          .forEach((x) => x.classList.remove("selected"));
        b.classList.add("selected");
      };
    });

  // Clear customization
  $("detailNombre").value = "";
  $("detailNumero").value = "";

  // Activate initial variant
  const sv =
    initVariant && availVars.includes(initVariant)
      ? initVariant
      : availVars[0] || null;
  if (sv) {
    const btn = Array.from(uPills.querySelectorAll(".dpill")).find(
      (b) => b.textContent === sv,
    );
    if (btn) btn.click();
  } else {
    $("detailMainImg").src = getFirstImg(product) || "";
    $("detailThumbs").innerHTML = "";
  }

  updateDetailHint();
  detailModal.classList.add("show");
  if (!detailModal.open) detailModal.showModal();
  document.body.classList.add("lpj-detail-open");
  document.body.style.overflow = "hidden";
  detailModal.scrollTop = 0;
  const detailInfo = detailModal.querySelector(".detail-info");
  if (detailInfo) detailInfo.scrollTop = 0;
}

function updateDetailPrice() {
  const price = detailQuality
    ? getVersionPrice(detailProduct, detailQuality)
    : getDisplayPrice(detailProduct);
  $("detailPrice").textContent = fmt(price);
}
function loadDetailImgs(urls) {
  $("detailMainImg").src = urls[0] || "";
  const thumbs = $("detailThumbs");
  thumbs.innerHTML = "";
  if (urls.length > 1) {
    urls.forEach((u, i) => {
      const img = document.createElement("img");
      img.loading = "lazy";
      img.decoding = "async";
      img.alt = "Vista del producto " + (i + 1);
      img.src = u;
      if (i === 0) img.classList.add("active");
      img.onclick = () => {
        $("detailMainImg").src = u;
        thumbs
          .querySelectorAll("img")
          .forEach((x) => x.classList.remove("active"));
        img.classList.add("active");
      };
      thumbs.appendChild(img);
    });
  }
}
function updateDetailHint() {
  document.dispatchEvent(new Event("lpj:detail-selection-changed"));
  if (isMerchandise(detailProduct)) {
    $("detailHint").textContent = needsProductSize(detailProduct)
      ? detailSize
        ? `Talla ${detailSize}`
        : "Elegí una talla para continuar"
      : "Consultá la disponibilidad por WhatsApp";
    return;
  }
  const needQ = detailQualityOptions.length > 0,
    qOk = !needQ || !!detailQuality;
  if (qOk && detailVersion && detailSize) {
    const qt = detailQuality ? `${detailQuality} · ` : "";
    $("detailHint").textContent = `${qt}${detailVersion} · Talla ${detailSize}`;
  } else if (detailVersion) {
    $("detailHint").textContent = "Ahora elegí la talla";
  } else {
    $("detailHint").textContent = "Seleccioná las opciones para continuar";
  }
}
function closeDetail() {
  const wasOpen = detailModal.classList.contains("show");
  detailModal.classList.remove("show");
  document.body.classList.remove("lpj-detail-open");
  document.body.style.overflow = "";
  if (detailModal.open) detailModal.close();
  if (wasOpen) document.dispatchEvent(new Event("lpj:detail-closed"));
}
if (detailBackBtn) detailBackBtn.addEventListener("click", closeDetail);
detailModal.addEventListener("click", (e) => {
  if (e.target === detailModal) closeDetail();
});
detailModal.addEventListener("cancel", (e) => {
  e.preventDefault();
  closeDetail();
});
detailModal.addEventListener("close", () => {
  if (detailModal.classList.contains("show")) closeDetail();
});
detailModal.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    e.preventDefault();
    e.stopPropagation();
    closeDetail();
  }
});

// Consulta directa: conserva cantidades, tallas y personalización.
$("detailBuyBtn").addEventListener("click", () => {
  try {
    if (detailProduct?.status === "Agotado") {
      window.open(
        "https://wa.me/50660668547?text=" +
          encodeURIComponent(
            "Hola, me interesa " +
              detailProduct.name +
              ". Aparece agotado. ¿Volverá a estar disponible?",
          ),
        "_blank",
        "noopener,noreferrer",
      );
      return;
    }
    const item = window.lpjStoreBridge.selection();
    window.open(
      window.LPJCartCore.whatsappURL([item]),
      "_blank",
      "noopener,noreferrer",
    );
  } catch (error) {
    $("lpjDetailFeedback").textContent = error.message;
  }
});

// ── Auth ──
onAuthStateChanged(auth, (user) => {
  // Para editar, el correo debe coincidir con ADMIN_EMAIL y la contraseña se valida en Firebase Authentication.
  if (user && user.email === ADMIN_EMAIL) {
    isAdmin = true;
    dashboard.classList.add("show");
    logoutBtn.style.display = "block";
    setTimeout(
      () =>
        dashboard.scrollIntoView({
          behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
            ? "auto"
            : "smooth",
        }),
      120,
    );
  } else {
    isAdmin = false;
    dashboard.classList.remove("show");
    logoutBtn.style.display = "none";
    adminFormWrap.style.display = "none";
  }
  renderProducts();
  renderPosters();
  renderHeroFeatured();
  updateStats();
  document.dispatchEvent(new Event("lpj:admin-state"));
});

// ── Login ──
function openLoginModal() {
  loginModal.classList.add("show");
  $("loginPassword").value = "";
  loginError.style.display = "none";
  setTimeout(() => $("loginEmail").focus(), 80);
}
function closeLoginModal() {
  loginModal.classList.remove("show");
}
closeLoginBtn.addEventListener("click", closeLoginModal);
loginModal.addEventListener("click", (e) => {
  if (e.target === loginModal) closeLoginModal();
});
["loginEmail", "loginPassword"].forEach((id) =>
  $(id).addEventListener("keydown", (e) => {
    if (e.key === "Enter") submitLoginBtn.click();
  }),
);
submitLoginBtn.addEventListener("click", async () => {
  const email = $("loginEmail").value.trim(),
    pw = $("loginPassword").value;
  if (!email || !pw) {
    loginError.textContent = "Completá todos los campos.";
    loginError.style.display = "block";
    return;
  }
  try {
    await signInWithEmailAndPassword(auth, email, pw);
    closeLoginModal();
  } catch (e) {
    loginError.textContent =
      "Correo o contraseña incorrectos, o ese usuario no existe en Firebase Authentication.";
    loginError.style.display = "block";
  }
});
logoutBtn.addEventListener("click", async () => {
  try {
    await signOut(auth);
  } catch (e) {}
});

// ── Menú móvil ──
// En escritorio el mega menú abre con hover. En celular se abre con toque.
function isMobileNav() {
  return window.matchMedia("(max-width: 768px)").matches;
}
function updateMobileMenuTop() {
  const topbar = document.querySelector(".topbar");
  const h = topbar ? Math.ceil(topbar.getBoundingClientRect().height) : 98;
  document.documentElement.style.setProperty("--lpj-mobile-menu-top", `${h}px`);
}
updateMobileMenuTop();
window.addEventListener("resize", updateMobileMenuTop);
window.addEventListener("orientationchange", () =>
  setTimeout(updateMobileMenuTop, 250),
);
function closeMobileMenus(exceptItem = null) {
  document.querySelectorAll(".nav-item.mobile-open").forEach((item) => {
    if (item !== exceptItem) {
      item.classList.remove("mobile-open");
      const btn = item.querySelector(":scope > .nav-btn");
      if (btn) btn.classList.remove("active");
    }
  });
}
document.querySelectorAll(".nav-item > .nav-btn").forEach((btn) => {
  const item = btn.closest(".nav-item");
  const hasMenu = item && item.querySelector(".mega-menu, .simple-menu");
  if (!hasMenu) return;
  btn.addEventListener("click", (e) => {
    if (!isMobileNav()) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    updateMobileMenuTop();
    const willOpen = !item.classList.contains("mobile-open");
    closeMobileMenus(item);
    item.classList.toggle("mobile-open", willOpen);
    btn.classList.toggle("active", willOpen);
    if (btn.id === "postersNavBtn") showPage("posters");
  });
});
document.addEventListener("click", (e) => {
  if (!isMobileNav()) return;
  if (!e.target.closest(".nav-item")) closeMobileMenus();
});
document.querySelectorAll(".mega-menu a, .simple-menu a").forEach((link) => {
  link.addEventListener("click", () => setTimeout(() => closeMobileMenus(), 0));
});
window.addEventListener("resize", () => {
  if (!isMobileNav()) closeMobileMenus();
});

// ── Nav links ──
$("heroCatalogBtn").addEventListener("click", () => {
  showPage("catalog");
  $("catalog-section").scrollIntoView({
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "auto"
      : "smooth",
  });
});
document.querySelectorAll("[data-home-cat]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const fl = btn.dataset.homeCat || "";
    showPage("catalog");
    activeLeagueFilter = fl;
    activeTeamFilter = "";
    leagueChips
      .querySelectorAll(".lchip")
      .forEach((c) => c.classList.toggle("active", c.dataset.filter === fl));
    renderProducts();
    $("catalog-section").scrollIntoView({
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
    });
  });
});
$("nuevoNavBtn").addEventListener("click", () => {
  showPage("catalog");
  activeLeagueFilter = "nuevo";
  activeTeamFilter = "";
  leagueChips
    .querySelectorAll(".lchip")
    .forEach((c) => c.classList.toggle("active", c.dataset.filter === "nuevo"));
  renderProducts();
  $("catalog-section").scrollIntoView({
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "auto"
      : "smooth",
  });
});
$("postersNavBtn").addEventListener("click", () => showPage("posters"));
document.querySelectorAll(".pnav-link").forEach((a) => {
  a.addEventListener("click", (e) => {
    e.preventDefault();
    showPage("posters");
    filterPosters(a.dataset.player);
    document
      .querySelectorAll(".pchip")
      .forEach((c) =>
        c.classList.toggle("active", c.dataset.player === a.dataset.player),
      );
  });
});
document.querySelectorAll("[data-fl]").forEach((a) => {
  a.addEventListener("click", (e) => {
    e.preventDefault();
    showPage("catalog");
    activeLeagueFilter = a.dataset.fl || "";
    activeTeamFilter = a.dataset.ft || "";
    leagueChips
      .querySelectorAll(".lchip")
      .forEach((c) =>
        c.classList.toggle("active", c.dataset.filter === activeLeagueFilter),
      );
    renderProducts();
    $("catalog-section").scrollIntoView({
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
    });
  });
});

// ── League chips ──
leagueChips.querySelectorAll(".lchip").forEach((chip) => {
  chip.addEventListener("click", () => {
    leagueChips
      .querySelectorAll(".lchip")
      .forEach((c) => c.classList.remove("active"));
    chip.classList.add("active");
    activeLeagueFilter = chip.dataset.filter;
    activeTeamFilter = "";
    renderProducts();
  });
});

// ── Poster chips ──
document
  .getElementById("posterChips")
  .querySelectorAll(".pchip")
  .forEach((chip) => {
    chip.addEventListener("click", () => {
      document
        .querySelectorAll(".pchip")
        .forEach((c) => c.classList.remove("active"));
      chip.classList.add("active");
      filterPosters(chip.dataset.player);
    });
  });
function filterPosters(player) {
  renderPosters(player);
}

// ── Search/sort ──
searchInput.addEventListener("input", () => {
  const clearBtn = document.getElementById("clearSearchBtn");
  if (clearBtn) clearBtn.classList.toggle("show", !!searchInput.value.trim());
  renderProducts();
});
const clearSearchBtn = document.getElementById("clearSearchBtn");
if (clearSearchBtn) {
  clearSearchBtn.addEventListener("click", () => {
    searchInput.value = "";
    clearSearchBtn.classList.remove("show");
    searchInput.focus();
    renderProducts();
  });
}
sortSelect.addEventListener("change", renderProducts);

// ── Sidebar filter groups toggle ──
document.querySelectorAll(".filter-group-title[data-toggle]").forEach((el) => {
  el.addEventListener("click", () => {
    el.classList.toggle("collapsed");
    const target = document.getElementById(el.dataset.toggle);
    if (target) target.classList.toggle("hidden");
  });
});
// Estado inicial: todos los filtros cerrados; cada usuario decide cuáles abrir.
function initCollapsedFilters() {
  document
    .querySelectorAll(".filter-group-title[data-toggle]")
    .forEach((el) => {
      el.classList.add("collapsed");
      const target = document.getElementById(el.dataset.toggle);
      if (target) target.classList.add("hidden");
    });
}
initCollapsedFilters();

// ── Sidebar category selection ──
document.querySelectorAll("input[data-ft='categoria']").forEach((input) => {
  input.addEventListener("change", () => {
    showPage("catalog");
    activeLeagueFilter = input.value;
    activeTeamFilter = "";
    renderProducts();
  });
});

// ── Sidebar checkboxes ──
document.querySelectorAll("input[data-ft='version']").forEach((cb) => {
  cb.addEventListener("change", () => {
    activeVersionFilters = Array.from(
      document.querySelectorAll("input[data-ft='version']:checked"),
    ).map((x) => x.value);
    renderProducts();
  });
});
document.querySelectorAll("input[data-ft='uniforme']").forEach((cb) => {
  cb.addEventListener("change", () => {
    activeUniformFilters = Array.from(
      document.querySelectorAll("input[data-ft='uniforme']:checked"),
    ).map((x) => x.value);
    renderProducts();
  });
});
document.querySelectorAll("input[data-ft='status']").forEach((cb) => {
  cb.addEventListener("change", () => {
    activeStatusFilters = Array.from(
      document.querySelectorAll("input[data-ft='status']:checked"),
    ).map((x) => x.value);
    renderProducts();
  });
});
document.querySelectorAll("input[data-ft='manga']").forEach((cb) => {
  cb.addEventListener("change", () => {
    activeMangaFilters = Array.from(
      document.querySelectorAll("input[data-ft='manga']:checked"),
    ).map((x) => x.value);
    renderProducts();
  });
});
document.querySelectorAll("input[data-ft='temporada']").forEach((cb) => {
  cb.addEventListener("change", () => {
    activeSeasonFilters = Array.from(
      document.querySelectorAll("input[data-ft='temporada']:checked"),
    ).map((x) => x.value);
    renderProducts();
  });
});
document.querySelectorAll(".size-pill").forEach((btn) => {
  btn.addEventListener("click", () => {
    const isActive = btn.classList.contains("active");
    document
      .querySelectorAll(".size-pill")
      .forEach((p) => p.classList.remove("active"));
    if (!isActive) {
      btn.classList.add("active");
      activeSizeFilter = btn.dataset.size;
    } else activeSizeFilter = "";
    renderProducts();
  });
});
$("clearFiltersBtn").addEventListener("click", () => {
  lpjCatalogPage = 1;
  activeLeagueFilter = "";
  activeTeamFilter = "";
  activeSizeFilter = "";
  activeVersionFilters = [];
  activeUniformFilters = [];
  activeStatusFilters = [];
  activeMangaFilters = [];
  activeSeasonFilters = [];
  searchInput.value = "";
  leagueChips
    .querySelectorAll(".lchip")
    .forEach((c) => c.classList.toggle("active", c.dataset.filter === ""));
  document
    .querySelectorAll(".size-pill")
    .forEach((p) => p.classList.remove("active"));
  document
    .querySelectorAll("input[type='checkbox'][data-ft]")
    .forEach((cb) => (cb.checked = false));
  renderProducts();
});

// ── Admin form ──
openFormBtn.addEventListener("click", () => {
  adminFormWrap.style.display = "block";
  formTitle.textContent = editingId ? "Editando" : "Agregar producto";
  dashboard.scrollIntoView({
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "auto"
      : "smooth",
  });
});
$("managePostersBtn").addEventListener("click", () => {
  if (!isAdmin) return;
  showPage("posters");
  renderPosters();
  postersPage.scrollIntoView({
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "auto"
      : "smooth",
    block: "start",
  });
});
closePanelBtn.addEventListener(
  "click",
  () => (adminFormWrap.style.display = "none"),
);
saveBtn.addEventListener("click", saveProduct);
cancelEditBtn.addEventListener("click", resetForm);
VARIANT_KEYS.forEach((k) => {
  const inp = document.getElementById(`img${getVariantDomId(k)}`),
    pre = document.getElementById(`preview${getVariantDomId(k)}`);
  if (inp && pre)
    inp.addEventListener("change", () =>
      renderPreview(inp, pre, currentVariants[k]),
    );
});

// ── Keyboard ──
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    closeLoginModal();
    closeDetail();
  }
});

// ── FIX MÓVIL Y FILTROS v3 ──
// Hace que el menú móvil abra con toque y que los filtros usen equivalencias: Visita=Visitante, Alternativa=Tercera.
function lpjRefreshFilterState() {
  activeVersionFilters = Array.from(
    document.querySelectorAll("input[data-ft='version']:checked"),
  ).map((x) => x.value);
  activeUniformFilters = Array.from(
    document.querySelectorAll("input[data-ft='uniforme']:checked"),
  ).map((x) => x.value);
  activeStatusFilters = Array.from(
    document.querySelectorAll("input[data-ft='status']:checked"),
  ).map((x) => x.value);
  activeMangaFilters = Array.from(
    document.querySelectorAll("input[data-ft='manga']:checked"),
  ).map((x) => x.value);
  activeSeasonFilters = Array.from(
    document.querySelectorAll("input[data-ft='temporada']:checked"),
  ).map((x) => x.value);
}
document.querySelectorAll("input[data-ft]").forEach((cb) => {
  cb.addEventListener(
    "change",
    () => {
      lpjRefreshFilterState();
      renderProducts();
    },
    { passive: true },
  );
});
// Recalcula la altura real del encabezado móvil después de cargar fuentes e imágenes.
setTimeout(updateMobileMenuTop, 200);
setTimeout(updateMobileMenuTop, 800);
window.addEventListener("load", updateMobileMenuTop);

// ── FIX FINAL: panel móvil independiente para categorías ──
(function () {
  let lastTap = 0;
  let currentSource = null;

  function mobileMode() {
    return window.matchMedia && window.matchMedia("(max-width: 768px)").matches;
  }

  function ensurePanel() {
    let panel = document.getElementById("lpjMobileCategoryPanel");
    if (panel) return panel;
    panel = document.createElement("div");
    panel.id = "lpjMobileCategoryPanel";
    panel.setAttribute("aria-hidden", "true");
    const header = document.querySelector(".topbar");
    if (header && header.parentNode) {
      header.parentNode.insertBefore(panel, header.nextSibling);
    } else {
      document.body.prepend(panel);
    }
    panel.addEventListener("click", function (e) {
      const close = e.target.closest(".lpj-mobile-panel-close");
      if (close) {
        closePanel();
        return;
      }
      const link = e.target.closest("a");
      if (!link) return;
      e.preventDefault();
      const fl = link.dataset.fl || "";
      const ft = link.dataset.ft || "";
      const player = link.dataset.player;
      if (link.classList.contains("pnav-link") || player !== undefined) {
        if (typeof showPage === "function") showPage("posters");
        if (typeof filterPosters === "function") filterPosters(player || "");
        document
          .querySelectorAll(".pchip")
          .forEach((c) =>
            c.classList.toggle("active", c.dataset.player === (player || "")),
          );
      } else if (fl || ft) {
        if (typeof showPage === "function") showPage("catalog");
        if (typeof activeLeagueFilter !== "undefined") activeLeagueFilter = fl;
        if (typeof activeTeamFilter !== "undefined") activeTeamFilter = ft;
        document
          .querySelectorAll("#leagueChips .lchip")
          .forEach((c) =>
            c.classList.toggle("active", c.dataset.filter === fl),
          );
        if (typeof renderProducts === "function") renderProducts();
        const cat = document.getElementById("catalog-section");
        if (cat)
          cat.scrollIntoView({
            behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
              ? "auto"
              : "smooth",
          });
      }
      closePanel();
    });
    return panel;
  }

  function cleanTitle(btn) {
    return (btn.textContent || "").replace(/\s+/g, " ").trim();
  }

  function openPanel(item, btn) {
    const menu = item.querySelector(
      ":scope > .mega-menu, :scope > .simple-menu",
    );
    if (!menu) return;
    if (typeof updateMobileMenuTop === "function") updateMobileMenuTop();
    const panel = ensurePanel();
    const title = cleanTitle(btn);
    panel.innerHTML = `
      <div class="lpj-mobile-panel-head">
        <div class="lpj-mobile-panel-title">${title}</div>
        <button type="button" class="lpj-mobile-panel-close">Cerrar</button>
      </div>
      <div class="lpj-mobile-panel-body">${menu.innerHTML}</div>
    `;
    currentSource = item;
    document
      .querySelectorAll(".nav-btn")
      .forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    panel.classList.add("show");
    panel.setAttribute("aria-hidden", "false");
  }

  function closePanel() {
    const panel = document.getElementById("lpjMobileCategoryPanel");
    if (panel) {
      panel.classList.remove("show");
      panel.setAttribute("aria-hidden", "true");
    }
    currentSource = null;
    document
      .querySelectorAll(".nav-btn")
      .forEach((b) => b.classList.remove("active"));
  }

  function handleNavTap(e) {
    if (!mobileMode()) return;
    const btn = e.target.closest(".nav-item > .nav-btn");
    if (!btn) return;
    const item = btn.closest(".nav-item");
    if (!item) return;
    const menu = item.querySelector(
      ":scope > .mega-menu, :scope > .simple-menu",
    );
    if (!menu) return;

    const now = Date.now();
    if (now - lastTap < 260) {
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }
    lastTap = now;

    e.preventDefault();
    e.stopImmediatePropagation();

    const panel = ensurePanel();
    if (panel.classList.contains("show") && currentSource === item) {
      closePanel();
    } else {
      openPanel(item, btn);
    }
  }

  document.addEventListener("click", handleNavTap, true);
  document.addEventListener("touchend", handleNavTap, true);

  document.addEventListener(
    "click",
    function (e) {
      if (!mobileMode()) return;
      const panel = document.getElementById("lpjMobileCategoryPanel");
      if (!panel || !panel.classList.contains("show")) return;
      if (
        e.target.closest("#lpjMobileCategoryPanel") ||
        e.target.closest(".main-nav")
      )
        return;
      closePanel();
    },
    true,
  );

  window.addEventListener("resize", function () {
    if (!mobileMode()) closePanel();
  });
  window.addEventListener("orientationchange", function () {
    setTimeout(function () {
      if (typeof updateMobileMenuTop === "function") updateMobileMenuTop();
    }, 250);
  });
})();

// ── MENÚ POR CLIC + ACORDEÓN DE CATEGORÍAS ──
// Evita que el mega menú se abra solo al pasar el mouse.
// Ahora el usuario debe tocar Hombres/Mujeres/etc. y luego tocar cada título
// interno como Selecciones, Premier League, LaLiga, etc.
(function () {
  const nav = document.querySelector(".main-nav");
  if (!nav) return;

  const desktopItems = Array.from(nav.querySelectorAll(".nav-item")).filter(
    (item) => item.querySelector(":scope > .mega-menu, :scope > .simple-menu"),
  );

  function isMobile() {
    return window.matchMedia && window.matchMedia("(max-width: 768px)").matches;
  }

  function closeDesktopMenus(except) {
    desktopItems.forEach((item) => {
      if (item === except) return;
      item.classList.remove("menu-open");
      const btn = item.querySelector(":scope > .nav-btn");
      if (btn) btn.setAttribute("aria-expanded", "false");
    });
  }

  desktopItems.forEach((item) => {
    const btn = item.querySelector(":scope > .nav-btn");
    if (!btn) return;
    btn.setAttribute("aria-haspopup", "true");
    btn.setAttribute("aria-expanded", "false");
  });

  nav.addEventListener("click", function (e) {
    if (isMobile()) return;
    const btn = e.target.closest(".nav-item > .nav-btn");
    if (!btn) return;

    const item = btn.closest(".nav-item");
    if (
      !item ||
      !item.querySelector(":scope > .mega-menu, :scope > .simple-menu")
    )
      return;

    e.preventDefault();
    e.stopPropagation();

    const willOpen = !item.classList.contains("menu-open");
    closeDesktopMenus(item);
    item.classList.toggle("menu-open", willOpen);
    btn.setAttribute("aria-expanded", willOpen ? "true" : "false");
  });

  document.addEventListener("click", function (e) {
    if (isMobile()) return;
    if (e.target.closest(".main-nav")) return;
    closeDesktopMenus();
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") closeDesktopMenus();
  });

  window.addEventListener("resize", function () {
    if (isMobile()) closeDesktopMenus();
  });

  // Cierra el menú después de elegir una opción real del catálogo.
  nav.querySelectorAll(".mega-menu a, .simple-menu a").forEach((link) => {
    link.addEventListener("click", function () {
      if (!isMobile()) setTimeout(() => closeDesktopMenus(), 0);
    });
  });

  function prepareMegaTitles(root) {
    (root || document).querySelectorAll(".mega-col-title").forEach((title) => {
      if (title.dataset.lpjAccordionReady === "1") return;
      title.dataset.lpjAccordionReady = "1";
      title.setAttribute("role", "button");
      title.setAttribute("tabindex", "0");
      title.setAttribute("aria-expanded", "false");
    });
  }

  prepareMegaTitles(document);

  function toggleMegaColumn(title) {
    const col = title.closest(".mega-col");
    if (!col) return;
    const willOpen = !col.classList.contains("col-open");
    col.classList.toggle("col-open", willOpen);
    title.setAttribute("aria-expanded", willOpen ? "true" : "false");
  }

  document.addEventListener(
    "click",
    function (e) {
      const title = e.target.closest(".mega-col-title");
      if (!title) return;
      if (
        !title.closest(".mega-menu") &&
        !title.closest("#lpjMobileCategoryPanel")
      )
        return;
      prepareMegaTitles(
        title.closest(".mega-menu") || title.closest("#lpjMobileCategoryPanel"),
      );
      e.preventDefault();
      e.stopPropagation();
      toggleMegaColumn(title);
    },
    true,
  );

  document.addEventListener("keydown", function (e) {
    if (e.key !== "Enter" && e.key !== " ") return;
    const title = e.target.closest && e.target.closest(".mega-col-title");
    if (!title) return;
    if (
      !title.closest(".mega-menu") &&
      !title.closest("#lpjMobileCategoryPanel")
    )
      return;
    e.preventDefault();
    toggleMegaColumn(title);
  });

  const observer = new MutationObserver((mutations) => {
    mutations.forEach((m) => {
      m.addedNodes.forEach((node) => {
        if (node.nodeType === 1) prepareMegaTitles(node);
      });
    });
  });
  observer.observe(document.body, { childList: true, subtree: true });
})();

const lpjOriginalOpenDetailModal = openDetailModal;
openDetailModal = function (...args) {
  lpjOriginalOpenDetailModal(...args);
  document.dispatchEvent(new Event("lpj:detail-opened"));
};
// Puente entre las funciones existentes y las nuevas herramientas de compra.
window.lpjStoreBridge = {
  closeDetail() {
    closeDetail();
  },
  reload() {
    return loadProducts();
  },
  getDetail() {
    return {
      product: detailProduct,
      quality: detailQuality,
      variant: detailVersion,
      size: detailSize,
    };
  },
  select(category = "", team = "", uniform = "") {
    $("clearFiltersBtn").click();
    showPage("catalog");
    activeLeagueFilter = category;
    activeTeamFilter = team;
    if (uniform) {
      activeUniformFilters = [uniform];
      document
        .querySelectorAll("input[data-ft='uniforme']")
        .forEach((input) => {
          input.checked = input.value === uniform;
        });
    }
    renderProducts();
    $("catalog-section").scrollIntoView({
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
      block: "start",
    });
  },
  posters(player = "") {
    showPage("posters");
    filterPosters(player);
    document
      .querySelectorAll(".pchip")
      .forEach((x) =>
        x.classList.toggle("active", x.dataset.player === player),
      );
    postersPage.scrollIntoView({
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
      block: "start",
    });
  },
  selection() {
    if (!detailProduct) throw new Error("Elegí un producto.");
    if (detailProduct.status === "Agotado")
      throw new Error("Este producto está agotado. Consultanos por WhatsApp.");
    if (needsProductSize(detailProduct) && !detailSize)
      throw new Error("Elegí una talla primero.");
    if (detailQualityOptions.length && !detailQuality)
      throw new Error("Elegí una versión.");
    const merchandise = isMerchandise(detailProduct),
      poster = hasCategory(detailProduct, "Poster");
    const bundle = poster ? window.lpjPosterBundle : null;
    const packCount =
      bundle && Number(bundle.count) > 1 ? Number(bundle.count) : 1;
    const unitPrice =
      packCount > 1
        ? Number(bundle.amount)
        : getDisplayPrice(detailProduct, detailQuality);
    return window.LPJCartCore.normalizeItem({
      productId: detailProduct.id,
      name: detailProduct.name,
      unitPrice,
      packCount,
      quantity: Number($("lpjDetailQuantity").value || 1),
      image: getFirstImg(detailProduct),
      quality: detailQuality || "",
      variant: merchandise ? "" : detailVersion || "",
      size: needsProductSize(detailProduct) ? detailSize : "",
      customName: merchandise ? "" : $("detailNombre").value,
      customNumber: merchandise ? "" : $("detailNumero").value,
      patch: merchandise
        ? ""
        : $("detailParchesPills").querySelector(".dpill.selected")?.dataset
            .parche || "Sin",
      notes: $("lpjDetailNotes").value,
      kind: poster ? "poster" : merchandise ? "accessory" : "jersey",
    });
  },
  validateCart(items) {
    if (!lpjCatalogLoaded)
      return {
        ok: false,
        message:
          "Esperá a que cargue el catálogo para confirmar los productos.",
      };
    const refreshed = [],
      problems = [],
      changed = [];
    items.forEach((item) => {
      const p = products.find((product) => product.id === item.productId);
      if (!p || p.status === "Agotado") {
        problems.push(
          item.name + ": consultá disponibilidad o retiralo del carrito.",
        );
        return;
      }
      if (
        needsProductSize(p) &&
        !(p.sizes || "")
          .split(",")
          .map((x) => x.trim())
          .includes(item.size)
      ) {
        problems.push(
          item.name + ": la talla elegida ya no figura disponible.",
        );
        return;
      }
      if (item.quality && !getProductVersions(p).includes(item.quality)) {
        problems.push(item.name + ": revisá la versión elegida.");
        return;
      }
      if (item.variant && !(getVariants(p)[item.variant] || []).length) {
        problems.push(item.name + ": revisá el uniforme elegido.");
        return;
      }
      const posterPrices = { 2: 16900, 3: 23900 };
      const price =
        item.kind === "poster" && item.packCount > 1
          ? posterPrices[item.packCount]
          : getDisplayPrice(p, item.quality || null);
      if (!Number.isFinite(price)) {
        problems.push(item.name + ": consultá el precio actualizado.");
        return;
      }
      if (price !== item.unitPrice) changed.push(item.name);
      refreshed.push(
        window.LPJCartCore.normalizeItem({
          ...item,
          name: p.name,
          image: getFirstImg(p),
          unitPrice: price,
        }),
      );
    });
    return { ok: !problems.length, items: refreshed, problems, changed };
  },
};
// Acceso a productos del catálogo existente, sin duplicar datos ni precios.
Object.assign(window.lpjStoreBridge, {
  isCatalogReady() {
    return lpjCatalogLoaded;
  },
  isDetailOpen() {
    return detailModal.classList.contains("show");
  },
  openProductLink(route) {
    if (!lpjCatalogLoaded) return { ok: false, loading: true };
    const product = products.find((item) => item.id === route.id);
    if (!product) return { ok: false };
    // Compartir un póster abre la pieza individual, sin heredar una promoción previa.
    window.lpjPosterBundle = { count: 1, price: "₡8 900", amount: 8900 };
    openDetailModal(product, route.variant);
    const missing = [];
    function choose(id, value) {
      if (!value) return;
      const button = Array.from($(id).querySelectorAll(".dpill")).find(
        (item) => item.textContent === value,
      );
      if (button) button.click();
      else missing.push(value);
    }
    choose("detailQualityPills", route.quality);
    if (!isMerchandise(product)) choose("detailUniformPills", route.variant);
    if (needsProductSize(product)) choose("detailSizePills", route.size);
    return { ok: true, missing };
  },
});

// Editor de destacados: usa los productos y la sesión administrativa existentes.
window.lpjHomeAdmin = {
  canEdit() {
    return isAdmin;
  },
  isReady() {
    return lpjCatalogLoaded;
  },
  getProducts() {
    return products.map((p) => ({
      id: p.id,
      name: p.name || "Producto",
      image: getFirstImg(p),
      price: getDisplayPrice(p),
      status: p.status || "Disponible",
    }));
  },
  getSelected() {
    return getHeroFeaturedProducts().map((p) => p.id);
  },
  editProduct(id) {
    if (!isAdmin) return;
    startEdit(id);
  },
  async save(ids) {
    if (!isAdmin)
      throw new Error(
        "Iniciá sesión como administrador para editar la portada.",
      );
    if (!lpjCatalogLoaded) throw new Error("Esperá a que cargue el catálogo.");
    if (
      !Array.isArray(ids) ||
      !ids.length ||
      ids.length > 4 ||
      new Set(ids).size !== ids.length
    )
      throw new Error("Elegí entre 1 y 4 productos diferentes.");
    if (ids.some((id) => !products.some((p) => p.id === id)))
      throw new Error(
        "Uno de los productos ya no está disponible en el catálogo. Elegí otro.",
      );
    const changes = products
      .filter(
        (p) =>
          ids.includes(p.id) || p.isFeatured === true || p.featured === true,
      )
      .map((p) => ({
        id: p.id,
        data: {
          isFeatured: ids.includes(p.id),
          featured: ids.includes(p.id),
          featuredOrder: ids.includes(p.id) ? ids.indexOf(p.id) : null,
        },
      }));
    const batch = writeBatch(db);
    changes.forEach((change) =>
      batch.update(doc(db, "products", change.id), change.data),
    );
    try {
      await batch.commit();
    } catch (error) {
      console.error(error);
      throw new Error(
        "No se pudo guardar la portada. Revisá tu conexión y tu sesión de administrador e intentá de nuevo.",
      );
    }
    const changed = new Map(changes.map((change) => [change.id, change.data]));
    products = products.map((p) =>
      changed.has(p.id) ? { ...p, ...changed.get(p.id) } : p,
    );
    renderHeroFeatured();
    renderProducts();
    document.dispatchEvent(new Event("lpj:home-saved"));
  },
};

document.dispatchEvent(new Event("lpj:store-ready"));

loadProducts();
