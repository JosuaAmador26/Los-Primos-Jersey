/* Campaña temporal: octubre de 2026, horario de Costa Rica. */
(function () {
  const root = document.documentElement;
  function updateCampaign() {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Costa_Rica",
      year: "numeric",
      month: "2-digit",
    }).formatToParts(new Date());
    const values = Object.fromEntries(
      parts.map((part) => [part.type, part.value]),
    );
    const active = values.year === "2026" && values.month === "10";
    root.dataset.campaign = active ? "halloween" : "evergreen";
    if (document.body)
      document.body.classList.toggle("lpj-halloween-active", active);
  }
  updateCampaign();
  document.addEventListener("DOMContentLoaded", updateCampaign);
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) updateCampaign();
  });
  setInterval(updateCampaign, 60000);
  window.lpjUpdateCampaign = updateCampaign;
})();

document.addEventListener("DOMContentLoaded", function () {
  const header = document.querySelector(".topbar");
  const search = document.getElementById("searchInput");
  const searchButton = document.getElementById("lpjHeaderSearch");
  function updateHeaderPosition() {
    if (!header) return;
    const offset = Math.max(
      header.offsetHeight,
      header.getBoundingClientRect().bottom,
    );
    document.documentElement.style.setProperty(
      "--lpj-header-bottom",
      offset + "px",
    );
  }
  updateHeaderPosition();
  window.addEventListener("resize", updateHeaderPosition);
  window.addEventListener("scroll", updateHeaderPosition, { passive: true });
  window.addEventListener("load", updateHeaderPosition);
  if (document.fonts && document.fonts.ready)
    document.fonts.ready.then(updateHeaderPosition);
  if (searchButton && search)
    searchButton.addEventListener("click", function () {
      const catalog = document.getElementById("catalog-page");
      if (catalog && catalog.style.display === "none") {
        const catalogButton = document.getElementById("heroCatalogBtn");
        if (catalogButton) catalogButton.click();
      }
      search.scrollIntoView({
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "auto"
          : "smooth",
        block: "center",
      });
      search.focus({ preventScroll: true });
    });
  document
    .querySelectorAll(".filter-group-title[data-toggle]")
    .forEach(function (control) {
      const target = document.getElementById(control.dataset.toggle);
      if (!target) return;
      control.setAttribute("role", "button");
      control.setAttribute("tabindex", "0");
      control.setAttribute("aria-controls", target.id);
      function updateExpanded() {
        control.setAttribute(
          "aria-expanded",
          String(!target.classList.contains("hidden")),
        );
      }
      updateExpanded();
      control.addEventListener("click", function () {
        requestAnimationFrame(updateExpanded);
      });
      control.addEventListener("keydown", function (event) {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          control.click();
        }
      });
    });
});
