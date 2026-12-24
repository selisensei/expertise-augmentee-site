(function () {
  "use strict";
  var EA = window.EA, NNBSP = "\u202f";

  function c(cle, defaut) {
    try { return EA.c(cle).valeur; } catch (_e) { return defaut; }
  }

  /* Passage du régime simplifié (une déclaration par an) au réel normal, selon la date de clôture. Règles lues le 23/12/2026 :
     https://www.impots.gouv.fr/actualite/le-regime-simplifie-dimposition-la-tva-est-supprime-compter-du-1er-janvier-2027
     - exercice civil : dernière CA12 au plus tard le 4 mai 2027, première CA3 pour janvier ou le 1er trimestre 2027 ;
     - clôture de janvier à novembre 2027 : dernière CA12E dans les 3 mois, première CA3 pour le mois ou le trimestre qui suit la clôture ;
     - acompte de juillet 2027 : dû seulement pour une clôture de juillet à novembre, si la TVA de l'exercice précédent dépasse 1 000 € ;
     - acompte de décembre 2027 : jamais dû.
     Le délai de 3 mois va jusqu'au dernier jour du 3e mois, reporté au jour ouvré suivant : dates du calendrier fiscal 2027
     (https://www.impots.gouv.fr/professionnel/calendrier-fiscal/2027-05 : 31 mai pour une clôture au 28 février ; pages 2027-04, 2027-08 et 2027-11). */
  var MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  var FERIES = ["01-01", "05-01", "05-08", "07-14", "08-15", "11-01", "11-11", "12-25"];
  var ACOMPTE_MINIMUM = 1000;
  function finDeMois(annee, mois) { return new Date(Date.UTC(annee, mois, 0)); }
  function iso(d) { return d.toISOString().slice(0, 10); }
  function ouvre(d) {
    while (d.getUTCDay() % 6 === 0 || FERIES.indexOf(iso(d).slice(5)) >= 0) { d = new Date(d.getTime() + 86400000); }
    return d;
  }

  /* `cloture` : « 2026-12 » (exercice civil, valeur par défaut) ou « 2027-01 » à « 2027-11 ». null si la valeur est illisible. */
  function passage(cloture, mensuel) {
    var m = /^(2026-12|2027-(0[1-9]|1[01]))$/.exec(cloture || "2026-12");
    if (!m) { return null; }
    var civil = m[1] === "2026-12", annee = civil ? 2026 : 2027, mois = civil ? 12 : Number(m[2]);
    var suivant = mois % 12, anneeSuivante = 2027, finTrimestre = mois % 3 === 0;
    var connue = mensuel || finTrimestre, periode = null;
    if (mensuel) { periode = "le mois " + (/^[ao]/.test(MOIS[suivant]) ? "d’" : "de ") + MOIS[suivant] + " " + anneeSuivante; }
    else if (finTrimestre) { periode = "le trimestre du 1er " + MOIS[suivant] + " au " + EA.dateTexte(iso(finDeMois(anneeSuivante, suivant + 3))); }
    return {
      civil: civil, cloture: iso(finDeMois(annee, mois)), formulaire: civil ? "CA12" : "CA12E",
      derniere: civil ? "2027-05-04" : iso(ouvre(finDeMois(annee, mois + 3))),
      /* Clôture en cours de trimestre et déclaration trimestrielle : la source ne dit pas comment découper, on ne l'invente pas. */
      debut: connue ? iso(new Date(Date.UTC(anneeSuivante, suivant, 1))) : null, periode: periode,
      acompteJuillet: !civil && mois >= 7
    };
  }
  var A_CONFIRMER = "Votre clôture tombe en cours de trimestre. La période exacte de la première déclaration est à confirmer avec votre service des impôts.";
  var OU_VERIFIER = "Regardez votre dernière déclaration de TVA. Si c’est une CA12 ou une CA12E, vous déclarez une fois par an. Si c’est une CA3, vous déclarez déjà chaque mois ou chaque trimestre. Votre régime figure aussi dans votre espace professionnel sur impots.gouv.fr.";
  /* Le régime simplifié était réservé aux petits chiffres d'affaires : au-delà du seuil trimestriel, la réponse « oui » est à revoir. */
  var DEJA_MENSUEL = "Avec ce chiffre d’affaires, vous déclarez peut-être déjà la TVA chaque mois. Vérifiez-le sur votre dernière déclaration\u202f: si c’est une CA3, répondez «\u202fNon\u202f», vos dates ne changent pas.";
  function phrasePassage(x) {
    var fin = EA.dateTexte(x.cloture);
    if (x.civil) { return "Votre exercice finit le " + fin + "\u202f: votre première déclaration CA3 porte sur " + x.periode + "."; }
    return "Votre exercice finit le " + fin + "\u202f: vous gardez la déclaration annuelle jusqu’à cette date. " +
      (x.periode ? "Votre première déclaration CA3 porte ensuite sur " + x.periode + "." : A_CONFIRMER);
  }
  function phraseDerniere(x) {
    return "Votre dernière déclaration annuelle (" + x.formulaire + ") est à déposer au plus tard le " + EA.dateTexte(x.derniere) + ".";
  }
  function phraseAcompte(x) {
    return x.acompteJuillet
      ? "L’acompte de juillet 2027 reste dû si la TVA de votre exercice précédent dépasse " + EA.eurosEntiers(ACOMPTE_MINIMUM) + ". Celui de décembre 2027 n’est pas dû."
      : "Aucun acompte n’est à verser en juillet ni en décembre 2027.";
  }

  /* Jour où un seuil est franchi si les ventes de 2027 sont égales tous les jours. Une estimation, pas une date de droit. */
  function jourEstime(total, seuil) { return iso(new Date(Date.UTC(2027, 0, 1 + Math.floor(seuil * 365 / total)))); }

  function calculer(p) {
    if (!Number.isFinite(p.caN1) || p.caN1 < 0 || !Number.isFinite(p.caN) || p.caN < 0) {
      return { erreur: "Indiquez des chiffres d’affaires HT positifs ou nuls." };
    }
    if (!passage(p.cloture, false)) { return { erreur: "Choisissez la fin de votre exercice comptable dans la liste." }; }
    /* Anciens liens et anciens appels : sans réponse à la question, une déclaration par an et un exercice civil. */
    var annuelle = p.annuelle === "non" || p.annuelle === "inconnu" ? p.annuelle : "oui";
    var ventes = p.activite === "ventes";
    var seuilFranchise = ventes ? c("tva_seuil_ventes", 85000) : c("tva_seuil_services", 37500);
    var seuilFranchiseMaj = ventes ? c("tva_seuil_majore_ventes", 93500) : c("tva_seuil_majore_services", 41250);
    var seuilTrimN1 = c("tva_ca3_trimestriel_seuil_n1", 1000000);
    var seuilTrimN = c("tva_ca3_trimestriel_seuil_n", 1100000);

    var regime, titre, resume, actions, etapes = null;
    if (p.caN1 <= seuilFranchise && p.caN <= seuilFranchiseMaj) {
      regime = "franchise";
      titre = "Franchise en base de TVA (pas de CA3 sauf option)";
      resume = "Votre chiffre d’affaires reste sous les seuils de franchise (" + EA.eurosEntiers(seuilFranchise) + " en 2026 et " + EA.eurosEntiers(seuilFranchiseMaj) + " en 2027). La suppression du régime simplifié ne vous oblige pas à déclarer la TVA tant que vous restez en franchise.";
      actions = [
        "À partir du 1er janvier 2027, portez sur vos factures la mention «\u202fTVA non applicable, art. L. 233-3 du code des impositions sur les biens et services (CIBS)\u202f». L’ancienne référence à l’article 293 B du CGI reste possible jusqu’au 30 juin 2028.",
        "Surveillez le franchissement du seuil majoré (" + EA.eurosEntiers(seuilFranchiseMaj) + ") en cours d’année\u202f: au-delà, vous basculez en CA3 trimestrielle dès le jour du dépassement.",
        "Vérifiez votre plateforme agréée pour la réception de factures électroniques (obligatoire depuis septembre 2026) et l’émission PME (1er septembre 2027)."
      ];
    } else if (p.caN1 <= seuilTrimN1 && p.caN <= seuilTrimN) {
      regime = "ca3_trimestriel";
      titre = "Régime réel normal, déclaration CA3 trimestrielle";
      resume = "Votre chiffre d’affaires hors taxes ne dépasse ni " + EA.eurosEntiers(seuilTrimN1) + " en 2026, ni " + EA.eurosEntiers(seuilTrimN) + " en 2027\u202f: une déclaration CA3 par trimestre suffit (l’ancien critère des 4\u202f000\u00a0€ de TVA due est abrogé).";
      actions = [
        annuelle === "non"
          ? "Si vous déclarez aujourd’hui la TVA chaque mois, vous pouvez demander le rythme trimestriel à votre service des impôts."
          : "Aucune démarche si vous étiez au régime simplifié\u202f: l’administration vous fait passer elle-même au nouveau rythme, " + (annuelle === "inconnu" ? "à une date qui dépend de votre clôture." : passage(p.cloture).civil ? "le 1er janvier 2027." : "après votre clôture."),
        "Adaptez votre tenue comptable\u202f: quatre déclarations CA3 par an.",
        p.creditTva
          ? "Conseil trésorerie\u202f: puisque vous êtes régulièrement en crédit de TVA, demandez l’option pour la CA3 mensuelle via votre messagerie sécurisée impots.gouv.fr afin d’accélérer vos remboursements."
          : "Si vous préférez lisser votre trésorerie chaque mois, l’option pour la CA3 mensuelle reste ouverte sur simple demande dans l’espace professionnel impots.gouv.fr."
      ];
    } else {
      regime = "ca3_mensuel";
      titre = "Régime réel normal, déclaration CA3 mensuelle obligatoire";
      resume = "Votre chiffre d’affaires dépasse le plafond du régime trimestriel (" + EA.eurosEntiers(seuilTrimN1) + " en 2026 ou " + EA.eurosEntiers(seuilTrimN) + " en 2027)\u202f: la déclaration CA3 mensuelle est obligatoire.";
      actions = [
        "Prévoyez une déclaration chaque mois. Votre date exacte de dépôt figure dans votre espace professionnel sur impots.gouv.fr.",
        "Contrôlez la piste d’audit fiable et la conformité de votre plateforme agréée pour la facturation électronique et l’e-reporting."
      ];
    }

    /* Seuil de 2026 respecté, seuil de 2027 dépassé : le rythme ne change qu’au dépassement, pas le 1er janvier (règle citée dans la FAQ de la page). */
    var bascule = p.caN1 <= seuilFranchise && p.caN > seuilFranchiseMaj ? "franchise" : p.caN1 <= seuilTrimN1 && p.caN > seuilTrimN ? "mensuel" : null, estime = null, estimeMensuel = null;
    if (bascule === "mensuel") {
      estime = jourEstime(p.caN, seuilTrimN);
      /* Seuil franchi avant la clôture d’un exercice décalé : la déclaration annuelle courait encore, la première CA3 est déjà mensuelle. */
      var exercice = annuelle === "oui" ? passage(p.cloture, false) : null;
      if (exercice && !exercice.civil && estime <= exercice.cloture) { bascule = estime = null; }
    }
    if (bascule === "mensuel") {
      var mois = Number(estime.slice(5, 7)) - 1, premier = mois - mois % 3;
      titre = "Régime réel normal, déclaration CA3 trimestrielle puis mensuelle";
      resume = "Votre chiffre d’affaires de 2026 ne dépasse pas " + EA.eurosEntiers(seuilTrimN1) + "\u202f: vous commencez avec une déclaration CA3 par trimestre. Elle devient mensuelle quand " + EA.eurosEntiers(seuilTrimN) +
        " sont dépassés en 2027. La première déclaration mensuelle porte sur le mois du dépassement et reprend les opérations depuis le premier jour du trimestre. Avec des ventes régulières toute l’année, ce serait vers " + MOIS[mois] + " 2027, avec une reprise depuis le 1er\u00a0" + MOIS[premier] + ". C’est une estimation.";
      actions = ["Suivez votre total de 2027 chaque mois. Le mois où il dépasse " + EA.eurosEntiers(seuilTrimN) + ", passez à la déclaration mensuelle."].concat(actions.slice(1));
    } else if (bascule === "franchise") {
      estime = jourEstime(p.caN, seuilFranchiseMaj);
      /* Les deux seuils de 2027 dépassés : le rythme mensuel ne commence qu’au mois où le second l’est. Dans le même mois, il est mensuel d’emblée. */
      if (regime === "ca3_mensuel") { estimeMensuel = jourEstime(p.caN, seuilTrimN); }
      var enDeuxTemps = estimeMensuel && estimeMensuel.slice(0, 7) !== estime.slice(0, 7);
      titre = "Franchise en base de TVA, puis TVA dès le dépassement";
      resume = "Votre chiffre d’affaires de 2026 ne dépasse pas " + EA.eurosEntiers(seuilFranchise) + "\u202f: vous commencez 2027 sans facturer la TVA, sauf si vous avez choisi de la facturer. Elle est due dès le jour où " + EA.eurosEntiers(seuilFranchiseMaj) +
        " sont dépassés, avec une déclaration CA3 par " + (enDeuxTemps ? "trimestre, puis par mois quand " + EA.eurosEntiers(seuilTrimN) + " sont dépassés" : regime === "ca3_mensuel" ? "mois" : "trimestre") +
        ". Avec des ventes régulières toute l’année, ce serait vers le " + EA.dateTexte(estime) + (enDeuxTemps ? ", puis vers " + MOIS[Number(estimeMensuel.slice(5, 7)) - 1] + " pour le rythme mensuel" : "") + ". C’est une estimation.";
      actions = ["Suivez votre total de 2027. Dès le jour où il dépasse " + EA.eurosEntiers(seuilFranchiseMaj) + ", vos factures doivent porter la TVA.",
        "Préparez avant ce jour vos modèles de facture et vos prix avec TVA."]
        .concat(enDeuxTemps ? ["Le mois où votre total dépasse " + EA.eurosEntiers(seuilTrimN) + ", passez à la déclaration mensuelle. La première reprend les opérations depuis le début du trimestre."] : [], actions.slice(1));
    }

    if (annuelle === "oui") {
      etapes = passage(p.cloture, regime === "ca3_mensuel" && !bascule);
      /* TVA facturée par choix, exercice décalé et second seuil franchi avant la clôture : là aussi, la première CA3 est déjà mensuelle. */
      if (bascule === "franchise" && estimeMensuel && !etapes.civil && estimeMensuel <= etapes.cloture) { etapes = passage(p.cloture, true); }
      if (regime === "ca3_mensuel" && bascule !== "franchise") { actions.unshift(DEJA_MENSUEL); }
    }

    return {
      annuelle: annuelle, passage: etapes, bascule: bascule, estime: estime, estimeMensuel: enDeuxTemps ? estimeMensuel : null,
      regime: regime, titre: titre, resume: resume, actions: actions, saisie: p,
      seuils: { franchise: seuilFranchise, franchiseMajore: seuilFranchiseMaj, trimestreN1: seuilTrimN1, trimestreN: seuilTrimN }
    };
  }

  function reponse(r) {
    if (r.regime === "franchise") { return "TVA en 2027\u202f: franchise en base, pas de déclaration CA3"; }
    if (r.bascule === "franchise") { return "TVA due en 2027, dès le jour où " + EA.eurosEntiers(r.seuils.franchiseMajore) + " sont dépassés"; }
    if (r.bascule === "mensuel") {
      return (r.passage && !r.passage.civil ? "Après le " + EA.dateTexte(r.passage.cloture) : "TVA en 2027") + "\u202f: CA3 par trimestre, puis par mois";
    }
    if (r.passage && !r.passage.civil) { return "Après le " + EA.dateTexte(r.passage.cloture) + "\u202f: une déclaration de TVA par " + (r.regime === "ca3_mensuel" ? "mois" : "trimestre"); }
    return r.regime === "ca3_trimestriel" ? "TVA en 2027\u202f: une déclaration CA3 par trimestre" : "TVA en 2027\u202f: une déclaration CA3 par mois";
  }

  function origines(r) {
    var S = r.seuils, ventes = r.saisie.activite === "ventes";
    function ligne(libelle, montant, seuil, cle) {
      return { libelle: libelle, calcul: EA.eurosEntiers(montant) + (montant > seuil ? "\u202f: au-dessus de " : "\u202f: ne dépasse pas ") + EA.eurosEntiers(seuil), cle: cle };
    }
    var lignes = [
      ligne("Franchise, 2026", r.saisie.caN1, S.franchise, ventes ? "tva_seuil_ventes" : "tva_seuil_services"),
      ligne("Franchise, 2027", r.saisie.caN, S.franchiseMajore, ventes ? "tva_seuil_majore_ventes" : "tva_seuil_majore_services")
    ];
    if (r.regime !== "franchise") {
      lignes.push(ligne("Déclaration trimestrielle, 2026", r.saisie.caN1, S.trimestreN1, "tva_ca3_trimestriel_seuil_n1"));
      lignes.push(ligne("Déclaration trimestrielle, 2027", r.saisie.caN, S.trimestreN, "tva_ca3_trimestriel_seuil_n"));
    }
    if (r.bascule) {
      lignes.push({ libelle: "Date probable du dépassement", calcul: EA.eurosEntiers(r.bascule === "franchise" ? S.franchiseMajore : S.trimestreN) + " atteints vers le " + EA.dateTexte(r.estime) + ", pour " + EA.eurosEntiers(r.saisie.caN) + " sur l’année",
        hypothese: "Hypothèse\u202f: les mêmes ventes chaque jour, du 1er janvier au 31 décembre 2027" });
      if (r.estimeMensuel) {
        lignes.push({ libelle: "Passage probable au rythme mensuel", calcul: EA.eurosEntiers(S.trimestreN) + " atteints vers le " + EA.dateTexte(r.estimeMensuel),
          hypothese: "Hypothèse\u202f: les mêmes ventes chaque jour, du 1er janvier au 31 décembre 2027" });
      }
    }
    lignes.push({ libelle: "Fin du régime simplifié", calcul: "À partir du " + EA.dateTexte(EA.c("tva_fin_rsi_date").valeur) + (r.passage && !r.passage.civil ? ", après la clôture de votre exercice en cours" : ""), cle: "tva_fin_rsi_date" });
    if (r.passage) {
      lignes.push({ libelle: "Dernière déclaration annuelle", calcul: "Clôture le " + EA.dateTexte(r.passage.cloture) + (r.passage.civil ? "\u202f: " : ", trois mois de délai\u202f: ") + EA.dateTexte(r.passage.derniere),
        hypothese: "Règle et calendrier 2027 lus sur impots.gouv.fr le 23 décembre 2026" });
    }
    return lignes;
  }

  /* Le passage en deux ou trois phrases, la même chose pour le dossier et pour le client. */
  function phrasesPassage(r) {
    if (r.passage) { return [phrasePassage(r.passage), phraseDerniere(r.passage) + " " + phraseAcompte(r.passage)]; }
    if (r.annuelle === "inconnu") { return ["La date du changement dépend de votre façon de déclarer aujourd’hui. " + OU_VERIFIER]; }
    return ["Vous ne déclarez pas la TVA une fois par an\u202f: la fin du régime simplifié ne change pas vos dates."];
  }

  /* Explication à remettre au client : le rythme des déclarations, la date du passage, puis ce qui le ferait changer. */
  function lectureClient(r) {
    var S = r.seuils, p = r.saisie, titre, phrases, passer = phrasesPassage(r);
    var situation = "Votre chiffre d’affaires hors taxes est de " + EA.eurosEntiers(p.caN1) + " en 2026 et de " + EA.eurosEntiers(p.caN) + " en 2027.";
    var verifier = ["Le chiffre d’affaires définitif des deux années, hors taxes."];
    var debut = r.passage && !r.passage.civil ? "Après votre clôture du " + EA.dateTexte(r.passage.cloture) + "," : "En 2027,";
    if (r.regime === "franchise") {
      titre = "En 2027, vous n’avez toujours pas de TVA à facturer.";
      phrases = [situation + " Vous restez sous les seuils de la franchise.",
        "Le régime simplifié disparaît. Cela ne change rien pour vous tant que vous restez sous ces seuils et que vous n’avez pas choisi de facturer la TVA.",
        "Il reste " + EA.eurosEntiers(S.franchiseMajore - p.caN) + " avant " + EA.eurosEntiers(S.franchiseMajore) + ". Au-delà, la TVA est due dès le jour du dépassement, avec une déclaration tous les trois mois."];
      if (r.passage) { phrases.push("Si vous facturez la TVA par choix, vos dates dépendent de votre exercice. " + passer.join(" ")); }
    } else if (r.bascule === "franchise") {
      titre = "En 2027, vous facturez la TVA à partir du jour où vous dépassez " + EA.eurosEntiers(S.franchiseMajore) + ".";
      phrases = [situation + " En 2026, vous restez sous " + EA.eurosEntiers(S.franchise) + "\u202f: l’année 2027 commence sans TVA à facturer.",
        "Dès le jour où le total de 2027 dépasse " + EA.eurosEntiers(S.franchiseMajore) + ", la TVA est due, avec une déclaration " + (r.estimeMensuel ? "tous les trois mois, puis chaque mois à partir du mois où " + EA.eurosEntiers(S.trimestreN) + " sont dépassés." : r.regime === "ca3_mensuel" ? "chaque mois." : "tous les trois mois."),
        "Avec des ventes régulières toute l’année, ce serait vers le " + EA.dateTexte(r.estime) + (r.estimeMensuel ? ", puis vers " + MOIS[Number(r.estimeMensuel.slice(5, 7)) - 1] + " pour le rythme mensuel" : "") + ". C’est une estimation\u202f: suivez votre total réel."];
      if (r.passage) { phrases.push("Si vous facturez déjà la TVA par choix, vos dates dépendent de votre exercice. " + passer.join(" ")); }
    } else if (r.bascule === "mensuel") {
      titre = debut + " vous déclarez la TVA tous les trois mois, puis tous les mois après le dépassement.";
      phrases = [situation + " En 2027, il dépasse " + EA.eurosEntiers(S.trimestreN) + "\u202f: la déclaration devient mensuelle à partir du mois du dépassement.",
        "La première déclaration mensuelle reprend les opérations depuis le début du trimestre. Avec des ventes régulières toute l’année, ce serait vers " + MOIS[Number(r.estime.slice(5, 7)) - 1] + " 2027. C’est une estimation\u202f: suivez votre total réel."].concat(passer);
      if (r.passage) { verifier.push("Votre rythme actuel. Avec ce chiffre d’affaires, vous déclarez peut-être déjà la TVA chaque mois\u202f: dans ce cas, vos dates ne changent pas."); }
    } else if (r.regime === "ca3_trimestriel") {
      titre = debut + " vous déclarez la TVA tous les trois mois.";
      phrases = [situation, passer[0],
        r.passage ? passer[1] + " Le changement est automatique\u202f: vous n’avez aucune démarche à faire." : "Le rythme est de quatre déclarations par an.",
        "La déclaration devient mensuelle au-delà de " + EA.eurosEntiers(S.trimestreN1) + " en 2026, ou de " + EA.eurosEntiers(S.trimestreN) + " en 2027. En cas de dépassement en cours d’année, elle commence au titre du mois du dépassement et reprend les opérations depuis le début du trimestre."];
      verifier.push(p.creditTva ? "L’intérêt d’une déclaration mensuelle, possible sur demande\u202f: elle peut accélérer vos remboursements de TVA."
        : "Le rythme qui vous convient\u202f: une déclaration mensuelle reste possible sur demande.");
    } else {
      titre = debut + " vous déclarez la TVA tous les mois.";
      phrases = [situation + " " +
        (p.caN1 > S.trimestreN1 ? "En 2026, il dépasse " + EA.eurosEntiers(S.trimestreN1) + "\u202f: la déclaration mensuelle est obligatoire."
          : "En 2027, il dépasse " + EA.eurosEntiers(S.trimestreN) + "\u202f: la déclaration mensuelle est obligatoire."),
        "La déclaration tous les trois mois est réservée aux entreprises qui ne dépassent pas " + EA.eurosEntiers(S.trimestreN1) + " en 2026 et " + EA.eurosEntiers(S.trimestreN) + " en 2027."].concat(passer);
      if (r.passage) { verifier.push("Votre rythme actuel. Avec ce chiffre d’affaires, vous déclarez peut-être déjà la TVA chaque mois\u202f: dans ce cas, vos dates ne changent pas."); }
    }
    if (r.passage && !r.passage.debut) { verifier.push("La période de votre première déclaration, avec votre service des impôts."); }
    verifier.push("La plateforme choisie pour recevoir les factures électroniques.");
    return { titre: titre, paragraphes: phrases, verifier: verifier, reserve: "Réponse indicative d’après les seuils vérifiés le " + EA.dateTexte(EA.c("tva_ca3_trimestriel_seuil_n1").verifie_le) + ". Elle ne remplace pas l’étude de votre dossier." };
  }

  /* Le passage dans le temps. Sans période certaine, la frise s'arrête aux deux dates connues. */
  function frise(r) {
    var x = r.passage, jalons = [{ date: x.cloture, nom: "Fin de votre exercice" }];
    if (x.debut) { jalons.push({ date: x.debut, nom: "Votre première période de déclaration CA3 commence", cle: true }); }
    jalons.push({ date: x.derniere, nom: "Dernière déclaration annuelle, au plus tard" });
    return { type: "frise", titre: r.regime === "franchise" || r.bascule === "franchise" ? "Votre passage, si vous avez choisi de facturer la TVA" : "Votre passage au nouveau rythme", jalons: jalons, note: x.debut ? undefined : A_CONFIRMER };
  }

  /* Les deux années qui décident du rythme, face à leurs seuils. Le seuil de franchise disparaît quand il ne joue plus. */
  function figures(r) {
    if (r.erreur) { return null; }
    var S = r.seuils, franchise = r.regime === "franchise", mois = r.regime === "ca3_mensuel" && r.bascule !== "franchise";
    function jauge(titre, montant, bas, haut) {
      var seuils = mois ? [] : [{ x: bas, nom: "Au-delà, fin de la franchise de TVA" }];
      if (!franchise) { seuils.push({ x: haut, nom: "Au-delà, une déclaration par mois" }); }
      return { type: "jauge", titre: titre, nom: "Chiffre d’affaires HT", valeur: montant, seuils: seuils };
    }
    var jauges = [jauge("Votre chiffre d’affaires de 2026 face " + (franchise || mois ? "au seuil" : "aux seuils"), r.saisie.caN1, S.franchise, S.trimestreN1),
      jauge("Votre chiffre d’affaires de 2027 face " + (franchise || mois ? "au seuil" : "aux seuils"), r.saisie.caN, S.franchiseMajore, S.trimestreN)];
    return r.passage ? [frise(r)].concat(jauges) : jauges;
  }

  function etapes(x) {
    return [["Fin de votre exercice", EA.dateTexte(x.cloture) + "."],
      ["Dernière déclaration annuelle (" + x.formulaire + ")", "au plus tard le " + EA.dateTexte(x.derniere) + "."],
      ["Première déclaration CA3", x.periode ? "pour " + x.periode + ". Sa date de dépôt figure dans votre espace professionnel." : A_CONFIRMER],
      ["Acomptes de 2027", phraseAcompte(x)]];
  }

  /* La frise montre déjà les dates : la liste, avec les acomptes, se déplie. La vue client a déjà son volet. */
  var datesOuvertes = false;
  function plierDates(liste) {
    if (window.EA_LIEN_CLIENT && window.EA_LIEN_CLIENT.vue) { return liste; }
    var volet = EA.el("details", { "class": "origines" }, EA.el("summary", null, "Vos dates en détail, acomptes compris"), liste);
    volet.open = datesOuvertes;
    volet.addEventListener("toggle", function () { if (volet.isConnected) { datesOuvertes = volet.open; } });
    return volet;
  }

  function rendre(r) {
    var zone = document.getElementById("resultat-contenu");
    if (r.erreur) {
      zone.textContent = "";
      var p = document.createElement("p");
      p.className = "alerte";
      p.setAttribute("role", "alert");
      p.textContent = r.erreur;
      zone.appendChild(p);
    } else {
      EA.remplacer(zone, [
        EA.el("p", { "class": "grand" }, reponse(r)),
        EA.el("p", null, EA.el("strong", null, r.titre + "."), " " + r.resume),
        EA.el("h3", null, r.passage ? "Votre passage au nouveau rythme" : r.annuelle === "inconnu" ? "Où vérifier votre régime actuel" : "Vos dates ne changent pas"),
        r.passage && (r.regime === "franchise" || r.bascule === "franchise") ? EA.el("p", null, "Vous déclarez la TVA alors que votre chiffre d’affaires permet de ne pas la facturer\u202f: vous avez sans doute choisi de la facturer. Si vous gardez ce choix, voici vos dates.") : null,
        r.passage ? plierDates(EA.el("ul", null, etapes(r.passage).map(function (e) { return EA.el("li", null, EA.el("strong", null, e[0] + "\u202f: "), e[1]); })))
          : EA.el("p", null, phrasesPassage(r)[0]),
        EA.el("h3", null, "Actions à engager"),
        EA.el("ul", null, r.actions.map(function (a) { return EA.el("li", null, a); }))
      ]);
      if (window.EA_LECTURE && window.EA_LECTURE.presenter) {
        window.EA_LECTURE.presenter(zone, { figure: figures(r), origines: origines(r), client: lectureClient(r) });
      }
    }
    var res = document.getElementById("resultat");
    res.hidden = false;
    res.focus();
  }

  document.addEventListener("DOMContentLoaded", function () {
    var form = document.getElementById("formulaire");
    if (!form) { return; }
    /* La clôture ne sert qu'à ceux qui déclarent une fois par an : sinon la question disparaît. */
    var annuelle = document.getElementById("annuelle"), cloture = document.getElementById("cloture");
    function montrer() {
      var champ = cloture && cloture.closest ? cloture.closest(".champ") : null;
      if (champ) { champ.hidden = annuelle.value !== "oui"; }
    }
    if (annuelle && annuelle.addEventListener) {
      annuelle.addEventListener("change", montrer);
      annuelle.addEventListener("input", montrer);
      montrer();
    }
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      rendre(calculer({
        activite: document.getElementById("activite").value,
        caN1: Number(document.getElementById("ca_n1").value.replace(",", ".")),
        caN: Number(document.getElementById("ca_n").value.replace(",", ".")),
        annuelle: annuelle ? annuelle.value : undefined,
        cloture: cloture ? cloture.value : undefined,
        creditTva: document.getElementById("credit_tva").value === "oui"
      }));
    });
  });

  window.EA_EXEMPLES = [
    { label: "Services · 30 k€", valeurs: { activite: "services", ca_n1: "30000", ca_n: "32000", annuelle: "non" } },
    { label: "PME · 950 k€ à 1,2 M€", valeurs: { ca_n1: "950000", ca_n: "1200000", annuelle: "non" } },
    { label: "PME · 1,4 M€", valeurs: { ca_n1: "1400000", ca_n: "1500000", annuelle: "non" } }
  ];
  window.EA_TVA_2027 = { calculer: calculer, passage: passage, reponse: reponse, origines: origines, lectureClient: lectureClient, figures: figures };
  function bornes(id) {
    return function (lire) { var x = Number(lire(id)); return [0, [1500000, 5000000].filter(function (m) { return x <= m; })[0] || Math.ceil(x), 5000]; };
  }
  window.EA_CURSEURS = { ca_n1: bornes("ca_n1"), ca_n: bornes("ca_n") };
})();
