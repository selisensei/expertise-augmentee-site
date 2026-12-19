(function () {
  "use strict";
  var EA = window.EA, NBSP = " ", NNBSP = " ";
  /* Type de véhicule : clé du barème dans donnees.json et libellé. */
  var BAREMES = {
    voiture: { cle: "ik_bareme_voitures", titre: "Voitures" },
    moto: { cle: "ik_bareme_motos", titre: "Motos et scooters de plus de 50 cm³" },
    cyclo: { cle: "ik_bareme_cyclomoteurs", titre: "Cyclomoteurs (50 cm³ ou moins)" }
  };

  function bareme(type) { return EA.c(BAREMES[type].cle).valeur; }
  function km(x) { return EA.nombre(x, 0) + NBSP + "km"; }
  function coef(x) { return EA.nombre(x, 3); }
  function libelleTranche(seuils, i) {
    if (i === 0) { return "Jusqu’à " + km(seuils[0]); }
    if (i === 1) { return "De " + km(seuils[0] + 1) + " à " + km(seuils[1]); }
    return "Au-delà de " + km(seuils[1]);
  }
  function formule(t) {
    return "d × " + coef(t[0]) + (t[1] ? " + " + EA.nombre(t[1], 0) + NBSP + "€" : "");
  }
  /* Tranche de distance : 0 jusqu’au premier seuil inclus, 1 jusqu’au second inclus, 2 au-delà. */
  function tranche(seuils, d) { return d <= seuils[0] ? 0 : (d <= seuils[1] ? 1 : 2); }

  /* Calcul pur, exposé pour les tests : p = { type, ligne (index), distance, electrique }. */
  function calculer(p) {
    if (!BAREMES[p.type]) { return { erreur: "Choisissez un type de véhicule." }; }
    var b = bareme(p.type), ligne = b.lignes[p.ligne];
    if (!ligne) { return { erreur: "Choisissez la puissance du véhicule." }; }
    if (!(p.distance > 0)) { return { erreur: "Indiquez une distance positive." }; }
    var i = tranche(b.seuils, p.distance), t = ligne.tranches[i];
    var base = p.distance * t[0] + t[1];
    var majoration = p.electrique ? base * EA.c("ik_majoration_electrique").valeur / 100 : 0;
    return { tranche: i, coefficient: t[0], fixe: t[1], libelle: ligne.libelle, seuils: b.seuils, base: base, majoration: majoration, total: base + majoration };
  }

  function afficherBaremes() {
    var noeuds = Object.keys(BAREMES).map(function (type) {
      var b = bareme(type);
      return EA.el("div", { "class": "table-defilante", role: "region", tabindex: "0", "aria-label": "Barème " + BAREMES[type].titre },
        EA.el("table", null,
          EA.el("caption", null, BAREMES[type].titre + " (d" + NBSP + "= distance annuelle en km)"),
          EA.el("thead", null, EA.el("tr", null,
            EA.el("th", { scope: "col" }, "Puissance"),
            [0, 1, 2].map(function (i) { return EA.el("th", { scope: "col", "class": "nombre" }, libelleTranche(b.seuils, i)); })
          )),
          EA.el("tbody", null, b.lignes.map(function (l) {
            return EA.el("tr", null,
              EA.el("th", { scope: "row" }, l.libelle),
              l.tranches.map(function (t) { return EA.el("td", { "class": "nombre" }, formule(t)); })
            );
          }))
        )
      );
    });
    EA.remplacer(document.getElementById("tables-baremes"), noeuds);
  }

  function remplirPuissances() {
    var type = document.getElementById("type").value, b = bareme(type), sel = document.getElementById("puissance");
    EA.remplacer(sel, b.lignes.map(function (l, i) { return EA.el("option", { value: String(i) }, l.libelle); }));
    if (type === "voiture") { sel.value = "2"; }
    document.getElementById("bloc-puissance").hidden = b.lignes.length < 2;
  }

  function rendre(r, p) {
    var zone = document.getElementById("resultat-contenu"), noeuds = [];
    if (r.erreur) {
      noeuds.push(EA.el("p", { "class": "alerte", role: "alert" }, r.erreur));
    } else {
      noeuds.push(EA.el("p", { "class": "grand" }, EA.euros(r.total)));
      noeuds.push(EA.el("p", null, r.libelle + ", " + km(p.distance) + NNBSP + ": tranche «" + NNBSP + libelleTranche(r.seuils, r.tranche).toLowerCase() + NNBSP + "», formule " + formule([r.coefficient, r.fixe]) + "."));
      noeuds.push(EA.el("p", null, "Calcul" + NBSP + ": " + EA.nombre(p.distance, 0) + " × " + coef(r.coefficient) + (r.fixe ? " + " + EA.nombre(r.fixe, 0) : "") + " = " + EA.euros(r.base) + "."));
      if (p.electrique) {
        noeuds.push(EA.el("p", null, "Majoration véhicule électrique de " + EA.valeurTexte("ik_majoration_electrique") + NNBSP + ": + " + EA.euros(r.majoration) + "."));
      }
      noeuds.push(EA.el("p", { "class": "aide" }, "Barème des revenus de 2025 (déclaration de 2026). Vérifiez le barème de l’année concernée avant de déclarer."));
    }
    EA.remplacer(zone, noeuds);
    var res = document.getElementById("resultat");
    res.hidden = false;
    res.focus();
  }

  function lireParametres() {
    var v = document.getElementById("distance").value.replace(",", ".");
    return {
      type: document.getElementById("type").value,
      ligne: Number(document.getElementById("puissance").value || 0),
      distance: v === "" ? NaN : Number(v),
      electrique: document.getElementById("electrique").checked
    };
  }

  document.addEventListener("DOMContentLoaded", function () {
    afficherBaremes();
    remplirPuissances();
    document.getElementById("type").addEventListener("change", remplirPuissances);
    document.getElementById("formulaire").addEventListener("submit", function (e) {
      e.preventDefault();
      var p = lireParametres();
      rendre(calculer(p), p);
    });
  });
  window.EA_IK = { calculer: calculer, tranche: tranche };
})();
