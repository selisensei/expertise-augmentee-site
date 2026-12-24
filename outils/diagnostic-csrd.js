(function () {
  "use strict";
  var EA = window.EA, NBSP = "\u00a0", NNBSP = "\u202f";
  var TAILLES = [
    ["micro", "micro-entreprise"],
    ["petite", "petite entreprise"],
    ["moyenne", "moyenne entreprise"]
  ];

  function v(cle) { return EA.c(cle).valeur; }
  function depasses(p, bilan, ca, salaries) {
    return (p.bilan > bilan ? 1 : 0) + (p.ca > ca ? 1 : 0) + (p.salaries > salaries ? 1 : 0);
  }

  /* Calcul pur, exposé pour les tests :
     p = { salaries, ca, bilan, cotee (bool), chaineValeur (bool) }. */
  function calculer(p) {
    if (!(p.salaries >= 0) || !(p.ca >= 0) || !(p.bilan >= 0)) {
      return { erreur: "Indiquez un effectif, un chiffre d’affaires et un total de bilan positifs ou nuls." };
    }
    var tailleCode = "grande", tailleLibelle = "grande entreprise";
    for (var i = 0; i < TAILLES.length; i += 1) {
      var k = TAILLES[i][0];
      if (depasses(p, v("taille_" + k + "_bilan"), v("taille_" + k + "_ca"), v("taille_" + k + "_salaries")) < 2) {
        tailleCode = k;
        tailleLibelle = TAILLES[i][1];
        break;
      }
    }

    var seuilBilan = v("csrd_seuil_bilan");
    var seuilCa = v("csrd_seuil_ca");
    var seuilSalaries = v("csrd_seuil_salaries");
    var seuilEip = v("csrd_seuil_eip_salaries");
    var seuilOmnibus = v("csrd_omnibus_salaries"), seuilOmnibusCa = v("csrd_omnibus_ca");
    /* Directive (UE) 2026/470 : les deux seuils doivent être dépassés ensemble. */
    var auDessusOmnibus = p.salaries > seuilOmnibus && p.ca > seuilOmnibusCa;
    var depBilan = p.bilan > seuilBilan;
    var depCa = p.ca > seuilCa;
    var depSalaries = p.salaries > seuilSalaries;
    var nbDepasses = (depBilan ? 1 : 0) + (depCa ? 1 : 0) + (depSalaries ? 1 : 0);

    var cotee = !!p.cotee;
    var chaineValeur = !!p.chaineValeur;
    var categorie, libelle, statutCsrd, noteOmnibus, vsmeRecommandee, actions;

    if (tailleCode === "grande") {
      categorie = "grande_entreprise";
      libelle = "Grande entreprise";
      vsmeRecommandee = !auDessusOmnibus;
      if (cotee && p.salaries > seuilEip) {
        statutCsrd = "Dans le champ direct de la CSRD (vague 1, grande entreprise cotée de plus de " + seuilEip + " salariés).";
      } else {
        statutCsrd = "Au-dessus des seuils de grande entreprise du Code de commerce (au moins 2 seuils sur 3 dépassés). Sauf si vous êtes une entité d’intérêt public de plus de 500 salariés (certaines banques ou certains assureurs, par exemple), aucun rapport n’est à publier avant 2028. L’obligation dépendra ensuite de la transposition française des nouveaux seuils.";
      }
      if (auDessusOmnibus) {
        noteOmnibus = "Vous dépassez les deux seuils de la directive (UE) 2026/470 (" + deuxSeuils() + ")" + NNBSP + ": votre société reste dans le périmètre.";
        actions = [
          "Confirmez votre calendrier de publication et désignez votre commissaire aux comptes ou organisme tiers indépendant (OTI) chargé de la certification des informations de durabilité.",
          "Réalisez votre analyse de double matérialité (impacts de l’activité et risques financiers liés au climat, au social et à la gouvernance) sur vos données d’exercice.",
          "Structurez la collecte fiable de vos indicateurs prioritaires (énergie, émissions de gaz à effet de serre, effectifs, sécurité) et plafonnez vos questionnaires fournisseurs PME au format volontaire VSME."
        ];
      } else {
        noteOmnibus = "Vous ne dépassez pas à la fois les deux seuils de la directive (UE) 2026/470 (" + deuxSeuils() + ")" + NNBSP + ": votre société doit sortir du périmètre après la transposition française, attendue au plus tard le " + EA.dateTexte(v("csrd_omnibus_transposition_date")) + ". Si vous publiez déjà un rapport, vérifiez votre obligation pour l’exercice 2026.";
        actions = [
          "Vérifiez avec votre commissaire aux comptes ou votre conseil juridique si votre date de clôture vous place sous le report ou la sortie de champ prévus par la directive (UE) 2026/470.",
          "Constituez un socle léger d’indicateurs aligné sur la norme volontaire VSME (consommations d’énergie, bilan carbone simplifié, effectifs et rotation) pour sécuriser vos échanges bancaires et commerciaux.",
          "Documentez vos données sur deux exercices consécutifs, le changement de catégorie au sens du Code de commerce ne produisant effet qu’après deux clôtures successives."
        ];
      }
    } else if (cotee && tailleCode !== "micro") {
      categorie = "pme_cotee";
      libelle = "PME cotée";
      vsmeRecommandee = true;
      statutCsrd = "Petite ou moyenne entreprise cotée sur un marché réglementé européen (visée par le régime allégé initial de la CSRD, supprimé par la directive (UE) 2026/470).";
      noteOmnibus = "La directive (UE) 2026/470 supprime l’obligation prévue pour les PME cotées. La France doit la transposer au plus tard le " + EA.dateTexte(v("csrd_omnibus_transposition_date")) + ". La norme volontaire reste utile pour informer les investisseurs.";
      actions = [
        "Suivez la transposition française de la directive (UE) 2026/470 pour confirmer la levée de votre obligation.",
        "Préparez un jeu d’indicateurs au format volontaire VSME (module de base, et module complémentaire pour les investisseurs) pour répondre aux analystes et aux banques.",
        "Cartographiez les données déjà disponibles dans votre comptabilité et votre paie (achats d’énergie, flotte, formation, égalité professionnelle) avant d’engager des frais de conseil externes."
      ];
    } else {
      categorie = "pme_non_cotee";
      libelle = (cotee && tailleCode === "micro") ? "PME non cotée (micro-entreprise cotée exclue du champ CSRD)" : "PME non cotée";
      vsmeRecommandee = chaineValeur;
      statutCsrd = (cotee && tailleCode === "micro")
        ? "Micro-entreprise exclue du champ direct de la CSRD malgré la cotation."
        : "Hors du champ d’application direct de la CSRD (" + tailleLibelle + " non cotée).";
      if (chaineValeur) {
        noteOmnibus = "Vous n’avez pas d’obligation légale directe, mais vos grands clients soumis à la CSRD peuvent vous demander des données sociales et environnementales. La norme volontaire européenne, issue de la VSME, plafonne ce qu’ils peuvent exiger pour leur rapport de durabilité, pour les exercices ouverts à partir du " + EA.dateTexte(v("csrd_plafond_chaine_valeur_date")) + ".";
        actions = [
          "Préparez une fiche synthétique au format volontaire VSME (module de base" + NNBSP + ": énergie, émissions directes, effectifs, santé-sécurité) pour répondre une seule fois à tous vos grands clients.",
          "Identifiez dans vos factures comptables et votre paie les cinq données les plus demandées par les grands clients (kWh consommés, carburant, déchets, accidents du travail, parité).",
          "Si un client soumis à la CSRD demande plus que la norme volontaire, demandez-lui à quoi servent ces données. Le plafond ne vaut que pour son rapport de durabilité, pas pour ses autres obligations légales."
        ];
      } else {
        noteOmnibus = "Aucune obligation directe CSRD et exposition limitée aujourd’hui. La norme volontaire VSME reste une référence simple si une banque, un assureur ou un appel d’offres public vous interroge.";
        actions = [
          "Suivez chaque année à la clôture vos trois indicateurs de taille (bilan, chiffre d’affaires, effectif) pour anticiper tout changement de catégorie comptable.",
          "Archivez dès maintenant vos factures d’énergie et de carburant par exercice afin de pouvoir produire un bilan simplifié sans ressaisie en cas d’appel d’offres.",
          "Gardez le module de base de la norme volontaire VSME comme trame de référence si un partenaire bancaire ou commercial vous demande des données extra-financières."
        ];
      }
    }

    return {
      saisie: p,
      tailleCode: tailleCode,
      tailleLibelle: tailleLibelle,
      categorie: categorie,
      libelle: libelle,
      cotee: cotee,
      chaineValeur: chaineValeur,
      seuilsDepasses: nbDepasses,
      detailSeuils: { bilan: depBilan, ca: depCa, salaries: depSalaries },
      soumiseDirectement: categorie === "grande_entreprise" || categorie === "pme_cotee",
      dansPerimetreOmnibus: auDessusOmnibus,
      vague1: categorie === "grande_entreprise" && cotee && p.salaries > seuilEip,
      vsmeRecommandee: vsmeRecommandee,
      statutCsrd: statutCsrd,
      noteOmnibus: noteOmnibus,
      actions: actions
    };
  }

  var CRITERES = [["salaries", "Effectif moyen"], ["ca", "Chiffre d’affaires net"], ["bilan", "Total du bilan"]];
  function valeur(cle, x) { return cle === "salaries" ? EA.nombre(x, x % 1 ? 1 : 0) + (x >= 2 ? " salariés" : " salarié") : EA.eurosEntiers(x); }
  function troisSeuils(prefixe) {
    return valeur("salaries", v(prefixe + "salaries")) + ", " + EA.eurosEntiers(v(prefixe + "ca")) + " de chiffre d’affaires, " + EA.eurosEntiers(v(prefixe + "bilan")) + " de bilan";
  }

  function deuxSeuils() { return valeur("salaries", v("csrd_omnibus_salaries")) + " et " + EA.eurosEntiers(v("csrd_omnibus_ca")) + " de chiffre d’affaires"; }

  function phraseReponse(r) {
    if (r.dansPerimetreOmnibus) { return "Grande entreprise\u202f: dans le périmètre du rapport CSRD"; }
    if (r.vague1) { return "Grande entreprise cotée\u202f: visée par la CSRD, sortie à confirmer"; }
    if (r.categorie === "grande_entreprise") { return "Grande entreprise\u202f: sortie du rapport CSRD à confirmer"; }
    if (r.categorie === "pme_cotee") { return "PME cotée\u202f: fin de l’obligation CSRD à confirmer"; }
    return (r.cotee ? "Micro-entreprise, même cotée" : r.tailleLibelle.charAt(0).toUpperCase() + r.tailleLibelle.slice(1) + " non cotée") + "\u202f: pas de rapport CSRD obligatoire";
  }

  function origines(r) {
    var liste = CRITERES.map(function (c) {
      var x = r.saisie[c[0]], cle = "csrd_seuil_" + c[0], s = v(cle);
      return { libelle: c[1], calcul: valeur(c[0], x) + (x > s ? " > " : " ≤ ") + valeur(c[0], s) + "\u202f: " + (x > s ? "dépassé" : "non dépassé"), cle: cle };
    });
    liste.push({ libelle: "Grande entreprise", calcul: (r.seuilsDepasses || "Aucun") + (r.seuilsDepasses > 1 ? " seuils dépassés" : " seuil dépassé") + " sur 3, il en faut 2", hypothese: "Un seul exercice est examiné ici" });
    if (r.categorie !== "grande_entreprise") {
      var k = r.tailleCode;
      liste.push({ libelle: "Catégorie\u202f: " + r.tailleLibelle, calcul: "Pas plus d’un plafond dépassé parmi " + valeur("salaries", v("taille_" + k + "_salaries")) + ", " +
        EA.eurosEntiers(v("taille_" + k + "_ca")) + " de chiffre d’affaires et " + EA.eurosEntiers(v("taille_" + k + "_bilan")) + " de bilan", cle: "taille_" + k + "_bilan" });
    } else {
      [["salaries", "effectif"], ["ca", "chiffre d’affaires"]].forEach(function (x) {
        var n = r.saisie[x[0]], cle = "csrd_omnibus_" + x[0], om = v(cle);
        liste.push({ libelle: "Directive (UE) 2026/470, " + x[1], calcul: valeur(x[0], n) + (n > om ? " > " : " ≤ ") + valeur(x[0], om), cle: cle, hypothese: "Les deux seuils doivent être dépassés ensemble" });
      });
    }
    return liste;
  }

  function lectureClient(r) {
    var phrases, verifier, titre, limite = EA.dateTexte(v("csrd_omnibus_transposition_date"));
    var vsme = "Un format européen simplifié existe, la norme volontaire VSME.";
    if (r.categorie === "grande_entreprise") {
      titre = r.dansPerimetreOmnibus ? "Votre société est visée par le rapport de durabilité." : r.vague1 ? "Votre société est visée aujourd’hui et devrait sortir de l’obligation." : "Votre société devrait sortir de l’obligation de rapport de durabilité.";
      phrases = [
        "Ce rapport, prévu par la directive européenne CSRD, décrit les effets de votre activité sur le climat et sur les personnes, et les risques qui en découlent.",
        "Vous dépassez " + (r.seuilsDepasses > 2 ? "les trois seuils" : "deux des trois seuils") + " de la grande entreprise\u202f: " + troisSeuils("csrd_seuil_") + ".",
        "Une directive européenne de 2026 réserve l’obligation aux entreprises qui dépassent à la fois " + deuxSeuils() + ". Vous avez " + valeur("salaries", r.saisie.salaries) + " et " + EA.eurosEntiers(r.saisie.ca) + " de chiffre d’affaires\u202f: " + (r.dansPerimetreOmnibus ? "les deux seuils sont dépassés." : "les deux seuils ne sont pas dépassés ensemble.") + " " + (r.dansPerimetreOmnibus ? "La France doit encore adapter sa loi, au plus tard le " + limite + "." : "La France doit adapter sa loi au plus tard le " + limite + ". D’ici là, les seuils français actuels restent écrits dans la loi.") +
          (r.vague1 ? "" : " Si vous n’étiez pas encore soumis, vous n’avez aucun rapport à publier avant 2028\u202f: vous avez un report. Les entités d’intérêt public de plus de 500 salariés, comme certaines banques ou certains assureurs, publient déjà."),
        r.dansPerimetreOmnibus ? "En attendant, vous pouvez déjà réunir vos données d’énergie, d’effectifs et de sécurité." : vsme + " Il aide à répondre à vos banques et à vos clients."
      ];
      verifier = [
        "Les règles françaises en vigueur à la date de clôture de vos comptes\u202f: la directive de 2026 change les seuils et le calendrier.",
        "Un rapport déjà publié\u202f: l’obligation peut demeurer pour l’exercice 2026, sans attendre 2028.",
        "Vos deux derniers exercices\u202f: la catégorie ne change qu’après deux clôtures de suite.",
        "L’appartenance à un groupe\u202f: les seuils se calculent alors sur l’ensemble."
      ];
    } else if (r.categorie === "pme_cotee") {
      titre = "L’obligation prévue pour les PME cotées doit disparaître.";
      phrases = [
        "Votre société est une " + r.tailleLibelle + " cotée. La directive européenne CSRD la visait au départ, avec un rapport allégé.",
        "Une directive européenne de 2026 retire les PME cotées de cette obligation. La France doit adapter sa loi au plus tard le " + limite + ".",
        vsme + " Il aide à répondre aux investisseurs et aux banques."
      ];
      verifier = [
        "Les règles françaises en vigueur à la date de clôture de vos comptes.",
        "Le marché où vos titres sont cotés\u202f: seul un marché réglementé de l’Union européenne compte ici.",
        "L’appartenance à un groupe\u202f: les seuils se calculent alors sur l’ensemble."
      ];
    } else {
      titre = "Vous n’avez pas à publier de rapport de durabilité.";
      phrases = [
        r.cotee ? "Votre société est une micro-entreprise\u202f: la directive européenne CSRD ne la vise pas, même cotée."
          : "Votre société est une " + r.tailleLibelle + " non cotée\u202f: la directive européenne CSRD ne la vise pas directement.",
        r.chaineValeur ? "Vos grands clients peuvent pourtant vous demander des informations sur l’énergie, le climat ou vos salariés."
          : "Une banque, un assureur ou un appel d’offres peut tout de même vous poser des questions sur l’énergie ou vos salariés.",
        vsme + (r.chaineValeur ? " Une seule fiche préparée à ce format peut servir à tous vos clients." : " Il peut vous servir de modèle ce jour-là."),
        "La réponse serait à revoir si vous dépassiez deux de ces trois seuils\u202f: " + troisSeuils(r.cotee ? "taille_" + r.tailleCode + "_" : "csrd_seuil_") + (r.cotee ? "." : ", ou si votre société était cotée.")
      ];
      verifier = ["Vos chiffres à chaque clôture, pour voir venir un changement de catégorie.",
        "L’appartenance à un groupe\u202f: les seuils se calculent alors sur l’ensemble."];
      if (r.chaineValeur) { verifier.unshift("Les demandes de vos grands clients\u202f: quelles informations, et pour quelle date."); }
    }
    return {
      titre: titre,
      paragraphes: phrases,
      verifier: verifier,
      reserve: "Diagnostic indicatif pour une société prise seule. Les règles européennes et françaises évoluent\u202f: la source officielle fait foi."
    };
  }

  /* Les deux seuils de la directive (UE) 2026/470. Le tableau garde les trois seuils de la grande entreprise. */
  function figures(r) {
    if (r.erreur) { return null; }
    return [["salaries", "Votre effectif face au seuil de la directive de 2026", "Effectif moyen"], ["ca", "Votre chiffre d’affaires face au seuil de la directive de 2026", "Chiffre d’affaires net"]].map(function (c, i) {
      return {
        type: "jauge", titre: c[1], nom: c[2], valeur: r.saisie[c[0]],
        seuils: [{ x: v("csrd_omnibus_" + c[0]), nom: "Seuil du rapport CSRD, directive (UE) 2026/470" }],
        format: function (x) { return valeur(c[0], x); },
        note: i ? "Le rapport vise les sociétés qui dépassent les deux seuils ensemble." : null
      };
    });
  }

  function rendre(r, p) {
    var zone = document.getElementById("resultat-contenu"), noeuds = [];
    if (r.erreur) {
      noeuds.push(EA.el("p", { "class": "alerte", role: "alert" }, r.erreur));
    } else {
      noeuds.push(EA.el("p", { "class": "grand" }, phraseReponse(r)));
      noeuds.push(EA.el("p", null, EA.el("strong", null, r.libelle + "."), " " + r.statutCsrd));
      noeuds.push(EA.el("p", { "class": "alerte" }, r.noteOmnibus));

      noeuds.push(EA.el("h3", null, "Trois actions à préparer"));
      noeuds.push(EA.el("ol", null, r.actions.map(function (a) { return EA.el("li", null, a); })));
      /* Sur téléphone, chaque critère devient une fiche : la situation reste lisible. */
      var colonne = function (nom) { return EA.el("span", { "class": "colonne", "aria-hidden": "true" }, nom); };
      noeuds.push(EA.el("details", { "class": "origines detail-calcul" }, EA.el("summary", null, "Êtes-vous une grande entreprise aujourd’hui\u202f?"),
        EA.el("p", null, "Deux séries de seuils existent. Les dessins montrent ceux de la directive de 2026. Ce tableau montre ceux du Code de commerce, encore écrits dans la loi française\u202f: il faut en dépasser deux sur trois."),
        EA.el("table", { "class": "lecture-table" },
          EA.el("caption", null, "Seuils de la grande entreprise (Code de commerce)"),
          EA.el("thead", null, EA.el("tr", null,
            EA.el("th", { scope: "col" }, "Critère"),
            EA.el("th", { scope: "col", "class": "nombre" }, "Vous"),
            EA.el("th", { scope: "col", "class": "nombre" }, "Seuil"),
            EA.el("th", { scope: "col" }, "Situation")
          )),
          EA.el("tbody", null, CRITERES.map(function (c) {
            return EA.el("tr", null,
              EA.el("th", { scope: "row" }, colonne("Critère"), c[1]),
              EA.el("td", { "class": "nombre" }, colonne("Vous"), valeur(c[0], p[c[0]])),
              EA.el("td", { "class": "nombre" }, colonne("Seuil"), valeur(c[0], v("csrd_seuil_" + c[0]))),
              EA.el("td", null, colonne("Situation"), r.detailSeuils[c[0]] ? "Dépassé" : "Sous le seuil")
            );
          }))
        )));
      if (r.vsmeRecommandee) {
        noeuds.push(EA.el("p", { "class": "aide" },
          "Norme volontaire VSME, un rapport simplifié ouvert aux entreprises sans obligation" + NNBSP + ": ",
          EA.el("strong", null, "recommandée"),
          " pour structurer vos réponses sans charge excessive."
        ));
      } else {
        noeuds.push(EA.el("p", { "class": "aide" }, "Norme volontaire VSME, un rapport simplifié ouvert aux entreprises sans obligation" + NNBSP + ": facultative dans votre cas, utile comme référence légère."));
      }
    }
    EA.remplacer(zone, noeuds);
    if (!r.erreur && window.EA_LECTURE && window.EA_LECTURE.presenter) {
      window.EA_LECTURE.presenter(zone, { figure: figures(r), origines: origines(r), client: lectureClient(r) });
    }
    var res = document.getElementById("resultat");
    res.hidden = false;
    res.focus();
  }

  document.addEventListener("DOMContentLoaded", function () {
    var f = document.getElementById("formulaire");
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var p = {
        salaries: parseFloat(f.salaries.value),
        ca: parseFloat(f.ca.value),
        bilan: parseFloat(f.bilan.value),
        cotee: f.cotee.value === "oui",
        chaineValeur: f.chaineValeur.value === "oui"
      };
      rendre(calculer(p), p);
    });
  });

  window.EA_EXEMPLES = [
    { label: "PME · 45 salariés", valeurs: { salaries: "45", ca: "8000000", bilan: "4000000", cotee: "non", chaineValeur: "non" } },
    { label: "Cotée · 600 salariés", valeurs: { salaries: "600", ca: "60000000", bilan: "30000000", cotee: "oui", chaineValeur: "non" } },
    { label: "Grande · 1 200 salariés", valeurs: { salaries: "1200", ca: "500000000", bilan: "300000000", cotee: "non", chaineValeur: "non" } }
  ];
  window.EA_CSRD = { calculer: calculer, origines: origines, lectureClient: lectureClient, phraseReponse: phraseReponse, figures: figures };
  function borne(champ, max, pas) {
    return function (lire) { return [0, Math.max(max, Math.ceil((Number(lire(champ)) || 0) / pas) * pas), pas]; };
  }
  window.EA_CURSEURS = { salaries: borne("salaries", 1500, 5), ca: borne("ca", 500000000, 1000000), bilan: borne("bilan", 50000000, 250000) };
})();
