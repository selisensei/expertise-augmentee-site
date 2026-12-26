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

  /* Calcul pur, exposé pour les tests : p = { entree, envoi, fin, moyenne12, mois: [m1, m2, m3] ou null, prime }.
     Facultatifs : p.moisRetires (absences retirées de l’ancienneté payée) et p.convention (montant prévu par la convention).
     r.montant reste l’indemnité légale ; r.aVerser est la plus élevée des deux sommes. */
  function calculer(p) {
    var ancMin = moisComplets(p.entree, p.envoi), anc = moisComplets(p.entree, p.fin);
    if (isNaN(ancMin) || isNaN(anc)) { return { erreur: "Indiquez les trois dates." }; }
    var retires = p.moisRetires || 0, convention = p.convention || 0;
    if (!(retires >= 0) || retires !== Math.floor(retires)) { return { erreur: "Indiquez un nombre entier de mois à retirer." }; }
    if (!(convention >= 0)) { return { erreur: "Indiquez un montant conventionnel positif ou nul." }; }
    if (anc < ancMin) { return { erreur: "La fin du contrat ne peut pas précéder l’envoi de la lettre." }; }
    if (!(p.moyenne12 > 0)) { return { erreur: "Indiquez la moyenne mensuelle des 12 derniers mois." }; }
    if (ancMin < v("licenciement_anciennete_min_mois")) {
      return { droit: false, ancienneteEnvoi: ancMin, anciennete: anc, montant: 0, aVerser: convention, parConvention: convention > 0, moisRetires: retires, saisie: p };
    }
    if (retires >= anc) { return { erreur: "Les mois à retirer dépassent l’ancienneté du salarié." }; }
    anc -= retires;
    var ref = salaireReference(p);
    var annees = anc / v("licenciement_mois_incomplets"), seuil = v("licenciement_seuil_annees");
    var avant = Math.min(annees, seuil), apres = Math.max(annees - seuil, 0);
    var part1 = ref.montant / v("licenciement_diviseur_10_ans") * avant;
    var part2 = ref.montant / v("licenciement_diviseur_au_dela") * apres;
    return { droit: true, ancienneteEnvoi: ancMin, anciennete: anc, reference: ref, anneesAvant: avant, anneesApres: apres, part1: part1, part2: part2, montant: part1 + part2,
      aVerser: Math.max(part1 + part2, convention), parConvention: convention > part1 + part2 + 0.005, moisRetires: retires, saisie: p };
  }

  /* Sans les mois retirés, le minimum d’ancienneté n’est plus atteint : le droit lui-même est à vérifier. */
  function droitIncertain(r) { return r.droit && r.moisRetires > 0 && r.ancienneteEnvoi - r.moisRetires < v("licenciement_anciennete_min_mois"); }

  function texteDroitIncertain() { return "Le droit à l’indemnité\u202f: une fois ces mois retirés, l’ancienneté à l’envoi de la lettre est sous les " + EA.valeurTexte("licenciement_anciennete_min_mois") + " exigés."; }

  function phraseReponse(r) {
    if (r.parConvention) { return "À verser\u202f: " + EA.euros(r.aVerser) + ", d’après votre convention"; }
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
    var conv = p.convention ? { libelle: "Indemnité de la convention collective", calcul: EA.euros(p.convention) + (r.droit ? (r.parConvention ? ", plus que la loi\u202f: elle s’applique" : ", pas plus que la loi\u202f: la loi s’applique") : ""), hypothese: "Hypothèse\u202f: montant que vous avez saisi" } : null;
    if (!r.droit) { return conv ? liste.concat(conv) : liste; }
    var ref = r.reference, base = EA.euros(ref.montant), q1 = v("licenciement_diviseur_10_ans"), q2 = v("licenciement_diviseur_au_dela");
    liste.push(
      { libelle: "Ancienneté retenue", calcul: "Du " + EA.dateTexte(p.entree) + " au " + EA.dateTexte(p.fin) + " inclus" + (r.moisRetires ? ", moins " + r.moisRetires + " mois d’absence saisis" : "") + "\u202f: " + r.anciennete + " mois complets, soit " + dureeTexte(r.anciennete), cle: "licenciement_mois_incomplets" },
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
    if (r.moisRetires) { liste.push({ libelle: "Mois retirés de l’ancienneté", calcul: r.moisRetires + " mois", hypothese: "Hypothèse\u202f: choix saisi. Le minimum de " + min + " mois est vérifié sans ce retrait" }); }
    return conv ? liste.concat(conv) : liste;
  }

  /* Même dossier, contrat prolongé d’un an : l’écart est calculé par le moteur. */
  function unAnDePlus(r) {
    var p = r.saisie, f = parties(p.fin);
    return calculer({ entree: p.entree, envoi: p.envoi, fin: (f.a + 1) + p.fin.slice(4), moyenne12: p.moyenne12, mois: p.mois, prime: p.prime, moisRetires: p.moisRetires });
  }

  /* Le client est ici l’employeur. */
  function lectureClient(r) {
    var convention = r.saisie.convention ? "Le montant de votre convention collective et ses conditions\u202f: il est saisi à la main, l’outil ne le contrôle pas."
      : "Votre convention collective et le contrat de travail\u202f: s’ils prévoient une somme plus élevée, c’est elle qui est due.";
    if (!r.droit) {
      return {
        titre: r.parConvention ? "Votre convention prévoit " + EA.euros(r.aVerser) + ", la loi rien à ce stade." : "La loi ne prévoit pas d’indemnité à ce stade.",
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
      titre: "Vous devez au moins " + EA.euros(r.aVerser) + " d’indemnité à votre salarié.",
      paragraphes: [
        "À la fin de son contrat, il aura " + dureeTexte(r.anciennete) + " d’ancienneté. Le salaire retenu est de " + EA.euros(r.reference.montant) + " brut par mois" +
          (r.reference.moyenne3 === null ? "." : "\u202f: c’est la moyenne la plus favorable pour lui."),
        "La loi prévoit " + EA.valeurTexte("licenciement_diviseur_10_ans") + " par année jusqu’à " + EA.valeurTexte("licenciement_seuil_annees") +
          ", puis " + EA.valeurTexte("licenciement_diviseur_au_dela") + " par année au-delà. Une année incomplète compte en proportion.",
        r.parConvention ? "La loi donnerait " + EA.euros(r.montant) + ". Votre convention collective prévoit davantage\u202f: c’est son montant qui s’applique."
          : "Avec un an d’ancienneté de plus et le même salaire, l’indemnité légale serait de " + EA.euros(plus.montant) + "."
      ],
      verifier: (droitIncertain(r) ? [texteDroitIncertain()] : []).concat([convention, "Le motif\u202f: en cas de faute grave ou lourde, cette indemnité n’est pas due.",
        r.moisRetires ? "Les " + r.moisRetires + " mois d’absence retirés de l’ancienneté, et les périodes à temps partiel, qui ne sont pas calculées ici."
          : "Les absences longues et les périodes à temps partiel, qui peuvent changer le calcul.",
        "Les autres sommes de fin de contrat, comme le préavis et les congés payés, qui ne sont pas comptées ici."]),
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
    if (r.parConvention) {
      liste.unshift({ type: "barres", titre: "La somme la plus élevée s’applique", format: EA.euros,
        lignes: [{ nom: "Convention collective", valeur: r.aVerser, cle: true }, { nom: "Indemnité légale", valeur: r.montant }] });
    }
    return liste.slice(0, 2);
  }

  /* La figure a déjà répondu : le détail se déplie, et le reste au recalcul. La vue client a déjà son volet. */
  var detailOuvert = false;
  function plier(noeud) {
    if (window.EA_LIEN_CLIENT && window.EA_LIEN_CLIENT.vue) { return noeud; }
    var volet = EA.el("details", { "class": "origines" }, EA.el("summary", null, "Le détail du calcul"), noeud);
    volet.open = detailOuvert;
    volet.addEventListener("toggle", function () { if (volet.isConnected) { detailOuvert = volet.open; } });
    return volet;
  }

  function lireNombre(id) { var x = document.getElementById(id).value.replace(",", "."); return x === "" ? NaN : Number(x); }
  /* Réglage facultatif : champ vide ou absent, zéro. */
  function facultatif(id) { var n = document.getElementById(id); return n && n.value ? Number(String(n.value).replace(",", ".")) : 0; }
  function lireParametres() {
    var mois = ["mois1", "mois2", "mois3"].map(lireNombre);
    var vides = mois.every(isNaN);
    return {
      entree: document.getElementById("entree").value,
      envoi: document.getElementById("envoi").value,
      fin: document.getElementById("fin").value,
      moyenne12: lireNombre("moyenne12"),
      mois: vides ? null : mois,
      prime: lireNombre("prime") || 0,
      moisRetires: facultatif("mois_retires"),
      convention: facultatif("convention")
    };
  }

  function rendre(r) {
    var zone = document.getElementById("resultat-contenu"), noeuds = [];
    if (r.erreur) {
      noeuds.push(EA.el("p", { "class": "alerte", role: "alert" }, r.erreur));
    } else if (!r.droit) {
      noeuds.push(EA.el("p", { "class": "grand" }, phraseReponse(r)));
      noeuds.push(EA.el("p", { "class": "alerte" }, "Ancienneté à l’envoi de la lettre" + NNBSP + ": " + dureeTexte(r.ancienneteEnvoi) + ". L’indemnité légale suppose au moins " + EA.valeurTexte("licenciement_anciennete_min_mois") + " d’ancienneté ininterrompue" + NNBSP + ": elle n’est pas due, sauf disposition plus favorable de la convention collective ou du contrat."));
      if (r.parConvention) { noeuds.push(EA.el("p", null, "Les " + EA.euros(r.aVerser) + " viennent du montant conventionnel saisi" + NNBSP + ": vérifiez que le salarié remplit les conditions de la convention.")); }
    } else {
      var ref = r.reference;
      noeuds.push(EA.el("p", { "class": "grand" }, phraseReponse(r)));
      if (r.saisie.prime > 0 && !r.saisie.mois) {
        noeuds.push(EA.el("p", { "class": "alerte" }, "La prime saisie n’est pas comptée" + NNBSP + ": il faut aussi les trois derniers salaires. Sinon, incluez-la dans la moyenne des 12 mois."));
      }
      if (droitIncertain(r)) { noeuds.push(EA.el("p", { "class": "alerte" }, "À vérifier d’abord. " + texteDroitIncertain())); }
      var lignes = [
        EA.el("tr", null, EA.el("th", { scope: "row" }, "Moyenne des 12 derniers mois"), EA.el("td", { "class": "nombre" }, EA.euros(ref.moyenne12))),
        EA.el("tr", null, EA.el("th", { scope: "row" }, "Moyenne des 3 derniers mois, prime au prorata"), EA.el("td", { "class": "nombre" }, ref.moyenne3 === null ? "non renseignée" : EA.euros(ref.moyenne3))),
        EA.el("tr", null, EA.el("th", { scope: "row" }, "Salaire de référence retenu (le plus favorable)"), EA.el("td", { "class": "nombre" }, EA.el("strong", null, EA.euros(ref.montant)))),
        EA.el("tr", null, EA.el("th", { scope: "row" }, dureeTexte(Math.round(r.anneesAvant * v("licenciement_mois_incomplets"))) + " × " + EA.valeurTexte("licenciement_diviseur_10_ans")), EA.el("td", { "class": "nombre" }, EA.euros(r.part1)))
      ];
      if (r.anneesApres > 0) {
        lignes.push(EA.el("tr", null, EA.el("th", { scope: "row" }, dureeTexte(Math.round(r.anneesApres * v("licenciement_mois_incomplets"))) + " au-delà de " + v("licenciement_seuil_annees") + " ans × " + EA.valeurTexte("licenciement_diviseur_au_dela")), EA.el("td", { "class": "nombre" }, EA.euros(r.part2))));
      }
      lignes.push(EA.el("tr", null, EA.el("th", { scope: "row" }, "Indemnité légale"), EA.el("td", { "class": "nombre" }, EA.el("strong", null, EA.euros(r.montant)))));
      if (r.saisie.convention) { lignes.push(EA.el("tr", null, EA.el("th", { scope: "row" }, "Montant de la convention collective, saisi"), EA.el("td", { "class": "nombre" }, EA.euros(r.saisie.convention)))); }
      noeuds.push(EA.el("p", { "class": "aide" }, "Montant brut. " + (r.saisie.convention ? "" : "Vérifiez votre convention collective" + NNBSP + ": elle peut prévoir une indemnité plus élevée, qui s’applique alors. ") +
        (r.moisRetires ? "Les périodes à temps partiel ne sont pas calculées ici." : "Les absences longues et les périodes à temps partiel ne sont pas comptées.") + " L’indemnité de préavis et celle de congés payés, si elles sont dues, s’ajoutent à cette somme."));
      noeuds.push(plier(EA.el("table", null, EA.el("caption", null, "Du salaire retenu à l’indemnité"), EA.el("tbody", null, lignes))));
    }
    EA.remplacer(zone, noeuds);
    if (!r.erreur && window.EA_LECTURE && window.EA_LECTURE.presenter) {
      window.EA_LECTURE.presenter(zone, { figure: figures(r), origines: origines(r), client: lectureClient(r), montant: { nom: "Indemnité à verser", valeur: r.aVerser, format: EA.euros } });
    }
    var res = document.getElementById("resultat");
    res.hidden = false;
    res.focus();
  }

  /* Dates d’exemple passées : les trois avancent ensemble d’une année, la durée reste la même. */
  function avancerExemple() {
    var champs = ["entree", "envoi", "fin"].map(function (id) { return document.getElementById(id); });
    if (champs.some(function (c) { return !c || !c.defaultValue || c.value !== c.defaultValue; })) { return; }
    var j = new Date(), jour = j.getFullYear() + "-" + ("0" + (j.getMonth() + 1)).slice(-2) + "-" + ("0" + j.getDate()).slice(-2);
    while (champs[1].value < jour) {
      champs.forEach(function (c) { c.value = c.defaultValue = (Number(c.value.slice(0, 4)) + 1) + c.value.slice(4); });
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    avancerExemple();
    document.getElementById("formulaire").addEventListener("submit", function (e) {
      e.preventDefault();
      var p = lireParametres();
      if (p.mois && p.mois.some(isNaN)) { rendre({ erreur: "Renseignez les trois derniers salaires mensuels, ou laissez-les tous vides." }); return; }
      if (p.entree && p.envoi && p.envoi < p.entree) { rendre({ erreur: "La lettre de licenciement ne peut pas précéder l’entrée dans l’entreprise." }); return; }
      rendre(calculer(p));
    });
  });
  window.EA_EXEMPLES = [
    { label: "5 ans · 2 500 €", valeurs: { entree: "2022-04-01", envoi: "2027-01-29", fin: "2027-03-31", moyenne12: "2500", mois1: "2500", mois2: "2500", mois3: "2500" } },
    { label: "20 ans · 4 500 € et prime", valeurs: { entree: "2007-04-01", envoi: "2027-01-29", fin: "2027-03-31", moyenne12: "4500", mois1: "4400", mois2: "4400", mois3: "4400", prime: "3000" } },
    { label: "Moins de 8 mois · 2 200 €", valeurs: { entree: "2026-09-01", envoi: "2027-01-29", fin: "2027-02-28", moyenne12: "2200", mois1: "2200", mois2: "2200", mois3: "2200" } }
  ];
  window.EA_LICENCIEMENT = { calculer: calculer, moisComplets: moisComplets, salaireReference: salaireReference, origines: origines, lectureClient: lectureClient, phraseReponse: phraseReponse, figures: figures };
})();
