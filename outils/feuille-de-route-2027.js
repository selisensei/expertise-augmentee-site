(function () {
  "use strict";
  var EA = window.EA;
  var NBSP = "\u00a0";
  var NNBSP = "\u202f";

  var PROFILS = {
    cabinet: "Cabinet (expert-comptable / avocat)",
    pme: "PME / TPE",
    eti_ge: "ETI / Grande entreprise",
    micro: "Micro-entreprise"
  };

  var REGIMES_TVA = {
    rsi: "Régime simplifié (une déclaration de TVA par an)",
    reel_mensuel: "Réel normal mensuel (CA3 mensuelle)",
    reel_trimestriel: "Réel normal trimestriel (CA3 trimestrielle)",
    franchise: "Franchise en base de TVA"
  };

  var USAGES_IA = {
    aucun: "Aucun usage identifié",
    ponctuel: "Usage ponctuel équipe",
    production: "Déployé en production / relation client"
  };

  var POIDS_STATUT = {
    critique: 0,
    prioritaire: 1,
    a_preparer: 2,
    veille: 3
  };

  function val(cle, defaut) {
    try {
      return EA.c(cle).valeur;
    } catch (_e) {
      return defaut;
    }
  }

  function aujourdhuiIso() {
    var d = new Date();
    var m = String(d.getMonth() + 1);
    var j = String(d.getDate());
    return d.getFullYear() + "-" + (m.length < 2 ? "0" + m : m) + "-" + (j.length < 2 ? "0" + j : j);
  }

  function dateLisible(iso) {
    if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
      return String(iso || "Continu 2027");
    }
    try {
      return EA.dateTexte(iso);
    } catch (_e) {
      return iso;
    }
  }

  function el(tag, attrs, enfants) {
    var noeud = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === "className") {
          noeud.className = attrs[k];
        } else if (k === "textContent") {
          noeud.textContent = attrs[k];
        } else {
          noeud.setAttribute(k, attrs[k]);
        }
      });
    }
    if (enfants) {
      enfants.forEach(function (enfant) {
        if (enfant == null) { return; }
        if (typeof enfant === "string") {
          noeud.appendChild(document.createTextNode(enfant));
        } else {
          noeud.appendChild(enfant);
        }
      });
    }
    return noeud;
  }

  function ajouterLienUnique(liste, vus, href, label, motif) {
    if (!href || vus[href]) { return; }
    vus[href] = true;
    liste.push({ href: href, label: label, motif: motif });
  }

  function calculer(p) {
    if (!p || typeof p !== "object") {
      return { erreur: "Paramètres de simulation invalides." };
    }
    var profil = PROFILS[p.profil] ? p.profil : "pme";
    var caHt = Number(p.caHt);
    var effectif = Number(p.effectif);
    var regimeTva = REGIMES_TVA[p.regimeTva] ? p.regimeTva : "rsi";
    var usageIa = USAGES_IA[p.usageIa] ? p.usageIa : "ponctuel";
    var refIso = (typeof p.dateReference === "string" && /^\d{4}-\d{2}-\d{2}$/.test(p.dateReference))
      ? p.dateReference
      : aujourdhuiIso();

    if (!Number.isFinite(caHt) || caHt < 0) {
      return { erreur: "Indiquez un chiffre d’affaires HT annuel positif ou nul." };
    }
    if (!Number.isFinite(effectif) || effectif < 0) {
      return { erreur: "Indiquez un effectif moyen annuel positif ou nul." };
    }

    var dFeReception = val("fe_reception_toutes", "2026-09-01");
    var dFeEmissionGe = val("fe_emission_ge_eti", "2026-09-01");
    var dFeEmissionPme = val("fe_emission_pme_micro", "2027-09-01");
    var dFeErepGe = val("fe_ereporting_ge_eti", "2026-09-01");
    var dFeErepPme = val("fe_ereporting_pme_micro", "2027-09-01");

    var dFinRsi = val("tva_fin_rsi_date", "2027-01-01");
    var seuilCa3TrimN1 = val("tva_ca3_trimestriel_seuil_n1", 1000000);
    var seuilCa3TrimN = val("tva_ca3_trimestriel_seuil_n", 1100000);
    var seuilFranchiseServ = val("tva_seuil_services", 37500);
    var seuilFranchiseVent = val("tva_seuil_ventes", 85000);

    var s11 = val("seuil_social_11", 11);
    var s20 = val("seuil_social_20", 20);
    var s50 = val("seuil_social_50", 50);
    var s250 = val("seuil_social_250", 250);
    var gelAns = val("seuil_social_gel_annees", 5);

    var dAiFormation = val("ai_act_formation_date", "2025-02-02");
    var dAiArt50 = val("ai_act_art50_date", "2026-08-02");

    var csrdCa = val("csrd_seuil_ca", 50000000);
    var csrdSal = val("csrd_seuil_salaries", 250);
    var csrdOmnibus = val("csrd_omnibus_salaries", 1000), csrdOmnibusCa = val("csrd_omnibus_ca", 450000000);

    var estGeEti = profil === "eti_ge" || effectif >= s250 || caHt > csrdCa;
    /* Sans le total du bilan, un chiffre d’affaires élevé ne suffit pas à écarter la catégorie PME : on retient la date la plus proche et on le dit. */
    var tailleADepartager = profil !== "eti_ge" && effectif < s250 && caHt > csrdCa;
    var estCabinet = profil === "cabinet";
    var estMicro = profil === "micro";

    var jalons = [];
    var liens = [];
    var liensVus = {};

    // === 1. FACTURE ÉLECTRONIQUE & E-REPORTING ===
    var feDateEmission = estGeEti ? dFeEmissionGe : dFeEmissionPme;
    var feDateEreporting = estGeEti ? dFeErepGe : dFeErepPme;
    if (estGeEti) {
      jalons.push({
        chantierCode: "facture_electronique",
        chantier: "Facture électronique & e-reporting",
        dateIso: dFeEmissionGe,
        echeance: dateLisible(dFeEmissionGe),
        statutCode: "critique",
        statut: "En vigueur (critique)",
        action: "Sécuriser la réception, l’émission B2B et l’e-reporting GE/ETI via une plateforme agréée (PA) et contrôler la piste d’audit fiable." +
          (tailleADepartager ? " À vérifier\u202f: si le total de votre bilan reste limité, vous pouvez garder la catégorie PME, et l’émission ne devient alors obligatoire que le " + dateLisible(dFeEmissionPme) + "." : ""),
        lienHref: "facture-electronique.html",
        lienLabel: "Facture électronique : vos dates"
      });
    } else {
      jalons.push({
        chantierCode: "facture_electronique",
        chantier: "Facture électronique (réception)",
        dateIso: dFeReception,
        echeance: dateLisible(dFeReception),
        statutCode: "critique",
        statut: "En vigueur (réception)",
        action: estMicro
          ? "Activer une plateforme agréée (PA) pour recevoir les factures fournisseurs au format structuré, obligatoire même en franchise de TVA."
          : (estCabinet
            ? "Confirmer la plateforme agréée (PA) du cabinet et vérifier l’équipement en réception de l’ensemble des dossiers clients."
            : "Confirmer l’inscription sur une plateforme agréée (PA) et fiabiliser l’annuaire SIREN pour la réception des factures fournisseurs."),
        lienHref: "../fiches/facture-electronique-guide-2026-2027.html",
        lienLabel: "Guide facture électronique 2026–2027"
      });
      jalons.push({
        chantierCode: "facture_electronique",
        chantier: "Facture électronique (émission & e-reporting)",
        dateIso: dFeEmissionPme,
        echeance: dateLisible(dFeEmissionPme),
        statutCode: "critique",
        statut: "Échéance majeure 2027",
        action: estMicro
          ? "Passer à un logiciel de facturation compatible Factur-X pour émettre les factures B2B et transmettre l’e-reporting B2C à partir du " + dateLisible(dFeEmissionPme) + "."
          : (estCabinet
            ? "Planifier la bascule d’émission B2B et d’e-reporting de tous les clients PME/TPE avant le " + dateLisible(dFeEmissionPme) + " (mentions obligatoires, statuts de cycle de vie)."
            : "Déployer l’émission au format structuré (Factur-X / UBL / CII) et les flux d’e-reporting B2C/international avant le " + dateLisible(dFeEmissionPme) + "."),
        lienHref: "facture-electronique.html",
        lienLabel: "Facture électronique : vos dates"
      });
    }
    ajouterLienUnique(liens, liensVus, "facture-electronique.html", "Facture électronique : vos dates", "Décompte exact des dates 2026–2027");
    ajouterLienUnique(liens, liensVus, "diagnostic-facture-electronique.html", "Facture électronique : ce qu’il vous reste à préparer", "Identifier flux B2B, B2C et e-reporting");
    ajouterLienUnique(liens, liensVus, "../fiches/facture-electronique-guide-2026-2027.html", "Fiche : Guide facture électronique 2026–2027", "Préparation plateforme agréée et formats");

    // === 2. FIN DU RSI TVA AU 1ER JANVIER 2027 ===
    var tvaCible = "";
    var tvaStatutCode = "veille";
    var tvaStatut = "";
    var tvaAction = "";
    var tvaLienHref = "regime-tva-2027.html";
    var tvaLienLabel = "Simulateur Régime TVA 2027";

    if (regimeTva === "rsi") {
      if (caHt <= seuilCa3TrimN1) {
        tvaCible = "ca3_trimestrielle";
        tvaStatutCode = "critique";
        tvaStatut = "Bascule critique (CA3 trimestrielle)";
        tvaAction = "Fin de la CA12 et des acomptes semestriels : bascule automatique en CA3 trimestrielle le " + dateLisible(dFinRsi) + " (après la clôture pour un exercice décalé ; CA HT ≤ " + EA.eurosEntiers(seuilCa3TrimN1) + "). Caler 4 arrêtés TVA/an" +
          (estCabinet ? " et réorganiser le planning de production des dossiers au régime simplifié de TVA du cabinet." : " (option CA3 mensuelle conseillée en cas de crédit de TVA).");
      } else {
        tvaCible = "ca3_mensuelle";
        tvaStatutCode = "critique";
        tvaStatut = "Bascule critique (CA3 mensuelle)";
        tvaAction = "Suppression du régime simplifié de TVA avec CA HT > " + EA.eurosEntiers(seuilCa3TrimN1) + " : passage obligatoire en CA3 mensuelle dès le " + dateLisible(dFinRsi) + " (après la clôture pour un exercice décalé)" +
          ". Mettre en place une clôture comptable mensuelle et vérifier la trésorerie TVA.";
      }
      tvaLienHref = "../fiches/fin-rsi-tva-2027.html";
      tvaLienLabel = "Fiche : Fin du régime simplifié de TVA 2027";
    } else if (regimeTva === "reel_trimestriel") {
      if (caHt > seuilCa3TrimN1) {
        tvaCible = "ca3_mensuelle";
        tvaStatutCode = "critique";
        tvaStatut = "Passage obligatoire CA3 mensuelle";
        tvaAction = "L’ancien seuil de 4" + NNBSP + "000" + NBSP + "€ de TVA due est abrogé : avec un CA HT > " + EA.eurosEntiers(seuilCa3TrimN1) +
          ", la déclaration CA3 mensuelle devient obligatoire au " + dateLisible(dFinRsi) + ".";
      } else {
        tvaCible = "ca3_trimestrielle";
        tvaStatutCode = "a_preparer";
        tvaStatut = "Maintien CA3 trimestrielle";
        tvaAction = "Maintien en CA3 trimestrielle (CA HT ≤ " + EA.eurosEntiers(seuilCa3TrimN1) + " en N-1 et ≤ " + EA.eurosEntiers(seuilCa3TrimN) + " en N). Vérifier la cohérence des dates d’exigibilité" +
          (estCabinet ? " et accompagner les clients encore au régime simplifié de TVA." : ".");
      }
    } else if (regimeTva === "franchise") {
      tvaCible = "franchise";
      if (caHt > seuilFranchiseServ) {
        tvaStatutCode = "prioritaire";
        tvaStatut = "Vigilance seuils franchise";
        tvaAction = "Non concerné par la fin du régime simplifié de TVA tant que la franchise s’applique, mais CA déclaré > " + EA.eurosEntiers(seuilFranchiseServ) +
          " (seuil services ; " + EA.eurosEntiers(seuilFranchiseVent) + " ventes) : vérifier immédiatement le risque de sortie vers la CA3 trimestrielle.";
      } else {
        tvaStatutCode = "veille";
        tvaStatut = "Non concerné (franchise de TVA)";
        tvaAction = "Franchise en base maintenue sous " + EA.eurosEntiers(seuilFranchiseServ) + " (services) / " + EA.eurosEntiers(seuilFranchiseVent) +
          " (ventes). Mention à porter sur les factures à partir du 1er janvier 2027\u202f: «\u202fTVA non applicable, art. L. 233-3 du code des impositions sur les biens et services (CIBS)\u202f» (l’ancienne référence à l’article 293 B du CGI reste possible jusqu’au 30 juin 2028). Bien surveiller le CA cumulé en cours d’année.";
      }
      tvaLienHref = "franchise-tva.html";
      tvaLienLabel = "Simulateur Franchise TVA";
    } else {
      tvaCible = "ca3_mensuelle";
      tvaStatutCode = estCabinet ? "prioritaire" : "veille";
      tvaStatut = estCabinet ? "Accompagnement des clients au régime simplifié de TVA" : "Déjà conforme (CA3 mensuelle)";
      tvaAction = estCabinet
        ? "Le cabinet déclare déjà en CA3 mensuelle : prioriser la migration des dossiers clients au régime simplifié de TVA vers la CA3 trimestrielle ou mensuelle au " + dateLisible(dFinRsi) + ", ou après la clôture pour un exercice décalé."
        : "Régime déjà aligné en CA3 mensuelle ; préparer la piste d’audit fiable et le rapprochement TVA avec les flux de facturation électronique.";
    }

    jalons.push({
      chantierCode: "tva_2027",
      chantier: "Fin du régime simplifié de TVA & bascule CA3",
      dateIso: dFinRsi,
      echeance: dateLisible(dFinRsi),
      statutCode: tvaStatutCode,
      statut: tvaStatut,
      action: tvaAction,
      lienHref: tvaLienHref,
      lienLabel: tvaLienLabel
    });
    ajouterLienUnique(liens, liensVus, "regime-tva-2027.html", "Régime de TVA 2027 (fin du régime simplifié)", "Déterminer franchise, CA3 trimestrielle ou mensuelle");
    if (regimeTva === "rsi" || estCabinet) {
      ajouterLienUnique(liens, liensVus, "../fiches/fin-rsi-tva-2027.html", "Fiche : Fin du régime simplifié de TVA au 1er janvier 2027", "Calendrier, trésorerie et organisation comptable");
    }
    if (regimeTva === "franchise" || estMicro) {
      ajouterLienUnique(liens, liensVus, "franchise-tva.html", "Franchise de TVA : êtes-vous sous les seuils ?", "Suivre les seuils N-1 et seuils majorés N");
    }

    // === 3. SEUILS SOCIAUX (11 / 20 / 50 / 250 SALARIÉS) ===
    var paliers = [s11, s20, s50, s250];
    var seuilsAtteints = paliers.filter(function (s) { return effectif >= s; });
    var prochainSeuil = null;
    for (var i = 0; i < paliers.length; i += 1) {
      if (effectif < paliers[i]) {
        prochainSeuil = paliers[i];
        break;
      }
    }
    var margeSeuil = prochainSeuil !== null ? Math.round((prochainSeuil - effectif) * 10) / 10 : null;
    var procheProchain = prochainSeuil !== null && (
      (prochainSeuil === s11 && effectif >= 8) ||
      (prochainSeuil === s20 && effectif >= 17) ||
      (prochainSeuil === s50 && effectif >= 45) ||
      (prochainSeuil === s250 && effectif >= 230)
    );

    var socDateIso = effectif >= s50 ? "2027-03-01" : "2027-01-31";
    var socEcheance = effectif >= s50 ? "1er" + NBSP + "mars 2027" : "Janvier 2027 (EMA N-1)";
    var socStatutCode, socStatut, socAction;

    if (effectif === 0) {
      socStatutCode = "veille";
      socStatut = "Aucun seuil franchi (0 salarié)";
      socAction = "Aucune obligation liée aux seuils d’effectif. En cas de recrutement futur, anticiper la DSN et le premier palier à " + s11 + NBSP + "salariés.";
    } else if (effectif >= s250) {
      socStatutCode = "prioritaire";
      socStatut = "Tous paliers atteints (≥ " + s250 + " sal.)";
      socAction = "Publier l’index égalité professionnelle F/H au 1er mars 2027, vérifier le référent harcèlement, la CSA apprentissage, la BDESE et le quota OETH (6" + NBSP + "%).";
    } else if (effectif >= s50) {
      socStatutCode = procheProchain ? "critique" : "prioritaire";
      socStatut = "Palier " + s50 + " sal. actif (prochain : " + prochainSeuil + ")";
      socAction = "Publier l’index égalité F/H au 1er mars 2027, maintenir CSE étendu, BDESE et règlement intérieur, et suivre le compteur de gel PACTE (" + gelAns + " ans) pour FNAL 0,50" + NBSP + "%, PEEC et participation. Marge avant " + prochainSeuil + NBSP + "salariés" + NNBSP + ": " + EA.nombre(margeSeuil, 0) + ".";
    } else if (effectif >= s20) {
      socStatutCode = procheProchain ? "prioritaire" : "a_preparer";
      socStatut = procheProchain ? "Approche du seuil " + s50 + " sal." : "Palier " + s20 + " sal. actif (prochain : " + s50 + ")";
      socAction = "Suivre la déclaration OETH (6" + NBSP + "%) et le gel PACTE de " + gelAns + " ans (art. L.130-1 CSS). Prochain palier critique" + NNBSP + ": " + s50 + NBSP + "salariés (marge" + NNBSP + ": " + EA.nombre(margeSeuil, 0) + " — FNAL 0,50" + NBSP + "%, PEEC, BDESE, règlement intérieur).";
    } else if (effectif >= s11) {
      socStatutCode = procheProchain ? "prioritaire" : "a_preparer";
      socStatut = procheProchain ? "Approche du seuil " + s20 + " sal." : "Palier " + s11 + " sal. actif (prochain : " + s20 + ")";
      socAction = "Vérifier l’élection du CSE (12 mois consécutifs, hors gel), le forfait social 8" + NBSP + "% et la contribution formation 1" + NBSP + "% (gel " + gelAns + " ans). Prochain palier à anticiper" + NNBSP + ": " + s20 + NBSP + "salariés (OETH, marge" + NNBSP + ": " + EA.nombre(margeSeuil, 0) + ").";
    } else {
      socStatutCode = procheProchain ? "prioritaire" : "veille";
      socStatut = procheProchain ? "Approche du seuil " + s11 + " sal." : "Sous 11 salariés (prochain : " + s11 + ")";
      socAction = "Calculer l’effectif moyen annuel (EMA) en janvier 2027. Prochain palier à anticiper" + NNBSP + ": " + s11 + NBSP + "salariés (marge" + NNBSP + ": " + EA.nombre(margeSeuil, 0) + " — CSE sur 12 mois, forfait social 8" + NBSP + "% sous gel " + gelAns + " ans).";
    }

    jalons.push({
      chantierCode: "seuils_sociaux",
      chantier: "Seuils sociaux (11 / 20 / 50 / 250)",
      dateIso: socDateIso,
      echeance: socEcheance,
      statutCode: socStatutCode,
      statut: socStatut,
      action: socAction,
      lienHref: "seuils-sociaux.html",
      lienLabel: "Simulateur Seuils sociaux"
    });
    ajouterLienUnique(liens, liensVus, "seuils-sociaux.html", "Simulateur Seuils sociaux (11, 20, 50, 250)", "Vérifier obligations déclenchées et gel 5 ans");
    if (effectif >= s11) {
      ajouterLienUnique(liens, liensVus, "../fiches/controle-urssaf-paie.html", "Fiche : Contrôle URSSAF et paie", "Sécuriser effectifs EMA et cotisations");
    }

    // === 4. AI ACT (ART. 4 MAÎTRISE & ART. 50 TRANSPARENCE + CLAUSE LETTRE DE MISSION) ===
    var aiDateIso, aiStatutCode, aiStatut, aiAction, aiLienHref, aiLienLabel;
    if (usageIa === "production") {
      aiDateIso = dAiArt50;
      aiStatutCode = "critique";
      aiStatut = "En vigueur (art. 4 & art. 50)";
      aiAction = estCabinet
        ? "Obligations art. 4 (maîtrise IA) et art. 50 (transparence depuis le " + dateLisible(dAiArt50) + ") en vigueur : insérer la clause IA dans les lettres de mission / conventions d’honoraires, signer les contrats RGPD art. 28 zéro réentraînement et tracer la formation des équipes."
        : "Obligations art. 4 (formation équipes) et art. 50 (transparence et marquage depuis le " + dateLisible(dAiArt50) + ") en vigueur : tenir le registre des outils IA, vérifier les contrats fournisseurs (zéro réentraînement) et afficher les mentions de transparence client.";
      aiLienHref = estCabinet ? "generateur-clause-ia.html" : "diagnostic-ai-act.html";
      aiLienLabel = estCabinet ? "Clause sur l’IA pour vos contrats" : "Utiliser l’IA au travail : vos obligations";
    } else if (usageIa === "ponctuel") {
      aiDateIso = dAiFormation;
      aiStatutCode = "prioritaire";
      aiStatut = "À formaliser (art. 4 en vigueur)";
      aiAction = estCabinet
        ? "L’obligation de maîtrise IA (art. 4) s’applique depuis le " + dateLisible(dAiFormation) + " : adopter une charte interne (zéro pièce client identifiable hors contrat sécurisé), former l’équipe et préparer la clause IA lettre de mission."
        : "L’obligation de maîtrise IA (art. 4) s’applique depuis le " + dateLisible(dAiFormation) + " : diffuser une charte d’usage IA, sensibiliser les utilisateurs aux risques de confidentialité et préparer le cadre art. 50 avant tout usage client.";
      aiLienHref = "diagnostic-ai-act.html";
      aiLienLabel = "Utiliser l’IA au travail : vos obligations";
    } else {
      aiDateIso = dAiFormation;
      aiStatutCode = "veille";
      aiStatut = "Prévention shadow IA";
      aiAction = "Même sans déploiement officiel, encadrer les usages spontanés par une note interne interdisant la saisie de données confidentielles sur des services grand public et anticiper la formation art. 4 avant tout projet IA.";
      aiLienHref = "diagnostic-ai-act.html";
      aiLienLabel = "Utiliser l’IA au travail : vos obligations";
    }

    jalons.push({
      chantierCode: "ai_act",
      chantier: "AI Act (art. 4, art. 50 & clause IA)",
      dateIso: aiDateIso,
      echeance: dateLisible(aiDateIso) + " (en vigueur)",
      statutCode: aiStatutCode,
      statut: aiStatut,
      action: aiAction,
      lienHref: aiLienHref,
      lienLabel: aiLienLabel
    });
    ajouterLienUnique(liens, liensVus, "diagnostic-ai-act.html", "Utiliser l’IA au travail : vos obligations", "Qualifier les usages et risques (art. 4, 5 et 50)");
    if (usageIa !== "aucun" || estCabinet) {
      ajouterLienUnique(liens, liensVus, "generateur-clause-ia.html", "Clause sur l’IA pour vos contrats", "Rédiger clause lettre de mission et charte interne");
    }
    if (estCabinet) {
      ajouterLienUnique(liens, liensVus, "../fiches/ia-au-cabinet.html", "Fiche : IA au cabinet", "Gouvernance, secret professionnel et déontologie");
    }

    // === 5. CSRD / NORME VOLONTAIRE VSME ===
    var csrdStatutCode, csrdStatut, csrdAction, csrdMode;
    if (effectif > csrdOmnibus && caHt > csrdOmnibusCa) {
      csrdMode = "csrd_direct_omnibus";
      csrdStatutCode = "critique";
      csrdStatut = "CSRD directe (> " + EA.nombre(csrdOmnibus, 0) + " salariés et > " + EA.eurosEntiers(csrdOmnibusCa) + " de CA)";
      csrdAction = "Les deux seuils de la directive (UE) 2026/470 sont dépassés : piloter la double matérialité, l’audit durabilité CAC/OTI et plafonner les demandes fournisseurs PME au format VSME.";
    } else if (estGeEti || effectif > csrdSal || caHt > csrdCa) {
      csrdMode = "csrd_transition_omnibus";
      csrdStatutCode = "prioritaire";
      csrdStatut = "Périmètre CSRD / Omnibus à confirmer";
      csrdAction = "Seuils grande entreprise atteints ou approchés (" + csrdSal + " salariés / " + EA.eurosEntiers(csrdCa) + " de CA) : vérifier avec le CAC la sortie prévue par la directive (UE) 2026/470, qui réserve l’obligation au-delà de " + EA.nombre(csrdOmnibus, 0) + " salariés et " + EA.eurosEntiers(csrdOmnibusCa) + " de CA, et structurer un socle d’indicateurs VSME.";
    } else if (estCabinet) {
      csrdMode = "vsme_conseil_cabinet";
      csrdStatutCode = "a_preparer";
      csrdStatut = "Hors CSRD directe (offre VSME)";
      csrdAction = "Hors champ CSRD direct : préparer une trame d’accompagnement légère sur la norme volontaire VSME pour répondre aux demandes ESG reçues par les clients PME.";
    } else if (!estMicro && (effectif >= s50 || caHt >= 2000000)) {
      csrdMode = "vsme_recommandee";
      csrdStatutCode = "a_preparer";
      csrdStatut = "Norme volontaire VSME recommandée";
      csrdAction = "Hors champ CSRD direct, mais exposition probable via banques et grands comptes : préparer une fiche synthétique VSME (énergie, émissions, effectifs) comme bouclier chaîne de valeur.";
    } else {
      csrdMode = "hors_champ";
      csrdStatutCode = "veille";
      csrdStatut = "Hors champ CSRD direct";
      csrdAction = "Aucune obligation directe CSRD. Archiver simplement les factures d’énergie par exercice et s’appuyer sur le module de base VSME uniquement en cas de sollicitation bancaire ou d’appel d’offres.";
    }

    jalons.push({
      chantierCode: "csrd_vsme",
      chantier: "CSRD / Norme volontaire VSME",
      dateIso: "2027-12-31",
      echeance: "Clôture 2027",
      statutCode: csrdStatutCode,
      statut: csrdStatut,
      action: csrdAction,
      lienHref: "diagnostic-csrd.html",
      lienLabel: "Rapport de durabilité : êtes-vous concerné ?"
    });
    ajouterLienUnique(liens, liensVus, "diagnostic-csrd.html", "Rapport de durabilité : êtes-vous concerné ?", "Vérifier les seuils et préparer le module VSME");

    // Tri chronologique strict, puis par sévérité
    jalons.sort(function (a, b) {
      if (a.dateIso !== b.dateIso) {
        return a.dateIso < b.dateIso ? -1 : 1;
      }
      return (POIDS_STATUT[a.statutCode] || 9) - (POIDS_STATUT[b.statutCode] || 9);
    });

    var nbCritiques = 0;
    var nbPrioritaires = 0;
    jalons.forEach(function (j) {
      if (j.statutCode === "critique") { nbCritiques += 1; }
      if (j.statutCode === "prioritaire") { nbPrioritaires += 1; }
    });

    var prochainJalon = null;
    for (var k = 0; k < jalons.length; k += 1) {
      if (jalons[k].dateIso >= refIso && jalons[k].statutCode !== "veille") {
        prochainJalon = jalons[k];
        break;
      }
    }
    if (!prochainJalon) {
      for (var m = 0; m < jalons.length; m += 1) {
        if (jalons[m].dateIso >= refIso) {
          prochainJalon = jalons[m];
          break;
        }
      }
    }
    if (!prochainJalon && jalons.length > 0) {
      prochainJalon = jalons[jalons.length - 1];
    }

    var prioriteGlobale, prioriteLibelle;
    if (nbCritiques >= 3) {
      prioriteGlobale = "critique";
      prioriteLibelle = "Priorité critique (" + nbCritiques + " échéances majeures à sécuriser)";
    } else if (nbCritiques >= 2 || (nbCritiques >= 1 && nbPrioritaires >= 2)) {
      prioriteGlobale = "elevee";
      prioriteLibelle = "Priorité élevée (" + nbCritiques + " échéance" + (nbCritiques > 1 ? "s" : "") + " critique" + (nbCritiques > 1 ? "s" : "") + ")";
    } else if (nbCritiques >= 1 || nbPrioritaires >= 1) {
      prioriteGlobale = "moderee";
      prioriteLibelle = "Priorité modérée (chantiers ciblés à planifier)";
    } else {
      prioriteGlobale = "veille";
      prioriteLibelle = "Veille active (conformité maîtrisée)";
    }

    return {
      profil: profil,
      profilLibelle: PROFILS[profil],
      caHt: caHt,
      effectif: effectif,
      regimeTva: regimeTva,
      regimeTvaLibelle: REGIMES_TVA[regimeTva],
      usageIa: usageIa,
      usageIaLibelle: USAGES_IA[usageIa],
      dateReference: refIso,
      prioriteGlobale: prioriteGlobale,
      prioriteLibelle: prioriteLibelle,
      compteurs: {
        critiques: nbCritiques,
        prioritaires: nbPrioritaires,
        totalJalons: jalons.length,
        chantiers: 5
      },
      prochainJalon: prochainJalon,
      synthese: {
        factureElectronique: {
          estGeEti: estGeEti,
          reception: dFeReception,
          emission: feDateEmission,
          ereporting: feDateEreporting
        },
        tva2027: {
          dateFinRsi: dFinRsi,
          regimeActuel: regimeTva,
          regimeCible: tvaCible
        },
        seuilsSociaux: {
          seuilsAtteints: seuilsAtteints,
          prochainSeuil: prochainSeuil,
          margeProchainSeuil: margeSeuil,
          procheProchain: procheProchain
        },
        aiAct: {
          usage: usageIa,
          clauseRecommandee: usageIa === "production" || (estCabinet && usageIa !== "aucun"),
          dateArt4: dAiFormation,
          dateArt50: dAiArt50
        },
        csrdVsme: {
          mode: csrdMode
        }
      },
      jalons: jalons,
      liensRecommandes: liens
    };
  }

  function pluriel(n, mot) { return EA.nombre(n, 0) + NBSP + mot + (n > 1 ? "s" : ""); }

  /* Ce que demande une date, en quelques mots. */
  function quoiFaire(r, j) {
    if (j.chantierCode === "tva_2027") {
      return j.statutCode === "prioritaire"
        ? (r.regimeTva === "franchise" ? "franchise de TVA à vérifier" : "clients au régime simplifié de TVA à basculer")
        : { ca3_trimestrielle: "TVA à déclarer chaque trimestre", ca3_mensuelle: "TVA à déclarer chaque mois", franchise: "franchise de TVA à suivre" }[r.synthese.tva2027.regimeCible];
    }
    if (j.chantierCode === "facture_electronique") { return j.dateIso === r.synthese.factureElectronique.emission ? "factures électroniques à émettre" : "factures électroniques à recevoir"; }
    if (j.chantierCode === "seuils_sociaux") { return r.effectif >= val("seuil_social_50", 50) ? "index égalité femmes-hommes à publier" : "effectif moyen à calculer"; }
    return j.chantierCode === "csrd_vsme" ? "données de durabilité à préparer" : "usage de l’IA à encadrer";
  }

  /* La réponse en une phrase : la prochaine date et ce qu’elle demande. */
  function reponse(r) {
    var j = r.prochainJalon;
    if (!j || j.dateIso < r.dateReference) { return "Toutes les dates de votre feuille de route sont passées"; }
    var quand = "Au " + dateLisible(j.dateIso);
    if (j.chantierCode === "seuils_sociaux" && r.effectif < val("seuil_social_50", 50)) { quand = "En janvier 2027"; }
    if (j.chantierCode === "csrd_vsme") { quand = "D’ici fin 2027"; }
    return quand + NNBSP + ": " + quoiFaire(r, j);
  }

  /* D’aujourd’hui à la dernière date : ce qui reste à faire. Le passé reste dans le tableau. */
  function figures(r) {
    if (r.erreur) { return null; }
    var jalons = r.jalons.filter(function (j) { return j.dateIso >= r.dateReference && (j.statutCode !== "veille" || j === r.prochainJalon); }).map(function (j) {
      /* L’effectif se calcule en janvier, sans jour imposé. */
      var quoi = quoiFaire(r, j) + (j.chantierCode === "seuils_sociaux" && r.effectif < val("seuil_social_50", 50) ? " en janvier" : "");
      return { date: j.dateIso, nom: quoi.charAt(0).toUpperCase() + quoi.slice(1), cle: j === r.prochainJalon };
    });
    if (!jalons.length) { return null; }
    return { type: "frise", titre: "Vos prochaines dates", jalons: [{ date: r.dateReference, nom: "Aujourd’hui" }].concat(jalons) };
  }

  function origines(r) {
    var s = r.synthese, fe = s.factureElectronique, ca = EA.eurosEntiers(r.caHt), lignes = [];
    var seuilTrim = val("tva_ca3_trimestriel_seuil_n1", 1000000), gel = val("seuil_social_gel_annees", 5);
    lignes.push({ libelle: "Recevoir des factures électroniques", calcul: "Depuis le " + dateLisible(fe.reception) + ", pour toutes les entreprises", cle: "fe_reception_toutes" });
    lignes.push({ libelle: "Émettre des factures électroniques", calcul: dateLisible(fe.emission) + ", calendrier des " + (fe.estGeEti ? "grandes entreprises et ETI" : "PME et micro-entreprises"), cle: fe.estGeEti ? "fe_emission_ge_eti" : "fe_emission_pme_micro" });
    if (r.regimeTva === "rsi") { lignes.push({ libelle: "Fin du régime simplifié de TVA", calcul: dateLisible(s.tva2027.dateFinRsi), cle: "tva_fin_rsi_date" }); }
    if (r.regimeTva === "rsi" || r.regimeTva === "reel_trimestriel") {
      lignes.push({ libelle: "Rythme de TVA en 2027", calcul: ca + (r.caHt > seuilTrim ? " > " : " ≤ ") + EA.eurosEntiers(seuilTrim) + NNBSP + ": déclaration chaque " + (r.caHt > seuilTrim ? "mois" : "trimestre"), cle: "tva_ca3_trimestriel_seuil_n1" });
    }
    if (r.regimeTva === "franchise") {
      var seuil = val("tva_seuil_services", 37500);
      lignes.push({ libelle: "Franchise de TVA, seuil des services", calcul: ca + (r.caHt > seuil ? " > " : " ≤ ") + EA.eurosEntiers(seuil), cle: "tva_seuil_services" });
    }
    if (s.seuilsSociaux.prochainSeuil !== null) {
      lignes.push({ libelle: "Prochain seuil d’effectif", calcul: s.seuilsSociaux.prochainSeuil + " − " + EA.nombre(r.effectif, 0) + " = " + pluriel(s.seuilsSociaux.margeProchainSeuil, "salarié") + " de marge", cle: "seuil_social_" + s.seuilsSociaux.prochainSeuil });
    }
    lignes.push({ libelle: "Délai avant l’effet d’un seuil", calcul: gel + " années civiles de suite au-dessus du seuil", cle: "seuil_social_gel_annees" });
    if (r.usageIa !== "aucun") { lignes.push({ libelle: "Équipe à former à l’IA", calcul: "Depuis le " + dateLisible(s.aiAct.dateArt4), cle: "ai_act_formation_date" }); }
    if (r.usageIa === "production") { lignes.push({ libelle: "Transparence sur l’IA", calcul: "Depuis le " + dateLisible(s.aiAct.dateArt50), cle: "ai_act_art50_date" }); }
    lignes.push({ libelle: "Niveau de priorité", calcul: pluriel(r.compteurs.critiques, "point") + " critique" + (r.compteurs.critiques > 1 ? "s" : "") + ", " + pluriel(r.compteurs.prioritaires, "point") + " prioritaire" + (r.compteurs.prioritaires > 1 ? "s" : ""), hypothese: "Classement propre à cet outil, sans valeur officielle" });
    return lignes;
  }

  /* Explication à remettre au client : phrases fixes, dates et seuils du plan. */
  function lectureClient(r) {
    var s = r.synthese, fe = s.factureElectronique, fin = dateLisible(s.tva2027.dateFinRsi), phrases = [], verifier = [], j = r.prochainJalon;
    var emissionFuture = fe.emission > r.dateReference, tvaFuture = s.tva2027.dateFinRsi > r.dateReference;
    phrases.push("Factures" + NNBSP + ": " + (fe.emission === fe.reception
      ? "vous devez recevoir et envoyer des factures électroniques depuis le " + dateLisible(fe.reception) + "."
      : "vous devez pouvoir recevoir des factures électroniques depuis le " + dateLisible(fe.reception) + ". " +
        (emissionFuture ? "Vous devrez aussi en envoyer à partir du " : "Vous devez aussi en envoyer depuis le ") + dateLisible(fe.emission) + "."));
    var rythme = s.tva2027.regimeCible === "ca3_mensuelle" ? "chaque mois" : "chaque trimestre";
    if (r.regimeTva === "rsi") {
      phrases.push("TVA" + NNBSP + ": la déclaration annuelle " + (tvaFuture ? "disparaît le " : "a disparu le ") + fin + ", ou après la clôture si votre exercice ne finit pas le 31" + NBSP + "décembre. Avec " + EA.eurosEntiers(r.caHt) + " de chiffre d’affaires, vous " + (tvaFuture ? "déclarerez" : "déclarez") + " la TVA " + rythme + ".");
    } else if (r.regimeTva === "franchise" && r.caHt > val("tva_seuil_services", 37500)) {
      phrases.push("TVA" + NNBSP + ": vous n’en facturez pas aujourd’hui, mais votre chiffre d’affaires dépasse " + EA.eurosEntiers(val("tva_seuil_services", 37500)) + ", le seuil des services. Pour des ventes, il est de " + EA.eurosEntiers(val("tva_seuil_ventes", 85000)) + ". Votre situation est à vérifier sans attendre.");
    } else if (r.regimeTva === "franchise") {
      phrases.push("TVA" + NNBSP + ": vous n’en facturez pas aujourd’hui. Cela peut changer au-delà de " + EA.eurosEntiers(val("tva_seuil_services", 37500)) + " par an pour des services, ou de " + EA.eurosEntiers(val("tva_seuil_ventes", 85000)) + " pour des ventes.");
    } else if (r.regimeTva === "reel_trimestriel" && s.tva2027.regimeCible === "ca3_mensuelle") {
      phrases.push("TVA" + NNBSP + ": avec " + EA.eurosEntiers(r.caHt) + " de chiffre d’affaires, vous " + (tvaFuture ? "passerez" : "êtes passé") + " à une déclaration chaque mois au " + fin + ".");
    } else {
      phrases.push("TVA" + NNBSP + ": vous continuez à la déclarer " + rythme + "." + (r.profil === "cabinet" ? " Vos clients au régime simplifié, eux, " + (tvaFuture ? "changeront de rythme le " : "ont changé de rythme le ") + fin + ", ou après leur clôture si leur exercice ne finit pas le 31" + NBSP + "décembre." : ""));
    }
    var soc = s.seuilsSociaux;
    phrases.push("Équipe" + NNBSP + ": " + (r.effectif > 0 ? "vous comptez " + pluriel(r.effectif, "salarié") + ". " : "vous n’avez pas de salarié. ") +
      (soc.prochainSeuil === null
        ? "Tous les seuils suivis ici sont atteints."
        : "De nouvelles obligations peuvent s’ajouter à partir de " + soc.prochainSeuil + NBSP + "salariés."));
    if (r.usageIa !== "aucun") {
      phrases.push("IA" + NNBSP + ": les personnes qui l’utilisent doivent être formées depuis le " + dateLisible(s.aiAct.dateArt4) + (r.usageIa === "production" ? ". Vos clients doivent aussi savoir quand ils échangent avec une IA, depuis le " + dateLisible(s.aiAct.dateArt50) + "." : "."));
    }
    if (r.regimeTva === "rsi" || r.regimeTva === "reel_trimestriel") {
      verifier.push("Votre chiffre d’affaires" + NNBSP + ": au-delà de " + EA.eurosEntiers(val("tva_ca3_trimestriel_seuil_n1", 1000000)) + ", la TVA se déclare chaque mois.");
    }
    verifier.push("La catégorie de votre entreprise, qui fixe la date d’envoi des factures électroniques.");
    if (soc.procheProchain) { verifier.push("Vos recrutements" + NNBSP + ": vous approchez du seuil de " + soc.prochainSeuil + NBSP + "salariés."); }
    verifier.push("Les demandes de données environnementales de vos banques ou de vos grands clients.");
    return {
      titre: (j && j.dateIso >= r.dateReference
        ? "Votre prochaine échéance" + NNBSP + ": " + (j.chantierCode === "csrd_vsme" ? "fin 2027" : (j.chantierCode === "seuils_sociaux" && r.effectif < val("seuil_social_50", 50) ? "janvier 2027" : dateLisible(j.dateIso)))
        : reponse(r)) + ".",
      paragraphes: phrases,
      verifier: verifier,
      reserve: "Plan indicatif d’après cinq réponses. Il ne remplace pas l’étude de votre dossier."
    };
  }

  function rendre(r) {
    var zone = document.getElementById("resultat-contenu");
    var res = document.getElementById("resultat");
    zone.replaceChildren();

    if (r.erreur) {
      zone.appendChild(el("p", { className: "alerte", role: "alert", textContent: r.erreur }));
      res.hidden = false;
      res.focus();
      return;
    }

    zone.appendChild(el("p", { className: "grand", textContent: reponse(r) }));
    if (r.regimeTva === "rsi" && r.prochainJalon && r.prochainJalon.chantierCode === "tva_2027") {
      zone.appendChild(el("p", null, ["Si votre exercice ne finit pas le 31" + NBSP + "décembre, le changement a lieu après votre clôture. ", el("a", { href: "regime-tva-2027.html", textContent: "Trouver votre date" }), "."]));
    }
    zone.appendChild(el("p", null, [el("strong", { textContent: r.prioriteLibelle + "." })]));

    var resumeTexte = r.profilLibelle + " · CA HT" + NNBSP + ": " + EA.eurosEntiers(r.caHt) +
      " · Effectif" + NNBSP + ": " + EA.nombre(r.effectif, 0) + NBSP + "salarié" + (r.effectif > 1 ? "s" : "") +
      " · TVA" + NNBSP + ": " + r.regimeTvaLibelle + ".";
    zone.appendChild(el("p", { textContent: resumeTexte }));

    if (r.prochainJalon) {
      zone.appendChild(el("p", {
        className: "alerte",
        textContent: "Priorité immédiate (" + r.prochainJalon.echeance + " — " + r.prochainJalon.chantier + ")" + NNBSP + ": " + r.prochainJalon.action
      }));
    }

    var MOTS_ENTIERS = "overflow-wrap:break-word;padding-inline:.35rem";
    var thead = el("thead", null, [
      el("tr", null, [
        el("th", { scope: "col", style: MOTS_ENTIERS, textContent: "Échéance" }),
        el("th", { scope: "col", style: MOTS_ENTIERS, textContent: "Chantier" }),
        el("th", { scope: "col", style: MOTS_ENTIERS, textContent: "Statut" }),
        el("th", { scope: "col", style: MOTS_ENTIERS, textContent: "Action prioritaire" }),
        el("th", { scope: "col", style: MOTS_ENTIERS, textContent: "Outil ou fiche liée" })
      ])
    ]);

    /* Sur grand écran, les cinq colonnes sont étroites : un mot n’est coupé que s’il ne tient pas seul. */
    /* Sur téléphone, chaque chantier devient une fiche : le nom de la colonne précède la valeur. */
    function cellule(balise, nom, contenu, attrs) {
      attrs = attrs || {};
      attrs.style = (attrs.style || "") + MOTS_ENTIERS;
      var c = el(balise, attrs, [el("span", { className: "colonne", "aria-hidden": "true", textContent: nom })]);
      c.appendChild(typeof contenu === "string" ? document.createTextNode(contenu) : contenu);
      return c;
    }
    var tbody = el("tbody");
    r.jalons.forEach(function (j) {
      tbody.appendChild(el("tr", null, [
        cellule("th", "Échéance", j.echeance, { scope: "row" }),
        cellule("td", "Chantier", el("strong", { textContent: j.chantier })),
        cellule("td", "Statut", j.statut),
        /* La feuille de style masque la 4e colonne sur téléphone ; ici c’est l’action à mener, elle reste lisible. */
        cellule("td", "Action prioritaire", j.action, { style: "display:revert;" }),
        cellule("td", "Outil ou fiche liée", el("a", { href: j.lienHref, textContent: j.lienLabel, style: "overflow-wrap:break-word" }))
      ]));
    });

    var table = el("table", { className: "lecture-table", style: "font-size:.8rem" }, [
      el("caption", { textContent: "Feuille de route chronologique 2026–2027 (" + r.profilLibelle + ")" }),
      thead,
      tbody
    ]);
    zone.appendChild(el("div", { className: "table-defilante", tabindex: "0", role: "region", "aria-label": "Feuille de route chronologique" }, [table]));

    zone.appendChild(el("h3", { textContent: "Outils et fiches pratiques recommandés" }));
    var listeLiens = el("ul");
    r.liensRecommandes.forEach(function (l) {
      listeLiens.appendChild(el("li", null, [
        el("a", { href: l.href, textContent: l.label }),
        NNBSP + ": " + l.motif + "."
      ]));
    });
    zone.appendChild(listeLiens);

    if (window.EA_LECTURE && window.EA_LECTURE.presenter) {
      window.EA_LECTURE.presenter(zone, { figure: figures(r), origines: origines(r), client: lectureClient(r) });
    }

    res.hidden = false;
    res.focus();
  }

  document.addEventListener("DOMContentLoaded", function () {
    var form = document.getElementById("formulaire");
    if (!form) { return; }
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      rendre(calculer({
        profil: document.getElementById("profil").value,
        caHt: Number(String(document.getElementById("ca_ht").value).replace(",", ".")),
        effectif: Number(String(document.getElementById("effectif").value).replace(",", ".")),
        regimeTva: document.getElementById("regime_tva").value,
        usageIa: document.getElementById("usage_ia").value
      }));
    });
  });

  var api = { calculer: calculer, genererPlan: calculer, reponse: reponse, origines: origines, lectureClient: lectureClient, figures: figures };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; }
  window.EA_FEUILLE_2027 = api;
  window.EA_CURSEURS = {
    ca_ht: function (lire) { var ge = lire("profil") === "eti_ge", pas = ge ? 1000000 : 10000; return [0, Math.max(ge ? 100000000 : 2000000, Math.ceil((Number(lire("ca_ht")) || 0) / pas) * pas), pas]; },
    effectif: function (lire) { return lire("profil") === "eti_ge" ? [0, 1200, 5] : [0, 300, 1]; }
  };
})();
