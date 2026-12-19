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
    var zone = document.getElementById("resultat-contenu"), noeuds = [];
    if (r.erreur) {
      noeuds.push(EA.el("p", { "class": "alerte", role: "alert" }, r.erreur));
    } else {
      noeuds.push(EA.el("p", { "class": "grand" }, EA.euros(p.sens === "ttc" ? r.ht : r.ttc)));
      noeuds.push(EA.el("p", null, (p.sens === "ttc" ? "hors taxes" : "toutes taxes comprises") + ", au taux de " + EA.pct(r.taux) + "."));
      noeuds.push(EA.el("table", null,
        EA.el("caption", null, "Détail"),
        EA.el("tbody", null,
          EA.el("tr", null, EA.el("th", { scope: "row" }, "Montant hors taxes"), EA.el("td", { "class": "nombre" }, EA.euros(r.ht))),
          EA.el("tr", null, EA.el("th", { scope: "row" }, "TVA à " + EA.pct(r.taux)), EA.el("td", { "class": "nombre" }, EA.euros(r.tva))),
          EA.el("tr", null, EA.el("th", { scope: "row" }, "Montant toutes taxes comprises"), EA.el("td", { "class": "nombre" }, EA.euros(r.ttc)))
        )
      ));
      noeuds.push(EA.el("p", { "class": "aide" }, "Arrondi au centime. Sur une facture, la TVA se calcule en principe sur le total hors taxes de chaque taux" + NBSP + ": ligne par ligne, les arrondis peuvent différer de quelques centimes."));
    }
    EA.remplacer(zone, noeuds);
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
