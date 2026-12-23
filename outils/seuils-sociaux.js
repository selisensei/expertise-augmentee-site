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
        nom: "Comité social et économique (CSE — attributions restreintes)",
        categorie: "Représentation du personnel",
        regle: "12_mois",
        regleTexte: "12 mois consécutifs (hors gel PACTE)",
        reference: "Art. L.2311-2 C. trav."
      },
      {
        seuil: s11,
        nom: "Forfait social à 8" + NBSP + "% sur la prévoyance complémentaire",
        categorie: "Cotisations sociales",
        regle: "pacte_5ans",
        regleTexte: "Gel " + gel + " années civiles consécutives",
        reference: "Art. L.137-15 et L.130-1 CSS"
      },
      {
        seuil: s11,
        nom: "Contribution formation professionnelle à 1" + NBSP + "% (au lieu de 0,55" + NBSP + "%)",
        categorie: "Cotisations sociales",
        regle: "pacte_5ans",
        regleTexte: "Gel " + gel + " années civiles consécutives",
        reference: "Art. L.6331-3 C. trav."
      },
      {
        seuil: s11,
        nom: "Versement mobilité (si zone couverte par une autorité organisatrice)",
        categorie: "Cotisations sociales",
        regle: "pacte_5ans",
        regleTexte: "Gel " + gel + " années civiles consécutives",
        reference: "Art. L.2333-64 CGCT"
      },
      {
        seuil: s20,
        nom: "Obligation d’emploi des travailleurs handicapés (OETH — taux de 6" + NBSP + "%)",
        categorie: "Emploi & RH",
        regle: "pacte_5ans",
        regleTexte: "Gel " + gel + " années civiles consécutives",
        reference: "Art. L.5212-2 C. trav."
      },
      {
        seuil: s50,
        nom: "FNAL à 0,50" + NBSP + "% sur la totalité des rémunérations (au lieu de 0,10" + NBSP + "% plafonné)",
        categorie: "Cotisations sociales",
        regle: "pacte_5ans",
        regleTexte: "Gel " + gel + " années civiles consécutives",
        reference: "Art. L.813-4 CCH / L.130-1 CSS"
      },
      {
        seuil: s50,
        nom: "PEEC / Action Logement (0,45" + NBSP + "% de la masse salariale)",
        categorie: "Cotisations sociales",
        regle: "pacte_5ans",
        regleTexte: "Gel " + gel + " années civiles consécutives",
        reference: "Art. L.313-1 CCH"
      },
      {
        seuil: s50,
        nom: "Règlement intérieur obligatoire",
        categorie: "Droit du travail",
        regle: "12_mois",
        regleTexte: "12 mois consécutifs (hors gel PACTE)",
        reference: "Art. L.1311-2 C. trav."
      },
      {
        seuil: s50,
        nom: "CSE à attributions étendues et BDESE obligatoire",
        categorie: "Représentation du personnel",
        regle: "12_mois",
        regleTexte: "12 mois consécutifs (hors gel PACTE)",
        reference: "Art. L.2312-2 et L.2312-18 C. trav."
      },
      {
        seuil: s50,
        nom: "Index de l’égalité professionnelle femmes-hommes (publication annuelle au 1er mars)",
        categorie: "Emploi & RH",
        regle: "immediat_annuel",
        regleTexte: "Applicable dès 50 salariés (délai de 3 ans pour les corrections)",
        reference: "Art. L.1142-8 C. trav."
      }
    ];

    if (!estAssociation) {
      liste.push({
        seuil: s50,
        nom: "Participation obligatoire aux résultats de l’entreprise",
        categorie: "Épargne salariale",
        regle: "pacte_5ans",
        regleTexte: "Gel " + gel + " années civiles consécutives",
        reference: "Art. L.3322-2 C. trav."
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
        regleTexte: "Gel " + gel + " années civiles consécutives",
        reference: "Art. L.6242-1 C. trav."
      },
      {
        seuil: s250,
        nom: estAssociation
          ? "Bilan des émissions de gaz à effet de serre (BEGES) — seuil 250 pour personnes morales de droit public / 500 secteur privé"
          : "Seuil d’effectif « grande entreprise » (CSRD : seuils actuels, relevés par la directive (UE) 2026/470 une fois transposée) et préparation Bilan GES (obligatoire à 500 salariés privé)",
        categorie: "Extra-financier & conformité",
        regle: "immediat_annuel",
        regleTexte: estEI ? "Conditionné aux autres critères de taille" : "Apprécié avec le bilan et le CA (art. D.230-1 C. com.)",
        reference: "Art. D.230-1 C. com. / L.229-25 C. env."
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
      return { erreur: "Indiquez un nombre d’années consécutives valide (0 à 6 ans)." };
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

    var lignes = obligations.map(function (ob) {
      var atteintAvant = p.effectifActuel >= ob.seuil;
      var atteintApres = p.effectifCible >= ob.seuil;
      var nouvellementFranchi = !atteintAvant && atteintApres;
      var etat, etatLibelle, anneesRestantes = 0;

      if (!atteintApres) {
        etat = "non_concerne";
        etatLibelle = "Non applicable (< " + ob.seuil + " salariés)";
        nbNonConcernees += 1;
      } else if (ob.regle === "pacte_5ans") {
        var anneesEffectives = nouvellementFranchi ? 0 : p.anneesFranchissement;
        if (anneesEffectives >= gelAnnees) {
          etat = "declenchee";
          etatLibelle = "Déclenchée (gel de " + gelAnnees + " ans expiré)";
          nbDeclenchees += 1;
        } else {
          etat = "neutralisee_gel";
          anneesRestantes = Math.max(1, gelAnnees - anneesEffectives);
          etatLibelle = "Neutralisée (gel L.130-1 : encore " + anneesRestantes + " an" + (anneesRestantes > 1 ? "s" : "") + ")";
          nbNeutralisees += 1;
        }
      } else if (ob.regle === "12_mois") {
        if (!nouvellementFranchi && p.anneesFranchissement >= 1) {
          etat = "declenchee";
          etatLibelle = "Active (seuil atteint sur 12 mois consécutifs)";
          nbDeclenchees += 1;
        } else {
          etat = "delai_12_mois";
          etatLibelle = "À préparer (déclenchée après 12 mois consécutifs)";
          nb12Mois += 1;
        }
      } else {
        etat = "declenchee";
        etatLibelle = nouvellementFranchi ? "Déclenchée dès franchissement" : "Active";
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
        nonConcernees: nbNonConcernees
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
    return liste;
  }

  /* Ce qu’un seuil nouvellement franchi demande, en mots courants. Le rattachement au délai suit le catalogue ci-dessus. */
  var EN_CLAIR = {
    11: { "12_mois": ["élire un comité social et économique (CSE)"],
      pacte_5ans: ["des cotisations plus élevées pour la formation et la prévoyance", "le versement mobilité selon votre zone"] },
    20: { pacte_5ans: ["l’obligation d’employer 6\u00a0% de travailleurs handicapés"] },
    50: { immediat_annuel: ["publier chaque année l’index d’égalité entre les femmes et les hommes"],
      "12_mois": ["écrire un règlement intérieur", "donner au CSE un rôle et des informations plus larges"],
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
      if (mois.length) { phrases.push("Si l’effectif reste à ce niveau pendant 12 mois de suite, il faudra aussi " + enumerer(mois) + "."); }
      if (ans.length) { phrases.push("Le reste ne s’applique qu’après " + r.gelAnnees + " années civiles de suite au niveau du seuil ou au-dessus\u202f: " + enumerer(ans) + "."); }
    } else if (!r.seuilsAtteints.length) {
      titre = "Vous n’atteignez aucun seuil social.";
      phrases.push("Aucune des obligations suivies ici ne s’applique à cet effectif.");
    } else {
      titre = quittes.length ? "Vous repassez sous le seuil de " + quittes[0] + " salariés." : "Vous ne franchissez pas de nouveau seuil.";
      phrases.push("À ce niveau, " + (k.declenchees > 1 ? k.declenchees + " obligations s’appliquent" : (k.declenchees ? "une obligation s’applique" : "aucune obligation ne s’applique encore")) +
        (k.neutralisees ? ". " + (k.neutralisees > 1 ? k.neutralisees + (k.declenchees ? " autres" : "") + " sont suspendues" : (k.declenchees ? "Une autre" : "Une") + " est suspendue") + " tant que vous n’avez pas passé " + r.gelAnnees + " années de suite au-dessus du seuil" : "") + ".");
      if (k.delai12Mois) { phrases.push((k.delai12Mois > 1 ? k.delai12Mois + " autres sont à préparer" : "Une autre est à préparer") + " si l’effectif se maintient 12 mois de suite."); }
    }
    var verifier = ["Votre effectif\u202f: c’est une moyenne sur l’année, sans les apprentis ni les contrats de professionnalisation."];
    if (r.seuilsAtteints.length) {
      if (r.seuilsAtteints.length > r.nouveauxSeuils.length) {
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
        { nom: "À préparer\u202f: après 12 mois de suite au seuil", valeur: r.compteurs.delai12Mois },
        { nom: "Suspendues\u202f: gel de " + r.gelAnnees + " ans", valeur: r.compteurs.neutralisees }] }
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
        textContent: "Alerte recrutement" + NNBSP + ": le passage de " + effectif(r.effectifActuel) + " à " + effectif(r.effectifCible) +
          " salariés franchit " + lesSeuils(r.nouveauxSeuils) + " salariés. Les cotisations sociales soumises à l’article L.130-1 du CSS bénéficient du gel de " +
          r.gelAnnees + " années civiles consécutives, mais le CSE, le règlement intérieur et la BDESE obéissent au délai distinct de 12 mois consécutifs."
      }));
    } else if (r.compteurs.neutralisees > 0) {
      zone.appendChild(el("p", {
        className: "alerte",
        textContent: "Règle de gel PACTE (art. L.130-1 CSS)" + NNBSP + ": avec " + r.anneesFranchissement + " année(s) consécutive(s) au-dessus du seuil, " +
          r.compteurs.neutralisees + " obligation(s) de cotisations restent neutralisées. Un seul exercice en dessous du seuil remet le compteur de " + r.gelAnnees + " ans à zéro."
      }));
    }

    var thead = el("thead", null, [
      el("tr", null, [
        el("th", { scope: "col", className: "nombre", textContent: "Seuil" }),
        el("th", { scope: "col", textContent: "Obligation et délai" }),
        el("th", { scope: "col", textContent: "Situation" })
      ])
    ]);

    var tbody = el("tbody");
    r.obligations.forEach(function (ob) {
      tbody.appendChild(el("tr", null, [
        el("th", { scope: "row", className: "nombre", textContent: String(ob.seuil) }),
        el("td", null, [
          el("strong", { textContent: ob.nom }),
          " (" + ob.reference + "). " + ob.regleTexte + "."
        ]),
        el("td", { textContent: ob.etatLibelle + (ob.nouvellementFranchi || ob.impact === "Sortie sous le seuil" ? ". " + ob.impact : "") })
      ]));
    });

    var table = el("table", null, [
      el("caption", { textContent: "Cartographie des obligations sociales aux seuils 11, 20, 50 et 250 salariés" }),
      thead,
      tbody
    ]);
    /* Le nombre ne se coupe pas : la feuille de style autorise sinon une coupure entre deux chiffres. */
    Array.prototype.forEach.call(table.querySelectorAll ? table.querySelectorAll(".nombre") : [], function (n) { n.style.whiteSpace = "nowrap"; });
    zone.appendChild(table);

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
        effectifActuel: Number(String(document.getElementById("effectif_actuel").value).replace(",", ".")),
        effectifCible: Number(String(document.getElementById("effectif_cible").value).replace(",", ".")),
        anneesFranchissement: Number(document.getElementById("annees_franchissement").value),
        statut: document.getElementById("statut").value
      }));
    });
  });

  var api = { calculer: calculer, origines: origines, lectureClient: lectureClient, phraseReponse: phraseReponse, figures: figures };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; }
  window.EA_SEUILS_SOCIAUX = api;
  window.EA_CURSEURS = {
    effectif_cible: function (lire) { return [0, Math.max(300, Math.ceil(Number(lire("effectif_cible")) || 0)), 1]; }
  };
})();
