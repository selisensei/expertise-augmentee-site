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
      return { erreur: "Cochez au moins un type de clients." };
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
       (BOFiP, BOI-TVA-DECLA-20-30-60, § 180 et 210). Les opérations en autoliquidation en sont exclues (même texte, § 20). */
    var enFranchise = p.regime_tva === "franchise";
    var paiements = !p.biensSeuls && !p.autoliquidation;

    var joursReception = ecart(dateReception, ref);
    var joursEmission = ecart(dateEmission, ref);
    var joursEreporting = ecart(dateEreporting, ref);

    /* Rythme e-reporting selon le régime de TVA. */
    var rythmeTx = "";
    var rythmePaiement = "";
    if (p.regime_tva === "reel_mensuel") {
      rythmeTx = "tous les dix jours, soit trois transmissions par mois";
      rythmePaiement = "une fois par mois, hors option TVA sur les débits";
    } else if (p.regime_tva === "reel_trimestriel") {
      rythmeTx = "une fois par mois";
      rythmePaiement = "une fois par mois, hors option TVA sur les débits";
    } else {
      rythmeTx = "tous les deux mois civils, seulement s’il y a eu des opérations";
      rythmePaiement = "tous les deux mois civils";
    }

    /* Niveau d'urgence et synthèse principale. */
    var niveau = "conforme_en_cours";
    var titreStatut = "";
    var alerte = "";
    if (estGe && sansPA) {
      niveau = "urgence_immediate";
      titreStatut = "Toutes vos obligations s’appliquent déjà";
      alerte = "Pour une grande entreprise ou une ETI, la réception, l’envoi aux entreprises françaises et la transmission des données (e-reporting) s’appliquent depuis le " + EA.dateTexte(dateEmission) + ". Choisissez une plateforme agréée sans attendre et conservez la preuve de vos démarches.";
    } else if (sansPA) {
      niveau = "action_requise";
      titreStatut = "";
      alerte = "Toutes les entreprises doivent pouvoir recevoir des factures électroniques depuis le " + EA.dateTexte(dateReception) + ". Sans plateforme agréée, vos fournisseurs ne peuvent pas vous envoyer les leurs par l’annuaire officiel.";
    } else if (estGe) {
      niveau = "en_vigueur";
      titreStatut = "Toutes vos obligations s’appliquent déjà";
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
        ? "Vos factures à des professionnels établis en France passent par votre plateforme agréée. Elles portent quatre nouvelles mentions" + NBSP + ": SIREN du client, adresse de livraison, nature des opérations, et option pour payer la TVA dès la facture (TVA sur les débits)."
        : "Vous n’avez pas coché de clients professionnels en France. L’obligation s’appliquera si vous facturez une entreprise française, même une seule fois."
    });
    flux.push({
      nom: "Transmettre les ventes aux particuliers et à l’étranger (e-reporting)",
      applicable: aEreportingTx,
      echeance: dateEreporting,
      statut: aEreportingTx ? (joursEreporting <= 0 ? "Déjà obligatoire" : "Au " + EA.dateTexte(dateEreporting)) : "Non concerné",
      detail: aEreportingTx
        ? "Votre plateforme agréée transmet à l’administration les données de vos " + (aB2C && aExport ? "ventes aux particuliers et à l’étranger" : (aB2C ? "ventes aux particuliers" : "ventes à l’étranger")) + ". Rythme" + NBSP + ": " + rythmeTx + "."
        : "Vous n’avez coché ni particuliers, ni clients à l’étranger. À revoir si cela change."
    });
    flux.push({
      nom: "Transmettre les paiements reçus (e-reporting)",
      applicable: paiements,
      echeance: dateEreporting,
      statut: !paiements ? "Non concerné" : (joursEreporting <= 0 ? "Déjà obligatoire" : "Au " + EA.dateTexte(dateEreporting)),
      detail: p.biensSeuls ? "Vous indiquez ne vendre aucun service. À revoir si vous en facturez un jour."
        : p.autoliquidation ? "Vous indiquez que vos clients déclarent la TVA à votre place pour tous vos services (autoliquidation). Les paiements de ces factures ne sont pas à transmettre. À revoir dès que vous facturez un service avec TVA."
        : "Concerne les paiements reçus pour des prestations de services" + (enFranchise ? "" : " soumises à la TVA") + NBSP + ": " + rythmePaiement + ". Si votre client déclare la TVA à votre place (autoliquidation), le paiement de cette facture n’est pas à transmettre."
    });

    /* Plan d'action en 4 étapes adapté au profil. */
    var etapes = [];
    if (sansPA) {
      etapes.push("Choisir une plateforme agréée sur la liste officielle d’impots.gouv.fr. Vérifier son immatriculation et demander deux devis pour votre volume de factures.");
    } else {
      etapes.push("Vérifier avec votre plateforme agréée que vous êtes dans l’annuaire officiel. Tester la réception d’une vraie facture électronique d’un fournisseur.");
    }
    etapes.push(!aB2B ? "Préparer les données de vos ventes" + NBSP + ": " + (p.biensSeuls ? "" : "séparez les biens et les services dans votre logiciel, et ") + "séparez les ventes en France des ventes à l’étranger."
      : "Mettre à jour votre fichier clients" + NBSP + ": le numéro SIREN de chaque client professionnel français et les adresses de livraison." + (p.biensSeuls ? "" : " Séparer les biens et les prestations de services dans votre logiciel."));
    if (aEreportingTx) {
      etapes.push("Régler l’envoi de vos données de vente (" + (aB2C && aExport ? "particuliers et étranger" : (aB2C ? "ventes aux particuliers" : "opérations avec l’étranger")) + ") selon votre régime de TVA" + NBSP + ": " + rythmeTx + ". Vérifier aussi que votre logiciel de caisse ou de facturation est relié à la plateforme.");
    } else if (enFranchise) {
      etapes.push("Ajouter les quatre nouvelles mentions à vos factures. " + (paiements ? "Vérifier que les paiements de vos services sont bien transmis (" + rythmePaiement + "). " : "") + "Prévoir le passage à la TVA dans votre plateforme agréée si votre chiffre d’affaires approche les seuils de la franchise.");
    } else {
      etapes.push("Ajouter les quatre nouvelles mentions à vos factures aux entreprises françaises." + (paiements ? " Vérifier que les paiements de vos services sont bien transmis (" + rythmePaiement + ")." : ""));
    }
    etapes.push(estGe
      ? "Garder la trace de vos démarches et des incidents. Former les équipes comptables à suivre chaque facture, qu’elle soit déposée, rejetée, refusée ou encaissée, et contrôler les écarts chaque mois."
      : "Apprendre à suivre l’état de chaque facture sur la plateforme, et prévoir un test " + (aB2B ? "d’envoi" : "de transmission des données") + " au premier semestre 2027, avant l’échéance du " + EA.dateTexte(dateEmission) + ".");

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
      autoliquidation: Boolean(p.autoliquidation) && !p.biensSeuls,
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
        ? "Recevoir est déjà obligatoire, envoyer le sera le " + EA.dateTexte(r.dateEmission)
        : "Vous devez recevoir et envoyer des factures électroniques";
    }
    return r.joursEreporting > 0
      ? "Réception déjà obligatoire, transmission le " + EA.dateTexte(r.dateEreporting)
      : "Vous devez recevoir vos factures et transmettre vos ventes";
  }

  function origines(r) {
    function date(iso, jours) {
      return EA.dateTexte(iso) + NNBSP + ": " + (jours > 0 ? "dans " + plurielJours(jours) : (jours === 0 ? "aujourd’hui" : "en vigueur depuis " + plurielJours(-jours)));
    }
    var lignes = [{ libelle: "Recevoir des factures électroniques", calcul: date(r.dateReception, r.joursReception), cle: r.clesDates.reception }];
    if (r.ventesFrance) { lignes.push({ libelle: "Envoyer des factures électroniques", calcul: date(r.dateEmission, r.joursEmission), cle: r.clesDates.emission }); }
    if (r.ventesParticuliers || r.ventesEtranger || r.paiements) {
      lignes.push({ libelle: "Transmettre les données (e-reporting)", calcul: date(r.dateEreporting, r.joursEreporting), cle: r.clesDates.ereporting });
      lignes.push({ libelle: "Rythme de transmission", calcul: "Selon le régime de TVA coché", hypothese: "BOFiP, " + [r.ventesParticuliers || r.ventesEtranger ? "BOI-TVA-DECLA-20-30-50-30 (transactions)" : "", r.paiements ? "BOI-TVA-DECLA-20-30-60 (paiements)" : ""].filter(Boolean).join(" et ") });
    }
    if (r.biensSeuls) { lignes.push({ libelle: "Paiements reçus", calcul: "Aucun service vendu" + NNBSP + ": rien à transmettre", hypothese: "D’après votre réponse, à revoir si vous facturez un service" }); }
    if (r.autoliquidation) { lignes.push({ libelle: "Paiements reçus", calcul: "Services en autoliquidation" + NNBSP + ": rien à transmettre", hypothese: "D’après votre réponse. BOFiP, BOI-TVA-DECLA-20-30-60, § 20" }); }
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
      phrases.push("Si vous vendez des services, les paiements reçus sont aussi à déclarer par cette voie, " + (r.regimeTva === "franchise" ? "tous les deux mois" : "une fois par mois") + ", " + (donneesFutures ? "à partir du " : "depuis le ") + EA.dateTexte(r.dateEreporting) + ". Les factures dont votre client déclare la TVA à votre place (autoliquidation) n’entrent pas dans cette déclaration des paiements.");
      verifier.push(r.regimeTva === "franchise"
        ? "Votre franchise de TVA" + NNBSP + ": si vous en sortez, le rythme de transmission change."
        : "L’option pour payer la TVA dès la facture (TVA sur les débits), qui change la déclaration des paiements.");
    } else if (r.autoliquidation) {
      phrases.push("Pour vos services, vos clients déclarent la TVA à votre place (autoliquidation). Les paiements de ces factures ne sont pas à transmettre.");
      verifier.push("L’autoliquidation" + NNBSP + ": elle doit s’appliquer à tous vos services. Dès que vous en facturez un avec TVA, son paiement peut être à déclarer.");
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
    var auto = document.getElementById("autoliquidation");
    return { taille: taille, clients: clients, regime_tva: regime, plateforme: plateforme, biensSeuls: Boolean(biens && biens.checked), autoliquidation: Boolean(auto && auto.checked) };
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
      EA.el("p", { "class": "grand" }, reponse(r))
    ];
    if (r.titreStatut) { noeuds.push(EA.el("p", null, EA.el("strong", null, r.titreStatut + "."))); }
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
    noeuds.push(EA.el("p", { "class": "aide" }, "Réponse établie le " + EA.dateTexte(new Date()) + ". Cochez vos étapes, puis imprimez. Aucune donnée n’est envoyée."));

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
    // La saisie exige les données de la page. Le diagnostic peut aussi recevoir les valeurs via EA.c.
    if (!window.EA || !window.EA_DONNEES) { return; }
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
