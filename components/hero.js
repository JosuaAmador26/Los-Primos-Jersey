import { gallery } from "./gallery.js";
const cards = [...document.querySelectorAll("[data-matchday-index]")];
function browse(card) {
  document.getElementById("clearFiltersBtn").click();
  const version = card.querySelector("strong").textContent;
  document
    .querySelector('input[data-ft="version"][value="' + version + '"]')
    ?.click();
  document.getElementById("heroCatalogBtn").click();
}
const list = cards.map((card) => {
  card.onclick = () => browse(card);
  return {
    photo: card.querySelector("img").src,
    label: "Versión " + card.querySelector("strong").textContent,
    price: card.querySelector("span").textContent,
    open: () => browse(card),
  };
});
gallery(document.getElementById("showcase"))(
  [list[0], list[2], list[1]],
  "Versiones de camisetas",
);
const toggle = document.getElementById("toggleFilters");
toggle.onclick = () => {
  toggle.setAttribute(
    "aria-expanded",
    toggle.getAttribute("aria-expanded") !== "true",
  );
};
