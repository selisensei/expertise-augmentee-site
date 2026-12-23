/* Mouvement du site : bouton « Lire sans animation », barre de progression, apparition au défilement. DOM pur, rien d'enregistré. */
(function () {
  "use strict";

  /* Contrat commun aux pages animées : <button type="button" class="bouton-calme" data-sans-mouvement aria-pressed="false">.
     La classe « sans-mouvement » sur <html> suffit : les animations s'écrivent sous « html:not(.sans-mouvement) ». */
  var ARRET = "Lire sans animation", REPRISE = "Remettre les animations";
  function basculer(racine, boutons) {
    var calme = !racine.classList.contains("sans-mouvement");
    racine.classList.toggle("sans-mouvement", calme);
    Array.prototype.forEach.call(boutons, function (b) {
      b.setAttribute("aria-pressed", String(calme));
      b.textContent = calme ? REPRISE : ARRET;
    });
    return calme;
  }

  var api = { basculer: basculer };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; }
  if (typeof document === "undefined") { return; }

  var reduit = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  document.addEventListener("click", function (e) {
    var b = e.target && typeof e.target.closest === "function" ? e.target.closest("[data-sans-mouvement]") : null;
    if (b) { basculer(document.documentElement, document.querySelectorAll("[data-sans-mouvement]")); }
  });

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
