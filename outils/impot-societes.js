(function () {
  "use strict";
  var EA = window.EA, NBSP = " ";

  function centimes(x) { return Math.round(x * 100 + 1e-9) / 100; }
  function v(cle) { return EA.c(cle).valeur; }

  /* Calcul pur, exposé pour les tests : p = { benefice, mois (durée de l’exercice), ca (chiffre d’affaires HT ramené à 12 mois),
     capital (true si le capital est entièrement libéré et détenu pour 75 % au moins par des personnes physiques) }. */
  function calculer(p) {
    if (!(p.benefice >= 0)) { return { erreur: "Indiquez le bénéfice imposable (0 ou plus)." }; }
    if (!(p.mois >= 1 && p.mois <= 24) || p.mois !== Math.floor(p.mois)) { return { erreur: "Indiquez une durée d’exercice entière, de 1 à 24 mois." }; }
    if (!(p.ca >= 0)) { return { erreur: "Indiquez le chiffre d’affaires hors taxes." }; }
    var reduit = !!p.capital && p.ca <= v("is_ca_max_reduit");
    var plafond = centimes(v("is_plafond_reduit") * p.mois / 12);
    var base15 = reduit ? Math.min(p.benefice, plafond) : 0, base25 = p.benefice - base15;
    var is15 = centimes(base15 * v("is_taux_reduit") / 100), is25 = centimes(base25 * v("is_taux_normal") / 100);
    var is = centimes(is15 + is25);
    var r = { reduit: reduit, plafond: plafond, base15: base15, base25: base25, is15: is15, is25: is25, is: is };
    if (p.capital && p.ca <= v("is_csb_ca_exoneration")) { r.csb = 0; r.csbMotif = "exoneree"; }
    else if (p.mois !== 12) { r.csb = null; r.csbMotif = "duree"; }
    else { r.csb = centimes(Math.max(is - v("is_csb_abattement"), 0) * v("is_csb_taux") / 100); r.csbMotif = "calculee"; }
    r.tauxMoyen = p.benefice > 0 ? centimes(is / p.benefice * 10000) / 100 : 0;
    return r;
  }

  function rendre(r, p) {
    var zone = document.getElementById("resultat-contenu"), noeuds = [];
    if (r.erreur) {
      noeuds.push(EA.el("p", { "class": "alerte", role: "alert" }, r.erreur));
    } else {
      noeuds.push(EA.el("p", { "class": "grand" }, EA.euros(r.is)));
      noeuds.push(EA.el("p", null, "d’impôt sur les sociétés pour un bénéfice de " + EA.euros(p.benefice) + ", soit un taux moyen de " + EA.pct(r.tauxMoyen) + "."));
      var lignes = [];
      if (r.reduit) {
        lignes.push(EA.el("tr", null,
          EA.el("th", { scope: "row" }, EA.euros(r.base15) + " à " + EA.pct(v("is_taux_reduit")) + " (plafond de " + EA.euros(r.plafond) + " pour " + p.mois + " mois)"),
          EA.el("td", { "class": "nombre" }, EA.euros(r.is15))
        ));
      }
      lignes.push(EA.el("tr", null,
        EA.el("th", { scope: "row" }, EA.euros(r.base25) + " à " + EA.pct(v("is_taux_normal"))),
        EA.el("td", { "class": "nombre" }, EA.euros(r.is25))
      ));
      noeuds.push(EA.el("table", null, EA.el("caption", null, "Détail"), EA.el("tbody", null, lignes)));
      if (!r.reduit) {
        noeuds.push(EA.el("p", { "class": "alerte" }, "Taux réduit non appliqué" + NBSP + ": il suppose un chiffre d’affaires d’au plus " + EA.eurosEntiers(v("is_ca_max_reduit")) + " et un capital entièrement libéré, détenu pour 75" + NBSP + "% au moins par des personnes physiques."));
      }
      if (r.csbMotif === "exoneree") {
        noeuds.push(EA.el("p", null,
          "Contribution sociale sur l’IS" + NBSP + ": ",
          EA.el("strong", null, "non due"),
          " (chiffre d’affaires d’au plus " + EA.eurosEntiers(v("is_csb_ca_exoneration")) + " et capital détenu par des personnes physiques)."
        ));
      } else if (r.csbMotif === "duree") {
        noeuds.push(EA.el("p", null, "Contribution sociale sur l’IS" + NBSP + ": non calculée pour un exercice qui ne dure pas 12 mois."));
      } else {
        noeuds.push(EA.el("p", null,
          "Contribution sociale sur l’IS" + NBSP + ": ",
          EA.el("strong", null, EA.euros(r.csb)),
          " (" + EA.pct(v("is_csb_taux")) + " de l’IS au-delà de " + EA.eurosEntiers(v("is_csb_abattement")) + ")."
        ));
      }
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
      var p = { benefice: parseFloat(f.benefice.value), mois: parseInt(f.mois.value, 10), ca: parseFloat(f.ca.value), capital: f.capital.checked };
      rendre(calculer(p), p);
    });
  });
  window.EA_IS = { calculer: calculer };
})();
