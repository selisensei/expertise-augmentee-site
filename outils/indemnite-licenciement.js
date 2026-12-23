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
      return { droit: false, ancienneteEnvoi: ancMin, anciennete: anc, montant: 0, saisie: p };
    }
    var ref = salaireReference(p);
    var annees = anc / v("licenciement_mois_incomplets"), seuil = v("licenciement_seuil_annees");
    var avant = Math.min(annees, seuil), apres = Math.max(annees - seuil, 0);
    var part1 = ref.montant / v("licenciement_diviseur_10_ans") * avant;
    var part2 = ref.montant / v("licenciement_diviseur_au_dela") * apres;
    return { droit: true, ancienneteEnvoi: ancMin, anciennete: anc, reference: ref, anneesAvant: avant, anneesApres: apres, part1: part1, part2: part2, montant: part1 + part2, saisie: p };
  }

  function phraseReponse(r) {
    return r.droit
      ? "Indemnité légale\u202f: " + EA.euros(r.montant) + " pour " + dureeTexte(r.anciennete)
      : "Pas d’indemnité légale\u202f: " + dureeTexte(r.ancienneteEnvoi) + " d’ancienneté sur " + v("licenciement_anciennete_min_mois") + " requis";
  }

  function origines(r) {
    var p = r.saisie, min = v("licenciement_anciennete_min_mois"), an = v("licenciement_mois_incomplets");
    var liste = [{
      libelle: "Droit à l’indemnité",
      calcul: "Du " + EA.dateTexte(p.entree) + " au " + EA.dateTexte(p.envoi) + ", envoi de la lettre\u202f: " + r.ancienneteEnvoi + " mois complets, pour " + min + " mois exigés",
      cle: "licenciement_anciennete_min_mois"
    }];
    if (!r.droit) { return liste; }
    var ref = r.reference, base = EA.euros(ref.montant), q1 = v("licenciement_diviseur_10_ans"), q2 = v("licenciement_diviseur_au_dela");
    liste.push(
      { libelle: "Ancienneté retenue", calcul: "Du " + EA.dateTexte(p.entree) + " au " + EA.dateTexte(p.fin) + " inclus\u202f: " + r.anciennete + " mois complets, soit " + dureeTexte(r.anciennete), cle: "licenciement_mois_incomplets" },
      { libelle: "Moyenne des 12 derniers mois", calcul: EA.euros(ref.moyenne12) + ", montant saisi", cle: "licenciement_reference_12_mois" });
    if (ref.moyenne3 !== null) {
      liste.push({ libelle: "Moyenne des 3 derniers mois", calcul: "(" + p.mois.map(EA.euros).join(" + ") + ") ÷ " + p.mois.length +
        (p.prime ? " + " + EA.euros(p.prime) + " ÷ " + v("licenciement_reference_12_mois") : "") + " = " + EA.euros(ref.moyenne3), cle: "licenciement_reference_3_mois" });
    }
    liste.push({ libelle: "Jusqu’à " + v("licenciement_seuil_annees") + " ans", calcul: base + " × 1/" + q1 + " × " + Math.round(r.anneesAvant * an) + " mois ÷ " + an + " = " + EA.euros(r.part1), cle: "licenciement_diviseur_10_ans" });
    if (r.anneesApres > 0) {
      liste.push(
        { libelle: "Au-delà de " + v("licenciement_seuil_annees") + " ans", calcul: base + " × 1/" + q2 + " × " + Math.round(r.anneesApres * an) + " mois ÷ " + an + " = " + EA.euros(r.part2), cle: "licenciement_diviseur_au_dela" },
        { libelle: "Total", calcul: EA.euros(r.part1) + " + " + EA.euros(r.part2) + " = " + EA.euros(r.montant) });
    }
    return liste;
  }

  /* Même dossier, contrat prolongé d’un an : l’écart est calculé par le moteur. */
  function unAnDePlus(r) {
    var p = r.saisie, f = parties(p.fin);
    return calculer({ entree: p.entree, envoi: p.envoi, fin: (f.a + 1) + p.fin.slice(4), moyenne12: p.moyenne12, mois: p.mois, prime: p.prime });
  }

  /* Le client est ici l’employeur. */
  function lectureClient(r) {
    var convention = "Votre convention collective et le contrat de travail\u202f: s’ils prévoient une somme plus élevée, c’est elle qui est due.";
    if (!r.droit) {
      return {
        titre: "La loi ne prévoit pas d’indemnité à ce stade.",
        paragraphes: [
          "À l’envoi de la lettre, votre salarié a " + dureeTexte(r.ancienneteEnvoi) + " d’ancienneté.",
          "La loi en demande au moins " + EA.valeurTexte("licenciement_anciennete_min_mois") + ", sans interruption, à cette date. En dessous, l’indemnité légale n’est pas due."
        ],
        verifier: [convention, "La date d’entrée et la date d’envoi de la lettre\u202f: elles décident du droit à l’indemnité.",
          "Les autres sommes de fin de contrat, comme le préavis et les congés payés, qui ne sont pas comptées ici."],
        reserve: "Résultat indicatif d’après le Code du travail. Il ne remplace pas l’étude du dossier."
      };
    }
    var plus = unAnDePlus(r);
    return {
      titre: "Vous devez au moins " + EA.euros(r.montant) + " d’indemnité à votre salarié.",
      paragraphes: [
        "À la fin de son contrat, il aura " + dureeTexte(r.anciennete) + " d’ancienneté. Le salaire retenu est de " + EA.euros(r.reference.montant) + " brut par mois" +
          (r.reference.moyenne3 === null ? "." : "\u202f: c’est la moyenne la plus favorable pour lui."),
        "La loi prévoit " + EA.valeurTexte("licenciement_diviseur_10_ans") + " par année jusqu’à " + EA.valeurTexte("licenciement_seuil_annees") +
          ", puis " + EA.valeurTexte("licenciement_diviseur_au_dela") + " par année au-delà. Une année incomplète compte en proportion.",
        "Avec un an d’ancienneté de plus et le même salaire, l’indemnité serait de " + EA.euros(plus.montant) + "."
      ],
      verifier: [convention, "Le motif\u202f: en cas de faute grave ou lourde, cette indemnité n’est pas due.",
        "Les absences longues et les périodes à temps partiel, qui peuvent changer le calcul.",
        "Les autres sommes de fin de contrat, comme le préavis et les congés payés, qui ne sont pas comptées ici."],
      reserve: "Montant brut minimum d’après le Code du travail. Il ne remplace pas l’étude du dossier."
    };
  }

  /* Sans droit : l’ancienneté face au minimum. Avec droit : les deux tranches, ou ce que change une année de plus,
     puis les deux moyennes de salaire quand les trois derniers mois sont donnés. */
  function figures(r) {
    if (r.erreur) { return null; }
    if (!r.droit) {
      return { type: "jauge", titre: "L’ancienneté demandée n’est pas atteinte", nom: "À l’envoi de la lettre", valeur: Math.max(0, r.ancienneteEnvoi),
        seuils: [{ x: v("licenciement_anciennete_min_mois"), nom: "Ancienneté minimale" }], format: function (x) { return EA.nombre(x, 0) + "\u00a0mois"; } };
    }
    var seuil = v("licenciement_seuil_annees"), ref = r.reference, liste = [];
    if (r.anneesApres > 0) {
      liste.push({ type: "repartition", titre: "Ce que rapporte chaque tranche d’ancienneté", format: EA.euros,
        parts: [{ nom: "Jusqu’à " + seuil + " ans", valeur: r.part1 }, { nom: "Au-delà\u202f: " + dureeTexte(r.anciennete - seuil * v("licenciement_mois_incomplets")), valeur: r.part2 }] });
    } else {
      liste.push({ type: "barres", titre: "L’indemnité monte avec l’ancienneté", format: EA.euros,
        lignes: [{ nom: "Avec " + dureeTexte(r.anciennete), valeur: r.montant, cle: true }, { nom: "Avec un an de plus", valeur: unAnDePlus(r).montant }] });
    }
    if (ref.moyenne3 !== null) {
      liste.push({ type: "barres", titre: "Le salaire retenu est le plus favorable au salarié", format: EA.euros, lignes: [
        { nom: "Moyenne sur 12 mois" + (ref.retenue === "12" ? " (retenue)" : ""), valeur: ref.moyenne12, cle: ref.retenue === "12" },
        { nom: "Moyenne sur 3 mois" + (ref.retenue === "3" ? " (retenue)" : ""), valeur: ref.moyenne3, cle: ref.retenue === "3" }] });
    }
    return liste;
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
    var zone = document.getElementById("resultat-contenu"), noeuds = [];
    if (r.erreur) {
      noeuds.push(EA.el("p", { "class": "alerte", role: "alert" }, r.erreur));
    } else if (!r.droit) {
      noeuds.push(EA.el("p", { "class": "grand" }, phraseReponse(r)));
      noeuds.push(EA.el("p", { "class": "alerte" }, "Ancienneté à l’envoi de la lettre" + NNBSP + ": " + dureeTexte(r.ancienneteEnvoi) + ". L’indemnité légale suppose au moins " + EA.valeurTexte("licenciement_anciennete_min_mois") + " d’ancienneté ininterrompue" + NNBSP + ": elle n’est pas due, sauf disposition plus favorable de la convention collective ou du contrat."));
    } else {
      var ref = r.reference;
      noeuds.push(EA.el("p", { "class": "grand" }, phraseReponse(r)));
      var lignes = [
        EA.el("tr", null, EA.el("th", { scope: "row" }, "Moyenne des 12 derniers mois"), EA.el("td", { "class": "nombre" }, EA.euros(ref.moyenne12))),
        EA.el("tr", null, EA.el("th", { scope: "row" }, "Moyenne des 3 derniers mois, prime au prorata"), EA.el("td", { "class": "nombre" }, ref.moyenne3 === null ? "non renseignée" : EA.euros(ref.moyenne3))),
        EA.el("tr", null, EA.el("th", { scope: "row" }, "Salaire de référence retenu (le plus favorable)"), EA.el("td", { "class": "nombre" }, EA.el("strong", null, EA.euros(ref.montant)))),
        EA.el("tr", null, EA.el("th", { scope: "row" }, EA.nombre(r.anneesAvant, 2) + " année(s) × 1/4 de mois"), EA.el("td", { "class": "nombre" }, EA.euros(r.part1)))
      ];
      if (r.anneesApres > 0) {
        lignes.push(EA.el("tr", null, EA.el("th", { scope: "row" }, EA.nombre(r.anneesApres, 2) + " année(s) au-delà de 10 ans × 1/3 de mois"), EA.el("td", { "class": "nombre" }, EA.euros(r.part2))));
      }
      noeuds.push(EA.el("table", null, EA.el("caption", null, "Détail du calcul"), EA.el("tbody", null, lignes)));
      noeuds.push(EA.el("p", { "class": "aide" }, "Montant brut. Vérifiez votre convention collective" + NNBSP + ": elle peut prévoir une indemnité plus élevée, qui s’applique alors."));
    }
    EA.remplacer(zone, noeuds);
    if (!r.erreur && window.EA_LECTURE && window.EA_LECTURE.presenter) {
      window.EA_LECTURE.presenter(zone, { figure: figures(r), origines: origines(r), client: lectureClient(r) });
    }
    var res = document.getElementById("resultat");
    res.hidden = false;
    res.focus();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.getElementById("formulaire").addEventListener("submit", function (e) {
      e.preventDefault();
      var p = lireParametres();
      if (p.mois && p.mois.some(isNaN)) { rendre({ erreur: "Renseignez les trois derniers salaires mensuels, ou laissez-les tous vides." }); return; }
      if (p.entree && p.envoi && p.envoi < p.entree) { rendre({ erreur: "La lettre de licenciement ne peut pas précéder l’entrée dans l’entreprise." }); return; }
      rendre(calculer(p));
    });
  });
  window.EA_LICENCIEMENT = { calculer: calculer, moisComplets: moisComplets, salaireReference: salaireReference, origines: origines, lectureClient: lectureClient, phraseReponse: phraseReponse, figures: figures };
})();
