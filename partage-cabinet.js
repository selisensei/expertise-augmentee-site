/* Partage cabinet et intégration iframe des calculateurs (15/12/2026) : sans cookie, sans appel réseau. */
(function () {
  var params = new URLSearchParams(window.location.search || "");
  if (params.get("embed") === "1") {
    document.documentElement.classList.add("mode-embed");
  }

  function copierTexte(texte, bouton) {
    function confirmer() {
      var origine = bouton.getAttribute("data-label") || bouton.textContent;
      bouton.setAttribute("data-label", origine);
      bouton.textContent = "Copié";
      window.setTimeout(function () {
        bouton.textContent = origine;
      }, 2200);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(texte).then(confirmer, function () {
        secours(texte, confirmer);
      });
    } else {
      secours(texte, confirmer);
    }
  }

  function secours(texte, ok) {
    var zone = document.createElement("textarea");
    zone.value = texte;
    zone.setAttribute("readonly", "");
    zone.style.position = "fixed";
    zone.style.opacity = "0";
    document.body.appendChild(zone);
    zone.select();
    try {
      document.execCommand("copy");
      ok();
    } catch (_e) {
      /* presse-papiers refusé par le navigateur */
    }
    document.body.removeChild(zone);
  }

  document.addEventListener("click", function (ev) {
    var bouton = ev.target && ev.target.closest ? ev.target.closest("[data-copier-cible]") : null;
    if (!bouton) return;
    var id = bouton.getAttribute("data-copier-cible");
    var cible = id ? document.getElementById(id) : null;
    if (!cible) return;
    var texte = typeof cible.value === "string" ? cible.value : (cible.textContent || "");
    if (texte.trim()) {
      copierTexte(texte.trim(), bouton);
    }
  });
})();
