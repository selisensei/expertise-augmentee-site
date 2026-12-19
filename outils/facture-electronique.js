(function () {
  "use strict";
  var EA = window.EA, NBSP = " ", NNBSP = " ";
  var JOUR = 86400000;
  var OBLIGATIONS = {
    ge: [["Recevoir des factures électroniques", "fe_reception_toutes"], ["Émettre des factures électroniques", "fe_emission_ge_eti"], ["Transmettre les données (e-reporting)", "fe_ereporting_ge_eti"]],
    pme: [["Recevoir des factures électroniques", "fe_reception_toutes"], ["Émettre des factures électroniques", "fe_emission_pme_micro"], ["Transmettre les données (e-reporting)", "fe_ereporting_pme_micro"]]
  };

  function jourUTC(d) { return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()); }
  function ecart(iso, aujourdhui) {
    var p = iso.split("-");
    return Math.round((Date.UTC(+p[0], +p[1] - 1, +p[2]) - jourUTC(aujourdhui)) / JOUR);
  }
  function echeances(categorie, aujourdhui) {
    return OBLIGATIONS[categorie].map(function (o) {
      var iso = EA.c(o[1]).valeur;
      return { libelle: o[0], cle: o[1], date: iso, jours: ecart(iso, aujourdhui) };
    });
  }
  function pluriel(n) { return n + NBSP + "jour" + (n > 1 ? "s" : ""); }

  function rendre() {
    var categorie = document.querySelector("input[name=categorie]:checked").value;
    var liste = echeances(categorie, new Date());
    var aVenir = liste.filter(function (e) { return e.jours > 0; }).sort(function (a, b) { return a.jours - b.jours; });
    var noeuds = [];
    if (aVenir.length) {
      noeuds.push(EA.el("p", null, "Prochaine échéance" + NBSP + ": " + aVenir[0].libelle.toLowerCase() + ", le " + EA.dateTexte(aVenir[0].date) + "."));
      noeuds.push(EA.el("p", { "class": "compteur" }, "J-" + aVenir[0].jours));
    } else {
      noeuds.push(EA.el("p", { "class": "compteur" }, "En vigueur"));
      noeuds.push(EA.el("p", null, "Toutes vos obligations s’appliquent déjà."));
    }
    noeuds.push(EA.el("ul", null, liste.map(function (e) {
      var etat = e.jours > 0 ? "dans " + pluriel(e.jours) : (e.jours === 0 ? "aujourd’hui" : "en vigueur depuis " + pluriel(-e.jours));
      return EA.el("li", null, EA.el("strong", null, e.libelle), NBSP + ": " + EA.dateTexte(e.date) + ", " + etat + ".");
    })));
    noeuds.push(EA.el("p", { "class": "aide" }, "Calculé à la date de votre appareil (" + EA.dateTexte(new Date()) + ")."));
    EA.remplacer(document.getElementById("resultat-contenu"), noeuds);
  }

  document.addEventListener("DOMContentLoaded", function () {
    Array.prototype.forEach.call(document.querySelectorAll("input[name=categorie]"), function (el) { el.addEventListener("change", rendre); });
    rendre();
  });
  window.EA_FACTURE = { echeances: echeances };
})();
