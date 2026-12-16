/* Partage cabinet, actions d'article, filtre rubriques et intégration iframe : sans cookie, sans appel réseau. */
(function () {
  "use strict";
  var params = new URLSearchParams(window.location.search || "");
  if (params.get("embed") === "1") {
    document.documentElement.classList.add("mode-embed");
  }

  function copierTexte(texte, bouton, confirmation) {
    function confirmer() {
      var origine = bouton.getAttribute("data-label") || bouton.textContent;
      bouton.setAttribute("data-label", origine);
      bouton.textContent = confirmation || "Copié";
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
    var cible = ev.target && ev.target.closest ? ev.target : null;
    if (!cible) return;

    var boutonImprimer = cible.closest("[data-imprimer-page]");
    if (boutonImprimer) {
      window.print();
      return;
    }

    var boutonLien = cible.closest("[data-copier-lien]");
    if (boutonLien) {
      copierTexte(window.location.href, boutonLien, "Lien copié ✓");
      return;
    }

    var bouton = cible.closest("[data-copier-cible]");
    if (!bouton) return;
    var id = bouton.getAttribute("data-copier-cible");
    var element = id ? document.getElementById(id) : null;
    if (!element) return;
    var texte = typeof element.value === "string" ? element.value : (element.textContent || "");
    if (texte.trim()) {
      copierTexte(texte.trim(), bouton, "Copié");
    }
  });

  var barres = document.querySelectorAll(".filtres-rubriques");
  barres.forEach(function (barre) {
    var boutons = Array.prototype.slice.call(barre.querySelectorAll("[data-filtre-rubrique]"));
    var grille = document.querySelector(".grille.archives");
    if (!boutons.length || !grille) return;
    var elements = Array.prototype.slice.call(grille.children);
    var compteur = barre.querySelector(".filtres-compteur");

    function slugElement(el) {
      var direct = el.getAttribute("data-rubrique");
      if (direct) return direct;
      var carte = el.querySelector("article.carte[data-rubrique]");
      return carte ? (carte.getAttribute("data-rubrique") || "") : "";
    }

    function appliquer(slug) {
      var visibles = 0;
      elements.forEach(function (el) {
        var ok = !slug || slugElement(el) === slug;
        el.hidden = !ok;
        if (ok) visibles += 1;
      });
      boutons.forEach(function (b) {
        var actif = (b.getAttribute("data-filtre-rubrique") || "") === slug;
        b.setAttribute("aria-pressed", actif ? "true" : "false");
      });
      if (compteur) {
        compteur.textContent = visibles
          ? visibles + (visibles > 1 ? " analyses affichées" : " analyse affichée")
          : "Aucune analyse dans cette rubrique.";
      }
    }

    boutons.forEach(function (b) {
      b.addEventListener("click", function () {
        appliquer(b.getAttribute("data-filtre-rubrique") || "");
      });
    });

    window.addEventListener("hashchange", function () {
      appliquer("");
    });

    barre.hidden = false;
    appliquer("");
  });
})();
