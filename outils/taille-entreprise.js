(function () {
  "use strict";
  var EA = window.EA, NBSP = " ";
  var CATEGORIES = [
    ["micro", "micro-entreprise"], ["petite", "petite entreprise"], ["moyenne", "moyenne entreprise"]
  ];

  function v(cle) { return EA.c(cle).valeur; }
  /* Nombre de seuils dépassés parmi les trois. */
  function depasses(p, bilan, ca, salaries) {
    return (p.bilan > bilan ? 1 : 0) + (p.ca > ca ? 1 : 0) + (p.salaries > salaries ? 1 : 0);
  }

  /* Calcul pur, exposé pour les tests : p = { bilan, ca, salaries }.
     Une société relève d’une catégorie si elle ne dépasse pas deux des trois seuils (article D230-1 du Code de commerce). */
  function calculer(p) {
    if (!(p.bilan >= 0) || !(p.ca >= 0) || !(p.salaries >= 0)) { return { erreur: "Indiquez le total du bilan, le chiffre d’affaires et l’effectif (0 ou plus)." }; }
    var categorie = "grande", libelle = "grande entreprise";
    for (var i = 0; i < CATEGORIES.length; i += 1) {
      var k = CATEGORIES[i][0];
      if (depasses(p, v("taille_" + k + "_bilan"), v("taille_" + k + "_ca"), v("taille_" + k + "_salaries")) < 2) {
        categorie = k; libelle = CATEGORIES[i][1]; break;
      }
    }
    var cac = depasses(p, v("cac_seuil_bilan"), v("cac_seuil_ca"), v("cac_seuil_salaries")) >= 2;
    return { categorie: categorie, libelle: libelle, cac: cac };
  }

  function rendre(r) {
    var zone = document.getElementById("resultat-contenu"), h = "";
    if (r.erreur) { h = "<p class=\"alerte\" role=\"alert\">" + r.erreur + "</p>"; }
    else {
      h += "<p>Sur ces chiffres, votre société est une" + NBSP + ":</p>";
      h += "<p class=\"grand\">" + r.libelle.charAt(0).toUpperCase() + r.libelle.slice(1) + "</p>";
      h += r.cac
        ? "<p class=\"alerte\">Commissaire aux comptes" + NBSP + ": <strong>obligatoire</strong> pour une SA, une SAS, une SARL ou une SNC, puisque deux des trois seuils sont dépassés.</p>"
        : "<p>Commissaire aux comptes" + NBSP + ": <strong>pas obligatoire</strong> au titre des seuils (moins de deux seuils dépassés). Les statuts, un groupe ou une demande d’associés peuvent l’imposer.</p>";
      h += "<p class=\"aide\">Une catégorie ne change que si les seuils sont franchis à la clôture de deux exercices consécutifs. Vérifiez vos deux derniers bilans.</p>";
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
      rendre(calculer({ bilan: parseFloat(f.bilan.value), ca: parseFloat(f.ca.value), salaries: parseFloat(f.salaries.value) }));
    });
  });
  window.EA_TAILLE = { calculer: calculer };
})();
