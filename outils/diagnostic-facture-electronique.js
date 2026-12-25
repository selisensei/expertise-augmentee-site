(function () {
  "use strict";
  var EA = window.EA, NBSP = "\u00a0", NNBSP = "\u202f";
  var JOUR = 86400000;

  function dateConstante(cle, repli) {
    try { return EA.c(cle).valeur; } catch (e) { return repli; }
  }
  function jourUTC(d) { return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()); }
  function ecart(iso, aujourdhui) {
    var p = iso.split("-");
    return Math.round((Date.UTC(+p[0], +p[1] - 1, +p[2]) - jourUTC(aujourdhui)) / JOUR);
  }
  function plurielJours(n) { return n + NBSP + "jour" + (n > 1 ? "s" : ""); }

  /* Calcul pur du diagnostic, exposé pour les tests.
     p = { taille: "pme"|"micro"|"ge_eti", clients: ["b2b_fr","b2c","export"], regime_tva: "reel_mensuel"|"reel_trimestriel"|"franchise", plateforme: "oui"|"non",
     biensSeuls: true si aucune prestation de services (facultatif) } */
  function diagnostiquer(p, aujourdhui) {
    var ref = aujourdhui || new Date();
    var clients = p.clients || [];
    if (!clients.length) {
      return { erreur: "Sélectionnez au moins une typologie de clients pour établir le diagnostic." };
    }
    var estGe = p.taille === "ge_eti";
    var dateReception = dateConstante("fe_reception_toutes", "2026-09-01");
    var dateEmission = dateConstante(estGe ? "fe_emission_ge_eti" : "fe_emission_pme_micro", estGe ? "2026-09-01" : "2027-09-01");
    var dateEreporting = dateConstante(estGe ? "fe_ereporting_ge_eti" : "fe_ereporting_pme_micro", estGe ? "2026-09-01" : "2027-09-01");

    var aB2B = clients.indexOf("b2b_fr") !== -1;
    var aB2C = clients.indexOf("b2c") !== -1;
    var aExport = clients.indexOf("export") !== -1;
    var aEreportingTx = aB2C || aExport;
    var sansPA = p.plateforme !== "oui";
    /* Les paiements à transmettre sont ceux des prestations de services, franchise en base comprise
       (BOFiP, BOI-TVA-DECLA-20-30-60, § 180 et 210). */
    var enFranchise = p.regime_tva === "franchise";
    var paiements = !p.biensSeuls;

    var joursReception = ecart(dateReception, ref);
    var joursEmission = ecart(dateEmission, ref);
    var joursEreporting = ecart(dateEreporting, ref);

    /* Rythme e-reporting selon le régime de TVA. */
    var rythmeTx = "";
    var rythmePaiement = "";
    if (p.regime_tva === "reel_mensuel") {
      rythmeTx = "tous les dix jours (trois transmissions par mois)";
      rythmePaiement = "une fois par mois, hors option TVA sur les débits";
    } else if (p.regime_tva === "reel_trimestriel") {
      rythmeTx = "une fois par mois";
      rythmePaiement = "une fois par mois, hors option TVA sur les débits";
    } else {
      rythmeTx = "une fois par bimestre civil (tous les deux mois), uniquement si des opérations ont eu lieu";
      rythmePaiement = "tous les deux mois civils";
    }

    /* Niveau d'urgence et synthèse principale. */
    var niveau = "conforme_en_cours";
    var titreStatut = "";
    var alerte = "";
    if (estGe && sansPA) {
      niveau = "urgence_immediate";
      titreStatut = "Mise en conformité immédiate requise";
      alerte = "Pour une grande entreprise ou une ETI, la réception, l’envoi aux entreprises françaises et la transmission des données (e-reporting) s’appliquent depuis le " + EA.dateTexte(dateEmission) + ". Choisissez une plateforme agréée sans attendre et conservez la preuve de vos démarches.";
    } else if (sansPA) {
      niveau = "action_requise";
      titreStatut = "Réception déjà obligatoire, plateforme à choisir";
      alerte = "La réception de factures électroniques est en vigueur depuis le " + EA.dateTexte(dateReception) + " pour toutes les entreprises. Sans plateforme agréée, vos fournisseurs ne peuvent pas vous adresser leurs factures électroniques via l’annuaire officiel.";
    } else if (estGe) {
      niveau = "en_vigueur";
      titreStatut = "Toutes les obligations sont déjà en vigueur";
      alerte = "";
    } else {
      niveau = "bascule_2027";
      titreStatut = joursEmission > 0 ? "Envoi des factures et transmission des données obligatoires dans " + plurielJours(joursEmission) : "Envoi des factures et transmission des données en vigueur";
      alerte = "";
    }

    /* Flux applicables. */
    var flux = [];
    flux.push({
      nom: "Recevoir des factures électroniques",
      applicable: true,
      echeance: dateReception,
      statut: joursReception <= 0 ? "Déjà obligatoire" : "À venir",
      detail: "Obligatoire pour toutes les entreprises assujetties établies en France, y compris en franchise en base de TVA."
    });
    flux.push({
      nom: "Envoyer des factures électroniques aux entreprises françaises",
      applicable: aB2B,
      echeance: dateEmission,
      statut: aB2B ? (joursEmission <= 0 ? "Déjà obligatoire" : "Au " + EA.dateTexte(dateEmission)) : "Non concerné sur vos ventes",
      detail: aB2B
        ? "Toutes les factures adressées à des professionnels établis en France doivent transiter par votre plateforme agréée avec les quatre nouvelles mentions obligatoires" + NBSP + ": SIREN du client, adresse de livraison, nature des opérations, et option pour payer la TVA dès la facture (TVA sur les débits)."
        : "Vous n’avez pas coché de clients professionnels en France. Si vous facturez ponctuellement une entreprise française, ce flux s’activera."
    });
    flux.push({
      nom: "Transmettre les ventes aux particuliers et à l’étranger (e-reporting)",
      applicable: aEreportingTx,
      echeance: dateEreporting,
      statut: aEreportingTx ? (joursEreporting <= 0 ? "Déjà obligatoire" : "Au " + EA.dateTexte(dateEreporting)) : "Non concerné",
      detail: aEreportingTx
        ? "Votre plateforme agréée transmet à l’administration les données de vos " + (aB2C && aExport ? "ventes aux particuliers et à l’étranger" : (aB2C ? "ventes aux particuliers" : "ventes à l’étranger")) + ". Rythme" + NBSP + ": " + rythmeTx + "."
        : "Aucun client particulier ni étranger coché. À réactiver si vous ouvrez ce type de ventes."
    });
    flux.push({
      nom: "Transmettre les paiements reçus (e-reporting)",
      applicable: paiements,
      echeance: dateEreporting,
      statut: p.biensSeuls ? "Non concerné" : (joursEreporting <= 0 ? "Déjà obligatoire" : "Au " + EA.dateTexte(dateEreporting)),
      detail: p.biensSeuls ? "Vous indiquez ne vendre aucun service. À revoir si vous en facturez un jour."
        : "Concerne les paiements reçus pour des prestations de services" + (enFranchise ? "" : " soumises à la TVA") + NBSP + ": " + rythmePaiement + "."
    });

    /* Plan d'action en 4 étapes adapté au profil. */
    var etapes = [];
    if (sansPA) {
      etapes.push("Choisir une plateforme agréée (PA) sur la liste officielle d’impots.gouv.fr, vérifier son statut d’immatriculation et demander deux devis adaptés à votre volume de factures.");
    } else {
      etapes.push("Vérifier votre inscription dans l’annuaire officiel via votre plateforme agréée et tester la réception réelle d’une facture fournisseur en format structuré.");
    }
    etapes.push(!aB2B ? "Préparer les données de vos ventes" + NBSP + ": " + (p.biensSeuls ? "" : "distinguez les biens et les prestations de services dans votre logiciel, et ") + "séparez les ventes en France des ventes à l’étranger."
      : "Mettre à jour votre fichier clients" + NBSP + ": collectez le numéro SIREN de chaque client professionnel français" + (p.biensSeuls ? " et vérifiez les adresses de livraison." : ", vérifiez les adresses de livraison et distinguez biens et prestations de services dans votre logiciel."));
    if (aEreportingTx) {
      etapes.push("Paramétrer vos flux d’e-reporting (" + (aB2C && aExport ? "particuliers et étranger" : (aB2C ? "ventes aux particuliers" : "opérations avec l’étranger")) + ") selon votre régime de TVA, " + rythmeTx + ". Contrôler aussi le rattachement de votre logiciel de caisse ou de facturation.");
    } else if (enFranchise) {
      etapes.push("Paramétrer les quatre nouvelles mentions sur vos factures" + (paiements ? ", vérifier que les paiements de vos prestations de services remontent bien (" + rythmePaiement + ")" : "") + " et prévoir la bascule TVA dans votre plateforme agréée si votre chiffre d’affaires approche les seuils de la franchise en base.");
    } else {
      etapes.push("Paramétrer les quatre nouvelles mentions obligatoires sur vos factures aux entreprises françaises" + (paiements ? ", et vérifier que les paiements de vos prestations de services remontent bien (" + rythmePaiement + ")." : "."));
    }
    etapes.push(estGe
      ? "Documenter vos démarches et incidents techniques, former les équipes comptables au suivi des statuts de factures (déposée, rejetée, refusée, encaissée) et contrôler les écarts chaque mois."
      : "Former l’équipe ou le dirigeant au suivi des statuts de factures sur la plateforme et planifier un test " + (aB2B ? "d’envoi" : "de transmission des données") + " au premier semestre 2027, avant l’échéance du " + EA.dateTexte(dateEmission) + ".");

    return {
      niveau: niveau,
      titreStatut: titreStatut,
      alerte: alerte,
      estGe: estGe,
      dateReception: dateReception,
      dateEmission: dateEmission,
      dateEreporting: dateEreporting,
      joursReception: joursReception,
      joursEmission: joursEmission,
      flux: flux,
      etapes: etapes,
      joursEreporting: joursEreporting,
      clesDates: {
        reception: "fe_reception_toutes",
        emission: estGe ? "fe_emission_ge_eti" : "fe_emission_pme_micro",
        ereporting: estGe ? "fe_ereporting_ge_eti" : "fe_ereporting_pme_micro"
      },
      sansPlateforme: sansPA,
      ventesFrance: aB2B,
      ventesParticuliers: aB2C,
      ventesEtranger: aExport,
      regimeTva: p.regime_tva,
      biensSeuls: Boolean(p.biensSeuls),
      paiements: paiements
    };
  }

  /* La réponse en une phrase : l’obligation et sa date. */
  function reponse(r) {
    if (r.sansPlateforme) {
      return "Plateforme à choisir" + NNBSP + ": obligatoire depuis le " + EA.dateTexte(r.dateReception);
    }
    if (r.estGe) { return "Vos obligations sont en vigueur depuis le " + EA.dateTexte(r.dateEmission); }
    if (r.ventesFrance) {
      return r.joursEmission > 0
        ? "Réception en vigueur, émission obligatoire le " + EA.dateTexte(r.dateEmission)
        : "Réception et émission de factures électroniques obligatoires";
    }
    return r.joursEreporting > 0
      ? "Réception en vigueur, e-reporting obligatoire le " + EA.dateTexte(r.dateEreporting)
      : "Réception et e-reporting obligatoires";
  }

  function origines(r) {
    function date(iso, jours) {
      return EA.dateTexte(iso) + NNBSP + ": " + (jours > 0 ? "dans " + plurielJours(jours) : (jours === 0 ? "aujourd’hui" : "en vigueur depuis " + plurielJours(-jours)));
    }
    var lignes = [{ libelle: "Recevoir des factures électroniques", calcul: date(r.dateReception, r.joursReception), cle: r.clesDates.reception }];
    if (r.ventesFrance) { lignes.push({ libelle: "Émettre des factures électroniques", calcul: date(r.dateEmission, r.joursEmission), cle: r.clesDates.emission }); }
    if (r.ventesParticuliers || r.ventesEtranger || r.paiements) {
      lignes.push({ libelle: "Transmettre les données (e-reporting)", calcul: date(r.dateEreporting, r.joursEreporting), cle: r.clesDates.ereporting });
      lignes.push({ libelle: "Rythme de transmission", calcul: "Selon le régime de TVA coché", hypothese: "BOFiP, " + [r.ventesParticuliers || r.ventesEtranger ? "BOI-TVA-DECLA-20-30-50-30 (transactions)" : "", r.paiements ? "BOI-TVA-DECLA-20-30-60 (paiements)" : ""].filter(Boolean).join(" et ") });
    }
    if (r.biensSeuls) { lignes.push({ libelle: "Paiements reçus", calcul: "Aucun service vendu" + NNBSP + ": rien à transmettre", hypothese: "D’après votre réponse, à revoir si vous facturez un service" }); }
    return lignes;
  }

  /* Explication à remettre au client : phrases fixes, dates du diagnostic. */
  function lectureClient(r) {
    var phrases = [], verifier = [];
    var emissionFuture = r.joursEmission > 0, donneesFutures = r.joursEreporting > 0;
    phrases.push("Depuis le " + EA.dateTexte(r.dateReception) + ", vous devez pouvoir recevoir des factures électroniques. Elles arrivent par une plateforme agréée par l’administration" + (r.sansPlateforme ? NNBSP + ": il vous reste à en choisir une." : ", que vous avez déjà choisie."));
    if (r.ventesFrance) {
      phrases.push(emissionFuture
        ? "À partir du " + EA.dateTexte(r.dateEmission) + ", vos factures à des entreprises françaises devront partir par cette même voie."
        : "Depuis le " + EA.dateTexte(r.dateEmission) + ", vos factures à des entreprises françaises doivent partir par cette même voie.");
    } else {
      phrases.push("Vous ne vendez pas à des entreprises françaises. Si cela arrive, votre facture " + (emissionFuture ? "devra être électronique à partir du " : "doit être électronique depuis le ") + EA.dateTexte(r.dateEmission) + ".");
    }
    if (r.ventesParticuliers || r.ventesEtranger) {
      var ventes = r.ventesParticuliers && r.ventesEtranger ? "Vos ventes à des particuliers et à l’étranger" : (r.ventesParticuliers ? "Vos ventes à des particuliers" : "Vos ventes à l’étranger");
      var rythme = r.regimeTva === "reel_mensuel" ? "tous les dix jours" : (r.regimeTva === "reel_trimestriel" ? "une fois par mois" : "tous les deux mois, seulement s’il y a eu des ventes");
      phrases.push(ventes + " suivent une autre règle" + NNBSP + ": " + (donneesFutures ? "à partir du " : "depuis le ") + EA.dateTexte(r.dateEreporting) + ", leurs données sont à transmettre à l’administration, " + rythme + ".");
    }
    if (r.paiements) {
      phrases.push("Si vous vendez des services, les paiements reçus sont aussi à déclarer par cette voie, " + (r.regimeTva === "franchise" ? "tous les deux mois" : "une fois par mois") + ", " + (donneesFutures ? "à partir du " : "depuis le ") + EA.dateTexte(r.dateEreporting) + ".");
      verifier.push(r.regimeTva === "franchise"
        ? "Votre franchise de TVA" + NNBSP + ": si vous en sortez, le rythme de transmission change."
        : "L’option pour payer la TVA dès la facture (TVA sur les débits), qui change la déclaration des paiements.");
    } else {
      verifier.push("Ce que vous vendez" + NNBSP + ": si vous facturez un jour un service, les paiements reçus seront peut-être aussi à déclarer.");
    }
    verifier.unshift("La taille de votre entreprise" + NNBSP + ": c’est elle qui fixe la date d’envoi.");
    if (r.ventesFrance) { verifier.push("Le numéro SIREN et l’adresse de livraison de chacun de vos clients professionnels."); }
    return {
      titre: r.sansPlateforme ? "Vous devez choisir une plateforme agréée dès maintenant." : (r.estGe || !(emissionFuture || donneesFutures) ? "Vos obligations s’appliquent déjà." : "Votre plateforme est choisie. Il reste à préparer la suite."),
      paragraphes: phrases,
      verifier: verifier,
      reserve: "Explication établie d’après vos réponses et les dates officielles vérifiées le " + EA.dateTexte(EA.c(r.clesDates.emission).verifie_le) + ". Elle ne remplace pas l’étude de votre dossier."
    };
  }

  function isoJour(d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  /* Seulement ce qui s’applique au profil coché, avec le jour de la visite. */
  function figures(r, aujourdhui) {
    if (r.erreur) { return null; }
    var dates = {};
    function ajouter(iso, nom) { (dates[iso] = dates[iso] || []).push(nom); }
    ajouter(r.dateReception, "Recevoir vos factures par une plateforme agréée");
    if (r.ventesFrance) { ajouter(r.dateEmission, "Envoyer vos factures aux entreprises françaises"); }
    if (r.ventesParticuliers || r.ventesEtranger) {
      ajouter(r.dateEreporting, "Transmettre vos ventes " + (r.ventesParticuliers && r.ventesEtranger ? "aux particuliers et à l’étranger" : (r.ventesParticuliers ? "aux particuliers" : "à l’étranger")));
    }
    if (r.paiements) { ajouter(r.dateEreporting, "Transmettre les paiements de vos services"); }
    var jalons = Object.keys(dates).map(function (iso) { return { date: iso, nom: dates[iso].join(". ") }; });
    jalons.push({ date: isoJour(aujourdhui), nom: "Aujourd’hui" + (r.sansPlateforme ? NNBSP + ": plateforme agréée à choisir" : ""), cle: true });
    return { type: "frise", titre: "Ce qui s’applique à vous, et quand", jalons: jalons };
  }

  function lireFormulaire() {
    var taille = document.querySelector("input[name=taille]:checked").value;
    var regime = document.querySelector("input[name=regime_tva]:checked").value;
    var plateforme = document.querySelector("input[name=plateforme]:checked").value;
    var clients = Array.prototype.slice.call(document.querySelectorAll("input[name=clients]:checked")).map(function (el) { return el.value; });
    var biens = document.getElementById("biens-seuls");
    return { taille: taille, clients: clients, regime_tva: regime, plateforme: plateforme, biensSeuls: Boolean(biens && biens.checked) };
  }

  /* Étapes déjà cochées, reconnues à leur texte : changer une réponse ne les efface pas. */
  var faites = {};

  function rendre(focusResultat) {
    var r = diagnostiquer(lireFormulaire(), new Date());
    var zone = document.getElementById("resultat-contenu");
    if (r.erreur) {
      EA.remplacer(zone, EA.el("p", { "class": "alerte", role: "alert" }, r.erreur));
      return;
    }

    var noeuds = [
      EA.el("p", { "class": "grand" }, reponse(r)),
      EA.el("p", null, EA.el("strong", null, r.titreStatut + "."))
    ];
    if (r.alerte) {
      noeuds.push(EA.el("p", { "class": "alerte", role: "status" }, r.alerte));
    }

    noeuds.push(EA.el("h3", null, "Votre plan d’action en quatre étapes"));
    noeuds.push(EA.el("ul", { "class": "checklist" }, r.etapes.map(function (etape, i) {
      return EA.el("li", null, EA.el("label", null,
        EA.el("input", { type: "checkbox", name: "etape-fe-" + (i + 1), value: etape, checked: Boolean(faites[etape]) }),
        " ",
        EA.el("span", null, EA.el("strong", null, "Étape " + (i + 1) + NNBSP + ":"), " " + etape)
      ));
    })));
    noeuds.push(EA.el("p", { "class": "aide" }, "Diagnostic calculé dans votre navigateur le " + EA.dateTexte(new Date()) + ". Cochez vos étapes, puis imprimez (aucune donnée n’est envoyée)."));

    /* Sur téléphone, chaque flux devient une fiche : le nom de la colonne précède la valeur. */
    var MOTS_ENTIERS = "overflow-wrap:break-word";
    var colonne = function (nom) { return EA.el("span", { "class": "colonne", "aria-hidden": "true" }, nom); };
    noeuds.push(EA.el("details", { "class": "origines detail-calcul" }, EA.el("summary", null, "Le détail par type de facture"), EA.el("table", { "class": "lecture-table" },
      EA.el("caption", null, "Ce qui s’applique à votre entreprise"),
      EA.el("thead", null, EA.el("tr", null,
        EA.el("th", { scope: "col", style: MOTS_ENTIERS }, "Obligation"),
        EA.el("th", { scope: "col", style: MOTS_ENTIERS }, "Statut"),
        EA.el("th", { scope: "col", style: MOTS_ENTIERS }, "Ce que cela implique")
      )),
      EA.el("tbody", null, r.flux.map(function (f) {
        return EA.el("tr", null,
          EA.el("th", { scope: "row", style: MOTS_ENTIERS }, colonne("Obligation"), f.nom),
          EA.el("td", { style: MOTS_ENTIERS }, colonne("Statut"), EA.el("strong", null, f.statut)),
          EA.el("td", { style: MOTS_ENTIERS }, colonne("Ce que cela implique"), f.detail)
        );
      }))
    )));

    EA.remplacer(zone, noeuds);
    if (window.EA_LECTURE && window.EA_LECTURE.presenter) {
      window.EA_LECTURE.presenter(zone, { figure: figures(r, new Date()), origines: origines(r), client: lectureClient(r) });
    }
    if (focusResultat) { document.getElementById("resultat").focus(); }
  }

  document.addEventListener("DOMContentLoaded", function () {
    var form = document.getElementById("formulaire");
    if (!form) { return; }
    form.addEventListener("change", function () { rendre(false); });
    form.addEventListener("submit", function (e) { e.preventDefault(); rendre(true); });
    document.getElementById("resultat-contenu").addEventListener("change", function (e) { if (e.target.type === "checkbox") { faites[e.target.value] = e.target.checked; } });
    rendre(false);
  });

  window.EA_EXEMPLES = [
    { label: "Micro · franchise de TVA", valeurs: { taille: "micro", regime_tva: "franchise" } },
    { label: "Négoce · plateforme choisie", valeurs: { taille: "pme", regime_tva: "reel_mensuel", plateforme: "oui", "biens-seuls": "1" } },
    { label: "Grande entreprise ou ETI", valeurs: { taille: "ge_eti", regime_tva: "reel_mensuel" } }
  ];
  window.EA_DIAG_FE = { diagnostiquer: diagnostiquer, reponse: reponse, origines: origines, lectureClient: lectureClient, figures: figures };
})();
