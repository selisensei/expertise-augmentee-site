(function () {
  "use strict";
  var EA = window.EA, NBSP = "\u00a0", NNBSP = "\u202f";
  var JOUR = 86400000;

  function centimes(x) { return Math.round(x * 100 + 1e-9) / 100; }
  function v(cle) { return EA.c(cle).valeur; }

  function utc(isoDate) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate || "");
    if (!m) { return NaN; }
    var t = Date.UTC(+m[1], +m[2] - 1, +m[3]);
    return iso(t) === isoDate ? t : NaN;
  }
  function iso(t) { return new Date(t).toISOString().slice(0, 10); }

  /* Dimanche de Pâques (algorithme de Meeus, Jones et Butcher). */
  function paques(a) {
    var b = a % 19, c = Math.floor(a / 100), d = a % 100, e = Math.floor(c / 4), f = c % 4;
    var g = Math.floor((c + 8) / 25), h = Math.floor((c - g + 1) / 3);
    var i = (19 * b + c - e - h + 15) % 30, k = Math.floor(d / 4), l = d % 4;
    var m = (32 + 2 * f + 2 * k - i - l) % 7, n = Math.floor((b + 11 * i + 22 * m) / 451);
    var mois = Math.floor((i + m - 7 * n + 114) / 31), jour = ((i + m - 7 * n + 114) % 31) + 1;
    return Date.UTC(a, mois - 1, jour);
  }

  function feries(a, alsace) {
    var p = paques(a);
    var liste = [
      [Date.UTC(a, 0, 1), "Jour de l’An"], [p + JOUR, "Lundi de Pâques"], [Date.UTC(a, 4, 1), "Fête du Travail"],
      [Date.UTC(a, 4, 8), "Victoire 1945"], [p + 39 * JOUR, "Ascension"], [p + 50 * JOUR, "Lundi de Pentecôte"],
      [Date.UTC(a, 6, 14), "Fête nationale"], [Date.UTC(a, 7, 15), "Assomption"], [Date.UTC(a, 10, 1), "Toussaint"],
      [Date.UTC(a, 10, 11), "Armistice 1918"], [Date.UTC(a, 11, 25), "Noël"]
    ];
    if (alsace) { liste.push([p - 2 * JOUR, "Vendredi saint"], [Date.UTC(a, 11, 26), "Saint-Étienne"]); }
    return liste;
  }

  function estFerie(t, alsace, cache) {
    var a = new Date(t).getUTCFullYear();
    if (!cache[a]) {
      cache[a] = {};
      feries(a, alsace).forEach(function (f) { cache[a][f[0]] = f[1]; });
    }
    return cache[a][t] || null;
  }

  /* Article R1231-1 du Code du travail : un délai expirant un samedi, un dimanche ou un jour férié est prorogé au premier jour ouvrable suivant. */
  function proroger(t, alsace, cache) {
    var cur = t;
    while (true) {
      var j = new Date(cur).getUTCDay();
      if (j !== 0 && j !== 6 && !estFerie(cur, alsace, cache)) { return cur; }
      cur += JOUR;
    }
  }

  function dureeTexte(annees, mois) {
    var parts = [];
    if (annees > 0) { parts.push(annees + " an" + (annees > 1 ? "s" : "")); }
    if (mois > 0 || annees === 0) { parts.push(mois + " mois"); }
    return parts.join(" et ");
  }

  /* Calcul pur, exposé pour les tests :
     p = { salaire, annees, mois, dateSignature (ISO), exoneree (number), negocie (number|null|NaN), alsace (bool) }.
     Facultatifs : p.minConvention (minimum de la convention collective, en euros), p.dateEnvoi (envoi de la demande, ISO).
     r.indemniteMin est le minimum à respecter : le plus élevé de la loi (r.indemniteLegale) et de la convention. */
  function calculer(p) {
    if (!(p.salaire > 0)) { return { erreur: "Indiquez un salaire brut de référence strictement positif." }; }
    if (!(p.annees >= 0) || p.annees !== Math.floor(p.annees) || p.annees > 60) {
      return { erreur: "Indiquez un nombre entier d’années d’ancienneté (0 à 60)." };
    }
    if (!(p.mois >= 0 && p.mois <= 11) || p.mois !== Math.floor(p.mois)) {
      return { erreur: "Indiquez un nombre entier de mois supplémentaires compris entre 0 et 11." };
    }
    var tSig = utc(p.dateSignature);
    if (isNaN(tSig)) { return { erreur: "Indiquez une date de signature valide." }; }

    var negocieSaisi = p.negocie !== null && p.negocie !== undefined && p.negocie !== "" && !isNaN(p.negocie);
    if (negocieSaisi && p.negocie < 0) { return { erreur: "Le montant négocié ne peut pas être négatif." }; }

    var anneesTotales = p.annees + p.mois / v("licenciement_mois_incomplets");
    var seuil = v("licenciement_seuil_annees");
    var avant = Math.min(anneesTotales, seuil);
    var apres = Math.max(anneesTotales - seuil, 0);
    var part1 = p.salaire / v("licenciement_diviseur_10_ans") * avant;
    var part2 = p.salaire / v("licenciement_diviseur_au_dela") * apres;
    var indemniteLegale = centimes(part1 + part2), minConvention = p.minConvention || 0;
    if (!(minConvention >= 0)) { return { erreur: "Le minimum de la convention collective ne peut pas être négatif." }; }
    var indemniteMin = Math.max(indemniteLegale, centimes(minConvention));

    var montantRetenu = negocieSaisi ? centimes(p.negocie) : indemniteMin;
    var sousPlancher = negocieSaisi && (montantRetenu + 1e-9 < indemniteMin);
    var supraLegale = Math.max(0, centimes(montantRetenu - indemniteMin));

    var tauxContrib = v("rupture_contribution_patronale");
    if (!Number.isFinite(p.exoneree) || p.exoneree < 0 || p.exoneree > montantRetenu) {
      return { erreur: "Indiquez la fraction exonérée, comprise entre zéro et l’indemnité retenue." };
    }
    var contributionPatronale = centimes(p.exoneree * tauxContrib / 100);
    var coutTotal = centimes(montantRetenu + contributionPatronale);

    var alsace = !!p.alsace;
    var cache = {};
    var jRetract = v("rupture_delai_retractation_jours");
    var debutRetractation = tSig + JOUR;
    var finRetractBrute = tSig + jRetract * JOUR;
    var finRetractation = proroger(finRetractBrute, alsace, cache);
    var retractationProrogee = finRetractation !== finRetractBrute;

    var envoiHomologation = finRetractation + JOUR;
    if (p.dateEnvoi) {
      var tEnvoi = utc(p.dateEnvoi);
      if (isNaN(tEnvoi)) { return { erreur: "Indiquez une date d’envoi valide, ou laissez le champ vide." }; }
      if (tEnvoi < envoiHomologation) { return { erreur: "La demande part au plus tôt le " + EA.dateTexte(iso(envoiHomologation)) + ", après le délai pour changer d’avis." }; }
      envoiHomologation = tEnvoi;
    }
    var nHomolog = v("rupture_delai_homologation_jours");
    var compte = 0, t = envoiHomologation, feriesEcartes = [];
    while (compte < nHomolog) {
      t += JOUR;
      var jourSem = new Date(t).getUTCDay();
      var nomF = estFerie(t, alsace, cache);
      if (nomF && jourSem !== 0) { feriesEcartes.push([iso(t), nomF]); }
      if (jourSem !== 0 && !nomF) { compte += 1; }
    }
    var finHomologBrute = t;
    var finHomologation = proroger(finHomologBrute, alsace, cache);
    var homologationProrogee = finHomologation !== finHomologBrute;
    /* Le contrat finit au plus tôt le lendemain de l’homologation, qui peut arriver avant la fin du délai.
       La date calculée est prudente : elle suppose une administration silencieuse jusqu’au dernier jour. */
    var dateRupture = finHomologation + JOUR;
    var dureeCalendaires = Math.round((dateRupture - tSig) / JOUR);

    return {
      saisie: p,
      exoneree: p.exoneree,
      indemniteMin: indemniteMin,
      indemniteLegale: indemniteLegale,
      parConvention: indemniteMin > indemniteLegale,
      part1: centimes(part1),
      part2: centimes(part2),
      anneesAvant: avant,
      anneesApres: apres,
      montantRetenu: montantRetenu,
      sousPlancher: sousPlancher,
      supraLegale: supraLegale,
      tauxContribution: tauxContrib,
      contributionPatronale: contributionPatronale,
      coutTotal: coutTotal,
      calendrier: {
        signature: iso(tSig),
        debutRetractation: iso(debutRetractation),
        finRetractation: iso(finRetractation),
        retractationProrogee: retractationProrogee,
        envoiHomologation: iso(envoiHomologation),
        finHomologation: iso(finHomologation),
        homologationProrogee: homologationProrogee,
        dateRupture: iso(dateRupture),
        dureeCalendaires: dureeCalendaires,
        feriesEcartes: feriesEcartes
      }
    };
  }

  /* Part sans cotisations : un plafond annuel de la Sécurité sociale pour un contrat qui prend fin à partir du 1er janvier 2027
     (loi n° 2026-1331, article 8). Avant, deux plafonds, mais seulement sur la part non imposable, réduite dès les revenus de 2026 par la
     loi n° 2026-1330 : à confirmer en paie. Au-delà de dix plafonds, rien n’est exonéré.
     PASS_2026 : « ancienne_valeur » de pass_2027_annuel dans historique_constantes.json, comparée par un test. */
  var PASS_2026 = 48060;
  function plafondExonere(dateRupture) { return dateRupture >= "2027-01-01" ? v("pass_2027_annuel") : 2 * PASS_2026; }
  function toutSoumis(dateRupture, montant) { return montant > 10 * (dateRupture >= "2027-01-01" ? v("pass_2027_annuel") : PASS_2026); }
  function nomPlafond(r) { return r.calendrier.dateRupture >= "2027-01-01" ? "un plafond annuel" : "deux plafonds annuels"; }

  /* Part exonérée non renseignée : toute l’indemnité est supposée exonérée, dans cette limite.
     L’hypothèse est annoncée partout où le montant apparaît. */
  function calculerAvecHypothese(p) {
    if (!Number.isNaN(p.exoneree)) { return calculer(p); }
    function avec(exoneree) {
      return calculer({ salaire: p.salaire, annees: p.annees, mois: p.mois, dateSignature: p.dateSignature, exoneree: exoneree, negocie: p.negocie, alsace: p.alsace, minConvention: p.minConvention, dateEnvoi: p.dateEnvoi });
    }
    var base = avec(0);
    if (base.erreur) { return base; }
    var r = avec(toutSoumis(base.calendrier.dateRupture, base.montantRetenu) ? 0 : Math.min(base.montantRetenu, plafondExonere(base.calendrier.dateRupture)));
    r.exonereeSupposee = true;
    return r;
  }

  function autreAnnee(r) {
    return r.calendrier.dateRupture >= "2028-01-01" ? " Le calcul prend le plafond annuel de 2027\u202f: indiquez la part exonérée établie avec celui de l’année où le contrat prend fin." : "";
  }

  /* Ce que la limite change pour ce résultat : part saisie trop haute, ou contrat de fin 2026 qui peut glisser en 2027. */
  function reserveLoi(r) {
    var limite = plafondExonere(r.calendrier.dateRupture), pass = v("pass_2027_annuel");
    if (toutSoumis(r.calendrier.dateRupture, r.montantRetenu)) {
      return "L’indemnité dépasse dix plafonds annuels de la Sécurité sociale\u202f: elle est alors soumise en entier aux cotisations." + (r.exoneree > 0 ? " Faites vérifier la part exonérée que vous avez saisie." : "") + autreAnnee(r);
    }
    if (r.exoneree > limite) {
      return "La part exonérée que vous avez saisie dépasse " + EA.eurosEntiers(limite) + ", soit " + nomPlafond(r) + " de la Sécurité sociale. C’est la limite pour un contrat qui prend fin " + (r.calendrier.dateRupture >= "2027-01-01" ? "à partir du" : "avant le") + " 1er\u00a0janvier\u00a02027\u202f: faites vérifier ce montant en paie." + (r.calendrier.dateRupture < "2027-01-01" ? " Elle ne vaut que pour la part non imposable, qui baisse dès les revenus de 2026." : autreAnnee(r));
    }
    if (r.calendrier.dateRupture < "2027-01-01" && r.exoneree > PASS_2026) {
      return "La limite de deux plafonds annuels ne vaut que pour la part non imposable, qui baisse dès les revenus de 2026\u202f: au-delà de " + EA.eurosEntiers(PASS_2026) + ", faites confirmer le montant en paie. Si le contrat prend fin à partir du 1er\u00a0janvier\u00a02027, la limite est de " + EA.eurosEntiers(pass) + ".";
    }
    return r.exoneree >= pass ? autreAnnee(r).trim() : "";
  }

  /* Montant exact si la part exonérée est connue, arrondi à l’euro si elle est supposée. */
  function montantTexte(r, x) { return r.exonereeSupposee ? "environ " + EA.eurosEntiers(Math.round(x)) : EA.euros(x); }
  function nomMin(r) { return r.parConvention ? "minimum de la convention" : "minimum légal"; }
  function majuscule(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  function phraseReponse(r) {
    return r.sousPlancher
      ? "Montant trop bas\u202f: au moins " + EA.euros(r.indemniteMin) + " d’indemnité"
      : majuscule(montantTexte(r, r.coutTotal)) + " à prévoir, départ prudent le " + EA.dateTexte(r.calendrier.dateRupture);
  }

  /* Un montant trop bas n’a pas de total à comparer : la convention serait refusée. */
  function montant(r) { return { nom: "Total à prévoir", valeur: r.sousPlancher ? NaN : r.exonereeSupposee ? Math.round(r.coutTotal) : r.coutTotal, format: r.exonereeSupposee ? EA.eurosEntiers : EA.euros }; }

  function origines(r) {
    var p = r.saisie, an = v("licenciement_mois_incomplets"), sal = EA.euros(p.salaire), cal = r.calendrier;
    var liste = [{ libelle: "Indemnité minimale, jusqu’à " + v("licenciement_seuil_annees") + " ans",
      calcul: sal + " × 1/" + v("licenciement_diviseur_10_ans") + " × " + Math.round(r.anneesAvant * an) + " mois ÷ " + an + " = " + EA.euros(r.part1), cle: "licenciement_diviseur_10_ans" }];
    if (r.anneesApres > 0) {
      liste.push({ libelle: "Indemnité minimale, au-delà de " + v("licenciement_seuil_annees") + " ans",
        calcul: sal + " × 1/" + v("licenciement_diviseur_au_dela") + " × " + Math.round(r.anneesApres * an) + " mois ÷ " + an + " = " + EA.euros(r.part2), cle: "licenciement_diviseur_au_dela" });
    }
    if (p.minConvention) {
      liste.push({ libelle: "Minimum de la convention collective", calcul: EA.euros(p.minConvention) + (r.parConvention ? ", plus que la loi\u202f: il s’applique" : ", pas plus que la loi\u202f: le minimum légal s’applique"), hypothese: "Hypothèse\u202f: montant que vous avez saisi" });
    }
    liste.push(
      { libelle: "Part exonérée", calcul: EA.euros(r.exoneree), hypothese: r.exonereeSupposee && r.exoneree === 0
        ? "Hypothèse\u202f: rien n’est exonéré, car l’indemnité dépasse dix plafonds annuels de la Sécurité sociale. À confirmer en paie"
        : r.exonereeSupposee ? "Hypothèse\u202f: toute l’indemnité est exonérée, dans la limite de " + EA.eurosEntiers(plafondExonere(cal.dateRupture)) + ", soit " + nomPlafond(r) + " de la Sécurité sociale. À confirmer en paie"
        : "Montant saisi" },
      { libelle: "Contribution patronale", calcul: EA.euros(r.exoneree) + " × " + EA.nombre(r.tauxContribution, 0) + "\u00a0% = " + EA.euros(r.contributionPatronale), cle: "rupture_contribution_patronale" },
      { libelle: "Total à prévoir", calcul: EA.euros(r.montantRetenu) + " + " + EA.euros(r.contributionPatronale) + " = " + EA.euros(r.coutTotal) },
      { libelle: "Fin de la rétractation", calcul: EA.valeurTexte("rupture_delai_retractation_jours") + " après le " + EA.dateTexte(cal.signature) +
        (cal.retractationProrogee ? ", reportés au premier jour ouvrable" : "") + "\u202f: " + EA.dateTexte(cal.finRetractation), cle: "rupture_delai_retractation_jours" });
    if (p.dateEnvoi) { liste.push({ libelle: "Envoi de la demande", calcul: EA.dateTexte(cal.envoiHomologation), hypothese: "Hypothèse\u202f: date que vous avez saisie" }); }
    liste.push(
      { libelle: "Fin du délai de l’administration", calcul: EA.valeurTexte("rupture_delai_homologation_jours") + " après la demande du " + EA.dateTexte(cal.envoiHomologation) +
        (cal.homologationProrogee ? ", reportés au premier jour ouvrable" : "") + "\u202f: " + EA.dateTexte(cal.finHomologation), cle: "rupture_delai_homologation_jours" });
    return liste;
  }

  /* Le client est ici l’employeur. */
  function lectureClient(r) {
    var p = r.saisie, cal = r.calendrier, duree = dureeTexte(p.annees, p.mois), taux = EA.nombre(r.tauxContribution, 0) + "\u00a0%";
    var phrases = [];
    if (r.sousPlancher) {
      phrases.push("Vous prévoyez " + EA.euros(r.montantRetenu) + ". Pour " + duree + " d’ancienneté, " + (r.parConvention ? "votre convention collective" : "la loi") + " demande au moins " + EA.euros(r.indemniteMin) + "\u202f: il manque " + EA.euros(centimes(r.indemniteMin - r.montantRetenu)) + ".");
      phrases.push("Avec un montant trop bas, l’administration refuse la convention. Le contrat ne prend alors pas fin.");
    } else {
      phrases.push(r.supraLegale > 0
        ? "Vous prévoyez de verser " + EA.euros(r.montantRetenu) + " au salarié. C’est " + EA.euros(r.supraLegale) + " de plus que le " + nomMin(r) + " pour " + duree + " d’ancienneté."
        : "Vous versez au salarié une indemnité de " + EA.euros(r.montantRetenu) + ". C’est le " + nomMin(r) + " pour " + duree + " d’ancienneté.");
      phrases.push(r.exoneree === 0 ? "Sans part exonérée, la contribution de " + taux + " n’est pas due. Les cotisations sur l’indemnité s’ajoutent, et l’outil ne les compte pas."
        : "Vous payez aussi une contribution de " + taux + " sur la part de l’indemnité exonérée de cotisations\u202f: " + montantTexte(r, r.contributionPatronale) + ".");
    }
    phrases.push("Après la signature, chacun peut changer d’avis jusqu’au " + EA.dateTexte(cal.finRetractation) + ". L’administration a ensuite jusqu’au " + EA.dateTexte(cal.finHomologation) + " pour se prononcer, si la demande part " + (p.dateEnvoi ? "le " : "dès le ") + EA.dateTexte(cal.envoiHomologation) + "." +
      (r.sousPlancher ? "" : " Le contrat prend fin au plus tôt le lendemain de l’homologation. Comme la date s’écrit dans la convention avant la réponse, le calcul laisse à l’administration tout son délai. Sans réponse à son terme, la convention est homologuée."));
    /* Au-delà de la limite, rien de plus n’est exonéré : la phrase serait fausse. */
    if (!r.sousPlancher && r.exoneree + 1000 <= plafondExonere(cal.dateRupture) && !toutSoumis(cal.dateRupture, r.montantRetenu + 1000)) {
      var plus = calculer({ salaire: p.salaire, annees: p.annees, mois: p.mois, dateSignature: p.dateSignature, exoneree: centimes(r.exoneree + 1000), negocie: centimes(r.montantRetenu + 1000), alsace: p.alsace, minConvention: p.minConvention, dateEnvoi: p.dateEnvoi });
      phrases.push("Si vous négociez 1\u202f000\u00a0€ de plus et que cette somme est exonérée, il vous en coûtera " + EA.eurosEntiers(plus.coutTotal - r.coutTotal) + ".");
    }
    return {
      titre: r.sousPlancher ? "Le montant prévu est trop bas\u202f: il faut au moins " + EA.euros(r.indemniteMin) + "."
        : "Prévoyez " + montantTexte(r, r.coutTotal) + ", pour une fin de contrat à fixer au " + EA.dateTexte(cal.dateRupture) + " ou après.",
      paragraphes: phrases,
      verifier: [
        (r.exonereeSupposee ? "La part exonérée de cotisations\u202f: elle est supposée ici, le service paie doit la confirmer." : "La part exonérée de cotisations, " + EA.euros(r.exoneree) + "\u202f: elle fixe le montant de la contribution.") + (reserveLoi(r) ? " " + reserveLoi(r) : ""),
        p.minConvention ? "Le minimum de votre convention collective\u202f: il est saisi à la main, l’outil ne le contrôle pas." : "Votre convention collective\u202f: si elle prévoit une indemnité plus élevée, elle devient le minimum.",
        "Les autres sommes de fin de contrat, comme les congés payés, qui ne sont pas comptées ici.",
        "Le statut du salarié\u202f: pour un salarié protégé, ces dates ne valent pas. L’inspection du travail doit autoriser la rupture, et le contrat prend fin au plus tôt le lendemain de son autorisation. Sans réponse pendant deux mois, la demande est rejetée."
      ],
      reserve: "Estimation indicative. Les dates supposent une demande reçue le jour de son envoi et aucune réponse avant la fin du délai."
    };
  }

  /* Le budget, puis le calendrier. Un montant trop bas se compare d’abord au minimum. */
  function figures(r) {
    if (r.erreur) { return null; }
    var cal = r.calendrier, p = r.saisie, budget;
    if (r.sousPlancher) {
      budget = { type: "barres", titre: "Le montant prévu est sous le minimum", format: EA.euros,
        lignes: [{ nom: majuscule(nomMin(r)), valeur: r.indemniteMin }, { nom: "Montant prévu", valeur: r.montantRetenu, cle: true }] };
    } else {
      var reste = centimes(r.montantRetenu - r.exoneree);
      budget = { type: "repartition", titre: "Où va la somme à prévoir", format: r.exonereeSupposee ? function (x) { return EA.eurosEntiers(Math.round(x)); } : EA.euros,
        parts: [{ nom: "Au salarié, " + nomMin(r), valeur: r.indemniteMin }, { nom: "Au salarié, en plus du minimum", valeur: r.supraLegale },
          { nom: "À l’Urssaf", valeur: r.contributionPatronale }],
        note: reste > 0 ? EA.euros(reste) + " d’indemnité ne sont pas exonérés\u202f: les cotisations sur cette part s’ajoutent, elles ne sont pas comptées ici." : null };
    }
    return [budget, { type: "frise", titre: "De la signature à la fin du contrat", jalons: [
      { date: cal.signature, nom: "Signature de la convention" },
      { date: cal.finRetractation, nom: "Dernier jour pour changer d’avis" },
      { date: cal.dateRupture, nom: "Fin du contrat à prévoir", cle: true }],
      note: (p.dateEnvoi ? "La demande d’homologation part le " : "La demande d’homologation part au plus tôt le ") + EA.dateTexte(cal.envoiHomologation) + ". La date de fin laisse à l’administration tout son délai\u202f: le contrat peut finir dès le lendemain de l’homologation." }];
  }

  /* La figure a déjà répondu : le détail se déplie, et le reste au recalcul. La vue client a déjà son volet. */
  var detailOuvert = false;
  function plier(noeuds) {
    if (window.EA_LIEN_CLIENT && window.EA_LIEN_CLIENT.vue) { return noeuds; }
    var volet = EA.el("details", { "class": "origines" }, EA.el("summary", null, "Le détail du calcul"), noeuds);
    volet.open = detailOuvert;
    volet.addEventListener("toggle", function () { if (volet.isConnected) { detailOuvert = volet.open; } });
    return volet;
  }

  function rendre(r, p) {
    var zone = document.getElementById("resultat-contenu"), noeuds = [];
    if (r.erreur) {
      noeuds.push(EA.el("p", { "class": "alerte", role: "alert" }, r.erreur));
    } else {
      noeuds.push(EA.el("p", { "class": "grand" }, phraseReponse(r)));
      noeuds.push(EA.el("p", null,
        r.sousPlancher ? "Corrigez d’abord ce montant. Prévoyez ensuite " + r.calendrier.dureeCalendaires + " jours entre la signature et la fin du contrat, pour laisser à l’administration tout son délai."
          : "Ce total réunit l’indemnité et la contribution de l’employeur, pour " + dureeTexte(p.annees, p.mois) + " d’ancienneté. Prévoyez " +
            r.calendrier.dureeCalendaires + " jours entre la signature et la fin du contrat, pour laisser à l’administration tout son délai."
      ));
      if (r.exonereeSupposee) {
        noeuds.push(EA.el("p", { "class": "alerte" }, EA.el("strong", null, "Hypothèse à confirmer\u202f: "), "la part exonérée n’est pas renseignée. Le calcul suppose que " +
          (r.exoneree === 0 ? "rien n’est exonéré, car l’indemnité dépasse dix plafonds annuels de la Sécurité sociale. Les cotisations dues ne sont pas comptées." : r.exoneree < r.montantRetenu ? EA.euros(r.exoneree) + " sont exonérés, soit " + nomPlafond(r) + " de la Sécurité sociale. Les cotisations sur le reste ne sont pas comptées." : "toute l’indemnité est exonérée.") + (r.supraLegale > 0 ? " Le montant négocié dépasse le minimum" + NNBSP + ": faites confirmer cette part en paie." : "")));
      }
      if (reserveLoi(r)) { noeuds.push(EA.el("p", { "class": "alerte" }, EA.el("strong", null, "Limite à vérifier\u202f: "), reserveLoi(r))); }
      if (r.sousPlancher) {
        noeuds.push(EA.el("p", { "class": "alerte", role: "alert" }, "Montant inférieur au " + nomMin(r) + NNBSP + ": l’administration du travail (la DREETS) refuse l’homologation si l’indemnité est inférieure à " + EA.euros(r.indemniteMin) + " (écart de " + EA.euros(centimes(r.indemniteMin - r.montantRetenu)) + ")."));
      }

      var lignesChiffrage = [
        EA.el("tr", null,
          EA.el("th", { scope: "row" }, "Indemnité minimale légale (" + dureeTexte(p.annees, p.mois) + ")"),
          EA.el("td", { "class": "nombre" }, EA.euros(r.indemniteLegale))
        ),
        p.minConvention ? EA.el("tr", null,
          EA.el("th", { scope: "row" }, "Minimum de la convention collective, saisi"),
          EA.el("td", { "class": "nombre" }, EA.euros(p.minConvention))
        ) : null,
        EA.el("tr", null,
          EA.el("th", { scope: "row" }, "Indemnité versée au salarié"),
          EA.el("td", { "class": "nombre" }, EA.el("strong", null, EA.euros(r.montantRetenu)))
        )
      ];
      if (r.supraLegale > 0) {
        lignesChiffrage.push(EA.el("tr", null,
          EA.el("th", { scope: "row" }, "Dont part négociée au-dessus du minimum"),
          EA.el("td", { "class": "nombre" }, EA.euros(r.supraLegale))
        ));
      }
      lignesChiffrage.push(
        EA.el("tr", null,
          EA.el("th", { scope: "row" }, "Contribution de l’employeur (" + EA.nombre(r.tauxContribution, 0) + "\u00a0%, art. L137-12 CSS)"),
          EA.el("td", { "class": "nombre" }, montantTexte(r, r.contributionPatronale))
        ),
        EA.el("tr", null,
          EA.el("th", { scope: "row" }, EA.el("strong", null, "Total à prévoir, indemnité et contribution seules")),
          EA.el("td", { "class": "nombre" }, EA.el("strong", null, montantTexte(r, r.coutTotal)))
        )
      );
      var tables = [EA.el("table", null,
        EA.el("caption", null, "Chiffrage indemnité et coût employeur"),
        EA.el("tbody", null, lignesChiffrage)
      )];

      var cal = r.calendrier;
      var date = function (d) { return EA.dateTexte(d).replace(/ /g, NBSP); };
      tables.push(EA.el("table", null,
        EA.el("caption", null, "Calendrier, si l’administration reçoit la demande le jour de son envoi"),
        EA.el("tbody", null, [
          EA.el("tr", null, EA.el("th", { scope: "row" }, "Signature de la convention"), EA.el("td", null, date(cal.signature))),
          EA.el("tr", null, EA.el("th", { scope: "row" }, "Dernier jour pour changer d’avis (" + EA.valeurTexte("rupture_delai_retractation_jours") + (cal.retractationProrogee ? ", reportés au premier jour ouvrable, art. R1231-1" : "") + ")"), EA.el("td", null, date(cal.finRetractation))),
          EA.el("tr", null, EA.el("th", { scope: "row" }, "Envoi de la demande à l’administration" + (p.dateEnvoi ? "" : ", au plus tôt")), EA.el("td", null, date(cal.envoiHomologation))),
          EA.el("tr", null, EA.el("th", { scope: "row" }, "Fin du délai de réponse de l’administration (" + EA.valeurTexte("rupture_delai_homologation_jours") + (cal.homologationProrogee ? ", reportés au premier jour ouvrable, art. R1231-1" : "") + ")"), EA.el("td", null, date(cal.finHomologation))),
          EA.el("tr", null, EA.el("th", { scope: "row" }, EA.el("strong", null, "Fin du contrat à prévoir, si l’administration utilise tout son délai")), EA.el("td", null, EA.el("strong", null, date(cal.dateRupture))))
        ])
      ));

      if (cal.feriesEcartes.length) {
        tables.push(EA.el("p", null, "Jours fériés écartés du délai de réponse" + NNBSP + ":"));
        tables.push(EA.el("ul", null, cal.feriesEcartes.map(function (f) {
          return EA.el("li", null, EA.dateTexte(f[0]) + ", " + f[1]);
        })));
      }
      if (!p.minConvention) { noeuds.push(EA.el("p", { "class": "aide" }, "Vérifiez votre convention collective" + NNBSP + ": si son indemnité de licenciement dépasse " + EA.euros(r.indemniteMin) + ", ce montant devient le minimum obligatoire. Vous pouvez l’indiquer dans «" + NBSP + "Préciser ma situation" + NBSP + "».")); }
      noeuds.push(plier(tables));
    }
    EA.remplacer(zone, noeuds);
    if (!r.erreur && window.EA_LECTURE && window.EA_LECTURE.presenter) {
      window.EA_LECTURE.presenter(zone, { figure: figures(r), origines: origines(r), client: lectureClient(r), montant: montant(r) });
    }
    var res = document.getElementById("resultat");
    res.hidden = false;
    res.focus();
  }

  document.addEventListener("DOMContentLoaded", function () {
    var f = document.getElementById("formulaire");
    /* La date de signature affichée à l’ouverture est un exemple : une fois passée, elle est ramenée à aujourd’hui. */
    var j = new Date(), jour = j.getFullYear() + "-" + ("0" + (j.getMonth() + 1)).slice(-2) + "-" + ("0" + j.getDate()).slice(-2);
    if (f.dateSignature && f.dateSignature.value && f.dateSignature.value === f.dateSignature.defaultValue && f.dateSignature.value < jour) { f.dateSignature.value = jour; }
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var negStr = f.negocie.value.replace(",", ".").trim();
      var p = {
        exoneree: f.exoneree.valueAsNumber,
        salaire: parseFloat(f.salaire.value),
        annees: f.annees.valueAsNumber,
        mois: f.mois.valueAsNumber,
        dateSignature: f.dateSignature.value,
        negocie: negStr === "" ? null : parseFloat(negStr),
        alsace: f.alsace.checked,
        minConvention: f.minConvention && f.minConvention.value ? parseFloat(f.minConvention.value) : null,
        dateEnvoi: f.dateEnvoi ? f.dateEnvoi.value : ""
      };
      if (f.exoneree.validity && f.exoneree.validity.badInput) { rendre({ erreur: "Indiquez la part exonérée en chiffres, ou laissez le champ vide." }, p); return; }
      rendre(calculerAvecHypothese(p), p);
    });
  });

  window.EA_EXEMPLES = [
    { label: "2 ans · 2 400 €", valeurs: { salaire: "2400", annees: "2", mois: "0" } },
    { label: "12 ans · 4 000 €", valeurs: { salaire: "4000", annees: "12", mois: "0" } },
    { label: "8 ans · 15 k€ négociés", valeurs: { salaire: "3500", annees: "8", mois: "0", negocie: "15000" } }
  ];
  window.EA_RUPTURE = { calculer: calculer, calculerAvecHypothese: calculerAvecHypothese, origines: origines, lectureClient: lectureClient, phraseReponse: phraseReponse, figures: figures };
})();
