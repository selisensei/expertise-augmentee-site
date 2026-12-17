/* Motion Design éditorial V7 : barre de progression, révélation au scroll et montée numérique sobre. Pure DOM, 0 cookie. */
(function () {
  "use strict";

  function extraireNombre(texte) {
    var m = String(texte || "").match(/^([+-]?)(\d[\d\s\u00a0\u202f]*)(?:,(\d+))?(.*)$/);
    if (!m) { return null; }
    var signe = m[1] || "";
    var entier = m[2].replace(/[\s\u00a0\u202f]/g, "");
    var dec = m[3] || "";
    var valeur = Number(entier + (dec ? "." + dec : ""));
    if (!Number.isFinite(valeur)) { return null; }
    return {
      signe: signe,
      valeur: valeur,
      decimales: dec.length,
      suffixe: m[4] || ""
    };
  }

  function formaterNombre(info, v) {
    var arr = info.decimales > 0 ? v.toFixed(info.decimales) : String(Math.round(v));
    var parts = arr.split(".");
    var ent = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, "\u202f");
    return info.signe + ent + (parts[1] ? "," + parts[1] : "") + info.suffixe;
  }

  var api = { extraireNombre: extraireNombre, formaterNombre: formaterNombre };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; }
  if (typeof window !== "undefined") { window.EA_MOTION = api; }
  if (typeof document === "undefined") { return; }

  var reduit = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // 1. Barre de progression de lecture ultra-fine (2 px) sur analyses, fiches et dossiers
  function initProgression() {
    if (document.body.classList.contains("mode-embed")) { return; }
    var cible = document.querySelector("article.publication, .rubrique-analyses, .comparatif-avant-apres, ul.checklist");
    if (!cible) { return; }
    var barre = document.createElement("div");
    barre.className = "barre-progression";
    barre.setAttribute("aria-hidden", "true");
    document.body.prepend(barre);
    var raf = 0;
    function maj() {
      raf = 0;
      var doc = document.documentElement;
      var max = Math.max(1, doc.scrollHeight - window.innerHeight);
      var ratio = Math.min(1, Math.max(0, window.scrollY / max));
      barre.style.setProperty("--ea-prog", ratio.toFixed(4));
    }
    window.addEventListener("scroll", function () {
      if (!raf) { raf = window.requestAnimationFrame(maj); }
    }, { passive: true });
    maj();
  }

  // 2. Révélation chorégraphiée au scroll (progressive : tout reste 100 % visible sans JS)
  function initRevelations() {
    if (reduit || typeof IntersectionObserver === "undefined") { return; }
    var selecteur = ".atelier-simulateur, .orientateur-ia, .grille > article, ul.outils > li, .baremes-famille, .comp-synthese, .outils-lies, .bilan-conformite";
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

  // 3. Montée numérique sobre sur les tuiles chiffrées phares
  function initChiffres() {
    if (reduit || typeof IntersectionObserver === "undefined") { return; }
    var cibles = Array.prototype.slice.call(document.querySelectorAll(".accueil .tuile b, .accueil .mesure b"));
    if (!cibles.length) { return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) { return; }
        var el = entry.target;
        io.unobserve(el);
        var brut = el.textContent;
        var info = extraireNombre(brut);
        if (!info || info.valeur <= 0) { return; }
        var debut = performance.now();
        var duree = 380;
        function pas(maintenant) {
          var t = Math.min(1, (maintenant - debut) / duree);
          var ease = 1 - Math.pow(1 - t, 3);
          el.textContent = t >= 1 ? brut : formaterNombre(info, info.valeur * ease);
          if (t < 1) { window.requestAnimationFrame(pas); }
        }
        window.requestAnimationFrame(pas);
      });
    }, { threshold: 0.35 });
    cibles.forEach(function (el) { io.observe(el); });
  }

  function boot() {
    initProgression();
    initRevelations();
    initChiffres();
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
