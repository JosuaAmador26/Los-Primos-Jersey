import test from "node:test";
import assert from "node:assert/strict";
import {
  applyFilters,
  productMatchesAny,
  getProductUniformTypes,
} from "../domain/filter.js";
import { getDisplayPrice } from "../domain/product.js";
import "../components/lpjCatalogPagerCore.js";
test("Equivalencias de uniformes", () => {
  assert.ok(
    productMatchesAny(
      getProductUniformTypes({ name: "Argentina Alternativa" }),
      ["Tercera"],
    ),
  );
  assert.ok(productMatchesAny(["Visita"], ["Visitante"]));
});
test("Equipo, temporada y paginación independiente", () => {
  const products = Array.from({ length: 31 }, () => ({
    name: "Camiseta",
    team: "Argentina",
    league: "Fútbol",
    season: "2024",
  }));
  const list = applyFilters(
    [...products, { name: "Brasil", league: "Fútbol", season: "2024" }],
    {
      query: "futbol",
      activeLeagueFilter: "Fútbol",
      activeTeamFilter: "argentina",
      activeSeasonFilters: ["2024"],
      activeStatusFilters: [],
      activeVersionFilters: [],
      activeMangaFilters: [],
      activeUniformFilters: [],
    },
  );
  assert.equal(list.length, 31);
  assert.equal(globalThis.LPJCatalogPager.paginate(list, 2).items.length, 7);
});
test("Precios por versión y precio de accesorios", () => {
  assert.equal(
    getDisplayPrice({ versions: ["Fan"], versionPrices: { Fan: 20000 } }),
    20000,
  );
  assert.equal(getDisplayPrice({ league: "Jarras", price: 8400 }), 8400);
});
