document.addEventListener("DOMContentLoaded", function () {
  var buttons = document.querySelectorAll("#posters-page .lpj-price-option");
  var feedback = document.getElementById("lpjPriceFeedback");
  // La selección acompaña al cliente hasta el mensaje de WhatsApp.
  window.lpjPosterBundle = { count: 1, price: "₡8 900", amount: 8900 };
  buttons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      buttons.forEach(function (b) {
        b.setAttribute("aria-pressed", "false");
      });
      btn.setAttribute("aria-pressed", "true");
      window.lpjPosterBundle = {
        count: Number(btn.dataset.count),
        price: btn.dataset.price,
        amount: Number(btn.dataset.priceValue),
      };
      if (feedback)
        feedback.textContent =
          btn.dataset.count +
          " póster" +
          (btn.dataset.count === "1" ? "" : "s") +
          ": " +
          btn.dataset.price +
          " con envío incluido. Después de 3 pósters, cada adicional cuesta ₡7 900.";
    });
  });
  document
    .querySelectorAll(".detail-accordion .acc-trigger")
    .forEach(function (btn) {
      var item = btn.closest(".acc-item");
      if (!item) return;
      btn.setAttribute(
        "aria-expanded",
        item.classList.contains("open") ? "true" : "false",
      );
      btn.addEventListener("click", function () {
        requestAnimationFrame(function () {
          btn.setAttribute(
            "aria-expanded",
            item.classList.contains("open") ? "true" : "false",
          );
        });
      });
    });
});
