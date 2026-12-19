(function () {
  "use strict";
  var EA = window.EA, NBSP = " ";
  var TAUX = { normal: "tva_taux_normal", intermediaire: "tva_taux_intermediaire", reduit: "tva_taux_reduit", particulier: "tva_taux_particulier" };

  function centimes(x) { return Math.round(x * 100 + 1e-9) / 100; }

  /* Calcul pur, exposé pour les tests : p = { montant, sens ("ht" ou "ttc"), taux (clé de TAUX) }. */
  function calculer(p) {
    if (!(p.montant > 0)) { return { erreur: "Indiquez un montant positif." }; }
    var cle = TAUX[p.taux];
    if (!cle) { return { erreur: "Choisissez un taux." }; }
    var t = EA.c(cle).valeur, ht, tva, ttc;
    if (p.sens === "ttc") {
      ttc = centimes(p.montant);
      ht = centimes(ttc / (1 + t / 100));
      tva = centimes(ttc - ht);
    } else {
      ht = centimes(p.montant);
      tva = centimes(ht * t / 100);
      ttc = centimes(ht + tva);
    }
    return { taux: t, ht: ht, tva: tva, ttc: ttc };
  }

  function rendre(r, p) {
    var zone = document.getElementById("resultat-contenu"), h = "";
    if (r.erreur) { h = "<p class=\"alerte\" role=\"alert\">" + r.erreur + "</p>"; }
    else {
      h += "<p class=\"grand\">" + EA.euros(p.sens === "ttc" ? r.ht : r.ttc) + "</p>";
      h += "<p>" + (p.sens === "ttc" ? "hors taxes" : "toutes taxes comprises") + ", au taux de " + EA.pct(r.taux) + ".</p>";
      h += "<table><caption>Détail</caption><tbody>";
      h += "<tr><th scope=\"row\">Montant hors taxes</th><td class=\"nombre\">" + EA.euros(r.ht) + "</td></tr>";
      h += "<tr><th scope=\"row\">TVA à " + EA.pct(r.taux) + "</th><td class=\"nombre\">" + EA.euros(r.tva) + "</td></tr>";
      h += "<tr><th scope=\"row\">Montant toutes taxes comprises</th><td class=\"nombre\">" + EA.euros(r.ttc) + "</td></tr>";
      h += "</tbody></table>";
      h += "<p class=\"aide\">Arrondi au centime. Sur une facture, la TVA se calcule en principe sur le total hors taxes de chaque taux" + NBSP + ": ligne par ligne, les arrondis peuvent différer de quelques centimes.</p>";
    }
    zone.innerHTML = h;
    var res = document.getElementById("resultat");
    res.hidden = false;
    res.focus();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.getElementById("formulaire").addEventListener("submit", function (e) {
      e.preventDefault();
      var f = e.target;
      var p = { montant: parseFloat(f.montant.value), sens: f.sens.value, taux: f.taux.value };
      rendre(calculer(p), p);
    });
  });
  window.EA_TVA = { calculer: calculer };
})();
