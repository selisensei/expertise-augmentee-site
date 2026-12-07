(function () {
  "use strict";
  var EA = window.EA, NBSP = " ", NNBSP = " ";

  function v(cle) { return EA.c(cle).valeur; }
  function parties(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
    return m ? { a: +m[1], m: +m[2], j: +m[3] } : null;
  }
  /* Mois complets entre une date de début et une date de fin incluse : 01/01/2020 au 30/06/2023 = 3 ans et 6 mois. */
  function moisComplets(debut, fin) {
    var d = parties(debut), f = parties(fin);
    if (!d || !f) { return NaN; }
    var lendemain = new Date(Date.UTC(f.a, f.m - 1, f.j + 1));
    var a = lendemain.getUTCFullYear(), m = lendemain.getUTCMonth() + 1, j = lendemain.getUTCDate();
    return (a - d.a) * 12 + (m - d.m) - (j < d.j ? 1 : 0);
  }
  function dureeTexte(mois) {
    var a = Math.floor(mois / 12), m = mois % 12, t = [];
    if (a) { t.push(a + " an" + (a > 1 ? "s" : "")); }
    if (m || !a) { t.push(m + " mois"); }
    return t.join(" et ");
  }

  /* Salaire de référence : le plus favorable de la moyenne sur 12 mois et de la moyenne des 3 derniers mois (prime annuelle au 1/12e). */
  function salaireReference(p) {
    var moyenne3 = null;
    if (p.mois && p.mois.length === v("licenciement_reference_3_mois")) {
      var somme = p.mois.reduce(function (s, x) { return s + x; }, 0);
      moyenne3 = somme / p.mois.length + (p.prime || 0) / v("licenciement_reference_12_mois");
    }
    var retenue = moyenne3 !== null && moyenne3 > p.moyenne12 ? "3" : "12";
    return { moyenne12: p.moyenne12, moyenne3: moyenne3, retenue: retenue, montant: retenue === "3" ? moyenne3 : p.moyenne12 };
  }

  /* Calcul pur, exposé pour les tests : p = { entree, envoi, fin, moyenne12, mois: [m1, m2, m3] ou null, prime }. */
  function calculer(p) {
    var ancMin = moisComplets(p.entree, p.envoi), anc = moisComplets(p.entree, p.fin);
    if (isNaN(ancMin) || isNaN(anc)) { return { erreur: "Indiquez les trois dates." }; }
    if (anc < ancMin) { return { erreur: "La fin du contrat ne peut pas précéder l’envoi de la lettre." }; }
    if (!(p.moyenne12 > 0)) { return { erreur: "Indiquez la moyenne mensuelle des 12 derniers mois." }; }
    if (ancMin < v("licenciement_anciennete_min_mois")) {
      return { droit: false, ancienneteEnvoi: ancMin, anciennete: anc, montant: 0 };
    }
    var ref = salaireReference(p);
    var annees = anc / v("licenciement_mois_incomplets"), seuil = v("licenciement_seuil_annees");
    var avant = Math.min(annees, seuil), apres = Math.max(annees - seuil, 0);
    var part1 = ref.montant / v("licenciement_diviseur_10_ans") * avant;
    var part2 = ref.montant / v("licenciement_diviseur_au_dela") * apres;
    return { droit: true, ancienneteEnvoi: ancMin, anciennete: anc, reference: ref, anneesAvant: avant, anneesApres: apres, part1: part1, part2: part2, montant: part1 + part2 };
  }

  function lireNombre(id) { var x = document.getElementById(id).value.replace(",", "."); return x === "" ? NaN : Number(x); }
  function lireParametres() {
    var mois = ["mois1", "mois2", "mois3"].map(lireNombre);
    var vides = mois.every(isNaN);
    return {
      entree: document.getElementById("entree").value,
      envoi: document.getElementById("envoi").value,
      fin: document.getElementById("fin").value,
      moyenne12: lireNombre("moyenne12"),
      mois: vides ? null : mois,
      prime: lireNombre("prime") || 0
    };
  }

  function rendre(r) {
    var zone = document.getElementById("resultat-contenu"), h = "";
    if (r.erreur) { h = "<p class=\"alerte\" role=\"alert\">" + r.erreur + "</p>"; }
    else if (!r.droit) {
      h = "<p class=\"alerte\">Ancienneté à l’envoi de la lettre" + NNBSP + ": " + dureeTexte(r.ancienneteEnvoi) + ". L’indemnité légale suppose au moins " + EA.valeurTexte("licenciement_anciennete_min_mois") + " d’ancienneté ininterrompue" + NNBSP + ": elle n’est pas due, sauf disposition plus favorable de la convention collective ou du contrat.</p>";
    } else {
      var ref = r.reference;
      h += "<p class=\"grand\">" + EA.euros(r.montant) + "</p>";
      h += "<p>Indemnité légale minimale pour " + dureeTexte(r.anciennete) + " d’ancienneté à la fin du contrat.</p>";
      h += "<table><caption>Détail du calcul</caption><tbody>";
      h += "<tr><th scope=\"row\">Moyenne des 12 derniers mois</th><td class=\"nombre\">" + EA.euros(ref.moyenne12) + "</td></tr>";
      h += "<tr><th scope=\"row\">Moyenne des 3 derniers mois, prime au prorata</th><td class=\"nombre\">" + (ref.moyenne3 === null ? "non renseignée" : EA.euros(ref.moyenne3)) + "</td></tr>";
      h += "<tr><th scope=\"row\">Salaire de référence retenu (le plus favorable)</th><td class=\"nombre\"><strong>" + EA.euros(ref.montant) + "</strong></td></tr>";
      h += "<tr><th scope=\"row\">" + EA.nombre(r.anneesAvant, 2) + " année(s) × 1/4 de mois</th><td class=\"nombre\">" + EA.euros(r.part1) + "</td></tr>";
      if (r.anneesApres > 0) { h += "<tr><th scope=\"row\">" + EA.nombre(r.anneesApres, 2) + " année(s) au-delà de 10 ans × 1/3 de mois</th><td class=\"nombre\">" + EA.euros(r.part2) + "</td></tr>"; }
      h += "</tbody></table>";
      h += "<p class=\"aide\">Montant brut. Vérifiez votre convention collective" + NNBSP + ": elle peut prévoir une indemnité plus élevée, qui s’applique alors.</p>";
    }
    zone.innerHTML = h;
    var res = document.getElementById("resultat");
    res.hidden = false;
    res.focus();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.getElementById("formulaire").addEventListener("submit", function (e) {
      e.preventDefault();
      var p = lireParametres();
      if (p.mois && p.mois.some(isNaN)) { rendre({ erreur: "Renseignez les trois derniers salaires mensuels, ou laissez-les tous vides." }); return; }
      rendre(calculer(p));
    });
  });
  window.EA_LICENCIEMENT = { calculer: calculer, moisComplets: moisComplets, salaireReference: salaireReference };
})();
