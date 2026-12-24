/* Mouvement du site : barre de progression, apparition au défilement. DOM pur, rien d'enregistré. */
(function () {
  "use strict";

  if (typeof document === "undefined") { return; }

  var reduit = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // 1. Barre de progression de lecture (2 px) sur les analyses, fiches et dossiers. Son mouvement est écrit en CSS.
  function initProgression() {
    if (document.body.classList.contains("mode-embed")) { return; }
    if (!document.querySelector("article.publication, .rubrique-analyses, .comparatif-avant-apres, ul.checklist")) { return; }
    var barre = document.createElement("div");
    barre.className = "barre-progression";
    barre.setAttribute("aria-hidden", "true");
    document.body.prepend(barre);
  }

  // 2. Révélation chorégraphiée au scroll (progressive : tout reste 100 % visible sans JS)
  function initRevelations() {
    if (reduit || typeof IntersectionObserver === "undefined") { return; }
    var selecteur = ".orientateur-ia, .grille > article, ul.outils > li, .baremes-famille, .comp-synthese, .bilan-conformite";
    var els = Array.prototype.slice.call(document.querySelectorAll(selecteur));
    if (!els.length) { return; }
    document.documentElement.classList.add("ea-motion-pret");
    var io = new IntersectionObserver(function (entries) {
      var ordre = 0;
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) { return; }
        var el = entry.target;
        el.style.setProperty("--ea-delai", Math.min(ordre * 45, 225) + "ms");
        el.classList.add("ea-visible");
        io.unobserve(el);
        ordre += 1;
      });
    }, { rootMargin: "0px 0px -6% 0px", threshold: 0.05 });

    els.forEach(function (el) {
      var rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.92) {
        el.classList.add("ea-visible");
      } else {
        el.classList.add("ea-reveler");
        io.observe(el);
      }
    });
  }

  function boot() {
    initProgression();
    initRevelations();
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
