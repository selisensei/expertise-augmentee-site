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
     p = { taille: "pme"|"micro"|"ge_eti", clients: ["b2b_fr","b2c","export"], regime_tva: "reel_mensuel"|"reel_trimestriel"|"franchise", plateforme: "oui"|"non" } */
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

    var joursReception = ecart(dateReception, ref);
    var joursEmission = ecart(dateEmission, ref);
    var joursEreporting = ecart(dateEreporting, ref);

    /* Rythme e-reporting selon le régime de TVA. */
    var rythmeTx = "";
    var rythmePaiement = "";
    if (p.regime_tva === "reel_mensuel") {
      rythmeTx = "tous les dix jours (trois transmissions par mois)";
      rythmePaiement = "une fois par mois pour les prestations de services (hors option TVA sur les débits)";
    } else if (p.regime_tva === "reel_trimestriel") {
      rythmeTx = "une fois par mois";
      rythmePaiement = "une fois par mois pour les prestations de services (hors option TVA sur les débits)";
    } else {
      rythmeTx = "une fois par bimestre civil (tous les deux mois), uniquement si des opérations ont eu lieu";
      rythmePaiement = "non dû pour les prestations relevant de la franchise en base de TVA (vérifiez en cas de sortie de franchise en cours d’année)";
    }

    /* Niveau d'urgence et synthèse principale. */
    var niveau = "conforme_en_cours";
    var titreStatut = "";
    var alerte = "";
    if (estGe && sansPA) {
      niveau = "urgence_immediate";
      titreStatut = "Mise en conformité immédiate requise";
      alerte = "Pour une grande entreprise ou une ETI, la réception, l’émission B2B France et l’e-reporting s’appliquent depuis le " + EA.dateTexte(dateEmission) + ". Choisissez une plateforme agréée sans attendre et conservez la preuve de vos démarches.";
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
      titreStatut = joursEmission > 0 ? "Bascule émission et e-reporting dans " + plurielJours(joursEmission) : "Émission et e-reporting en vigueur";
      alerte = "";
    }

    /* Flux applicables. */
    var flux = [];
    flux.push({
      nom: "Réception de factures électroniques (e-invoicing entrant)",
      applicable: true,
      echeance: dateReception,
      statut: joursReception <= 0 ? "Déjà obligatoire" : "À venir",
      detail: "Obligatoire pour toutes les entreprises assujetties établies en France, y compris en franchise en base de TVA."
    });
    flux.push({
      nom: "Émission de factures électroniques (B2B France)",
      applicable: aB2B,
      echeance: dateEmission,
      statut: aB2B ? (joursEmission <= 0 ? "Déjà obligatoire" : "Au " + EA.dateTexte(dateEmission)) : "Non concerné sur vos ventes",
      detail: aB2B
        ? "Toutes les factures adressées à des professionnels établis en France doivent transiter par votre plateforme agréée avec les quatre nouvelles mentions obligatoires (SIREN client, adresse de livraison, nature des opérations, option débits)."
        : "Vous n’avez pas coché de clients professionnels en France. Si vous facturez ponctuellement une entreprise française, ce flux s’activera."
    });
    flux.push({
      nom: "E-reporting des transactions (B2C et étranger)",
      applicable: aEreportingTx,
      echeance: dateEreporting,
      statut: aEreportingTx ? (joursEreporting <= 0 ? "Déjà obligatoire" : "Au " + EA.dateTexte(dateEreporting)) : "Non concerné",
      detail: aEreportingTx
        ? "Transmission via votre plateforme agréée des données de ventes aux particuliers" + (aExport ? " et/ou d’opérations avec l’étranger" : "") + ". Rythme" + NBSP + ": " + rythmeTx + "."
        : "Aucun client particulier ni étranger coché. À réactiver si vous ouvrez ce type de ventes."
    });
    flux.push({
      nom: "E-reporting des paiements (encaissements)",
      applicable: p.regime_tva !== "franchise",
      echeance: dateEreporting,
      statut: p.regime_tva === "franchise" ? "Hors champ en franchise" : (joursEreporting <= 0 ? "Déjà obligatoire" : "Au " + EA.dateTexte(dateEreporting)),
      detail: "Concerne les encaissements de prestations de services soumises à la TVA" + NBSP + ": " + rythmePaiement + "."
    });

    /* Plan d'action en 4 étapes adapté au profil. */
    var etapes = [];
    if (sansPA) {
      etapes.push("Choisir une plateforme agréée (PA) sur la liste officielle d’impots.gouv.fr, vérifier son statut d’immatriculation et demander deux devis adaptés à votre volume de factures.");
    } else {
      etapes.push("Vérifier votre inscription dans l’annuaire officiel via votre plateforme agréée et tester la réception réelle d’une facture fournisseur en format structuré.");
    }
    etapes.push("Mettre à jour votre fichier tiers" + NBSP + ": collectez le numéro SIREN de chaque client professionnel français, vérifiez les adresses de livraison et distinguez biens et prestations de services dans votre logiciel.");
    if (aEreportingTx) {
      etapes.push("Paramétrer vos flux d’e-reporting (" + (aB2C && aExport ? "B2C et étranger" : (aB2C ? "ventes aux particuliers" : "opérations avec l’étranger")) + ") selon votre régime de TVA (" + rythmeTx + ") et contrôler le rattachement de votre logiciel de caisse ou de facturation.");
    } else if (p.regime_tva === "franchise") {
      etapes.push("Paramétrer les quatre nouvelles mentions sur vos factures et prévoir la bascule TVA dans votre plateforme agréée si votre chiffre d’affaires approche les seuils de la franchise en base.");
    } else {
      etapes.push("Paramétrer les quatre nouvelles mentions obligatoires sur vos factures B2B France et vérifier la remontée des encaissements pour vos prestations de services (" + rythmePaiement + ").");
    }
    etapes.push(estGe
      ? "Documenter vos démarches et incidents techniques, former les équipes comptables au suivi des statuts de factures (déposée, rejetée, refusée, encaissée) et contrôler les écarts chaque mois."
      : "Former l’équipe ou le dirigeant au suivi des statuts de factures sur la plateforme et planifier un test d’émission à blanc au premier semestre 2027, avant la bascule du " + EA.dateTexte(dateEmission) + ".");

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
      etapes: etapes
    };
  }

  function lireFormulaire() {
    var taille = document.querySelector("input[name=taille]:checked").value;
    var regime = document.querySelector("input[name=regime_tva]:checked").value;
    var plateforme = document.querySelector("input[name=plateforme]:checked").value;
    var clients = Array.prototype.slice.call(document.querySelectorAll("input[name=clients]:checked")).map(function (el) { return el.value; });
    return { taille: taille, clients: clients, regime_tva: regime, plateforme: plateforme };
  }

  function rendre(focusResultat) {
    var r = diagnostiquer(lireFormulaire(), new Date());
    var zone = document.getElementById("resultat-contenu");
    var btnPrint = document.getElementById("imprimer-fiche");
    if (r.erreur) {
      EA.remplacer(zone, EA.el("p", { "class": "alerte", role: "alert" }, r.erreur));
      if (btnPrint) { btnPrint.hidden = true; }
      return;
    }

    var noeuds = [
      EA.el("p", { "class": "compteur" }, !r.estGe && r.joursEmission > 0 ? "J-" + r.joursEmission : "En vigueur"),
      EA.el("p", { "class": "grand", style: "font-size:var(--step-2)" }, r.titreStatut)
    ];
    if (r.alerte) {
      noeuds.push(EA.el("p", { "class": "alerte", role: "status" }, r.alerte));
    }

    noeuds.push(EA.el("h3", null, "Ce qui s’applique à votre entreprise"));
    noeuds.push(EA.el("table", null,
      EA.el("caption", null, "Synthèse des flux et échéances"),
      EA.el("thead", null, EA.el("tr", null,
        EA.el("th", { scope: "col" }, "Flux"),
        EA.el("th", { scope: "col" }, "Statut"),
        EA.el("th", { scope: "col" }, "Ce que cela implique")
      )),
      EA.el("tbody", null, r.flux.map(function (f) {
        return EA.el("tr", null,
          EA.el("th", { scope: "row" }, f.nom),
          EA.el("td", null, EA.el("strong", null, f.statut)),
          EA.el("td", null, f.detail)
        );
      }))
    ));

    noeuds.push(EA.el("h3", null, "Votre plan d’action en quatre étapes"));
    noeuds.push(EA.el("ul", { "class": "checklist" }, r.etapes.map(function (etape, i) {
      return EA.el("li", null, EA.el("label", null,
        EA.el("input", { type: "checkbox", name: "etape-fe-" + (i + 1) }),
        " ",
        EA.el("span", null, EA.el("strong", null, "Étape " + (i + 1) + NNBSP + ":"), " " + etape)
      ));
    })));
    noeuds.push(EA.el("p", { "class": "aide" }, "Diagnostic calculé localement le " + EA.dateTexte(new Date()) + ". Cochez vos étapes puis imprimez la fiche client (aucune donnée n’est envoyée)."));

    EA.remplacer(zone, noeuds);
    if (btnPrint) { btnPrint.hidden = false; }
    if (focusResultat) { document.getElementById("resultat").focus(); }
  }

  document.addEventListener("DOMContentLoaded", function () {
    var form = document.getElementById("formulaire");
    if (!form) { return; }
    form.addEventListener("change", function () { rendre(false); });
    form.addEventListener("submit", function (e) { e.preventDefault(); rendre(true); });
    var btnPrint = document.getElementById("imprimer-fiche");
    if (btnPrint) {
      btnPrint.addEventListener("click", function () { window.print(); });
    }
    rendre(false);
  });

  window.EA_DIAG_FE = { diagnostiquer: diagnostiquer };
})();
