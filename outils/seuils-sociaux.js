(function () {
  "use strict";
  var EA = window.EA;
  var NBSP = "\u00a0";
  var NNBSP = "\u202f";

  function val(cle, defaut) {
    try {
      return EA.c(cle).valeur;
    } catch (_e) {
      return defaut;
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

  function catalogueObligations(statut) {
    var s11 = val("seuil_social_11", 11);
    var s20 = val("seuil_social_20", 20);
    var s50 = val("seuil_social_50", 50);
    var s250 = val("seuil_social_250", 250);
    var gel = val("seuil_social_gel_annees", 5);
    var estAssociation = statut === "association";
    var estEI = statut === "entreprise_individuelle";

    var liste = [
      {
        seuil: s11,
        nom: "Comité social et économique (CSE, rôle de base)",
        categorie: "Représentation du personnel",
        regle: "12_mois",
        regleTexte: "Due quand le seuil est atteint pendant 12 mois de suite",
        reference: "Art. L.2311-2 C. trav."
      },
      {
        seuil: s11,
        nom: "Forfait social à 8" + NBSP + "% sur la prévoyance complémentaire",
        categorie: "Cotisations sociales",
        regle: "pacte_5ans",
        regleTexte: "Due après " + gel + " années civiles de suite au seuil ou au-dessus",
        reference: "Art. L.137-15 et L.130-1 CSS"
      },
      {
        seuil: s11,
        nom: "Contribution formation professionnelle à 1" + NBSP + "% (au lieu de 0,55" + NBSP + "%)",
        categorie: "Cotisations sociales",
        regle: "pacte_5ans",
        regleTexte: "Due après " + gel + " années civiles de suite au seuil ou au-dessus",
        reference: "Art. L.6331-3 C. trav."
      },
      {
        seuil: s11,
        nom: "Versement mobilité (si zone couverte par une autorité organisatrice)",
        categorie: "Cotisations sociales",
        regle: "pacte_5ans",
        regleTexte: "Due après " + gel + " années civiles de suite au seuil ou au-dessus",
        reference: "Art. L.2333-64 CGCT"
      },
      {
        seuil: s20,
        nom: "Obligation d’emploi des travailleurs handicapés (OETH, taux de 6" + NBSP + "%)",
        categorie: "Emploi & RH",
        regle: "pacte_5ans",
        regleTexte: "Due après " + gel + " années civiles de suite au seuil ou au-dessus",
        reference: "Art. L.5212-2 C. trav."
      },
      {
        seuil: s50,
        nom: "Cotisation logement (FNAL) à 0,50" + NBSP + "% sur la totalité des rémunérations (au lieu de 0,10" + NBSP + "% plafonné)",
        categorie: "Cotisations sociales",
        regle: "pacte_5ans",
        regleTexte: "Due après " + gel + " années civiles de suite au seuil ou au-dessus",
        reference: "Art. L.813-4 CCH / L.130-1 CSS"
      },
      {
        seuil: s50,
        nom: "Effort de construction (PEEC, versé à Action Logement)\u202f: 0,45" + NBSP + "% de la masse salariale",
        categorie: "Cotisations sociales",
        regle: "pacte_5ans",
        regleTexte: "Due après " + gel + " années civiles de suite au seuil ou au-dessus",
        reference: "Art. L.313-1 CCH"
      },
      {
        seuil: s50,
        nom: "Règlement intérieur obligatoire",
        categorie: "Droit du travail",
        regle: "12_mois_puis_12",
        regleTexte: "Seuil à atteindre pendant 12 mois de suite\u202f; l’employeur a ensuite 12 mois pour établir le règlement",
        reference: "Art. L.1311-2 C. trav."
      },
      {
        seuil: s50,
        nom: "CSE au rôle élargi et base de données économiques, sociales et environnementales (BDESE)",
        categorie: "Représentation du personnel",
        regle: "12_mois_puis_12",
        regleTexte: "Seuil à atteindre pendant 12 mois de suite\u202f; le CSE exerce son rôle élargi 12 mois plus tard, ou plus tard encore si son mandat se termine bientôt ou s’il vient d’être créé. Délai propre à la BDESE à vérifier",
        reference: "Art. L.2312-2 et L.2312-18 C. trav."
      },
      {
        seuil: s50,
        nom: "Index de l’égalité professionnelle femmes-hommes (publication annuelle au 1er mars)",
        categorie: "Emploi & RH",
        regle: "3_ans",
        regleTexte: "À déclarer dans les 3 ans qui suivent le passage à 50 salariés, puis chaque année",
        reference: "Art. L.1142-8 C. trav."
      }
    ];

    if (!estAssociation) {
      liste.push({
        seuil: s50,
        nom: "Participation obligatoire aux résultats de l’entreprise",
        categorie: "Épargne salariale",
        regle: "pacte_5ans",
        regleTexte: "Due après " + gel + " années civiles de suite au seuil ou au-dessus",
        reference: "Art. L.3322-2 C. trav."
      });
    }

    if (!estAssociation) {
      liste.push({
        seuil: s250,
        nom: "Seuil d’effectif « grande entreprise » (CSRD : seuils actuels, relevés par la directive (UE) 2026/470 une fois transposée)",
        categorie: "Extra-financier & conformité",
        regle: "a_verifier",
        regleTexte: estEI ? "Conditionné aux autres critères de taille" : "Apprécié avec le bilan et le chiffre d’affaires",
        reference: "Art. D.230-1 C. com."
      });
    }

    liste.push(
      {
        seuil: s250,
        nom: "Référent harcèlement sexuel et agissements sexistes (côté employeur)",
        categorie: "Emploi & RH",
        regle: "immediat_annuel",
        regleTexte: "Applicable dès franchissement du seuil",
        reference: "Art. L.1153-5-1 C. trav."
      },
      {
        seuil: s250,
        nom: "Contribution supplémentaire à l’apprentissage (CSA, si moins de 5" + NBSP + "% d’alternants)",
        categorie: "Cotisations sociales",
        regle: "pacte_5ans",
        regleTexte: "Due après " + gel + " années civiles de suite au seuil ou au-dessus",
        reference: "Art. L.6242-1 C. trav."
      },
      {
        seuil: s250,
        nom: estAssociation
          ? "Bilan des gaz à effet de serre\u202f: 250 salariés pour les personnes morales de droit public\u202f; dans le secteur privé, 500 salariés dans l’Hexagone et 250 outre-mer"
          : "Bilan des gaz à effet de serre\u202f: 500 salariés dans l’Hexagone, 250 outre-mer",
        categorie: "Extra-financier & conformité",
        regle: "a_verifier",
        regleTexte: "Le seuil dépend du lieu d’implantation",
        reference: "Art. L.229-25 C. env."
      }
    );

    return liste;
  }

  function calculer(p) {
    if (!Number.isFinite(p.effectifActuel) || p.effectifActuel < 0) {
      return { erreur: "Indiquez un effectif actuel positif ou nul." };
    }
    if (!Number.isFinite(p.effectifCible) || p.effectifCible < 0) {
      return { erreur: "Indiquez un effectif cible positif ou nul." };
    }
    if (!Number.isFinite(p.anneesFranchissement) || p.anneesFranchissement < 0 || p.anneesFranchissement > 20) {
      return { erreur: "Indiquez un nombre d’années consécutives valide (0 à 20 ans)." };
    }

    var gelAnnees = val("seuil_social_gel_annees", 5);
    var seuilsCles = [
      val("seuil_social_11", 11),
      val("seuil_social_20", 20),
      val("seuil_social_50", 50),
      val("seuil_social_250", 250)
    ];
    var statut = p.statut || "societe_privee";
    var obligations = catalogueObligations(statut);

    /* Facultatif : durée passée au-dessus des seuils plus bas que le dernier atteint. Vide : la même durée pour tous. Sans seuil plus bas, le réglage est sans effet, et la page le dit. */
    var dernierAtteint = Math.max.apply(null, [0].concat(seuilsCles.filter(function (s) { return p.effectifActuel >= s; })));
    var anneesBas = Number.isFinite(p.anneesSeuilsBas) && dernierAtteint > seuilsCles[0] ? p.anneesSeuilsBas : null;
    if (anneesBas !== null && (anneesBas < p.anneesFranchissement || anneesBas > 20)) {
      return { erreur: "La durée au-dessus des seuils plus bas ne peut pas être plus courte que celle du dernier seuil atteint." };
    }
    function anneesAu(seuil) { return anneesBas !== null && seuil < dernierAtteint ? anneesBas : p.anneesFranchissement; }

    var nouveauxSeuils = seuilsCles.filter(function (s) {
      return p.effectifActuel < s && p.effectifCible >= s;
    });
    var seuilsAtteints = seuilsCles.filter(function (s) {
      return p.effectifCible >= s;
    });

    var nbDeclenchees = 0;
    var nbNeutralisees = 0;
    var nb12Mois = 0;
    var nbNonConcernees = 0;
    var nbAVerifier = 0;

    var lignes = obligations.map(function (ob) {
      var atteintAvant = p.effectifActuel >= ob.seuil;
      var atteintApres = p.effectifCible >= ob.seuil;
      var nouvellementFranchi = !atteintAvant && atteintApres;
      var etat, etatLibelle, anneesRestantes = 0;

      if (!atteintApres) {
        etat = "non_concerne";
        etatLibelle = "Seuil non atteint";
        nbNonConcernees += 1;
      } else if (ob.regle === "pacte_5ans") {
        var anneesEffectives = nouvellementFranchi ? 0 : anneesAu(ob.seuil);
        if (anneesEffectives >= gelAnnees) {
          etat = "declenchee";
          etatLibelle = "S’applique\u202f: les " + gelAnnees + " ans sont passés";
          nbDeclenchees += 1;
        } else {
          etat = "neutralisee_gel";
          anneesRestantes = Math.max(1, gelAnnees - anneesEffectives);
          etatLibelle = "Suspendue, encore " + anneesRestantes + (anneesRestantes > 1 ? " ans" : " an");
          nbNeutralisees += 1;
        }
      } else if (ob.regle === "12_mois") {
        if (!nouvellementFranchi && anneesAu(ob.seuil) >= 1) {
          etat = "declenchee";
          etatLibelle = "S’applique";
          nbDeclenchees += 1;
        } else {
          etat = "delai_12_mois";
          etatLibelle = "À préparer, due après 12 mois";
          nb12Mois += 1;
        }
      } else if (ob.regle === "12_mois_puis_12" || ob.regle === "3_ans") {
        /* Règlement intérieur et CSE élargi : 12 mois au seuil, puis 12 mois. Index d’égalité : 3 ans pour la première déclaration. */
        var delaiAns = ob.regle === "3_ans" ? 3 : 2;
        if (!nouvellementFranchi && anneesAu(ob.seuil) >= delaiAns) {
          etat = "declenchee";
          etatLibelle = "S’applique";
          nbDeclenchees += 1;
        } else {
          etat = "delai_12_mois";
          etatLibelle = ob.regle === "3_ans" ? "À préparer, à déclarer dans les 3 ans" : "À préparer, 12 mois après les 12 mois au seuil";
          nb12Mois += 1;
        }
      } else if (ob.regle === "a_verifier") {
        /* L’effectif seul ne suffit pas : cette ligne n’est jamais comptée comme déclenchée. */
        etat = "a_verifier";
        etatLibelle = "À vérifier, dépend d’autres critères";
        nbAVerifier += 1;
      } else {
        etat = "declenchee";
        etatLibelle = nouvellementFranchi ? "S’applique dès le franchissement" : "S’applique";
        nbDeclenchees += 1;
      }

      var impact = nouvellementFranchi
        ? "Franchi par le recrutement"
        : (atteintAvant && !atteintApres ? "Sortie sous le seuil" : (atteintApres ? "Déjà atteint" : "Hors périmètre"));

      return {
        seuil: ob.seuil,
        nom: ob.nom,
        categorie: ob.categorie,
        regle: ob.regle,
        regleTexte: ob.regleTexte,
        reference: ob.reference,
        etat: etat,
        etatLibelle: etatLibelle,
        anneesRestantes: anneesRestantes,
        nouvellementFranchi: nouvellementFranchi,
        impact: impact
      };
    });

    var prochainSeuil = null;
    for (var i = 0; i < seuilsCles.length; i += 1) {
      if (p.effectifCible < seuilsCles[i]) {
        prochainSeuil = seuilsCles[i];
        break;
      }
    }

    return {
      effectifActuel: p.effectifActuel,
      effectifCible: p.effectifCible,
      variation: p.effectifCible - p.effectifActuel,
      anneesFranchissement: p.anneesFranchissement,
      anneesSeuilsBas: anneesBas,
      seuilsBasSansEffet: Number.isFinite(p.anneesSeuilsBas) && anneesBas === null,
      dernierAtteint: dernierAtteint,
      gelAnnees: gelAnnees,
      statut: statut,
      seuilsAtteints: seuilsAtteints,
      nouveauxSeuils: nouveauxSeuils,
      prochainSeuil: prochainSeuil,
      margeProchainSeuil: prochainSeuil !== null ? Math.round((prochainSeuil - p.effectifCible) * 10) / 10 : null,
      compteurs: {
        declenchees: nbDeclenchees,
        neutralisees: nbNeutralisees,
        delai12Mois: nb12Mois,
        nonConcernees: nbNonConcernees,
        aVerifier: nbAVerifier
      },
      obligations: lignes
    };
  }

  function effectif(x) { return EA.nombre(x, x % 1 ? 1 : 0); }
  function salaries(x) { return effectif(x) + (x >= 2 ? " salariés" : " salarié"); }
  function enumerer(liste) {
    return liste.length < 2 ? liste.join("") : liste.slice(0, -1).join(", ") + " et " + liste[liste.length - 1];
  }
  function lesSeuils(liste) { return (liste.length > 1 ? "les seuils de " : "le seuil de ") + enumerer(liste); }
  /* Seuils quittés quand l’effectif projeté baisse. */
  function seuilsQuittes(r) {
    var vus = {};
    return r.obligations.map(function (o) { return o.seuil; }).filter(function (s) {
      if (vus[s] || r.effectifActuel < s || r.effectifCible >= s) { return false; }
      vus[s] = true;
      return true;
    });
  }

  function phraseReponse(r) {
    var debut = salaries(r.effectifCible) + "\u202f: ", quittes = seuilsQuittes(r);
    if (r.nouveauxSeuils.length > 1) { return debut + "seuils de " + enumerer(r.nouveauxSeuils) + " franchis"; }
    if (r.nouveauxSeuils.length) { return debut + "le seuil de " + r.nouveauxSeuils[0] + " est franchi"; }
    if (quittes.length) { return debut + "retour sous le seuil de " + quittes[0]; }
    if (r.seuilsAtteints.length) { return debut + "seuil de " + r.seuilsAtteints[r.seuilsAtteints.length - 1] + " déjà atteint"; }
    return debut + "aucun seuil social atteint";
  }

  /* Un réglage saisi qui ne change rien se dit, au lieu d’être ignoré en silence. */
  function sansEffet(r) {
    return "Sans effet\u202f: " + (r.dernierAtteint ? "vous n’avez pas atteint de seuil plus bas que " + r.dernierAtteint + " salariés" : "vous n’avez atteint aucun seuil aujourd’hui");
  }

  function origines(r) {
    var liste = [11, 20, 50, 250].map(function (n) {
      var s = val("seuil_social_" + n, n);
      return {
        libelle: "Seuil de " + s + " salariés",
        calcul: "Actuel " + effectif(r.effectifActuel) + ", projeté " + effectif(r.effectifCible) + "\u202f: " +
          (r.effectifCible >= s ? (r.effectifActuel >= s ? "déjà atteint" : "franchi par le recrutement") : (r.effectifActuel >= s ? "l’effectif repasse dessous" : "non atteint")),
        cle: "seuil_social_" + n
      };
    });
    var reste = Math.max(0, r.gelAnnees - r.anneesFranchissement);
    liste.push({
      libelle: "Gel de " + r.gelAnnees + " années civiles",
      calcul: "Seuil nouveau\u202f: " + r.gelAnnees + " ans à courir. Seuil déjà atteint\u202f: " + r.gelAnnees + " − " + Math.min(r.anneesFranchissement, r.gelAnnees) + " = " + reste + (reste > 1 ? " ans" : " an"),
      cle: "seuil_social_gel_annees"
    });
    if (r.anneesSeuilsBas !== null) {
      liste.push({ libelle: "Durée au-dessus des seuils plus bas", calcul: r.anneesSeuilsBas + (r.anneesSeuilsBas > 1 ? " ans" : " an"), hypothese: "Hypothèse\u202f: durée que vous avez saisie" });
    }
    if (r.seuilsBasSansEffet) { liste.push({ libelle: "Durée au-dessus des seuils plus bas", calcul: sansEffet(r), cle: "seuil_social_11" }); }
    return liste;
  }

  /* Ce qu’un seuil nouvellement franchi demande, en mots courants. Le rattachement au délai suit le catalogue ci-dessus. */
  var EN_CLAIR = {
    11: { "12_mois": ["élire un comité social et économique (CSE)"],
      pacte_5ans: ["des cotisations plus élevées pour la formation et la prévoyance", "le versement mobilité selon votre zone"] },
    20: { pacte_5ans: ["l’obligation d’employer 6\u00a0% de travailleurs handicapés"] },
    50: { "12_mois_puis_12": ["écrire un règlement intérieur", "donner au CSE un rôle et des informations plus larges"],
      "3_ans": ["déclarer votre premier index d’égalité entre les femmes et les hommes"],
      pacte_5ans: ["des cotisations plus élevées pour le logement"] },
    250: { immediat_annuel: ["nommer un référent contre le harcèlement sexuel"],
      pacte_5ans: ["une contribution pour l’apprentissage, si vous avez moins de 5\u00a0% d’alternants"] }
  };
  function enClair(r, regle) {
    var sortie = [];
    r.nouveauxSeuils.forEach(function (s) {
      sortie = sortie.concat((EN_CLAIR[s] || {})[regle] || []);
      if (s === 50 && regle === "pacte_5ans" && r.statut !== "association") { sortie.push("le partage des bénéfices avec les salariés (participation)"); }
    });
    return sortie;
  }

  function lectureClient(r) {
    var phrases = [], titre, quittes = seuilsQuittes(r), k = r.compteurs;
    phrases.push(r.effectifActuel === r.effectifCible
      ? "Vous comptez " + salaries(r.effectifCible) + " en moyenne sur l’année."
      : "Vous comptez " + salaries(r.effectifActuel) + " en moyenne sur l’année et vous prévoyez de passer à " + effectif(r.effectifCible) + ".");
    if (r.nouveauxSeuils.length) {
      titre = "En passant à " + salaries(r.effectifCible) + ", vous franchissez " + lesSeuils(r.nouveauxSeuils) + ".";
      var tout = enClair(r, "immediat_annuel"), mois = enClair(r, "12_mois"), ans = enClair(r, "pacte_5ans");
      if (tout.length) { phrases.push("Dès le franchissement, il faudra " + enumerer(tout) + "."); }
      var delais = [];
      if (mois.length) { delais.push("Si l’effectif reste à ce niveau pendant 12 mois de suite, il faudra aussi " + enumerer(mois) + "."); }
      if (enClair(r, "12_mois_puis_12").length) { delais.push((mois.length ? "Après ces 12 mois" : "Si l’effectif reste à ce niveau pendant 12 mois de suite") + ", vous aurez encore 12 mois pour écrire le règlement intérieur. Le CSE exercera aussi un rôle plus large 12 mois plus tard, ou plus tard encore si son mandat se termine bientôt ou s’il vient d’être créé."); }
      if (enClair(r, "3_ans").length) { delais.push("Vous aurez 3 ans pour déclarer votre premier index d’égalité entre les femmes et les hommes."); }
      if (delais.length) { phrases.push(delais.join(" ")); }
      if (ans.length) { phrases.push("Le reste ne s’applique qu’après " + r.gelAnnees + " années civiles de suite au niveau du seuil ou au-dessus\u202f: " + enumerer(ans) + "."); }
    } else if (!r.seuilsAtteints.length) {
      titre = "Vous n’atteignez aucun seuil social.";
      phrases.push("Aucune des obligations suivies ici ne s’applique à cet effectif.");
    } else {
      titre = quittes.length ? "Vous repassez sous le seuil de " + quittes[0] + " salariés." : "Vous ne franchissez pas de nouveau seuil.";
      phrases.push("À ce niveau, " + (k.declenchees > 1 ? k.declenchees + " obligations s’appliquent" : (k.declenchees ? "une obligation s’applique" : "aucune obligation ne s’applique encore")) +
        (k.neutralisees ? ". " + (k.neutralisees > 1 ? k.neutralisees + (k.declenchees ? " autres" : "") + " sont suspendues" : (k.declenchees ? "Une autre" : "Une") + " est suspendue") + " tant que vous n’avez pas passé " + r.gelAnnees + " années de suite au-dessus du seuil" : "") + ".");
      if (k.delai12Mois) { phrases.push((k.delai12Mois > 1 ? k.delai12Mois + " autres sont à préparer" : "Une autre est à préparer") + "\u202f: le délai prévu n’est pas terminé."); }
    }
    var verifier = ["Votre effectif\u202f: c’est une moyenne sur l’année, sans les apprentis ni les contrats de professionnalisation."];
    if (r.seuilsAtteints.length) {
      if (r.compteurs.aVerifier) { verifier.push(r.statut === "association" ? "Le bilan des gaz à effet de serre\u202f: l’effectif seul ne suffit pas à dire s’il est dû." : "Le rapport de durabilité et le bilan des gaz à effet de serre\u202f: l’effectif seul ne suffit pas à dire s’ils sont dus."); }
      if (r.anneesSeuilsBas === null && r.seuilsAtteints.length > r.nouveauxSeuils.length) {
        verifier.push("Le nombre d’années passées au-dessus de chaque seuil\u202f: la même durée est retenue ici pour tous les seuils déjà atteints.");
      }
      verifier.push("Une baisse d’effectif\u202f: une année sous le seuil fait repartir le délai de " + r.gelAnnees + " ans à zéro.");
    }
    if (r.prochainSeuil !== null) { verifier.push("Le prochain seuil, " + r.prochainSeuil + " salariés\u202f: la marge est de " + salaries(r.margeProchainSeuil) + "."); }
    return {
      titre: titre,
      paragraphes: phrases,
      verifier: verifier,
      reserve: "Liste indicative, limitée aux principales obligations aux seuils de 11, 20, 50 et 250 salariés."
    };
  }

  /* L’effectif face aux seuils, jusqu’au prochain seulement : à 12 salariés, 250 écraserait l’échelle. */
  var REPERES = { 11: "CSE et premières cotisations", 20: "Emploi de travailleurs handicapés", 50: "Règlement intérieur, CSE élargi", 250: "Référent harcèlement, apprentissage" };
  function figures(r) {
    if (r.erreur) { return null; }
    var seuils = r.seuilsAtteints.concat(r.prochainSeuil === null ? [] : [r.prochainSeuil]);
    return [
      { type: "jauge", titre: "Votre effectif face aux seuils", nom: "Effectif prévu", valeur: r.effectifCible, format: salaries,
        seuils: seuils.map(function (s) { return { x: s, nom: REPERES[s] || "Seuil" }; }),
        note: r.variation === 0 ? null : "Effectif actuel\u202f: " + salaries(r.effectifActuel) + "." },
      { type: "barres", titre: "Où en sont les obligations de ces seuils", format: function (x) { return EA.nombre(x, 0); }, lignes: [
        { nom: "S’appliquent déjà, ou dès le franchissement", valeur: r.compteurs.declenchees, cle: true },
        { nom: "À préparer\u202f: délai de 12 mois à 3 ans", valeur: r.compteurs.delai12Mois },
        { nom: "Suspendues\u202f: gel de " + r.gelAnnees + " ans", valeur: r.compteurs.neutralisees }],
        note: r.compteurs.aVerifier > 1 ? r.compteurs.aVerifier + " autres restent à vérifier\u202f: l’effectif seul ne suffit pas à dire si elles sont dues."
          : r.compteurs.aVerifier ? "Une autre reste à vérifier\u202f: l’effectif seul ne suffit pas à dire si elle est due." : null }
    ];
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

    zone.appendChild(el("p", { className: "grand", textContent: phraseReponse(r) }));

    if (r.nouveauxSeuils.length > 0) {
      zone.appendChild(el("p", {
        className: "alerte",
        textContent: "Des délais à ne pas confondre" + NNBSP + ": les cotisations suspendues attendent " + r.gelAnnees +
          " années civiles de suite (art. L.130-1 CSS). À 11 salariés, le comité social et économique (CSE) est dû après 12 mois de suite. D’autres obligations ont leur propre délai."
      }));
    } else if (r.compteurs.neutralisees > 0) {
      zone.appendChild(el("p", {
        className: "alerte",
        textContent: (r.compteurs.neutralisees > 1 ? r.compteurs.neutralisees + " obligations restent suspendues" : "Une obligation reste suspendue") + " (loi Pacte, art. L.130-1 CSS). Une seule année sous le seuil remet le délai de " + r.gelAnnees + " ans à zéro."
      }));
    }

    if (r.seuilsBasSansEffet) {
      zone.appendChild(el("p", { className: "aide", textContent: "Le réglage des seuils plus bas est s" + sansEffet(r).slice(1) + "." }));
    }

    /* D’abord ce qui s’applique, puis ce qui se prépare ; le reste, déjà compté par la figure, se déplie. */
    var ORDRE = ["declenchee", "a_verifier", "delai_12_mois"];
    var concernees = r.obligations.filter(function (o) { return o.etat !== "non_concerne" && o.etat !== "neutralisee_gel"; }).sort(function (a, b) { return ORDRE.indexOf(a.etat) - ORDRE.indexOf(b.etat) || a.seuil - b.seuil; });
    var suspendues = r.obligations.filter(function (o) { return o.etat === "neutralisee_gel"; });
    var autres = r.obligations.filter(function (o) { return o.etat === "non_concerne"; });
    if (concernees.length) { zone.appendChild(tableau("Ce qui s’applique ou se prépare", concernees)); }
    if (suspendues.length) { zone.appendChild(plier("Les obligations suspendues (" + suspendues.length + ")", tableau("Suspendues pendant " + r.gelAnnees + " ans", suspendues))); }
    if (autres.length) { zone.appendChild(plier("Les seuils que vous n’atteignez pas", tableau("Les obligations aux seuils non atteints", autres))); }

    if (window.EA_LECTURE && window.EA_LECTURE.presenter) {
      window.EA_LECTURE.presenter(zone, { figure: figures(r), origines: origines(r), client: lectureClient(r) });
    }

    res.hidden = false;
    res.focus();
  }

  var ouverts = {};
  function plier(titre, noeud) {
    if (window.EA_LIEN_CLIENT && window.EA_LIEN_CLIENT.vue) { return noeud; }
    var volet = el("details", { className: "origines" }, [el("summary", { textContent: titre }), noeud]);
    var cle = titre.split(" (")[0];
    volet.open = Boolean(ouverts[cle]);
    volet.addEventListener("toggle", function () { if (volet.isConnected) { ouverts[cle] = volet.open; } });
    return volet;
  }

  function tableau(titre, obligations) {
    var thead = el("thead", null, [
      el("tr", null, [
        el("th", { scope: "col", className: "nombre", textContent: "Seuil" }),
        el("th", { scope: "col", textContent: "Obligation" }),
        el("th", { scope: "col", textContent: "Situation" })
      ])
    ]);

    var tbody = el("tbody");
    obligations.forEach(function (ob) {
      tbody.appendChild(el("tr", null, [
        el("th", { scope: "row", className: "nombre", textContent: String(ob.seuil) }),
        el("td", null, [
          el("strong", { textContent: ob.nom }),
          ". " + ob.regleTexte + " (" + ob.reference + ")."
        ]),
        el("td", { textContent: ob.etatLibelle + (ob.nouvellementFranchi ? " (seuil nouveau)" : (ob.impact === "Sortie sous le seuil" ? ", vous repassez dessous" : "")) })
      ]));
    });

    var table = el("table", null, [
      el("caption", { textContent: titre }),
      thead,
      tbody
    ]);
    /* Le nombre ne se coupe pas, ni un mot de la situation : la feuille de style autorise sinon une coupure entre deux signes. */
    Array.prototype.forEach.call(table.querySelectorAll ? table.querySelectorAll(".nombre") : [], function (n) { n.style.whiteSpace = "nowrap"; });
    Array.prototype.forEach.call(table.querySelectorAll ? table.querySelectorAll("tbody td:last-child") : [], function (n) { n.style.overflowWrap = "normal"; });
    return table;
  }

  document.addEventListener("DOMContentLoaded", function () {
    var form = document.getElementById("formulaire");
    if (!form) { return; }
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      rendre(calculer({
        effectifActuel: Number(String(document.getElementById("effectif_actuel").value).replace(",", ".")),
        effectifCible: Number(String(document.getElementById("effectif_cible").value).replace(",", ".")),
        anneesFranchissement: Number(document.getElementById("annees_franchissement").value),
        anneesSeuilsBas: (function (n) { return n && n.value ? Number(document.getElementById("annees_franchissement").value) + Number(n.value) : null; })(document.getElementById("annees_seuils_bas")),
        statut: document.getElementById("statut").value
      }));
    });
  });

  var api = { calculer: calculer, origines: origines, lectureClient: lectureClient, phraseReponse: phraseReponse, figures: figures };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; }
  window.EA_SEUILS_SOCIAUX = api;
  window.EA_EXEMPLES = [
    { label: "De 9 à 12 salariés", valeurs: { effectif_actuel: "9", effectif_cible: "12", annees_franchissement: "0" } },
    { label: "De 18 à 22 salariés", valeurs: { effectif_actuel: "18", effectif_cible: "22", annees_franchissement: "2" } },
    { label: "De 240 à 260 salariés", valeurs: { effectif_actuel: "240", effectif_cible: "260", annees_franchissement: "5" } }
  ];
  window.EA_CURSEURS = {
    effectif_cible: function (lire) { return [0, Math.max(300, Math.ceil(Number(lire("effectif_cible")) || 0)), 1]; }
  };
})();
