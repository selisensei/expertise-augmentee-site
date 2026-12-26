/* « Facture impayée : que faire et quoi écrire ? » : prochaine étape, lettre du bon stade, voies possibles ensuite.
   Les pénalités viennent du moteur de penalites-retard.js : aucune règle de calcul n’est recopiée ici.
   Procédures : fiches officielles Service Public Entreprendre lues le 23/12/2026 (A19195, F39671, F38156, F38307, F38432, F38586, F23211, F23386). */
(function () {
  "use strict";
  var EA = window.EA, PENALITES = window.EA_PENALITES;
  var FICHE = "https://entreprendre.service-public.gouv.fr/vosdroits/";
  var SOURCES = {
    amiable: [FICHE + "F38586", "Relance et mise en demeure"],
    sansJuge: [FICHE + "F39671", "Créances commerciales incontestées"],
    injonction: [FICHE + "F38156", "Injonction de payer"],
    petites: [FICHE + "F38307", "Petites créances, 5 000 € au plus"],
    assignation: [FICHE + "F38432", "Assignation en paiement"],
    contribution: ["https://bofip.impots.gouv.fr/bofip/6037-PGP.html/identifiant=BOI-ENR-TIM-20-90-20260812", "Contribution pour l’aide juridique, BOFiP"],
    quadriennale: ["https://www.senat.fr/questions/base/2021/qSEQ210824242.html", "Prescription des dettes publiques, réponse du ministère au Sénat"],
    particulier: ["https://www.service-public.gouv.fr/particuliers/vosdroits/F1746", "Recouvrement de dettes"],
    administration: [FICHE + "F23386", "Demander le paiement d’un marché public"],
    moratoires: ["https://entreprendre.service-public.gouv.fr/simulateur/calcul/interets-moratoires", "Simulateur officiel des intérêts moratoires"]
  };
  var PETITE_CREANCE = 5000;
  var PRESCRIPTION = { pro: 5, particulier: 2 };

  /* La procédure sans juge et le tribunal de commerce supposent une dette commerciale des deux côtés : ce que vous facturez, et qui est votre client. */
  function dette(p) { return p.client === "pro" && p.nature === "commerciale" && (p.statut || "oui") === "oui"; }
  /* Dette d'une administration : 4 ans à partir du 1er janvier qui suit l'année où elle est née. L'année de l'échéance donne la date la plus tardive. */
  function limitePublique(echeance) { return (+echeance.slice(0, 4) + 5) + "-01-01"; }
  function joursTexte(n) { return n + "\u00a0jour" + (n > 1 ? "s" : ""); }
  function finSemestre(s) { return s.slice(0, 4) + (s.slice(5) === "1" ? "-06-30" : "-12-31"); }
  function nomSemestre(s) { return (s.slice(5) === "1" ? "1er" : "2e") + " semestre " + s.slice(0, 4); }
  function decaler(iso, annees, jours) {
    var p = iso.split("-");
    return new Date(Date.UTC(+p[0] + annees, +p[1] - 1, +p[2] + jours)).toISOString().slice(0, 10);
  }

  /* Le découpage en jours et le contrôle de la saisie viennent du même moteur, à taux nul. */
  function compter(p) {
    return PENALITES.calculer({ montant: p.montant, echeance: p.echeance, paiement: p.jour, mode: "contrat", tauxContrat: 0 });
  }
  function manquants(p) {
    var connus = EA.tauxParSemestre("refi"), r = compter(p);
    if (r.erreur || p.client !== "pro" || Number.isFinite(p.tauxContrat)) { return []; }
    return r.lignes.map(function (g) { return g.semestre; }).filter(function (s) { return !connus[s]; });
  }

  /* Sommes en plus de la facture, entre professionnels seulement.
     Taux de la Banque centrale européenne absent : on arrête le compte au dernier semestre connu, et on le dit. */
  function sommes(p) {
    if (p.client !== "pro") { return null; }
    var q = { montant: p.montant, echeance: p.echeance, paiement: p.jour, mode: Number.isFinite(p.tauxContrat) ? "contrat" : "legal",
      tauxContrat: p.tauxContrat, bceSaisi: p.bceSaisi, bceUnique: false };
    var r = PENALITES.calculer(q);
    if (!r.erreur) { return { p: q, r: r, complet: true, bas: PENALITES.sousPlancher(q, r) }; }
    var absents = manquants(p), arret = null;
    if (!absents.length) { return { erreur: r.erreur }; }
    compter(p).lignes.every(function (g) {
      if (absents.indexOf(g.semestre) >= 0) { return false; }
      arret = finSemestre(g.semestre);
      return true;
    });
    if (!arret) { return { absents: absents, indemnite: EA.c("indemnite_forfaitaire").valeur }; }
    q.paiement = arret;
    return { p: q, r: PENALITES.calculer(q), complet: false, arret: arret, absents: absents, bas: false };
  }

  function etape(p) {
    var r = compter(p);
    if (r.erreur) { return { erreur: r.erreur }; }
    if (p.client !== "administration" && !PRESCRIPTION[p.client]) { return { erreur: "Choisissez votre client." }; }
    var pro = p.client === "pro", e = { jours: r.jours, client: p.client };
    if (r.jours === 0) {
      e.code = "attendre";
      e.titre = "N’envoyez rien encore : la facture peut être payée jusqu’au " + EA.dateTexte(p.echeance) + " inclus.";
      e.pourquoi = "Profitez-en pour vérifier que votre client a bien reçu la facture et qu’elle porte la bonne adresse et le bon numéro de commande.";
      return e;
    }
    var publique = p.client === "administration", ans = publique ? 4 : PRESCRIPTION[p.client], limite = publique ? limitePublique(p.echeance) : decaler(p.echeance, ans, 0);
    if (limite && p.jour >= limite) {
      e.code = "prescrit";
      if (publique) {
        e.titre = "Demandez d’abord à un avocat si vous pouvez encore réclamer : la dette semble prescrite depuis le " + EA.dateTexte(limite) + ".";
        e.pourquoi = "En droit public, une administration ne paie plus une dette vieille de 4 ans, comptés à partir du 1er janvier qui suit l’année où elle est née. Une réclamation écrite envoyée à temps a pu faire repartir ce délai : apportez tout le dossier.";
        e.source = "quadriennale";
        return e;
      }
      e.titre = "Demandez d’abord à un avocat si vous pouvez encore agir : l’échéance date de " + ans + " ans ou plus.";
      e.pourquoi = "Passé un certain temps, le juge ne peut plus être saisi : c’est la prescription. La fiche officielle indique " +
        (pro ? "5 ans entre commerçants, ou entre un commerçant et un non-commerçant." : "2 ans entre un professionnel et un particulier.") + " Des événements ont pu modifier ce délai : apportez tout le dossier.";
      e.source = "assignation";
      return e;
    }
    if (publique && p.jour >= decaler(limite, -1, -183)) {
      e.alerte = "Le temps presse : une dette d’administration s’éteint après 4 ans, comptés à partir du 1er janvier qui suit l’année où elle est née. Pour cette échéance, c’est au plus tard le " + EA.dateTexte(limite) + ", et un an plus tôt si la prestation date de l’année précédente. Une réclamation écrite fait repartir ce délai : envoyez-la sans attendre et gardez-en la preuve.";
    } else if (!publique && p.jour >= decaler(limite, 0, -183)) {
      e.alerte = "Le temps presse : la fiche officielle fixe à " + ans + " ans le temps pour saisir le juge, soit autour du " + EA.dateTexte(limite) + " pour cette échéance. Faites vérifier la date exacte sans attendre.";
    }
    if (p.contestee) {
      e.code = p.relances === "demeure" ? "trancher" : "desaccord";
      e.titre = e.code === "trancher" ? "Faites trancher le désaccord : prenez conseil avant une assignation en paiement." : "Réglez d’abord le désaccord : une relance de plus ne suffira pas.";
      e.pourquoi = "La procédure sans juge et l’injonction de payer visent une somme que le client ne peut pas raisonnablement contester. Demandez-lui par écrit ce qu’il conteste, puis répondez avec vos preuves.";
      e.lettre = e.code === "trancher" ? null : "desaccord";
      e.source = e.code === "trancher" ? "assignation" : "amiable";
      return e;
    }
    if (p.client === "administration") {
      e.code = "administration";
      e.titre = "Vérifiez la facture dans Chorus Pro, puis réclamez le paiement par écrit.";
      e.pourquoi = "Les règles diffèrent pour un acheteur public. Un retard donne droit à des intérêts moratoires, c’est-à-dire des intérêts de retard propres aux marchés publics, et à une indemnité de 40 €, sans rappel de votre part.";
      e.lettre = "administration";
      e.source = "administration";
      return e;
    }
    e.code = { aucune: "rappel", rappel: "relance", relance: "demeure", demeure: "voies" }[p.relances] || "rappel";
    e.source = "amiable";
    if (e.code === "rappel") {
      e.titre = "Envoyez maintenant un rappel aimable.";
      e.pourquoi = "Beaucoup de retards viennent d’un oubli ou d’une facture égarée. Un message court suffit souvent, accompagné d’une copie de la facture.";
    } else if (e.code === "relance") {
      e.titre = pro ? "Envoyez une relance ferme, avec les sommes dues pour le retard." : "Envoyez une relance ferme, avec une date limite de paiement.";
      e.pourquoi = "Votre rappel n’a pas suffi. Fixez une date et annoncez la suite. Aucune relance n’est obligatoire : vous pouvez aussi passer tout de suite à la mise en demeure.";
    } else if (e.code === "demeure") {
      e.titre = "Envoyez une mise en demeure, en lettre recommandée avec accusé de réception.";
      e.pourquoi = "C’est la demande officielle de payer. Elle n’est pas toujours obligatoire, mais elle fait partie des pièces à joindre si vous saisissez ensuite le tribunal.";
    } else {
      e.lettre = null;
      e.titre = dette(p) ? "Voyez un commissaire de justice : la procédure sans juge semble possible."
        : p.montant <= PETITE_CREANCE ? "Choisissez entre un accord par commissaire de justice et l’injonction de payer."
          : p.statut === "artisan" ? "Demandez une injonction de payer au tribunal de commerce." : "Demandez une injonction de payer au tribunal judiciaire.";
      e.pourquoi = "La demande amiable n’a rien donné. Il vous faut maintenant un titre exécutoire, le document qui permet une saisie.";
      e.source = pro ? (dette(p) ? "sansJuge" : "injonction") : "particulier";
      return e;
    }
    e.lettre = e.code;
    return e;
  }

  /* Ce qui reste possible quand la mise en demeure est restée sans effet. */
  function voies(p) {
    var e = etape(p), liste = [];
    if (e.code === "trancher") {
      var accord = p.montant <= PETITE_CREANCE ? ["Jusqu’à 5 000 €, devant le tribunal judiciaire, vous devez d’abord tenter un accord : conciliation, médiation ou procédure participative avec avocats."] : [];
      return [{ nom: "L’assignation en paiement", source: "assignation", points: ["Le juge entend les deux parties, examine les preuves, puis tranche.",
        "Il faut prouver la dette et montrer que la demande amiable a échoué.", "Un avocat est obligatoire au-delà de 10 000 €.", "Devant le tribunal judiciaire, une contribution de 50\u00a0€ pour l’aide juridique est due en principe, sauf cas d’exonération.", "Elle n’est pas possible contre une entreprise en redressement ou en liquidation judiciaire."].concat(accord) }];
    }
    if (e.code !== "voies") { return liste; }
    var commerciale = dette(p);
    if (commerciale) {
      liste.push({ nom: "La procédure sans juge, ouverte depuis le 19 décembre 2026", source: "sansJuge", points: [
        "Pour qui : une facture échue et non contestée, entre commerçants ou née d’un acte de commerce, sans limite de montant.",
        "Un commissaire de justice remet au client un commandement de payer. Le client a 1 mois pour payer, demander un délai ou contester.",
        "Sans réponse, il attend encore 8 jours, puis constate par écrit que rien n’est contesté. Il a ensuite 3 mois pour demander au greffe la force exécutoire.",
        "Ce document doit être remis au client dans les 6 mois. Le client peut encore s’y opposer pendant 1 mois : l’affaire va alors au tribunal.",
        "Coût : 31,74 € pour le commandement, 22,77 € pour le constat, 13,66 € pour la demande au greffe et 17,40 € pour le greffe. Ces frais sont à la charge du client. La fiche ne dit pas si ces tarifs sont hors taxes.",
        "Si le client conteste dans le mois, cette procédure s’arrête. Vous pouvez alors saisir le tribunal."] });
    } else if (p.montant <= PETITE_CREANCE) {
      liste.push({ nom: "La procédure des petites créances, 5 000 € au plus", source: "petites", points: [
        "Un commissaire de justice invite votre client à trouver un accord. Sans réponse en 1 mois, c’est un refus.",
        "En cas d’accord, il délivre un titre exécutoire, sans juge.",
        "Coût pour vous : 14,92 € TTC de dépôt, 29,76 € TTC pour le titre s’il y a accord, plus une part des sommes encaissées."] });
    }
    liste.push({ nom: "L’injonction de payer", source: "injonction", points: [
      "Vous déposez une demande avec vos preuves. Le juge décide sur dossier, sans audience, et l’avocat n’est pas obligatoire.",
      commerciale || p.statut === "artisan" ? "Où : au tribunal de commerce, ou tribunal des activités économiques, du siège de votre client. Frais de greffe : 33,47 €."
        : "Où : en principe au tribunal judiciaire du siège ou du domicile de votre client. Pas de frais de greffe.",
      "Si le juge accepte, vous avez 3 mois pour faire remettre sa décision au client par un commissaire de justice, à vos frais.",
      "Le client a 1 mois pour s’y opposer. Sans avis d’opposition 2 mois après cette remise, vous pouvez demander une saisie."] });
    if (p.client === "pro" && p.statut === "artisan" && p.nature === "commerciale") {
      liste[liste.length - 1].points.push("Votre client est artisan : demandez au commissaire de justice si la procédure sans juge, ouverte le 19 décembre 2026, peut aussi s’appliquer.");
    }
    return liste;
  }

  /* Lettres : aucun nom demandé, tout ce qui identifie quelqu’un reste entre crochets. */
  function lignesSommes(s) {
    if (!s || s.erreur) { return []; }
    var fixe = "- indemnité forfaitaire pour frais de recouvrement : " + EA.euros(s.r ? s.r.indemnite : s.indemnite);
    if (!s.r || s.bas) { return ["- pénalités de retard : [montant à calculer]", fixe]; }
    var lignes = s.r.lignes.map(function (g) {
      return "- pénalités du " + nomSemestre(g.semestre) + " (" + joursTexte(g.jours) + " à " + EA.pct(g.taux) + " par an) : " + EA.euros(g.montant);
    });
    if (!s.complet) { lignes.push("- pénalités dues à partir du " + EA.dateTexte(decaler(s.arret, 0, 1)) + " : [montant à calculer]"); }
    return lignes.concat([fixe]);
  }
  function ligneTotal(p, s) {
    if (!s || !s.r || s.bas) { return []; }
    return ["Total avec la facture" + (s.complet ? ", au " + EA.dateTexte(p.jour) : ", hors pénalités dues à partir du " + EA.dateTexte(decaler(s.arret, 0, 1))) + " : " + EA.euros(p.montant + s.r.total) + "."];
  }
  /* Le délai laissé au client, facultatif : la date limite part de la date du jour saisie. */
  function delaiSaisi(p) { return p.delai >= 1 && p.delai <= 365 && p.delai === Math.floor(p.delai) ? p.delai : null; }
  function dateLimite(p) { var n = delaiSaisi(p); return n ? EA.dateTexte(decaler(p.jour, 0, n)) : "[date limite]"; }
  function lettre(p) {
    var e = etape(p);
    if (e.erreur || !e.lettre) { return ""; }
    var pro = p.client === "pro", s = sommes(p), facture = "la facture n° [numéro] du [date de la facture], pour un montant restant dû de " + EA.euros(p.montant) + " TTC";
    var tete = ["[Votre nom ou votre entreprise]", "[Votre adresse]", "", "[Nom du client]", "[Adresse du client]", "", "[Lieu], le " + EA.dateTexte(p.jour), ""];
    var fin = ["", "Cordialement,", "", "[Votre nom et votre signature]"];
    var retard = "Elle devait être payée au plus tard le " + EA.dateTexte(p.echeance) + ".";
    var corps = {
      rappel: ["Objet : rappel, facture n° [numéro]", "", "Madame, Monsieur,", "",
        "Sauf erreur de ma part, je n’ai pas encore reçu le paiement de " + facture + ". " + retard, "",
        "Il s’agit peut-être d’un oubli. Pouvez-vous procéder au règlement, ou me dire à quelle date il est prévu ? Vous trouverez une copie de la facture avec ce message.", "",
        "Si votre paiement est déjà parti, ne tenez pas compte de ce rappel. Si un point de la facture vous pose question, répondez-moi : je vous donnerai les précisions utiles."],
      relance: ["Objet : relance, facture n° [numéro] impayée", "", "Madame, Monsieur,", "",
        "Malgré mon rappel du [date du rappel], je n’ai pas reçu le paiement de " + facture + ". " + retard + " Le retard est de " + joursTexte(e.jours) + " au " + EA.dateTexte(p.jour) + ".", ""]
        .concat(pro ? ["Ce retard donne droit, en plus de la facture, aux sommes suivantes :"].concat(lignesSommes(s), ligneTotal(p, s), [""]) : [],
          ["Je vous demande de régler la somme due au plus tard le " + dateLimite(p) + ". Sans paiement ni réponse à cette date, je vous adresserai une mise en demeure."]),
      demeure: ["Lettre recommandée avec accusé de réception", "", "Objet : mise en demeure de payer, facture n° [numéro]", "", "Madame, Monsieur,", "",
        "Malgré mes relances du [dates des relances], " + facture + ", reste impayée. " + retard + " Le retard est de " + joursTexte(e.jours) + " au " + EA.dateTexte(p.jour) + ".", "",
        "Par la présente lettre, je vous mets en demeure de payer " + (pro ? "les sommes suivantes :" : "la somme de " + EA.euros(p.montant) + ".")]
        .concat(pro ? ["- montant restant dû sur la facture n° [numéro] : " + EA.euros(p.montant) + " TTC"].concat(lignesSommes(s), ligneTotal(p, s),
          ["", "Les pénalités et l’indemnité forfaitaire sont prévues par les articles L441-10 et D441-5 du Code de commerce. Les pénalités continuent de courir jusqu’au paiement."]) : [],
          ["", "Votre paiement doit me parvenir dans un délai de " + (delaiSaisi(p) ? joursTexte(p.delai) : "[8] jours") + " à compter de la réception de cette lettre.", "",
            "Sans paiement dans ce délai, je me réserve le droit d’engager, sans autre rappel, une procédure de recouvrement."]),
      desaccord: ["Objet : votre désaccord sur la facture n° [numéro]", "", "Madame, Monsieur,", "",
        "Vous contestez " + facture + ", à payer au plus tard le " + EA.dateTexte(p.echeance) + ".", "",
        "Pour régler ce point rapidement, merci de m’indiquer par écrit, au plus tard le " + dateLimite(p) + " :", "- ce que vous contestez, et pour quel montant ;", "- les raisons de votre désaccord ;", "- les documents sur lesquels vous vous appuyez.", "",
        "Vous trouverez avec cette lettre [le bon de commande, le contrat, la preuve de livraison]. Si une partie de la facture n’est pas contestée, je vous demande de la régler dès maintenant.", "",
        "Je vous propose d’en parler le [date et heure]. Cette lettre ne vaut pas renonciation à la somme demandée."],
      administration: ["Objet : facture n° [numéro] impayée, marché ou commande n° [référence]", "", "Madame, Monsieur,", "",
        "Je n’ai pas reçu le paiement de " + facture + ", déposée sur Chorus Pro le [date de dépôt]. " + retard, "",
        "Merci de m’indiquer l’état de cette facture et la date prévue du paiement. Si une pièce manque ou si le délai a été suspendu, merci de me le préciser par écrit.", "",
        "Si le délai maximum de paiement est dépassé, je vous demande aussi le versement des intérêts moratoires et de l’indemnité forfaitaire de 40 € pour frais de recouvrement, qui sont dus sans rappel."]
    }[e.lettre];
    return tete.concat(corps, fin).join("\n");
  }
  var NOMS_LETTRES = { rappel: "Rappel aimable", relance: "Relance ferme", demeure: "Mise en demeure", desaccord: "Demande d’explications sur le désaccord", administration: "Réclamation à l’acheteur public" };

  function parcours(p, e) {
    if (e.erreur || e.code === "prescrit") { return null; }
    if (e.code === "attendre") {
      return p.jour === p.echeance ? null : { type: "frise", titre: "Le temps qu’il reste à votre client", jalons: [{ date: p.jour, nom: "Date indiquée" }, { date: p.echeance, nom: "Dernier jour pour payer", cle: true }] };
    }
    var echue = { nom: "Facture échue", detail: "Le " + EA.dateTexte(p.echeance) + ", " + joursTexte(e.jours) + " de retard", etat: "fait" };
    var suite;
    if (e.code === "desaccord" || e.code === "trancher") {
      suite = [["Désaccord mis par écrit", "Ce qui est contesté, pour quel montant"], ["Accord ou paiement", "Gardez une trace signée"], ["Juge", "Si le désaccord dure"]];
      if (e.code === "trancher") { suite = [["Mise en demeure", "Restée sans effet"], ["Conseil d’un avocat", "Preuves, chances et coût"], ["Assignation en paiement", "Le juge tranche"]]; }
    } else if (e.code === "administration") {
      suite = [["Réclamation écrite", "Après vérification dans Chorus Pro"], ["Paiement de la facture", "Par l’acheteur public"], ["Intérêts et indemnité de 40 €", "Dans les 45 jours qui suivent la mise en paiement de la facture"]];
    } else if (e.code === "voies") {
      suite = e.source === "sansJuge"
        ? [["Mise en demeure", "Restée sans effet"], ["Commissaire de justice", "Il envoie un commandement de payer"], ["1 mois pour répondre", "Payer, demander un délai ou contester"], ["Constat et greffe", "Après 8 jours de plus, sans contestation"], ["Titre remis au client", "Il a encore 1 mois pour s’opposer"]]
        : [["Mise en demeure", "Restée sans effet"], ["Demande au juge", "Injonction de payer, sur dossier"], ["Décision remise au client", "Dans les 3 mois"], ["1 mois pour s’opposer", "Saisie possible 2 mois après la remise, sans opposition"]];
      if (e.source !== "sansJuge" && p.montant <= PETITE_CREANCE) { suite.splice(1, 1, ["Accord par commissaire de justice", "Votre client a 1 mois pour répondre"], ["Injonction de payer", "Sans accord, ou directement"]); }
    } else {
      suite = [["Rappel aimable", "Un message court, sans reproche"], ["Relance ferme", p.client === "pro" ? "Avec les sommes dues pour le retard" : "Avec une date limite"], ["Mise en demeure", "En lettre recommandée"], ["Commissaire de justice ou juge", "Si rien n’a marché"]];
    }
    var ici = { rappel: 0, relance: 1, demeure: 2, voies: 1, trancher: 1, desaccord: 0, administration: 0 }[e.code];
    return { type: "parcours", titre: "Où vous en êtes", etapes: [echue].concat(suite.map(function (x, i) {
      return { nom: x[0], detail: x[1], etat: i < ici ? "fait" : i === ici ? "ici" : "attente" };
    })) };
  }
  function figures(p) {
    var e = etape(p), liste = [parcours(p, e)], s = e.jours && e.code !== "prescrit" && !p.contestee ? sommes(p) : null;
    if (s && s.r && !s.bas) {
      var f = PENALITES.figures(s.p, s.r)[0];
      if (!s.complet) { f.titre = "En plus de la facture, au " + EA.dateTexte(s.arret); f.note = "Compte arrêté à cette date : le taux du semestre suivant manque."; }
      if (e.code === "rappel") { f.note += " Ce premier rappel n’en parle pas : vous les demanderez dans la relance ferme."; }
      liste.push(f);
    }
    return liste.filter(Boolean);
  }

  /* Avertissements sur les sommes, en une phrase chacun. */
  function reserves(p, s) {
    if (!s) { return []; }
    if (s.erreur) { return [s.erreur]; }
    if (!s.complet) {
      var noms = s.absents.map(nomSemestre).join(", ");
      return ["Taux de la Banque centrale européenne non vérifié par cet outil : " + noms + ". " +
        (s.r ? "Les pénalités s’arrêtent donc au " + EA.dateTexte(s.arret) + ". La suite reste à calculer." : "Les pénalités ne sont pas calculées.") +
        (s.absents.length === 1 ? " Vous pouvez saisir ce taux dans le formulaire." : " Calculez chaque semestre séparément avec le simulateur de pénalités.")];
    }
    return s.r.alertes;
  }

  function origines(p, e, s) {
    var liste = [{ libelle: "Jours de retard", calcul: "Du lendemain du " + EA.dateTexte(p.echeance) + " au " + EA.dateTexte(p.jour) + " = " + joursTexte(e.jours) }];
    if (delaiSaisi(p) && /^(relance|desaccord|demeure)$/.test(e.lettre || "")) {
      liste.push({ libelle: "Délai laissé au client", calcul: e.lettre === "demeure" ? joursTexte(p.delai) + " à compter de la réception de la lettre" : EA.dateTexte(p.jour) + " + " + joursTexte(p.delai) + " = " + dateLimite(p), hypothese: "Délai saisi, ce choix vous appartient" });
    }
    return s && s.r ? liste.concat(PENALITES.origines(s.p, s.r)) : liste;
  }

  function lectureClient(p) {
    var e = etape(p), s = e.jours && !p.contestee && e.code !== "prescrit" ? sommes(p) : null, phrases = [e.pourquoi];
    if (e.jours) { phrases.unshift("Votre facture de " + EA.euros(p.montant) + " devait être payée le " + EA.dateTexte(p.echeance) + ". Elle a " + joursTexte(e.jours) + " de retard."); }
    if (s && s.r && !s.bas) {
      phrases.push("En plus de la facture, vous pouvez réclamer " + EA.euros(s.r.total) + (s.complet ? "" : " au " + EA.dateTexte(s.arret)) + " : " + EA.euros(s.r.penalites) + " de pénalités de retard et " + EA.euros(s.r.indemnite) + " d’indemnité fixe.");
    } else if (p.client === "particulier" && e.jours) {
      phrases.push("Votre client est un particulier : les pénalités entre professionnels et l’indemnité de 40 € ne s’appliquent pas.");
    }
    voies(p).forEach(function (v) { phrases.push(v.nom + ". " + v.points[0]); });
    var verifier = ["Le montant encore dû et la date d’échéance écrite sur la facture.", "Vos preuves : commande ou contrat, facture, preuve de livraison, messages échangés."];
    if (e.alerte) { verifier.unshift(e.alerte); }
    if (s) { verifier = verifier.concat(reserves(p, s)); }
    if (p.client === "pro" && e.jours) { verifier.push("La situation de votre client : un redressement ou une liquidation judiciaire change les démarches."); }
    return { titre: e.titre, paragraphes: phrases, verifier: verifier, reserve: "Repères généraux, d’après les informations indiquées. Ils ne remplacent pas l’étude de votre dossier." };
  }

  /* Le script des pénalités, chargé avant, déclare ses exemples et son curseur : ils ne valent pas ici. */
  window.EA_CURSEURS = null;
  window.EA_EXEMPLES = [
    { label: "Rappel sans réponse", valeurs: { relances: "rappel" } },
    { label: "Mise en demeure sans effet · 9 k€", valeurs: { montant: "9000", relances: "demeure" } },
    { label: "Client particulier · 800 €", valeurs: { montant: "800", client: "particulier", relances: "relance" } }
  ];
  window.EA_IMPAYE = { etape: etape, sommes: sommes, manquants: manquants, voies: voies, lettre: lettre, figures: figures, reserves: reserves, origines: origines, lectureClient: lectureClient, SOURCES: SOURCES };

  function lien(cle) { return EA.el("a", { href: SOURCES[cle][0] }, SOURCES[cle][1] + (cle === "quadriennale" || cle === "contribution" ? "" : ", fiche officielle")); }

  /* Le lecteur a pu compléter la lettre : un nouveau calcul ne l’efface pas. Rien n’est gardé après la fermeture de la page. */
  var brouillon = null;
  function blocLettre(p, e, texte) {
    var zone = EA.el("textarea", { id: "lettre-impaye", rows: 16, "aria-label": NOMS_LETTRES[e.lettre] + ", texte à compléter" });
    var garde = brouillon && brouillon.type === e.lettre && brouillon.valeur !== brouillon.base, avis = null;
    zone.value = garde ? brouillon.valeur : texte;
    if (garde && brouillon.base !== texte) {
      var reprendre = EA.el("button", { type: "button", "class": "secondaire" }, "Reprendre la lettre mise à jour");
      avis = EA.el("p", { "class": "alerte", role: "status" }, "Vos réglages ont changé, mais la lettre garde le texte que vous avez complété. Vérifiez les montants et les dates. ", reprendre);
      reprendre.addEventListener("click", function () { brouillon = null; zone.value = texte; avis.remove(); zone.focus(); });
    }
    zone.addEventListener("input", function () { brouillon = { type: e.lettre, valeur: zone.value, base: garde && avis && avis.isConnected ? brouillon.base : texte }; });
    var telecharger = EA.el("button", { type: "button", "class": "secondaire" }, "Télécharger en .txt");
    telecharger.addEventListener("click", function () {
      var a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob(["\uFEFF", zone.value.replace(/\r?\n/g, "\r\n")], { type: "text/plain;charset=utf-8" }));
      a.download = "lettre-" + e.lettre + ".txt";
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    });
    return EA.el("div", { "class": "kit-client" },
      EA.el("h3", null, "Votre lettre : " + NOMS_LETTRES[e.lettre].toLowerCase()),
      EA.el("p", null, "Remplacez chaque mention entre crochets. Vos noms ne sont ni demandés ni conservés." + (e.lettre === "demeure" ? (delaiSaisi(p) ? "" : " Le délai de 8 jours est un usage : adaptez-le.") : "")),
      avis, zone,
      EA.el("button", { type: "button", "data-copier-cible": "lettre-impaye" }, "Copier la lettre"), " ", telecharger);
  }

  function rendre(p) {
    var zone = document.getElementById("resultat-contenu"), e = etape(p), noeuds = [];
    var absents = e.erreur ? [] : manquants(p), champ = document.getElementById("bloc-bce");
    champ.hidden = absents.length !== 1 || p.contestee;
    if (absents.length === 1) { document.getElementById("nom-bce").textContent = "Taux de la Banque centrale européenne du " + nomSemestre(absents[0]) + " (%), si vous le connaissez"; }
    if (e.erreur) {
      noeuds.push(EA.el("p", { "class": "alerte", role: "alert" }, e.erreur));
    } else {
      var actif = e.jours && !p.contestee && e.code !== "prescrit", s = actif ? sommes(p) : null, texte = lettre(p), suite = voies(p);
      noeuds.push(EA.el("p", { "class": "grand" }, e.titre), EA.el("p", null, e.pourquoi, e.source ? [" ", lien(e.source), "."] : null));
      if (e.alerte) { noeuds.push(EA.el("p", { "class": "alerte" }, e.alerte)); }
      reserves(p, s).forEach(function (a) { noeuds.push(EA.el("p", { "class": "alerte" }, a)); });
      if (!champ.hidden && s && !s.complet && !(window.EA_LIEN_CLIENT && window.EA_LIEN_CLIENT.vue)) {
        var saisir = EA.el("button", { type: "button", "class": "secondaire", "data-hors-impression": "" }, "Saisir le taux manquant");
        saisir.addEventListener("click", function () { champ.scrollIntoView({ block: "center" }); document.getElementById("bce").focus({ preventScroll: true }); });
        noeuds.push(EA.el("p", null, saisir));
      }
      if (actif && p.client === "particulier") {
        noeuds.push(EA.el("p", null, "Les règles diffèrent pour un particulier : ni les pénalités entre professionnels, ni l’indemnité de 40 € ne s’appliquent. Voir ", lien("particulier"), ". Pour des intérêts, voir ", EA.el("a", { href: "interets-taux-legal.html" }, "les intérêts au taux légal"), "."));
      }
      if (actif && p.client === "administration") {
        noeuds.push(EA.el("p", null, "Montant des intérêts : ", lien("moratoires"), "."));
      }
      if (texte) { noeuds.push(blocLettre(p, e, texte)); }
      if (suite.length) {
        noeuds.push(EA.el("h3", null, suite.length > 1 ? "Vos voies possibles" : "La voie possible"));
        if (p.client === "pro" && !dette(p) && e.code === "voies") {
          noeuds.push(EA.el("p", null, p.nature === "liberale" ? "La nouvelle procédure sans juge du 19 décembre 2026 ne vaut pas pour les honoraires d’une profession libérale. " : "La nouvelle procédure sans juge du 19 décembre 2026 vise les dettes commerciales : " + (p.statut === "artisan" ? "pour un artisan, faites vérifier si elle s’applique. " : "votre client n’est pas commerçant. "), lien("sansJuge"), "."));
        }
        suite.forEach(function (v) {
          noeuds.push(EA.el("h4", null, v.nom), EA.el("ul", null, v.points.map(function (t) { return EA.el("li", null, t); })), EA.el("p", { "class": "aide" }, lien(v.source), ", lue le 23 décembre 2026.", v.source === "assignation" ? [" ", lien("contribution"), ", lue le 25 décembre 2026."] : null));
        });
      }
    }
    EA.remplacer(zone, noeuds);
    if (!e.erreur && window.EA_LECTURE && window.EA_LECTURE.presenter) {
      window.EA_LECTURE.presenter(zone, { figure: figures(p), origines: e.jours ? origines(p, e, s) : null, client: lectureClient(p),
        montant: s && s.r && !s.bas ? { nom: s.complet ? "À réclamer en plus de la facture" : "À réclamer au " + EA.dateTexte(s.arret), valeur: Math.round(s.r.total * 100) / 100, format: EA.euros } : null });
    }
    var vue = texte && zone.querySelector(".lecture-vue:not(.lecture-client)"), cible = document.getElementById("lettre-impaye");
    if (vue && cible && !vue.closest("details")) {
      var aller = EA.el("button", { type: "button", "data-hors-impression": "" }, "Voir la lettre à envoyer");
      aller.addEventListener("click", function () { cible.closest(".kit-client").scrollIntoView(); cible.focus({ preventScroll: true }); });
      vue.prepend(EA.el("p", null, aller));
    }
    var res = document.getElementById("resultat");
    res.hidden = false;
    res.focus();
  }

  document.addEventListener("DOMContentLoaded", function () {
    var f = document.getElementById("formulaire");
    function nombre(champ) { var v = champ.value.replace(",", "."); return v === "" ? NaN : Number(v); }
    function bascule() { Array.prototype.forEach.call(document.querySelectorAll("[data-pro]"), function (n) { n.hidden = f.client.value !== "pro"; }); }
    /* À l’ouverture, l’exemple est une facture échue depuis 30 jours : ses dates suivent le calendrier du lecteur. */
    var d = new Date(), jour = d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
    if (f.jour.value === f.jour.defaultValue && f.echeance.value === f.echeance.defaultValue) {
      /* La valeur d’exemple suit aussi : un exemple type ou « Revenir au départ » garde ces dates. */
      f.jour.defaultValue = f.jour.value = jour;
      f.echeance.defaultValue = f.echeance.value = decaler(jour, 0, -30);
    }
    f.addEventListener("change", bascule);
    bascule();
    f.addEventListener("submit", function (ev) {
      ev.preventDefault();
      bascule();
      rendre({ montant: nombre(f.montant), echeance: f.echeance.value, jour: f.jour.value, relances: f.relances.value, client: f.client.value,
        nature: f.nature.value, statut: f.statut.value, contestee: f.contestee.value === "oui", tauxContrat: f.client.value === "pro" ? nombre(f.tauxcontrat) : NaN, bceSaisi: nombre(f.bce), delai: nombre(f.delai) });
    });
  });
})();
