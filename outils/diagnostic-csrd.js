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
    var seuilOmnibus = v("csrd_omnibus_salaries");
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
      vsmeRecommandee = p.salaries <= seuilOmnibus;
      if (cotee && p.salaries > seuilEip) {
        statutCsrd = "Dans le champ direct de la CSRD (vague 1, grande entreprise cotée de plus de " + seuilEip + " salariés).";
      } else {
        statutCsrd = "Au-dessus des seuils de grande entreprise du Code de commerce (au moins 2 seuils sur 3 dépassés).";
      }
      if (p.salaries > seuilOmnibus) {
        noteOmnibus = "Avec plus de " + EA.nombre(seuilOmnibus, 0) + " salariés, votre société reste dans le périmètre visé même après le relèvement des seuils prévu par la révision européenne (paquet Omnibus).";
        actions = [
          "Confirmez votre calendrier de publication et désignez votre commissaire aux comptes ou organisme tiers indépendant (OTI) chargé de la certification des informations de durabilité.",
          "Réalisez votre analyse de double matérialité (impacts de l’activité et risques financiers liés au climat, au social et à la gouvernance) sur vos données d’exercice.",
          "Structurez la collecte fiable de vos indicateurs prioritaires (énergie, émissions de gaz à effet de serre, effectifs, sécurité) et plafonnez vos questionnaires fournisseurs PME au format volontaire VSME."
        ];
      } else {
        noteOmnibus = "Votre effectif ne dépasse pas " + EA.nombre(seuilOmnibus, 0) + " salariés" + NNBSP + ": vérifiez l’entrée en vigueur française de la révision européenne (paquet Omnibus), qui prévoit de reporter puis de relever le seuil d’assujettissement direct et d’ouvrir le recours à la norme volontaire VSME.";
        actions = [
          "Vérifiez avec votre commissaire aux comptes ou votre conseil juridique si votre date de clôture vous place sous le report ou la sortie de champ issus de la révision européenne Omnibus.",
          "Constituez un socle léger d’indicateurs aligné sur la norme volontaire VSME (consommations d’énergie, bilan carbone simplifié, effectifs et rotation) pour sécuriser vos échanges bancaires et commerciaux.",
          "Documentez vos données sur deux exercices consécutifs, le changement de catégorie au sens du Code de commerce ne produisant effet qu’après deux clôtures successives."
        ];
      }
    } else if (cotee && tailleCode !== "micro") {
      categorie = "pme_cotee";
      libelle = "PME cotée";
      vsmeRecommandee = true;
      statutCsrd = "Petite ou moyenne entreprise cotée sur un marché réglementé européen (visée par le régime allégé initial de la CSRD, sous réserve de la révision européenne).";
      noteOmnibus = "La révision européenne Omnibus prévoit d’alléger le champ d’application en excluant les PME cotées de l’obligation directe de rapport CSRD, tout en recommandant la norme volontaire VSME pour informer les investisseurs.";
      actions = [
        "Suivez la transposition en droit français des allègements du paquet Omnibus pour confirmer le maintien ou la levée de votre obligation de reporting allégé.",
        "Préparez un jeu d’indicateurs au format volontaire VSME (module de base et module complémentaire investisseurs) pour répondre aux analystes et aux banques.",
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
        noteOmnibus = "Vous n’avez pas d’obligation légale directe, mais vos grands clients soumis à la CSRD peuvent vous demander des données ESG. La norme volontaire VSME sert de format unique et de plafond (« bouclier chaîne de valeur ») dans la révision européenne Omnibus.";
        actions = [
          "Préparez une fiche synthétique au format volontaire VSME (module de base" + NNBSP + ": énergie, émissions directes, effectifs, santé-sécurité) pour répondre une seule fois à tous vos grands clients.",
          "Identifiez dans vos factures comptables et votre paie les cinq données les plus demandées par les donneurs d’ordres (kWh consommés, carburant, déchets, accidents du travail, parité).",
          "Opposez le cadre volontaire VSME si un questionnaire client exige des indicateurs disproportionnés par rapport à votre taille."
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
      tailleCode: tailleCode,
      tailleLibelle: tailleLibelle,
      categorie: categorie,
      libelle: libelle,
      cotee: cotee,
      chaineValeur: chaineValeur,
      seuilsDepasses: nbDepasses,
      detailSeuils: { bilan: depBilan, ca: depCa, salaries: depSalaries },
      soumiseDirectement: categorie === "grande_entreprise" || categorie === "pme_cotee",
      dansPerimetreOmnibus: tailleCode === "grande" && p.salaries > seuilOmnibus,
      vsmeRecommandee: vsmeRecommandee,
      statutCsrd: statutCsrd,
      noteOmnibus: noteOmnibus,
      actions: actions
    };
  }

  function rendre(r, p) {
    var zone = document.getElementById("resultat-contenu"), noeuds = [];
    if (r.erreur) {
      noeuds.push(EA.el("p", { "class": "alerte", role: "alert" }, r.erreur));
    } else {
      noeuds.push(EA.el("p", null, "Catégorie identifiée" + NNBSP + ":"));
      noeuds.push(EA.el("p", { "class": "grand" }, r.libelle));
      noeuds.push(EA.el("p", null, r.statutCsrd));
      noeuds.push(EA.el("p", { "class": "alerte" }, r.noteOmnibus));

      noeuds.push(EA.el("table", null,
        EA.el("caption", null, "Position par rapport aux seuils de grande entreprise (Code de commerce)"),
        EA.el("thead", null, EA.el("tr", null,
          EA.el("th", { scope: "col" }, "Critère"),
          EA.el("th", { scope: "col", "class": "nombre" }, "Votre chiffre"),
          EA.el("th", { scope: "col", "class": "nombre" }, "Seuil grande entreprise"),
          EA.el("th", { scope: "col" }, "Situation")
        )),
        EA.el("tbody", null, [
          EA.el("tr", null,
            EA.el("th", { scope: "row" }, "Effectif moyen"),
            EA.el("td", { "class": "nombre" }, EA.nombre(p.salaries, 0)),
            EA.el("td", { "class": "nombre" }, EA.nombre(v("csrd_seuil_salaries"), 0) + " salariés"),
            EA.el("td", null, r.detailSeuils.salaries ? "Dépassé" : "Sous le seuil")
          ),
          EA.el("tr", null,
            EA.el("th", { scope: "row" }, "Chiffre d’affaires net"),
            EA.el("td", { "class": "nombre" }, EA.eurosEntiers(p.ca)),
            EA.el("td", { "class": "nombre" }, EA.eurosEntiers(v("csrd_seuil_ca"))),
            EA.el("td", null, r.detailSeuils.ca ? "Dépassé" : "Sous le seuil")
          ),
          EA.el("tr", null,
            EA.el("th", { scope: "row" }, "Total du bilan"),
            EA.el("td", { "class": "nombre" }, EA.eurosEntiers(p.bilan)),
            EA.el("td", { "class": "nombre" }, EA.eurosEntiers(v("csrd_seuil_bilan"))),
            EA.el("td", null, r.detailSeuils.bilan ? "Dépassé" : "Sous le seuil")
          )
        ])
      ));

      noeuds.push(EA.el("h3", null, "Les 3 actions concrètes à préparer"));
      noeuds.push(EA.el("ol", null, r.actions.map(function (a) { return EA.el("li", null, a); })));
      if (r.vsmeRecommandee) {
        noeuds.push(EA.el("p", { "class": "aide" },
          "Norme volontaire PME (VSME)" + NNBSP + ": ",
          EA.el("strong", null, "recommandée"),
          " pour structurer vos réponses sans charge excessive."
        ));
      } else {
        noeuds.push(EA.el("p", { "class": "aide" }, "Norme volontaire PME (VSME)" + NNBSP + ": facultative dans votre cas, utile comme référence légère."));
      }
    }
    EA.remplacer(zone, noeuds);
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

  window.EA_CSRD = { calculer: calculer };
})();
