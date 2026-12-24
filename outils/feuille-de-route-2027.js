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

  /* Un effectif moyen a souvent des décimales : 12,5 ne doit pas s’afficher 13. */
  function effectifTexte(x) { return EA.nombre(x, x % 1 === 0 ? 0 : (Math.round(x * 100) % 10 ? 2 : 1)); }

  /* Fin du régime simplifié : le 1er janvier 2027, ou le lendemain d’une clôture de 2027. Null si le mois n’en est pas un. */
  function finSimplifie(mois, dFinRsi) {
    var n = Number(mois);
    if (!(n >= 1 && n <= 11) || n % 1) { return null; }
    var debut = dFinRsi.slice(0, 5) + (n < 9 ? "0" : "") + (n + 1) + "-01", fin = new Date(Date.UTC(Number(dFinRsi.slice(0, 4)), n, 0)).toISOString().slice(0, 10);
    return { cloture: fin, debut: debut, finTrimestre: n % 3 === 0 };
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

    var bilan = p.bilan === undefined || p.bilan === null || p.bilan === "" ? null : Number(p.bilan);
    if (bilan !== null && (!Number.isFinite(bilan) || bilan < 0)) {
      return { erreur: "Indiquez un total du bilan positif ou nul, ou laissez vide." };
    }
    var decalage = regimeTva === "rsi" ? finSimplifie(p.cloture, dFinRsi) : null;

    /* PME : moins de 250 personnes, et chiffre d’affaires ou total du bilan sous son plafond. Au-delà de 50 millions d’euros de chiffre d’affaires, le bilan décide. */
    var pmeBilanMax = val("pme_bilan_max", 43000000);
    var bilanDecide = profil !== "eti_ge" && effectif < s250 && caHt > csrdCa;
    /* Sans le total du bilan, un chiffre d’affaires élevé ne suffit pas à écarter la catégorie PME : on retient la date la plus proche et on le dit. */
    var tailleADepartager = bilanDecide && bilan === null;
    var pmeParBilan = bilanDecide && bilan !== null && bilan <= pmeBilanMax;
    var estGeEti = profil === "eti_ge" || effectif >= s250 || (bilanDecide && !pmeParBilan);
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
        chantier: "Facture électronique",
        dateIso: dFeEmissionGe,
        echeance: dateLisible(dFeEmissionGe),
        statutCode: "critique",
        statut: "En vigueur",
        action: "Vérifiez que votre plateforme agréée reçoit vos factures, envoie celles destinées aux entreprises et transmet vos données de vente. Contrôlez aussi le lien entre commande, facture et paiement (piste d’audit)." +
          (tailleADepartager ? " À vérifier\u202f: si le total de votre bilan ne dépasse pas " + EA.eurosEntiers(pmeBilanMax) + ", vous gardez la catégorie PME, et l’émission ne devient alors obligatoire que le " + dateLisible(dFeEmissionPme) + ". Ajoutez-le dans «\u202fPréciser ma situation\u202f» pour conclure." : ""),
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
        statut: "En vigueur",
        action: estMicro
          ? "Choisissez une plateforme agréée pour recevoir les factures de vos fournisseurs. C’est obligatoire, même en franchise de TVA."
          : (estCabinet
            ? "Confirmez la plateforme agréée du cabinet, puis vérifiez que chaque client peut recevoir ses factures."
            : "Confirmez votre inscription sur une plateforme agréée. Vérifiez votre numéro SIREN dans l’annuaire, pour recevoir les factures de vos fournisseurs."),
        lienHref: "../fiches/facture-electronique-guide-2026-2027.html",
        lienLabel: "Guide facture électronique 2026–2027"
      });
      jalons.push({
        chantierCode: "facture_electronique",
        chantier: "Facture électronique (envoi et données de vente)",
        dateIso: dFeEmissionPme,
        echeance: dateLisible(dFeEmissionPme),
        statutCode: "critique",
        statut: "À préparer",
        action: estMicro
          ? "Prenez un logiciel qui crée des factures électroniques. À partir du " + dateLisible(dFeEmissionPme) + ", il devra envoyer vos factures aux entreprises et transmettre vos ventes aux particuliers."
          : (estCabinet
            ? "Planifiez avant le " + dateLisible(dFeEmissionPme) + " le passage de vos clients PME\u202f: envoi des factures, données de vente, mentions obligatoires et suivi des factures."
            : "Préparez votre logiciel avant le " + dateLisible(dFeEmissionPme) + "\u202f: envoi des factures aux entreprises, et transmission des ventes aux particuliers et à l’étranger.") +
          (pmeParBilan ? " Avec " + EA.eurosEntiers(bilan) + " de bilan, vous gardez la catégorie PME malgré votre chiffre d’affaires." : ""),
        lienHref: "facture-electronique.html",
        lienLabel: "Facture électronique : vos dates"
      });
    }
    ajouterLienUnique(liens, liensVus, "facture-electronique.html", "Facture électronique : vos dates", "Décompte exact des dates 2026–2027");
    ajouterLienUnique(liens, liensVus, "diagnostic-facture-electronique.html", "Facture électronique : ce qu’il vous reste à préparer", "Votre plan d’action en quatre étapes");
    ajouterLienUnique(liens, liensVus, "../fiches/facture-electronique-guide-2026-2027.html", "Fiche : Guide facture électronique 2026–2027", "Préparation plateforme agréée et formats");

    // === 2. FIN DU RÉGIME SIMPLIFIÉ DE TVA AU 1ER JANVIER 2027 ===
    var tvaCible = "";
    var tvaStatutCode = "veille";
    var tvaStatut = "";
    var tvaAction = "";
    var tvaLienHref = "regime-tva-2027.html";
    var tvaLienLabel = "Simulateur Régime TVA 2027";

    if (regimeTva === "rsi") {
      var quandTva = decalage
        ? " après votre clôture du " + dateLisible(decalage.cloture)
        : " le " + dateLisible(dFinRsi) + " (après la clôture pour un exercice décalé)";
      if (caHt <= seuilCa3TrimN1) {
        tvaCible = "ca3_trimestrielle";
        tvaStatutCode = "critique";
        tvaStatut = "Déclaration chaque trimestre";
        tvaAction = "La déclaration annuelle (CA12) et ses acomptes disparaissent" + quandTva + ". Avec " + EA.eurosEntiers(seuilCa3TrimN1) + " de chiffre d’affaires au plus, vous déclarerez la TVA chaque trimestre (formulaire CA3). Prévoyez quatre arrêtés de TVA par an" +
          (estCabinet ? ", et réorganisez le planning de vos dossiers au régime simplifié de TVA." : ". Vous pouvez choisir le rythme mensuel, utile si l’État vous doit souvent de la TVA.");
      } else {
        tvaCible = "ca3_mensuelle";
        tvaStatutCode = "critique";
        tvaStatut = "Déclaration chaque mois";
        tvaAction = "Le régime simplifié de TVA disparaît" + quandTva + ". Au-delà de " + EA.eurosEntiers(seuilCa3TrimN1) + " de chiffre d’affaires, vous déclarerez la TVA chaque mois (formulaire CA3). Organisez un arrêté mensuel et vérifiez votre trésorerie.";
      }
      tvaLienHref = "../fiches/fin-rsi-tva-2027.html";
      tvaLienLabel = "Fiche : Fin du régime simplifié de TVA 2027";
    } else if (regimeTva === "reel_trimestriel") {
      if (caHt > seuilCa3TrimN1) {
        tvaCible = "ca3_mensuelle";
        tvaStatutCode = "critique";
        tvaStatut = "Déclaration chaque mois";
        tvaAction = "Avec plus de " + EA.eurosEntiers(seuilCa3TrimN1) + " de chiffre d’affaires, la déclaration de TVA devient mensuelle au " + dateLisible(dFinRsi) + ". L’ancien seuil de 4" + NNBSP + "000" + NBSP + "€ de TVA due ne s’applique plus.";
      } else {
        tvaCible = "ca3_trimestrielle";
        tvaStatutCode = "a_preparer";
        tvaStatut = "Pas de changement";
        tvaAction = "Vous continuez à déclarer chaque trimestre, tant que votre chiffre d’affaires ne dépasse pas " + EA.eurosEntiers(seuilCa3TrimN1) + " l’année précédente et " + EA.eurosEntiers(seuilCa3TrimN) + " l’année en cours" +
          (estCabinet ? ". Accompagnez vos clients encore au régime simplifié de TVA." : ".");
      }
    } else if (regimeTva === "franchise") {
      tvaCible = "franchise";
      if (caHt > seuilFranchiseServ) {
        tvaStatutCode = "prioritaire";
        tvaStatut = "Seuil à vérifier";
        tvaAction = "Votre chiffre d’affaires dépasse " + EA.eurosEntiers(seuilFranchiseServ) + ", le seuil de la franchise pour les services (" + EA.eurosEntiers(seuilFranchiseVent) + " pour les ventes). Vérifiez dès maintenant si vous devez facturer la TVA.";
      } else {
        tvaStatutCode = "veille";
        tvaStatut = "Franchise de TVA maintenue";
        tvaAction = "Vous ne facturez pas la TVA tant que vous restez sous " + EA.eurosEntiers(seuilFranchiseServ) + " pour des services, ou " + EA.eurosEntiers(seuilFranchiseVent) +
          " pour des ventes. Mention à porter sur les factures à partir du 1er janvier 2027\u202f: «\u202fTVA non applicable, art. L. 233-3 du code des impositions sur les biens et services (CIBS)\u202f» (l’ancienne référence à l’article 293 B du CGI reste possible jusqu’au 30 juin 2028). Surveillez votre chiffre d’affaires en cours d’année.";
      }
      tvaLienHref = "franchise-tva.html";
      tvaLienLabel = "Simulateur Franchise TVA";
    } else {
      tvaCible = "ca3_mensuelle";
      tvaStatutCode = estCabinet ? "prioritaire" : "veille";
      tvaStatut = estCabinet ? "Clients à accompagner" : "Pas de changement";
      tvaAction = estCabinet
        ? "Le cabinet déclare déjà chaque mois. Faites passer vos clients au régime simplifié de TVA à une déclaration trimestrielle ou mensuelle au " + dateLisible(dFinRsi) + ", ou après la clôture pour un exercice décalé."
        : "Vous déclarez déjà chaque mois. Prévoyez de comparer votre TVA déclarée avec vos factures électroniques.";
    }

    /* Clôture en cours de trimestre et déclaration trimestrielle : la première période n’est pas inventée. */
    if (decalage && tvaCible === "ca3_trimestrielle" && !decalage.finTrimestre) {
      tvaAction += " Votre clôture tombe en cours de trimestre\u202f: confirmez la première période avec votre service des impôts.";
    }

    jalons.push({
      chantierCode: "tva_2027",
      chantier: "Fin du régime simplifié de TVA",
      dateIso: decalage ? decalage.debut : dFinRsi,
      echeance: dateLisible(decalage ? decalage.debut : dFinRsi),
      statutCode: tvaStatutCode,
      statut: tvaStatut,
      action: tvaAction,
      lienHref: tvaLienHref,
      lienLabel: tvaLienLabel
    });
    ajouterLienUnique(liens, liensVus, "regime-tva-2027.html", "Régime de TVA 2027 (fin du régime simplifié)", "Savoir à quel rythme déclarer");
    if (regimeTva === "rsi" || estCabinet) {
      ajouterLienUnique(liens, liensVus, "../fiches/fin-rsi-tva-2027.html", "Fiche : Fin du régime simplifié de TVA au 1er janvier 2027", "Calendrier, trésorerie et organisation comptable");
    }
    if (regimeTva === "franchise" || estMicro) {
      ajouterLienUnique(liens, liensVus, "franchise-tva.html", "Franchise de TVA : êtes-vous sous les seuils ?", "Suivre les seuils de l’année passée et de l’année en cours");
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
    var margeSeuil = prochainSeuil !== null ? Math.round((prochainSeuil - effectif) * 100) / 100 : null;
    var procheProchain = prochainSeuil !== null && (
      (prochainSeuil === s11 && effectif >= 8) ||
      (prochainSeuil === s20 && effectif >= 17) ||
      (prochainSeuil === s50 && effectif >= 45) ||
      (prochainSeuil === s250 && effectif >= 230)
    );

    var socDateIso = effectif >= s50 ? "2027-03-01" : "2027-01-31";
    var socEcheance = effectif >= s50 ? "1er" + NBSP + "mars 2027" : "Janvier 2027";
    var socStatutCode, socStatut, socAction;

    if (effectif === 0) {
      socStatutCode = "veille";
      socStatut = "Aucun seuil franchi";
      socAction = "Aucune obligation liée au nombre de salariés. Si vous recrutez, prévoyez la déclaration sociale chaque mois (DSN). Le premier seuil est à " + s11 + NBSP + "salariés.";
    } else if (effectif >= s250) {
      socStatutCode = "prioritaire";
      socStatut = "Tous les seuils sont atteints";
      socAction = "Publiez l’index d’égalité femmes-hommes au 1er" + NBSP + "mars 2027\u202f; le premier est à déclarer dans les 3 ans qui suivent le passage à 50" + NBSP + "salariés. Vérifiez le référent harcèlement, la contribution supplémentaire à l’apprentissage, la base de données économiques et sociales, et l’emploi de travailleurs handicapés (6" + NBSP + "%).";
    } else if (effectif >= s50) {
      socStatutCode = procheProchain ? "critique" : "prioritaire";
      socStatut = "Seuil de " + s50 + " franchi";
      socAction = "Publiez l’index d’égalité femmes-hommes au 1er" + NBSP + "mars 2027\u202f; le premier est à déclarer dans les 3 ans qui suivent le passage à 50" + NBSP + "salariés. Tenez à jour le règlement intérieur, le comité social et économique (CSE) et sa base de données. La contribution au Fonds national d’aide au logement à 0,50" + NBSP + "%, l’effort de construction et la participation ne démarrent qu’après " + gelAns + " ans au-dessus du seuil. Il vous reste " + effectifTexte(margeSeuil) + " avant " + prochainSeuil + NBSP + "salariés.";
    } else if (effectif >= s20) {
      socStatutCode = procheProchain ? "prioritaire" : "a_preparer";
      socStatut = procheProchain ? "Seuil de " + s50 + " tout proche" : "Seuil de " + s20 + " franchi";
      socAction = "Suivez la déclaration des travailleurs handicapés (6" + NBSP + "%) et le délai de " + gelAns + " ans avant l’effet du seuil. Le prochain seuil est à " + s50 + NBSP + "salariés\u202f: il vous reste " + effectifTexte(margeSeuil) + ". Il ajoute surtout la contribution au Fonds national d’aide au logement à 0,50" + NBSP + "%, l’effort de construction, la base de données sociales et le règlement intérieur.";
    } else if (effectif >= s11) {
      socStatutCode = procheProchain ? "prioritaire" : "a_preparer";
      socStatut = procheProchain ? "Seuil de " + s20 + " tout proche" : "Seuil de " + s11 + " franchi";
      socAction = "Vérifiez l’élection du comité social et économique (CSE), due après 12 mois de suite. Le forfait social à 8" + NBSP + "% et la contribution formation à 1" + NBSP + "% ne démarrent qu’après " + gelAns + " ans au-dessus du seuil. Le prochain seuil est à " + s20 + NBSP + "salariés (emploi de travailleurs handicapés)\u202f: il vous reste " + effectifTexte(margeSeuil) + ".";
    } else {
      socStatutCode = procheProchain ? "prioritaire" : "veille";
      socStatut = procheProchain ? "Seuil de " + s11 + " tout proche" : "Sous " + s11 + " salariés";
      socAction = "Calculez votre effectif moyen de l’année en janvier 2027. Le premier seuil est à " + s11 + NBSP + "salariés\u202f: il vous reste " + effectifTexte(margeSeuil) + ". Il ajoute l’élection du comité social et économique après 12 mois, et le forfait social à 8" + NBSP + "% après " + gelAns + " ans.";
    }

    jalons.push({
      chantierCode: "seuils_sociaux",
      chantier: "Seuils sociaux",
      dateIso: socDateIso,
      echeance: socEcheance,
      statutCode: socStatutCode,
      statut: socStatut,
      action: socAction,
      lienHref: "seuils-sociaux.html",
      lienLabel: "Simulateur Seuils sociaux"
    });
    ajouterLienUnique(liens, liensVus, "seuils-sociaux.html", "Simulateur Seuils sociaux (11, 20, 50, 250)", "Vérifier les obligations et leurs délais");
    if (effectif >= s11) {
      ajouterLienUnique(liens, liensVus, "../fiches/controle-urssaf-paie.html", "Fiche : Contrôle URSSAF et paie", "Vérifier l’effectif et les cotisations");
    }

    // === 4. AI ACT (ART. 4 MAÎTRISE & ART. 50 TRANSPARENCE + CLAUSE LETTRE DE MISSION) ===
    var aiDateIso, aiStatutCode, aiStatut, aiAction, aiLienHref, aiLienLabel;
    if (usageIa === "production") {
      aiDateIso = dAiArt50;
      aiStatutCode = "critique";
      aiStatut = "En vigueur";
      aiAction = estCabinet
        ? "Formez l’équipe et gardez-en une trace. Depuis le " + dateLisible(dAiArt50) + ", vos clients doivent aussi savoir quand ils échangent avec une IA. Ajoutez une clause à vos lettres de mission ou conventions d’honoraires. Vérifiez que vos fournisseurs n’entraînent pas leur IA avec vos données."
        : "Formez l’équipe et tenez la liste des outils utilisés. Depuis le " + dateLisible(dAiArt50) + ", vos clients doivent aussi savoir quand ils échangent avec une IA. Vérifiez que vos fournisseurs n’entraînent pas leur IA avec vos données.";
      aiLienHref = estCabinet ? "generateur-clause-ia.html" : "diagnostic-ai-act.html";
      aiLienLabel = estCabinet ? "Clause sur l’IA pour vos contrats" : "Utiliser l’IA au travail : vos obligations";
    } else if (usageIa === "ponctuel") {
      aiDateIso = dAiFormation;
      aiStatutCode = "prioritaire";
      aiStatut = "En vigueur, à organiser";
      aiAction = estCabinet
        ? "Depuis le " + dateLisible(dAiFormation) + ", vous devez prendre des mesures pour développer la maîtrise de l’IA chez ceux qui l’utilisent, par exemple une formation. Écrivez une règle interne\u202f: aucune pièce qui identifie un client sans contrat sécurisé. Préparez aussi la clause pour vos lettres de mission."
        : "Depuis le " + dateLisible(dAiFormation) + ", vous devez prendre des mesures pour développer la maîtrise de l’IA chez ceux qui l’utilisent, par exemple une formation. Écrivez une règle interne sur les données à ne pas saisir. Avant tout usage avec des clients, prévoyez de les informer.";
      aiLienHref = "diagnostic-ai-act.html";
      aiLienLabel = "Utiliser l’IA au travail : vos obligations";
    } else {
      aiDateIso = dAiFormation;
      aiStatutCode = "veille";
      aiStatut = "Règle à écrire";
      aiAction = "Un salarié peut utiliser une IA sans vous le dire. Interdisez par écrit la saisie de données confidentielles dans un service grand public, et formez l’équipe avant tout projet.";
      aiLienHref = "diagnostic-ai-act.html";
      aiLienLabel = "Utiliser l’IA au travail : vos obligations";
    }

    jalons.push({
      chantierCode: "ai_act",
      chantier: "Usage de l’IA (AI Act)",
      dateIso: aiDateIso,
      echeance: dateLisible(aiDateIso),
      statutCode: aiStatutCode,
      statut: aiStatut,
      action: aiAction,
      lienHref: aiLienHref,
      lienLabel: aiLienLabel
    });
    ajouterLienUnique(liens, liensVus, "diagnostic-ai-act.html", "Utiliser l’IA au travail : vos obligations", "Qualifier les usages et risques (art. 4, 5 et 50)");
    if (usageIa !== "aucun" || estCabinet) {
      ajouterLienUnique(liens, liensVus, "generateur-clause-ia.html", "Clause sur l’IA pour vos contrats", "Rédiger la clause et la charte interne");
    }
    if (estCabinet) {
      ajouterLienUnique(liens, liensVus, "../fiches/ia-au-cabinet.html", "Fiche : IA au cabinet", "Gouvernance, secret professionnel et déontologie");
    }

    // === 5. CSRD / NORME VOLONTAIRE VSME ===
    var nbSeuils = (effectif > csrdSal ? 1 : 0) + (caHt > csrdCa ? 1 : 0) + (bilan !== null && bilan > val("csrd_seuil_bilan", 25000000) ? 1 : 0);
    var csrdStatutCode, csrdStatut, csrdAction, csrdMode;
    if (effectif > csrdOmnibus && caHt > csrdOmnibusCa) {
      csrdMode = "csrd_direct_omnibus";
      csrdStatutCode = "critique";
      csrdStatut = "Dans le périmètre du rapport";
      csrdAction = "Vous dépassez les deux seuils de la directive (UE) 2026/470 (" + EA.nombre(csrdOmnibus, 0) + " salariés et " + EA.eurosEntiers(csrdOmnibusCa) + " de chiffre d’affaires). Analysez vos effets sur le climat et les personnes, et les risques qui en découlent. Choisissez qui certifiera le rapport. Limitez vos demandes aux fournisseurs PME au format volontaire VSME.";
    } else if (nbSeuils === 1 && bilan === null) {
      /* Il faut deux seuils sur trois : sans le bilan, la catégorie ne se conclut pas. */
      csrdMode = "csrd_bilan_manquant";
      csrdStatutCode = "a_preparer";
      csrdStatut = "Total du bilan à ajouter";
      csrdAction = "Vous dépassez un seul des deux seuils examinés ici (" + csrdSal + " salariés et " + EA.eurosEntiers(csrdCa) + " de chiffre d’affaires). Il en faut deux sur trois pour être une grande entreprise. Ajoutez le total du bilan dans «\u202fPréciser ma situation\u202f» pour conclure.";
    } else if (nbSeuils >= 2) {
      csrdMode = "csrd_transition_omnibus";
      csrdStatutCode = "prioritaire";
      csrdStatut = "À confirmer";
      csrdAction = "Vous dépassez au moins deux des trois seuils de la grande entreprise. La directive (UE) 2026/470 réserve le rapport aux sociétés de plus de " + EA.nombre(csrdOmnibus, 0) + " salariés et " + EA.eurosEntiers(csrdOmnibusCa) + " de chiffre d’affaires. Vérifiez votre sortie avec votre commissaire aux comptes, et préparez des données simples au format volontaire VSME.";
    } else if (estCabinet) {
      csrdMode = "vsme_conseil_cabinet";
      csrdStatutCode = "a_preparer";
      csrdStatut = "Pas de rapport obligatoire";
      csrdAction = "Le cabinet n’a pas de rapport à publier. Vos clients PME peuvent recevoir des questions sociales et environnementales\u202f: préparez un modèle de réponse au format volontaire VSME.";
    } else if (!estMicro && (effectif >= s50 || caHt >= 2000000)) {
      csrdMode = "vsme_recommandee";
      csrdStatutCode = "a_preparer";
      csrdStatut = "Réponses à préparer";
      csrdAction = "Pas de rapport obligatoire. Vos banques et vos grands clients peuvent pourtant vous interroger\u202f: préparez une fiche courte sur l’énergie, les émissions et les effectifs, au format volontaire VSME.";
    } else {
      csrdMode = "hors_champ";
      csrdStatutCode = "veille";
      csrdStatut = "Pas de rapport obligatoire";
      csrdAction = "Gardez vos factures d’énergie, classées par exercice. Le format volontaire VSME, un rapport simplifié ouvert aux entreprises sans obligation, vous aidera si une banque ou un appel d’offres vous interroge.";
    }

    jalons.push({
      chantierCode: "csrd_vsme",
      chantier: "Rapport de durabilité (CSRD)",
      dateIso: "2027-12-31",
      echeance: "Clôture 2027",
      statutCode: csrdStatutCode,
      statut: csrdStatut,
      action: csrdAction,
      lienHref: "diagnostic-csrd.html",
      lienLabel: "Rapport de durabilité : êtes-vous concerné ?"
    });
    ajouterLienUnique(liens, liensVus, "diagnostic-csrd.html", "Rapport de durabilité : êtes-vous concerné ?", "Vérifier les seuils");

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
      prioriteLibelle = "Priorité forte" + NNBSP + ": " + nbCritiques + " échéances proches ou déjà en vigueur";
    } else if (nbCritiques >= 2 || (nbCritiques >= 1 && nbPrioritaires >= 2)) {
      prioriteGlobale = "elevee";
      prioriteLibelle = "Priorité élevée (" + nbCritiques + " échéance" + (nbCritiques > 1 ? "s" : "") + " proche" + (nbCritiques > 1 ? "s" : "") + " ou déjà en vigueur)";
    } else if (nbCritiques >= 1 || nbPrioritaires >= 1) {
      prioriteGlobale = "moderee";
      prioriteLibelle = "Priorité modérée";
    } else {
      prioriteGlobale = "veille";
      prioriteLibelle = "Rien d’urgent";
    }

    return {
      profil: profil,
      profilLibelle: PROFILS[profil],
      caHt: caHt,
      effectif: effectif,
      regimeTva: regimeTva,
      regimeTvaLibelle: REGIMES_TVA[regimeTva],
      cloture: decalage ? decalage.cloture : null,
      bilan: bilan,
      seuilsGrandeEntreprise: nbSeuils,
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
          bilanDecide: bilanDecide,
          tailleADepartager: tailleADepartager,
          emissionSiPme: dFeEmissionPme,
          pmeBilanMax: pmeBilanMax,
          reception: dFeReception,
          emission: feDateEmission,
          ereporting: feDateEreporting
        },
        tva2027: {
          dateFinRsi: dFinRsi,
          datePassage: decalage ? decalage.debut : dFinRsi,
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

  function pluriel(n, mot) { return effectifTexte(n) + NBSP + mot + (n > 1 ? "s" : ""); }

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
    if (fe.bilanDecide) {
      lignes.push({ libelle: "Votre catégorie de taille", calcul: fe.tailleADepartager
        ? "À confirmer" + NNBSP + ": PME si le total du bilan ne dépasse pas " + EA.eurosEntiers(fe.pmeBilanMax)
        : EA.eurosEntiers(r.bilan) + " de bilan" + (r.bilan > fe.pmeBilanMax ? " > " : " ≤ ") + EA.eurosEntiers(fe.pmeBilanMax) + NNBSP + ": " + (fe.estGeEti ? "au-dessus de la PME" : "PME"), cle: "pme_bilan_max" });
    }
    if (r.regimeTva === "rsi") { lignes.push({ libelle: "Fin du régime simplifié de TVA", calcul: dateLisible(s.tva2027.dateFinRsi), cle: "tva_fin_rsi_date" }); }
    if (r.cloture) { lignes.push({ libelle: "Votre passage au nouveau rythme de TVA", calcul: "Clôture du " + dateLisible(r.cloture) + ", puis nouveau rythme dès le " + dateLisible(s.tva2027.datePassage), hypothese: "Mois de clôture que vous avez choisi" }); }
    if (r.regimeTva === "rsi" || r.regimeTva === "reel_trimestriel") {
      lignes.push({ libelle: "Rythme de TVA en 2027", calcul: ca + (r.caHt > seuilTrim ? " > " : " ≤ ") + EA.eurosEntiers(seuilTrim) + NNBSP + ": déclaration chaque " + (r.caHt > seuilTrim ? "mois" : "trimestre"), cle: "tva_ca3_trimestriel_seuil_n1" });
    }
    if (r.regimeTva === "franchise") {
      var seuil = val("tva_seuil_services", 37500);
      lignes.push({ libelle: "Franchise de TVA, seuil des services", calcul: ca + (r.caHt > seuil ? " > " : " ≤ ") + EA.eurosEntiers(seuil), cle: "tva_seuil_services" });
    }
    if (s.seuilsSociaux.prochainSeuil !== null) {
      lignes.push({ libelle: "Prochain seuil d’effectif", calcul: s.seuilsSociaux.prochainSeuil + " − " + effectifTexte(r.effectif) + " = " + pluriel(s.seuilsSociaux.margeProchainSeuil, "salarié") + " de marge", cle: "seuil_social_" + s.seuilsSociaux.prochainSeuil });
    }
    lignes.push({ libelle: "Délai pour les cotisations liées à l’effectif", calcul: gel + " années civiles de suite au seuil ou au-dessus", cle: "seuil_social_gel_annees" });
    if (r.usageIa !== "aucun") { lignes.push({ libelle: "Mesures pour la maîtrise de l’IA", calcul: "Depuis le " + dateLisible(s.aiAct.dateArt4), cle: "ai_act_formation_date" }); }
    if (r.usageIa === "production") { lignes.push({ libelle: "Transparence sur l’IA", calcul: "Depuis le " + dateLisible(s.aiAct.dateArt50), cle: "ai_act_art50_date" }); }
    if (r.bilan !== null) { lignes.push({ libelle: "Grande entreprise ou non", calcul: r.seuilsGrandeEntreprise + (r.seuilsGrandeEntreprise > 1 ? " seuils dépassés" : " seuil dépassé") + " sur 3, avec " + EA.eurosEntiers(r.bilan) + " de bilan", cle: "csrd_seuil_bilan", hypothese: "Total du bilan que vous avez saisi" }); }
    lignes.push({ libelle: "Niveau de priorité", calcul: pluriel(r.compteurs.critiques, "point") + " critique" + (r.compteurs.critiques > 1 ? "s" : "") + ", " + pluriel(r.compteurs.prioritaires, "point") + " prioritaire" + (r.compteurs.prioritaires > 1 ? "s" : ""), hypothese: "Classement propre à cet outil, sans valeur officielle" });
    return lignes;
  }

  /* Explication à remettre au client : phrases fixes, dates et seuils du plan. */
  function lectureClient(r) {
    var s = r.synthese, fe = s.factureElectronique, fin = dateLisible(s.tva2027.dateFinRsi), phrases = [], verifier = [], j = r.prochainJalon;
    var emissionFuture = fe.emission > r.dateReference, tvaFuture = s.tva2027.dateFinRsi > r.dateReference;
    var pmeFuture = fe.emissionSiPme > r.dateReference;
    phrases.push("Factures" + NNBSP + ": " + (fe.tailleADepartager
      ? "vous devez pouvoir recevoir des factures électroniques depuis le " + dateLisible(fe.reception) + ". La date d’envoi dépend du total de votre bilan. Au-dessus de " + EA.eurosEntiers(fe.pmeBilanMax) + ", vous " +
        (emissionFuture ? "devrez en envoyer à partir du " : "devez en envoyer depuis le ") + dateLisible(fe.emission) + ". Sinon, " + (pmeFuture ? "ce sera à partir du " : "c’est depuis le ") + dateLisible(fe.emissionSiPme) + "."
      : fe.emission === fe.reception
      ? "vous devez recevoir et envoyer des factures électroniques depuis le " + dateLisible(fe.reception) + "."
      : "vous devez pouvoir recevoir des factures électroniques depuis le " + dateLisible(fe.reception) + ". " +
        (emissionFuture ? "Vous devrez aussi en envoyer à partir du " : "Vous devez aussi en envoyer depuis le ") + dateLisible(fe.emission) + "."));
    var rythme = s.tva2027.regimeCible === "ca3_mensuelle" ? "chaque mois" : "chaque trimestre";
    if (r.regimeTva === "rsi") {
      var passee = s.tva2027.datePassage <= r.dateReference;
      if (r.cloture) { phrases.push("TVA" + NNBSP + ": la déclaration annuelle s’arrête pour vous après votre clôture du " + dateLisible(r.cloture) + ". Avec " + EA.eurosEntiers(r.caHt) + " de chiffre d’affaires, vous " + (passee ? "déclarez" : "déclarerez") + " ensuite la TVA " + rythme + "."); }
      else { phrases.push("TVA" + NNBSP + ": la déclaration annuelle " + (tvaFuture ? "disparaît le " : "a disparu le ") + fin + ", ou après la clôture si votre exercice ne finit pas le 31" + NBSP + "décembre. Avec " + EA.eurosEntiers(r.caHt) + " de chiffre d’affaires, vous " + (tvaFuture ? "déclarerez" : "déclarez") + " la TVA " + rythme + "."); }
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
      phrases.push("IA" + NNBSP + ": depuis le " + dateLisible(s.aiAct.dateArt4) + ", vous devez prendre des mesures pour développer la maîtrise de l’IA chez ceux qui l’utilisent. Une formation est un moyen possible" + (r.usageIa === "production" ? ". Vos clients doivent aussi savoir quand ils échangent avec une IA, depuis le " + dateLisible(s.aiAct.dateArt50) + "." : "."));
    }
    if (r.regimeTva === "rsi" || r.regimeTva === "reel_trimestriel") {
      verifier.push("Votre chiffre d’affaires" + NNBSP + ": au-delà de " + EA.eurosEntiers(val("tva_ca3_trimestriel_seuil_n1", 1000000)) + " l’année précédente, ou de " + EA.eurosEntiers(val("tva_ca3_trimestriel_seuil_n", 1100000)) + " l’année en cours, la TVA se déclare chaque mois.");
    }
    verifier.push(fe.tailleADepartager ? "Le total de votre bilan" + NNBSP + ": il fixe la date d’envoi des factures électroniques." : "La catégorie de votre entreprise, qui fixe la date d’envoi des factures électroniques.");
    if (soc.procheProchain) { verifier.push("Vos recrutements" + NNBSP + ": vous approchez du seuil de " + soc.prochainSeuil + NBSP + "salariés."); }
    verifier.push("Les demandes de données environnementales de vos banques ou de vos grands clients.");
    return {
      titre: (j && j.dateIso >= r.dateReference
        ? "Votre prochaine échéance" + NNBSP + ": " + (j.chantierCode === "csrd_vsme" ? "fin 2027" : (j.chantierCode === "seuils_sociaux" && r.effectif < val("seuil_social_50", 50) ? "janvier 2027" : dateLisible(j.dateIso)))
        : reponse(r)) + ".",
      paragraphes: phrases,
      verifier: verifier,
      reserve: "Plan indicatif d’après " + (r.cloture || r.bilan !== null ? "vos" : "cinq") + " réponses. Il ne remplace pas l’étude de votre dossier."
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
    if (r.regimeTva === "rsi" && !r.cloture && r.prochainJalon && r.prochainJalon.chantierCode === "tva_2027") {
      zone.appendChild(el("p", null, ["Si votre exercice ne finit pas le 31" + NBSP + "décembre, le changement a lieu après votre clôture. ", el("a", { href: "regime-tva-2027.html", textContent: "Trouver votre date" }), "."]));
    }
    zone.appendChild(el("p", null, [el("strong", { textContent: r.prioriteLibelle + "." })]));

    var resumeTexte = r.profilLibelle + " · CA HT" + NNBSP + ": " + EA.eurosEntiers(r.caHt) +
      " · Effectif" + NNBSP + ": " + pluriel(r.effectif, "salarié") +
      " · TVA" + NNBSP + ": " + r.regimeTvaLibelle + ".";
    zone.appendChild(el("p", { textContent: resumeTexte }));

    if (r.prochainJalon) {
      zone.appendChild(el("p", {
        className: "alerte",
        textContent: "À faire en premier (" + r.prochainJalon.echeance.toLowerCase() + ")" + NNBSP + ": " + r.prochainJalon.chantier + ". " + r.prochainJalon.statut + "."
      }));
    }

    var MOTS_ENTIERS = "overflow-wrap:break-word";
    var thead = el("thead", null, [
      el("tr", null, ["Échéance", "Chantier", "Ce qu’il faut faire"].map(function (nom) { return el("th", { scope: "col", style: MOTS_ENTIERS, textContent: nom }); }))
    ]);

    /* Sur téléphone, chaque chantier devient une fiche : le nom de la colonne précède la valeur. */
    function cellule(balise, nom, contenus, attrs) {
      attrs = attrs || {};
      attrs.style = MOTS_ENTIERS;
      return el(balise, attrs, [el("span", { className: "colonne", "aria-hidden": "true", textContent: nom })].concat(contenus));
    }
    var tbody = el("tbody");
    /* Ce qui reste à faire d’abord, de la plus proche date à la plus lointaine ; puis ce qui s’applique déjà. */
    var aVenir = r.jalons.filter(function (j) { return j.dateIso >= r.dateReference; }), enVigueur = r.jalons.filter(function (j) { return j.dateIso < r.dateReference; });
    aVenir.concat(enVigueur).forEach(function (j) {
      tbody.appendChild(el("tr", null, [
        cellule("th", "Échéance", [(j.dateIso < r.dateReference && /^\d/.test(j.echeance) ? "Depuis le " : "") + j.echeance], { scope: "row" }),
        cellule("td", "Chantier", [el("strong", { textContent: j.chantier }), el("br"), j.statut]),
        cellule("td", "Ce qu’il faut faire", [j.action + " ", el("a", { href: j.lienHref, textContent: j.lienLabel })])
      ]));
    });

    zone.appendChild(el("table", { className: "lecture-table" }, [
      el("caption", { textContent: "Vos échéances à venir, puis ce qui s’applique déjà" }),
      thead,
      tbody
    ]));

    zone.appendChild(el("h3", { textContent: "Pour aller plus loin" }));
    var listeLiens = el("ul");
    /* Les liens du tableau ne sont pas répétés. */
    r.liensRecommandes.filter(function (l) { return !r.jalons.some(function (j) { return j.lienHref === l.href; }); }).forEach(function (l) {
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
    function facultatif(id) { var champ = document.getElementById(id); return champ ? String(champ.value).replace(",", ".") : ""; }
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      rendre(calculer({
        profil: document.getElementById("profil").value,
        caHt: Number(String(document.getElementById("ca_ht").value).replace(",", ".")),
        effectif: Number(String(document.getElementById("effectif").value).replace(",", ".")),
        regimeTva: document.getElementById("regime_tva").value,
        usageIa: document.getElementById("usage_ia").value,
        cloture: facultatif("cloture"),
        bilan: facultatif("bilan")
      }));
    });
  });

  var api = { calculer: calculer, genererPlan: calculer, reponse: reponse, origines: origines, lectureClient: lectureClient, figures: figures };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; }
  window.EA_FEUILLE_2027 = api;
  /* Le régime simplifié de TVA ne va pas avec un gros chiffre d’affaires : chaque exemple a une TVA plausible. */
  window.EA_EXEMPLES = [
    { label: "TPE · 8 salariés", valeurs: { profil: "pme", ca_ht: "450000", effectif: "8" } },
    { label: "PME · 48 salariés", valeurs: { profil: "pme", ca_ht: "4800000", effectif: "48", regime_tva: "reel_mensuel" } },
    { label: "ETI · 280 salariés", valeurs: { profil: "eti_ge", ca_ht: "52000000", effectif: "280", regime_tva: "reel_mensuel" } }
  ];
  window.EA_CURSEURS = {
    ca_ht: function (lire) { var ge = lire("profil") === "eti_ge", pas = ge ? 1000000 : 10000; return [0, Math.max(ge ? 100000000 : 2000000, Math.ceil((Number(lire("ca_ht")) || 0) / pas) * pas), pas]; },
    effectif: function (lire) { return lire("profil") === "eti_ge" ? [0, 1200, 5] : [0, 300, 1]; }
  };
})();
