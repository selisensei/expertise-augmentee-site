/* « 2027 : avant et après » (23/12/2026) : trois boutons de date, puis le récit daté. Toutes les valeurs viennent de la
   page, écrite depuis le registre : ici, rien n'est calculé. DOM pur, aucune requête, rien d'enregistré. */
(function () {
  "use strict";
  var FIN = "\u202f";

  /* Ce qu'une tuile montre à la date choisie. etape : 0 fin 2026, 1 janvier, 2 septembre, 3 plus tard. */
  function minuscule(t) { return t.charAt(0).toLowerCase() + t.slice(1); }
  function face(tuile, etat) {
    var change = tuile.etape <= etat;
    return {
      change: change,
      grand: change ? tuile.apres : tuile.avant,
      quand: change ? tuile.quand : tuile.jusque,
      petit: change ? "Avant" + FIN + ": " + minuscule(tuile.avant) : "Le " + tuile.le + FIN + ": " + minuscule(tuile.apres)
    };
  }

  var api = { face: face };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; }
  if (typeof document === "undefined") { return; }

  function tous(racine, choix) { return Array.prototype.slice.call(racine.querySelectorAll(choix)); }

  function bascule(section) {
    var dates = section.querySelector(".b27-dates"), annonce = section.querySelector("[data-b27-annonce]");
    var phrases = tous(section, ".b27-phrases li"), boutons = tous(section, ".b27-date"), dire;
    var tuiles = tous(section, ".b27-tuile").map(function (n) {
      return { noeud: n, grand: n.querySelector(".b27-grand"), petit: n.querySelector(".b27-petit"), date: n.querySelector(".b27-quand"),
        quand: n.querySelector(".b27-quand").textContent, jusque: n.getAttribute("data-jusque"),
        etape: Number(n.getAttribute("data-etape")), avant: n.getAttribute("data-avant"), apres: n.getAttribute("data-apres"), le: n.getAttribute("data-le") };
    });
    function montrer(etat, geste) {
      section.setAttribute("data-etat", String(etat));
      boutons.forEach(function (b) { b.setAttribute("aria-pressed", String(Number(b.getAttribute("data-etat")) === etat)); });
      phrases.forEach(function (p) { p.hidden = Number(p.getAttribute("data-etat")) !== etat; });
      tuiles.forEach(function (t) {
        var f = face(t, etat), bouge = geste && t.grand.textContent !== f.grand;
        t.noeud.classList.toggle("est-avant", !f.change);
        t.petit.textContent = f.petit;
        t.date.textContent = f.quand;
        t.grand.textContent = f.grand;
        t.grand.classList.remove("b27-glisse");
        if (bouge) { void t.grand.offsetWidth; t.grand.classList.add("b27-glisse"); }
      });
      if (!geste) { return; }
      window.clearTimeout(dire);
      dire = window.setTimeout(function () {
        annonce.textContent = phrases.filter(function (p) { return !p.hidden; }).map(function (p) { return p.textContent; }).join(" ");
      }, 700);
    }
    boutons.forEach(function (b) { b.addEventListener("click", function () { montrer(Number(b.getAttribute("data-etat")), true); }); });
    dates.hidden = false;
    section.classList.add("est-reglable");
    montrer(Number(section.getAttribute("data-etat")), false);
  }

  /* Le schéma suit l'étape lue. Sans cette aide, il reste entier et lisible. */
  function recit(bloc) {
    if (!("IntersectionObserver" in window)) { return; }
    var pas = tous(bloc, ".b27-pas"), reperes = tous(bloc, ".b27-schema [data-pas]");
    function marquer(n) {
      bloc.classList.add("est-suivi");
      reperes.concat(pas).forEach(function (r) { r.classList.toggle("est-lu", r.getAttribute("data-pas") === n); });
    }
    var vue = new IntersectionObserver(function (entrees) {
      entrees.forEach(function (e) { if (e.isIntersecting) { marquer(e.target.getAttribute("data-pas")); } });
    }, { rootMargin: "-25% 0px -65% 0px" });
    pas.forEach(function (p) { vue.observe(p); });
  }

  /* Un lien vers une ligne du registre ouvre le volet qui la contient. */
  function ouvrirCible() {
    var id = window.location.hash.slice(1), cible = id && document.getElementById(id), volet, ferme = false;
    if (!cible) { return; }
    for (volet = cible.closest("details"); volet; volet = volet.parentNode.closest("details")) {
      if (!volet.open) { volet.open = true; ferme = true; }
    }
    if (ferme) { cible.scrollIntoView(); }
  }

  function demarrer() {
    tous(document, "[data-bascule-2027]").forEach(bascule);
    tous(document, "[data-recit-2027]").forEach(recit);
    if (document.querySelector(".registre-complet")) {
      window.addEventListener("hashchange", ouvrirCible);
      /* Même lien suivi deux fois : l'adresse ne change pas, le volet refermé doit pourtant se rouvrir. */
      document.addEventListener("click", function (e) {
        var lien = e.target.closest && e.target.closest('a[href^="#"]');
        if (lien && lien.getAttribute("href") === window.location.hash) { window.setTimeout(ouvrirCible, 0); }
      });
      ouvrirCible();
    }
  }
  if (document.readyState === "loading") { document.addEventListener("DOMContentLoaded", demarrer); } else { demarrer(); }
}());
